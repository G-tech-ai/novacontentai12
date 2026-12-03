/**
 * NovaContentAI — Phase 3 Core AI Functionality, Generation Reliability & Credit Charging Test Suite
 *
 * ISOLATED TEST HARNESS — Uses dedicated synthetic test identities (`test_ai_user_a`, `test_ai_user_b`),
 * ACID-transactional InMemoryTransactionalFirestore, and an injected mock GeminiGatewayAdapter.
 * Never touches real customer records, production Firestore, live Gemini billing, or local `data/*.json`.
 */

import assert from 'node:assert/strict';
import express from 'express';
import http from 'node:http';
import type { DecodedIdToken } from 'firebase-admin/auth';
import {
  getCreditTransactionHistory,
  getWalletBalance,
  grantCredits,
  type FirestoreCollectionRefLike,
  type FirestoreDocRefLike,
  type FirestoreDocSnapshotLike,
  type FirestoreLike,
  type FirestoreQueryLike,
  type FirestoreQuerySnapshotLike,
  type FirestoreTransactionLike,
} from './services/creditWalletService';
import { SERVER_OPERATION_COSTS } from './services/creditPricingCatalog';
import type { GeminiGatewayAdapter } from './services/aiModelGateway';
import { createHardenedAiRouter } from './routes/hardenedAiRoutes';

class InMemoryTransactionalFirestore implements FirestoreLike {
  private docs = new Map<string, { version: number; data: Record<string, any> }>();
  private txChain: Promise<unknown> = Promise.resolve();

  seed(path: string, data: Record<string, any>) {
    this.docs.set(path, { version: 1, data: structuredClone(data) });
  }

  peek(path: string): Record<string, any> | undefined {
    const rec = this.docs.get(path);
    return rec ? structuredClone(rec.data) : undefined;
  }

  countDocsUnderPrefix(prefix: string): number {
    let count = 0;
    const expectedSegments = prefix.split('/').length + 1;
    for (const docPath of this.docs.keys()) {
      if (docPath.startsWith(`${prefix}/`) && docPath.split('/').length === expectedSegments) {
        count++;
      }
    }
    return count;
  }

  collection(name: string): FirestoreCollectionRefLike {
    return new InMemoryCollectionRef(this, name);
  }

  async runTransaction<T>(fn: (tx: FirestoreTransactionLike) => Promise<T>): Promise<T> {
    const execute = async (): Promise<T> => {
      const stagedWrites: Array<{ path: string; data: Record<string, any>; merge: boolean }> = [];
      let hasWritten = false;

      const tx: FirestoreTransactionLike = {
        get: async (ref: FirestoreDocRefLike): Promise<FirestoreDocSnapshotLike> => {
          if (hasWritten) {
            throw new Error('Firestore transactions require all reads before writes.');
          }
          const rec = this.docs.get(ref.path!);
          return {
            exists: Boolean(rec),
            id: ref.id,
            data: () => (rec ? structuredClone(rec.data) : undefined),
          };
        },
        set: (ref: FirestoreDocRefLike, data: Record<string, any>, options?: { merge?: boolean }) => {
          hasWritten = true;
          stagedWrites.push({
            path: ref.path!,
            data: structuredClone(data),
            merge: Boolean(options?.merge),
          });
        },
      };

      const result = await fn(tx);

      for (const write of stagedWrites) {
        const existing = this.docs.get(write.path);
        const nextVersion = (existing?.version ?? 0) + 1;
        const nextData =
          write.merge && existing
            ? { ...structuredClone(existing.data), ...structuredClone(write.data) }
            : structuredClone(write.data);
        this.docs.set(write.path, { version: nextVersion, data: nextData });
      }

      return result;
    };

    const run = this.txChain.then(execute, execute);
    this.txChain = run.catch(() => {});
    return run;
  }

  _getDoc(path: string): FirestoreDocSnapshotLike {
    const rec = this.docs.get(path);
    const id = path.split('/').pop() || '';
    return {
      exists: Boolean(rec),
      id,
      data: () => (rec ? structuredClone(rec.data) : undefined),
    };
  }

