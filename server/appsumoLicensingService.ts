import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { 
  applyAppSumoGrant, 
  applyAppSumoUpgrade, 
  applyAppSumoDowngrade, 
  applyAppSumoRefund 
} from './appsumoLedgerService';

export interface AppSumoLicenseRecord {
  licenseKey: string;
  status: 'pending_activation' | 'active' | 'migrated' | 'deactivated_by_migration' | 'refunded';
  tier: number;
  planName: string;
  userId?: string;
  userEmail?: string;
  previousLicenseKey?: string;
  replacedBy?: string;
  createdAt: string;
  activatedAt?: string;
  updatedAt: string;
  lastEvent?: string;
}

export interface AppSumoWebhookPayload {
  license_key: string;
  event: 'purchase' | 'activate' | 'upgrade' | 'downgrade' | 'migrate' | 'deactivate';
  status?: string;
  tier?: number;
  prev_license_key?: string;
  previous_license_key?: string;
  parent_license_key?: string;
  partner_plan_name?: string;
  unit_quantity?: number;
  event_timestamp?: number | string;
  test?: boolean;
  extra?: {
    reason?: string;
    [key: string]: any;
  };
}

// Approved Tier to Credit mappings (Tier 1: 5,000, Tier 2: 15,000, Tier 3: 35,000)
export const APPSUMO_TIER_CONFIG: Record<number, { credits: number; planName: string }> = {
  1: { credits: 5000, planName: 'AppSumo Tier 1 Lifetime' },
  2: { credits: 15000, planName: 'AppSumo Tier 2 Lifetime' },
  3: { credits: 35000, planName: 'AppSumo Tier 3 Lifetime' }
};

const DATA_DIR = path.resolve(process.cwd(), 'data');
const LICENSES_FILE = path.join(DATA_DIR, 'appsumo_licenses.json');
const EVENTS_FILE = path.join(DATA_DIR, 'appsumo_events.json');

// Memory registries
export const appsumoLicensesMap = new Map<string, AppSumoLicenseRecord>();
export const processedEventsMap = new Map<string, { processedAt: string; event: string; status: string }>();

