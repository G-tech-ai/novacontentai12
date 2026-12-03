/**
 * NovaContentAI — Hardened Financial & Credit Wallet Routes (Phase 2B Preparation)
 *
 * ISOLATED ROUTER — NOT YET MOUNTED IN server.ts UNTIL PRODUCTION FIRESTORE IAM IS CONFIRMED.
 *
 * Security Properties:
 * - Every route requires `requireAuth` (verified Firebase ID token in `Authorization: Bearer <token>`).
 * - Identity comes exclusively from `req.auth.uid`.
 * - Rejects explicit cross-user wallet targeting attempts (`403 FORBIDDEN`).
 * - `/api/deduct-credits` resolves prices strictly server-side from `operationKey` (`type`/`action`)
 *   and ignores any client-supplied `cost` or `credits`.
 * - `/api/subscribe-plan` refuses self-service client upgrades (`403 PAYMENT_VERIFICATION_REQUIRED`)
 *   unless replaced by a server-verified payment gateway session/webhook verifier.
 * - `/api/redeem-code` enforces authenticated UID and delegates only to a verified server redeemer.
 */

import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response, type Router } from 'express';
import { createAuthMiddleware, type AuthMiddlewareOptions } from '../middleware/authMiddleware';
import {
  deductCredits,
  ensureStarterFreeTrialCredits,
  getCreditTransactionHistory,
  getWalletBalance,
  InsufficientCreditsError,
  InvalidCreditOperationError,
  refundCredits,
  WalletFirestoreUnavailableError,
  WalletValidationError,
  type FirestoreLike,
} from '../services/creditWalletService';
import { reconcileAppSumoMonthlyResetAtomically } from '../appsumoFirestoreService';

export interface CreditWalletRouterDeps {
  getDb: () => FirestoreLike | null | undefined;
  authOptions?: AuthMiddlewareOptions;
  redeemDealMirrorCode?: (params: {
    uid: string;
    email: string | null;
    code: string;
    idempotencyKey: string;
  }) => Promise<{
    success: boolean;
    creditsGranted: number;
    balance: number;
    plan: string;
    message: string;
  }>;
}

function getCrossUserViolation(req: Request, authenticatedUid: string): string | null {
  const bodyUserId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
  const queryUserId = typeof req.query?.userId === 'string' ? req.query.userId.trim() : '';

  if (bodyUserId && bodyUserId !== authenticatedUid) {
    return bodyUserId;
  }
  if (queryUserId && queryUserId !== authenticatedUid) {
    return queryUserId;
  }
  return null;
}

function resolveIdempotencyKey(req: Request, prefix: string, uid: string): string {
  const headerKey = req.headers['x-idempotency-key'];
  const raw =
    (typeof headerKey === 'string' && headerKey.trim()) ||
    (typeof req.body?.idempotencyKey === 'string' && req.body.idempotencyKey.trim());

  if (raw) {
    return raw;
  }
  return `${prefix}:${uid}:${crypto.randomUUID()}`;
}

function handleWalletRouteError(res: Response, err: any): Response {
  if (err instanceof InsufficientCreditsError || err?.errorCode === 'INSUFFICIENT_CREDITS') {
    res.setHeader('X-User-Remaining-Credits', String(err.available ?? 0));
    res.setHeader('Access-Control-Expose-Headers', 'X-User-Remaining-Credits');
    return res.status(402).json({
      success: false,
      error: 'INSUFFICIENT_CREDITS',
      required: err.required,
      available: err.available,
      message: err.message,
    });
  }

  if (err instanceof InvalidCreditOperationError || err?.errorCode === 'INVALID_CREDIT_OPERATION') {
    return res.status(400).json({
      success: false,
      error: 'INVALID_CREDIT_OPERATION',
      message: err.message,
    });
  }

  if (err instanceof WalletValidationError) {
    return res.status(err.statusCode).json({
      success: false,
      error: err.errorCode,
      message: err.message,
    });
  }

  if (err instanceof WalletFirestoreUnavailableError) {
    return res.status(503).json({
      success: false,
      error: 'WALLET_STORAGE_UNAVAILABLE',
      message: 'Authoritative wallet service is temporarily unavailable. No credits were modified.',
    });
  }

  return res.status(500).json({
    success: false,
    error: 'WALLET_TRANSACTION_FAILED',
    message: 'Credit transaction failed safely without modifying your balance.',
  });
}

