/**
 * NovaContentAI — Authoritative Credit Wallet & Atomic Transaction Service (Phase 2B Preparation)
 *
 * ISOLATED IMPLEMENTATION — NOT YET ACTIVATED IN server.ts UNTIL PRODUCTION FIRESTORE IAM IS CONFIRMED.
 *
 * Security & Integrity Guarantees:
 * 1. Firestore transactions (`db.runTransaction`) are mandatory for every balance mutation.
 * 2. Strict Read-Before-Write invariant inside all transactions.
 * 3. Uses authenticated Firebase UID (`uid` from verified `req.auth.uid`) — never client-supplied userIds.
 * 4. Server-side pricing via `resolveServerOperationCost(operationKey)` — never trusts caller-supplied costs.
 * 5. Deterministic idempotency records stored in `users/{uid}/credit_idempotency/{keyHash}` prevent
 *    duplicate grants, duplicate deductions, and duplicate refunds across retries and concurrent instances.
 * 6. Non-negative wallet invariant (`balance >= cost`) enforced inside the transaction.
 * 7. Preserves AppSumo, DealMirror, and `legacy_dealmirror_preserved` grant attribution in `creditLedgers/{uid}`.
 * 8. Failed transactions throw explicitly — never silently treated as successful or backed by ephemeral disk JSON.
 */

import crypto from 'crypto';
import admin from 'firebase-admin';
import { resolveServerOperationCost, InvalidCreditOperationError } from './creditPricingCatalog';

export type CreditSource =
  | 'starter_free'
  | 'appsumo'
  | 'dealmirror'
  | 'legacy_dealmirror_preserved'
  | 'topup_purchase'
  | 'subscription'
  | 'ai_generation'
  | 'ai_failure_refund'
  | 'admin_adjustment';

export type LedgerGrantSource =
  | 'dealmirror'
  | 'appsumo'
  | 'legacy_dealmirror_preserved'
  | 'starter_free'
  | 'topup_purchase'
  | 'subscription';

export interface CreditGrantRecord {
  grantId: string;
  source: LedgerGrantSource;
  licenseKey?: string;
  tier?: number;
  initialAmount: number;
  unspentAmount: number;
  status: 'active' | 'revoked' | 'migrated';
  grantedAt: string;
  updatedAt: string;
  metadata?: Record<string, unknown>;
}

export interface UserLedgerDocument {
  userId: string;
  grants: CreditGrantRecord[];
  totalWalletBalance: number;
  updatedAt: string;
}

export interface CreditTransactionRecord {
  transactionId: string;
  uid: string;
  type: 'grant' | 'deduct' | 'refund';
  amount: number;
  signedDelta: number;
  balanceBefore: number;
  balanceAfter: number;
  source: CreditSource;
  operationKey: string | null;
  referenceId: string;
  idempotencyKey: string;
  description: string;
  status: 'completed' | 'refunded';
  refundedByTransactionId?: string;
  originalTransactionId?: string;
  createdAt: unknown;
}

export interface WalletSummary {
  uid: string;
  credits: number;
  creditsTotal: number;
  creditsUsed: number;
  plan: string;
  planId: string | null;
  isPro: boolean;
  subscriptionStatus: string;
  appsumoTier: string;
  creditResetType: 'monthly_recurring' | 'one_time' | 'trial_one_time';
  monthlyCreditAllowance: number | null;
  lastMonthlyResetAt: string | null;
  nextMonthlyResetAt: string | null;
  updatedAt: string | null;
  ledgerGrantsCount: number;
}

export class InsufficientCreditsError extends Error {
  public readonly statusCode = 402;
  public readonly errorCode = 'INSUFFICIENT_CREDITS';
  public readonly required: number;
  public readonly available: number;

  constructor(required: number, available: number) {
    super(`Insufficient credits. Required: ${required}, Available: ${available}`);
    this.name = 'InsufficientCreditsError';
    this.required = required;
    this.available = available;
  }
}

export class WalletValidationError extends Error {
  public readonly statusCode: number;
  public readonly errorCode: string;

  constructor(message: string, errorCode = 'WALLET_VALIDATION_ERROR', statusCode = 400) {
    super(message);
    this.name = 'WalletValidationError';
    this.errorCode = errorCode;
    this.statusCode = statusCode;
  }
}

export class WalletFirestoreUnavailableError extends Error {
  public readonly statusCode = 503;
  public readonly errorCode = 'WALLET_STORAGE_UNAVAILABLE';

  constructor(message = 'Authoritative Firestore wallet is unavailable.') {
    super(message);
    this.name = 'WalletFirestoreUnavailableError';
  }
}

export interface FirestoreDocSnapshotLike {
  exists: boolean;
  id: string;
  data(): Record<string, any> | undefined;
}

export interface FirestoreQuerySnapshotLike {
  docs: FirestoreDocSnapshotLike[];
}