  _queryCollection(prefix: string, orderDesc: boolean, limitCount: number): FirestoreQuerySnapshotLike {
    const matched: Array<{ id: string; data: Record<string, any> }> = [];
    const expectedSegments = prefix.split('/').length + 1;

    for (const [docPath, rec] of this.docs.entries()) {
      if (docPath.startsWith(`${prefix}/`) && docPath.split('/').length === expectedSegments) {
        matched.push({ id: docPath.split('/').pop()!, data: structuredClone(rec.data) });
      }
    }

    matched.sort((a, b) => {
      const ca = String(a.data.createdAt || '');
      const cb = String(b.data.createdAt || '');
      return orderDesc ? cb.localeCompare(ca) : ca.localeCompare(cb);
    });

    return {
      docs: matched.slice(0, limitCount).map((item) => ({
        exists: true,
        id: item.id,
        data: () => structuredClone(item.data),
      })),
    };
  }
}

class InMemoryDocRef implements FirestoreDocRefLike {
  constructor(
    private db: InMemoryTransactionalFirestore,
    public readonly path: string,
    public readonly id: string
  ) {}

  async get(): Promise<FirestoreDocSnapshotLike> {
    return this.db._getDoc(this.path);
  }

  collection(name: string): FirestoreCollectionRefLike {
    return new InMemoryCollectionRef(this.db, `${this.path}/${name}`);
  }
}

class InMemoryCollectionRef implements FirestoreCollectionRefLike {
  private orderDesc = true;
  private limitCount = 100;

  constructor(private db: InMemoryTransactionalFirestore, private prefix: string) {}

  doc(id?: string): FirestoreDocRefLike {
    const docId = id || `auto_${Math.random().toString(36).slice(2, 10)}`;
    return new InMemoryDocRef(this.db, `${this.prefix}/${docId}`, docId);
  }

  orderBy(_field: string, direction: 'asc' | 'desc' = 'asc'): FirestoreQueryLike {
    this.orderDesc = direction === 'desc';
    return this;
  }

  limit(limit: number): FirestoreQueryLike {
    this.limitCount = limit;
    return this;
  }

  async get(): Promise<FirestoreQuerySnapshotLike> {
    return this.db._queryCollection(this.prefix, this.orderDesc, this.limitCount);
  }
}

function makeDecodedToken(uid: string, email: string): DecodedIdToken {
  const now = Math.floor(Date.now() / 1000);
  return {
    aud: 'gen-lang-client-0605981256',
    auth_time: now,
    email,
    email_verified: true,
    exp: now + 3600,
    firebase: { identities: {}, sign_in_provider: 'password' },
    iat: now,
    iss: 'https://securetoken.google.com/gen-lang-client-0605981256',
    sub: uid,
    uid,
  };
}