/**
 * Reusable Express middleware enforcing server-side credit deduction via `req.auth.uid`.
 * Must be placed AFTER `requireAuth`.
 */
export function createAtomicCreditMiddleware(
  getDb: () => FirestoreLike | null | undefined,
  operationKey: string
) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const uid = req.auth?.uid;
    if (!uid) {
      return res.status(401).json({
        success: false,
        error: 'UNAUTHENTICATED',
        message: 'Authentication required before credit deduction.',
      });
    }

    const attemptedOtherUser = getCrossUserViolation(req, uid);
    if (attemptedOtherUser) {
      return res.status(403).json({
        success: false,
        error: 'FORBIDDEN_CROSS_USER_ACCESS',
        message: 'You are not authorized to charge another user wallet.',
      });
    }

    try {
      const db = getDb();
      await ensureStarterFreeTrialCredits(db, uid, req.auth?.email);
      await reconcileAppSumoMonthlyResetAtomically(db, uid);
      const idempotencyKey = resolveIdempotencyKey(req, `op:${operationKey}`, uid);
      const deduction = await deductCredits(db, {
        uid,
        operationKey,
        idempotencyKey,
        referenceId: req.originalUrl || req.path,
      });

      res.setHeader('X-User-Remaining-Credits', String(deduction.balanceAfter));
      res.setHeader('Access-Control-Expose-Headers', 'X-User-Remaining-Credits');
      (req as any).walletDeduction = deduction;
      return next();
    } catch (err) {
      return handleWalletRouteError(res, err);
    }
  };
}