export interface FirestoreDocRefLike {
  id: string;
  path?: string;
  get(): Promise<FirestoreDocSnapshotLike>;
  collection(name: string): FirestoreCollectionRefLike;
}

export interface FirestoreQueryLike {
  orderBy(field: string, direction?: 'asc' | 'desc'): FirestoreQueryLike;
  limit(limit: number): FirestoreQueryLike;
  get(): Promise<FirestoreQuerySnapshotLike>;
}

export interface FirestoreCollectionRefLike extends FirestoreQueryLike {
  doc(id?: string): FirestoreDocRefLike;
}

export interface FirestoreTransactionLike {
  get(ref: FirestoreDocRefLike): Promise<FirestoreDocSnapshotLike>;
  set(ref: FirestoreDocRefLike, data: Record<string, any>, options?: { merge?: boolean }): void;
  update?(ref: FirestoreDocRefLike, data: Record<string, any>): void;
}

export interface FirestoreLike {
  collection(name: string): FirestoreCollectionRefLike;
  runTransaction<T>(fn: (tx: FirestoreTransactionLike) => Promise<T>): Promise<T>;
}

export interface GrantCreditsInput {
  uid: string;
  amount: number;
  source: LedgerGrantSource;
  referenceId: string;
  idempotencyKey: string;
  description?: string;
  plan?: string;
  planId?: string;
  isPro?: boolean;
  subscriptionStatus?: string;
  appsumoTier?: string;
  licenseKey?: string;
  tier?: number;
  metadata?: Record<string, unknown>;
}

export interface DeductCreditsInput {
  uid: string;
  operationKey: string;
  idempotencyKey: string;
  referenceId?: string;
  description?: string;
}

export interface RefundCreditsInput {
  uid: string;
  originalTransactionId: string;
  idempotencyKey?: string;
  reason?: string;
}

export interface WalletMutationResult {
  success: true;
  idempotentReplay: boolean;
  transactionId: string;
  uid: string;
  type: 'grant' | 'deduct' | 'refund';
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  operationKey: string | null;
  source: CreditSource;
}

function assertDb(db: FirestoreLike | null | undefined): FirestoreLike {
  if (!db || typeof db.runTransaction !== 'function' || typeof db.collection !== 'function') {
    throw new WalletFirestoreUnavailableError();
  }
  return db;
}

function assertValidUid(uid: unknown): string {
  if (typeof uid !== 'string' || !uid.trim()) {
    throw new WalletValidationError('Authenticated Firebase UID is required.', 'UNAUTHENTICATED', 401);
  }
  const clean = uid.trim();
  if (clean.includes('/') || clean === 'undefined' || clean === 'null') {
    throw new WalletValidationError('Invalid Firebase UID.', 'INVALID_UID', 400);
  }
  return clean;
}

function normalizeIdempotencyKey(kind: 'grant' | 'deduct' | 'refund', rawKey: unknown): {
  rawKey: string;
  docId: string;
} {
  if (typeof rawKey !== 'string' || !rawKey.trim()) {
    throw new WalletValidationError(
      'A non-empty deterministic idempotencyKey is required for all credit mutations.',
      'MISSING_IDEMPOTENCY_KEY',
      400
    );
  }
  const clean = rawKey.trim();
  const digest = crypto.createHash('sha256').update(`${kind}:${clean}`).digest('hex');
  return { rawKey: clean, docId: `${kind}_${digest}` };
}

