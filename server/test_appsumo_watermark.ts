/**
 * NovaContentAI — AppSumo Accounting Engine & Watermark Unit Tests
 * 
 * Verifies all 10 edge cases and invariants required by Stage 1:
 * 1. Tier 1, Tier 2, Tier 3 entitlement calculations
 * 2. Spending below allowance (S < A)
 * 3. Spending equal to allowance (S = A)
 * 4. Spending above allowance (S > A)
 * 5. Additional DealMirror / subscription grants received after linking
 * 6. Refund calculations (preserving protected floor)
 * 7. Upgrade calculations (Case A & Case B)
 * 8. Downgrade calculations (clamping against protected floor)
 * 9. Zero, negative, and NaN invalid input sanitization
 * 10. Firestore-unavailable fail-safe assertion
 */

import {
  APPSUMO_TIER_ALLOWANCES,
  sanitizeNonNegative,
  calculateSpendingSinceLink,
  calculateRemainingAppSumo,
  calculateProtectedFloor,
  evaluateWatermarkState,
  calculateRefundAdjustment,
  calculateTierChangeAdjustment,
  AccountingInputs
} from './appsumoWatermarkService';

import {
  assertFirestoreAvailable,
  AppSumoFirestoreUnavailableError
} from './appsumoFirestoreService';

let passed = 0;
let failed = 0;

function assert(condition: boolean, testName: string, details?: any) {
  if (condition) {
    console.log(`[PASS] ${testName}`);
    passed++;
  } else {
    console.error(`[FAIL] ${testName}`, details || '');
    failed++;
  }
}

console.log('================================================================');
console.log('NovaContentAI — AppSumo Stage 1 Accounting Engine Test Suite');
console.log('================================================================\n');

// -----------------------------------------------------------------------------
// Test 1: Tier 1, Tier 2, Tier 3 Entitlement Calculations
// -----------------------------------------------------------------------------
console.log('--- Test 1: Tier Allowances ---');
assert(APPSUMO_TIER_ALLOWANCES[1] === 5000, 'Tier 1 entitlement is exactly 5,000 credits');
assert(APPSUMO_TIER_ALLOWANCES[2] === 15000, 'Tier 2 entitlement is exactly 15,000 credits');
assert(APPSUMO_TIER_ALLOWANCES[3] === 35000, 'Tier 3 entitlement is exactly 35,000 credits');

// -----------------------------------------------------------------------------
// Test 2: Spending Below Allowance (S < A)
// Scenario: Customer has 10,000 DealMirror credits, adds Tier 3 (35,000). Total W = 45,000.
// C0 = 2,000. Current C = 12,000. S = 10,000.
// Expected: S = 10,000, R = 25,000, P = 20,000 (Protected DealMirror 10k + unspent DealMirror).
// If W was 35,000 (after spending 10k): R = 25,000, P = max(0, 35000 - 25000) = 10,000.
// -----------------------------------------------------------------------------
console.log('\n--- Test 2: Spending Below Allowance (S < A) ---');
{
  const inputs: AccountingInputs = {
    currentWallet: 35000, // 45,000 initial - 10,000 spent
    lifetimeEntitlement: 35000,
    currentCreditsUsed: 12000,
    creditsUsedAtLink: 2000,
    externalProtectedFloor: 10000
  };
  const state = evaluateWatermarkState(inputs);
  assert(state.spendingSinceLink === 10000, 'Test 2: Spending S = 10,000', state);
  assert(state.remainingAppSumo === 25000, 'Test 2: Remaining AppSumo R = 25,000', state);
  assert(state.protectedFloor === 10000, 'Test 2: Protected floor P = 10,000', state);
}

// -----------------------------------------------------------------------------
// Test 3: Spending Equal to Allowance (S = A)
// Scenario: AppSumo Tier 1 (5,000). Initial DealMirror 1,000. W_init = 6,000.
// C0 = 0, C = 5,000 -> S = 5,000. W = 1,000.
// Expected: S = 5,000, R = 0, P = 1,000.
// -----------------------------------------------------------------------------
console.log('\n--- Test 3: Spending Equal to Allowance (S = A) ---');
{
  const inputs: AccountingInputs = {
    currentWallet: 1000,
    lifetimeEntitlement: 5000,
    currentCreditsUsed: 5000,
    creditsUsedAtLink: 0,
    externalProtectedFloor: 1000
  };
  const state = evaluateWatermarkState(inputs);
  assert(state.spendingSinceLink === 5000, 'Test 3: Spending S = 5,000', state);
  assert(state.remainingAppSumo === 0, 'Test 3: Remaining AppSumo R = 0', state);
  assert(state.protectedFloor === 1000, 'Test 3: Protected floor P = 1,000', state);
}