export function createCreditWalletRouter(deps: CreditWalletRouterDeps): Router {
  const router = express.Router();
  const { requireAuth: authGuard } = createAuthMiddleware(deps.authOptions);

  /**
   * GET /api/user/credits
   * Returns only the authenticated user's authoritative wallet balance & entitlements.
   */
  router.get('/user/credits', authGuard, async (req: Request, res: Response) => {
    const uid = req.auth!.uid;
    const attemptedOtherUser = getCrossUserViolation(req, uid);
    if (attemptedOtherUser) {
      return res.status(403).json({
        success: false,
        error: 'FORBIDDEN_CROSS_USER_ACCESS',
        message: 'Cannot access another user wallet.',
      });
    }

    try {
      const db = deps.getDb();
      await ensureStarterFreeTrialCredits(db, uid, req.auth!.email);
      await reconcileAppSumoMonthlyResetAtomically(db, uid);
      const wallet = await getWalletBalance(db, uid);
      return res.json({
        success: true,
        ...wallet,
      });
    } catch (err) {
      return handleWalletRouteError(res, err);
    }
  });

  /**
   * GET /api/user/credit-transactions
   * Returns immutable ledger transaction history for the authenticated user only.
   */
  router.get('/user/credit-transactions', authGuard, async (req: Request, res: Response) => {
    const uid = req.auth!.uid;
    const attemptedOtherUser = getCrossUserViolation(req, uid);
    if (attemptedOtherUser) {
      return res.status(403).json({
        success: false,
        error: 'FORBIDDEN_CROSS_USER_ACCESS',
        message: 'Cannot access another user transaction history.',
      });
    }

    try {
      const limit = Number(req.query.limit) || 50;
      const transactions = await getCreditTransactionHistory(deps.getDb(), uid, limit);
      return res.json({
        success: true,
        uid,
        transactions,
      });
    } catch (err) {
      return handleWalletRouteError(res, err);
    }
  });

  /**
   * POST /api/deduct-credits
   * Strictly server-priced deduction using `req.auth.uid` and `operationKey` (`type` / `action`).
   * Client-supplied `cost`, `credits`, `balance`, and `userId` overrides are rejected/ignored.
   */
  router.post('/deduct-credits', authGuard, async (req: Request, res: Response) => {
    const uid = req.auth!.uid;
    const attemptedOtherUser = getCrossUserViolation(req, uid);
    if (attemptedOtherUser) {
      return res.status(403).json({
        success: false,
        error: 'FORBIDDEN_CROSS_USER_ACCESS',
        message: 'Cannot deduct credits from another user wallet.',
      });
    }

    const requestedOperationKey = req.body?.operationKey || req.body?.type || req.body?.action;

    try {
      const db = deps.getDb();
      await ensureStarterFreeTrialCredits(db, uid, req.auth!.email);
      await reconcileAppSumoMonthlyResetAtomically(db, uid);
      const idempotencyKey = resolveIdempotencyKey(req, 'deduct', uid);
      const result = await deductCredits(db, {
        uid,
        operationKey: requestedOperationKey,
        idempotencyKey,
        referenceId: typeof req.body?.referenceId === 'string' ? req.body.referenceId : undefined,
        description:
          typeof req.body?.description === 'string'
            ? req.body.description.slice(0, 200)
            : undefined,
      });

      res.setHeader('X-User-Remaining-Credits', String(result.balanceAfter));
      res.setHeader('Access-Control-Expose-Headers', 'X-User-Remaining-Credits');

      return res.json({
        success: true,
        idempotentReplay: result.idempotentReplay,
        transactionId: result.transactionId,
        operationKey: result.operationKey,
        deducted: result.amount,
        balanceBefore: result.balanceBefore,
        remainingCredits: result.balanceAfter,
        bypassed: false,
      });
    } catch (err) {
      return handleWalletRouteError(res, err);
    }
  });

  /**
   * POST /api/refund-credits
   * Refunds a failed debit transaction strictly belonging to `req.auth.uid`.
   */
  router.post('/refund-credits', authGuard, async (req: Request, res: Response) => {
    const uid = req.auth!.uid;
    const attemptedOtherUser = getCrossUserViolation(req, uid);
    if (attemptedOtherUser) {
      return res.status(403).json({
        success: false,
        error: 'FORBIDDEN_CROSS_USER_ACCESS',
        message: 'Cannot refund credits into another user wallet.',
      });
    }

    try {
      const result = await refundCredits(deps.getDb(), {
        uid,
        originalTransactionId: req.body?.originalTransactionId,
        idempotencyKey: req.body?.idempotencyKey,
        reason: typeof req.body?.reason === 'string' ? req.body.reason.slice(0, 200) : undefined,
      });

      return res.json({
        success: true,
        idempotentReplay: result.idempotentReplay,
        transactionId: result.transactionId,
        refunded: result.amount,
        balanceBefore: result.balanceBefore,
        remainingCredits: result.balanceAfter,
      });
    } catch (err) {
      return handleWalletRouteError(res, err);
    }
  });

  /**
   * POST /api/subscribe-plan
   * Hardened against self-service unpaid Pro/credit grants.
   * Clients CANNOT upgrade to Pro or grant credits by sending `planName`, `credits`, or `price`.
   */
  router.post('/subscribe-plan', authGuard, async (req: Request, res: Response) => {
    const uid = req.auth!.uid;
    const attemptedOtherUser = getCrossUserViolation(req, uid);
    if (attemptedOtherUser) {
      return res.status(403).json({
        success: false,
        error: 'FORBIDDEN_CROSS_USER_ACCESS',
        message: 'Cannot modify another user subscription.',
      });
    }

    return res.status(403).json({
      success: false,
      error: 'PAYMENT_VERIFICATION_REQUIRED',
      message:
        'Direct client-initiated plan upgrades are disabled. Subscriptions and Pro entitlements require verified server-side payment confirmation or a valid partner license redemption.',
    });
  });

  /**
   * POST /api/redeem-code
   * Requires verified Firebase auth and delegates exclusively to a verified atomic voucher redeemer.
   */
  router.post('/redeem-code', authGuard, async (req: Request, res: Response) => {
    const uid = req.auth!.uid;
    const attemptedOtherUser = getCrossUserViolation(req, uid);
    if (attemptedOtherUser) {
      return res.status(403).json({
        success: false,
        error: 'FORBIDDEN_CROSS_USER_ACCESS',
        message: 'Cannot redeem voucher codes into another user wallet.',
      });
    }

    const rawCode = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    if (!rawCode) {
      return res.status(400).json({
        success: false,
        error: 'MISSING_CODE',
        message: 'Please enter a valid redemption code.',
      });
    }

    if (!deps.redeemDealMirrorCode) {
      return res.status(501).json({
        success: false,
        error: 'DEALMIRROR_REMEDIATION_PENDING',
        message:
          'DealMirror atomic Firestore redemption handler is scheduled for Phase 2E.',
      });
    }

    try {
      const idempotencyKey = resolveIdempotencyKey(req, `redeem:${rawCode}`, uid);
      const outcome = await deps.redeemDealMirrorCode({
        uid,
        email: req.auth!.email,
        code: rawCode,
        idempotencyKey,
      });
      return res.json(outcome);
    } catch (err) {
      return handleWalletRouteError(res, err);
    }
  });

  return router;
}
