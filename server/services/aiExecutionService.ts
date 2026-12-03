/**
 * NovaContentAI — Phase 3 Grounded AI Execution, Credit Charging, Rate Limiting & Persistence Service
 *
 * ISOLATED PREPARATION MODULE — NOT ACTIVATED IN server.ts UNTIL PRODUCTION FIRESTORE IAM & GEMINI KEYS ARE CONFIRMED.
 *
 * Guarantees:
 * 1. Authenticates strictly via verified Firebase UID (`uid` from `req.auth.uid`).
 * 2. Preserves & injects real onboarding questionnaire / blueprint / brand kit context.
 * 3. Prohibits fabricated real-world lead contact info (returns labeled `ai_target_profile` ICP segments).
 * 4. Prohibits fake/fallback SVG or Unsplash responses when AI fails or key is missing.
 * 5. Enforces server-determined operation pricing (`creditWalletService.ts`) with idempotency,
 *    automatic atomic refunds on AI or persistence failure, and zero double-charging on retries.
 * 6. Enforces per-user + per-operation sliding-window rate limits, concurrency locks, and prompt caps.
 */

import crypto from 'crypto';
import admin from 'firebase-admin';
import {
  executeMeteredAiOperation,
  WalletFirestoreUnavailableError,
  WalletValidationError,
  type FirestoreLike,
} from './creditWalletService';
import { resolveServerOperationCost } from './creditPricingCatalog';
import {
  AiProviderError,
  generateImageAssetWithGemini,
  generateStructuredJsonWithGemini,
  resolveServerGeminiApiKey,
  Type,
  type GeminiGatewayAdapter,
  type SupportedImageModel,
  type SupportedTextModel,
} from './aiModelGateway';

export interface BusinessContextInput {
  businessName?: string;
  industry?: string;
  businessType?: string;
  description?: string;
  productsAndServices?: string | string[];
  targetAudience?: string;
  painPoints?: string[];
  goals?: string[];
  brandTone?: string;
  usp?: string;
  location?: string;
  websiteUrl?: string;
  pricePoint?: string;
  primaryColor?: string;
  secondaryColor?: string;
}

export interface GroundedBusinessContext {
  confirmedFacts: {
    businessName: string | null;
    industry: string | null;
    businessType: string | null;
    description: string | null;
    productsAndServices: string | null;
    targetAudience: string | null;
    painPoints: string[];
    goals: string[];
    brandTone: string | null;
    usp: string | null;
    location: string | null;
    websiteUrl: string | null;
    pricePoint: string | null;
    brandColors: { primary: string | null; secondary: string | null };
  };
  missingFields: string[];
  promptBlock: string;
}

export class AiRateLimitError extends Error {
  public readonly statusCode: number;
  public readonly errorCode: string;
  public readonly retryAfterSec: number;

  constructor(message: string, errorCode = 'RATE_LIMIT_EXCEEDED', statusCode = 429, retryAfterSec = 10) {
    super(message);
    this.name = 'AiRateLimitError';
    this.errorCode = errorCode;
    this.statusCode = statusCode;
    this.retryAfterSec = retryAfterSec;
  }
}

export class AiRequestValidationError extends Error {
  public readonly statusCode = 400;
  public readonly errorCode: string;

  constructor(message: string, errorCode = 'INVALID_AI_REQUEST') {
    super(message);
    this.name = 'AiRequestValidationError';
    this.errorCode = errorCode;
  }
}

export class AiPersistenceError extends Error {
  public readonly statusCode = 500;
  public readonly errorCode = 'AI_PERSISTENCE_FAILED';

  constructor(message: string) {
    super(message);
    this.name = 'AiPersistenceError';
  }
}

export interface RateLimiterPolicy {
  maxPerMinutePerUser: number;
  maxPerMinutePerOperation: number;
  windowMs: number;
}

const DEFAULT_RATE_POLICY: RateLimiterPolicy = {
  maxPerMinutePerUser: 30,
  maxPerMinutePerOperation: 12,
  windowMs: 60_000,
};

const MAX_INPUT_TEXT_CHARS = 16_000;

export class AiRateAndConcurrencyGuard {
  private userBuckets = new Map<string, number[]>();
  private opBuckets = new Map<string, number[]>();
  private inFlight = new Set<string>();