function createTransactionId(prefix: 'grt' | 'ded' | 'ref'): string {
  return `tx_${prefix}_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
}

function serverTimestampOrIso(): unknown {
  try {
    if (admin?.firestore?.FieldValue?.serverTimestamp) {
      return admin.firestore.FieldValue.serverTimestamp();
    }
  } catch {
    // Fallback for isolated test environments without full FieldValue runtime
  }
  return new Date().toISOString();
}

function formatTimestampValue(val: unknown): string | null {
  if (!val) return null;
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && typeof (val as any).toDate === 'function') {
    return (val as any).toDate().toISOString();
  }
  return null;
}

function cloneLedgerGrants(rawGrants: unknown): CreditGrantRecord[] {
  if (!Array.isArray(rawGrants)) return [];
  return rawGrants.map((g: any) => ({
    ...g,
    initialAmount: Math.max(0, Number(g?.initialAmount ?? 0)),
    unspentAmount: Math.max(0, Number(g?.unspentAmount ?? 0)),
    metadata: g?.metadata ? { ...g.metadata } : undefined,
  }));
}

/**
 * Ensures the in-memory ledger representation inside a Firestore transaction preserves
 * any pre-existing user wallet credits without overwriting or resetting them to 300.
 */
function bootstrapLedgerFromExistingUser(
  uid: string,
  existingUserCredits: number | null,
  existingLedgerData: Record<string, any> | undefined,
  nowIso: string
): UserLedgerDocument {
  if (existingLedgerData && Array.isArray(existingLedgerData.grants)) {
    const grants = cloneLedgerGrants(existingLedgerData.grants);
    const activeTotal = grants
      .filter((g) => g.status === 'active')
      .reduce((sum, g) => sum + g.unspentAmount, 0);

    // If user document has higher authoritative credits than sum of active grants
    // (e.g. legacy DealMirror redemption before ledger sync), preserve the difference.
    if (existingUserCredits !== null && existingUserCredits > activeTotal) {
      const diff = existingUserCredits - activeTotal;
      grants.push({
        grantId: `grant_legacy_reconcile_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        source: 'legacy_dealmirror_preserved',
        initialAmount: diff,
        unspentAmount: diff,
        status: 'active',
        grantedAt: nowIso,
        updatedAt: nowIso,
        metadata: {
          note: 'Preserved pre-existing Firestore wallet balance during Phase 2B reconciliation',
        },
      });
    }

    const totalWalletBalance = grants
      .filter((g) => g.status === 'active')
      .reduce((sum, g) => sum + g.unspentAmount, 0);

    return {
      userId: uid,
      grants,
      totalWalletBalance,
      updatedAt: nowIso,
    };
  }

  const grants: CreditGrantRecord[] = [];
  if (existingUserCredits !== null && existingUserCredits > 0) {
    grants.push({
      grantId: `grant_legacy_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      source: 'legacy_dealmirror_preserved',
      initialAmount: existingUserCredits,
      unspentAmount: existingUserCredits,
      status: 'active',
      grantedAt: nowIso,
      updatedAt: nowIso,
      metadata: {
        note: 'Preserved existing user wallet balance into creditLedgers',
      },
    });
  }

  return {
    userId: uid,
    grants,
    totalWalletBalance: existingUserCredits ?? 0,
    updatedAt: nowIso,
  };
}

/**
 * Deducts `cost` across active ledger grants using deterministic priority so
 * promotional/starter credits are consumed first while AppSumo / DealMirror
 * unspent balances remain accurately tracked for compliance and refund math.
 */
function debitLedgerGrants(grants: CreditGrantRecord[], cost: number, nowIso: string): void {
  const priorityOrder: Record<LedgerGrantSource, number> = {
    starter_free: 1,
    subscription: 2,
    topup_purchase: 3,
    dealmirror: 4,
    legacy_dealmirror_preserved: 5,
    appsumo: 6,
  };

  const activeGrants = grants
    .filter((g) => g.status === 'active' && g.unspentAmount > 0)
    .sort((a, b) => {
      const pa = priorityOrder[a.source] ?? 99;
      const pb = priorityOrder[b.source] ?? 99;
      if (pa !== pb) return pa - pb;
      return String(a.grantedAt).localeCompare(String(b.grantedAt));
    });

  let remainingToDebit = cost;
  for (const grant of activeGrants) {
    if (remainingToDebit <= 0) break;
    const take = Math.min(grant.unspentAmount, remainingToDebit);
    grant.unspentAmount -= take;
    grant.updatedAt = nowIso;
    remainingToDebit -= take;
  }
}

/**
 * Restores `amount` back to ledger grants upon refund.
 * Restores into the most recently modified active grant (or appends a refund restoration entry if none active).
 */
function restoreLedgerGrants(
  grants: CreditGrantRecord[],
  amount: number,
  referenceId: string,
  nowIso: string
): void {
  let remainingToRestore = amount;
  const activeGrants = grants
    .filter((g) => g.status === 'active' && g.unspentAmount < g.initialAmount)
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));

  for (const grant of activeGrants) {
    if (remainingToRestore <= 0) break;
    const headroom = grant.initialAmount - grant.unspentAmount;
    const giveBack = Math.min(headroom, remainingToRestore);
    grant.unspentAmount += giveBack;
    grant.updatedAt = nowIso;
    remainingToRestore -= giveBack;
  }

  if (remainingToRestore > 0) {
    grants.push({
      grantId: `grant_refund_restore_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      source: 'topup_purchase',
      initialAmount: remainingToRestore,
      unspentAmount: remainingToRestore,
      status: 'active',
      grantedAt: nowIso,
      updatedAt: nowIso,
      metadata: {
        restoredFromTransaction: referenceId,
      },
    });
  }
}

/**
 * Atomically grants credits to an authenticated user's wallet.
 * Idempotent via deterministic `idempotencyKey`.
 */
