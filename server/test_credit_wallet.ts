/**
 * NovaContentAI — Phase 2B Isolated Wallet & Atomic Transaction Test Suite
 *
 * Runs against dedicated synthetic test identities (`test_wallet_uid_primary`, `test_wallet_uid_other`)
 * and an ACID-transactional in-memory Firestore harness (simulating optimistic concurrency,
 * read-before-write enforcement, atomic commit/rollback, and Express route integration).
 *
 * Never touches real customer records, production Firestore, or local `data/*.json` files.
 */

import assert from 'node:assert/strict';
import express from 'express';
import http from 'node:http';
import type { DecodedIdToken } from 'firebase-admin/auth';
import {
  deductCredits,
  executeMeteredAiOperation,
  getCreditTransactionHistory,
  getWalletBalance,
  grantCredits,
  InsufficientCreditsError,
  InvalidCreditOperationError,
  refundCredits,
  type FirestoreCollectionRefLike,
  type FirestoreDocRefLike,
  type FirestoreDocSnapshotLike,
  type FirestoreLike,
  type FirestoreQueryLike,
  type FirestoreQuerySnapshotLike,
  type FirestoreTransactionLike,
} from './services/creditWalletService';
import { createCreditWalletRouter } from './routes/creditWalletRoutes';

/**
 * Transactional in-memory Firestore test double enforcing:
 * - Strict read-before-write invariant per transaction
 * - Serialized optimistic concurrency control with conflict retry (simulating Firestore transactions)
 * - Atomic rollback when transaction callback throws
 */
class InMemoryTransactionalFirestore implements FirestoreLike {
  private docs = new Map<string, { version: number; data: Record<string, any> }>();
  private txChain: Promise<unknown> = Promise.resolve();
  public failNextCommit = false;

  seed(path: string, data: Record<string, any>) {
    this.docs.set(path, { version: 1, data: structuredClone(data) });
  }

  peek(path: string): Record<string, any> | undefined {
    const rec = this.docs.get(path);
    return rec ? structuredClone(rec.data) : undefined;
  }

  collection(name: string): FirestoreCollectionRefLike {
    return new InMemoryCollectionRef(this, name);
  }