  constructor(private policy: RateLimiterPolicy = DEFAULT_RATE_POLICY) {}

  acquire(uid: string, operationKey: string, dedupLockKey?: string): () => void {
    const now = Date.now();
    const cutoff = now - this.policy.windowMs;

    const userHistory = (this.userBuckets.get(uid) || []).filter((t) => t > cutoff);
    if (userHistory.length >= this.policy.maxPerMinutePerUser) {
      throw new AiRateLimitError(
        `User AI rate limit exceeded (${this.policy.maxPerMinutePerUser} requests/minute).`,
        'USER_RATE_LIMIT_EXCEEDED',
        429,
        15
      );
    }

    const opBucketKey = `${uid}:${operationKey}`;
    const opHistory = (this.opBuckets.get(opBucketKey) || []).filter((t) => t > cutoff);
    if (opHistory.length >= this.policy.maxPerMinutePerOperation) {
      throw new AiRateLimitError(
        `Operation rate limit exceeded for "${operationKey}".`,
        'OPERATION_RATE_LIMIT_EXCEEDED',
        429,
        15
      );
    }

    const concurrencyKey = dedupLockKey || `${uid}:${operationKey}`;
    if (this.inFlight.has(concurrencyKey)) {
      throw new AiRateLimitError(
        `A generation request for "${operationKey}" is already in progress.`,
        'CONCURRENT_GENERATION_ACTIVE',
        409,
        5
      );
    }

    userHistory.push(now);
    opHistory.push(now);
    this.userBuckets.set(uid, userHistory);
    this.opBuckets.set(opBucketKey, opHistory);
    this.inFlight.add(concurrencyKey);

    return () => {
      this.inFlight.delete(concurrencyKey);
    };
  }
}

function cleanStr(val: unknown, maxLen = 2000): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed) return null;
  if (trimmed.length > MAX_INPUT_TEXT_CHARS) {
    throw new AiRequestValidationError(
      `Input exceeds maximum allowed length of ${MAX_INPUT_TEXT_CHARS} characters.`,
      'PAYLOAD_TOO_LARGE'
    );
  }
  return trimmed.slice(0, maxLen);
}

