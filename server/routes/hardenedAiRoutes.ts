/**
 * NovaContentAI — Phase 3 Hardened AI Execution Express Router (PREPARATION MODE)
 *
 * ISOLATED ROUTER — NOT MOUNTED IN server.ts UNTIL PRODUCTION FIRESTORE IAM,
 * AUTH MIDDLEWARE, WALLET SERVICE, AND GEMINI API KEY ARE CONFIRMED.
 *
 * Security & Reliability Controls:
 * 1. Verified Firebase ID token authentication via `requireAuth` (`req.auth.uid`).
 * 2. Strict cross-user rejection (`403 FORBIDDEN_CROSS_USER_ACCESS` if caller supplies another `userId`).
 * 3. Server-determined operation pricing (`creditPricingCatalog.ts`) — client-supplied `cost` ignored.
 * 4. Automatic atomic credit refunds on AI timeout, rate-limit, empty/malformed output, or persistence failure.
 * 5. Idempotency deduplication via `Idempotency-Key` / `idempotencyKey` preventing double-charging on retries.
 * 6. Fail-closed model allowlist (rejects deprecated/unsupported models like `gemini-3.8-flash` / `imagen-3.0-generate-002`).
 * 7. No fabricated lead PII, no SVG/Unsplash placeholders, no template mock responses masking outages.
 */

import crypto from 'crypto';
import express, { type Request, type Response, type Router } from 'express';
import { createAuthMiddleware, type AuthMiddlewareOptions } from '../middleware/authMiddleware';
import type { FirestoreLike } from '../services/creditWalletService';
import {
  assertSupportedImageModel,
  assertSupportedTextModel,
  AiProviderError,
  generateStructuredJsonWithGemini,
  Type,
  type GeminiGatewayAdapter,
} from '../services/aiModelGateway';
import {
  AiRateAndConcurrencyGuard,
  AiRequestValidationError,
  executeSafeAiGeneration,
  runBrandImageGenerationAi,
  runCampaignStrategyAi,
  runCoFounderAi,
  runLeadTargetProfilesAi,
  serializeBusinessContextError,
  type RateLimiterPolicy,
} from '../services/aiExecutionService';

export interface HardenedAiRouterDeps {
  getDb: () => FirestoreLike | null | undefined;
  authOptions?: AuthMiddlewareOptions;
  geminiAdapter?: GeminiGatewayAdapter;
  rateLimiterPolicy?: RateLimiterPolicy;
  allowTestHooks?: boolean;
}

function resolveCrossUserViolation(req: Request, uid: string): string | null {
  const bodyUid = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
  const queryUid = typeof req.query?.userId === 'string' ? req.query.userId.trim() : '';
  if (bodyUid && bodyUid !== uid) return bodyUid;
  if (queryUid && queryUid !== uid) return queryUid;
  return null;
}