// -----------------------------------------------------------------------------
// Test 4: Spending Above Allowance (S > A)
// Scenario: Customer has 10,000 DealMirror credits, links AppSumo Tier 3 (35,000). W_init = 45,000.
// Customer spends 40,000 credits. Remaining wallet W = 5,000.
// C0 = 0, C = 40,000 -> S = 40,000.
// Expected: S = 40,000, R = 0 (clamped, not negative), P = 5,000.
// -----------------------------------------------------------------------------
console.log('\n--- Test 4: Spending Above Allowance (S > A) ---');
{
  const inputs: AccountingInputs = {
    currentWallet: 5000,
    lifetimeEntitlement: 35000,
    currentCreditsUsed: 40000,
    creditsUsedAtLink: 0
  };
  const state = evaluateWatermarkState(inputs);
  assert(state.spendingSinceLink === 40000, 'Test 4: Spending S = 40,000', state);
  assert(state.remainingAppSumo === 0, 'Test 4: Remaining AppSumo R clamped to 0', state);
  assert(state.protectedFloor === 5000, 'Test 4: Protected floor P = 5,000', state);
}

// -----------------------------------------------------------------------------
// Test 5: Additional DealMirror / Subscription Grants Received After Linking
// Scenario: Customer had 5,000 wallet (after spending 40k above).
// Customer subsequently redeems another 5,000 DealMirror credits.
// New wallet W = 10,000.
// External lifetime DealMirror grants = 15,000.
// C0 = 0, C = 40,000 -> S = 40,000. R = 0.
// Expected: Protected floor P = max(0, 10,000 - 0) = 10,000.
// -----------------------------------------------------------------------------
console.log('\n--- Test 5: Additional Grants Received After Linking ---');
{
  const inputs: AccountingInputs = {
    currentWallet: 10000,
    lifetimeEntitlement: 35000,
    currentCreditsUsed: 40000,
    creditsUsedAtLink: 0,
    externalProtectedFloor: 15000 // Discovered from DealMirror redemptionHistory
  };
  const state = evaluateWatermarkState(inputs);
  assert(state.remainingAppSumo === 0, 'Test 5: AppSumo remaining R = 0', state);
  assert(state.protectedFloor === 10000, 'Test 5: Full current wallet 10,000 protected from AppSumo clawback', state);
}

// -----------------------------------------------------------------------------
// Test 6: Refund Calculations (Protected Floor Invariant)
// Scenario A: Customer has DealMirror 10k + AppSumo 35k (W = 45k). Spends 10k (W = 35k).
// S = 10k, R = 25k, P = 10k.
// On refund: Revocation = min(25k, max(0, 35k - 10k)) = 25k. New wallet = 35k - 25k = 10,000 (Exactly P).
// Scenario B: Customer spent 40k. W = 5,000. R = 0, P = 5,000.
// On refund: Revocation = min(0, max(0, 5k - 5k)) = 0. New wallet = 5,000. Protected credits NEVER clawed back!
// -----------------------------------------------------------------------------
console.log('\n--- Test 6: Refund Calculations ---');
{
  // Scenario A
  const refundA = calculateRefundAdjustment({
    currentWallet: 35000,
    lifetimeEntitlement: 35000,
    currentCreditsUsed: 10000,
    creditsUsedAtLink: 0,
    externalProtectedFloor: 10000
  });
  assert(refundA.revocationAmount === 25000, 'Test 6A: Revocation = 25,000 unspent AppSumo credits', refundA);
  assert(refundA.newWalletBalance === 10000, 'Test 6A: New wallet = 10,000 (protected DealMirror floor preserved)', refundA);

  // Scenario B: Exhausted AppSumo allowance
  const refundB = calculateRefundAdjustment({
    currentWallet: 5000,
    lifetimeEntitlement: 35000,
    currentCreditsUsed: 40000,
    creditsUsedAtLink: 0,
    externalProtectedFloor: 5000
  });
  assert(refundB.revocationAmount === 0, 'Test 6B: Revocation = 0 when AppSumo entitlement already spent', refundB);
  assert(refundB.newWalletBalance === 5000, 'Test 6B: New wallet balance remains 5,000 (no negative clawback)', refundB);
}

