/**
 * NovaContentAI — AppSumo Watermark & Protected Balance Accounting Engine
 *
 * Implements pure mathematical functions for AppSumo Licensing v2 credit accounting.
 * 
 * Strict Guarantees:
 * 1. Independent and pure: zero mutations of global state.
 * 2. Absolute protection of DealMirror, subscription, and baseline credits.
 * 3. Exact post-hoc watermark derivation anchored by C0 (credits_used at link time).
 * 4. Fails safely on invalid, zero, or negative inputs.
 */

export const APPSUMO_TIER_ALLOWANCES: Record<number, number> = {
  1: 5000,
  2: 15000,
  3: 35000
};

export interface AccountingInputs {
  currentWallet: number;        // W: Current aggregate wallet balance
  lifetimeEntitlement: number;  // A: Total AppSumo lifetime credit entitlement for active tier
  currentCreditsUsed: number;   // C: Lifetime cumulative credits_used from users/{userId}
  creditsUsedAtLink: number;    // C0: credits_used value when AppSumo was linked
  externalProtectedFloor?: number; // Optional baseline floor discovered from read-only audit
}

export interface WatermarkState {
  spendingSinceLink: number;    // S = max(0, C - C0)
  remainingAppSumo: number;     // R = max(0, A - S)
  protectedFloor: number;       // P = max(0, W - R)
}

export interface RefundResult {
  revocationAmount: number;     // min(R, max(0, W - P))
  newWalletBalance: number;     // W - revocationAmount
  protectedFloorPreserved: number;
}

export interface TierChangeResult {
  spendingSinceLink: number;
  oldRemainingAppSumo: number;  // R_old = max(0, A_old - S)
  newRemainingAppSumo: number;  // R_new = max(0, A_new - S)
  netWalletDelta: number;       // R_new - R_old
  newWalletBalance: number;     // W - R_old + R_new (clamped to protected floor on downgrade)
  protectedFloorPreserved: number;
}

/**
 * Sanitizes any numeric input, guarding against NaN, null, undefined, and negatives.
 */
export function sanitizeNonNegative(val: unknown, fallback: number = 0): number {
  if (typeof val !== 'number' || isNaN(val) || !isFinite(val)) {
    return Math.max(0, fallback);
  }
  return Math.max(0, Math.floor(val));
}

/**
 * Computes the spending incurred during the AppSumo tenure.
 * S = max(0, C - C0)
 */
export function calculateSpendingSinceLink(
  currentCreditsUsed: unknown,
  creditsUsedAtLink: unknown
): number {
  const c = sanitizeNonNegative(currentCreditsUsed);
  const c0 = sanitizeNonNegative(creditsUsedAtLink);
  return Math.max(0, c - c0);
}

/**
 * Computes remaining AppSumo entitlement.
 * R = max(0, A - S)
 */
export function calculateRemainingAppSumo(
  lifetimeEntitlement: unknown,
  spendingSinceLink: unknown
): number {
  const a = sanitizeNonNegative(lifetimeEntitlement);
  const s = sanitizeNonNegative(spendingSinceLink);
  return Math.max(0, a - s);
}

/**
 * Computes the protected balance floor.
 * P = max(0, W - R)
 * If an external floor (e.g. sum of DealMirror grants) is supplied, floor is max(P, externalFloor).
 */
export function calculateProtectedFloor(
  currentWallet: unknown,
  remainingAppSumo: unknown,
  externalProtectedFloor?: unknown
): number {
  const w = sanitizeNonNegative(currentWallet);
  const r = sanitizeNonNegative(remainingAppSumo);
  const baseP = Math.max(0, w - r);
  if (externalProtectedFloor !== undefined) {
    const ext = sanitizeNonNegative(externalProtectedFloor);
    // Floor cannot exceed actual current wallet balance
    return Math.min(w, Math.max(baseP, ext));
  }
  return baseP;
}

/**
 * Evaluates current watermark state from inputs.
 */
export function evaluateWatermarkState(inputs: AccountingInputs): WatermarkState {
  const s = calculateSpendingSinceLink(inputs.currentCreditsUsed, inputs.creditsUsedAtLink);
  const r = calculateRemainingAppSumo(inputs.lifetimeEntitlement, s);
  const p = calculateProtectedFloor(inputs.currentWallet, r, inputs.externalProtectedFloor);

  return {
    spendingSinceLink: s,
    remainingAppSumo: r,
    protectedFloor: p
  };
}