async function runTests() {
  const db = new InMemoryTransactionalFirestore();
  const UID_A = 'test_ai_user_a';
  const UID_B = 'test_ai_user_b';
  const TOKEN_A = 'token_user_a';
  const TOKEN_B = 'token_user_b';

  await grantCredits(db, {
    uid: UID_A,
    amount: 100,
    source: 'starter_free',
    referenceId: 'init_a',
    idempotencyKey: 'init_a',
  });
  await grantCredits(db, {
    uid: UID_B,
    amount: 4, // Less than 5-credit operations for insufficient credit tests
    source: 'starter_free',
    referenceId: 'init_b',
    idempotencyKey: 'init_b',
  });

  // Mock Gemini gateway state
  let currentEnv: NodeJS.ProcessEnv = { GEMINI_API_KEY: 'test_gemini_key_valid_1234567890' };
  let geminiCallCount = 0;
  let capturedPrompts: string[] = [];
  let textBehavior:
    | 'normal'
    | 'empty'
    | 'malformed_json'
    | 'timeout'
    | 'rate_limit_always'
    | 'rate_limit_then_ok'
    | 'hallucinate_email_in_lead'
    | 'slow_parallel' = 'normal';
  let transientCount = 0;
  let imageBehavior: 'normal' | 'empty' = 'normal';

  const geminiAdapter: GeminiGatewayAdapter = {
    getEnv: () => currentEnv,
    generateTextOrJson: async (params) => {
      geminiCallCount++;
      capturedPrompts.push(params.contents);

      if (textBehavior === 'slow_parallel') {
        await new Promise((r) => setTimeout(r, 150));
      }
      if (textBehavior === 'timeout') {
        throw new Error('Request timed out');
      }
      if (textBehavior === 'rate_limit_always') {
        const err: any = new Error('429 RESOURCE_EXHAUSTED');
        err.status = 429;
        throw err;
      }
      if (textBehavior === 'rate_limit_then_ok') {
        transientCount++;
        if (transientCount === 1) {
          const err: any = new Error('429 RESOURCE_EXHAUSTED');
          err.status = 429;
          throw err;
        }
      }
      if (textBehavior === 'empty') {
        return { text: '   ' };
      }
      if (textBehavior === 'malformed_json') {
        return { text: '{broken-json:::' };
      }

      const lowerPrompt = params.contents.toLowerCase();
      if (lowerPrompt.includes('icp target customer profiles')) {
        if (textBehavior === 'hallucinate_email_in_lead') {
          return {
            text: JSON.stringify({
              searchQuerySuggestions: ['"Property Manager" "Austin"'],
              prospectProfiles: [
                {
                  archetypeTitle: 'Fake Lead With PII',
                  decisionMakerRole: 'Director',
                  companyProfile: 'Acme Realty',
                  buyingTriggers: ['Expansion'],
                  qualificationQuestions: ['Budget?'],
                  outreachAngle: 'Email john.fake@acmerealestate.com directly.',
                },
              ],
            }),
          };
        }
        return {
          text: JSON.stringify({
            searchQuerySuggestions: ['"Real Estate Broker" "Austin TX"'],
            prospectProfiles: [
              {
                archetypeTitle: 'Independent Residential Brokerage Principal',
                decisionMakerRole: 'Managing Broker',
                companyProfile: '10-40 agent boutique brokerage in growing metro',
                buyingTriggers: ['New listing slowdown', 'High portal ad CPL'],
                qualificationQuestions: ['How are agents nurturing seller leads today?'],
                outreachAngle: 'Automate neighborhood market reports and seller intake funnels.',
              },
            ],
          }),
        };
      }

      if (lowerPrompt.includes('launch goal:')) {
        return {
          text: JSON.stringify({
            businessOverview: 'Tailored launchpad overview',
            valueProposition: 'Verified value proposition',
            targetAudienceSummary: 'Focused ICP',
            launchSteps: [{ phase: 'Week 1', objective: 'Positioning', deliverables: ['Offer Sheet'] }],
            kpis: ['Qualified Demos'],
          }),
        };
      }

      if (lowerPrompt.includes('objective:')) {
        return {
          text: JSON.stringify({
            campaignTitle: 'Grounded Growth Campaign',
            positioning: 'Clear business positioning',
            targetSegments: [{ segment: 'Core Buyer', hook: 'Save 10h/week', cta: 'Book Audit' }],
            channels: [{ channel: 'LinkedIn', role: 'Demand Gen', objective: 'Leads' }],
            weeklyPlan: ['Week 1: Launch offer test'],
          }),
        };
      }

      if (lowerPrompt.includes('requested format:')) {
        return {
          text: JSON.stringify({
            headlines: ['Headline One', 'Headline Two'],
            primaryBodyCopy: 'Tailored direct-response copy body.',
            emailSubjects: ['Quick question on Q2 pipeline'],
            socialPosts: [{ platform: 'LinkedIn', copy: 'Actionable insight post.' }],
            ctas: ['Start Trial'],
          }),
        };
      }

      if (lowerPrompt.includes('target section:')) {
        return {
          text: JSON.stringify({
            sectionType: 'hero',
            headline: 'Transformed Hero Headline',
            subheadline: 'Grounded value subheadline',
            bullets: ['Benefit A', 'Benefit B'],
            ctaText: 'Get Started',
            designNotes: 'Clean contrast hierarchy',
          }),
        };
      }

      if (lowerPrompt.includes('product name:')) {
        return {
          text: JSON.stringify({
            headline: 'Product Headline',
            shortPitch: 'One-sentence value pitch.',
            longDescription: 'Detailed grounded product description.',
            keyBenefits: ['Fast setup', 'Reliable workflow'],
            targetBuyer: 'Agency Founders',
          }),
        };
      }

      if (lowerPrompt.includes('funnel stage:')) {
        return {
          text: JSON.stringify({
            stageName: 'optin',
            headline: 'Lead Magnet Opt-In',
            subheadline: 'Clear opt-in subheadline',
            copyBlocks: ['Block 1', 'Block 2'],
            conversionHooks: ['Checklist download'],
          }),
        };
      }

      if (lowerPrompt.includes('webinar topic:')) {
        return {
          text: JSON.stringify({
            webinarTitle: 'Scaling Pipeline Without Ad Waste',
            hook: 'Live 45-minute teardown',
            agendaPillars: ['Offer Clarity', 'Funnel Automation', 'Follow-up'],
            offerTransition: 'Book strategy session',
            registrationCta: 'Reserve Free Seat',
          }),
        };
      }

      // Default Co-Founder response
      return {
        text: JSON.stringify({
          reply: `Strategic advice anchored to your input (${params.contents.includes('Skyline Luxury') ? 'Real Estate' : 'SaaS'}).`,
          detectedIndustry: params.contents.includes('Skyline Luxury') ? 'Real Estate' : 'B2B SaaS',
          recommendations: ['Tighten hero offer', 'Align lead capture CTA'],
          confirmedUserFactsUsed: ['businessName', 'industry'],
          aiAssumptions: ['Assumes 30-day sales cycle'],
        }),
      };
    },
    generateImage: async () => {
      geminiCallCount++;
      if (imageBehavior === 'empty') {
        return { mimeType: undefined, base64Data: undefined };
      }
      return {
        mimeType: 'image/png',
        base64Data: Buffer.from('fake_png_bytes_for_phase3_verification').toString('base64'),
      };
    },
  };

  const app = express();
  app.use(express.json());
  app.use(
    '/api/v2/ai',
    createHardenedAiRouter({
      getDb: () => db,
      authOptions: {
        verifyIdToken: async (token) => {
          if (token === TOKEN_A) return makeDecodedToken(UID_A, 'usera@example.com');
          if (token === TOKEN_B) return makeDecodedToken(UID_B, 'userb@example.com');
          throw new Error('Invalid or expired token');
        },
      },
      geminiAdapter,
      rateLimiterPolicy: {
        maxPerMinutePerUser: 20,
        maxPerMinutePerOperation: 8,
        windowMs: 60_000,
      },
      allowTestHooks: true,
    })
  );

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as any;
  const baseUrl = `http://127.0.0.1:${addr.port}/api/v2/ai`;

  async function req(
    path: string,
    opts: { method?: string; token?: string; headers?: Record<string, string>; body?: any } = {}
  ) {
    const res = await fetch(`${baseUrl}${path}`, {
      method: opts.method || 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
        ...(opts.headers || {}),
      },
      ...(opts.body !== undefined ? { body: JSON.stringify(opts.body) } : {}),
    });
    const json = await res.json();
    return { status: res.status, headers: res.headers, json };
  }

  try {
    console.log('1. Testing Authentication & Cross-User Spoofing Protection...');
    const noAuth = await req('/co-founder', { body: { prompt: 'Help me' } });
    assert.equal(noAuth.status, 401);

    const badAuth = await req('/co-founder', { token: 'expired_token', body: { prompt: 'Help me' } });
    assert.equal(badAuth.status, 401);

    const spoofRes = await req('/co-founder', {
      token: TOKEN_A,
      body: { userId: UID_B, prompt: 'Help me' },
    });
    assert.equal(spoofRes.status, 403);
    assert.equal(spoofRes.json.error, 'FORBIDDEN_CROSS_USER_ACCESS');

    console.log('2. Testing Missing GEMINI_API_KEY Fail-Closed (Zero Charge, No Mock)...');
    currentEnv = {};
    const unconfRes = await req('/co-founder', {
      token: TOKEN_A,
      body: { prompt: 'Audit my funnel' },
    });
    assert.equal(unconfRes.status, 503);
    assert.equal(unconfRes.json.error, 'AI_PROVIDER_NOT_CONFIGURED');
    assert.equal((await getWalletBalance(db, UID_A)).credits, 100);
    currentEnv = { GEMINI_API_KEY: 'test_gemini_key_valid_1234567890' };

    console.log('3. Testing Deprecated/Unsupported Model Rejection...');
    const badTextModel = await req('/launchpad/plan', {
      token: TOKEN_A,
      body: { model: 'gemini-3.8-flash', goal: 'Launch fast' },
    });
    assert.equal(badTextModel.status, 400);
    assert.equal(badTextModel.json.error, 'UNSUPPORTED_AI_MODEL');
    assert.equal((await getWalletBalance(db, UID_A)).credits, 100);

    const badImgModel = await req('/brand/image', {
      token: TOKEN_A,
      body: { model: 'imagen-3.0-generate-002', prompt: 'Hero photo' },
    });
    assert.equal(badImgModel.status, 400);
    assert.equal(badImgModel.json.error, 'UNSUPPORTED_AI_MODEL');
    assert.equal((await getWalletBalance(db, UID_A)).credits, 100);

    console.log('4. Testing Oversized Prompt Rejection & Insufficient Credits Check...');
    const hugeRes = await req('/co-founder', {
      token: TOKEN_A,
      body: { prompt: 'A'.repeat(17_000) },
    });
    assert.equal(hugeRes.status, 400);
    assert.equal(hugeRes.json.error, 'PAYLOAD_TOO_LARGE');
    assert.equal((await getWalletBalance(db, UID_A)).credits, 100);

    const insuffRes = await req('/campaign/strategy', {
      token: TOKEN_B, // has 4 credits, campaign_strategy costs 5
      body: { objective: 'Lead Gen' },
    });
    assert.equal(insuffRes.status, 402);
    assert.equal(insuffRes.json.error, 'INSUFFICIENT_CREDITS');
    assert.equal((await getWalletBalance(db, UID_B)).credits, 4);

    console.log('5. Testing Automatic Atomic Refunds on Provider Failures...');
    // 5a. Timeout
    textBehavior = 'timeout';
    const timeoutRes = await req('/launchpad/plan', {
      token: TOKEN_A,
      headers: { 'Idempotency-Key': 'idem_retry_after_timeout' },
      body: { goal: 'Launch brokerage site' },
    });
    assert.equal(timeoutRes.status, 504);
    assert.equal(timeoutRes.json.error, 'AI_PROVIDER_TIMEOUT');
    assert.equal((await getWalletBalance(db, UID_A)).credits, 100);

    // 5b. Retry same Idempotency-Key after refunded timeout succeeds & increments attempt
    textBehavior = 'normal';
    const retryOkRes = await req('/launchpad/plan', {
      token: TOKEN_A,
      headers: { 'Idempotency-Key': 'idem_retry_after_timeout' },
      body: { goal: 'Launch brokerage site' },
    });
    assert.equal(retryOkRes.status, 200);
    assert.equal(retryOkRes.json.idempotentReplay, false);
    assert.equal(retryOkRes.json.costCharged, SERVER_OPERATION_COSTS.launchpad_plan);
    assert.equal(retryOkRes.json.remainingCredits, 95);
    assert.equal((await getWalletBalance(db, UID_A)).credits, 95);

    // 5c. Duplicate replay with same Idempotency-Key -> cached result, 0 AI calls, 0 extra charge
    const callsBeforeReplay = geminiCallCount;
    const replayRes = await req('/launchpad/plan', {
      token: TOKEN_A,
      headers: { 'Idempotency-Key': 'idem_retry_after_timeout' },
      body: { goal: 'Launch brokerage site' },
    });
    assert.equal(replayRes.status, 200);
    assert.equal(replayRes.json.idempotentReplay, true);
    assert.equal(replayRes.json.generationId, retryOkRes.json.generationId);
    assert.equal(geminiCallCount, callsBeforeReplay);
    assert.equal((await getWalletBalance(db, UID_A)).credits, 95);

    // 5d. Empty / Malformed JSON / Persistent 429 exhaustion -> auto refund
    for (const mode of ['empty', 'malformed_json', 'rate_limit_always'] as const) {
      textBehavior = mode;
      const failRes = await req('/campaign/strategy', {
        token: TOKEN_A,
        body: { objective: `test_${mode}` },
      });
      assert.equal(failRes.status >= 422, true);
      assert.equal((await getWalletBalance(db, UID_A)).credits, 95);
    }

    // 5e. Transient 429 that recovers on retry -> succeeds once cleanly
    textBehavior = 'rate_limit_then_ok';
    transientCount = 0;
    const transientRes = await req('/copy/suite', {
      token: TOKEN_A,
      body: { format: 'Launch Emails', angle: 'ROI clarity' },
    });
    assert.equal(transientRes.status, 200);
    assert.equal(transientRes.json.costCharged, 3);
    assert.equal((await getWalletBalance(db, UID_A)).credits, 92);
    textBehavior = 'normal';

    console.log('6. Testing Forced Persistence Failure Auto-Refund...');
    const persistFailRes = await req('/products/description', {
      token: TOKEN_A,
      headers: {
        'Idempotency-Key': 'idem_persist_fail_1',
        'x-test-force-persist-fail': '1',
      },
      body: { productName: 'AI Growth Playbook' },
    });
    assert.equal(persistFailRes.status, 500);
    assert.equal(persistFailRes.json.error, 'AI_PERSISTENCE_FAILED');
    assert.equal((await getWalletBalance(db, UID_A)).credits, 92);

    console.log('7. Testing Business Context Grounding & Non-Hallucination Guardrails...');
    capturedPrompts = [];
    const realEstateRes = await req('/co-founder', {
      token: TOKEN_A,
      body: {
        prompt: 'What offer should I lead with?',
        businessContext: {
          questionnaire: {
            businessName: 'Skyline Luxury Realty',
            industry: 'Residential Real Estate',
            location: 'Austin, TX',
            targetAudience: 'Relocating executives buying $1.5M+ homes',
          },
        },
        cost: 0, // Attempted client cost tampering -> must still charge 1 credit
      },
    });
    assert.equal(realEstateRes.status, 200);
    assert.equal(realEstateRes.json.costCharged, 1);
    assert.equal(realEstateRes.json.remainingCredits, 91);
    assert.equal(realEstateRes.json.result.detectedIndustry, 'Real Estate');
    assert.ok(capturedPrompts.some((p) => p.includes('Skyline Luxury Realty') && p.includes('Austin, TX')));

    // Lead Target Profiles rejects fabricated emails & labels honest ICP records
    textBehavior = 'hallucinate_email_in_lead';
    const hallucinatedLeadRes = await req('/leads/target-profiles', {
      token: TOKEN_A,
      body: { niche: 'Real Estate', location: 'Austin, TX' },
    });
    assert.equal(hallucinatedLeadRes.status, 422);
    assert.equal(hallucinatedLeadRes.json.error, 'AI_UNVERIFIED_PII_REJECTED');
    assert.equal((await getWalletBalance(db, UID_A)).credits, 91);

    textBehavior = 'normal';
    const honestLeadRes = await req('/leads/target-profiles', {
      token: TOKEN_A,
      body: {
        businessContext: { questionnaire: { industry: 'Real Estate', location: 'Austin, TX' } },
      },
    });
    assert.equal(honestLeadRes.status, 200);
    assert.equal(honestLeadRes.json.result.recordType, 'ai_target_profile');
    assert.equal(honestLeadRes.json.result.verifiedRealWorldLeads, false);
    assert.equal((await getWalletBalance(db, UID_A)).credits, 86);

    console.log('8. Testing Real Raster Image Generation & Empty Image Auto-Refund...');
    imageBehavior = 'empty';
    const emptyImgRes = await req('/brand/image', {
      token: TOKEN_A,
      body: { prompt: 'Modern minimalist real estate office hero banner' },
    });
    assert.equal(emptyImgRes.status, 422);
    assert.equal(emptyImgRes.json.error, 'AI_IMAGE_EMPTY');
    assert.equal((await getWalletBalance(db, UID_A)).credits, 86);

    imageBehavior = 'normal';
    const okImgRes = await req('/brand/image', {
      token: TOKEN_A,
      body: { prompt: 'Modern minimalist real estate office hero banner', aspectRatio: '16:9' },
    });
    assert.equal(okImgRes.status, 200);
    assert.equal(okImgRes.json.result.assetType, 'raster_image');
    assert.ok(String(okImgRes.json.result.imageUrl).startsWith('data:image/png;base64,'));
    assert.equal((await getWalletBalance(db, UID_A)).credits, 81);

    console.log('9. Testing Remaining Modules & Cross-User Generation Ownership...');
    const pageArchRes = await req('/page-architect/transform', {
      token: TOKEN_A,
      body: { sectionType: 'hero', instruction: 'Sharpen headline for Austin luxury sellers' },
    });
    assert.equal(pageArchRes.status, 200);
    assert.equal(pageArchRes.json.costCharged, 2);

    const funnelRes = await req('/funnel/stage', {
      token: TOKEN_A,
      body: { stageName: 'optin', offerSummary: '2026 Austin Market Guide' },
    });
    assert.equal(funnelRes.status, 200);
    assert.equal(funnelRes.json.costCharged, 3);

    const webinarRes = await req('/webinar/generate', {
      token: TOKEN_A,
      body: { topic: 'Selling Luxury Homes Without Price Cuts' },
    });
    assert.equal(webinarRes.status, 200);
    assert.equal(webinarRes.json.costCharged, 5);

    const ownerList = await req('/generations', { method: 'GET', token: TOKEN_A });
    assert.equal(ownerList.status, 200);
    assert.ok(ownerList.json.generations.length >= 6);

    const ownerGet = await req(`/generations/${webinarRes.json.generationId}`, {
      method: 'GET',
      token: TOKEN_A,
    });
    assert.equal(ownerGet.status, 200);

    // User B cannot read User A's generation
    const crossRead = await req(`/generations/${webinarRes.json.generationId}`, {
      method: 'GET',
      token: TOKEN_B,
    });
    assert.equal(crossRead.status, 404);

    console.log('10. Testing Concurrency Lock (409) & Per-Operation Rate Limiting (429)...');
    textBehavior = 'slow_parallel';
    const [p1, p2] = await Promise.all([
      req('/co-founder', {
        token: TOKEN_A,
        headers: { 'Idempotency-Key': 'idem_concurrent_same' },
        body: { prompt: 'Parallel 1' },
      }),
      req('/co-founder', {
        token: TOKEN_A,
        headers: { 'Idempotency-Key': 'idem_concurrent_same' },
        body: { prompt: 'Parallel 1' },
      }),
    ]);
    const statuses = [p1.status, p2.status].sort();
    assert.deepEqual(statuses, [200, 409]);

    textBehavior = 'normal';
    let hitRateLimit = false;
    for (let i = 0; i < 10; i++) {
      const r = await req('/co-founder', {
        token: TOKEN_A,
        body: { prompt: `Burst ${i}` },
      });
      if (r.status === 429) {
        hitRateLimit = true;
        assert.ok(r.headers.get('retry-after'));
        break;
      }
    }
    assert.equal(hitRateLimit, true);

    const txHistory = await getCreditTransactionHistory(db, UID_A, 100);
    const refunds = txHistory.filter((t) => t.type === 'refund');
    assert.ok(refunds.length >= 6, 'Expected atomic refund audit entries for every simulated failure');
    assert.ok((await getWalletBalance(db, UID_A)).credits >= 0);

    console.log('\nALL PHASE 3 ISOLATED AI TESTS PASSED (10/10 SUITES VERIFIED)');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

runTests().catch((err) => {
  console.error('Phase 3 test suite failed:', err);
  process.exit(1);
});