// -----------------------------------------------------------------------------
// Test 7: Upgrade Calculations (Case A & Case B)
// Case A: Customer on Tier 1 (5,000). Has spent 2,000 credits. W = 3,000 + 1,000 DM = 4,000.
// S = 2,000. R_old = 3,000. Upgrades to Tier 2 (15,000).
// R_new = 15,000 - 2,000 = 13,000.
// Net delta = +10,000. New wallet = 4,000 + 10,000 = 14,000.
//
// Case B: Customer on Tier 1 (5,000). Has spent 7,000 credits (exhausted AppSumo + 2k DM). W = 8,000 DM remaining.
// S = 7,000. R_old = max(0, 5,000 - 7,000) = 0. Upgrades to Tier 2 (15,000).
// R_new = max(0, 15,000 - 7,000) = 8,000.
// Net delta = 8,000 - 0 = +8,000. New wallet = 8,000 + 8,000 = 16,000.
// Customer receives exactly remaining allowance on Tier 2 taking into account cumulative spending S = 7,000.
// -----------------------------------------------------------------------------
console.log('\n--- Test 7: Upgrade Calculations (Case A & Case B) ---');
{
  // Case A: S < A_old
  const upgradeA = calculateTierChangeAdjustment(
    {
      currentWallet: 4000,
      currentCreditsUsed: 2000,
      creditsUsedAtLink: 0,
      externalProtectedFloor: 1000
    },
    APPSUMO_TIER_ALLOWANCES[1], // 5,000
    APPSUMO_TIER_ALLOWANCES[2]  // 15,000
  );
  assert(upgradeA.spendingSinceLink === 2000, 'Test 7A: S = 2,000', upgradeA);
  assert(upgradeA.oldRemainingAppSumo === 3000, 'Test 7A: R_old = 3,000', upgradeA);
  assert(upgradeA.newRemainingAppSumo === 13000, 'Test 7A: R_new = 13,000', upgradeA);
  assert(upgradeA.netWalletDelta === 10000, 'Test 7A: Net delta = +10,000', upgradeA);
  assert(upgradeA.newWalletBalance === 14000, 'Test 7A: New wallet = 14,000', upgradeA);

  // Case B: S >= A_old
  const upgradeB = calculateTierChangeAdjustment(
    {
      currentWallet: 8000,
      currentCreditsUsed: 7000,
      creditsUsedAtLink: 0,
      externalProtectedFloor: 8000
    },
    APPSUMO_TIER_ALLOWANCES[1], // 5,000
    APPSUMO_TIER_ALLOWANCES[2]  // 15,000
  );
  assert(upgradeB.spendingSinceLink === 7000, 'Test 7B: S = 7,000', upgradeB);
  assert(upgradeB.oldRemainingAppSumo === 0, 'Test 7B: R_old = 0', upgradeB);
  assert(upgradeB.newRemainingAppSumo === 8000, 'Test 7B: R_new = 8,000', upgradeB);
  assert(upgradeB.netWalletDelta === 8000, 'Test 7B: Net delta = +8,000', upgradeB);
  assert(upgradeB.newWalletBalance === 16000, 'Test 7B: New wallet = 16,000 (8k protected + 8k remaining Tier 2)', upgradeB);
}