export async function grantCredits(
  dbInput: FirestoreLike | null | undefined,
  input: GrantCreditsInput
): Promise<WalletMutationResult> {
  const db = assertDb(dbInput);
  const uid = assertValidUid(input.uid);

  const amount = Math.floor(Number(input.amount));
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new WalletValidationError('Grant amount must be a positive integer.', 'INVALID_GRANT_AMOUNT', 400);
  }

  const { rawKey, docId: idempotencyDocId } = normalizeIdempotencyKey('grant', input.idempotencyKey);
  const referenceId = (input.referenceId || rawKey).trim();
  const userRef = db.collection('users').doc(uid);
  const ledgerRef = db.collection('creditLedgers').doc(uid);
  const idempotencyRef = userRef.collection('credit_idempotency').doc(idempotencyDocId);

  return await db.runTransaction(async (tx) => {
    // READ PHASE (strictly before any writes)
    const [idemSnap, userSnap, ledgerSnap] = await Promise.all([
      tx.get(idempotencyRef),
      tx.get(userRef),
      tx.get(ledgerRef),
    ]);

    if (idemSnap.exists) {
      const existing = idemSnap.data()!;
      return {
        success: true,
        idempotentReplay: true,
        transactionId: existing.transactionId,
        uid,
        type: 'grant',
        amount: existing.amount,
        balanceBefore: existing.balanceBefore,
        balanceAfter: existing.balanceAfter,
        operationKey: null,
        source: existing.source,
      };
    }

    const userData = userSnap.exists ? userSnap.data()! : undefined;
    const existingBalance =
      userData && typeof userData.credits === 'number' && !Number.isNaN(userData.credits)
        ? Math.max(0, Math.floor(userData.credits))
        : null;

    const nowIso = new Date().toISOString();
    const ts = serverTimestampOrIso();
    const ledger = bootstrapLedgerFromExistingUser(
      uid,
      existingBalance,
      ledgerSnap.exists ? ledgerSnap.data() : undefined,
      nowIso
    );

    const balanceBefore = existingBalance ?? ledger.totalWalletBalance;
    const balanceAfter = balanceBefore + amount;
    const existingTotal =
      userData && typeof userData.credits_total === 'number' ? userData.credits_total : balanceBefore;
    const transactionId = createTransactionId('grt');
    const txRef = userRef.collection('credit_transactions').doc(transactionId);

    ledger.grants.push({
      grantId: `grant_${input.source}_${referenceId}_${crypto.randomBytes(3).toString('hex')}`,
      source: input.source,
      ...(input.licenseKey ? { licenseKey: input.licenseKey } : {}),
      ...(typeof input.tier === 'number' ? { tier: input.tier } : {}),
      initialAmount: amount,
      unspentAmount: amount,
      status: 'active',
      grantedAt: nowIso,
      updatedAt: nowIso,
      metadata: {
        referenceId,
        ...(input.metadata || {}),
      },
    });
    ledger.totalWalletBalance = balanceAfter;
    ledger.updatedAt = nowIso;

    const txRecord: CreditTransactionRecord = {
      transactionId,
      uid,
      type: 'grant',
      amount,
      signedDelta: amount,
      balanceBefore,
      balanceAfter,
      source: input.source,
      operationKey: null,
      referenceId,
      idempotencyKey: rawKey,
      description: input.description || `Granted ${amount} credits (${input.source})`,
      status: 'completed',
      createdAt: ts,
    };

    const userPatch: Record<string, unknown> = {
      uid,
      credits: balanceAfter,
      credits_total: existingTotal + amount,
      updatedAt: ts,
    };
    if (!userSnap.exists) {
      userPatch.credits_used = 0;
      userPatch.createdAt = ts;
    }
    if (input.plan) userPatch.plan = input.plan;
    if (input.planId !== undefined) userPatch.planId = input.planId;
    if (typeof input.isPro === 'boolean') userPatch.isPro = input.isPro;
    if (input.subscriptionStatus) userPatch.subscriptionStatus = input.subscriptionStatus;
    if (input.appsumoTier) userPatch.appsumoTier = input.appsumoTier;

    // WRITE PHASE
    tx.set(userRef, userPatch, { merge: true });
    tx.set(ledgerRef, ledger, { merge: true });
    tx.set(txRef, txRecord);
    tx.set(idempotencyRef, {
      idempotencyKey: rawKey,
      type: 'grant',
      transactionId,
      amount,
      balanceBefore,
      balanceAfter,
      source: input.source,
      createdAt: ts,
    });

    return {
      success: true,
      idempotentReplay: false,
      transactionId,
      uid,
      type: 'grant',
      amount,
      balanceBefore,
      balanceAfter,
      operationKey: null,
      source: input.source,
    };
  });
}

/**
 * Atomically deducts server-determined credits for an operation inside a Firestore transaction.
 * Rejects unknown operations, prevents negative balances, and deduplicates via `idempotencyKey`.
 */
