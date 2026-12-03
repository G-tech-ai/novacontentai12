import assert from 'assert';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import express from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import {
  CUSTOMER_PERSISTENCE_COLLECTIONS,
  CustomerPersistenceService,
  InMemoryTransactionalStoreAdapter,
  MASKED_SECRET_PLACEHOLDER,
  MAX_INLINE_MEDIA_BYTES
} from './services/customerPersistenceService.js';
import { createHardenedPersistenceRouter } from './routes/hardenedPersistenceRoutes.js';
import { inspectJsonMigrationDryRun } from './services/jsonMigrationPlan.js';

const TEST_TOKENS: Record<string, DecodedIdToken> = {
  'token-user-a': {
    uid: 'test_p4_uid_a',
    email: 'test_p4_a@example.com',
    email_verified: true,
    aud: 'gen-lang-client-0605981256',
    auth_time: 1700000000,
    exp: 1999999999,
    firebase: { identities: {}, sign_in_provider: 'password' },
    iat: 1700000000,
    iss: 'https://securetoken.google.com/gen-lang-client-0605981256',
    sub: 'test_p4_uid_a'
  },
  'token-user-b': {
    uid: 'test_p4_uid_b',
    email: 'test_p4_b@example.com',
    email_verified: true,
    aud: 'gen-lang-client-0605981256',
    auth_time: 1700000000,
    exp: 1999999999,
    firebase: { identities: {}, sign_in_provider: 'password' },
    iat: 1700000000,
    iss: 'https://securetoken.google.com/gen-lang-client-0605981256',
    sub: 'test_p4_uid_b'
  }
};

function createTestServer(adapter: InMemoryTransactionalStoreAdapter, clockRef: { ms: number }) {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  const persistenceService = new CustomerPersistenceService(adapter, () => {
    clockRef.ms += 1000;
    return new Date(clockRef.ms);
  });

  const router = createHardenedPersistenceRouter({
    persistenceService,
    authOptions: {
      verifyIdToken: async (token: string) => {
        const match = TEST_TOKENS[token];
        if (!match) {
          throw new Error('Invalid test Firebase token');
        }
        return match;
      }
    }
  });

  app.use('/api', router);
  return app;
}

async function startEphemeralServer(app: express.Express): Promise<{ server: http.Server; baseUrl: string }> {
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        throw new Error('Failed to bind ephemeral port');
      }
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

async function closeServer(server: http.Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
}

async function apiJson(
  baseUrl: string,
  method: string,
  urlPath: string,
  options: { token?: string; headers?: Record<string, string>; body?: unknown } = {}
): Promise<{ status: number; body: Record<string, unknown> }> {
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    ...(options.headers ?? {})
  };
  if (options.token) {
    headers.authorization = `Bearer ${options.token}`;
  }

  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined
  });

  const body = (await res.json()) as Record<string, unknown>;
  return { status: res.status, body };
}

function hashDataDirectory(dataDir: string): Record<string, { sha256: string; mtimeMs: number }> {
  const snapshot: Record<string, { sha256: string; mtimeMs: number }> = {};
  if (!fs.existsSync(dataDir)) return snapshot;
  for (const name of fs.readdirSync(dataDir).sort()) {
    const full = path.join(dataDir, name);
    const stat = fs.statSync(full);
    if (stat.isFile()) {
      const hash = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
      snapshot[name] = { sha256: hash, mtimeMs: stat.mtimeMs };
    }
  }
  return snapshot;
}