function extractRequestAndIdempotencyKeys(req: Request): {
  requestId: string;
  idempotencyKey: string;
} {
  const headerIdem =
    typeof req.headers['idempotency-key'] === 'string' ? req.headers['idempotency-key'].trim() : '';
  const bodyIdem =
    typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey.trim() : '';
  const bodyReqId =
    typeof req.body?.requestId === 'string' ? req.body.requestId.trim() : '';
  const generatedReqId = `req_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

  const requestId = bodyReqId || generatedReqId;
  const idempotencyKey = headerIdem || bodyIdem || requestId;
  return { requestId, idempotencyKey };
}

function sendErrorResponse(res: Response, err: unknown, requestId: string): Response {
  const serialized = serializeBusinessContextError(err, requestId);
  if (serialized.statusCode === 429 && serialized.body && typeof (serialized.body as any).retryAfterSec === 'number') {
    res.setHeader('Retry-After', String((serialized.body as any).retryAfterSec));
  }
  return res.status(serialized.statusCode).json(serialized.body);
}

function rejectCrossUserIfPresent(req: Request, res: Response, requestId: string): string | null {
  const uid = req.auth?.uid;
  if (!uid) {
    res.status(401).json({
      success: false,
      error: 'UNAUTHORIZED',
      message: 'Authentication required.',
      requestId,
    });
    return null;
  }
  const spoofedUid = resolveCrossUserViolation(req, uid);
  if (spoofedUid) {
    res.status(403).json({
      success: false,
      error: 'FORBIDDEN_CROSS_USER_ACCESS',
      message: 'Caller identity mismatch: userId does not match authenticated Firebase UID.',
      requestId,
    });
    return null;
  }
  return uid;
}

function normalizeInputText(value: unknown, fieldName: string, maxLen = 4000): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new AiRequestValidationError(`${fieldName} is required.`);
  }
  const trimmed = value.trim();
  if (trimmed.length > 16_000) {
    throw new AiRequestValidationError(
      `${fieldName} exceeds maximum allowed length of 16000 characters.`,
      'PAYLOAD_TOO_LARGE'
    );
  }
  return trimmed.slice(0, maxLen);
}

export function createHardenedAiRouter(deps: HardenedAiRouterDeps): Router {
  const router = express.Router();
  const { requireAuth } = createAuthMiddleware(deps.authOptions);
  const rateGuard = new AiRateAndConcurrencyGuard(deps.rateLimiterPolicy);

  function shouldForcePersistFail(req: Request): boolean {
    return Boolean(deps.allowTestHooks && req.headers['x-test-force-persist-fail'] === '1');
  }

  /**
   * 1. AI Co-Founder Workspace (`co_founder_chat`)
   */
  router.post('/co-founder', requireAuth, async (req: Request, res: Response) => {
    const { requestId, idempotencyKey } = extractRequestAndIdempotencyKeys(req);
    const uid = rejectCrossUserIfPresent(req, res, requestId);
    if (!uid) return;

    try {
      if (req.body?.model !== undefined) {
        assertSupportedTextModel(req.body.model);
      }

      const rawMessages = Array.isArray(req.body?.messages)
        ? req.body.messages
        : typeof req.body?.prompt === 'string'
          ? [{ role: 'user', content: req.body.prompt }]
          : [];

      if (rawMessages.length === 0) {
        throw new AiRequestValidationError('At least one user message is required.');
      }

      const envelope = await executeSafeAiGeneration({
        db: deps.getDb(),
        uid,
        operationKey: 'co_founder_chat',
        idempotencyKey,
        requestId,
        businessContextRaw: req.body?.businessContext,
        projectId: typeof req.body?.projectId === 'string' ? req.body.projectId : undefined,
        rateGuard,
        adapter: deps.geminiAdapter,
        forcePersistenceFailureForTest: shouldForcePersistFail(req),
        executeAi: (ctx) =>
          runCoFounderAi({
            ctx,
            messages: rawMessages,
            adapter: deps.geminiAdapter,
          }),
      });

      return res.json(envelope);
    } catch (err) {
      return sendErrorResponse(res, err, requestId);
    }
  });

  /**
   * 2. Business Launchpad / Blueprint Synthesis (`launchpad_plan`)
   */
  router.post('/launchpad/plan', requireAuth, async (req: Request, res: Response) => {
    const { requestId, idempotencyKey } = extractRequestAndIdempotencyKeys(req);
    const uid = rejectCrossUserIfPresent(req, res, requestId);
    if (!uid) return;

    try {
      const model = assertSupportedTextModel(req.body?.model);
      const goalPrompt =
        typeof req.body?.goal === 'string' && req.body.goal.trim()
          ? normalizeInputText(req.body.goal, 'goal', 2000)
          : 'Create a 30-day Go-To-Market Business Launchpad blueprint tailored to the confirmed business.';

      const envelope = await executeSafeAiGeneration({
        db: deps.getDb(),
        uid,
        operationKey: 'launchpad_plan',
        idempotencyKey,
        requestId,
        businessContextRaw: req.body?.businessContext,
        projectId: typeof req.body?.projectId === 'string' ? req.body.projectId : undefined,
        rateGuard,
        adapter: deps.geminiAdapter,
        forcePersistenceFailureForTest: shouldForcePersistFail(req),
        executeAi: async (ctx) => {
          const out = await generateStructuredJsonWithGemini<{
            businessOverview: string;
            valueProposition: string;
            targetAudienceSummary: string;
            launchSteps: Array<{ phase: string; objective: string; deliverables: string[] }>;
            kpis: string[];
          }>({
            model,
            systemInstruction:
              'You are a startup launch architect. Ground the launchpad plan strictly in confirmed business facts without inventing fake traction metrics.',
            prompt: `${ctx.promptBlock}\n\nLAUNCH GOAL:\n${goalPrompt}\n\nReturn JSON.`,
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                businessOverview: { type: Type.STRING },
                valueProposition: { type: Type.STRING },
                targetAudienceSummary: { type: Type.STRING },
                launchSteps: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      phase: { type: Type.STRING },
                      objective: { type: Type.STRING },
                      deliverables: { type: Type.ARRAY, items: { type: Type.STRING } },
                    },
                    required: ['phase', 'objective', 'deliverables'],
                  },
                },
                kpis: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['businessOverview', 'valueProposition', 'targetAudienceSummary', 'launchSteps', 'kpis'],
            },
            adapter: deps.geminiAdapter,
            validateParsed: (p: any) => {
              if (!Array.isArray(p.launchSteps) || p.launchSteps.length === 0 || !p.valueProposition) {
                throw new AiProviderError('Launchpad blueprint missing required stages.', 'AI_INVALID_SCHEMA', 422);
              }
              return p;
            },
          });
          return { result: out.data, model: out.model, traceId: out.traceId };
        },
      });

      return res.json(envelope);
    } catch (err) {
      return sendErrorResponse(res, err, requestId);
    }
  });

  /**
   * 3. Campaign Studio Strategy (`campaign_strategy`)
   */
  router.post('/campaign/strategy', requireAuth, async (req: Request, res: Response) => {
    const { requestId, idempotencyKey } = extractRequestAndIdempotencyKeys(req);
    const uid = rejectCrossUserIfPresent(req, res, requestId);
    if (!uid) return;

    try {
      if (req.body?.model !== undefined) {
        assertSupportedTextModel(req.body.model);
      }

      const envelope = await executeSafeAiGeneration({
        db: deps.getDb(),
        uid,
        operationKey: 'campaign_strategy',
        idempotencyKey,
        requestId,
        businessContextRaw: req.body?.businessContext,
        projectId: typeof req.body?.projectId === 'string' ? req.body.projectId : undefined,
        rateGuard,
        adapter: deps.geminiAdapter,
        forcePersistenceFailureForTest: shouldForcePersistFail(req),
        executeAi: (ctx) =>
          runCampaignStrategyAi({
            ctx,
            objective: req.body?.objective,
            targetChannel: req.body?.targetChannel,
            adapter: deps.geminiAdapter,
          }),
      });

      return res.json(envelope);
    } catch (err) {
      return sendErrorResponse(res, err, requestId);
    }
  });

  /**
   * 4. Copywriting Studio Suite (`copy_suite_generate`)
   */
  router.post('/copy/suite', requireAuth, async (req: Request, res: Response) => {
    const { requestId, idempotencyKey } = extractRequestAndIdempotencyKeys(req);
    const uid = rejectCrossUserIfPresent(req, res, requestId);
    if (!uid) return;

    try {
      const model = assertSupportedTextModel(req.body?.model);
      const format =
        typeof req.body?.format === 'string' && req.body.format.trim()
          ? normalizeInputText(req.body.format, 'format', 200)
          : 'Multi-Channel Launch Copy Suite';
      const angle =
        typeof req.body?.angle === 'string' && req.body.angle.trim()
          ? normalizeInputText(req.body.angle, 'angle', 1000)
          : 'Conversion-focused value clarity';

      const envelope = await executeSafeAiGeneration({
        db: deps.getDb(),
        uid,
        operationKey: 'copy_suite_generate',
        idempotencyKey,
        requestId,
        businessContextRaw: req.body?.businessContext,
        projectId: typeof req.body?.projectId === 'string' ? req.body.projectId : undefined,
        rateGuard,
        adapter: deps.geminiAdapter,
        forcePersistenceFailureForTest: shouldForcePersistFail(req),
        executeAi: async (ctx) => {
          const out = await generateStructuredJsonWithGemini<{
            headlines: string[];
            primaryBodyCopy: string;
            emailSubjects: string[];
            socialPosts: Array<{ platform: string; copy: string }>;
            ctas: string[];
          }>({
            model,
            systemInstruction:
              'You are a direct-response copywriter. Write grounded copy specific to the business context. Never invent customer testimonials or statistics.',
            prompt: `${ctx.promptBlock}\n\nRequested Format: ${format}\nMessaging Angle: ${angle}\nReturn JSON.`,
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                headlines: { type: Type.ARRAY, items: { type: Type.STRING } },
                primaryBodyCopy: { type: Type.STRING },
                emailSubjects: { type: Type.ARRAY, items: { type: Type.STRING } },
                socialPosts: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      platform: { type: Type.STRING },
                      copy: { type: Type.STRING },
                    },
                    required: ['platform', 'copy'],
                  },
                },
                ctas: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['headlines', 'primaryBodyCopy', 'emailSubjects', 'socialPosts', 'ctas'],
            },
            adapter: deps.geminiAdapter,
            validateParsed: (p: any) => {
              if (!Array.isArray(p.headlines) || p.headlines.length === 0 || !p.primaryBodyCopy) {
                throw new AiProviderError('Copywriting suite missing headlines or body copy.', 'AI_INVALID_SCHEMA', 422);
              }
              return p;
            },
          });
          return { result: out.data, model: out.model, traceId: out.traceId };
        },
      });

      return res.json(envelope);
    } catch (err) {
      return sendErrorResponse(res, err, requestId);
    }
  });

  /**
   * 5. Lead Discovery / AI Target Profiles (`lead_discovery`)
   * Strictly generates `ai_target_profile` ICP segments — NEVER fabricated real-world leads or PII.
   */
  router.post('/leads/target-profiles', requireAuth, async (req: Request, res: Response) => {
    const { requestId, idempotencyKey } = extractRequestAndIdempotencyKeys(req);
    const uid = rejectCrossUserIfPresent(req, res, requestId);
    if (!uid) return;

    try {
      if (req.body?.model !== undefined) {
        assertSupportedTextModel(req.body.model);
      }

      const envelope = await executeSafeAiGeneration({
        db: deps.getDb(),
        uid,
        operationKey: 'lead_discovery',
        idempotencyKey,
        requestId,
        businessContextRaw: req.body?.businessContext,
        projectId: typeof req.body?.projectId === 'string' ? req.body.projectId : undefined,
        rateGuard,
        adapter: deps.geminiAdapter,
        forcePersistenceFailureForTest: shouldForcePersistFail(req),
        executeAi: (ctx) =>
          runLeadTargetProfilesAi({
            ctx,
            location: req.body?.location,
            nicheOverride: req.body?.niche,
            adapter: deps.geminiAdapter,
          }),
      });

      return res.json(envelope);
    } catch (err) {
      return sendErrorResponse(res, err, requestId);
    }
  });

  /**
   * 6. Brand & Creative Studio Image Generation (`brand_image_generate`)
   * Strictly requires genuine raster image bytes (`image/*` data URL) — never SVG or Unsplash placeholders.
   */
  router.post('/brand/image', requireAuth, async (req: Request, res: Response) => {
    const { requestId, idempotencyKey } = extractRequestAndIdempotencyKeys(req);
    const uid = rejectCrossUserIfPresent(req, res, requestId);
    if (!uid) return;

    try {
      const model = assertSupportedImageModel(req.body?.model);
      const prompt = normalizeInputText(req.body?.prompt, 'prompt', 1500);
      const aspectRatio = req.body?.aspectRatio;

      const envelope = await executeSafeAiGeneration({
        db: deps.getDb(),
        uid,
        operationKey: 'brand_image_generate',
        idempotencyKey,
        requestId,
        businessContextRaw: req.body?.businessContext,
        projectId: typeof req.body?.projectId === 'string' ? req.body.projectId : undefined,
        rateGuard,
        adapter: deps.geminiAdapter,
        forcePersistenceFailureForTest: shouldForcePersistFail(req),
        executeAi: (ctx) =>
          runBrandImageGenerationAi({
            ctx,
            prompt,
            aspectRatio,
            model,
            adapter: deps.geminiAdapter,
          }),
      });

      return res.json(envelope);
    } catch (err) {
      return sendErrorResponse(res, err, requestId);
    }
  });

  /**
   * 7. Page Architect AI Section Transform (`page_architect_ai_transform`)
   */
  router.post('/page-architect/transform', requireAuth, async (req: Request, res: Response) => {
    const { requestId, idempotencyKey } = extractRequestAndIdempotencyKeys(req);
    const uid = rejectCrossUserIfPresent(req, res, requestId);
    if (!uid) return;

    try {
      const model = assertSupportedTextModel(req.body?.model);
      const sectionType = normalizeInputText(req.body?.sectionType || 'hero', 'sectionType', 120);
      const instruction = normalizeInputText(req.body?.instruction, 'instruction', 2000);

      const envelope = await executeSafeAiGeneration({
        db: deps.getDb(),
        uid,
        operationKey: 'page_architect_ai_transform',
        idempotencyKey,
        requestId,
        businessContextRaw: req.body?.businessContext,
        projectId: typeof req.body?.projectId === 'string' ? req.body.projectId : undefined,
        rateGuard,
        adapter: deps.geminiAdapter,
        forcePersistenceFailureForTest: shouldForcePersistFail(req),
        executeAi: async (ctx) => {
          const out = await generateStructuredJsonWithGemini<{
            sectionType: string;
            headline: string;
            subheadline: string;
            bullets: string[];
            ctaText: string;
            designNotes: string;
          }>({
            model,
            systemInstruction:
              'You are a conversion-focused landing page architect. Rewrite the requested page section grounded in confirmed business context.',
            prompt: `${ctx.promptBlock}\n\nTarget Section: ${sectionType}\nTransformation Instruction: ${instruction}\nReturn JSON.`,
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                sectionType: { type: Type.STRING },
                headline: { type: Type.STRING },
                subheadline: { type: Type.STRING },
                bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
                ctaText: { type: Type.STRING },
                designNotes: { type: Type.STRING },
              },
              required: ['sectionType', 'headline', 'subheadline', 'bullets', 'ctaText', 'designNotes'],
            },
            adapter: deps.geminiAdapter,
            validateParsed: (p: any) => {
              if (!p.headline || !p.subheadline || !p.ctaText) {
                throw new AiProviderError('Section transform missing required fields.', 'AI_INVALID_SCHEMA', 422);
              }
              return p;
            },
          });
          return { result: out.data, model: out.model, traceId: out.traceId };
        },
      });

      return res.json(envelope);
    } catch (err) {
      return sendErrorResponse(res, err, requestId);
    }
  });

  /**
   * 8. Product Description Generator (`product_description`)
   */
  router.post('/products/description', requireAuth, async (req: Request, res: Response) => {
    const { requestId, idempotencyKey } = extractRequestAndIdempotencyKeys(req);
    const uid = rejectCrossUserIfPresent(req, res, requestId);
    if (!uid) return;

    try {
      const model = assertSupportedTextModel(req.body?.model);
      const productName = normalizeInputText(req.body?.productName, 'productName', 200);
      const productType =
        typeof req.body?.productType === 'string' && req.body.productType.trim()
          ? req.body.productType.trim().slice(0, 120)
          : 'Digital Product';

      const envelope = await executeSafeAiGeneration({
        db: deps.getDb(),
        uid,
        operationKey: 'product_description',
        idempotencyKey,
        requestId,
        businessContextRaw: req.body?.businessContext,
        projectId: typeof req.body?.projectId === 'string' ? req.body.projectId : undefined,
        rateGuard,
        adapter: deps.geminiAdapter,
        forcePersistenceFailureForTest: shouldForcePersistFail(req),
        executeAi: async (ctx) => {
          const out = await generateStructuredJsonWithGemini<{
            headline: string;
            shortPitch: string;
            longDescription: string;
            keyBenefits: string[];
            targetBuyer: string;
          }>({
            model,
            systemInstruction:
              'You are an e-commerce & digital product copywriter. Write accurate, grounded product positioning using confirmed business facts.',
            prompt: `${ctx.promptBlock}\n\nProduct Name: ${productName}\nProduct Type: ${productType}\nReturn JSON.`,
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                headline: { type: Type.STRING },
                shortPitch: { type: Type.STRING },
                longDescription: { type: Type.STRING },
                keyBenefits: { type: Type.ARRAY, items: { type: Type.STRING } },
                targetBuyer: { type: Type.STRING },
              },
              required: ['headline', 'shortPitch', 'longDescription', 'keyBenefits', 'targetBuyer'],
            },
            adapter: deps.geminiAdapter,
            validateParsed: (p: any) => {
              if (!p.headline || !p.longDescription || !Array.isArray(p.keyBenefits)) {
                throw new AiProviderError('Product description missing required fields.', 'AI_INVALID_SCHEMA', 422);
              }
              return p;
            },
          });
          return { result: out.data, model: out.model, traceId: out.traceId };
        },
      });

      return res.json(envelope);
    } catch (err) {
      return sendErrorResponse(res, err, requestId);
    }
  });

  /**
   * 9. Lead-Gen Funnel Stage Generator (`funnel_ai_stage`)
   */
  router.post('/funnel/stage', requireAuth, async (req: Request, res: Response) => {
    const { requestId, idempotencyKey } = extractRequestAndIdempotencyKeys(req);
    const uid = rejectCrossUserIfPresent(req, res, requestId);
    if (!uid) return;

    try {
      const model = assertSupportedTextModel(req.body?.model);
      const stageName = normalizeInputText(req.body?.stageName || 'optin', 'stageName', 120);
      const offerSummary =
        typeof req.body?.offerSummary === 'string' && req.body.offerSummary.trim()
          ? normalizeInputText(req.body.offerSummary, 'offerSummary', 1000)
          : 'Core lead magnet & consultation offer';

      const envelope = await executeSafeAiGeneration({
        db: deps.getDb(),
        uid,
        operationKey: 'funnel_ai_stage',
        idempotencyKey,
        requestId,
        businessContextRaw: req.body?.businessContext,
        projectId: typeof req.body?.projectId === 'string' ? req.body.projectId : undefined,
        rateGuard,
        adapter: deps.geminiAdapter,
        forcePersistenceFailureForTest: shouldForcePersistFail(req),
        executeAi: async (ctx) => {
          const out = await generateStructuredJsonWithGemini<{
            stageName: string;
            headline: string;
            subheadline: string;
            copyBlocks: string[];
            conversionHooks: string[];
          }>({
            model,
            systemInstruction:
              'You are a funnel conversion strategist. Generate stage copy grounded in confirmed business context.',
            prompt: `${ctx.promptBlock}\n\nFunnel Stage: ${stageName}\nOffer Focus: ${offerSummary}\nReturn JSON.`,
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                stageName: { type: Type.STRING },
                headline: { type: Type.STRING },
                subheadline: { type: Type.STRING },
                copyBlocks: { type: Type.ARRAY, items: { type: Type.STRING } },
                conversionHooks: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['stageName', 'headline', 'subheadline', 'copyBlocks', 'conversionHooks'],
            },
            adapter: deps.geminiAdapter,
            validateParsed: (p: any) => {
              if (!p.headline || !Array.isArray(p.copyBlocks) || p.copyBlocks.length === 0) {
                throw new AiProviderError('Funnel stage output missing required copyBlocks.', 'AI_INVALID_SCHEMA', 422);
              }
              return p;
            },
          });
          return { result: out.data, model: out.model, traceId: out.traceId };
        },
      });

      return res.json(envelope);
    } catch (err) {
      return sendErrorResponse(res, err, requestId);
    }
  });

  /**
   * 10. Webinar Funnel Blueprint Generator (`webinar_ai_generate`)
   */
  router.post('/webinar/generate', requireAuth, async (req: Request, res: Response) => {
    const { requestId, idempotencyKey } = extractRequestAndIdempotencyKeys(req);
    const uid = rejectCrossUserIfPresent(req, res, requestId);
    if (!uid) return;

    try {
      const model = assertSupportedTextModel(req.body?.model);
      const topic = normalizeInputText(req.body?.topic, 'topic', 400);

      const envelope = await executeSafeAiGeneration({
        db: deps.getDb(),
        uid,
        operationKey: 'webinar_ai_generate',
        idempotencyKey,
        requestId,
        businessContextRaw: req.body?.businessContext,
        projectId: typeof req.body?.projectId === 'string' ? req.body.projectId : undefined,
        rateGuard,
        adapter: deps.geminiAdapter,
        forcePersistenceFailureForTest: shouldForcePersistFail(req),
        executeAi: async (ctx) => {
          const out = await generateStructuredJsonWithGemini<{
            webinarTitle: string;
            hook: string;
            agendaPillars: string[];
            offerTransition: string;
            registrationCta: string;
          }>({
            model,
            systemInstruction:
              'You are a high-converting webinar architect. Ground the webinar structure in confirmed user business context.',
            prompt: `${ctx.promptBlock}\n\nWebinar Topic: ${topic}\nReturn JSON.`,
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                webinarTitle: { type: Type.STRING },
                hook: { type: Type.STRING },
                agendaPillars: { type: Type.ARRAY, items: { type: Type.STRING } },
                offerTransition: { type: Type.STRING },
                registrationCta: { type: Type.STRING },
              },
              required: ['webinarTitle', 'hook', 'agendaPillars', 'offerTransition', 'registrationCta'],
            },
            adapter: deps.geminiAdapter,
            validateParsed: (p: any) => {
              if (!p.webinarTitle || !Array.isArray(p.agendaPillars) || p.agendaPillars.length === 0) {
                throw new AiProviderError('Webinar blueprint missing agendaPillars.', 'AI_INVALID_SCHEMA', 422);
              }
              return p;
            },
          });
          return { result: out.data, model: out.model, traceId: out.traceId };
        },
      });

      return res.json(envelope);
    } catch (err) {
      return sendErrorResponse(res, err, requestId);
    }
  });

  /**
   * 11. Authenticated User's Saved AI Generations (`GET /generations`)
   */
  router.get('/generations', requireAuth, async (req: Request, res: Response) => {
    const requestId = `req_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const uid = rejectCrossUserIfPresent(req, res, requestId);
    if (!uid) return;

    const db = deps.getDb();
    if (!db) {
      return res.status(503).json({
        success: false,
        error: 'WALLET_STORAGE_UNAVAILABLE',
        message: 'Database is unavailable.',
        requestId,
      });
    }

    try {
      const limitNum = Math.min(50, Math.max(1, Number(req.query?.limit) || 20));
      const snap = await db
        .collection('users')
        .doc(uid)
        .collection('ai_generations')
        .orderBy('createdAt', 'desc')
        .limit(limitNum)
        .get();

      const items = snap.docs
        .map((d) => d.data())
        .filter((d): d is Record<string, any> => Boolean(d && (!d.uid || d.uid === uid)));

      return res.json({
        success: true,
        requestId,
        uid,
        generations: items,
      });
    } catch (err) {
      return sendErrorResponse(res, err, requestId);
    }
  });

  /**
   * 12. Single Saved AI Generation Lookup (`GET /generations/:generationId`)
   * Scoped strictly to `users/{req.auth.uid}/ai_generations/{generationId}` with explicit owner check.
   */
  router.get('/generations/:generationId', requireAuth, async (req: Request, res: Response) => {
    const requestId = `req_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const uid = rejectCrossUserIfPresent(req, res, requestId);
    if (!uid) return;

    const db = deps.getDb();
    if (!db) {
      return res.status(503).json({
        success: false,
        error: 'WALLET_STORAGE_UNAVAILABLE',
        message: 'Database is unavailable.',
        requestId,
      });
    }

    const generationId = String(req.params.generationId || '').trim();
    if (!generationId) {
      return res.status(400).json({
        success: false,
        error: 'INVALID_GENERATION_ID',
        message: 'generationId is required.',
        requestId,
      });
    }

    try {
      const snap = await db
        .collection('users')
        .doc(uid)
        .collection('ai_generations')
        .doc(generationId)
        .get();

      if (!snap.exists) {
        return res.status(404).json({
          success: false,
          error: 'GENERATION_NOT_FOUND',
          message: 'Saved AI generation not found for authenticated user.',
          requestId,
        });
      }

      const data = snap.data()!;
      if (data.uid && data.uid !== uid) {
        return res.status(403).json({
          success: false,
          error: 'FORBIDDEN_CROSS_USER_ACCESS',
          message: 'Cannot access another user generation record.',
          requestId,
        });
      }

      return res.json({
        success: true,
        requestId,
        generation: data,
      });
    } catch (err) {
      return sendErrorResponse(res, err, requestId);
    }
  });

  return router;
}