export async function deductCredits(
  dbInput: FirestoreLike | null | undefined,
  input: DeductCreditsInput
): Promise<WalletMutationResult> {
  const db = assertDb(dbInput);
  const uid = assertValidUid(input.uid);

  const { operationKey, cost } = resolveServerOperationCost(input.operationKey);
  const { rawKey, docId: idempotencyDocId } = normalizeIdempotencyKey('deduct', input.idempotencyKey);
  const referenceId = (input.referenceId || rawKey).trim();

  const userRef = db.collection('users').doc(uid);
  const ledgerRef = db.collection('creditLedgers').doc(uid);
  const idempotencyRef = userRef.collection('credit_idempotency').doc(idempotencyDocId);

  return await db.runTransaction(async (tx) => {
    // READ PHASE (strictly before any writes)
    const [idemSnap, userSnap, ledgerSnap] = await Promise.all([
      tx.get(idempotencyRef),
      tx.get(userRef),
      tx.get(ledgerRef),
    ]);

    if (idemSnap.exists) {
      const existing = idemSnap.data()!;
      return {
        success: true,
        idempotentReplay: true,
        transactionId: existing.transactionId,
        uid,
        type: 'deduct',
        amount: existing.amount,
        balanceBefore: existing.balanceBefore,
        balanceAfter: existing.balanceAfter,
        operationKey: existing.operationKey || operationKey,
        source: 'ai_generation',
      };
    }

    const userData = userSnap.exists ? userSnap.data()! : undefined;
    const existingBalance =
      userData && typeof userData.credits === 'number' && !Number.isNaN(userData.credits)
        ? Math.max(0, Math.floor(userData.credits))
        : null;

    const nowIso = new Date().toISOString();
    const ts = serverTimestampOrIso();
    const ledger = bootstrapLedgerFromExistingUser(
      uid,
      existingBalance,
      ledgerSnap.exists ? ledgerSnap.data() : undefined,
      nowIso
    );

    const balanceBefore = existingBalance ?? ledger.totalWalletBalance;
    if (balanceBefore < cost) {
      throw new InsufficientCreditsError(cost, balanceBefore);
    }

    const balanceAfter = balanceBefore - cost;
    if (balanceAfter < 0) {
      throw new InsufficientCreditsError(cost, balanceBefore);
    }

    debitLedgerGrants(ledger.grants, cost, nowIso);
    ledger.totalWalletBalance = balanceAfter;
    ledger.updatedAt = nowIso;

    const existingUsed =
      userData && typeof userData.credits_used === 'number' ? userData.credits_used : 0;
    const transactionId = createTransactionId('ded');
    const txRef = userRef.collection('credit_transactions').doc(transactionId);

    const txRecord: CreditTransactionRecord = {
      transactionId,
      uid,
      type: 'deduct',
      amount: cost,
      signedDelta: -cost,
      balanceBefore,
      balanceAfter,
      source: 'ai_generation',
      operationKey,
      referenceId,
      idempotencyKey: rawKey,
      description: input.description || `Credit deduction for ${operationKey}`,
      status: 'completed',
      createdAt: ts,
    };

    // WRITE PHASE
    tx.set(
      userRef,
      {
        uid,
        credits: balanceAfter,
        credits_used: existingUsed + cost,
        updatedAt: ts,
      },
      { merge: true }
    );
    tx.set(ledgerRef, ledger, { merge: true });
    tx.set(txRef, txRecord);
    tx.set(idempotencyRef, {
      idempotencyKey: rawKey,
      type: 'deduct',
      transactionId,
      operationKey,
      amount: cost,
      balanceBefore,
      balanceAfter,
      source: 'ai_generation',
      createdAt: ts,
    });

    return {
      success: true,
      idempotentReplay: false,
      transactionId,
      uid,
      type: 'deduct',
      amount: cost,
      balanceBefore,
      balanceAfter,
      operationKey,
      source: 'ai_generation',
    };
  });
}

/**
 * Atomically refunds a previously completed deduction (e.g., after failed AI generation).
 * Guaranteed idempotent via both `credit_idempotency` and `originalTx.status === 'refunded'` check.
 */
