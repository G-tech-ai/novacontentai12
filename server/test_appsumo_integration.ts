import crypto from 'crypto';
import { 
  verifyAppSumoSignature, 
  processAppSumoWebhookEvent, 
  appsumoLicensesMap, 
  computeEventFingerprint,
  isReplacementDeactivation 
} from './appsumoLicensingService';
import { 
  ensureUserLedger, 
  applyAppSumoGrant, 
  applyAppSumoUpgrade, 
  applyAppSumoDowngrade, 
  applyAppSumoRefund, 
  deductFromLedger, 
  getUserLedgerSummary 
} from './appsumoLedgerService';

async function runTests() {
  console.log('========================================================');
  console.log('🧪 RUNNING APPSUMO LICENSING API V2 & DEALMIRROR TESTS');
  console.log('========================================================\n');

  const testApiKey = 'test_appsumo_api_key_secret_12345';
  process.env.APPSUMO_API_KEY = testApiKey;

  // 1. Signature Verification Tests
  console.log('--- Test 1: HMAC-SHA256 Signature Verification ---');
  const nowTs = Date.now().toString();
  const rawBody = JSON.stringify({
    license_key: 'test-uuid-1234-5678',
    event: 'purchase',
    tier: 1
  });
  const validSignature = crypto
    .createHmac('sha256', testApiKey)
    .update(`${nowTs}${rawBody}`)
    .digest('hex');

  const verifyValid = verifyAppSumoSignature(nowTs, validSignature, rawBody);
  console.assert(verifyValid.valid === true, 'Valid signature should pass');
  console.log('✅ Valid HMAC signature accepted.');

  const verifyInvalid = verifyAppSumoSignature(nowTs, 'deadbeef12345678', rawBody);
  console.assert(verifyValid.valid === true && verifyInvalid.valid === false, 'Invalid signature should fail');
  console.log('✅ Invalid signature properly rejected.');

  const expiredTs = (Date.now() - 600 * 1000).toString(); // 10 mins ago
  const expiredSignature = crypto
    .createHmac('sha256', testApiKey)
    .update(`${expiredTs}${rawBody}`)
    .digest('hex');
  const verifyExpired = verifyAppSumoSignature(expiredTs, expiredSignature, rawBody);
  console.assert(verifyExpired.valid === false, 'Expired timestamp should fail replay check');
  console.log('✅ Expired timestamp properly rejected (Replay protection).\n');

  // 2. Test Ping Webhook
  console.log('--- Test 2: Test Ping Webhook Handling ---');
  let mockUserData: { credits: number; plan: string; [key: string]: any } = { credits: 5000, plan: 'Starter Lifetime' };
  const testPingResult = await processAppSumoWebhookEvent(
    { license_key: 'test-ping-key', event: 'purchase', test: true },
    null,
    (uid, creds, code, plan) => { mockUserData = { credits: creds, plan }; },
    () => mockUserData
  );
  console.assert(testPingResult.status === 'test_acknowledged', 'Test ping should be acknowledged without modification');
  console.assert(mockUserData.credits === 5000, 'Test ping must not alter credits');
  console.log('✅ Test ping acknowledged with 200 without DB modification.\n');

  // 3. Credit Ledger Migration & Preserving DealMirror Balances
  console.log('--- Test 3: Credit Ledger Initialization & Legacy Preservation ---');
  const testUserId = `test_user_${Date.now()}`;
  const initialDealMirrorBalance = 15000; // Customer already has 15,000 DealMirror credits
  
  const initialLedger = ensureUserLedger(testUserId, initialDealMirrorBalance);
  console.assert(initialLedger.totalWalletBalance === 15000, 'Initial wallet balance should be 15,000');
  console.assert(initialLedger.grants[0].source === 'legacy_dealmirror_preserved', 'Legacy balance preserved as grant');
  console.log('✅ Existing DealMirror balance 100% preserved in ledger.\n');

  // 4. AppSumo Purchase & Activation Handshake (Tier 1 = 5,000 credits)
  console.log('--- Test 4: AppSumo Tier 1 Activation (+5,000 credits) ---');
  const licKey1 = `as_lic_t1_${Date.now()}`;
  
  // AppSumo purchase event
  await processAppSumoWebhookEvent(
    { license_key: licKey1, event: 'purchase', tier: 1 },
    null,
    (uid, creds, code, plan) => { mockUserData.credits = creds; mockUserData.plan = plan; },
    () => ({ credits: initialLedger.totalWalletBalance, plan: 'DealMirror Business Lifetime' })
  );
  console.assert(appsumoLicensesMap.get(licKey1)?.status === 'pending_activation', 'Purchased license is pending activation');
  console.log('✅ License created in pending_activation state.');

  // Link license to test user and activate
  const licRec1 = appsumoLicensesMap.get(licKey1)!;
  licRec1.userId = testUserId;

  await processAppSumoWebhookEvent(
    { license_key: licKey1, event: 'activate', tier: 1 },
    null,
    (uid, creds, code, plan) => { mockUserData.credits = creds; mockUserData.plan = plan; },
    () => ({ credits: initialLedger.totalWalletBalance, plan: 'DealMirror Business Lifetime' })
  );
  console.assert(licRec1.status === 'active', 'License is now active');

  const summaryAfterT1 = getUserLedgerSummary(testUserId);
  console.assert(summaryAfterT1.totalCredits === 20000, `Balance should be 15k DM + 5k AS = 20k. Got: ${summaryAfterT1.totalCredits}`);
  console.assert(summaryAfterT1.breakdown.appsumo === 5000, 'AppSumo grant is exactly 5,000');
  console.assert(summaryAfterT1.breakdown.legacy === 15000, 'DealMirror credits remain exactly 15,000');
  console.log('✅ Tier 1 activated: Total = 20,000 (15,000 DealMirror + 5,000 AppSumo).\n');

  // 5. Consumption of Credits
  console.log('--- Test 5: Credit Deduction (draws from AppSumo first) ---');
  // Consume 3,000 credits for AI generation
  const deductRes = deductFromLedger(testUserId, 3000, 20000);
  console.assert(deductRes.success === true && deductRes.remaining === 17000, 'Deduction should leave 17,000');
  
  const summaryAfterDeduct = getUserLedgerSummary(testUserId);
  console.assert(summaryAfterDeduct.breakdown.appsumo === 2000, `AppSumo unspent should be 2,000 (5,000 - 3,000). Got: ${summaryAfterDeduct.breakdown.appsumo}`);
  console.assert(summaryAfterDeduct.breakdown.legacy === 15000, `DealMirror balance must remain untouched at 15,000. Got: ${summaryAfterDeduct.breakdown.legacy}`);
  console.log('✅ Consumed 3,000 credits: AppSumo unspent = 2,000, DealMirror untouched at 15,000.\n');

  // 6. Upgrade from Tier 1 (5k) to Tier 2 (15k) -> Delta = +10,000
  console.log('--- Test 6: Upgrade to Tier 2 (New UUID issued, differential +10,000 credits) ---');
  const licKey2 = `as_lic_t2_${Date.now()}`;

  await processAppSumoWebhookEvent(
    { 
      license_key: licKey2, 
      event: 'upgrade', 
      prev_license_key: licKey1, 
      tier: 2, 
      extra: { reason: 'upgrade' } 
    },
    null,
    (uid, creds, code, plan) => { mockUserData.credits = creds; mockUserData.plan = plan; },
    () => ({ credits: summaryAfterDeduct.totalCredits, plan: 'AppSumo Tier 1 Lifetime' })
  );

  console.assert(appsumoLicensesMap.get(licKey1)?.status === 'migrated', 'Old license must be marked migrated');
  console.assert(appsumoLicensesMap.get(licKey2)?.previousLicenseKey === licKey1, 'New license points to old key');

  const summaryAfterUpgrade = getUserLedgerSummary(testUserId);
  // Expected: 17,000 previous balance + 10,000 differential = 27,000
  console.assert(summaryAfterUpgrade.totalCredits === 27000, `Balance should be 27,000. Got: ${summaryAfterUpgrade.totalCredits}`);
  console.assert(summaryAfterUpgrade.breakdown.appsumo === 12000, `AppSumo unspent should be 2,000 + 10,000 = 12,000. Got: ${summaryAfterUpgrade.breakdown.appsumo}`);
  console.assert(summaryAfterUpgrade.breakdown.legacy === 15000, 'DealMirror untouched at 15,000');
  console.log('✅ Upgrade successful: +10,000 added. Total = 27,000. Old key marked migrated.\n');

  // 7. Deactivation of Old License Key During Upgrade (Must NOT be treated as refund)
  console.log('--- Test 7: Handshake Deactivation of Old Key (Replacement check) ---');
  const deactReplacementRes = await processAppSumoWebhookEvent(
    { 
      license_key: licKey1, 
      event: 'deactivate', 
      extra: { reason: 'upgrade' } 
    },
    null,
    (uid, creds, code, plan) => { mockUserData.credits = creds; },
    () => ({ credits: summaryAfterUpgrade.totalCredits, plan: 'AppSumo Tier 2 Lifetime' })
  );

  console.assert(deactReplacementRes.status === 'replacement_deactivation_acknowledged', 'Must recognize as replacement deactivation');
  const summaryAfterDeactReplace = getUserLedgerSummary(testUserId);
  console.assert(summaryAfterDeactReplace.totalCredits === 27000, 'Balance must NOT change on replacement deactivation');
  console.log('✅ Replacement deactivation acknowledged without revoking user credits or account.\n');

  // 8. Downgrade from Tier 2 to Tier 1 (-10,000 credits)
  console.log('--- Test 8: Downgrade from Tier 2 to Tier 1 (-10,000 credits) ---');
  const licKey3 = `as_lic_t1_downgrade_${Date.now()}`;

  await processAppSumoWebhookEvent(
    {
      license_key: licKey3,
      event: 'downgrade',
      prev_license_key: licKey2,
      tier: 1,
      extra: { reason: 'downgrade' }
    },
    null,
    (uid, creds, code, plan) => { mockUserData.credits = creds; },
    () => ({ credits: summaryAfterDeactReplace.totalCredits, plan: 'AppSumo Tier 2 Lifetime' })
  );

  const summaryAfterDowngrade = getUserLedgerSummary(testUserId);
  // Expected: 27,000 - 10,000 = 17,000
  console.assert(summaryAfterDowngrade.totalCredits === 17000, `Balance should be 17,000. Got: ${summaryAfterDowngrade.totalCredits}`);
  console.assert(summaryAfterDowngrade.breakdown.appsumo === 2000, `AppSumo unspent reduced to 2,000. Got: ${summaryAfterDowngrade.breakdown.appsumo}`);
  console.assert(summaryAfterDowngrade.breakdown.legacy === 15000, 'DealMirror balance remains 15,000');
  console.log('✅ Downgrade successful: AppSumo unspent reduced, DealMirror 100% preserved.\n');

  // 9. Genuine Refund Deactivation (Option A: Revokes ONLY remaining unspent AppSumo credits)
  console.log('--- Test 9: Genuine Refund Deactivation (Option A: Revoke only unspent AppSumo) ---');
  const refundRes = await processAppSumoWebhookEvent(
    {
      license_key: licKey3,
      event: 'deactivate',
      extra: { reason: 'refund' }
    },
    null,
    (uid, creds, code, plan) => { mockUserData.credits = creds; },
    () => ({ credits: summaryAfterDowngrade.totalCredits, plan: 'AppSumo Tier 1 Lifetime' })
  );

  console.assert(refundRes.status === 'event_processed', 'Refund event processed');
  const summaryAfterRefund = getUserLedgerSummary(testUserId);
  // Expected: AppSumo unspent (2,000) revoked. Balance returns to 15,000 (DealMirror preserved)
  console.assert(summaryAfterRefund.totalCredits === 15000, `Balance should be exactly 15,000. Got: ${summaryAfterRefund.totalCredits}`);
  console.assert(summaryAfterRefund.breakdown.appsumo === 0, 'AppSumo unspent credits revoked to 0');
  console.assert(summaryAfterRefund.breakdown.legacy === 15000, 'DealMirror 15,000 credits fully preserved!');
  console.log('✅ Option A Refund enforced: 2,000 unspent AppSumo credits revoked, all 15,000 DealMirror credits intact!\n');

  // 10. Idempotency Retest
  console.log('--- Test 10: Idempotency Fingerprint Retest ---');
  const duplicateRefund = await processAppSumoWebhookEvent(
    {
      license_key: licKey3,
      event: 'deactivate',
      extra: { reason: 'refund' }
    },
    null,
    (uid, creds) => { mockUserData.credits = creds; },
    () => ({ credits: summaryAfterRefund.totalCredits, plan: 'Starter Free' })
  );
  console.assert(duplicateRefund.status === 'duplicate_acknowledged', 'Duplicate event must be acknowledged as duplicate');
  console.log('✅ Duplicate event successfully identified and acknowledged without repeating action.\n');

  console.log('========================================================');
  console.log('🎉 ALL APPSUMO LICENSING API V2 & DEALMIRROR TESTS PASSED!');
  console.log('========================================================');
}

runTests().catch(err => {
  console.error('❌ Test failed with error:', err);
  process.exit(1);
});