async function runTests(): Promise<void> {
  const sharedBackend = new InMemoryTransactionalStoreAdapter();
  const clockRef = { ms: Date.UTC(2026, 10, 20, 12, 0, 0) };

  // Start Instance A (simulating Cloud Run Instance #1)
  let instanceA = await startEphemeralServer(createTestServer(sharedBackend, clockRef));
  let passed = 0;

  try {
    // -----------------------------------------------------------------------
    // TEST 1: All 17 customer collections CRUD + bounded pagination
    // -----------------------------------------------------------------------
    for (const col of CUSTOMER_PERSISTENCE_COLLECTIONS) {
      const created = await apiJson(instanceA.baseUrl, 'POST', `/api/v1/persistence/${col}`, {
        token: 'token-user-a',
        body: {
          data: {
            title: `Phase4 synthetic ${col}`,
            status: 'active',
            module: col
          }
        }
      });
      assert.strictEqual(created.status, 201, `Expected 201 for ${col}, got ${created.status}`);
      const rec = created.body.record as { id: string; userId: string; version: number };
      assert.strictEqual(rec.userId, 'test_p4_uid_a');
      assert.strictEqual(rec.version, 1);

      const fetched = await apiJson(instanceA.baseUrl, 'GET', `/api/v1/persistence/${col}/${rec.id}`, {
        token: 'token-user-a'
      });
      assert.strictEqual(fetched.status, 200);
    }

    // Add 5 more CRM deals for cursor pagination testing (total 6)
    for (let i = 1; i <= 5; i += 1) {
      const res = await apiJson(instanceA.baseUrl, 'POST', '/api/v1/persistence/crm_deals', {
        token: 'token-user-a',
        body: { id: `deal_page_${i}`, data: { title: `Deal #${i}`, value: i * 1000 } }
      });
      assert.strictEqual(res.status, 201);
    }

    // Reject oversized limit (> 50)
    const badLimit = await apiJson(instanceA.baseUrl, 'GET', '/api/v1/persistence/crm_deals?limit=200', {
      token: 'token-user-a'
    });
    assert.strictEqual(badLimit.status, 400);

    // Traverse 3 pages of size 2
    const seenIds = new Set<string>();
    let cursor: string | null = null;
    let pageCount = 0;
    do {
      const qs = cursor ? `?limit=2&cursor=${encodeURIComponent(cursor)}` : '?limit=2';
      const page = await apiJson(instanceA.baseUrl, 'GET', `/api/v1/persistence/crm_deals${qs}`, {
        token: 'token-user-a'
      });
      assert.strictEqual(page.status, 200);
      const items = page.body.items as Array<{ id: string }>;
      assert.ok(items.length <= 2);
      for (const item of items) {
        assert.ok(!seenIds.has(item.id), `Duplicate ID across pages: ${item.id}`);
        seenIds.add(item.id);
      }
      cursor = (page.body.nextCursor as string | null) ?? null;
      pageCount += 1;
    } while (cursor);

    assert.strictEqual(seenIds.size, 6, 'Expected all 6 CRM deals across paginated cursor traversal');
    assert.strictEqual(pageCount, 3, 'Expected exactly 3 pages of size 2');
    console.log('PASS [1/8] CRUD across all 17 customer collections & bounded cursor pagination');
    passed += 1;

    // -----------------------------------------------------------------------
    // TEST 2: Multi-instance Cloud Run restart & logout/login persistence
    // -----------------------------------------------------------------------
    const writtenOnA = await apiJson(instanceA.baseUrl, 'PUT', '/api/v1/persistence/projects/proj_primary', {
      token: 'token-user-a',
      body: {
        data: {
          businessName: 'NovaTest Labs',
          niche: 'B2B SaaS',
          onboardingCompleted: true
        }
      }
    });
    assert.strictEqual(writtenOnA.status, 201);

    // Shut down Instance A completely (simulates Cloud Run instance termination + browser refresh/re-login)
    await closeServer(instanceA.server);

    // Boot fresh Instance B wired to the same backing Firestore adapter
    const instanceB = await startEphemeralServer(createTestServer(sharedBackend, clockRef));
    instanceA = instanceB;

    const readOnB = await apiJson(instanceB.baseUrl, 'GET', '/api/v1/persistence/projects/proj_primary', {
      token: 'token-user-a'
    });
    assert.strictEqual(readOnB.status, 200);
    const recB = readOnB.body.record as { version: number; data: { businessName: string } };
    assert.strictEqual(recB.version, 1);
    assert.strictEqual(recB.data.businessName, 'NovaTest Labs');
    console.log('PASS [2/8] Persistence survives simulated Cloud Run instance replacement & re-login');
    passed += 1;

    // -----------------------------------------------------------------------
    // TEST 3: Auth enforcement & cross-user ownership isolation
    // -----------------------------------------------------------------------
    const unauth = await apiJson(instanceB.baseUrl, 'GET', '/api/v1/persistence/projects');
    assert.strictEqual(unauth.status, 401);

    const invalidToken = await apiJson(instanceB.baseUrl, 'GET', '/api/v1/persistence/projects', {
      token: 'forged-token'
    });
    assert.strictEqual(invalidToken.status, 401);

    const spoofHeader = await apiJson(instanceB.baseUrl, 'GET', '/api/v1/persistence/projects', {
      token: 'token-user-b',
      headers: { 'x-user-id': 'test_p4_uid_a' }
    });
    assert.strictEqual(spoofHeader.status, 403);

    const spoofQuery = await apiJson(
      instanceB.baseUrl,
      'GET',
      '/api/v1/persistence/projects?userId=test_p4_uid_a',
      { token: 'token-user-b' }
    );
    assert.strictEqual(spoofQuery.status, 403);

    const spoofBody = await apiJson(instanceB.baseUrl, 'POST', '/api/v1/persistence/projects', {
      token: 'token-user-b',
      body: { userId: 'test_p4_uid_a', data: { businessName: 'Hijacked' } }
    });
    assert.strictEqual(spoofBody.status, 403);

    // User B cannot read, update, or delete User A's project
    const foreignGet = await apiJson(instanceB.baseUrl, 'GET', '/api/v1/persistence/projects/proj_primary', {
      token: 'token-user-b'
    });
    assert.strictEqual(foreignGet.status, 404);

    const foreignPatch = await apiJson(instanceB.baseUrl, 'PATCH', '/api/v1/persistence/projects/proj_primary', {
      token: 'token-user-b',
      body: { data: { businessName: 'Tampered' } }
    });
    assert.strictEqual(foreignPatch.status, 404);

    const foreignDelete = await apiJson(instanceB.baseUrl, 'DELETE', '/api/v1/persistence/projects/proj_primary', {
      token: 'token-user-b'
    });
    assert.strictEqual(foreignDelete.status, 404);

    // User B list sees 0 of User A's projects
    const listB = await apiJson(instanceB.baseUrl, 'GET', '/api/v1/persistence/projects', {
      token: 'token-user-b'
    });
    assert.strictEqual(listB.status, 200);
    assert.strictEqual((listB.body.items as unknown[]).length, 0);
    console.log('PASS [3/8] Strict auth enforcement, UID anti-spoofing (403), and cross-user isolation (404)');
    passed += 1;

    // -----------------------------------------------------------------------
    // TEST 4: Optimistic concurrency (409) & idempotent create deduplication
    // -----------------------------------------------------------------------
    const patchOk = await apiJson(instanceB.baseUrl, 'PATCH', '/api/v1/persistence/projects/proj_primary', {
      token: 'token-user-a',
      body: { expectedVersion: 1, data: { tagline: 'Growth OS v2' } }
    });
    assert.strictEqual(patchOk.status, 200);
    assert.strictEqual((patchOk.body.record as { version: number }).version, 2);

    const stalePatch = await apiJson(instanceB.baseUrl, 'PATCH', '/api/v1/persistence/projects/proj_primary', {
      token: 'token-user-a',
      body: { expectedVersion: 1, data: { tagline: 'Stale overwrite' } }
    });
    assert.strictEqual(stalePatch.status, 409);
    assert.strictEqual(stalePatch.body.error, 'VERSION_CONFLICT');

    const idem1 = await apiJson(instanceB.baseUrl, 'POST', '/api/v1/persistence/campaigns', {
      token: 'token-user-a',
      headers: { 'x-idempotency-key': 'idem-campaign-001' },
      body: { data: { name: 'Q4 Launch' } }
    });
    assert.strictEqual(idem1.status, 201);
    const idem2 = await apiJson(instanceB.baseUrl, 'POST', '/api/v1/persistence/campaigns', {
      token: 'token-user-a',
      headers: { 'x-idempotency-key': 'idem-campaign-001' },
      body: { data: { name: 'Q4 Launch' } }
    });
    assert.strictEqual(idem2.status, 200);
    assert.strictEqual(idem2.body.created, false);
    assert.strictEqual(
      (idem1.body.record as { id: string }).id,
      (idem2.body.record as { id: string }).id
    );
    console.log('PASS [4/8] Optimistic concurrency conflict (409) & idempotent create deduplication');
    passed += 1;

    // -----------------------------------------------------------------------
    // TEST 5: Oversized inline base64 media guard (413) vs Cloud Storage reference
    // -----------------------------------------------------------------------
    const hugeBase64 = `data:image/png;base64,${'A'.repeat(MAX_INLINE_MEDIA_BYTES + 1024)}`;
    const rejectedBlob = await apiJson(instanceB.baseUrl, 'POST', '/api/v1/persistence/brand_assets', {
      token: 'token-user-a',
      body: { data: { name: 'Hero Banner', imageUrl: hugeBase64 } }
    });
    assert.strictEqual(rejectedBlob.status, 413);
    assert.strictEqual(rejectedBlob.body.error, 'PAYLOAD_TOO_LARGE');

    const acceptedRef = await apiJson(instanceB.baseUrl, 'POST', '/api/v1/persistence/brand_assets', {
      token: 'token-user-a',
      body: {
        data: {
          name: 'Hero Banner',
          storagePath: 'users/test_p4_uid_a/brand_assets/hero-banner.png',
          mimeType: 'image/png',
          sizeBytes: 245000
        }
      }
    });
    assert.strictEqual(acceptedRef.status, 201);
    console.log('PASS [5/8] Oversized inline base64 media rejected (413); Cloud Storage reference accepted (201)');
    passed += 1;

    // -----------------------------------------------------------------------
    // TEST 6: Email config SMTP password masking & preservation on masked update
    // -----------------------------------------------------------------------
    const createEmail = await apiJson(instanceB.baseUrl, 'PUT', '/api/v1/persistence/email_configs/default_smtp', {
      token: 'token-user-a',
      body: {
        data: {
          provider: 'smtp',
          fromEmail: 'founder@novatest.example',
          smtpConfig: {
            host: 'smtp.mailgun.org',
            port: 587,
            user: 'postmaster@novatest.example',
            pass: 'super-secret-smtp-password-999'
          }
        }
      }
    });
    assert.strictEqual(createEmail.status, 201);
    const createdSmtp = ((createEmail.body.record as { data: { smtpConfig: Record<string, unknown> } }).data)
      .smtpConfig;
    assert.strictEqual(createdSmtp.pass, MASKED_SECRET_PLACEHOLDER);
    assert.strictEqual(createdSmtp.hasPassword, true);

    // Update host while sending masked placeholder back — secret must remain intact in backing store
    const updateEmail = await apiJson(instanceB.baseUrl, 'PUT', '/api/v1/persistence/email_configs/default_smtp', {
      token: 'token-user-a',
      body: {
        expectedVersion: 1,
        data: {
          provider: 'smtp',
          fromEmail: 'founder@novatest.example',
          smtpConfig: {
            host: 'smtp.sendgrid.net',
            port: 587,
            user: 'apikey',
            pass: MASKED_SECRET_PLACEHOLDER
          }
        }
      }
    });
    assert.strictEqual(updateEmail.status, 200);
    const rawStored = await sharedBackend.get('email_configs', 'default_smtp');
    assert.strictEqual(
      ((rawStored?.data.smtpConfig as Record<string, unknown>)?.pass),
      'super-secret-smtp-password-999'
    );
    console.log('PASS [6/8] Email config secret masked on response & preserved across masked updates');
    passed += 1;

    // -----------------------------------------------------------------------
    // TEST 7: Fail-closed 503 on Firestore PERMISSION_DENIED / UNAVAILABLE + recovery
    // -----------------------------------------------------------------------
    sharedBackend.setFault({ code: 7, message: '7 PERMISSION_DENIED: Missing or insufficient permissions' });
    const deniedWrite = await apiJson(instanceB.baseUrl, 'POST', '/api/v1/persistence/projects', {
      token: 'token-user-a',
      body: { data: { businessName: 'Should Fail Closed' } }
    });
    assert.strictEqual(deniedWrite.status, 503);
    assert.strictEqual(deniedWrite.body.error, 'PERSISTENCE_UNAVAILABLE');

    const deniedRead = await apiJson(instanceB.baseUrl, 'GET', '/api/v1/persistence/projects', {
      token: 'token-user-a'
    });
    assert.strictEqual(deniedRead.status, 503);

    // Recover backend and verify clean retry succeeds
    sharedBackend.setFault(null);
    const recoveredWrite = await apiJson(instanceB.baseUrl, 'POST', '/api/v1/persistence/projects', {
      token: 'token-user-a',
      body: { data: { businessName: 'Recovered After IAM Fix' } }
    });
    assert.strictEqual(recoveredWrite.status, 201);
    console.log('PASS [7/8] Fail-closed 503 on Firestore PERMISSION_DENIED (zero fallback) & clean recovery');
    passed += 1;

    // -----------------------------------------------------------------------
    // TEST 8: Read-only JSON migration dry-run leaves /data/*.json 100% untouched
    // -----------------------------------------------------------------------
    const dataDir = path.resolve(process.cwd(), 'data');
    const beforeHashes = hashDataDirectory(dataDir);
    const dryRun = inspectJsonMigrationDryRun(process.cwd());
    const afterHashes = hashDataDirectory(dataDir);

    assert.strictEqual(dryRun.mode, 'READ_ONLY_DRY_RUN');
    assert.strictEqual(dryRun.executedWrites, 0);
    assert.ok(dryRun.totals.filesFound >= 8, `Expected at least 8 /data files, found ${dryRun.totals.filesFound}`);
    assert.deepStrictEqual(afterHashes, beforeHashes, 'Dry-run must not mutate any file in /data');

    // Verify masking (no raw emails or long unmasked voucher codes in sampleMaskedKeys)
    for (const file of dryRun.files) {
      for (const sample of file.sampleMaskedKeys) {
        assert.ok(sample.includes('*'), `Sample key "${sample}" in ${file.relativePath} was not masked`);
      }
    }
    console.log(
      `PASS [8/8] Read-only JSON migration dry-run verified (${dryRun.totals.filesFound} files, ${dryRun.totals.totalEntries} entries, 0 writes, checksums identical)`
    );
    passed += 1;

    console.log(`\nALL ${passed}/8 PHASE 4 ISOLATED PERSISTENCE TESTS PASSED.`);
  } finally {
    await closeServer(instanceA.server);
  }
}

runTests().catch((err) => {
  console.error('PHASE 4 PERSISTENCE TEST SUITE FAILED:', err);
  process.exit(1);
});