// -----------------------------------------------------------------------------
// Test 8: Downgrade Calculations (Clamping Against Protected Floor)
// Scenario: Customer on Tier 3 (35,000). Has spent 20,000 credits.
// DealMirror protected credits = 10,000. Total wallet W = 25,000 (10k DM + 15k AppSumo).
// S = 20,000. R_old = 35,000 - 20,000 = 15,000.
// Downgrades to Tier 2 (15,000).
// S (20,000) > A_new (15,000) -> R_new = 0.
// Net delta = 0 - 15,000 = -15,000.
// Raw target wallet = 25,000 - 15,000 = 10,000.
// Clamped to protected floor P = 10,000.
// Customer wallet does not fall below protected floor 10,000.
// -----------------------------------------------------------------------------
console.log('\n--- Test 8: Downgrade Calculations ---');
{
  const downgrade = calculateTierChangeAdjustment(
    {
      currentWallet: 25000,
      currentCreditsUsed: 20000,
      creditsUsedAtLink: 0,
      externalProtectedFloor: 10000
    },
    APPSUMO_TIER_ALLOWANCES[3], // 35,000
    APPSUMO_TIER_ALLOWANCES[2]  // 15,000
  );
  assert(downgrade.spendingSinceLink === 20000, 'Test 8: Spending S = 20,000', downgrade);
  assert(downgrade.oldRemainingAppSumo === 15000, 'Test 8: R_old = 15,000', downgrade);
  assert(downgrade.newRemainingAppSumo === 0, 'Test 8: R_new clamped to 0 since S > A_new', downgrade);
  assert(downgrade.netWalletDelta === -15000, 'Test 8: Net delta = -15,000', downgrade);
  assert(downgrade.newWalletBalance === 10000, 'Test 8: New wallet clamped exactly to protected floor 10,000', downgrade);
}

// -----------------------------------------------------------------------------
// Test 9: Zero, Negative, and NaN Invalid Input Sanitization
// -----------------------------------------------------------------------------
console.log('\n--- Test 9: Input Sanitization ---');
{
  assert(sanitizeNonNegative(NaN) === 0, 'Test 9: NaN sanitizes to 0');
  assert(sanitizeNonNegative(-500) === 0, 'Test 9: Negative number sanitizes to 0');
  assert(sanitizeNonNegative(null) === 0, 'Test 9: null sanitizes to 0');
  assert(sanitizeNonNegative(undefined) === 0, 'Test 9: undefined sanitizes to 0');
  assert(sanitizeNonNegative(Infinity) === 0, 'Test 9: Infinity sanitizes to 0');
  assert(sanitizeNonNegative('string') === 0, 'Test 9: Non-number string sanitizes to 0');
  assert(sanitizeNonNegative(1234.89) === 1234, 'Test 9: Decimal floors to integer');

  // Verify functions handle corrupted inputs safely
  const corruptSpending = calculateSpendingSinceLink(-100, 500);
  assert(corruptSpending === 0, 'Test 9: Negative credits_used calculates to 0 spending');

  const corruptRemaining = calculateRemainingAppSumo(NaN, -50);
  assert(corruptRemaining === 0, 'Test 9: Corrupt entitlement/spending calculates to 0 remaining');

  const corruptRefund = calculateRefundAdjustment({
    currentWallet: -500,
    lifetimeEntitlement: NaN as any,
    currentCreditsUsed: -100,
    creditsUsedAtLink: undefined as any
  });
  assert(corruptRefund.revocationAmount === 0, 'Test 9: Corrupt inputs produce 0 revocation');
  assert(corruptRefund.newWalletBalance === 0, 'Test 9: Corrupt inputs produce safe 0 wallet');
}

// -----------------------------------------------------------------------------
// Test 10: Firestore-Unavailable Fail-Safe Assertion
// -----------------------------------------------------------------------------
console.log('\n--- Test 10: Firestore-Unavailable Fail-Safe Assertion ---');
{
  let threwExpected = false;
  try {
    assertFirestoreAvailable(null);
  } catch (err) {
    if (err instanceof AppSumoFirestoreUnavailableError) {
      threwExpected = true;
    }
  }
  assert(threwExpected, 'Test 10A: assertFirestoreAvailable throws AppSumoFirestoreUnavailableError on null db');

  threwExpected = false;
  try {
    assertFirestoreAvailable({ collection: () => {} }); // Missing runTransaction
  } catch (err) {
    if (err instanceof AppSumoFirestoreUnavailableError) {
      threwExpected = true;
    }
  }
  assert(threwExpected, 'Test 10B: assertFirestoreAvailable throws AppSumoFirestoreUnavailableError when transaction is missing');
}

console.log('\n================================================================');
console.log(`Test Suite Summary: ${passed} Passed, ${failed} Failed`);
console.log('================================================================');

if (failed > 0) {
  process.exit(1);
} else {
  console.log('\nAll 10 accounting test cases PASSED successfully!');
  process.exit(0);
}