export async function refundCredits(
  dbInput: FirestoreLike | null | undefined,
  input: RefundCreditsInput
): Promise<WalletMutationResult> {
  const db = assertDb(dbInput);
  const uid = assertValidUid(input.uid);

  const originalTransactionId = (input.originalTransactionId || '').trim();
  if (!originalTransactionId) {
    throw new WalletValidationError(
      'originalTransactionId is required to issue a refund.',
      'MISSING_ORIGINAL_TRANSACTION_ID',
      400
    );
  }

  const effectiveIdemRaw = (input.idempotencyKey || `refund:${originalTransactionId}`).trim();
  const { rawKey, docId: idempotencyDocId } = normalizeIdempotencyKey('refund', effectiveIdemRaw);

  const userRef = db.collection('users').doc(uid);
  const ledgerRef = db.collection('creditLedgers').doc(uid);
  const originalTxRef = userRef.collection('credit_transactions').doc(originalTransactionId);
  const idempotencyRef = userRef.collection('credit_idempotency').doc(idempotencyDocId);

  return await db.runTransaction(async (tx) => {
    // READ PHASE
    const [idemSnap, origTxSnap, userSnap, ledgerSnap] = await Promise.all([
      tx.get(idempotencyRef),
      tx.get(originalTxRef),
      tx.get(userRef),
      tx.get(ledgerRef),
    ]);

    if (idemSnap.exists) {
      const existing = idemSnap.data()!;
      return {
        success: true,
        idempotentReplay: true,
        transactionId: existing.transactionId,
        uid,
        type: 'refund',
        amount: existing.amount,
        balanceBefore: existing.balanceBefore,
        balanceAfter: existing.balanceAfter,
        operationKey: existing.operationKey || null,
        source: 'ai_failure_refund',
      };
    }

    if (!origTxSnap.exists) {
      throw new WalletValidationError(
        'Original debit transaction not found for this user.',
        'ORIGINAL_TRANSACTION_NOT_FOUND',
        404
      );
    }

    const origData = origTxSnap.data()!;
    if (origData.type !== 'deduct') {
      throw new WalletValidationError(
        'Only debit transactions can be refunded.',
        'INVALID_REFUND_TARGET',
        400
      );
    }

    if (origData.status === 'refunded' && origData.refundedByTransactionId) {
      // Original transaction was already refunded by a different idempotencyKey
      const existingRefundSnap = await tx.get(
        userRef.collection('credit_transactions').doc(origData.refundedByTransactionId)
      );
      if (existingRefundSnap.exists) {
        const refData = existingRefundSnap.data()!;
        return {
          success: true,
          idempotentReplay: true,
          transactionId: refData.transactionId,
          uid,
          type: 'refund',
          amount: refData.amount,
          balanceBefore: refData.balanceBefore,
          balanceAfter: refData.balanceAfter,
          operationKey: refData.operationKey || null,
          source: 'ai_failure_refund',
        };
      }
      throw new WalletValidationError(
        'This transaction has already been refunded.',
        'ALREADY_REFUNDED',
        409
      );
    }

    const refundAmount = Math.floor(Number(origData.amount));
    if (!Number.isFinite(refundAmount) || refundAmount <= 0) {
      throw new WalletValidationError('Original debit amount is invalid.', 'INVALID_REFUND_AMOUNT', 400);
    }

    const userData = userSnap.exists ? userSnap.data()! : undefined;
    const existingBalance =
      userData && typeof userData.credits === 'number' && !Number.isNaN(userData.credits)
        ? Math.max(0, Math.floor(userData.credits))
        : 0;

    const nowIso = new Date().toISOString();
    const ts = serverTimestampOrIso();
    const ledger = bootstrapLedgerFromExistingUser(
      uid,
      existingBalance,
      ledgerSnap.exists ? ledgerSnap.data() : undefined,
      nowIso
    );

    const balanceBefore = existingBalance;
    const balanceAfter = balanceBefore + refundAmount;
    const existingUsed =
      userData && typeof userData.credits_used === 'number' ? userData.credits_used : 0;

    const refundTxId = createTransactionId('ref');
    const refundTxRef = userRef.collection('credit_transactions').doc(refundTxId);

    restoreLedgerGrants(ledger.grants, refundAmount, originalTransactionId, nowIso);
    ledger.totalWalletBalance = balanceAfter;
    ledger.updatedAt = nowIso;

    const refundRecord: CreditTransactionRecord = {
      transactionId: refundTxId,
      uid,
      type: 'refund',
      amount: refundAmount,
      signedDelta: refundAmount,
      balanceBefore,
      balanceAfter,
      source: 'ai_failure_refund',
      operationKey: origData.operationKey || null,
      referenceId: originalTransactionId,
      idempotencyKey: rawKey,
      description:
        input.reason || `Automatic refund for failed ${origData.operationKey || 'operation'}`,
      status: 'completed',
      originalTransactionId,
      createdAt: ts,
    };

    // WRITE PHASE
    tx.set(
      userRef,
      {
        uid,
        credits: balanceAfter,
        credits_used: Math.max(0, existingUsed - refundAmount),
        updatedAt: ts,
      },
      { merge: true }
    );
    tx.set(ledgerRef, ledger, { merge: true });
    tx.set(
      originalTxRef,
      {
        status: 'refunded',
        refundedByTransactionId: refundTxId,
        refundedAt: ts,
      },
      { merge: true }
    );
    tx.set(refundTxRef, refundRecord);
    tx.set(idempotencyRef, {
      idempotencyKey: rawKey,
      type: 'refund',
      transactionId: refundTxId,
      originalTransactionId,
      operationKey: origData.operationKey || null,
      amount: refundAmount,
      balanceBefore,
      balanceAfter,
      source: 'ai_failure_refund',
      createdAt: ts,
    });

    return {
      success: true,
      idempotentReplay: false,
      transactionId: refundTxId,
      uid,
      type: 'refund',
      amount: refundAmount,
      balanceBefore,
      balanceAfter,
      operationKey: origData.operationKey || null,
      source: 'ai_failure_refund',
    };
  });
}