// Load from disk
try {
  if (fs.existsSync(LICENSES_FILE)) {
    const raw = fs.readFileSync(LICENSES_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    Object.entries(parsed).forEach(([k, v]: [string, any]) => {
      appsumoLicensesMap.set(k, v);
    });
    console.log(`[APPSUMO] Loaded ${appsumoLicensesMap.size} AppSumo licenses from disk.`);
  }
} catch (err) {
  console.warn('[APPSUMO] Note loading licenses file:', err);
}

try {
  if (fs.existsSync(EVENTS_FILE)) {
    const raw = fs.readFileSync(EVENTS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    Object.entries(parsed).forEach(([k, v]: [string, any]) => {
      processedEventsMap.set(k, v);
    });
    console.log(`[APPSUMO] Loaded ${processedEventsMap.size} processed AppSumo events from disk.`);
  }
} catch (err) {
  console.warn('[APPSUMO] Note loading events file:', err);
}

export function persistLicensesToDisk() {
  try {
    const obj: Record<string, AppSumoLicenseRecord> = {};
    appsumoLicensesMap.forEach((v, k) => {
      obj[k] = v;
    });
    fs.writeFileSync(LICENSES_FILE, JSON.stringify(obj, null, 2), 'utf-8');
  } catch (err) {
    console.error('[APPSUMO] Error writing licenses to disk:', err);
  }
}

function persistEventsToDisk() {
  try {
    const obj: Record<string, any> = {};
    processedEventsMap.forEach((v, k) => {
      obj[k] = v;
    });
    fs.writeFileSync(EVENTS_FILE, JSON.stringify(obj, null, 2), 'utf-8');
  } catch (err) {
    console.error('[APPSUMO] Error writing events to disk:', err);
  }
}

/**
 * Validates HMAC-SHA256 signature according to the official AppSumo webhook specification.
 * Signature is computed over timestamp concatenated with exact raw request body.
 */
export function verifyAppSumoSignature(
  timestamp: string | undefined,
  headerSignature: string | undefined,
  rawBody: string | Buffer
): { valid: boolean; hmacMatches?: boolean; reason?: string } {
  const candidateKeys = Array.from(
    new Set(
      [
        process.env.APPSUMO_API_KEY,
        process.env.APPSUMO_WEBHOOK_SECRET,
        process.env.APPSUMO_PRIVATE_KEY,
        process.env.private_key
      ]
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .map((v) => v.trim().replace(/^["']|["']$/g, '').trim())
        .filter(Boolean)
    )
  );

  if (candidateKeys.length === 0) {
    console.warn('[APPSUMO SECURITY] APPSUMO_API_KEY is not configured in environment. Rejecting signature verification.');
    return { valid: false, hmacMatches: false, reason: 'APPSUMO_API_KEY_NOT_CONFIGURED' };
  }

  if (!timestamp || !headerSignature) {
    return { valid: false, hmacMatches: false, reason: 'MISSING_SIGNATURE_HEADERS' };
  }

  try {
    const rawString = typeof rawBody === 'string' ? rawBody : rawBody.toString('utf-8');
    const cleanSig = headerSignature.trim().replace(/^sha256=/i, '');
    const sigHexBuf = /^[0-9a-f]+$/i.test(cleanSig) ? Buffer.from(cleanSig.toLowerCase(), 'hex') : null;
    const sigB64Buf = Buffer.from(cleanSig, 'utf-8');

    const messagesToCheck = [`${timestamp}${rawString}`, `${timestamp}.${rawString}`];
    let matches = false;

    for (const apiKey of candidateKeys) {
      for (const msg of messagesToCheck) {
        const computedHex = crypto
          .createHmac('sha256', apiKey)
          .update(Buffer.from(msg, 'utf-8'))
          .digest('hex');

        if (sigHexBuf && sigHexBuf.length === Buffer.byteLength(computedHex, 'hex')) {
          if (crypto.timingSafeEqual(sigHexBuf, Buffer.from(computedHex, 'hex'))) {
            matches = true;
            break;
          }
        }

        const computedB64 = crypto
          .createHmac('sha256', apiKey)
          .update(Buffer.from(msg, 'utf-8'))
          .digest('base64');
        const computedB64Buf = Buffer.from(computedB64, 'utf-8');
        if (sigB64Buf.length === computedB64Buf.length && crypto.timingSafeEqual(sigB64Buf, computedB64Buf)) {
          matches = true;
          break;
        }
      }
      if (matches) break;
    }

    if (!matches) {
      return {
        valid: false,
        hmacMatches: false,
        reason: sigHexBuf ? 'SIGNATURE_MISMATCH' : 'SIGNATURE_LENGTH_MISMATCH'
      };
    }

    // Replay protection check (supports epoch seconds, epoch ms, or ISO string)
    const trimmedTs = String(timestamp).trim();
    const numericTimestamp = Number(trimmedTs);
    const nowMs = Date.now();
    let requestTimeMs = NaN;
    if (trimmedTs !== '' && !isNaN(numericTimestamp)) {
      requestTimeMs = numericTimestamp < 1e11 ? numericTimestamp * 1000 : numericTimestamp;
    } else {
      requestTimeMs = Date.parse(trimmedTs);
    }

    if (isNaN(requestTimeMs) || Math.abs(nowMs - requestTimeMs) > 5 * 60 * 1000) {
      return { valid: false, hmacMatches: true, reason: 'TIMESTAMP_OUT_OF_BOUNDS_OR_REPLAY' };
    }

    return { valid: true, hmacMatches: true };
  } catch (err: any) {
    return { valid: false, hmacMatches: false, reason: err?.message || 'SIGNATURE_COMPUTATION_ERROR' };
  }
}

/**
 * Computes deterministic event fingerprint to guarantee idempotency across retries.
 */
export function computeEventFingerprint(payload: AppSumoWebhookPayload): string {
  const licenseKey = (payload.license_key || '').trim().toLowerCase();
  const event = (payload.event || '').trim().toLowerCase();
  const tier = payload.tier !== undefined ? payload.tier.toString() : '';
  const prevKey = (payload.prev_license_key || payload.previous_license_key || '').trim().toLowerCase();
  
  return crypto
    .createHash('sha256')
    .update(`${licenseKey}_${event}_${tier}_${prevKey}`)
    .digest('hex');
}

/**
 * Checks if a deactivation event represents an upgrade/downgrade replacement or a genuine refund.
 */
export function isReplacementDeactivation(payload: AppSumoWebhookPayload, storedRecord?: AppSumoLicenseRecord): boolean {
  // 1. Check descriptive reason in extra metadata
  const reason = (payload.extra?.reason || '').toLowerCase().trim();
  if (reason.includes('upgrade') || reason.includes('downgrade') || reason.includes('migration') || reason.includes('replacement')) {
    return true;
  }

  // 2. Check if stored record was already marked as migrated
  if (storedRecord && (storedRecord.status === 'migrated' || storedRecord.status === 'deactivated_by_migration' || storedRecord.replacedBy)) {
    return true;
  }

  // 3. Check if any successor license exists in memory referencing this key
  if (payload.license_key) {
    for (const [, lic] of appsumoLicensesMap.entries()) {
      if (lic.previousLicenseKey === payload.license_key) {
        return true;
      }
    }
  }

  return false;
}

export async function getOrLoadAppSumoLicense(
  licenseKey: string,
  dbInstance: any
): Promise<AppSumoLicenseRecord | undefined> {
  const cleanKey = licenseKey.trim().toLowerCase();
  const cached = appsumoLicensesMap.get(cleanKey) || appsumoLicensesMap.get(licenseKey);
  if (cached) return cached;

  if (dbInstance) {
    try {
      const snap = await dbInstance.collection('appsumoLicenses').doc(cleanKey).get();
      if (snap.exists) {
        const rec = snap.data() as AppSumoLicenseRecord;
        appsumoLicensesMap.set(cleanKey, rec);
        return rec;
      }
    } catch (e) {
      console.warn('[APPSUMO] Firestore license lookup notice:', e);
    }
  }
  return undefined;
}

/**
 * Main Webhook Event Processor:
 * Processes purchase, activate, upgrade, downgrade, migrate, deactivate according to official specification.
 * Always returns { event, success } per AppSumo Licensing API v2 webhook requirements.
 */
export async function processAppSumoWebhookEvent(
  payload: AppSumoWebhookPayload,
  dbInstance: any,
  saveUserDataFn: (uid: string, credits: number, code?: string, plan?: string) => void,
  getUserDataFn: (uid: string) => { credits: number; plan: string; [key: string]: any }
): Promise<{ event: string; success: boolean; status: string; message: string; details?: any }> {
  const receivedEvent = String(payload?.event || 'purchase').trim().toLowerCase() || 'purchase';

  // 1. Handle Test Ping (must return 200 with { event, success: true } without mutating real data)
  const testVal = String((payload as any)?.test ?? '').trim().toLowerCase();
  const isTestPing = (payload as any)?.test === true || testVal === 'true' || testVal === '1' || receivedEvent === 'test';
  if (isTestPing) {
    console.log(`[APPSUMO] Acknowledged test webhook ping (${receivedEvent}) successfully.`);
    return {
      event: receivedEvent,
      success: true,
      status: 'test_acknowledged',
      message: 'Test webhook verified and acknowledged.'
    };
  }

  const rawLicenseKey = payload?.license_key;
  const licenseKeyString = typeof rawLicenseKey === 'string'
    ? rawLicenseKey.trim()
    : rawLicenseKey !== undefined && rawLicenseKey !== null
      ? String(rawLicenseKey).trim()
      : '';
  const event = String(payload?.event || '').trim().toLowerCase();
  if (!licenseKeyString || !event) {
    return {
      event: receivedEvent,
      success: false,
      status: 'invalid_payload',
      message: 'Missing license_key or event.'
    };
  }

  const license_key = licenseKeyString.toLowerCase();
  const fingerprint = computeEventFingerprint(payload);

  // 2. Idempotency Check
  if (processedEventsMap.has(fingerprint)) {
    console.log(`[APPSUMO] Idempotent skip for event: ${event} on ${license_key} (already processed)`);
    return {
      event,
      success: true,
      status: 'duplicate_acknowledged',
      message: 'Event already processed.'
    };
  }

  const prevLicenseKey = (payload.prev_license_key || payload.previous_license_key)?.trim().toLowerCase();
  let storedLicense = await getOrLoadAppSumoLicense(license_key, dbInstance);
  const payloadAny = payload as Record<string, any>;
  const rawTierVal =
    payloadAny.tier ??
    payloadAny.new_tier ??
    payloadAny.plan_id ??
    payloadAny.new_plan_id ??
    payloadAny.partner_plan_name ??
    payloadAny.plan ??
    payloadAny.plan_name ??
    payloadAny.extra?.tier ??
    payloadAny.extra?.new_tier ??
    payloadAny.extra?.plan_id ??
    payloadAny.extra?.new_plan_id;
  let parsedTierNum = 0;
  if (typeof rawTierVal === 'number' && APPSUMO_TIER_CONFIG[rawTierVal]) {
    parsedTierNum = rawTierVal;
  } else if (typeof rawTierVal === 'string') {
    const s = rawTierVal.trim().toLowerCase();
    const m = s.match(/(?:tier|plan)[\s_-]*([123])\b|[_\-\s]t?([123])$|^([123])$/i);
    if (m) parsedTierNum = Number(m[1] || m[2] || m[3]);
    else if (s.includes('starter')) parsedTierNum = 1;
    else if (s.includes('growth')) parsedTierNum = 2;
    else if (s.includes('agency')) parsedTierNum = 3;
  }
  const defaultFallbackTier =
    event === 'upgrade'
      ? Math.min(3, (storedLicense?.tier || 1) + 1)
      : event === 'downgrade'
        ? Math.max(1, (storedLicense?.tier || 2) - 1)
        : storedLicense?.tier || 1;
  const tier = APPSUMO_TIER_CONFIG[parsedTierNum] ? parsedTierNum : defaultFallbackTier;
  const tierConfig = APPSUMO_TIER_CONFIG[tier] || APPSUMO_TIER_CONFIG[1];
  const nowIso = new Date().toISOString();

  switch (event) {
    case 'purchase': {
      if (!storedLicense) {
        storedLicense = {
          licenseKey: license_key,
          status: 'pending_activation',
          tier,
          planName: tierConfig.planName,
          createdAt: nowIso,
          updatedAt: nowIso,
          lastEvent: 'purchase'
        };
        appsumoLicensesMap.set(license_key, storedLicense);
        persistLicensesToDisk();

        if (dbInstance) {
          try {
            await dbInstance.collection('appsumoLicenses').doc(license_key).set(storedLicense, { merge: true });
          } catch (e) {
            console.warn('[APPSUMO] Firestore purchase write notice:', e);
          }
        }
      }
      break;
    }

    case 'activate': {
      // If license does not exist in memory yet, create it
      if (!storedLicense) {
        storedLicense = {
          licenseKey: license_key,
          status: 'active',
          tier,
          planName: tierConfig.planName,
          createdAt: nowIso,
          activatedAt: nowIso,
          updatedAt: nowIso,
          lastEvent: 'activate'
        };
      } else {
        storedLicense.status = 'active';
        storedLicense.tier = tier;
        storedLicense.planName = tierConfig.planName;
        storedLicense.activatedAt = storedLicense.activatedAt || nowIso;
        storedLicense.updatedAt = nowIso;
        storedLicense.lastEvent = 'activate';
      }

      appsumoLicensesMap.set(license_key, storedLicense);
      persistLicensesToDisk();

      // If user is already linked, grant credits via ledger
      if (storedLicense.userId) {
        const uData = getUserDataFn(storedLicense.userId);
        const { newBalance } = applyAppSumoGrant(
          storedLicense.userId,
          license_key,
          tier,
          tierConfig.credits,
          uData.credits ?? 300
        );
        saveUserDataFn(storedLicense.userId, newBalance, license_key, tierConfig.planName);

        if (dbInstance) {
          try {
            await dbInstance.collection('users').doc(storedLicense.userId).set({
              credits: newBalance,
              plan: tierConfig.planName,
              isPro: true,
              appsumoTier: `Tier ${tier}`,
              marketplaces: {
                appsumo: {
                  active: true,
                  licenseKey: license_key,
                  tier,
                  plan: tierConfig.planName,
                  creditsGranted: tierConfig.credits,
                  activatedAt: nowIso
                }
              },
              updatedAt: new Date()
            }, { merge: true });
          } catch (e) {
            console.warn('[APPSUMO] Firestore activate user sync notice:', e);
          }
        }
      }

      if (dbInstance) {
        try {
          await dbInstance.collection('appsumoLicenses').doc(license_key).set(storedLicense, { merge: true });
        } catch (e) {
          console.warn('[APPSUMO] Firestore activate write notice:', e);
        }
      }
      break;
    }

    case 'upgrade': {
      // Find previous license record (memory or Firestore) to preserve user linking
      const oldLicense = prevLicenseKey ? await getOrLoadAppSumoLicense(prevLicenseKey, dbInstance) : undefined;
      const targetUserId = oldLicense?.userId || storedLicense?.userId;
      const oldTier = oldLicense?.tier || 1;

      // Mark old license as migrated
      if (oldLicense) {
        oldLicense.status = 'migrated';
        oldLicense.replacedBy = license_key;
        oldLicense.updatedAt = nowIso;
        appsumoLicensesMap.set(prevLicenseKey!, oldLicense);
      }

      // New license is created in transitional/upgrade state
      storedLicense = {
        licenseKey: license_key,
        status: 'pending_activation', // Handshake requirement: becomes active upon activation processing
        tier,
        planName: tierConfig.planName,
        userId: targetUserId,
        previousLicenseKey: prevLicenseKey,
        createdAt: nowIso,
        updatedAt: nowIso,
        lastEvent: 'upgrade'
      };
      appsumoLicensesMap.set(license_key, storedLicense);
      persistLicensesToDisk();

      // If user is known, apply differential ledger upgrade
      if (targetUserId) {
        const uData = getUserDataFn(targetUserId);
        const prevTierCredits = APPSUMO_TIER_CONFIG[oldTier]?.credits || 5000;
        const additionalCredits = Math.max(0, tierConfig.credits - prevTierCredits);

        const { newBalance } = applyAppSumoUpgrade(
          targetUserId,
          prevLicenseKey || 'prev_unknown',
          license_key,
          tier,
          additionalCredits,
          uData.credits ?? 300
        );

        saveUserDataFn(targetUserId, newBalance, license_key, tierConfig.planName);

        if (dbInstance) {
          try {
            await dbInstance.collection('users').doc(targetUserId).set({
              credits: newBalance,
              plan: tierConfig.planName,
              appsumoTier: `Tier ${tier}`,
              marketplaces: {
                appsumo: {
                  active: true,
                  licenseKey: license_key,
                  previousLicenseKey: prevLicenseKey,
                  tier,
                  plan: tierConfig.planName,
                  creditsGranted: tierConfig.credits,
                  upgradedAt: nowIso
                }
              },
              updatedAt: new Date()
            }, { merge: true });
          } catch (e) {
            console.warn('[APPSUMO] Firestore upgrade user sync notice:', e);
          }
        }
      }

      if (dbInstance) {
        try {
          if (oldLicense && prevLicenseKey) {
            await dbInstance.collection('appsumoLicenses').doc(prevLicenseKey).set(oldLicense, { merge: true });
          }
          await dbInstance.collection('appsumoLicenses').doc(license_key).set(storedLicense, { merge: true });
        } catch (e) {
          console.warn('[APPSUMO] Firestore upgrade write notice:', e);
        }
      }
      break;
    }

    case 'downgrade': {
      const oldLicense = prevLicenseKey ? await getOrLoadAppSumoLicense(prevLicenseKey, dbInstance) : undefined;
      const targetUserId = oldLicense?.userId || storedLicense?.userId;
      const oldTier = oldLicense?.tier || 2;

      // Mark old license as migrated
      if (oldLicense) {
        oldLicense.status = 'migrated';
        oldLicense.replacedBy = license_key;
        oldLicense.updatedAt = nowIso;
        appsumoLicensesMap.set(prevLicenseKey!, oldLicense);
      }

      storedLicense = {
        licenseKey: license_key,
        status: 'pending_activation',
        tier,
        planName: tierConfig.planName,
        userId: targetUserId,
        previousLicenseKey: prevLicenseKey,
        createdAt: nowIso,
        updatedAt: nowIso,
        lastEvent: 'downgrade'
      };
      appsumoLicensesMap.set(license_key, storedLicense);
      persistLicensesToDisk();

      if (targetUserId) {
        const uData = getUserDataFn(targetUserId);
        const oldTierCredits = APPSUMO_TIER_CONFIG[oldTier]?.credits || 15000;
        const diffCreditsToReduce = Math.max(0, oldTierCredits - tierConfig.credits);

        const { newBalance } = applyAppSumoDowngrade(
          targetUserId,
          prevLicenseKey || 'prev_unknown',
          license_key,
          tier,
          diffCreditsToReduce,
          uData.credits ?? 300
        );

        saveUserDataFn(targetUserId, newBalance, license_key, tierConfig.planName);

        if (dbInstance) {
          try {
            await dbInstance.collection('users').doc(targetUserId).set({
              credits: newBalance,
              plan: tierConfig.planName,
              appsumoTier: `Tier ${tier}`,
              marketplaces: {
                appsumo: {
                  active: true,
                  licenseKey: license_key,
                  previousLicenseKey: prevLicenseKey,
                  tier,
                  plan: tierConfig.planName,
                  creditsGranted: tierConfig.credits,
                  downgradedAt: nowIso
                }
              },
              updatedAt: new Date()
            }, { merge: true });
          } catch (e) {
            console.warn('[APPSUMO] Firestore downgrade user sync notice:', e);
          }
        }
      }

      if (dbInstance) {
        try {
          if (oldLicense && prevLicenseKey) {
            await dbInstance.collection('appsumoLicenses').doc(prevLicenseKey).set(oldLicense, { merge: true });
          }
          await dbInstance.collection('appsumoLicenses').doc(license_key).set(storedLicense, { merge: true });
        } catch (e) {
          console.warn('[APPSUMO] Firestore downgrade write notice:', e);
        }
      }
      break;
    }

    case 'migrate': {
      // Deal Add-On migration when parent deal upgrades/downgrades
      const newParentKey = payload.parent_license_key?.trim().toLowerCase();
      if (storedLicense) {
        storedLicense.updatedAt = nowIso;
        storedLicense.lastEvent = 'migrate';
        appsumoLicensesMap.set(license_key, storedLicense);
        persistLicensesToDisk();
      }
      if (dbInstance) {
        try {
          await dbInstance.collection('appsumoLicenses').doc(license_key).set({
            licenseKey: license_key,
            parentLicenseKey: newParentKey || null,
            lastEvent: 'migrate',
            updatedAt: nowIso
          }, { merge: true });
        } catch (e) {
          console.warn('[APPSUMO] Firestore migrate write notice:', e);
        }
      }
      break;
    }

    case 'deactivate': {
      const isReplacement = isReplacementDeactivation(payload, storedLicense);

      if (isReplacement) {
        console.log(`[APPSUMO] Deactivation for license ${license_key} recognized as replacement/migration. Preserving customer entitlements.`);
        if (storedLicense) {
          storedLicense.status = 'deactivated_by_migration';
          storedLicense.updatedAt = nowIso;
          appsumoLicensesMap.set(license_key, storedLicense);
          persistLicensesToDisk();
          if (dbInstance) {
            try {
              await dbInstance.collection('appsumoLicenses').doc(license_key).set(storedLicense, { merge: true });
            } catch (_) {}
          }
        }
        return {
          event,
          success: true,
          status: 'replacement_deactivation_acknowledged',
          message: 'Replacement deactivation processed without revoking customer account.'
        };
      }

      // GENUINE REFUND: Revoke ONLY unspent AppSumo credits (Option A policy)
      console.log(`[APPSUMO] Processing genuine refund/deactivation for license ${license_key}`);
      if (storedLicense) {
        storedLicense.status = 'refunded';
        storedLicense.updatedAt = nowIso;
        storedLicense.lastEvent = 'deactivate';
        appsumoLicensesMap.set(license_key, storedLicense);
        persistLicensesToDisk();

        if (storedLicense.userId) {
          const uData = getUserDataFn(storedLicense.userId);
          const { newBalance, revokedAmount } = applyAppSumoRefund(
            storedLicense.userId,
            license_key,
            uData.credits ?? 300
          );

          // Check if user has other marketplace access (e.g. DealMirror)
          const hasDealMirror = Boolean(uData.redeemedCodes && uData.redeemedCodes.length > 0);
          const fallbackPlan = hasDealMirror ? uData.plan : 'Starter Free (300 Credits)';

          saveUserDataFn(storedLicense.userId, newBalance, undefined, fallbackPlan);

          if (dbInstance) {
            try {
              await dbInstance.collection('users').doc(storedLicense.userId).set({
                credits: newBalance,
                plan: fallbackPlan,
                appsumoTier: 'None',
                marketplaces: {
                  appsumo: {
                    active: false,
                    status: 'refunded',
                    refundedAt: nowIso
                  }
                },
                updatedAt: new Date()
              }, { merge: true });
            } catch (e) {
              console.warn('[APPSUMO] Firestore refund user update notice:', e);
            }
          }
          console.log(`[APPSUMO] Refund applied: revoked ${revokedAmount} unspent AppSumo credits. New balance: ${newBalance}. DealMirror preserved.`);
        }

        if (dbInstance) {
          try {
            await dbInstance.collection('appsumoLicenses').doc(license_key).set(storedLicense, { merge: true });
          } catch (_) {}
        }
      }
      break;
    }
  }

  // Record completed event fingerprint in idempotency registry
  processedEventsMap.set(fingerprint, {
    processedAt: nowIso,
    event,
    status: 'completed'
  });
  persistEventsToDisk();

  if (dbInstance) {
    try {
      await dbInstance.collection('appsumoEvents').doc(fingerprint).set({
        fingerprint,
        licenseKey: license_key,
        event,
        payload,
        processedAt: new Date()
      }, { merge: true });
    } catch (_) {}
  }

  return {
    event,
    success: true,
    status: 'event_processed',
    message: `Event '${event}' processed successfully for license '${license_key}'`
  };
}

/**
 * OpenID token exchange helper for OAuth flow:
 * Exchanges authorization code for access_token at https://appsumo.com/openid/token/
 */
export async function exchangeAppSumoCodeForToken(code: string, redirectUri: string) {
  const clientId = process.env.APPSUMO_CLIENT_ID?.trim();
  const clientSecret = process.env.APPSUMO_CLIENT_SECRET?.trim();

  if (!clientId || !clientSecret) {
    throw new Error('APPSUMO_CLIENT_ID or APPSUMO_CLIENT_SECRET not configured.');
  }

  const response = await fetch('https://appsumo.com/openid/token/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`AppSumo token exchange failed (${response.status}): ${errorText}`);
  }

  return await response.json();
}

/**
 * Queries license key & status from AppSumo OpenID using the access token.
 */
export async function fetchAppSumoLicenseDetails(accessToken: string) {
  const response = await fetch(
    `https://appsumo.com/openid/license_key/?access_token=${encodeURIComponent(accessToken)}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    }
  );

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to fetch AppSumo license key (${response.status}): ${errorText}`);
  }

  return await response.json();
}

/**
 * Queries full license metadata (including authoritative tier) from AppSumo Licensing API v2.
 */
export async function fetchAppSumoLicenseFromApi(licenseKey: string): Promise<{
  license_key?: string;
  status?: string;
  tier?: number;
} | null> {
  const apiKey = process.env.APPSUMO_API_KEY?.trim();
  if (!apiKey || !licenseKey) return null;

  try {
    const response = await fetch(
      `https://api.licensing.appsumo.com/v2/licenses/${encodeURIComponent(licenseKey)}`,
      {
        headers: {
          'X-AppSumo-Licensing-Key': apiKey,
          'Accept': 'application/json'
        }
      }
    );
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}
