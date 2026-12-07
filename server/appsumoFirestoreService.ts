/**
 * NovaContentAI — AppSumo Exclusive Firestore Service
 *
 * Enforces atomic Firestore transactions for all AppSumo events, licenses, entitlement changes,
 * and monthly recurring credit cycle resets.
 *
 * Strict Guarantees:
 * 1. Read-Before-Write Invariant: ALL document reads occur strictly before any writes in transactions.
 * 2. Fail-Safe Invariant: AppSumo credit operations strictly depend on successful Firestore transactions.
 *    If Firestore is unavailable or throws, the operation aborts cleanly without touching customer balances.
 * 3. Never uses local in-memory fallback to grant, debit, or reconcile AppSumo credits.
 * 4. Multi-Instance Concurrency: Transactions serialize concurrent Cloud Run requests atomically.
 * 5. Collection Parity: Uses camelCase `appsumoLicenses` and `appsumoEvents` matching `firestore.rules`.
 */

import crypto from 'crypto';
import admin from 'firebase-admin';
import { maskLicenseKey } from './appsumoSecretManager';
import {
  APPSUMO_TIER_ALLOWANCES,
  calculateRefundAdjustment,
  calculateTierChangeAdjustment,
  type AccountingInputs,
} from './appsumoWatermarkService';
import {
  APPSUMO_MONTHLY_ALLOWANCES,
  computeCalendarMonthlyCycle,
} from './appsumoLedgerService';
import type {
  AppSumoLicenseRecord,
  AppSumoWebhookPayload,
} from './appsumoLicensingService';
import type {
  CreditGrantRecord,
  FirestoreLike,
  UserLedgerDocument,
} from './services/creditWalletService';

export class AppSumoFirestoreUnavailableError extends Error {
  public readonly statusCode = 503;
  public readonly errorCode = 'LICENSING_STORAGE_UNAVAILABLE';

  constructor(message = 'Cloud Firestore is unavailable. AppSumo entitlement change aborted safely.') {
    super(message);
    this.name = 'AppSumoFirestoreUnavailableError';
  }
}

export class AppSumoTransactionConflictError extends Error {
  public readonly statusCode = 409;
  public readonly errorCode = 'LICENSE_CONFLICT';

  constructor(message: string) {
    super(message);
    this.name = 'AppSumoTransactionConflictError';
  }
}

export class AppSumoLicenseStatusError extends Error {
  public readonly statusCode: number;
  public readonly errorCode: string;

  constructor(message: string, errorCode: string, statusCode = 400) {
    super(message);
    this.name = 'AppSumoLicenseStatusError';
    this.errorCode = errorCode;
    this.statusCode = statusCode;
  }
}

function serverTimestampOrIso(): unknown {
  try {
    if (admin?.firestore?.FieldValue?.serverTimestamp) {
      return admin.firestore.FieldValue.serverTimestamp();
    }
  } catch {
    // Isolated test harness fallback
  }
  return new Date().toISOString();
}

/**
 * Asserts that the provided Firestore database instance is active.
 * Throws AppSumoFirestoreUnavailableError if null, undefined, or disconnected.
 */
export function assertFirestoreAvailable(db: any): FirestoreLike {
  if (!db || typeof db.runTransaction !== 'function' || typeof db.collection !== 'function') {
    throw new AppSumoFirestoreUnavailableError();
  }
  return db as FirestoreLike;
}

