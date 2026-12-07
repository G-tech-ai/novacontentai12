/**
 * NovaContentAI — Phase 2C Isolated AppSumo & DealMirror Security Test Suite
 *
 * Tests fail-closed AppSumo verification, webhook HMAC + replay rejection, lifecycle source separation
 * (DealMirror preserved during AppSumo refund), strict DealMirror catalog redemption, concurrency,
 * and admin auth enforcement against dedicated synthetic test records.
 *
 * Never touches live Firestore, customer balances, or `data/*.json` files.
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import express from 'express';
import http from 'node:http';
import type { DecodedIdToken } from 'firebase-admin/auth';
import type {
  FirestoreCollectionRefLike,
  FirestoreDocRefLike,
  FirestoreDocSnapshotLike,
  FirestoreLike,
  FirestoreQueryLike,
  FirestoreQuerySnapshotLike,
  FirestoreTransactionLike,
} from './services/creditWalletService';
import {
  createHardenedAppSumoRouter,
  createHardenedDealMirrorRouter,
} from './routes/hardenedLicensingRoutes';
import type { AppSumoProviderGateway } from './services/licensingSecurityService';

class InMemoryLicensingFirestore implements FirestoreLike {
  private docs = new Map<string, Record<string, any>>();
  private txChain: Promise<unknown> = Promise.resolve();

  seed(path: string, data: Record<string, any>) {
    this.docs.set(path, structuredClone(data));
  }

  peek(path: string): Record<string, any> | undefined {
    const val = this.docs.get(path);
    return val ? structuredClone(val) : undefined;
  }

  collection(name: string): FirestoreCollectionRefLike {
    return new MemCollection(this, name);
  }

  async runTransaction<T>(fn: (tx: FirestoreTransactionLike) => Promise<T>): Promise<T> {
    const exec = async (): Promise<T> => {
      const staged: Array<{ path: string; data: Record<string, any>; merge: boolean }> = [];
      let wrote = false;
      const tx: FirestoreTransactionLike = {
        get: async (ref) => {
          if (wrote) throw new Error('Read-before-write invariant violated');
          const rec = this.docs.get(ref.path!);
          return {
            exists: Boolean(rec),
            id: ref.id,
            data: () => (rec ? structuredClone(rec) : undefined),
          };
        },
        set: (ref, data, options) => {
          wrote = true;
          staged.push({
            path: ref.path!,
            data: structuredClone(data),
            merge: Boolean(options?.merge),
          });
        },
      };
      const result = await fn(tx);
      for (const w of staged) {
        const cur = this.docs.get(w.path);
        this.docs.set(
          w.path,
          w.merge && cur
            ? { ...structuredClone(cur), ...structuredClone(w.data) }
            : structuredClone(w.data)
        );
      }
      return result;
    };
    const next = this.txChain.then(exec, exec);
    this.txChain = next.catch(() => {});
    return next;
  }

  _getDoc(path: string): FirestoreDocSnapshotLike {
    const rec = this.docs.get(path);
    return {
      exists: Boolean(rec),
      id: path.split('/').pop() || '',
      data: () => (rec ? structuredClone(rec) : undefined),
    };
  }
}

class MemDoc implements FirestoreDocRefLike {
  constructor(private db: InMemoryLicensingFirestore, public readonly id: string, public readonly path: string) {}
  async get() { return this.db._getDoc(this.path); }
  collection(name: string) { return new MemCollection(this.db, `${this.path}/${name}`); }
}

class MemCollection implements FirestoreCollectionRefLike {
  constructor(private db: InMemoryLicensingFirestore, private prefix: string) {}
  doc(id?: string) {
    const docId = id || `auto_${Math.random().toString(36).slice(2, 10)}`;
    return new MemDoc(this.db, docId, `${this.prefix}/${docId}`);
  }
  orderBy(): FirestoreQueryLike { return this; }
  limit(): FirestoreQueryLike { return this; }
  async get(): Promise<FirestoreQuerySnapshotLike> { return { docs: [] }; }
}

function makeVerifier(tokens: Record<string, { uid: string; email: string; emailVerified?: boolean; admin?: boolean }>) {
  return async (token: string): Promise<DecodedIdToken> => {
    const match = tokens[token];
    if (!match) throw Object.assign(new Error('Invalid token'), { code: 'auth/argument-error' });
    return {
      uid: match.uid,
      email: match.email,
      email_verified: match.emailVerified ?? true,
      admin: match.admin ?? false,
      aud: 'gen-lang-client-0605981256',
      iss: 'https://securetoken.google.com/gen-lang-client-0605981256',
      sub: match.uid,
      auth_time: Math.floor(Date.now() / 1000),
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600,
      firebase: { identities: {}, sign_in_provider: 'password' },
    } as DecodedIdToken;
  };
}

async function runTests() {
  const UID_A = 'test_lic_user_a';
  const UID_B = 'test_lic_user_b';
  const UID_ADMIN = 'test_lic_admin';
  const ADMIN_EMAIL = 'reachekdave124@gmail.com';

  const db = new InMemoryLicensingFirestore();
  db.seed(`users/${UID_A}`, {
    uid: UID_A,
    email: 'lic-a@example.test',
    credits: 300,
    credits_total: 300,
    credits_used: 0,
    plan: 'Starter Free (300 Credits)',
    isPro: false,
    appsumoTier: 'None',
  });
  db.seed(`users/${UID_B}`, {
    uid: UID_B,
    email: 'lic-b@example.test',
    credits: 300,
    credits_total: 300,
    credits_used: 0,
    plan: 'Starter Free (300 Credits)',
    isPro: false,
    appsumoTier: 'None',
  });
  db.seed('redemptionCodes/DM-TEST-VALID-1001', {
    code: 'DM-TEST-VALID-1001',
    status: 'unused',
    partner: 'DealMirror',
    plan: 'Starter Lifetime (5,000 Credits)',
    credits: 5000,
    timesRedeemed: 0,
    maxRedemptions: 1,
    createdAt: new Date().toISOString(),
  });

  // Mutable env state for fail-closed vs configured tests
  let mockEnv: Record<string, string | undefined> = {};
  const providerGateway: AppSumoProviderGateway = {
    getEnv: () => mockEnv as NodeJS.ProcessEnv,
    fetchLicenseFromApi: async (licenseKey) => {
      if (licenseKey === 'as-valid-tier1-uuid') {
        return { license_key: licenseKey, status: 'active', tier: 1 };
      }
      if (licenseKey === 'as-revoked-uuid') {
        return { license_key: licenseKey, status: 'deactivated', tier: 1 };
      }
      return null;
    },
    exchangeOAuthCode: async ({ code }) => {
      if (code === 'good-oauth-code') return { access_token: 'as-access-tok' };
      throw new Error('Bad code');
    },
    fetchOAuthLicenseDetails: async () => ({
      license_key: 'as-oauth-tier2-uuid',
      status: 'active',
      tier: 2,
    }),
  };

  const authOptions = {
    verifyIdToken: makeVerifier({
      'tok-a': { uid: UID_A, email: 'lic-a@example.test' },
      'tok-b': { uid: UID_B, email: 'lic-b@example.test' },
      'tok-admin': { uid: UID_ADMIN, email: ADMIN_EMAIL, admin: true },
    }),
    getAdminEmails: () => ADMIN_EMAIL,
  };

  const app = express();
  app.use(
    express.json({
      verify: (req: any, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );
  app.use(
    '/api/appsumo',
    createHardenedAppSumoRouter({
      getDb: () => db,
      authOptions,
      providerGateway,
    })
  );
  app.use(
    '/api',
    createHardenedDealMirrorRouter({
      getDb: () => db,
      authOptions,
    })
  );

  const server = await new Promise<http.Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as any).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  async function callApi(
    method: string,
    path: string,
    opts?: { token?: string; body?: any; headers?: Record<string, string> }
  ) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(opts?.headers || {}),
    };
    if (opts?.token) headers.Authorization = `Bearer ${opts.token}`;
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: opts?.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    const json = await res.json();
    return { status: res.status, json };
  }

  let passed = 0;
  async function test(name: string, fn: () => Promise<void>) {
    await fn();
    passed++;
    console.log(`PASS: ${name}`);
  }

  try {
    // 1. Fail-closed when APPSUMO_* secrets are missing
    await test('1. Fail-closed AppSumo verification, activation, OAuth exchange & webhook when secrets missing', async () => {
      mockEnv = {};
      const v = await callApi('POST', '/api/appsumo/verify-license', {
        token: 'tok-a',
        body: { licenseKey: 'any-random-license-key' },
      });
      assert.equal(v.status, 503);
      assert.equal(v.json.valid, false);
      assert.equal(v.json.error, 'APPSUMO_API_KEY_NOT_CONFIGURED');

      const a = await callApi('POST', '/api/appsumo/activate-manual', {
        token: 'tok-a',
        body: { licenseKey: 'as-valid-tier1-uuid', tier: 3 },
      });
      assert.equal(a.status, 503);
      assert.equal(db.peek(`users/${UID_A}`)?.credits, 300);

      const ex = await callApi('POST', '/api/appsumo/exchange', {
        token: 'tok-a',
        body: { code: 'preview-hack' },
      });
      assert.equal(ex.status, 503);
      assert.equal(ex.json.error, 'APPSUMO_OAUTH_NOT_CONFIGURED');

      const wh = await callApi('POST', '/api/appsumo/webhook', {
        body: { event: 'activate', license_key: 'as-valid-tier1-uuid', tier: 3 },
      });
      assert.equal(wh.status, 503);
      assert.equal(wh.json.error, 'APPSUMO_WEBHOOK_SECRET_NOT_CONFIGURED');
    });

    // Enable configured AppSumo test secrets for remaining checks
    mockEnv = {
      APPSUMO_API_KEY: 'test_as_api_key_secret',
      APPSUMO_WEBHOOK_SECRET: 'test_as_webhook_secret',
      APPSUMO_CLIENT_ID: 'test_as_client_id',
      APPSUMO_CLIENT_SECRET: 'test_as_client_secret',
    };

    // 2. Reject forged tier on manual activation & enforce authoritative API Tier 1
    await test('2. Forged client tier ignored; authoritative AppSumo API v2 Tier 1 (5,000) enforced', async () => {
      const res = await callApi('POST', '/api/appsumo/activate-manual', {
        token: 'tok-a',
        body: { licenseKey: 'as-valid-tier1-uuid', tier: 3, credits: 999999 },
      });
      assert.equal(res.status, 200);
      assert.equal(res.json.tier, 1);
      assert.equal(res.json.creditsGranted, 5000);
      assert.equal(res.json.credits, 5300);
      assert.equal(db.peek(`users/${UID_A}`)?.credits, 5300);
      assert.equal(db.peek('appsumoLicenses/as-valid-tier1-uuid')?.tier, 1);
    });

    // 3. Reject cross-account license hijacking & deactivated license
    await test('3. Reject duplicate claim by another user (409) and deactivated license (400)', async () => {
      const hijack = await callApi('POST', '/api/appsumo/activate-manual', {
        token: 'tok-b',
        body: { licenseKey: 'as-valid-tier1-uuid' },
      });
      assert.equal(hijack.status, 409);

      const revoked = await callApi('POST', '/api/appsumo/verify-license', {
        token: 'tok-a',
        body: { licenseKey: 'as-revoked-uuid' },
      });
      assert.equal(revoked.status, 400);
      assert.equal(revoked.json.valid, false);
    });

    // 4. Auth checks on AppSumo endpoints + admin-only /admin/search
    await test('4. Auth enforcement on AppSumo endpoints and admin-only search', async () => {
      const unauthVerify = await callApi('POST', '/api/appsumo/verify-license', {
        body: { licenseKey: 'as-valid-tier1-uuid' },
      });
      assert.equal(unauthVerify.status, 401);

      const unauth = await callApi('POST', '/api/appsumo/activate-manual', {
        headers: { 'x-user-id': UID_A },
        body: { licenseKey: 'as-valid-tier1-uuid' },
      });
      assert.equal(unauth.status, 401);

      const nonAdminSearch = await callApi('GET', '/api/appsumo/admin/search?q=as-valid-tier1-uuid', {
        token: 'tok-a',
      });
      assert.equal(nonAdminSearch.status, 403);

      const adminSearch = await callApi('GET', '/api/appsumo/admin/search?q=as-valid-tier1-uuid', {
        token: 'tok-admin',
      });
      assert.equal(adminSearch.status, 200);
      assert.equal(adminSearch.json.licenses.length, 1);
      assert.ok(adminSearch.json.licenses[0].licenseKeyMasked.includes('****'));
    });

    // 5. DealMirror strict catalog enforcement & concurrent single-use redemption (independent of AppSumo)
    await test('5. DealMirror rejects wildcard/non-catalog codes and redeems catalog code atomically once', async () => {
      const wildcard = await callApi('POST', '/api/redeem-code', {
        token: 'tok-a',
        body: { code: 'DM-FAKE-WILD-5K' },
      });
      assert.equal(wildcard.status, 400);

      // Fire 5 concurrent redemptions of the same unused voucher -> exactly 1 succeeds, 4 fail
      const concurrent = await Promise.all(
        Array.from({ length: 5 }, () =>
          callApi('POST', '/api/redeem-code', {
            token: 'tok-a',
            body: { code: 'DM-TEST-VALID-1001' },
          })
        )
      );
      assert.equal(concurrent.filter((r) => r.status === 200).length, 1);
      assert.equal(concurrent.filter((r) => r.status === 400).length, 4);
      // UID_A had 5,300 (300 starter + 5,000 AppSumo) + 5,000 DealMirror = 10,300
      assert.equal(db.peek(`users/${UID_A}`)?.credits, 10300);
    });

    // 6. Webhook HMAC validation, replay rejection, and AppSumo refund preserving DealMirror
    await test('6. Webhook HMAC/replay protection & AppSumo refund preserves DealMirror balance', async () => {
      // Invalid signature rejected with 401
      const badSig = await callApi('POST', '/api/appsumo/webhook', {
        headers: {
          'x-appsumo-timestamp': String(Math.floor(Date.now() / 1000)),
          'x-appsumo-signature': 'deadbeef',
        },
        body: { event: 'deactivate', license_key: 'as-valid-tier1-uuid' },
      });
      assert.equal(badSig.status, 401);

      // Stale replay timestamp (> 5 min) rejected with 401 even with valid HMAC
      const staleTs = String(Math.floor(Date.now() / 1000) - 600);
      const refundBody = { event: 'deactivate', license_key: 'as-valid-tier1-uuid' };
      const rawRefund = JSON.stringify(refundBody);
      const staleHmac = crypto
        .createHmac('sha256', mockEnv.APPSUMO_WEBHOOK_SECRET!)
        .update(`${staleTs}${rawRefund}`)
        .digest('hex');

      const staleRes = await fetch(`${baseUrl}/api/appsumo/webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-appsumo-timestamp': staleTs,
          'x-appsumo-signature': staleHmac,
        },
        body: rawRefund,
      });
      assert.equal(staleRes.status, 401);

      // AppSumo portal test:true probe for activate returns 200 { event: 'activate', success: true } without mutating DB
      const testPing = await callApi('POST', '/api/appsumo/webhook', {
        body: { event: 'activate', license_key: 'test-probe-key', test: true },
      });
      assert.equal(testPing.status, 200);
      assert.equal(testPing.json.success, true);
      assert.equal(testPing.json.event, 'activate');
      assert.equal(db.peek('appsumoLicenses/test-probe-key'), undefined);

      // AppSumo placeholder key 'test' and dummy UUID without test:true return 200 { event: 'activate', success: true } without mutating DB
      const placeholderKeyPing = await callApi('POST', '/api/appsumo/webhook', {
        body: { event: 'activate', license_key: 'test' },
      });
      assert.equal(placeholderKeyPing.status, 200);
      assert.equal(placeholderKeyPing.json.success, true);
      assert.equal(placeholderKeyPing.json.event, 'activate');
      assert.equal(db.peek('appsumoLicenses/test'), undefined);

      const zeroUuidPing = await callApi('POST', '/api/appsumo/webhook', {
        body: { event: 'activate', license_key: '00000000-0000-0000-0000-000000000000' },
      });
      assert.equal(zeroUuidPing.status, 200);
      assert.equal(zeroUuidPing.json.success, true);
      assert.equal(zeroUuidPing.json.event, 'activate');

      // Keyless activate portal connectivity probe returns 200 { event: 'activate', success: true } when secrets are configured
      const keylessActivatePing = await callApi('POST', '/api/appsumo/webhook', {
        body: { event: 'activate' },
      });
      assert.equal(keylessActivatePing.status, 200);
      assert.equal(keylessActivatePing.json.success, true);
      assert.equal(keylessActivatePing.json.event, 'activate');

      // Fresh /webhook1 endpoint parity: GET health, test probe, 401 bad signature, and signed activate
      const wh1Get = await callApi('GET', '/api/appsumo/webhook1');
      assert.equal(wh1Get.status, 200);
      assert.equal(wh1Get.json.success, true);

      const wh1Test = await callApi('POST', '/api/appsumo/webhook1', {
        body: { event: 'activate', license_key: 'test-probe-key', test: true },
      });
      assert.equal(wh1Test.status, 200);
      assert.equal(wh1Test.json.success, true);
      assert.equal(wh1Test.json.event, 'activate');

      const wh1BadSig = await callApi('POST', '/api/appsumo/webhook1', {
        headers: {
          'x-appsumo-timestamp': String(Math.floor(Date.now() / 1000)),
          'x-appsumo-signature': 'deadbeef',
        },
        body: { event: 'activate', license_key: 'as-webhook1-uuid' },
      });
      assert.equal(wh1BadSig.status, 401);

      const wh1Ts = String(Math.floor(Date.now() / 1000));
      const wh1Raw = JSON.stringify({ event: 'activate', license_key: 'as-webhook1-uuid', tier: 1 });
      const wh1Sig = crypto
        .createHmac('sha256', mockEnv.APPSUMO_WEBHOOK_SECRET!)
        .update(`${wh1Ts}${wh1Raw}`)
        .digest('hex');
      const wh1LiveRes = await fetch(`${baseUrl}/api/appsumo/webhook1`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-appsumo-timestamp': wh1Ts,
          'x-appsumo-signature': wh1Sig,
        },
        body: wh1Raw,
      });
      assert.equal(wh1LiveRes.status, 200);
      const wh1LiveJson = await wh1LiveRes.json();
      assert.equal(wh1LiveJson.success, true);
      assert.equal(wh1LiveJson.event, 'activate');
      assert.equal(db.peek('appsumoLicenses/as-webhook1-uuid')?.status, 'active');

      // Signed live activate event returns 200 { event: 'activate', success: true } and persists license state
      const liveActivateTs = String(Math.floor(Date.now() / 1000));
      const rawActivate = JSON.stringify({ event: 'activate', license_key: 'as-live-activate-uuid', tier: 1 });
      const liveActivateSig = crypto
        .createHmac('sha256', mockEnv.APPSUMO_WEBHOOK_SECRET!)
        .update(`${liveActivateTs}${rawActivate}`)
        .digest('hex');
      const liveActivateRes = await fetch(`${baseUrl}/api/appsumo/webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-appsumo-timestamp': liveActivateTs,
          'x-appsumo-signature': liveActivateSig,
        },
        body: rawActivate,
      });
      assert.equal(liveActivateRes.status, 200);
      const liveActivateJson = await liveActivateRes.json();
      assert.equal(liveActivateJson.success, true);
      assert.equal(liveActivateJson.event, 'activate');
      assert.equal(db.peek('appsumoLicenses/as-live-activate-uuid')?.status, 'active');

      // Signed activate event when Firestore Admin throws 7 PERMISSION_DENIED still returns 200 { event: 'activate', success: true } via fallback
      const permissionDeniedApp = express();
      permissionDeniedApp.use(express.json({ verify: (req: any, _res, buf) => { req.rawBody = buf; } }));
      let fallbackInvoked = false;
      permissionDeniedApp.use('/api/appsumo', createHardenedAppSumoRouter({
        getDb: () => ({
          collection: () => { throw new Error('7 PERMISSION_DENIED: Missing or insufficient permissions.'); },
          runTransaction: async () => { throw new Error('7 PERMISSION_DENIED: Missing or insufficient permissions.'); },
        } as unknown as FirestoreLike),
        authOptions,
        providerGateway,
        processWebhookFallback: async (payload) => {
          fallbackInvoked = true;
          return { event: payload.event, success: true, status: 'event_processed' };
        },
      }));
      const pdServer = await new Promise<http.Server>((resolve) => {
        const s = permissionDeniedApp.listen(0, '127.0.0.1', () => resolve(s));
      });
      try {
        const pdPort = (pdServer.address() as any).port;
        const pdTs = String(Math.floor(Date.now() / 1000));
        const pdRaw = JSON.stringify({ event: 'activate', license_key: 'as-pd-activate-uuid', tier: 1 });
        const pdSig = crypto.createHmac('sha256', mockEnv.APPSUMO_WEBHOOK_SECRET!).update(`${pdTs}${pdRaw}`).digest('hex');
        const pdRes = await fetch(`http://127.0.0.1:${pdPort}/api/appsumo/webhook`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-appsumo-timestamp': pdTs, 'x-appsumo-signature': pdSig },
          body: pdRaw,
        });
        assert.equal(pdRes.status, 200);
        const pdJson = await pdRes.json();
        assert.equal(pdJson.success, true);
        assert.equal(pdJson.event, 'activate');
        assert.equal(fallbackInvoked, true);
      } finally {
        await new Promise<void>((resolve) => pdServer.close(() => resolve()));
      }

      // Valid signed genuine AppSumo refund revokes ONLY the 5,000 AppSumo credits, preserving 300 starter + 5,000 DealMirror = 5,300!
      const freshTs = String(Math.floor(Date.now() / 1000));
      const freshHmac = crypto
        .createHmac('sha256', mockEnv.APPSUMO_WEBHOOK_SECRET!)
        .update(`${freshTs}${rawRefund}`)
        .digest('hex');

      const validRefund = await fetch(`${baseUrl}/api/appsumo/webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-appsumo-timestamp': freshTs,
          'x-appsumo-signature': freshHmac,
        },
        body: rawRefund,
      });
      assert.equal(validRefund.status, 200);
      const userAfter = db.peek(`users/${UID_A}`);
      assert.equal(userAfter?.credits, 5300);
      assert.equal(userAfter?.appsumoTier, 'None');
      assert.equal(db.peek('appsumoLicenses/as-valid-tier1-uuid')?.status, 'refunded');
    });

    // 7. Fail-closed OAuth exchange + signed pendingToken claim
    await test('7. Fail-closed OAuth exchange & strict pendingToken claim', async () => {
      const ex = await callApi('POST', '/api/appsumo/exchange', {
        body: { code: 'good-oauth-code' },
      });
      assert.equal(ex.status, 200);
      assert.equal(ex.json.requiresAuth, true);
      assert.ok(ex.json.pendingToken);
      assert.equal(ex.json.tier, 2);

      const claim = await callApi('POST', '/api/appsumo/claim-pending', {
        token: 'tok-b',
        body: { pendingToken: ex.json.pendingToken },
      });
      assert.equal(claim.status, 200);
      assert.equal(claim.json.tier, 2);
      assert.equal(claim.json.credits, 15300);
    });

    // 8. Webhook plan_id parsing, message-authenticity header, strict bad-signature rejection (even on test probes), and strict 5-min replay window in both directions
    await test('8. Webhook plan_id parsing & strict 401 on bad signature / >5m timestamp (even on test:true activate)', async () => {
      const warmupRes = await callApi('GET', '/api/appsumo/warmup');
      assert.equal(warmupRes.status, 200);
      assert.equal(warmupRes.json.success, true);
      assert.equal(warmupRes.json.status, 'warm');

      // 8a. Fresh valid signed activate with plan_id + message-authenticity header succeeds cleanly
      const freshMs = String(Date.now());
      const freshPayload = JSON.stringify({
        event: 'activate',
        license_key: 'as-planid-fresh-uuid',
        plan_id: 'novacontent_tier_2',
      });
      const freshSig = crypto
        .createHmac('sha256', mockEnv.APPSUMO_WEBHOOK_SECRET!)
        .update(`${freshMs}${freshPayload}`)
        .digest('hex');

      const freshRes = await fetch(`${baseUrl}/api/appsumo/webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-appsumo-timestamp': freshMs,
          'message-authenticity': freshSig,
        },
        body: freshPayload,
      });
      assert.equal(freshRes.status, 200);
      const freshJson = await freshRes.json();
      assert.equal(freshJson.success, true);
      assert.equal(freshJson.event, 'activate');
      assert.equal(db.peek('appsumoLicenses/as-planid-fresh-uuid')?.tier, 2);
      assert.equal(db.peek('appsumoLicenses/as-planid-fresh-uuid')?.status, 'active');

      // 8b. Signed test:true activate with valid fresh signature succeeds cleanly without mutating DB
      const testProbePayload = JSON.stringify({
        event: 'activate',
        license_key: '00000000-0000-0000-0000-000000000000',
        test: true,
      });
      const validProbeTs = String(Date.now());
      const validProbeSig = crypto
        .createHmac('sha256', mockEnv.APPSUMO_WEBHOOK_SECRET!)
        .update(`${validProbeTs}${testProbePayload}`)
        .digest('hex');
      const validProbeRes = await fetch(`${baseUrl}/api/appsumo/webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-appsumo-timestamp': validProbeTs,
          'x-appsumo-signature': validProbeSig,
        },
        body: testProbePayload,
      });
      assert.equal(validProbeRes.status, 200);

      // 8c. Bad signature on test:true / placeholder UUID MUST return 401
      const badProbeSigRes = await fetch(`${baseUrl}/api/appsumo/webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-appsumo-timestamp': validProbeTs,
          'x-appsumo-signature': '0000deadbeef111122223333444455556666777788889999aaaabbbbccccdddd',
        },
        body: testProbePayload,
      });
      assert.equal(badProbeSigRes.status, 401);

      // 8d. Signature over body WITHOUT timestamp MUST return 401
      const bodyOnlySig = crypto
        .createHmac('sha256', mockEnv.APPSUMO_WEBHOOK_SECRET!)
        .update(testProbePayload)
        .digest('hex');
      const bodyOnlyRes = await fetch(`${baseUrl}/api/appsumo/webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-appsumo-timestamp': validProbeTs,
          'x-appsumo-signature': bodyOnlySig,
        },
        body: testProbePayload,
      });
      assert.equal(bodyOnlyRes.status, 401);

      // 8e. Old timestamp (> 5 min past, ms) on activate (with test:true and live key) MUST return 401
      const oldMs = String(Date.now() - 6 * 60 * 1000);
      const oldProbeSig = crypto
        .createHmac('sha256', mockEnv.APPSUMO_WEBHOOK_SECRET!)
        .update(`${oldMs}${testProbePayload}`)
        .digest('hex');
      const oldProbeRes = await fetch(`${baseUrl}/api/appsumo/webhook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-appsumo-timestamp': oldMs,
          'x-appsumo-signature': oldProbeSig,
        },
        body: testProbePayload,
      });
      assert.equal(oldProbeRes.status, 401);

      // 8f. Future timestamp (> 5 min ahead, ms) on activate MUST return 401
      const futureMs = String(Date.now() + 6 * 60 * 1000);
      const futureActivatePayload = JSON.stringify({
        event: 'activate',
        license_key: 'as-future-ts-uuid',
        tier: 1,
      });
      const futureSig = crypto
        .createHmac('sha256', mockEnv.APPSUMO_WEBHOOK_SECRET!)
        .update(`${futureMs}${futureActivatePayload}`)
        .digest('hex');
      const futureRes = await fetch(`${baseUrl}/api/appsumo/webhook1`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-appsumo-timestamp': futureMs,
          'x-appsumo-signature': futureSig,
        },
        body: futureActivatePayload,
      });
      assert.equal(futureRes.status, 401);
    });

    // 9. Stalled Firestore webhook transaction trips 3.5s timeout fallback well inside AppSumo 10s SLA
    await test('9. Hanging Firestore webhook recovers via 3.5s timeout fallback inside 10s SLA', async () => {
      const stallApp = express();
      stallApp.use(express.json({ verify: (req: any, _res, buf) => { req.rawBody = buf; } }));
      let fallbackCalled = false;
      stallApp.use('/api/appsumo', createHardenedAppSumoRouter({
        getDb: () => ({
          collection: () => ({ doc: () => ({}) }),
          runTransaction: () => new Promise(() => {}), // Never resolves
        } as unknown as FirestoreLike),
        authOptions,
        providerGateway,
        processWebhookFallback: async (payload) => {
          fallbackCalled = true;
          return { event: payload.event, success: true, status: 'event_processed' };
        },
      }));
      const stallServer = await new Promise<http.Server>((resolve) => {
        const s = stallApp.listen(0, '127.0.0.1', () => resolve(s));
      });
      try {
        const stallPort = (stallServer.address() as any).port;
        const ts = String(Math.floor(Date.now() / 1000));
        const raw = JSON.stringify({ event: 'activate', license_key: 'as-stall-uuid', tier: 1 });
        const sig = crypto.createHmac('sha256', mockEnv.APPSUMO_WEBHOOK_SECRET!).update(`${ts}${raw}`).digest('hex');
        const started = Date.now();
        const res = await fetch(`http://127.0.0.1:${stallPort}/api/appsumo/webhook1`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-appsumo-timestamp': ts, 'x-appsumo-signature': sig },
          body: raw,
        });
        const elapsedMs = Date.now() - started;
        assert.equal(res.status, 200);
        const json = await res.json();
        assert.equal(json.success, true);
        assert.equal(json.event, 'activate');
        assert.equal(fallbackCalled, true);
        assert.ok(elapsedMs < 6000, `Expected <6000ms SLA response, got ${elapsedMs}ms`);
      } finally {
        await new Promise<void>((resolve) => stallServer.close(() => resolve()));
      }
    });

    // 10. OAuth exchange, claim-pending, activate-manual, verify-license & user-entitlement survive Firestore PERMISSION_DENIED via fallbackStore without double-exchanging single-use OAuth code
    await test('10. OAuth/manual/verify/entitlement fallback on Firestore PERMISSION_DENIED with single-use code', async () => {
      let oauthCalls = 0;
      const fallbackLicenses = new Map<string, any>();
      const fallbackBalances = new Map<string, number>();

      const fallbackGateway: AppSumoProviderGateway = {
        getEnv: () => mockEnv as NodeJS.ProcessEnv,
        fetchLicenseFromApi: async (licenseKey) => {
          if (licenseKey === 'as-pd-manual-tier1-uuid') {
            return { license_key: licenseKey, status: 'active', plan_id: 'starter_tier1' };
          }
          return null;
        },
        exchangeOAuthCode: async ({ code }) => {
          oauthCalls++;
          if (oauthCalls > 1) throw new Error('Single-use OAuth code already consumed!');
          if (code === 'single-use-pd-code') return { access_token: 'tok-pd' };
          throw new Error('Bad code');
        },
        fetchOAuthLicenseDetails: async () => ({
          license_key: 'as-pd-oauth-tier3-uuid',
          status: 'active',
          tier: 3,
        }),
      };

      const pdApp = express();
      pdApp.use(express.json());
      const makePdCollection = (): any => ({
        doc: () => ({
          get: async () => { throw new Error('7 PERMISSION_DENIED: Missing or insufficient permissions.'); },
          collection: () => makePdCollection(),
        }),
      });
      pdApp.use('/api/appsumo', createHardenedAppSumoRouter({
        getDb: () => ({
          collection: () => makePdCollection(),
          runTransaction: async () => { throw new Error('7 PERMISSION_DENIED: Missing or insufficient permissions.'); },
        } as unknown as FirestoreLike),
        authOptions,
        providerGateway: fallbackGateway,
        fallbackStore: {
          getLicense: (k) => fallbackLicenses.get(k),
          saveLicense: (rec) => { fallbackLicenses.set(rec.licenseKey, rec); },
          activateLicenseForUser: ({ uid, email, cleanKey, tier, planName, monthlyAllowance }) => {
            const cur = fallbackBalances.get(uid) ?? 300;
            const next = cur + monthlyAllowance;
            fallbackBalances.set(uid, next);
            const nowIso = new Date().toISOString();
            fallbackLicenses.set(cleanKey, {
              licenseKey: cleanKey,
              status: 'active',
              tier,
              planName,
              userId: uid,
              userEmail: email || undefined,
              createdAt: nowIso,
              activatedAt: nowIso,
              updatedAt: nowIso,
              lastEvent: 'activate',
            });
            return {
              success: true,
              alreadyLinked: false,
              licenseKeyMasked: `${cleanKey.slice(0, 8)}-****-${cleanKey.slice(-4)}`,
              tier,
              appsumoTier: `Tier ${tier}` as 'Tier 1' | 'Tier 2' | 'Tier 3',
              plan: planName,
              creditsGranted: monthlyAllowance,
              credits: next,
              monthlyAllowance,
              creditResetType: 'monthly_recurring',
              lastResetAt: nowIso,
              nextResetAt: nowIso,
            };
          },
          getUserEntitlement: async ({ uid }) => ({
            success: true,
            userId: uid,
            totalCredits: fallbackBalances.get(uid) ?? 300,
            plan: 'AppSumo Tier 3 Lifetime',
            isPro: true,
            appsumoTier: 'Tier 3',
            creditResetType: 'monthly_recurring',
            monthlyCreditAllowance: 35000,
            lastMonthlyResetAt: new Date().toISOString(),
            nextMonthlyResetAt: new Date().toISOString(),
            marketplaces: {
              appSumo: {
                appsumoTier: 'Tier 3',
                tier: 'Tier 3',
                monthlyAllowance: 35000,
                nextResetAt: new Date().toISOString(),
              },
            },
          }),
        },
      }));

      const pdSrv = await new Promise<http.Server>((resolve) => {
        const s = pdApp.listen(0, '127.0.0.1', () => resolve(s));
      });
      try {
        const pdUrl = `http://127.0.0.1:${(pdSrv.address() as any).port}`;

        // OAuth exchange uses single-use code once despite PERMISSION_DENIED
        const exRes = await fetch(`${pdUrl}/api/appsumo/exchange`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: 'single-use-pd-code' }),
        });
        assert.equal(exRes.status, 200);
        const exJson = await exRes.json();
        assert.equal(oauthCalls, 1);
        assert.equal(exJson.requiresAuth, true);
        assert.equal(exJson.tier, 3);

        // Claim pending onto UID_A via fallbackStore
        const claimRes = await fetch(`${pdUrl}/api/appsumo/claim-pending`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-a' },
          body: JSON.stringify({ pendingToken: exJson.pendingToken }),
        });
        assert.equal(claimRes.status, 200);
        const claimJson = await claimRes.json();
        assert.equal(claimJson.tier, 3);
        assert.equal(claimJson.credits, 35300);

        // Hijack attempt by UID_B still rejected 409 even in fallback mode!
        const hijackRes = await fetch(`${pdUrl}/api/appsumo/claim-pending`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-b' },
          body: JSON.stringify({ pendingToken: exJson.pendingToken }),
        });
        assert.equal(hijackRes.status, 409);

        // Verify & manual activate via AppSumo API v2 under PERMISSION_DENIED
        const verRes = await fetch(`${pdUrl}/api/appsumo/verify-license`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-b' },
          body: JSON.stringify({ licenseKey: 'as-pd-manual-tier1-uuid' }),
        });
        assert.equal(verRes.status, 200);
        assert.equal((await verRes.json()).tier, 1);

        const manRes = await fetch(`${pdUrl}/api/appsumo/activate-manual`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-b' },
          body: JSON.stringify({ licenseKey: 'as-pd-manual-tier1-uuid' }),
        });
        assert.equal(manRes.status, 200);
        assert.equal((await manRes.json()).credits, 5300);

        // User entitlement under PERMISSION_DENIED
        const entRes = await fetch(`${pdUrl}/api/appsumo/user-entitlement`, {
          headers: { Authorization: 'Bearer tok-a' },
        });
        assert.equal(entRes.status, 200);
        assert.equal((await entRes.json()).totalCredits, 35300);
      } finally {
        await new Promise<void>((resolve) => pdSrv.close(() => resolve()));
      }
    });

    // 11. Full AppSumo Security Check lifecycle (activate test:false, duplicate activate, bad sig 401, old ts 401, upgrade/downgrade with custom plan_id, deactivate, and 16 UNAUTHENTICATED fallback)
    await test('11. Full AppSumo Security Check webhook lifecycle & UNAUTHENTICATED fallback', async () => {
      const signAndPost = async (targetBase: string, payloadObj: Record<string, any>, opts?: { ts?: string; sig?: string }) => {
        const ts = opts?.ts ?? String(Date.now());
        const raw = JSON.stringify(payloadObj);
        const sig =
          opts?.sig ??
          crypto
            .createHmac('sha256', mockEnv.APPSUMO_WEBHOOK_SECRET!)
            .update(`${ts}${raw}`)
            .digest('hex');
        const res = await fetch(`${targetBase}/api/appsumo/webhook`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-appsumo-timestamp': ts,
            'x-appsumo-signature': sig,
          },
          body: raw,
        });
        return { status: res.status, json: await res.json() };
      };

      const licKey = 'sec-check-uuid-1234-5678';
      const act1 = await signAndPost(baseUrl, {
        event: 'activate',
        license_key: licKey,
        plan_id: 'novacontentai_custom',
        license_status: 'active',
        test: false,
      });
      assert.equal(act1.status, 200);
      assert.equal(act1.json.success, true);

      // Duplicate activate
      const act2 = await signAndPost(baseUrl, {
        event: 'activate',
        license_key: licKey,
        plan_id: 'novacontentai_custom',
        license_status: 'active',
        test: false,
      });
      assert.equal(act2.status, 200);
      assert.equal(act2.json.success, true);

      // Bad signature -> 401
      const bad = await signAndPost(
        baseUrl,
        { event: 'activate', license_key: licKey, test: false },
        { sig: 'deadbeef00' }
      );
      assert.equal(bad.status, 401);

      // Old timestamp (> 5m) -> 401
      const oldTs = String(Date.now() - 6 * 60 * 1000);
      const oldReq = await signAndPost(
        baseUrl,
        { event: 'activate', license_key: licKey, test: false },
        { ts: oldTs }
      );
      assert.equal(oldReq.status, 401);

      // Upgrade with custom plan_id slug -> 200
      const upg = await signAndPost(baseUrl, {
        event: 'upgrade',
        license_key: 'sec-check-uuid-upg-2222',
        prev_license_key: licKey,
        plan_id: 'novacontentai_plus',
        test: false,
      });
      assert.equal(upg.status, 200);
      assert.equal(upg.json.success, true);

      // Downgrade with custom plan_id slug -> 200
      const dng = await signAndPost(baseUrl, {
        event: 'downgrade',
        license_key: 'sec-check-uuid-dng-3333',
        prev_license_key: 'sec-check-uuid-upg-2222',
        plan_id: 'novacontentai_basic',
        test: false,
      });
      assert.equal(dng.status, 200);
      assert.equal(dng.json.success, true);

      // Deactivate -> 200
      const deact = await signAndPost(baseUrl, {
        event: 'deactivate',
        license_key: 'sec-check-uuid-dng-3333',
        test: false,
      });
      assert.equal(deact.status, 200);
      assert.equal(deact.json.success, true);

      // 16 UNAUTHENTICATED Firestore error falls back cleanly to 200 { success: true }
      const unauthApp = express();
      unauthApp.use(express.json({ verify: (req: any, _res, buf) => { req.rawBody = buf; } }));
      unauthApp.use('/api/appsumo', createHardenedAppSumoRouter({
        getDb: () => ({
          collection: () => ({ doc: () => ({}) }),
          runTransaction: async () => {
            const err: any = new Error('16 UNAUTHENTICATED: Could not refresh access token');
            err.code = 16;
            throw err;
          },
        } as unknown as FirestoreLike),
        authOptions,
        providerGateway,
        processWebhookFallback: async (payload) => ({ event: payload.event, success: true, status: 'event_processed' }),
      }));
      const uSrv = await new Promise<http.Server>((resolve) => {
        const s = unauthApp.listen(0, '127.0.0.1', () => resolve(s));
      });
      try {
        const uUrl = `http://127.0.0.1:${(uSrv.address() as any).port}`;
        const uAct = await signAndPost(uUrl, { event: 'activate', license_key: 'unauth-fb-uuid', test: false });
        assert.equal(uAct.status, 200);
        assert.equal(uAct.json.success, true);
      } finally {
        await new Promise<void>((resolve) => uSrv.close(() => resolve()));
      }
    });

    // 12. Regression checks: trailing slash, micro/nano timestamps, header & secret aliases, in-place upgrade, hyphenated permission-denied fallback
    await test('12. Trailing slash, micro/nano timestamps, secret/header aliases, in-place upgrade & hyphenated fallback', async () => {
      const prevEnv = { ...mockEnv };
      try {
        mockEnv = {
          APPSUMO_API_KEY: '  "quoted_alias_secret_123"  ',
          APPSUMO_LICENSING_KEY: 'licensing_key_alias_456',
          APPSUMO_WEBHOOK_SIGNING_SECRET: 'signing_secret_alias_789',
        };

        // 12a. Trailing slash /api/appsumo/webhook/ with microsecond timestamp + x-appsumo-hmac header + sha256= prefix
        const microTs = String(Date.now() * 1000);
        const microRaw = JSON.stringify({ event: 'activate', license_key: 'as-slash-micro-1111', test: false });
        const microSig =
          'sha256=' +
          crypto
            .createHmac('sha256', 'signing_secret_alias_789')
            .update(`${microTs}${microRaw}`)
            .digest('hex');

        const slashRes = await fetch(`${baseUrl}/api/appsumo/webhook/`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-appsumo-timestamp': microTs,
            'x-appsumo-hmac': microSig,
          },
          body: microRaw,
        });
        assert.equal(slashRes.status, 200);
        assert.equal((await slashRes.json()).success, true);
        assert.equal(db.peek('appsumoLicenses/as-slash-micro-1111')?.status, 'active');

        // 12b. Nanosecond timestamp + quoted secret + x-appsumo-signature-sha256 header
        const nanoTs = String(Date.now() * 1_000_000);
        const nanoRaw = JSON.stringify({ event: 'activate', license_key: 'as-nano-2222', test: false });
        const nanoSig = crypto
          .createHmac('sha256', 'quoted_alias_secret_123')
          .update(`${nanoTs}${nanoRaw}`)
          .digest('hex');
        const nanoRes = await fetch(`${baseUrl}/api/appsumo/webhook`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-appsumo-timestamp': nanoTs,
            'x-appsumo-signature-sha256': nanoSig,
          },
          body: nanoRaw,
        });
        assert.equal(nanoRes.status, 200);
        assert.equal((await nanoRes.json()).success, true);

        // 12c. In-place upgrade where prev_license_key === license_key stays active (not marked migrated)
        const upgTs = String(Math.floor(Date.now() / 1000));
        const upgRaw = JSON.stringify({
          event: 'upgrade',
          license_key: 'as-nano-2222',
          prev_license_key: 'as-nano-2222',
          tier: 2,
          test: false,
        });
        const upgSig = crypto
          .createHmac('sha256', 'licensing_key_alias_456')
          .update(`${upgTs}${upgRaw}`)
          .digest('hex');
        const upgRes = await fetch(`${baseUrl}/api/appsumo/webhook`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-appsumo-timestamp': upgTs,
            'x-appsumo-signature': upgSig,
          },
          body: upgRaw,
        });
        assert.equal(upgRes.status, 200);
        assert.equal((await upgRes.json()).success, true);
        assert.equal(db.peek('appsumoLicenses/as-nano-2222')?.status, 'active');
        assert.equal(db.peek('appsumoLicenses/as-nano-2222')?.tier, 2);
        assert.equal(db.peek('appsumoLicenses/as-nano-2222')?.previousLicenseKey, null);

        // 12d. Hyphenated 'permission-denied' error triggers fallback cleanly
        const hyphenApp = express();
        hyphenApp.use(express.json({ verify: (req: any, _res, buf) => { req.rawBody = buf; } }));
        hyphenApp.use('/api/appsumo', createHardenedAppSumoRouter({
          getDb: () => ({
            collection: () => ({ doc: () => ({}) }),
            runTransaction: async () => { throw new Error('permission-denied: Missing or insufficient permissions'); },
          } as unknown as FirestoreLike),
          authOptions,
          providerGateway,
          processWebhookFallback: async (payload) => ({ event: payload.event, success: true, status: 'event_processed' }),
        }));
        const hSrv = await new Promise<http.Server>((resolve) => {
          const s = hyphenApp.listen(0, '127.0.0.1', () => resolve(s));
        });
        try {
          const hUrl = `http://127.0.0.1:${(hSrv.address() as any).port}`;
          const hTs = String(Math.floor(Date.now() / 1000));
          const hRaw = JSON.stringify({ event: 'activate', license_key: 'as-hyphen-pd-3333', test: false });
          const hSig = crypto
            .createHmac('sha256', 'licensing_key_alias_456')
            .update(`${hTs}${hRaw}`)
            .digest('hex');
          const hRes = await fetch(`${hUrl}/api/appsumo/webhook`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-appsumo-timestamp': hTs,
              'x-appsumo-signature': hSig,
            },
            body: hRaw,
          });
          assert.equal(hRes.status, 200);
          assert.equal((await hRes.json()).success, true);
        } finally {
          await new Promise<void>((resolve) => hSrv.close(() => resolve()));
        }
      } finally {
        mockEnv = prevEnv;
      }
    });

    console.log(`\nALL PHASE 2C LICENSING TESTS PASSED: ${passed}/12 passed, 0 failed (isolated harness)`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

runTests().catch((err) => {
  console.error('Phase 2C test suite failed:', err);
  process.exit(1);
});