/**
 * Provision initial Starter Free (300 Credits) once server-side when a brand-new Firebase user
 * has no authoritative `credits` field yet. Strictly idempotent; never alters existing balances.
 */
export async function ensureStarterFreeTrialCredits(
  dbInput: FirestoreLike | null | undefined,
  uidInput: string,
  email?: string | null
): Promise<{ provisioned: boolean; credits: number }> {
  const db = assertDb(dbInput);
  const uid = assertValidUid(uidInput);
  const { rawKey, docId } = normalizeIdempotencyKey('grant', `starter_free_initial:${uid}`);

  const userRef = db.collection('users').doc(uid);
  const ledgerRef = db.collection('creditLedgers').doc(uid);
  const idempotencyRef = userRef.collection('credit_idempotency').doc(docId);

  return await db.runTransaction(async (tx) => {
    const [idemSnap, userSnap, ledgerSnap] = await Promise.all([
      tx.get(idempotencyRef),
      tx.get(userRef),
      tx.get(ledgerRef),
    ]);

    const userData = userSnap.exists ? userSnap.data()! : undefined;
    const existingBalance =
      userData && typeof userData.credits === 'number' && !Number.isNaN(userData.credits)
        ? Math.max(0, Math.floor(userData.credits))
        : null;

    if (idemSnap.exists || existingBalance !== null) {
      return {
        provisioned: false,
        credits: existingBalance ?? 0,
      };
    }

    const STARTER_CREDITS = 300;
    const nowIso = new Date().toISOString();
    const ts = serverTimestampOrIso();
    const ledger = bootstrapLedgerFromExistingUser(
      uid,
      null,
      ledgerSnap.exists ? ledgerSnap.data() : undefined,
      nowIso
    );

    const txId = createTransactionId('grt');
    const txRef = userRef.collection('credit_transactions').doc(txId);

    ledger.grants.push({
      grantId: `grant_starter_free_${uid}`,
      source: 'starter_free',
      initialAmount: STARTER_CREDITS,
      unspentAmount: STARTER_CREDITS,
      status: 'active',
      grantedAt: nowIso,
      updatedAt: nowIso,
      metadata: { note: 'Initial Starter Free trial credits (server-provisioned)' },
    });
    ledger.totalWalletBalance = ledger.grants
      .filter((g) => g.status === 'active')
      .reduce((sum, g) => sum + g.unspentAmount, 0);
    ledger.updatedAt = nowIso;

    const finalBalance = ledger.totalWalletBalance;

    tx.set(
      userRef,
      {
        uid,
        ...(email ? { email } : {}),
        credits: finalBalance,
        credits_total: finalBalance,
        credits_used: 0,
        plan: 'Starter Free (300 Credits)',
        isPro: false,
        appsumoTier: 'None',
        creditResetType: 'trial_one_time',
        monthlyCreditAllowance: null,
        subscriptionStatus: 'free',
        createdAt: userData?.createdAt || ts,
        updatedAt: ts,
      },
      { merge: true }
    );
    tx.set(ledgerRef, ledger, { merge: true });
    tx.set(txRef, {
      transactionId: txId,
      uid,
      type: 'grant',
      amount: STARTER_CREDITS,
      signedDelta: STARTER_CREDITS,
      balanceBefore: 0,
      balanceAfter: finalBalance,
      source: 'starter_free',
      operationKey: null,
      referenceId: uid,
      idempotencyKey: rawKey,
      description: 'Initial Starter Free (300 Credits) welcome allowance',
      status: 'completed',
      createdAt: ts,
    });
    tx.set(idempotencyRef, {
      idempotencyKey: rawKey,
      type: 'grant',
      transactionId: txId,
      amount: STARTER_CREDITS,
      balanceBefore: 0,
      balanceAfter: finalBalance,
      source: 'starter_free',
      createdAt: ts,
    });

    return {
      provisioned: true,
      credits: finalBalance,
    };
  });
}

/**
 * Reads the authoritative wallet state for `uid`.
 * Does NOT overwrite or reset an existing wallet balance to 300.
 */