function cloneLedger(
  uid: string,
  existingUserCredits: number | null,
  existingLedgerData: Record<string, any> | undefined,
  nowIso: string
): UserLedgerDocument {
  const grants: CreditGrantRecord[] = Array.isArray(existingLedgerData?.grants)
    ? existingLedgerData!.grants.map((g: any) => ({
        ...g,
        initialAmount: Math.max(0, Number(g?.initialAmount ?? 0)),
        unspentAmount: Math.max(0, Number(g?.unspentAmount ?? 0)),
        metadata: g?.metadata ? { ...g.metadata } : undefined,
      }))
    : [];

  if (grants.length === 0 && existingUserCredits !== null && existingUserCredits > 0) {
    grants.push({
      grantId: `grant_legacy_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      source: 'legacy_dealmirror_preserved',
      initialAmount: existingUserCredits,
      unspentAmount: existingUserCredits,
      status: 'active',
      grantedAt: nowIso,
      updatedAt: nowIso,
      metadata: { note: 'Preserved pre-existing wallet balance prior to AppSumo grant' },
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

/**
 * Reads a stored license document from `appsumoLicenses/{cleanKey}`.
 */
export async function getAppSumoLicenseDoc(
  dbInput: FirestoreLike | null | undefined,
  cleanKey: string
): Promise<{ exists: boolean; data: AppSumoLicenseRecord & Record<string, any> | undefined }> {
  const db = assertFirestoreAvailable(dbInput);
  const snap = await db.collection('appsumoLicenses').doc(cleanKey).get();
  return {
    exists: snap.exists,
    data: snap.exists ? (snap.data() as AppSumoLicenseRecord & Record<string, any>) : undefined,
  };
}

/**
 * Atomically checks and records an event fingerprint to prevent duplicate webhook processing.
 * Strictly adheres to read-before-write invariant using `appsumoEvents`.
 */
export async function recordWebhookEventAtomically(
  dbInput: any,
  eventFingerprint: string,
  eventMetadata: {
    licenseKey: string;
    event: string;
    tier?: number;
    rawBodyHash: string;
  }
): Promise<{ isDuplicate: boolean; existingRecord?: any }> {
  const db = assertFirestoreAvailable(dbInput);

  return await db.runTransaction(async (transaction: any) => {
    const eventRef = db.collection('appsumoEvents').doc(eventFingerprint);

    // READ PHASE: Must complete before any write
    const eventDoc = await transaction.get(eventRef);

    if (eventDoc.exists) {
      return { isDuplicate: true, existingRecord: eventDoc.data() };
    }

    // WRITE PHASE: Occurs only after reads are complete
    transaction.set(eventRef, {
      fingerprint: eventFingerprint,
      licenseKeyMasked: maskLicenseKey(eventMetadata.licenseKey),
      event: eventMetadata.event,
      tier: eventMetadata.tier || 1,
      rawBodyHash: eventMetadata.rawBodyHash,
      status: 'completed',
      processedAt: serverTimestampOrIso(),
    });

    return { isDuplicate: false };
  });
}

/**
 * Persists a pending OAuth-verified license record atomically in `appsumoLicenses`
 * prior to user authentication & `/claim-pending`.
 */
export async function createPendingOAuthLicenseAtomically(
  dbInput: FirestoreLike | null | undefined,
  params: {
    cleanKey: string;
    tier: number;
    planName: string;
  }
): Promise<void> {
  const db = assertFirestoreAvailable(dbInput);
  const licRef = db.collection('appsumoLicenses').doc(params.cleanKey);
  const nowIso = new Date().toISOString();

  await db.runTransaction(async (tx) => {
    const currentSnap = await tx.get(licRef);
    if (!currentSnap.exists) {
      tx.set(
        licRef,
        {
          licenseKey: params.cleanKey,
          status: 'pending_activation',
          tier: params.tier,
          planName: params.planName,
          createdAt: nowIso,
          updatedAt: nowIso,
          lastEvent: 'oauth_exchange_pending_auth',
        },
        { merge: true }
      );
    }
  });
}

/**
 * Atomically binds an AppSumo license to an authenticated Firebase UID, writes `appsumoLicenses`,
 * `creditLedgers`, `users` (including Issue #1 monthly recurring cycle metadata), and immutable
 * `credit_transactions` + `credit_idempotency` records inside one Firestore transaction.
 */
export async function activateAppSumoLicenseAtomically(
  dbInput: FirestoreLike | null | undefined,
  params: {
    uid: string;
    email: string | null;
    cleanKey: string;
    verifiedApiTier?: number;
    resolvedTierFromOAuth?: number;
    resolveTierConfig: (rawTier: unknown) => { tier: number; credits: number; planName: string };
  }
) {
  const db = assertFirestoreAvailable(dbInput);
  const uid = params.uid.trim();
  const cleanKey = params.cleanKey.trim().toLowerCase();

  const licRef = db.collection('appsumoLicenses').doc(cleanKey);
  const userRef = db.collection('users').doc(uid);
  const ledgerRef = db.collection('creditLedgers').doc(uid);
  const idemId = `grant_${crypto
    .createHash('sha256')
    .update(`grant:appsumo_activate:${cleanKey}`)
    .digest('hex')}`;
  const idemRef = userRef.collection('credit_idempotency').doc(idemId);

  return await db.runTransaction(async (tx) => {
    // READ PHASE (strictly before any writes)
    const [licSnap, userSnap, ledgerSnap, idemSnap] = await Promise.all([
      tx.get(licRef),
      tx.get(userRef),
      tx.get(ledgerRef),
      tx.get(idemRef),
    ]);

    const existingLicense = licSnap.exists
      ? (licSnap.data() as AppSumoLicenseRecord & Record<string, any>)
      : undefined;

    if (existingLicense) {
      if (existingLicense.status === 'refunded') {
        throw new AppSumoLicenseStatusError(
          'This AppSumo license has been refunded and deactivated.',
          'LICENSE_REFUNDED',
          400
        );
      }
      if (
        existingLicense.status === 'migrated' ||
        existingLicense.status === 'deactivated_by_migration'
      ) {
        throw new AppSumoLicenseStatusError(
          'This AppSumo license has been replaced by an upgraded license.',
          'LICENSE_MIGRATED',
          400
        );
      }
      if (
        existingLicense.userId &&
        existingLicense.userId !== uid &&
        existingLicense.status === 'active'
      ) {
        throw new AppSumoTransactionConflictError(
          'This AppSumo license key is already linked to another NovaContentAI account.'
        );
      }
    }

    const tierConfig = params.resolveTierConfig(
      existingLicense?.tier ?? params.verifiedApiTier ?? params.resolvedTierFromOAuth
    );
    const monthlyAllowance = APPSUMO_MONTHLY_ALLOWANCES[tierConfig.tier] || tierConfig.credits;

    const userData = userSnap.exists ? userSnap.data()! : undefined;
    const currentWallet =
      userData && typeof userData.credits === 'number' && !Number.isNaN(userData.credits)
        ? Math.max(0, Math.floor(userData.credits))
        : 0;

    // Idempotent replay if already bound and credited to this exact user
    if (idemSnap.exists && existingLicense?.userId === uid && existingLicense?.status === 'active') {
      const existingCycle = computeCalendarMonthlyCycle(
        existingLicense.activatedAt || userData?.lastMonthlyResetAt || new Date().toISOString()
      );
      return {
        success: true as const,
        alreadyLinked: true,
        licenseKeyMasked: maskLicenseKey(cleanKey),
        tier: tierConfig.tier,
        appsumoTier: `Tier ${tierConfig.tier}` as 'Tier 1' | 'Tier 2' | 'Tier 3',
        plan: tierConfig.planName,
        creditsGranted: 0,
        credits: currentWallet,
        monthlyAllowance,
        creditResetType: 'monthly_recurring' as const,
        lastResetAt: userData?.lastMonthlyResetAt || existingCycle.cycleStartAt,
        nextResetAt: userData?.nextMonthlyResetAt || existingCycle.nextResetAt,
      };
    }

    const nowIso = new Date().toISOString();
    const ts = serverTimestampOrIso();
    const activatedAtIso = existingLicense?.activatedAt || nowIso;
    const cycle = computeCalendarMonthlyCycle(activatedAtIso);

    const ledger = cloneLedger(
      uid,
      userSnap.exists ? currentWallet : null,
      ledgerSnap.exists ? ledgerSnap.data() : undefined,
      nowIso
    );

    const existingActiveAppSumoGrant = ledger.grants.find(
      (g) => g.source === 'appsumo' && g.licenseKey === cleanKey && g.status === 'active'
    );

    const creditsToAdd = existingActiveAppSumoGrant ? 0 : monthlyAllowance;
    const newBalance = currentWallet + creditsToAdd;
    const creditsUsedAtLink =
      userData && typeof userData.credits_used === 'number' ? userData.credits_used : 0;

    if (!existingActiveAppSumoGrant) {
      ledger.grants.push({
        grantId: `grant_appsumo_${cleanKey}_t${tierConfig.tier}`,
        source: 'appsumo',
        licenseKey: cleanKey,
        tier: tierConfig.tier,
        initialAmount: monthlyAllowance,
        unspentAmount: monthlyAllowance,
        status: 'active',
        grantedAt: nowIso,
        updatedAt: nowIso,
        metadata: {
          marketplace: 'AppSumo',
          tier: tierConfig.tier,
          creditResetType: 'monthly_recurring',
          monthlyAllowance,
        },
      });
    }
    ledger.totalWalletBalance = newBalance;
    ledger.updatedAt = nowIso;
    (ledger as any).billingCycle = {
      anchorAt: activatedAtIso,
      lastResetAt: cycle.cycleStartAt,
      nextResetAt: cycle.nextResetAt,
      monthlyAllowance,
      tier: tierConfig.tier,
      licenseKey: cleanKey,
      creditResetType: 'monthly_recurring',
    };

    const txId = `tx_as_${Date.now()}_${crypto.randomBytes(5).toString('hex')}`;
    const txRef = userRef.collection('credit_transactions').doc(txId);

    const updatedLicense: Record<string, any> = {
      licenseKey: cleanKey,
      status: 'active',
      tier: tierConfig.tier,
      planName: tierConfig.planName,
      userId: uid,
      userEmail: params.email || existingLicense?.userEmail || null,
      createdAt: existingLicense?.createdAt || nowIso,
      activatedAt: activatedAtIso,
      updatedAt: nowIso,
      lastEvent: 'activate',
      creditsUsedAtLink,
      monthlyAllowance,
      creditResetType: 'monthly_recurring',
      providerVerified: true,
    };

    // WRITE PHASE
    tx.set(licRef, updatedLicense, { merge: true });
    tx.set(ledgerRef, ledger, { merge: true });
    tx.set(
      userRef,
      {
        uid,
        credits: newBalance,
        credits_total:
          (userData && typeof userData.credits_total === 'number'
            ? userData.credits_total
            : currentWallet) + creditsToAdd,
        plan: tierConfig.planName,
        isPro: true,
        appsumoTier: `Tier ${tierConfig.tier}`,
        creditResetType: 'monthly_recurring',
        monthlyCreditAllowance: monthlyAllowance,
        lastMonthlyResetAt: cycle.cycleStartAt,
        nextMonthlyResetAt: cycle.nextResetAt,
        marketplaces: {
          ...(userData?.marketplaces || {}),
          appsumo: {
            active: true,
            licenseKey: cleanKey,
            tier: tierConfig.tier,
            plan: tierConfig.planName,
            creditsGranted: monthlyAllowance,
            monthlyAllowance,
            creditResetType: 'monthly_recurring',
            lastResetAt: cycle.cycleStartAt,
            nextResetAt: cycle.nextResetAt,
            creditsUsedAtLink,
            activatedAt: activatedAtIso,
          },
        },
        updatedAt: ts,
      },
      { merge: true }
    );

    if (creditsToAdd > 0) {
      tx.set(txRef, {
        transactionId: txId,
        uid,
        type: 'grant',
        amount: creditsToAdd,
        signedDelta: creditsToAdd,
        balanceBefore: currentWallet,
        balanceAfter: newBalance,
        source: 'appsumo',
        operationKey: null,
        referenceId: cleanKey,
        idempotencyKey: `appsumo_activate:${cleanKey}`,
        description: `Activated ${tierConfig.planName} (${monthlyAllowance.toLocaleString()} credits/mo)`,
        status: 'completed',
        createdAt: ts,
      });
      tx.set(idemRef, {
        idempotencyKey: `appsumo_activate:${cleanKey}`,
        type: 'grant',
        transactionId: txId,
        amount: creditsToAdd,
        balanceBefore: currentWallet,
        balanceAfter: newBalance,
        source: 'appsumo',
        createdAt: ts,
      });
    }

    return {
      success: true as const,
      alreadyLinked: creditsToAdd === 0,
      licenseKeyMasked: maskLicenseKey(cleanKey),
      tier: tierConfig.tier,
      appsumoTier: `Tier ${tierConfig.tier}` as 'Tier 1' | 'Tier 2' | 'Tier 3',
      plan: tierConfig.planName,
      creditsGranted: creditsToAdd,
      credits: newBalance,
      monthlyAllowance,
      creditResetType: 'monthly_recurring' as const,
      lastResetAt: cycle.cycleStartAt,
      nextResetAt: cycle.nextResetAt,
    };
  });
}

/**
 * Atomically processes an AppSumo webhook lifecycle event (`purchase`, `activate`, `upgrade`,
 * `downgrade`, `migrate`, `deactivate`) using `appsumoEvents` and `appsumoLicenses`.
 * Preserves DealMirror & legacy credit floors on upgrades, downgrades, and refunds, and
 * maintains Issue #1 monthly recurring allowance metadata.
 */
export async function processAppSumoWebhookEventAtomically(
  dbInput: FirestoreLike | null | undefined,
  params: {
    payload: AppSumoWebhookPayload;
    fingerprint: string;
    cleanKey: string;
    prevKey: string;
    receivedEvent: string;
    resolveTierConfig: (rawTier: unknown) => { tier: number; credits: number; planName: string };
  }
) {
  const db = assertFirestoreAvailable(dbInput);
  const { payload, fingerprint, cleanKey, prevKey, receivedEvent, resolveTierConfig } = params;

  const eventRef = db.collection('appsumoEvents').doc(fingerprint);
  const licRef = db.collection('appsumoLicenses').doc(cleanKey);
  const prevLicRef = prevKey ? db.collection('appsumoLicenses').doc(prevKey) : null;

  return await db.runTransaction(async (tx) => {
    // READ PHASE
    const eventSnap = await tx.get(eventRef);
    if (eventSnap.exists) {
      return {
        event: receivedEvent,
        success: true,
        status: 'duplicate_acknowledged',
        message: 'Event already processed.',
      };
    }

    const licSnap = await tx.get(licRef);
    const prevLicSnap = prevLicRef ? await tx.get(prevLicRef) : null;

    const storedLicense = licSnap.exists
      ? (licSnap.data() as AppSumoLicenseRecord & Record<string, any>)
      : undefined;
    const prevLicense = prevLicSnap?.exists
      ? (prevLicSnap.data() as AppSumoLicenseRecord & Record<string, any>)
      : undefined;

    const isTierMigration =
      receivedEvent === 'upgrade' || receivedEvent === 'downgrade' || receivedEvent === 'migrate';

    const boundUid = isTierMigration
      ? prevLicense?.userId || storedLicense?.userId
      : storedLicense?.userId;

    const userRef = boundUid ? db.collection('users').doc(boundUid) : null;
    const ledgerRef = boundUid ? db.collection('creditLedgers').doc(boundUid) : null;

    const [userSnap, ledgerSnap] = await Promise.all([
      userRef ? tx.get(userRef) : Promise.resolve(null),
      ledgerRef ? tx.get(ledgerRef) : Promise.resolve(null),
    ]);

    const nowIso = new Date().toISOString();
    const ts = serverTimestampOrIso();
    const userData = userSnap?.exists ? userSnap.data()! : undefined;
    const currentWallet =
      userData && typeof userData.credits === 'number' && !Number.isNaN(userData.credits)
        ? Math.max(0, Math.floor(userData.credits))
        : 0;
    const currentCreditsUsed =
      userData && typeof userData.credits_used === 'number' ? userData.credits_used : 0;

    const resolveWebhookSafeTier = (rawCandidate: unknown, fallbackTier: number) => {
      try {
        return resolveTierConfig(rawCandidate);
      } catch {
        return resolveTierConfig(fallbackTier);
      }
    };

    const webhookPayload = payload as Record<string, any>;
    const rawWebhookTier =
      webhookPayload.tier ??
      webhookPayload.new_tier ??
      webhookPayload.plan_id ??
      webhookPayload.new_plan_id ??
      webhookPayload.partner_plan_name ??
      webhookPayload.plan ??
      webhookPayload.plan_name ??
      webhookPayload.extra?.tier ??
      webhookPayload.extra?.new_tier ??
      webhookPayload.extra?.plan_id ??
      webhookPayload.extra?.new_plan_id;

    if (receivedEvent === 'purchase') {
      if (!storedLicense) {
        const candidateTier =
          rawWebhookTier !== undefined &&
          rawWebhookTier !== null &&
          String(rawWebhookTier).trim() !== '' &&
          Number(rawWebhookTier) !== 0
            ? rawWebhookTier
            : 1;
        const tierCfg = resolveWebhookSafeTier(candidateTier, 1);
        tx.set(
          licRef,
          {
            licenseKey: cleanKey,
            status: 'pending_activation',
            tier: tierCfg.tier,
            planName: tierCfg.planName,
            createdAt: nowIso,
            updatedAt: nowIso,
            lastEvent: 'purchase',
          },
          { merge: true }
        );
      }
    } else if (receivedEvent === 'activate') {
      const candidateTier =
        rawWebhookTier !== undefined &&
        rawWebhookTier !== null &&
        String(rawWebhookTier).trim() !== '' &&
        Number(rawWebhookTier) !== 0
          ? rawWebhookTier
          : storedLicense?.tier ?? 1;
      const tierCfg = resolveWebhookSafeTier(candidateTier, storedLicense?.tier ?? 1);
      tx.set(
        licRef,
        {
          licenseKey: cleanKey,
          status: 'active',
          tier: tierCfg.tier,
          planName: tierCfg.planName,
          createdAt: storedLicense?.createdAt || nowIso,
          activatedAt: storedLicense?.activatedAt || nowIso,
          updatedAt: nowIso,
          lastEvent: 'activate',
        },
        { merge: true }
      );
    } else if (isTierMigration) {
      const oldTier =
        prevLicense?.tier || storedLicense?.tier || (receivedEvent === 'downgrade' ? 2 : 1);
      const defaultMigrationTier =
        receivedEvent === 'upgrade'
          ? Math.min(3, oldTier + 1)
          : receivedEvent === 'downgrade'
            ? Math.max(1, oldTier - 1)
            : oldTier;
      const newTierCfg = resolveWebhookSafeTier(rawWebhookTier, defaultMigrationTier);
      const oldAllowance = APPSUMO_TIER_ALLOWANCES[oldTier] || 5000;
      const newAllowance = APPSUMO_TIER_ALLOWANCES[newTierCfg.tier] || newTierCfg.credits;

      if (prevLicense && prevLicRef && prevKey !== cleanKey) {
        tx.set(
          prevLicRef,
          { status: 'migrated', replacedBy: cleanKey, updatedAt: nowIso },
          { merge: true }
        );
      }

      const creditsUsedAtLink =
        prevLicense?.creditsUsedAtLink ??
        storedLicense?.creditsUsedAtLink ??
        userData?.marketplaces?.appsumo?.creditsUsedAtLink ??
        currentCreditsUsed;

      const anchorIso =
        prevLicense?.activatedAt ||
        storedLicense?.activatedAt ||
        userData?.marketplaces?.appsumo?.activatedAt ||
        nowIso;
      const cycle = computeCalendarMonthlyCycle(anchorIso);

      tx.set(
        licRef,
        {
          licenseKey: cleanKey,
          status: 'active',
          tier: newTierCfg.tier,
          planName: newTierCfg.planName,
          userId: boundUid || null,
          previousLicenseKey: prevKey && prevKey !== cleanKey ? prevKey : null,
          creditsUsedAtLink,
          monthlyAllowance: newAllowance,
          creditResetType: 'monthly_recurring',
          activatedAt: anchorIso,
          createdAt: storedLicense?.createdAt || nowIso,
          updatedAt: nowIso,
          lastEvent: receivedEvent,
        },
        { merge: true }
      );

      if (boundUid && userRef && ledgerRef) {
        const ledger = cloneLedger(
          boundUid,
          userSnap?.exists ? currentWallet : null,
          ledgerSnap?.exists ? ledgerSnap.data() : undefined,
          nowIso
        );
        const nonAppSumoFloor = ledger.grants
          .filter((g) => g.status === 'active' && g.source !== 'appsumo')
          .reduce((sum, g) => sum + g.unspentAmount, 0);

        const adjustment = calculateTierChangeAdjustment(
          {
            currentWallet,
            currentCreditsUsed,
            creditsUsedAtLink,
            externalProtectedFloor: nonAppSumoFloor,
          },
          oldAllowance,
          newAllowance
        );

        ledger.grants.forEach((g) => {
          if (g.source === 'appsumo' && g.status === 'active' && (!prevKey || g.licenseKey === prevKey)) {
            g.unspentAmount = 0;
            g.status = 'migrated';
            g.updatedAt = nowIso;
          }
        });
        ledger.grants.push({
          grantId: `grant_appsumo_${cleanKey}_t${newTierCfg.tier}_${receivedEvent}`,
          source: 'appsumo',
          licenseKey: cleanKey,
          tier: newTierCfg.tier,
          initialAmount: newAllowance,
          unspentAmount: adjustment.newRemainingAppSumo,
          status: 'active',
          grantedAt: nowIso,
          updatedAt: nowIso,
          metadata: {
            marketplace: 'AppSumo',
            tier: newTierCfg.tier,
            previousLicenseKey: prevKey || null,
            creditResetType: 'monthly_recurring',
            monthlyAllowance: newAllowance,
          },
        });
        ledger.totalWalletBalance = adjustment.newWalletBalance;
        ledger.updatedAt = nowIso;
        (ledger as any).billingCycle = {
          anchorAt: anchorIso,
          lastResetAt: userData?.lastMonthlyResetAt || cycle.cycleStartAt,
          nextResetAt: userData?.nextMonthlyResetAt || cycle.nextResetAt,
          monthlyAllowance: newAllowance,
          tier: newTierCfg.tier,
          licenseKey: cleanKey,
          creditResetType: 'monthly_recurring',
        };

        tx.set(ledgerRef, ledger, { merge: true });
        tx.set(
          userRef,
          {
            credits: adjustment.newWalletBalance,
            plan: newTierCfg.planName,
            appsumoTier: `Tier ${newTierCfg.tier}`,
            creditResetType: 'monthly_recurring',
            monthlyCreditAllowance: newAllowance,
            lastMonthlyResetAt: userData?.lastMonthlyResetAt || cycle.cycleStartAt,
            nextMonthlyResetAt: userData?.nextMonthlyResetAt || cycle.nextResetAt,
            marketplaces: {
              ...(userData?.marketplaces || {}),
              appsumo: {
                active: true,
                licenseKey: cleanKey,
                previousLicenseKey: prevKey || null,
                tier: newTierCfg.tier,
                plan: newTierCfg.planName,
                creditsGranted: newAllowance,
                monthlyAllowance: newAllowance,
                creditResetType: 'monthly_recurring',
                lastResetAt: userData?.lastMonthlyResetAt || cycle.cycleStartAt,
                nextResetAt: userData?.nextMonthlyResetAt || cycle.nextResetAt,
                creditsUsedAtLink,
                activatedAt: anchorIso,
                updatedAt: nowIso,
              },
            },
            updatedAt: ts,
          },
          { merge: true }
        );
      }
    } else if (receivedEvent === 'deactivate') {
      const reason = String(payload.extra?.reason || '').toLowerCase();
      const isReplacement =
        reason.includes('upgrade') ||
        reason.includes('downgrade') ||
        reason.includes('migration') ||
        reason.includes('replacement') ||
        storedLicense?.status === 'migrated' ||
        storedLicense?.status === 'deactivated_by_migration' ||
        Boolean(storedLicense?.replacedBy);

      if (isReplacement) {
        if (storedLicense) {
          tx.set(
            licRef,
            { status: 'deactivated_by_migration', updatedAt: nowIso, lastEvent: 'deactivate' },
            { merge: true }
          );
        }
      } else if (storedLicense) {
        tx.set(
          licRef,
          { status: 'refunded', updatedAt: nowIso, lastEvent: 'deactivate' },
          { merge: true }
        );

        if (boundUid && userRef && ledgerRef) {
          const ledger = cloneLedger(
            boundUid,
            userSnap?.exists ? currentWallet : null,
            ledgerSnap?.exists ? ledgerSnap.data() : undefined,
            nowIso
          );

          const nonAppSumoGrants = ledger.grants.filter(
            (g) => g.status === 'active' && g.source !== 'appsumo'
          );
          const protectedNonAppSumoFloor = nonAppSumoGrants.reduce(
            (sum, g) => sum + g.unspentAmount,
            0
          );

          const lifetimeAllowance =
            APPSUMO_TIER_ALLOWANCES[storedLicense.tier] ||
            APPSUMO_MONTHLY_ALLOWANCES[storedLicense.tier] ||
            5000;
          const creditsUsedAtLink =
            storedLicense.creditsUsedAtLink ??
            userData?.marketplaces?.appsumo?.creditsUsedAtLink ??
            currentCreditsUsed;

          const refundResult = calculateRefundAdjustment({
            currentWallet,
            lifetimeEntitlement: lifetimeAllowance,
            currentCreditsUsed,
            creditsUsedAtLink,
            externalProtectedFloor: protectedNonAppSumoFloor,
          });

          ledger.grants.forEach((g) => {
            if (g.source === 'appsumo' && g.licenseKey === cleanKey && g.status === 'active') {
              g.unspentAmount = 0;
              g.status = 'revoked';
              g.updatedAt = nowIso;
            }
          });
          ledger.totalWalletBalance = refundResult.newWalletBalance;
          ledger.updatedAt = nowIso;
          (ledger as any).billingCycle = null;

          const hasDealMirror = ledger.grants.some(
            (g) =>
              g.status === 'active' &&
              (g.source === 'dealmirror' || g.source === 'legacy_dealmirror_preserved') &&
              g.unspentAmount > 0
          );
          const fallbackPlan =
            hasDealMirror && userData?.plan && !String(userData.plan).includes('AppSumo')
              ? userData.plan
              : hasDealMirror
                ? 'DealMirror Lifetime'
                : 'Starter Free (300 Credits)';

          tx.set(ledgerRef, ledger, { merge: true });
          tx.set(
            userRef,
            {
              credits: refundResult.newWalletBalance,
              plan: fallbackPlan,
              isPro: hasDealMirror,
              appsumoTier: 'None',
              creditResetType: hasDealMirror ? 'one_time' : 'trial_one_time',
              monthlyCreditAllowance: null,
              lastMonthlyResetAt: null,
              nextMonthlyResetAt: null,
              marketplaces: {
                ...(userData?.marketplaces || {}),
                appsumo: {
                  active: false,
                  status: 'refunded',
                  licenseKey: cleanKey,
                  refundedAt: nowIso,
                },
              },
              updatedAt: ts,
            },
            { merge: true }
          );
        }
      }
    }

    tx.set(
      eventRef,
      {
        fingerprint,
        licenseKeyMasked: maskLicenseKey(cleanKey),
        event: receivedEvent,
        tier: payload.tier ?? null,
        processedAt: nowIso,
      },
      { merge: true }
    );

    return {
      event: receivedEvent,
      success: true,
      status: 'event_processed',
      message: `Event '${receivedEvent}' processed successfully.`,
    };
  });
}

/**
 * Atomically checks and executes monthly recurring credit resets in Firestore
 * when a customer's monthly billing cycle boundary has elapsed.
 * Unused AppSumo monthly credits reset (do NOT stack), while DealMirror & legacy grants stay untouched.
 */
export async function reconcileAppSumoMonthlyResetAtomically(
  dbInput: FirestoreLike | null | undefined,
  uid: string,
  nowDate: Date = new Date()
): Promise<{
  resetPerformed: boolean;
  credits: number;
  creditResetType: 'monthly_recurring' | 'one_time' | 'trial_one_time';
  monthlyCreditAllowance: number | null;
  lastMonthlyResetAt: string | null;
  nextMonthlyResetAt: string | null;
}> {
  const db = assertFirestoreAvailable(dbInput);
  const userRef = db.collection('users').doc(uid);
  const ledgerRef = db.collection('creditLedgers').doc(uid);

  return await db.runTransaction(async (tx) => {
    const [userSnap, ledgerSnap] = await Promise.all([tx.get(userRef), tx.get(ledgerRef)]);

    const userData = userSnap.exists ? userSnap.data()! : undefined;
    const currentWallet =
      userData && typeof userData.credits === 'number' && !Number.isNaN(userData.credits)
        ? Math.max(0, Math.floor(userData.credits))
        : 0;
    const plan = String(userData?.plan || 'Starter Free (300 Credits)');
    const asMeta = userData?.marketplaces?.appsumo;

    const hasActiveAppSumo = Boolean(asMeta?.active === true);
    const hasMonthlyPlan =
      userData?.creditResetType === 'monthly_recurring' && Number(userData?.monthlyCreditAllowance) > 0;

    if (!hasActiveAppSumo && !hasMonthlyPlan) {
      return {
        resetPerformed: false,
        credits: currentWallet,
        creditResetType: plan.toLowerCase().includes('free') ? 'trial_one_time' : 'one_time',
        monthlyCreditAllowance: null,
        lastMonthlyResetAt: null,
        nextMonthlyResetAt: null,
      };
    }

    const tier = Number(asMeta?.tier || (String(userData?.appsumoTier || '').match(/(\d+)/)?.[1] ?? 1));
    const monthlyAllowance = hasActiveAppSumo
      ? Number(asMeta?.monthlyAllowance || userData?.monthlyCreditAllowance || APPSUMO_MONTHLY_ALLOWANCES[tier] || 5000)
      : Number(userData?.monthlyCreditAllowance || 0);

    const anchorIso =
      asMeta?.activatedAt ||
      userData?.lastMonthlyResetAt ||
      asMeta?.lastResetAt ||
      userData?.nextMonthlyResetAt ||
      nowDate.toISOString();

    const storedNextResetAt: string | null =
      userData?.nextMonthlyResetAt || asMeta?.nextResetAt || null;

    const cycle = computeCalendarMonthlyCycle(anchorIso, nowDate);
    const storedNextMs = storedNextResetAt ? Date.parse(storedNextResetAt) : NaN;
    const resetDue =
      !Number.isNaN(storedNextMs) && nowDate.getTime() >= storedNextMs;
    const needsMetadataBackfill = !storedNextResetAt;

    if (!resetDue && !needsMetadataBackfill) {
      return {
        resetPerformed: false,
        credits: currentWallet,
        creditResetType: 'monthly_recurring',
        monthlyCreditAllowance: monthlyAllowance,
        lastMonthlyResetAt: userData?.lastMonthlyResetAt || asMeta?.lastResetAt || cycle.cycleStartAt,
        nextMonthlyResetAt: storedNextResetAt,
      };
    }

    const nowIso = nowDate.toISOString();
    const ts = serverTimestampOrIso();
    const currentCreditsUsed = Number(userData?.credits_used || 0);

    if (resetDue) {
      const ledger = cloneLedger(
        uid,
        userSnap.exists ? currentWallet : null,
        ledgerSnap.exists ? ledgerSnap.data() : undefined,
        nowIso
      );

      let protectedNonAppSumo = 0;
      let updatedActiveAppSumo = false;

      if (hasActiveAppSumo) {
        for (const grant of ledger.grants) {
          if (grant.status !== 'active') continue;
          if (grant.source === 'appsumo') {
            grant.initialAmount = monthlyAllowance;
            grant.unspentAmount = monthlyAllowance;
            grant.updatedAt = nowIso;
            updatedActiveAppSumo = true;
          } else {
            protectedNonAppSumo += grant.unspentAmount;
          }
        }
        if (!updatedActiveAppSumo) {
          ledger.grants.push({
            grantId: `grant_appsumo_cycle_${Date.now()}`,
            source: 'appsumo',
            licenseKey: asMeta?.licenseKey,
            tier,
            initialAmount: monthlyAllowance,
            unspentAmount: monthlyAllowance,
            status: 'active',
            grantedAt: nowIso,
            updatedAt: nowIso,
            metadata: { marketplace: 'AppSumo', tier, creditResetType: 'monthly_recurring', monthlyAllowance },
          });
        }
      }

      const nextCredits = hasActiveAppSumo ? protectedNonAppSumo + monthlyAllowance : monthlyAllowance;
      ledger.totalWalletBalance = nextCredits;
      ledger.updatedAt = nowIso;
      (ledger as any).billingCycle = {
        anchorAt: anchorIso,
        lastResetAt: cycle.cycleStartAt,
        nextResetAt: cycle.nextResetAt,
        monthlyAllowance,
        tier: hasActiveAppSumo ? tier : undefined,
        licenseKey: asMeta?.licenseKey,
        creditResetType: 'monthly_recurring',
      };

      const txId = `tx_reset_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      const txRef = userRef.collection('credit_transactions').doc(txId);

      tx.set(ledgerRef, ledger, { merge: true });
      tx.set(
        userRef,
        {
          credits: nextCredits,
          creditResetType: 'monthly_recurring',
          monthlyCreditAllowance: monthlyAllowance,
          lastMonthlyResetAt: cycle.cycleStartAt,
          nextMonthlyResetAt: cycle.nextResetAt,
          ...(hasActiveAppSumo
            ? {
                marketplaces: {
                  ...(userData?.marketplaces || {}),
                  appsumo: {
                    ...asMeta,
                    monthlyAllowance,
                    creditResetType: 'monthly_recurring',
                    lastResetAt: cycle.cycleStartAt,
                    nextResetAt: cycle.nextResetAt,
                    creditsUsedAtLink: currentCreditsUsed,
                  },
                },
              }
            : {}),
          updatedAt: ts,
        },
        { merge: true }
      );
      tx.set(txRef, {
        transactionId: txId,
        uid,
        type: 'grant',
        amount: monthlyAllowance,
        signedDelta: nextCredits - currentWallet,
        balanceBefore: currentWallet,
        balanceAfter: nextCredits,
        source: hasActiveAppSumo ? 'appsumo' : 'subscription',
        operationKey: null,
        referenceId: cycle.cycleStartAt,
        idempotencyKey: `monthly_reset:${uid}:${cycle.cycleStartAt}`,
        description: `Monthly credit allowance reset (${monthlyAllowance.toLocaleString()} credits)`,
        status: 'completed',
        createdAt: ts,
      });

      return {
        resetPerformed: true,
        credits: nextCredits,
        creditResetType: 'monthly_recurring',
        monthlyCreditAllowance: monthlyAllowance,
        lastMonthlyResetAt: cycle.cycleStartAt,
        nextMonthlyResetAt: cycle.nextResetAt,
      };
    }

    // Metadata-only backfill when AppSumo/monthly account lacks cycle timestamps (no balance alteration)
    tx.set(
      userRef,
      {
        creditResetType: 'monthly_recurring',
        monthlyCreditAllowance: monthlyAllowance,
        lastMonthlyResetAt: cycle.cycleStartAt,
        nextMonthlyResetAt: cycle.nextResetAt,
        ...(hasActiveAppSumo
          ? {
              marketplaces: {
                ...(userData?.marketplaces || {}),
                appsumo: {
                  ...asMeta,
                  monthlyAllowance,
                  creditResetType: 'monthly_recurring',
                  lastResetAt: cycle.cycleStartAt,
                  nextResetAt: cycle.nextResetAt,
                },
              },
            }
          : {}),
        updatedAt: ts,
      },
      { merge: true }
    );

    return {
      resetPerformed: false,
      credits: currentWallet,
      creditResetType: 'monthly_recurring',
      monthlyCreditAllowance: monthlyAllowance,
      lastMonthlyResetAt: cycle.cycleStartAt,
      nextMonthlyResetAt: cycle.nextResetAt,
    };
  });
}