function cleanStrList(val: unknown, maxItems = 10): string[] {
  if (!Array.isArray(val)) return [];
  const out: string[] = [];
  for (const item of val) {
    const s = cleanStr(item, 400);
    if (s) out.push(s);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function buildGroundedBusinessContext(
  raw: Record<string, any> | undefined
): GroundedBusinessContext {
  const q = raw?.questionnaire && typeof raw.questionnaire === 'object' ? raw.questionnaire : {};
  const bp = raw?.blueprint && typeof raw.blueprint === 'object' ? raw.blueprint : {};
  const bk = raw?.brandKit && typeof raw.brandKit === 'object' ? raw.brandKit : {};
  const prof = raw?.profile && typeof raw.profile === 'object' ? raw.profile : {};

  const productsRaw =
    q.productsAndServices ?? bp.coreOffer ?? prof.productsAndServices ?? raw?.productsAndServices;
  const productsStr = Array.isArray(productsRaw)
    ? productsRaw.map((x) => cleanStr(x, 400)).filter(Boolean).join('; ') || null
    : cleanStr(productsRaw, 1500);

  const confirmedFacts = {
    businessName: cleanStr(q.businessName ?? bp.businessName ?? prof.businessName ?? raw?.businessName, 200),
    industry: cleanStr(q.industry ?? bp.niche ?? bp.industry ?? prof.industry ?? raw?.industry, 200),
    businessType: cleanStr(q.businessType ?? bp.businessType ?? raw?.businessType, 120),
    description: cleanStr(
      q.description ?? bp.businessOverview ?? prof.description ?? raw?.description,
      2000
    ),
    productsAndServices: productsStr,
    targetAudience: cleanStr(
      q.targetAudience ?? bp.targetAudience ?? bp.targetAudienceICP?.personaName ?? prof.targetAudience ?? raw?.targetAudience,
      600
    ),
    painPoints: cleanStrList(
      q.customerProblem ? [q.customerProblem, ...(bp.painPoints || [])] : bp.painPoints ?? raw?.painPoints
    ),
    goals: cleanStrList(q.primaryGoal ? [q.primaryGoal, ...(bp.goals || [])] : bp.goals ?? raw?.goals),
    brandTone: cleanStr(q.preferredTone ?? bp.brandTone ?? bk.brandTone ?? raw?.brandTone, 200),
    usp: cleanStr(bp.valueProposition ?? bp.usp ?? raw?.usp, 800),
    location: cleanStr(q.location ?? prof.location ?? raw?.location, 200),
    websiteUrl: cleanStr(q.websiteUrl ?? prof.websiteUrl ?? raw?.websiteUrl, 400),
    pricePoint: cleanStr(q.pricePoint ?? bp.pricePoint ?? raw?.pricePoint, 120),
    brandColors: {
      primary: cleanStr(bp.brandColors?.primary ?? bk.colors?.primary ?? raw?.primaryColor, 32),
      secondary: cleanStr(bp.brandColors?.secondary ?? bk.colors?.secondary ?? raw?.secondaryColor, 32),
    },
  };

  const missingFields: string[] = [];
  if (!confirmedFacts.businessName) missingFields.push('businessName');
  if (!confirmedFacts.industry) missingFields.push('industry');
  if (!confirmedFacts.productsAndServices) missingFields.push('productsAndServices');
  if (!confirmedFacts.targetAudience) missingFields.push('targetAudience');
  if (!confirmedFacts.usp) missingFields.push('usp');

  const lines: string[] = ['CONFIRMED USER BUSINESS CONTEXT (DO NOT OVERWRITE OR FABRICATE MISSING FACTS):'];
  if (confirmedFacts.businessName) lines.push(`- Business Name: ${confirmedFacts.businessName}`);
  if (confirmedFacts.industry) lines.push(`- Industry: ${confirmedFacts.industry}`);
  if (confirmedFacts.businessType) lines.push(`- Business Model: ${confirmedFacts.businessType}`);
  if (confirmedFacts.description) lines.push(`- Business Description: ${confirmedFacts.description}`);
  if (confirmedFacts.productsAndServices) lines.push(`- Products / Services / Offer: ${confirmedFacts.productsAndServices}`);
  if (confirmedFacts.targetAudience) lines.push(`- Target Audience (ICP): ${confirmedFacts.targetAudience}`);
  if (confirmedFacts.painPoints.length > 0) lines.push(`- Customer Problems: ${confirmedFacts.painPoints.join(' | ')}`);
  if (confirmedFacts.goals.length > 0) lines.push(`- Business Objectives: ${confirmedFacts.goals.join(' | ')}`);
  if (confirmedFacts.brandTone) lines.push(`- Brand Voice / Tone: ${confirmedFacts.brandTone}`);
  if (confirmedFacts.usp) lines.push(`- Unique Value Proposition: ${confirmedFacts.usp}`);
  if (confirmedFacts.location) lines.push(`- Location / Geography: ${confirmedFacts.location}`);
  if (confirmedFacts.websiteUrl) lines.push(`- Existing Website: ${confirmedFacts.websiteUrl}`);
  if (confirmedFacts.pricePoint) lines.push(`- Price Point: ${confirmedFacts.pricePoint}`);
  if (missingFields.length > 0) {
    lines.push(
      `- Unspecified Business Details (do not invent as verified facts): ${missingFields.join(', ')}`
    );
  }

  return {
    confirmedFacts,
    missingFields,
    promptBlock: lines.join('\n'),
  };
}

function assertDb(db: FirestoreLike | null | undefined): FirestoreLike {
  if (!db || typeof db.runTransaction !== 'function' || typeof db.collection !== 'function') {
    throw new WalletFirestoreUnavailableError(
      'Authoritative Firestore database is unavailable. AI generation aborted without charging.'
    );
  }
  return db;
}

function deriveGenerationDocId(uid: string, operationKey: string, idempotencyKey: string): string {
  const hash = crypto
    .createHash('sha256')
    .update(`${uid}:${operationKey}:${idempotencyKey}`)
    .digest('hex');
  return `gen_${hash.slice(0, 32)}`;
}

export interface SafeAiExecutionEnvelope<T = unknown> {
  success: true;
  requestId: string;
  operation: string;
  generationId: string;
  result: T;
  saved: boolean;
  creditTransactionId: string;
  remainingCredits: number;
  costCharged: number;
  model: string;
  idempotentReplay: boolean;
}

export async function executeSafeAiGeneration<TResult>(params: {
  db: FirestoreLike | null | undefined;
  uid: string;
  operationKey: string;
  idempotencyKey: string;
  requestId: string;
  businessContextRaw?: Record<string, any>;
  persistRequired?: boolean;
  projectId?: string;
  rateGuard?: AiRateAndConcurrencyGuard;
  adapter?: GeminiGatewayAdapter;
  forcePersistenceFailureForTest?: boolean;
  executeAi: (ctx: GroundedBusinessContext) => Promise<{
    result: TResult;
    model: SupportedTextModel | SupportedImageModel;
    traceId: string;
  }>;
}): Promise<SafeAiExecutionEnvelope<TResult>> {
  const db = assertDb(params.db);
  if (!params.uid || typeof params.uid !== 'string' || !params.uid.trim()) {
    throw new WalletValidationError('Authenticated Firebase UID is required.', 'UNAUTHENTICATED', 401);
  }
  const uid = params.uid.trim();
  const { operationKey, cost } = resolveServerOperationCost(params.operationKey);
  const rawIdemKey = cleanStr(params.idempotencyKey, 200);
  if (!rawIdemKey) {
    throw new WalletValidationError(
      'Idempotency-Key or requestId is required for AI generation.',
      'MISSING_IDEMPOTENCY_KEY',
      400
    );
  }

  const groundedCtx = buildGroundedBusinessContext(params.businessContextRaw);
  const generationId = deriveGenerationDocId(uid, operationKey, rawIdemKey);
  const genRef = db.collection('users').doc(uid).collection('ai_generations').doc(generationId);

  const releaseLock = params.rateGuard
    ? params.rateGuard.acquire(uid, operationKey, `${uid}:${generationId}`)
    : () => {};

  try {
    // 1. Check completed idempotent record FIRST -> zero extra charges, zero extra AI calls, zero duplicate docs
    const existingGenSnap = await genRef.get();
    const existingData = existingGenSnap.exists ? existingGenSnap.data() : undefined;
    if (existingData?.status === 'completed') {
      return {
        success: true,
        requestId: existingData.requestId || params.requestId,
        operation: operationKey,
        generationId,
        result: existingData.result as TResult,
        saved: Boolean(existingData.saved),
        creditTransactionId: existingData.creditTransactionId,
        remainingCredits: Number(existingData.remainingCredits ?? 0),
        costCharged: Number(existingData.costCharged ?? cost),
        model: String(existingData.model || ''),
        idempotentReplay: true,
      };
    }

    // 2. Fail closed BEFORE touching credits if server Gemini API key is unconfigured
    resolveServerGeminiApiKey(params.adapter);

    const priorAttempts = Number(existingData?.attemptCount || 0);
    const nextAttempt = priorAttempts + 1;
    const attemptDeductIdemKey = `ai:${generationId}:attempt:${nextAttempt}`;

    // 3. Execute metered AI operation: atomically deducts -> runs AI -> persists -> auto-refunds on any failure
    const { result: aiOutcome, deduction } = await executeMeteredAiOperation(db, {
      uid,
      operationKey,
      idempotencyKey: attemptDeductIdemKey,
      referenceId: generationId,
      description: `AI ${operationKey} (${params.requestId})`,
      run: async () => {
        const aiOut = await params.executeAi(groundedCtx);

        if (params.forcePersistenceFailureForTest) {
          throw new AiPersistenceError('Simulated Firestore persistence failure.');
        }

        const nowIso = new Date().toISOString();
        let saved = false;
        try {
          await db.runTransaction(async (tx) => {
            const cur = await tx.get(genRef);
            const prev = cur.exists ? cur.data() : undefined;
            const envelopeRecord = {
              generationId,
              uid,
              operation: operationKey,
              requestId: params.requestId,
              idempotencyKey: rawIdemKey,
              status: 'completed',
              attemptCount: nextAttempt,
              model: aiOut.model,
              traceId: aiOut.traceId,
              costCharged: cost,
              result: aiOut.result,
              saved: true,
              projectId: params.projectId || null,
              confirmedBusinessName: groundedCtx.confirmedFacts.businessName,
              createdAt: prev?.createdAt || nowIso,
              updatedAt: nowIso,
            };
            tx.set(genRef, envelopeRecord, { merge: true });
          });
          saved = true;
        } catch (persistErr: any) {
          if (params.persistRequired !== false) {
            throw new AiPersistenceError(
              `Failed to persist generated output: ${persistErr?.message || 'database write error'}`
            );
          }
        }

        return { aiOut, saved };
      },
    });

    // Record final charge transaction ID on generation record (non-fatal patch)
    try {
      await db.runTransaction(async (tx) => {
        await tx.get(genRef);
        tx.set(
          genRef,
          {
            creditTransactionId: deduction.transactionId,
            remainingCredits: deduction.balanceAfter,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      });
    } catch {
      // Output & debit already committed cleanly
    }

    return {
      success: true,
      requestId: params.requestId,
      operation: operationKey,
      generationId,
      result: aiOutcome.aiOut.result,
      saved: aiOutcome.saved,
      creditTransactionId: deduction.transactionId,
      remainingCredits: deduction.balanceAfter,
      costCharged: cost,
      model: aiOutcome.aiOut.model,
      idempotentReplay: false,
    };
  } catch (err) {
    // Record attempt failure metadata so retries increment attemptCount cleanly without losing audit trail
    try {
      const snap = await genRef.get();
      const prev = snap.exists ? snap.data() : undefined;
      if (prev?.status !== 'completed') {
        await db.runTransaction(async (tx) => {
          await tx.get(genRef);
          tx.set(
            genRef,
            {
              generationId,
              uid,
              operation: operationKey,
              status: 'failed_or_refunded',
              attemptCount: Number(prev?.attemptCount || 0) + 1,
              lastErrorCode: (err as any)?.errorCode || 'AI_GENERATION_FAILED',
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          );
        });
      }
    } catch {
      // Do not mask original error
    }
    throw err;
  } finally {
    releaseLock();
  }
}

/**
 * Generates grounded Co-Founder strategic guidance without hardcoded fallbacks.
 */
export async function runCoFounderAi(params: {
  ctx: GroundedBusinessContext;
  messages: Array<{ role: string; content: string }>;
  adapter?: GeminiGatewayAdapter;
}) {
  const latestUserMsg = cleanStr(
    params.messages.filter((m) => m.role === 'user').slice(-1)[0]?.content,
    4000
  );
  if (!latestUserMsg) {
    throw new AiRequestValidationError('A non-empty user message is required for AI Co-Founder.');
  }

  const convo = params.messages
    .slice(-10)
    .map((m) => `${m.role === 'user' ? 'User' : 'Co-Founder'}: ${String(m.content || '').slice(0, 1000)}`)
    .join('\n');

  const out = await generateStructuredJsonWithGemini<{
    reply: string;
    detectedIndustry: string;
    recommendations: string[];
    confirmedUserFactsUsed: string[];
    aiAssumptions: string[];
  }>({
    systemInstruction: `You are Nova AI Co-Founder inside NovaContentAI. Ground every recommendation strictly in the confirmed business context below. Distinguish confirmed user facts from AI suggestions and never fabricate testimonials, metrics, or nonexistent details.`,
    prompt: `${params.ctx.promptBlock}\n\nCONVERSATION:\n${convo}\n\nUSER MESSAGE:\n${latestUserMsg}\n\nReturn JSON.`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        reply: { type: Type.STRING },
        detectedIndustry: { type: Type.STRING },
        recommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
        confirmedUserFactsUsed: { type: Type.ARRAY, items: { type: Type.STRING } },
        aiAssumptions: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ['reply', 'detectedIndustry', 'recommendations', 'confirmedUserFactsUsed', 'aiAssumptions'],
    },
    adapter: params.adapter,
    validateParsed: (p: any) => {
      if (typeof p.reply !== 'string' || !p.reply.trim()) {
        throw new AiProviderError('AI Co-Founder returned empty reply.', 'AI_INVALID_SCHEMA', 422);
      }
      return p;
    },
  });

  return { result: out.data, model: out.model, traceId: out.traceId };
}

/**
 * Generates grounded Campaign Strategy JSON anchored to real Business Context.
 */
export async function runCampaignStrategyAi(params: {
  ctx: GroundedBusinessContext;
  objective?: string;
  targetChannel?: string;
  adapter?: GeminiGatewayAdapter;
}) {
  const objective = cleanStr(params.objective, 300) || 'lead_generation';
  const channel = cleanStr(params.targetChannel, 300) || 'Multi-channel';

  const out = await generateStructuredJsonWithGemini<{
    campaignTitle: string;
    positioning: string;
    targetSegments: Array<{ segment: string; hook: string; cta: string }>;
    channels: Array<{ channel: string; role: string; objective: string }>;
    weeklyPlan: string[];
  }>({
    systemInstruction: `You are a senior growth marketing strategist. Build a tailored campaign strategy grounded in the confirmed business facts. Do not invent fake revenue claims or fake customer reviews.`,
    prompt: `${params.ctx.promptBlock}\nObjective: ${objective}\nPreferred Channels: ${channel}\nReturn JSON.`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        campaignTitle: { type: Type.STRING },
        positioning: { type: Type.STRING },
        targetSegments: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              segment: { type: Type.STRING },
              hook: { type: Type.STRING },
              cta: { type: Type.STRING },
            },
            required: ['segment', 'hook', 'cta'],
          },
        },
        channels: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              channel: { type: Type.STRING },
              role: { type: Type.STRING },
              objective: { type: Type.STRING },
            },
            required: ['channel', 'role', 'objective'],
          },
        },
        weeklyPlan: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ['campaignTitle', 'positioning', 'targetSegments', 'channels', 'weeklyPlan'],
    },
    adapter: params.adapter,
    validateParsed: (p: any) => {
      if (typeof p.campaignTitle !== 'string' || !Array.isArray(p.targetSegments) || p.targetSegments.length === 0) {
        throw new AiProviderError('Campaign strategy missing required segments.', 'AI_INVALID_SCHEMA', 422);
      }
      return p;
    },
  });

  return { result: out.data, model: out.model, traceId: out.traceId };
}