export async function getWalletBalance(
  dbInput: FirestoreLike | null | undefined,
  uidInput: string
): Promise<WalletSummary> {
  const db = assertDb(dbInput);
  const uid = assertValidUid(uidInput);

  const [userSnap, ledgerSnap] = await Promise.all([
    db.collection('users').doc(uid).get(),
    db.collection('creditLedgers').doc(uid).get(),
  ]);

  const userData = userSnap.exists ? userSnap.data()! : undefined;
  const ledgerData = ledgerSnap.exists ? ledgerSnap.data()! : undefined;
  const grants = Array.isArray(ledgerData?.grants) ? ledgerData.grants : [];

  const credits =
    userData && typeof userData.credits === 'number' && !Number.isNaN(userData.credits)
      ? Math.max(0, Math.floor(userData.credits))
      : 0;

  const plan = userData?.plan || 'Starter Free (300 Credits)';
  const asMeta = userData?.marketplaces?.appsumo;
  const inferredResetType: 'monthly_recurring' | 'one_time' | 'trial_one_time' =
    userData?.creditResetType ||
    (asMeta?.active === true
      ? 'monthly_recurring'
      : String(plan).toLowerCase().includes('free')
        ? 'trial_one_time'
        : 'one_time');

  return {
    uid,
    credits,
    creditsTotal:
      userData && typeof userData.credits_total === 'number' ? userData.credits_total : credits,
    creditsUsed: userData && typeof userData.credits_used === 'number' ? userData.credits_used : 0,
    plan,
    planId: userData?.planId || null,
    isPro: Boolean(userData?.isPro),
    subscriptionStatus: userData?.subscriptionStatus || (userData?.isPro ? 'active' : 'free'),
    appsumoTier:
      userData?.appsumoTier ||
      (asMeta?.active && asMeta?.tier ? `Tier ${asMeta.tier}` : 'None'),
    creditResetType: inferredResetType,
    monthlyCreditAllowance:
      typeof userData?.monthlyCreditAllowance === 'number'
        ? userData.monthlyCreditAllowance
        : typeof asMeta?.monthlyAllowance === 'number'
          ? asMeta.monthlyAllowance
          : null,
    lastMonthlyResetAt:
      formatTimestampValue(userData?.lastMonthlyResetAt) ||
      formatTimestampValue(asMeta?.lastResetAt) ||
      null,
    nextMonthlyResetAt:
      formatTimestampValue(userData?.nextMonthlyResetAt) ||
      formatTimestampValue(asMeta?.nextResetAt) ||
      null,
    updatedAt: formatTimestampValue(userData?.updatedAt),
    ledgerGrantsCount: grants.length,
  };
}

/**
 * Reads ordered transaction history from `users/{uid}/credit_transactions`.
 */
export async function getCreditTransactionHistory(
  dbInput: FirestoreLike | null | undefined,
  uidInput: string,
  limitCount = 50
): Promise<CreditTransactionRecord[]> {
  const db = assertDb(dbInput);
  const uid = assertValidUid(uidInput);
  const safeLimit = Math.min(100, Math.max(1, Math.floor(Number(limitCount) || 50)));

  const snap = await db
    .collection('users')
    .doc(uid)
    .collection('credit_transactions')
    .orderBy('createdAt', 'desc')
    .limit(safeLimit)
    .get();

  return snap.docs.map((docSnap) => {
    const data = docSnap.data() || {};
    return {
      transactionId: data.transactionId || docSnap.id,
      uid: data.uid || uid,
      type: data.type || 'deduct',
      amount: Number(data.amount || 0),
      signedDelta: Number(data.signedDelta || 0),
      balanceBefore: Number(data.balanceBefore || 0),
      balanceAfter: Number(data.balanceAfter || 0),
      source: data.source || 'ai_generation',
      operationKey: data.operationKey ?? null,
      referenceId: data.referenceId || '',
      idempotencyKey: data.idempotencyKey || '',
      description: data.description || '',
      status: data.status || 'completed',
      refundedByTransactionId: data.refundedByTransactionId,
      originalTransactionId: data.originalTransactionId,
      createdAt: formatTimestampValue(data.createdAt) || data.createdAt,
    };
  });
}

/**
 * Wrapper for AI endpoints:
 * 1. Atomically deducts server-determined cost before calling AI.
 * 2. Executes the AI operation.
 * 3. Automatically issues an idempotent atomic refund if the AI operation throws.
 */
export async function executeMeteredAiOperation<T>(
  dbInput: FirestoreLike | null | undefined,
  params: {
    uid: string;
    operationKey: string;
    idempotencyKey: string;
    referenceId?: string;
    description?: string;
    run: () => Promise<T>;
  }
): Promise<{
  result: T;
  deduction: WalletMutationResult;
}> {
  const deduction = await deductCredits(dbInput, {
    uid: params.uid,
    operationKey: params.operationKey,
    idempotencyKey: params.idempotencyKey,
    referenceId: params.referenceId,
    description: params.description,
  });

  try {
    const result = await params.run();
    return { result, deduction };
  } catch (aiErr: any) {
    // Only refund if deduction wasn't an already-completed replay from an earlier run
    // or safely let refundCredits deduplicate against `refund:${deduction.transactionId}`
    await refundCredits(dbInput, {
      uid: params.uid,
      originalTransactionId: deduction.transactionId,
      idempotencyKey: `refund:${deduction.transactionId}`,
      reason: `Automatic refund after failed ${deduction.operationKey || params.operationKey}: ${
        aiErr?.message || 'AI generation failed'
      }`.slice(0, 240),
    });
    throw aiErr;
  }
}

export { InvalidCreditOperationError };
