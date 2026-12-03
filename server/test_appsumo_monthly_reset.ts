import {
  APPSUMO_MONTHLY_ALLOWANCES,
  applyAppSumoGrant,
  applyAppSumoRefund,
  applyAppSumoUpgrade,
  computeCalendarMonthlyCycle,
  deductFromLedger,
  ensureUserLedger,
  getUserLedgerSummary,
  reconcileAppSumoMonthlyReset
} from './appsumoLedgerService';

function assert(cond: boolean, message: string, context?: unknown) {
  if (!cond) {
    console.error('❌ ASSERTION FAILED:', message, context ?? '');
    process.exit(1);
  }
}

async function runMonthlyResetTests() {
  console.log('========================================================');
  console.log('🧪 RUNNING APPSUMO MONTHLY RECURRING CREDIT RESET TESTS');
  console.log('========================================================\n');

  // 1. Month-end clamping (Jan 31 -> Feb 28 -> Mar 31)
  const jan31Anchor = '2026-01-31T10:00:00.000Z';
  const onJan31 = computeCalendarMonthlyCycle(jan31Anchor, new Date('2026-01-31T12:00:00.000Z'));
  assert(onJan31.cyclesElapsed === 0, 'Jan 31 should have 0 elapsed cycles', onJan31);
  assert(onJan31.nextResetAt === '2026-02-28T10:00:00.000Z', 'Jan 31 + 1 month clamps to Feb 28 (non-leap year)', onJan31);

  const onFeb28 = computeCalendarMonthlyCycle(jan31Anchor, new Date('2026-02-28T10:00:00.000Z'));
  assert(onFeb28.cyclesElapsed === 1, 'Feb 28 triggers cycle 1 reset', onFeb28);
  assert(onFeb28.nextResetAt === '2026-03-31T10:00:00.000Z', 'After Feb 28, anchor restores to Mar 31', onFeb28);

  const missedThreeMonths = computeCalendarMonthlyCycle(jan31Anchor, new Date('2026-05-05T10:00:00.000Z'));
  assert(missedThreeMonths.cyclesElapsed === 3, 'May 5 should fast-forward to 3 elapsed cycles', missedThreeMonths);
  assert(missedThreeMonths.cycleStartAt === '2026-04-30T10:00:00.000Z', 'Cycle start clamped to Apr 30', missedThreeMonths);
  assert(missedThreeMonths.nextResetAt === '2026-05-31T10:00:00.000Z', 'Next reset returns to May 31', missedThreeMonths);
  console.log('✅ Calendar month-end clamping & fast-forward passed.');

  // 2. Monthly reset with no rollover + DealMirror preservation
  const userId = `monthly_reset_test_${Date.now()}`;
  const licKey = `as-monthly-${Date.now()}`;
  const anchor = new Date('2026-06-15T08:00:00.000Z');

  // Pre-existing 10,000 DealMirror balance
  ensureUserLedger(userId, 10000);
  // Activate Tier 2 (15,000 / mo)
  const grantRes = applyAppSumoGrant(userId, licKey, 2, APPSUMO_MONTHLY_ALLOWANCES[2], 10000);
  assert(grantRes.newBalance === 25000, 'Tier 2 activation: 10,000 DM + 15,000 AS = 25,000', grantRes);

  const initCycle = reconcileAppSumoMonthlyReset({
    userId,
    tier: 2,
    licenseKey: licKey,
    anchorIso: anchor.toISOString(),
    currentWalletCredits: 25000,
    now: anchor
  });
  assert(initCycle.resetPerformed === false, 'Initial cycle bind should not trigger reset', initCycle);
  assert(initCycle.monthlyAllowance === 15000, 'Tier 2 monthly allowance must be 15,000', initCycle);
  assert(initCycle.nextResetAt === '2026-07-15T08:00:00.000Z', 'Next reset must be Jul 15', initCycle);

  // Spend 4,000 credits in month 1 (deducts from AppSumo first: 11,000 AS + 10,000 DM = 21,000)
  const spent = deductFromLedger(userId, 4000, 25000);
  assert(spent.success && spent.remaining === 21000, 'Spending 4,000 leaves 21,000', spent);

  // Advance to Month 2 (Jul 16) -> AppSumo unused 11,000 does NOT roll over; resets cleanly to 15,000 + 10,000 DM = 25,000
  const month2 = reconcileAppSumoMonthlyReset({
    userId,
    tier: 2,
    licenseKey: licKey,
    anchorIso: anchor.toISOString(),
    currentWalletCredits: 21000,
    now: new Date('2026-07-16T08:00:00.000Z')
  });
  assert(month2.resetPerformed === true, 'Jul 16 triggers monthly reset', month2);
  assert(month2.newBalance === 25000, 'Unused monthly AS credits expire (no rollover) while DM 10k stays untouched', month2);
  assert(month2.nextResetAt === '2026-08-15T08:00:00.000Z', 'Month 2 nextResetAt advances to Aug 15', month2);

  // Skip 3 inactive months (advance to Nov 20) -> fast-forwards without stacking unused credits (still 15,000 AS + 10,000 DM = 25,000)
  const afterGap = reconcileAppSumoMonthlyReset({
    userId,
    tier: 2,
    licenseKey: licKey,
    anchorIso: anchor.toISOString(),
    currentWalletCredits: 25000,
    now: new Date('2026-11-20T08:00:00.000Z')
  });
  assert(afterGap.resetPerformed === true, 'Nov 20 triggers single catch-up cycle reset', afterGap);
  assert(afterGap.newBalance === 25000, 'Missed months must NOT stack credits (remains 15k AS + 10k DM)', afterGap);
  assert(afterGap.nextResetAt === '2026-12-15T08:00:00.000Z', 'Next reset advances to Dec 15', afterGap);
  console.log('✅ Non-rollover monthly reset, non-stacking gap catch-up & DealMirror preservation passed.');

  // 3. Upgrade updates monthly allowance to Tier 3 (35,000 / mo)
  const licKeyUpgraded = `as-monthly-t3-${Date.now()}`;
  const upg = applyAppSumoUpgrade(userId, licKey, licKeyUpgraded, 3, 20000, 25000);
  assert(upg.newBalance === 45000, 'Tier 2 -> Tier 3 adds +20,000 immediate differential (35k AS + 10k DM)', upg);
  const summaryUpgraded = getUserLedgerSummary(userId, 45000);
  assert(summaryUpgraded.monthlyAllowance === 35000, 'Ledger summary updates monthlyAllowance to 35,000 on upgrade', summaryUpgraded);
  assert(summaryUpgraded.creditResetType === 'monthly_recurring', 'Ledger summary creditResetType stays monthly_recurring', summaryUpgraded);

  // 4. Refund clears monthly billingCycle and preserves DealMirror 10k
  const refRes = applyAppSumoRefund(userId, licKeyUpgraded, 45000);
  assert(refRes.newBalance === 10000, 'Refund revokes unspent AppSumo 35k and preserves DealMirror 10k', refRes);
  const summaryRefunded = getUserLedgerSummary(userId, 10000);
  assert(summaryRefunded.monthlyAllowance === null, 'Refund clears monthlyAllowance', summaryRefunded);
  assert(summaryRefunded.creditResetType === 'one_time', 'Refunded account reverts from monthly_recurring', summaryRefunded);
  console.log('✅ Tier upgrade allowance tracking & post-refund cycle cleanup passed.');

  console.log('\n🎉 ALL APPSUMO MONTHLY RECURRING RESET TESTS PASSED!');
}

runMonthlyResetTests();