/**
 * Admin lookup for masked AppSumo licenses via `appsumoLicenses`.
 */
export async function searchAppSumoLicenseMasked(
  dbInput: FirestoreLike | null | undefined,
  query: string
) {
  const db = assertFirestoreAvailable(dbInput);
  const cleanQuery = query.trim().toLowerCase();
  if (!cleanQuery) return [];

  const snap = await db.collection('appsumoLicenses').doc(cleanQuery).get();
  if (!snap.exists) return [];

  const data = snap.data()!;
  return [
    {
      licenseKeyMasked: maskLicenseKey(data.licenseKey || cleanQuery),
      status: data.status,
      tier: data.tier,
      planName: data.planName,
      userId: data.userId || null,
      activatedAt: data.activatedAt || null,
      updatedAt: data.updatedAt || null,
    },
  ];
}

/**
 * Legacy helper preserved for backward-compatibility tests.
 */
export async function linkLicenseToUserAtomically(
  dbInput: any,
  userId: string,
  licenseKey: string,
  tier: number,
  tierCredits: number,
  planName: string
): Promise<{ success: boolean; newBalance: number; previousBalance: number; baselineCaptured: number }> {
  const db = assertFirestoreAvailable(dbInput);
  const cleanKey = licenseKey.trim().toLowerCase();
  const userRef = db.collection('users').doc(userId);
  const licenseRef = db.collection('appsumoLicenses').doc(cleanKey);

  return await db.runTransaction(async (transaction: any) => {
    const [userDoc, licenseDoc] = await Promise.all([
      transaction.get(userRef),
      transaction.get(licenseRef),
    ]);

    if (licenseDoc.exists) {
      const licData = licenseDoc.data();
      if (licData.userId && licData.userId !== userId && licData.status === 'active') {
        throw new AppSumoTransactionConflictError('License is already linked to another active account.');
      }
    }

    let currentWallet = 300;
    let creditsUsed = 0;

    if (userDoc.exists) {
      const uData = userDoc.data();
      if (typeof uData.credits === 'number' && !isNaN(uData.credits)) {
        currentWallet = uData.credits;
      }
      if (typeof uData.credits_used === 'number' && !isNaN(uData.credits_used)) {
        creditsUsed = uData.credits_used;
      }
    }

    const newBalance = currentWallet + tierCredits;
    const ts = serverTimestampOrIso();
    const cycle = computeCalendarMonthlyCycle(new Date().toISOString());

    transaction.set(
      licenseRef,
      {
        licenseKey: cleanKey,
        userId,
        tier,
        planName,
        status: 'active',
        creditsGranted: tierCredits,
        activatedAt: ts,
        updatedAt: ts,
      },
      { merge: true }
    );

    transaction.set(
      userRef,
      {
        credits: newBalance,
        plan: planName,
        isPro: true,
        appsumoTier: `Tier ${tier}`,
        creditResetType: 'monthly_recurring',
        monthlyCreditAllowance: tierCredits,
        lastMonthlyResetAt: cycle.cycleStartAt,
        nextMonthlyResetAt: cycle.nextResetAt,
        marketplaces: {
          appsumo: {
            active: true,
            licenseKey: cleanKey,
            tier,
            plan: planName,
            creditsGranted: tierCredits,
            monthlyAllowance: tierCredits,
            creditResetType: 'monthly_recurring',
            lastResetAt: cycle.cycleStartAt,
            nextResetAt: cycle.nextResetAt,
            baselineAtLink: currentWallet,
            creditsUsedAtLink: creditsUsed,
            activatedAt: ts,
          },
        },
        updatedAt: ts,
      },
      { merge: true }
    );

    return {
      success: true,
      newBalance,
      previousBalance: currentWallet,
      baselineCaptured: creditsUsed,
    };
  });
}