/**
 * Generates AI Target Customer Profiles & Outreach Messaging — NEVER fake emails, phones, or people.
 */
export async function runLeadTargetProfilesAi(params: {
  ctx: GroundedBusinessContext;
  location?: string;
  nicheOverride?: string;
  adapter?: GeminiGatewayAdapter;
}) {
  const niche = cleanStr(params.nicheOverride, 200) || params.ctx.confirmedFacts.industry || 'B2B Services';
  const location = cleanStr(params.location, 200) || params.ctx.confirmedFacts.location || 'Target Region';

  const out = await generateStructuredJsonWithGemini<{
    recordType: 'ai_target_profile';
    verifiedRealWorldLeads: false;
    searchQuerySuggestions: string[];
    prospectProfiles: Array<{
      archetypeTitle: string;
      decisionMakerRole: string;
      companyProfile: string;
      buyingTriggers: string[];
      qualificationQuestions: string[];
      outreachAngle: string;
    }>;
  }>({
    systemInstruction: `You are a B2B ICP & Lead Qualification strategist. CRITICAL: Because no external live lead directory is attached here, you MUST ONLY generate AI target customer archetypes and outreach strategies. NEVER invent or output real people's names, email addresses, telephone numbers, or personal LinkedIn/social URLs.`,
    prompt: `${params.ctx.promptBlock}\nTarget Niche: ${niche}\nTarget Location: ${location}\nGenerate 3 actionable ICP target customer profiles and boolean search queries.`,
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        recordType: { type: Type.STRING },
        verifiedRealWorldLeads: { type: Type.BOOLEAN },
        searchQuerySuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
        prospectProfiles: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              archetypeTitle: { type: Type.STRING },
              decisionMakerRole: { type: Type.STRING },
              companyProfile: { type: Type.STRING },
              buyingTriggers: { type: Type.ARRAY, items: { type: Type.STRING } },
              qualificationQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
              outreachAngle: { type: Type.STRING },
            },
            required: ['archetypeTitle', 'decisionMakerRole', 'companyProfile', 'buyingTriggers', 'outreachAngle'],
          },
        },
      },
      required: ['searchQuerySuggestions', 'prospectProfiles'],
    },
    adapter: params.adapter,
    validateParsed: (p: any) => {
      if (!Array.isArray(p.prospectProfiles) || p.prospectProfiles.length === 0) {
        throw new AiProviderError('Missing prospectProfiles in AI response.', 'AI_INVALID_SCHEMA', 422);
      }
      // Guardrail: reject output if model hallucinates email addresses
      const serialized = JSON.stringify(p.prospectProfiles);
      if (/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(serialized)) {
        throw new AiProviderError(
          'AI target profile output contained unverified email addresses.',
          'AI_UNVERIFIED_PII_REJECTED',
          422
        );
      }
      return {
        recordType: 'ai_target_profile' as const,
        verifiedRealWorldLeads: false as const,
        searchQuerySuggestions: Array.isArray(p.searchQuerySuggestions) ? p.searchQuerySuggestions : [],
        prospectProfiles: p.prospectProfiles,
      };
    },
  });

  return { result: out.data, model: out.model, traceId: out.traceId };
}