/**
 * Evaluates a genuine AppSumo refund.
 * Revocation = min(R, max(0, W - P))
 * New wallet = W - Revocation
 */
export function calculateRefundAdjustment(inputs: AccountingInputs): RefundResult {
  const w = sanitizeNonNegative(inputs.currentWallet);
  const state = evaluateWatermarkState(inputs);

  const availableAboveFloor = Math.max(0, w - state.protectedFloor);
  const revocationAmount = Math.min(state.remainingAppSumo, availableAboveFloor);
  const newWalletBalance = Math.max(state.protectedFloor, w - revocationAmount);

  return {
    revocationAmount,
    newWalletBalance,
    protectedFloorPreserved: state.protectedFloor
  };
}

/**
 * Evaluates a tier upgrade or downgrade using cumulative spending S.
 * R_old = max(0, A_old - S)
 * R_new = max(0, A_new - S)
 * New wallet = W - R_old + R_new
 */
export function calculateTierChangeAdjustment(
  inputs: Omit<AccountingInputs, 'lifetimeEntitlement'>,
  oldTierAllowance: unknown,
  newTierAllowance: unknown
): TierChangeResult {
  const w = sanitizeNonNegative(inputs.currentWallet);
  const aOld = sanitizeNonNegative(oldTierAllowance);
  const aNew = sanitizeNonNegative(newTierAllowance);

  const s = calculateSpendingSinceLink(inputs.currentCreditsUsed, inputs.creditsUsedAtLink);
  const rOld = calculateRemainingAppSumo(aOld, s);
  const rNew = calculateRemainingAppSumo(aNew, s);

  // Compute protected floor prior to tier change
  const p = calculateProtectedFloor(w, rOld, inputs.externalProtectedFloor);

  const netDelta = rNew - rOld;
  const rawTargetWallet = w + netDelta;
  // Floor check: wallet cannot be forced below protected floor
  const newWalletBalance = Math.max(p, rawTargetWallet);

  return {
    spendingSinceLink: s,
    oldRemainingAppSumo: rOld,
    newRemainingAppSumo: rNew,
    netWalletDelta: netDelta,
    newWalletBalance,
    protectedFloorPreserved: p
  };
}

/**
 * Read-only discovery helper that calculates the total non-AppSumo lifetime grants
 * by reading the existing DealMirror and subscription collections.
 * 
 * STRICT RULE: Read-only access. Zero writes, zero mutations.
 */
export async function discoverLifetimeProtectedCredits(
  firestoreDb: any,
  userId: string
): Promise<{ totalProtectedGrants: number; dealMirrorSum: number; subscriptionSum: number }> {
  if (!firestoreDb || !userId) {
    return { totalProtectedGrants: 300, dealMirrorSum: 0, subscriptionSum: 0 };
  }

  let dealMirrorSum = 0;
  let subscriptionSum = 0;

  try {
    // 1. Read DealMirror redemptionHistory (read-only query)
    const dmSnapshot = await firestoreDb
      .collection('redemptionHistory')
      .where('userId', '==', userId)
      .get();

    if (!dmSnapshot.empty) {
      dmSnapshot.forEach((doc: any) => {
        const data = doc.data();
        const credits = Number(data.creditsAdded || data.credits || 0);
        if (credits > 0) {
          dealMirrorSum += credits;
        }
      });
    }

    // 2. Read user subscription_history (read-only query)
    const subSnapshot = await firestoreDb
      .collection('users')
      .doc(userId)
      .collection('subscription_history')
      .get();

    if (!subSnapshot.empty) {
      subSnapshot.forEach((doc: any) => {
        const data = doc.data();
        const credits = Number(data.creditsGranted || data.credits || 0);
        if (credits > 0) {
          subscriptionSum += credits;
        }
      });
    }
  } catch (err) {
    console.warn('[APPSUMO WATERMARK] Read-only discovery note (fallback to base):', err);
  }

  const baseStarter = 300;
  const totalProtectedGrants = dealMirrorSum + subscriptionSum + baseStarter;

  return {
    totalProtectedGrants,
    dealMirrorSum,
    subscriptionSum
  };
}