/**
 * Legacy atomic refund helper preserved for compatibility tests using `appsumoLicenses`.
 */
export async function executeRefundAtomically(
  dbInput: any,
  userId: string,
  licenseKey: string,
  externalProtectedFloor?: number
): Promise<{ success: boolean; revokedAmount: number; newBalance: number; protectedFloor: number }> {
  const db = assertFirestoreAvailable(dbInput);
  const cleanKey = licenseKey.trim().toLowerCase();
  const userRef = db.collection('users').doc(userId);
  const licenseRef = db.collection('appsumoLicenses').doc(cleanKey);

  return await db.runTransaction(async (transaction: any) => {
    const [userDoc, _licenseDoc] = await Promise.all([
      transaction.get(userRef),
      transaction.get(licenseRef),
    ]);

    if (!userDoc.exists) {
      throw new AppSumoTransactionConflictError(`User ${userId} does not exist in Firestore.`);
    }

    const uData = userDoc.data();
    const currentWallet = Number(uData.credits || 0);
    const currentCreditsUsed = Number(uData.credits_used || 0);
    const appsumoData = uData.marketplaces?.appsumo || {};
    const creditsUsedAtLink = Number(appsumoData.creditsUsedAtLink || 0);
    const lifetimeEntitlement = Number(appsumoData.creditsGranted || 5000);

    const inputs: AccountingInputs = {
      currentWallet,
      lifetimeEntitlement,
      currentCreditsUsed,
      creditsUsedAtLink,
      externalProtectedFloor,
    };

    const result = calculateRefundAdjustment(inputs);
    const ts = serverTimestampOrIso();

    transaction.set(
      licenseRef,
      {
        status: 'refunded',
        refundedAt: ts,
        updatedAt: ts,
      },
      { merge: true }
    );

    transaction.set(
      userRef,
      {
        credits: result.newWalletBalance,
        appsumoTier: 'None',
        marketplaces: {
          appsumo: {
            active: false,
            status: 'refunded',
            refundedAt: ts,
          },
        },
        updatedAt: ts,
      },
      { merge: true }
    );

    return {
      success: true,
      revokedAmount: result.revocationAmount,
      newBalance: result.newWalletBalance,
      protectedFloor: result.protectedFloorPreserved,
    };
  });
}