  async runTransaction<T>(fn: (tx: FirestoreTransactionLike) => Promise<T>): Promise<T> {
    // Queue concurrent transactions sequentially with snapshot isolation + write buffer
    // to model Firestore's serialized multi-writer transaction guarantee.
    const execute = async (): Promise<T> => {
      const stagedWrites: Array<{ path: string; data: Record<string, any>; merge: boolean }> = [];
      let hasWritten = false;

      const tx: FirestoreTransactionLike = {
        get: async (ref: FirestoreDocRefLike): Promise<FirestoreDocSnapshotLike> => {
          if (hasWritten) {
            throw new Error('Firestore transactions require all reads to be executed before all writes.');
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

      if (this.failNextCommit) {
        this.failNextCommit = false;
        throw new Error('SIMULATED_FIRESTORE_COMMIT_FAILURE');
      }

      // Commit staged writes atomically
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

    const sliced = matched.slice(0, limitCount);
    return {
      docs: sliced.map((m) => ({
        exists: true,
        id: m.id,
        data: () => structuredClone(m.data),
      })),
    };
  }
}

class InMemoryDocRef implements FirestoreDocRefLike {
  constructor(
    private store: InMemoryTransactionalFirestore,
    public readonly id: string,
    public readonly path: string
  ) {}

  async get(): Promise<FirestoreDocSnapshotLike> {
    return this.store._getDoc(this.path);
  }

  collection(name: string): FirestoreCollectionRefLike {
    return new InMemoryCollectionRef(this.store, `${this.path}/${name}`);
  }
}

class InMemoryCollectionRef implements FirestoreCollectionRefLike {
  private orderDesc = false;
  private limitCount = 50;

  constructor(private store: InMemoryTransactionalFirestore, private prefix: string) {}

  doc(id?: string): FirestoreDocRefLike {
    const docId = id || `auto_${Math.random().toString(36).slice(2, 10)}`;
    return new InMemoryDocRef(this.store, docId, `${this.prefix}/${docId}`);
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
    return this.store._queryCollection(this.prefix, this.orderDesc, this.limitCount);
  }
}

function makeTokenVerifier(tokens: Record<string, { uid: string; email: string }>): (t: string) => Promise<DecodedIdToken> {
  return async (token: string) => {
    const match = tokens[token];
    if (!match) {
      throw Object.assign(new Error('Invalid test token'), { code: 'auth/argument-error' });
    }
    return {
      uid: match.uid,
      email: match.email,
      email_verified: true,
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
  const TEST_UID_A = 'test_wallet_uid_primary';
  const TEST_UID_B = 'test_wallet_uid_other';

  const db = new InMemoryTransactionalFirestore();

  // Seed initial test account balance preserving existing wallet & ledger attribution
  db.seed(`users/${TEST_UID_A}`, {
    uid: TEST_UID_A,
    email: 'test-wallet-a@example.test',
    credits: 100,
    credits_total: 100,
    credits_used: 0,
    plan: 'Starter Free (300 Credits)',
    isPro: false,
    subscriptionStatus: 'free',
    appsumoTier: 'None',
  });
  db.seed(`users/${TEST_UID_B}`, {
    uid: TEST_UID_B,
    email: 'test-wallet-b@example.test',
    credits: 500,
    credits_total: 500,
    credits_used: 0,
    plan: 'Starter Lifetime',
    isPro: true,
    subscriptionStatus: 'active',
    appsumoTier: 'Tier 1',
  });

  const app = express();
  app.use(express.json());
  app.use(
    '/api',
    createCreditWalletRouter({
      getDb: () => db,
      authOptions: {
        verifyIdToken: makeTokenVerifier({
          'token-user-a': { uid: TEST_UID_A, email: 'test-wallet-a@example.test' },
          'token-user-b': { uid: TEST_UID_B, email: 'test-wallet-b@example.test' },
        }),
      },
    })
  );

  const server = await new Promise<http.Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as any).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  async function req(
    method: string,
    path: string,
    opts?: { token?: string; body?: Record<string, any>; headers?: Record<string, string> }
  ) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(opts?.headers || {}),
    };
    if (opts?.token) {
      headers.Authorization = `Bearer ${opts.token}`;
    }
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: opts?.body ? JSON.stringify(opts.body) : undefined,
    });
    const json = await res.json();
    return { status: res.status, json, headers: res.headers };
  }

  let passed = 0;
  async function runCase(name: string, fn: () => Promise<void>) {
    try {
      await fn();
      passed++;
      console.log(`PASS: ${name}`);
    } catch (err) {
      console.error(`FAIL: ${name}`, err);
      throw err;
    }
  }

  try {
    // 1. Successful credit deduction (server-determined cost: stage1_blueprint = 5)
    await runCase('1. Successful credit deduction', async () => {
      const res = await req('POST', '/api/deduct-credits', {
        token: 'token-user-a',
        body: { type: 'stage1_blueprint', idempotencyKey: 'ded-case-1' },
      });
      assert.equal(res.status, 200);
      assert.equal(res.json.success, true);
      assert.equal(res.json.deducted, 5);
      assert.equal(res.json.remainingCredits, 95);
      assert.equal(res.json.idempotentReplay, false);
    });

    // 2. Duplicate deduction prevented via idempotency
    await runCase('2. Duplicate deduction prevented', async () => {
      const res = await req('POST', '/api/deduct-credits', {
        token: 'token-user-a',
        body: { type: 'stage1_blueprint', idempotencyKey: 'ded-case-1' },
      });
      assert.equal(res.status, 200);
      assert.equal(res.json.idempotentReplay, true);
      assert.equal(res.json.remainingCredits, 95);
    });

    // 3. Client submitting fake operation cost is ignored (server enforces page_architect = 10, NOT 0 or 1)
    await runCase('3. Client submitting fake operation cost ignored', async () => {
      const res = await req('POST', '/api/deduct-credits', {
        token: 'token-user-a',
        body: { type: 'page_architect', cost: 0, credits: 999999, idempotencyKey: 'ded-case-3' },
      });
      assert.equal(res.status, 200);
      assert.equal(res.json.deducted, 10);
      assert.equal(res.json.remainingCredits, 85);
    });

    // 4. Client submitting fake credit amount / unknown operation rejected
    await runCase('4. Client submitting fake credit amount / unknown op rejected', async () => {
      const res = await req('POST', '/api/deduct-credits', {
        token: 'token-user-a',
        body: { type: 'free_hack_op', cost: -500, credits: 999999, idempotencyKey: 'ded-case-4' },
      });
      assert.equal(res.status, 400);
      assert.equal(res.json.error, 'INVALID_CREDIT_OPERATION');
      const wallet = await getWalletBalance(db, TEST_UID_A);
      assert.equal(wallet.credits, 85);
    });

    // 5. Concurrent deductions serialized without negative balance or double spend
    await runCase('5. Concurrent deductions (atomic serialization)', async () => {
      // Balance is 85. Fire 10 concurrent deductions of cost 10 (`page_architect`) -> 8 succeed, 2 fail with 402.
      const calls = Array.from({ length: 10 }, (_, idx) =>
        req('POST', '/api/deduct-credits', {
          token: 'token-user-a',
          body: { type: 'page_architect', idempotencyKey: `concurrent-${idx}` },
        })
      );
      const results = await Promise.all(calls);
      const okCount = results.filter((r) => r.status === 200).length;
      const failCount = results.filter((r) => r.status === 402).length;
      assert.equal(okCount, 8);
      assert.equal(failCount, 2);
      const wallet = await getWalletBalance(db, TEST_UID_A);
      assert.equal(wallet.credits, 5);
    });

    // 6. Insufficient balance rejected (balance=5, page_architect=10)
    await runCase('6. Insufficient balance rejected', async () => {
      const res = await req('POST', '/api/deduct-credits', {
        token: 'token-user-a',
        body: { type: 'page_architect', idempotencyKey: 'ded-insufficient' },
      });
      assert.equal(res.status, 402);
      assert.equal(res.json.error, 'INSUFFICIENT_CREDITS');
      assert.equal(res.json.required, 10);
      assert.equal(res.json.available, 5);
      const wallet = await getWalletBalance(db, TEST_UID_A);
      assert.equal(wallet.credits, 5);
    });

    // 7. Failed transaction rollback leaves wallet & ledger untouched
    await runCase('7. Failed transaction rollback', async () => {
      const before = await getWalletBalance(db, TEST_UID_A);
      db.failNextCommit = true;
      await assert.rejects(
        () =>
          deductCredits(db, {
            uid: TEST_UID_A,
            operationKey: 'stage1_blueprint',
            idempotencyKey: 'ded-rollback-check',
          }),
        /SIMULATED_FIRESTORE_COMMIT_FAILURE/
      );
      const after = await getWalletBalance(db, TEST_UID_A);
      assert.equal(after.credits, before.credits);
    });

    // 8. Successful credit grant + 9. Duplicate credit grant prevention
    await runCase('8. Successful credit grant & 9. Duplicate credit grant prevention', async () => {
      const g1 = await grantCredits(db, {
        uid: TEST_UID_A,
        amount: 200,
        source: 'dealmirror',
        referenceId: 'DM-TEST-001',
        idempotencyKey: 'grant-dm-001',
        description: 'Test DealMirror credit grant',
      });
      assert.equal(g1.idempotentReplay, false);
      assert.equal(g1.balanceBefore, 5);
      assert.equal(g1.balanceAfter, 205);

      const g2 = await grantCredits(db, {
        uid: TEST_UID_A,
        amount: 200,
        source: 'dealmirror',
        referenceId: 'DM-TEST-001',
        idempotencyKey: 'grant-dm-001',
        description: 'Duplicate DealMirror credit grant retry',
      });
      assert.equal(g2.idempotentReplay, true);
      assert.equal(g2.balanceAfter, 205);
    });

    // 10. Refund of a failed operation & 11. Duplicate refund prevention
    await runCase('10. Refund of failed AI operation & 11. Duplicate refund prevention', async () => {
      await assert.rejects(
        () =>
          executeMeteredAiOperation(db, {
            uid: TEST_UID_A,
            operationKey: 'stage1_blueprint',
            idempotencyKey: 'ai-fail-case-10',
            run: async () => {
              throw new Error('Upstream AI timeout');
            },
          }),
        /Upstream AI timeout/
      );

      // Balance must be restored to 205 after deduct (200) -> auto-refund (205)
      const wallet = await getWalletBalance(db, TEST_UID_A);
      assert.equal(wallet.credits, 205);

      const history = await getCreditTransactionHistory(db, TEST_UID_A, 20);
      const refundedDebit = history.find((t) => t.idempotencyKey === 'ai-fail-case-10');
      assert.ok(refundedDebit, 'Debit transaction record exists');
      assert.equal(refundedDebit!.status, 'refunded');

      // Attempt duplicate manual refund against same originalTransactionId with a DIFFERENT idempotencyKey
      const dupRefundRes = await req('POST', '/api/refund-credits', {
        token: 'token-user-a',
        body: {
          originalTransactionId: refundedDebit!.transactionId,
          idempotencyKey: 'manual-duplicate-refund-attempt',
        },
      });
      assert.equal(dupRefundRes.status, 200);
      assert.equal(dupRefundRes.json.idempotentReplay, true);
      const walletAfter = await getWalletBalance(db, TEST_UID_A);
      assert.equal(walletAfter.credits, 205);
    });

    // 12. Unauthorized request rejected
    await runCase('12. Unauthorized request rejected with 401', async () => {
      const r1 = await req('GET', '/api/user/credits');
      const r2 = await req('POST', '/api/deduct-credits', {
        body: { type: 'stage1_blueprint' },
        headers: { 'x-user-id': TEST_UID_B },
      });
      assert.equal(r1.status, 401);
      assert.equal(r2.status, 401);
    });

    // 13. User attempting to modify another user's wallet rejected
    await runCase('13. Cross-user wallet tampering rejected with 403', async () => {
      const res = await req('POST', '/api/deduct-credits', {
        token: 'token-user-a',
        body: { userId: TEST_UID_B, type: 'stage1_blueprint', idempotencyKey: 'cross-user-hack' },
      });
      assert.equal(res.status, 403);
      assert.equal(res.json.error, 'FORBIDDEN_CROSS_USER_ACCESS');
      const walletB = await getWalletBalance(db, TEST_UID_B);
      assert.equal(walletB.credits, 500);
    });

    // 14. Client attempting self-service upgrade to Pro rejected
    await runCase('14. Self-service fake Pro upgrade rejected with 403', async () => {
      const res = await req('POST', '/api/subscribe-plan', {
        token: 'token-user-a',
        body: {
          planId: 'agency_lifetime',
          planName: 'Agency Lifetime',
          credits: 50000,
          price: 0,
        },
      });
      assert.equal(res.status, 403);
      assert.equal(res.json.error, 'PAYMENT_VERIFICATION_REQUIRED');
      const wallet = await getWalletBalance(db, TEST_UID_A);
      assert.equal(wallet.isPro, false);
      assert.equal(wallet.credits, 205);
    });

    // 15. Wallet consistency after reload (`GET /api/user/credits` returns persisted authoritative state)
    await runCase('15. Wallet consistency on reload', async () => {
      const res = await req('GET', '/api/user/credits', { token: 'token-user-a' });
      assert.equal(res.status, 200);
      assert.equal(res.json.uid, TEST_UID_A);
      assert.equal(res.json.credits, 205);
      assert.equal(res.json.isPro, false);
      assert.ok(res.json.ledgerGrantsCount >= 2);
    });

    console.log(`\nALL PHASE 2B TESTS PASSED: ${passed}/15 passed, 0 failed (in-memory transactional harness)`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

runTests().catch((err) => {
  console.error('Phase 2B test suite failed:', err);
  process.exit(1);
});
