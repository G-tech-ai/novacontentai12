import type { Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import admin from 'firebase-admin';
import {
  createAuthMiddleware,
  optionalAuth,
  requireAdmin,
  requireAuth
} from './middleware/authMiddleware';

interface MockResState {
  statusCode: number;
  body: Record<string, unknown> | null;
}

function createMockRequest(headers: Record<string, string | undefined> = {}, body: Record<string, unknown> = {}): Request {
  return {
    headers,
    body,
    query: {}
  } as unknown as Request;
}

function createMockResponse(): { res: Response; state: MockResState } {
  const state: MockResState = { statusCode: 200, body: null };
  const res = {
    status(code: number) {
      state.statusCode = code;
      return this;
    },
    json(payload: Record<string, unknown>) {
      state.body = payload;
      return this;
    }
  } as unknown as Response;
  return { res, state };
}

function createUnsignedTestJwt(payload: Record<string, unknown>, header: Record<string, unknown> = { alg: 'RS256', kid: 'unknown-test-kid' }): string {
  const enc = (obj: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
  return `${enc(header)}.${enc(payload)}.invalid_signature`;
}

function makeDecodedToken(overrides: Partial<DecodedIdToken>): DecodedIdToken {
  const now = Math.floor(Date.now() / 1000);
  return {
    aud: 'gen-lang-client-0605981256',
    auth_time: now - 60,
    exp: now + 3600,
    firebase: {
      identities: {},
      sign_in_provider: 'google.com'
    },
    iat: now - 60,
    iss: 'https://securetoken.google.com/gen-lang-client-0605981256',
    sub: 'firebase_uid_123',
    uid: 'firebase_uid_123',
    email: 'user@example.com',
    email_verified: true,
    ...overrides
  };
}

let passed = 0;
let failed = 0;
let skipped = 0;

function recordPass(name: string) {
  passed++;
  console.log(`[PASS] ${name}`);
}

function recordFail(name: string, details?: unknown) {
  failed++;
  console.error(`[FAIL] ${name}`, details ?? '');
}

function recordSkip(name: string, reason: string) {
  skipped++;
  console.log(`[NOT TESTED / SKIPPED] ${name} — ${reason}`);
}

function assert(condition: boolean, name: string, details?: unknown) {
  if (condition) {
    recordPass(name);
  } else {
    recordFail(name, details);
  }
}

async function runTests() {
  console.log('================================================================');
  console.log('NovaContentAI — Phase 1B-1 Auth Middleware Verification Suite');
  console.log('================================================================\n');

  // 1. Missing token returns 401 (even if x-user-id / x-user-email / body.userId are supplied)
  {
    const req = createMockRequest(
      {
        'x-user-id': 'spoofed_uid',
        'x-user-email': 'admin@example.com'
      },
      { userId: 'spoofed_body_uid' }
    );
    const { res, state } = createMockResponse();
    let nextCalled = false;

    await requireAuth(req, res, () => {
      nextCalled = true;
    });

    assert(
      !nextCalled && state.statusCode === 401 && req.auth === undefined,
      'requireAuth: Missing token returns 401 and ignores x-user-id/body.userId'
    );
  }

  // 2. Malformed Authorization headers return 401
  {
    const malformedHeaders = ['', 'Bearer', 'Bearer   ', 'Basic dXNlcjpwYXNz', 'not-a-jwt', 'Bearer part1 part2'];
    let allRejected = true;
    for (const authHeader of malformedHeaders) {
      const req = createMockRequest({ authorization: authHeader });
      const { res, state } = createMockResponse();
      let nextCalled = false;
      await requireAuth(req, res, () => {
        nextCalled = true;
      });
      if (nextCalled || state.statusCode !== 401 || req.auth !== undefined) {
        allRejected = false;
      }
    }
    assert(allRejected, 'requireAuth: Malformed Authorization headers return 401');
  }

  // 3. Invalid token (bad JWT string & invalid signature / unknown kid via real Firebase Admin verifyIdToken) returns 401
  {
    const req1 = createMockRequest({ authorization: 'Bearer malformed.jwt.value' });
    const res1 = createMockResponse();
    let next1 = false;
    await requireAuth(req1, res1.res, () => {
      next1 = true;
    });

    const invalidSigJwt = createUnsignedTestJwt({
      aud: 'gen-lang-client-0605981256',
      iss: 'https://securetoken.google.com/gen-lang-client-0605981256',
      sub: 'u_test',
      exp: Math.floor(Date.now() / 1000) + 3600
    });
    const req2 = createMockRequest({ authorization: `Bearer ${invalidSigJwt}` });
    const res2 = createMockResponse();
    let next2 = false;
    await requireAuth(req2, res2.res, () => {
      next2 = true;
    });

    assert(
      !next1 && res1.state.statusCode === 401 && !next2 && res2.state.statusCode === 401,
      'requireAuth: Invalid/tampered tokens return 401 via real Firebase Admin verifyIdToken'
    );
  }

  // 4. Wrong-project token returns 401 via real Firebase Admin verifyIdToken
  {
    const wrongProjJwt = createUnsignedTestJwt({
      aud: 'wrong-firebase-project-999',
      iss: 'https://securetoken.google.com/wrong-firebase-project-999',
      sub: 'u_wrong_proj',
      exp: Math.floor(Date.now() / 1000) + 3600
    });
    const req = createMockRequest({ authorization: `Bearer ${wrongProjJwt}` });
    const { res, state } = createMockResponse();
    let nextCalled = false;

    await requireAuth(req, res, () => {
      nextCalled = true;
    });

    assert(
      !nextCalled && state.statusCode === 401 && req.auth === undefined,
      'requireAuth: Wrong-project token returns 401'
    );
  }

  // 5. Real signed Firebase ID token (only tested if FIREBASE_TEST_ID_TOKEN is provided in environment)
  {
    const liveTestToken = process.env.FIREBASE_TEST_ID_TOKEN?.trim();
    if (!liveTestToken) {
      recordSkip(
        'requireAuth: Valid signed Firebase ID token acceptance',
        'No FIREBASE_TEST_ID_TOKEN provided in strictly read-only environment without creating/modifying Firebase Auth accounts'
      );
    } else {
      const req = createMockRequest({ authorization: `Bearer ${liveTestToken}` });
      const { res, state } = createMockResponse();
      let nextCalled = false;
      await requireAuth(req, res, () => {
        nextCalled = true;
      });
      assert(
        nextCalled && state.statusCode === 200 && Boolean(req.auth?.uid),
        'requireAuth: Valid signed Firebase ID token accepted and populates req.auth'
      );
    }
  }

  // 6. Verify single Firebase Admin app reuse (never creates a second app)
  {
    assert(
      admin.apps.length === 1,
      `Firebase Admin reuse: Single app instance initialized (admin.apps.length === ${admin.apps.length})`
    );
  }

  // 7. optionalAuth permits requests without an Authorization header (and ignores x-user-id)
  {
    const req = createMockRequest({ 'x-user-id': 'spoofed_uid' }, { userId: 'spoofed_body' });
    const { res, state } = createMockResponse();
    let nextCalled = false;

    await optionalAuth(req, res, () => {
      nextCalled = true;
    });

    assert(
      nextCalled && state.statusCode === 200 && req.auth === undefined,
      'optionalAuth: Permits request without Authorization header and does not infer spoofed identity'
    );
  }

  // 8. optionalAuth rejects invalid supplied tokens with 401
  {
    const req = createMockRequest({ authorization: 'Bearer invalid.token.here' });
    const { res, state } = createMockResponse();
    let nextCalled = false;

    await optionalAuth(req, res, () => {
      nextCalled = true;
    });

    assert(
      !nextCalled && state.statusCode === 401 && req.auth === undefined,
      'optionalAuth: Rejects invalid supplied Bearer token with 401'
    );
  }

  // 9. requireAdmin rejects missing auth, unverified email, and unauthorized users (403)
  {
    const { requireAuth: mwAuth, requireAdmin: mwAdmin } = createAuthMiddleware({
      verifyIdToken: async (tok) => {
        if (tok === 'unverified_claim_admin') {
          return makeDecodedToken({ uid: 'u1', email: 'ops@example.com', email_verified: false, admin: true });
        }
        if (tok === 'unverified_allowlist_admin') {
          return makeDecodedToken({ uid: 'u2', email: 'allowlisted@example.com', email_verified: false });
        }
        if (tok === 'verified_non_admin') {
          return makeDecodedToken({ uid: 'u3', email: 'regular@example.com', email_verified: true });
        }
        if (tok === 'verified_claim_admin') {
          return makeDecodedToken({ uid: 'u4', email: 'claimadmin@example.com', email_verified: true, admin: true });
        }
        if (tok === 'verified_allowlist_admin') {
          return makeDecodedToken({ uid: 'u5', email: 'Allowlisted@Example.com', email_verified: true });
        }
        throw new Error('Unexpected test token');
      },
      getAdminEmails: () => 'allowlisted@example.com, second@example.com'
    });

    // 9a. Direct requireAdmin without prior req.auth
    {
      const req = createMockRequest({ 'x-user-email': 'allowlisted@example.com' });
      const { res, state } = createMockResponse();
      let nextCalled = false;
      mwAdmin(req, res, () => {
        nextCalled = true;
      });
      assert(!nextCalled && state.statusCode === 403, 'requireAdmin: Rejects unauthenticated request (403)');
    }

    // 9b. Unverified email even with admin custom claim
    {
      const req = createMockRequest({ authorization: 'Bearer unverified_claim_admin' });
      const { res, state } = createMockResponse();
      let passedAuth = false;
      let passedAdmin = false;
      await mwAuth(req, res, () => {
        passedAuth = true;
      });
      if (passedAuth) {
        mwAdmin(req, res, () => {
          passedAdmin = true;
        });
      }
      assert(
        passedAuth && !passedAdmin && state.statusCode === 403,
        'requireAdmin: Rejects unverified email even when admin custom claim is true (403)'
      );
    }

    // 9c. Unverified email even when in ADMIN_EMAILS allowlist
    {
      const req = createMockRequest({ authorization: 'Bearer unverified_allowlist_admin' });
      const { res, state } = createMockResponse();
      let passedAuth = false;
      let passedAdmin = false;
      await mwAuth(req, res, () => {
        passedAuth = true;
      });
      if (passedAuth) {
        mwAdmin(req, res, () => {
          passedAdmin = true;
        });
      }
      assert(
        passedAuth && !passedAdmin && state.statusCode === 403,
        'requireAdmin: Rejects unverified email even when allowlisted in ADMIN_EMAILS (403)'
      );
    }

    // 9d. Verified non-admin user (even with spoofed x-user-email)
    {
      const req = createMockRequest({
        authorization: 'Bearer verified_non_admin',
        'x-user-email': 'allowlisted@example.com'
      });
      const { res, state } = createMockResponse();
      let passedAuth = false;
      let passedAdmin = false;
      await mwAuth(req, res, () => {
        passedAuth = true;
      });
      if (passedAuth) {
        mwAdmin(req, res, () => {
          passedAdmin = true;
        });
      }
      assert(
        passedAuth && !passedAdmin && state.statusCode === 403,
        'requireAdmin: Rejects verified non-admin user and ignores spoofed x-user-email (403)'
      );
    }

    // 9e. Authorized verified administrator via custom claim
    {
      const req = createMockRequest({ authorization: 'Bearer verified_claim_admin' });
      const { res, state } = createMockResponse();
      let passedAuth = false;
      let passedAdmin = false;
      await mwAuth(req, res, () => {
        passedAuth = true;
      });
      if (passedAuth) {
        mwAdmin(req, res, () => {
          passedAdmin = true;
        });
      }
      assert(
        passedAuth && passedAdmin && state.statusCode === 200 && req.auth?.uid === 'u4',
        'requireAdmin: Accepts verified administrator with Firebase custom claim admin=true'
      );
    }

    // 9f. Authorized verified administrator via normalized ADMIN_EMAILS allowlist
    {
      const req = createMockRequest({ authorization: 'Bearer verified_allowlist_admin' });
      const { res, state } = createMockResponse();
      let passedAuth = false;
      let passedAdmin = false;
      await mwAuth(req, res, () => {
        passedAuth = true;
      });
      if (passedAuth) {
        mwAdmin(req, res, () => {
          passedAdmin = true;
        });
      }
      assert(
        passedAuth &&
          passedAdmin &&
          state.statusCode === 200 &&
          req.auth?.uid === 'u5' &&
          req.auth?.email === 'allowlisted@example.com',
        'requireAdmin: Accepts verified administrator matched via normalized ADMIN_EMAILS allowlist'
      );
    }
  }

  console.log('\n================================================================');
  console.log(`Test Summary: ${passed} Passed, ${failed} Failed, ${skipped} Not Tested`);
  console.log('================================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Auth middleware test runner error:', err);
  process.exit(1);
});