/**
 * Legacy atomic tier change helper preserved for compatibility tests using `appsumoLicenses`.
 */
export async function executeTierChangeAtomically(
  dbInput: any,
  userId: string,
  oldLicenseKey: string,
  newLicenseKey: string,
  newTier: number,
  newTierAllowance: number,
  newPlanName: string,
  externalProtectedFloor?: number
): Promise<{ success: boolean; netWalletDelta: number; newBalance: number }> {
  const db = assertFirestoreAvailable(dbInput);
  const cleanOld = oldLicenseKey.trim().toLowerCase();
  const cleanNew = newLicenseKey.trim().toLowerCase();
  const userRef = db.collection('users').doc(userId);
  const oldLicRef = db.collection('appsumoLicenses').doc(cleanOld);
  const newLicRef = db.collection('appsumoLicenses').doc(cleanNew);

  return await db.runTransaction(async (transaction: any) => {
    const [userDoc, oldLicDoc] = await Promise.all([
      transaction.get(userRef),
      transaction.get(oldLicRef),
      transaction.get(newLicRef),
    ]);

    if (!userDoc.exists) {
      throw new AppSumoTransactionConflictError(`User ${userId} does not exist in Firestore.`);
    }

    const uData = userDoc.data();
    const currentWallet = Number(uData.credits || 0);
    const currentCreditsUsed = Number(uData.credits_used || 0);
    const appsumoData = uData.marketplaces?.appsumo || {};
    const creditsUsedAtLink = Number(appsumoData.creditsUsedAtLink || 0);
    const oldTierAllowance = Number(
      appsumoData.creditsGranted || oldLicDoc.data()?.creditsGranted || 5000
    );

    const result = calculateTierChangeAdjustment(
      {
        currentWallet,
        currentCreditsUsed,
        creditsUsedAtLink,
        externalProtectedFloor,
      },
      oldTierAllowance,
      newTierAllowance
    );

    const ts = serverTimestampOrIso();

    transaction.set(
      oldLicRef,
      {
        status: 'migrated',
        replacedBy: cleanNew,
        updatedAt: ts,
      },
      { merge: true }
    );

    transaction.set(
      newLicRef,
      {
        licenseKey: cleanNew,
        userId,
        tier: newTier,
        planName: newPlanName,
        status: 'active',
        previousLicenseKey: cleanOld,
        creditsGranted: newTierAllowance,
        activatedAt: ts,
        updatedAt: ts,
      },
      { merge: true }
    );

    transaction.set(
      userRef,
      {
        credits: result.newWalletBalance,
        plan: newPlanName,
        appsumoTier: `Tier ${newTier}`,
        marketplaces: {
          appsumo: {
            active: true,
            licenseKey: cleanNew,
            previousLicenseKey: cleanOld,
            tier: newTier,
            plan: newPlanName,
            creditsGranted: newTierAllowance,
            updatedAt: ts,
          },
        },
        updatedAt: ts,
      },
      { merge: true }
    );

    return {
      success: true,
      netWalletDelta: result.netWalletDelta,
      newBalance: result.newWalletBalance,
    };
  });
}