/**
 * Generates real raster image bytes via approved Gemini image model — NEVER SVG/Unsplash placeholders.
 */
export async function runBrandImageGenerationAi(params: {
  ctx: GroundedBusinessContext;
  prompt: string;
  aspectRatio?: '1:1' | '16:9' | '9:16' | '4:3' | '3:4';
  model?: SupportedImageModel;
  adapter?: GeminiGatewayAdapter;
}) {
  const userPrompt = cleanStr(params.prompt, 1500);
  if (!userPrompt) {
    throw new AiRequestValidationError('Image generation prompt is required.');
  }

  const brandHint = params.ctx.confirmedFacts.businessName
    ? `Brand: ${params.ctx.confirmedFacts.businessName}. Industry: ${params.ctx.confirmedFacts.industry || 'Commercial'}.`
    : '';

  const img = await generateImageAssetWithGemini({
    prompt: `${brandHint} ${userPrompt}`.trim(),
    aspectRatio: params.aspectRatio,
    model: params.model,
    adapter: params.adapter,
  });

  return {
    result: {
      assetType: 'raster_image' as const,
      imageUrl: img.imageDataUrl,
      mimeType: img.mimeType,
    },
    model: img.model,
    traceId: img.traceId,
  };
}

export function serializeBusinessContextError(err: unknown, requestId: string) {
  if (err instanceof AiProviderError) {
    return {
      statusCode: err.statusCode,
      body: {
        success: false,
        error: err.errorCode,
        message: err.message,
        requestId,
      },
    };
  }
  if (err instanceof AiRateLimitError) {
    return {
      statusCode: err.statusCode,
      body: {
        success: false,
        error: err.errorCode,
        message: err.message,
        retryAfterSec: err.retryAfterSec,
        requestId,
      },
    };
  }
  if (err instanceof AiRequestValidationError || err instanceof WalletValidationError) {
    return {
      statusCode: err.statusCode,
      body: {
        success: false,
        error: err.errorCode,
        message: err.message,
        requestId,
      },
    };
  }
  if (err instanceof WalletFirestoreUnavailableError || err instanceof AiPersistenceError) {
    return {
      statusCode: err.statusCode,
      body: {
        success: false,
        error: err.errorCode,
        message: err.message,
        requestId,
      },
    };
  }
  if ((err as any)?.statusCode === 402 || (err as any)?.errorCode === 'INSUFFICIENT_CREDITS') {
    return {
      statusCode: 402,
      body: {
        success: false,
        error: 'INSUFFICIENT_CREDITS',
        message: (err as Error).message,
        required: (err as any).required,
        available: (err as any).available,
        requestId,
      },
    };
  }
  return {
    statusCode: 500,
    body: {
      success: false,
      error: 'AI_INTERNAL_ERROR',
      message: 'AI generation failed safely without charging credits.',
      requestId,
    },
  };
}

export { crypto };
