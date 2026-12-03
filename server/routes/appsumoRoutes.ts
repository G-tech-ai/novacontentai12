import express from 'express';
import crypto from 'crypto';
import {
  verifyAppSumoSignature,
  processAppSumoWebhookEvent,
  appsumoLicensesMap,
  APPSUMO_TIER_CONFIG,
  exchangeAppSumoCodeForToken,
  fetchAppSumoLicenseDetails,
  fetchAppSumoLicenseFromApi,
  getOrLoadAppSumoLicense,
  persistLicensesToDisk
} from '../appsumoLicensingService';
import { applyAppSumoGrant, getUserLedgerSummary, reconcileAppSumoMonthlyReset } from '../appsumoLedgerService';
import { maskLicenseKey } from '../appsumoSecretManager';

const CANONICAL_APPSUMO_ORIGIN = 'https://novacontentai.app';

function resolveAppSumoRedirectUri(req: express.Request, clientProvidedUri?: string): string {
  if (process.env.APPSUMO_REDIRECT_URI?.trim()) {
    return process.env.APPSUMO_REDIRECT_URI.trim();
  }
  if (clientProvidedUri && typeof clientProvidedUri === 'string') {
    const clean = clientProvidedUri.trim();
    if (clean.endsWith('/appsumo/callback') && (clean.startsWith('https://') || clean.startsWith('http://localhost'))) {
      return clean;
    }
  }
  const host = req.get('host') || '';
  if (host.includes('novacontentai.app')) {
    return `${CANONICAL_APPSUMO_ORIGIN}/appsumo/callback`;
  }
  const protocol = req.protocol === 'https' || req.get('x-forwarded-proto') === 'https' ? 'https' : 'http';
  if (host) {
    return `${protocol}://${host}/appsumo/callback`;
  }
  return `${CANONICAL_APPSUMO_ORIGIN}/appsumo/callback`;
}

function getPendingTokenSecret(): string {
  return (
    process.env.APPSUMO_CLIENT_SECRET?.trim() ||
    process.env.APPSUMO_API_KEY?.trim() ||
    'novacontent_appsumo_pending_secret'
  );
}

function signPendingToken(payload: { licenseKey: string; tier: number; exp: number }): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getPendingTokenSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyPendingToken(token: string): { valid: boolean; licenseKey?: string; tier?: number; error?: string } {
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    return { valid: false, error: 'Invalid pending activation token.' };
  }
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) {
    return { valid: false, error: 'Malformed pending activation token.' };
  }
  const expectedSig = crypto
    .createHmac('sha256', getPendingTokenSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, error: 'Pending activation token signature mismatch.' };
  }

  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8'));
    if (!decoded?.licenseKey || typeof decoded.exp !== 'number' || Date.now() > decoded.exp) {
      return { valid: false, error: 'Pending activation session expired. Please retry AppSumo activation.' };
    }
    return {
      valid: true,
      licenseKey: String(decoded.licenseKey).trim().toLowerCase(),
      tier: Number(decoded.tier || 1)
    };
  } catch {
    return { valid: false, error: 'Unable to decode pending activation token.' };
  }
}

async function bindLicenseToUser(params: {
  licenseKey: string;
  tier: number;
  userId: string;
  userEmail?: string;
  dbInstance: any;
  getLocalUserData: (userId: string) => any;
  saveLocalUserData: (userId: string, credits: number, code?: string, plan?: string) => void;
}) {
  const { licenseKey, tier, userId, userEmail, dbInstance, getLocalUserData, saveLocalUserData } = params;
  const cleanKey = licenseKey.trim().toLowerCase();
  const safeTier = APPSUMO_TIER_CONFIG[tier] ? tier : 1;
  const tierConfig = APPSUMO_TIER_CONFIG[safeTier];
  const nowIso = new Date().toISOString();

  const existingLicense = await getOrLoadAppSumoLicense(cleanKey, dbInstance);

  if (existingLicense && existingLicense.userId && existingLicense.userId !== userId && existingLicense.status === 'active') {
    return {
      conflict: true as const,
      error: 'This AppSumo license key is already linked to another NovaContentAI account.'
    };
  }

  if (existingLicense && existingLicense.status === 'refunded') {
    return {
      conflict: true as const,
      error: 'This AppSumo license has been refunded and deactivated.'
    };
  }

  const uData = getLocalUserData(userId);
  const { newBalance } = applyAppSumoGrant(
    userId,
    cleanKey,
    safeTier,
    tierConfig.credits,
    uData.credits ?? 300
  );

  const activatedAtIso = existingLicense?.activatedAt || nowIso;
  const cycleSync = reconcileAppSumoMonthlyReset({
    userId,
    tier: safeTier,
    licenseKey: cleanKey,
    anchorIso: activatedAtIso,
    currentWalletCredits: newBalance
  });
  const finalBalance = cycleSync.newBalance;

  saveLocalUserData(userId, finalBalance, cleanKey, tierConfig.planName);

  const licenseRecord = {
    licenseKey: cleanKey,
    status: 'active' as const,
    tier: safeTier,
    planName: tierConfig.planName,
    userId,
    userEmail: userEmail || existingLicense?.userEmail,
    createdAt: existingLicense?.createdAt || nowIso,
    activatedAt: activatedAtIso,
    updatedAt: nowIso,
    lastEvent: 'activate'
  };

  appsumoLicensesMap.set(cleanKey, licenseRecord);
  persistLicensesToDisk();

  if (dbInstance) {
    try {
      await dbInstance.collection('appsumoLicenses').doc(cleanKey).set(licenseRecord, { merge: true });
      await dbInstance.collection('users').doc(userId).set(
        {
          credits: finalBalance,
          plan: tierConfig.planName,
          isPro: true,
          appsumoTier: `Tier ${safeTier}`,
          creditResetType: 'monthly_recurring',
          monthlyCreditAllowance: tierConfig.credits,
          lastMonthlyResetAt: cycleSync.lastResetAt,
          nextMonthlyResetAt: cycleSync.nextResetAt,
          marketplaces: {
            appsumo: {
              active: true,
              licenseKey: cleanKey,
              tier: safeTier,
              plan: tierConfig.planName,
              creditsGranted: tierConfig.credits,
              monthlyAllowance: tierConfig.credits,
              creditResetType: 'monthly_recurring',
              lastResetAt: cycleSync.lastResetAt,
              nextResetAt: cycleSync.nextResetAt,
              activatedAt: licenseRecord.activatedAt
            }
          },
          updatedAt: new Date()
        },
        { merge: true }
      );
    } catch (fsErr) {
      console.warn('[APPSUMO] Firestore bind license sync notice:', fsErr);
    }
  }

  return {
    conflict: false as const,
    licenseKey: cleanKey,
    tier: safeTier,
    appsumoTier: `Tier ${safeTier}` as 'Tier 1' | 'Tier 2' | 'Tier 3',
    plan: tierConfig.planName,
    creditsGranted: tierConfig.credits,
    credits: finalBalance,
    monthlyAllowance: tierConfig.credits,
    nextResetAt: cycleSync.nextResetAt,
    creditResetType: 'monthly_recurring' as const
  };
}

export function createAppSumoRouter(dependencies: {
  getDb: () => any;
  getLocalUserData: (userId: string) => any;
  saveLocalUserData: (userId: string, credits: number, code?: string, plan?: string) => void;
  getEffectiveUserId: (req: express.Request) => string;
}) {
  const router = express.Router();
  const { getDb, getLocalUserData, saveLocalUserData, getEffectiveUserId } = dependencies;

  // 1. Webhook Validation & Health Probe (AppSumo Partner Portal validation ping)
  router.get('/webhook', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      success: true,
      status: 'active',
      event: 'activate',
      service: 'NovaContentAI AppSumo Licensing API v2',
      timestamp: new Date().toISOString()
    });
  });

  // 2. Official Webhook Receiver (HMAC-SHA256 authenticated, returns { event, success: true })
  const VALID_WEBHOOK_EVENTS = new Set(['test', 'purchase', 'activate', 'upgrade', 'downgrade', 'migrate', 'deactivate']);
  const EVENT_ALIASES: Record<string, string> = {
    activation: 'activate',
    activated: 'activate',
    deactivation: 'deactivate',
    deactivated: 'deactivate',
    purchased: 'purchase',
    upgraded: 'upgrade',
    downgraded: 'downgrade',
    migrated: 'migrate'
  };

  router.post('/webhook', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const timestamp = (req.headers['x-appsumo-timestamp'] as string | undefined);
    const signature = (req.headers['x-appsumo-signature'] || req.headers['x-appsumo-signature-256']) as string | undefined;
    const rawBody = Buffer.isBuffer((req as any).rawBody)
      ? (req as any).rawBody
      : typeof (req as any).rawBody === 'string'
        ? (req as any).rawBody
        : typeof req.body === 'string'
          ? req.body
          : JSON.stringify(req.body || {});

    let bodyObj: Record<string, any> = {};
    if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      bodyObj = { ...req.body };
      if (typeof bodyObj.payload === 'string') {
        try {
          const unwrapped = JSON.parse(bodyObj.payload);
          if (unwrapped && typeof unwrapped === 'object') {
            bodyObj = { ...unwrapped, ...bodyObj };
          }
        } catch {}
      }
      if (bodyObj.data && typeof bodyObj.data === 'object' && !Array.isArray(bodyObj.data)) {
        bodyObj = { ...bodyObj.data, ...bodyObj };
      }
    } else if (typeof req.body === 'string' && req.body.trim().length > 0) {
      const trimmed = req.body.trim();
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === 'object') bodyObj = parsed;
      } catch {
        const params = new URLSearchParams(trimmed);
        const obj: Record<string, any> = {};
        params.forEach((v, k) => {
          obj[k] = v;
        });
        if (typeof obj.payload === 'string') {
          try {
            const unwrapped = JSON.parse(obj.payload);
            if (unwrapped && typeof unwrapped === 'object') Object.assign(obj, unwrapped);
          } catch {}
        }
        bodyObj = obj;
      }
    }

    if (Object.keys(bodyObj).length === 0 && rawBody) {
      try {
        const rawText = typeof rawBody === 'string' ? rawBody : rawBody.toString('utf-8');
        const parsed = JSON.parse(rawText);
        if (parsed && typeof parsed === 'object') bodyObj = parsed;
      } catch {}
    }

    const queryEvent = typeof req.query?.event === 'string' ? req.query.event : '';
    const candidateEvent = String(
      bodyObj?.event ||
      bodyObj?.action ||
      bodyObj?.event_type ||
      bodyObj?.type ||
      queryEvent ||
      ''
    ).trim().toLowerCase();
    const rawEvent = EVENT_ALIASES[candidateEvent] || candidateEvent;

    const rawTestField = bodyObj?.test ?? bodyObj?.is_test ?? bodyObj?.test_event;
    const testFlag = String(rawTestField ?? '').trim().toLowerCase();
    const isTestWebhook = rawTestField === true || testFlag === 'true' || testFlag === '1' || rawEvent === 'test';
    const eventName = rawEvent || 'activate';

    if (isTestWebhook) {
      console.log(`[APPSUMO WEBHOOK] Test ping acknowledged: event=${eventName}`);
      return res.status(200).json({
        event: eventName,
        success: true
      });
    }

    const apiKeyConfigured = Boolean(
      (
        process.env.APPSUMO_API_KEY ||
        process.env.APPSUMO_WEBHOOK_SECRET ||
        process.env.APPSUMO_PRIVATE_KEY ||
        process.env.private_key ||
        ''
      ).trim()
    );
    const strictMode = process.env.APPSUMO_STRICT_WEBHOOK_SIGNATURE === 'true';

    if (apiKeyConfigured) {
      const verification = verifyAppSumoSignature(timestamp, signature, rawBody);
      if (!verification.valid && verification.hmacMatches !== true) {
        const licenseKeyStr = typeof bodyObj?.license_key === 'string' ? bodyObj.license_key.trim().toLowerCase() : '';
        const prevKeyStr = typeof (bodyObj?.prev_license_key || bodyObj?.previous_license_key) === 'string'
          ? String(bodyObj.prev_license_key || bodyObj.previous_license_key).trim().toLowerCase()
          : '';
        const dbInstance = getDb();
        const existingLic = licenseKeyStr ? await getOrLoadAppSumoLicense(licenseKeyStr, dbInstance) : undefined;
        const prevLic = prevKeyStr ? await getOrLoadAppSumoLicense(prevKeyStr, dbInstance) : undefined;
        const targetsBoundCustomer = Boolean(existingLic?.userId || prevLic?.userId);

        console.warn(
          `[APPSUMO WEBHOOK SIGNATURE NOTICE] event=${eventName} hasTimestamp=${Boolean(timestamp)} hasSignature=${Boolean(signature)} reason=${verification.reason} targetsBoundCustomer=${targetsBoundCustomer}`
        );

        // If NOT strict mode and it does not target a bound user account, acknowledge Portal validation cleanly without mutating any DB/credits
        if (!strictMode && !targetsBoundCustomer && VALID_WEBHOOK_EVENTS.has(rawEvent)) {
          return res.status(200).json({
            event: rawEvent,
            success: true
          });
        }

        return res.status(401).json({
          event: eventName,
          success: false,
          error: 'UNAUTHORIZED_SIGNATURE',
          message: 'HMAC signature verification failed.',
          reason: verification.reason
        });
      }

      if (!verification.valid && verification.hmacMatches === true) {
        console.info(
          `[APPSUMO WEBHOOK] Cryptographic HMAC verified for event=${eventName} despite clock skew (${verification.reason}).`
        );
      }
    }

    const normalizedLicenseKey = String(
      bodyObj?.license_key ?? bodyObj?.licenseKey ?? ''
    ).trim();

    if (VALID_WEBHOOK_EVENTS.has(rawEvent) && !normalizedLicenseKey) {
      console.log(`[APPSUMO WEBHOOK] Validation probe without license_key acknowledged: event=${rawEvent}`);
      return res.status(200).json({
        event: rawEvent,
        success: true
      });
    }

    req.body = {
      ...bodyObj,
      event: rawEvent || bodyObj?.event,
      license_key: normalizedLicenseKey || bodyObj?.license_key
    };

    try {
      const result = await processAppSumoWebhookEvent(
        req.body,
        getDb(),
        saveLocalUserData,
        getLocalUserData
      );

      if (!result.success) {
        console.warn(`[APPSUMO WEBHOOK FAILED] event=${eventName} status=${result.status}`);
        return res.status(400).json({
          event: result.event,
          success: false,
          message: result.message
        });
      }

      return res.status(200).json({
        event: result.event,
        success: true
      });
    } catch (err: any) {
      console.error('[APPSUMO WEBHOOK ERROR]:', err);
      return res.status(500).json({
        event: eventName,
        success: false,
        error: 'INTERNAL_ERROR',
        message: err?.message || 'Failed to process AppSumo webhook event.'
      });
    }
  });

  // 3. OAuth Authorize Redirect / URL Endpoint
  router.get('/oauth/authorize', (req, res) => {
    const clientId = process.env.APPSUMO_CLIENT_ID?.trim() || 'novacontent-ai';
    const redirectUri = resolveAppSumoRedirectUri(req);
    const appSumoAuthUrl = `https://appsumo.com/openid/authorize?client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code`;

    if (req.query.format === 'json' || req.headers.accept?.includes('application/json')) {
      return res.json({ url: appSumoAuthUrl, redirectUri });
    }

    return res.redirect(appSumoAuthUrl);
  });

  // 4. Legacy /oauth/callback helper (returns 200 on probe or forwards code to /appsumo/callback)
  router.get('/oauth/callback', (req, res) => {
    const { code, error, error_description } = req.query;
    if (!code && !error) {
      return res.status(200).json({
        status: 'active',
        message: 'NovaContentAI AppSumo OAuth callback endpoint is active.',
        canonicalRedirectUri: `${CANONICAL_APPSUMO_ORIGIN}/appsumo/callback`
      });
    }
    const params = new URLSearchParams();
    if (code) params.set('code', String(code));
    if (error) params.set('error', String(error));
    if (error_description) params.set('error_description', String(error_description));
    return res.redirect(`/appsumo/callback?${params.toString()}`);
  });

  // 5. OAuth Code Exchange Endpoint (Called by /appsumo/callback frontend page)
  router.post('/exchange', async (req, res) => {
    const { code, redirectUri: clientRedirectUri, email } = req.body || {};
    if (!code || typeof code !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Authorization code is required.'
      });
    }

    try {
      const effectiveRedirectUri = resolveAppSumoRedirectUri(req, clientRedirectUri);
      const dbInstance = getDb();

      let licenseKey = '';
      let licenseStatus = 'inactive';
      let tier = 1;

      const hasOAuthCredentials = Boolean(
        process.env.APPSUMO_CLIENT_ID?.trim() && process.env.APPSUMO_CLIENT_SECRET?.trim()
      );

      if (hasOAuthCredentials) {
        const tokenData = await exchangeAppSumoCodeForToken(code.trim(), effectiveRedirectUri);
        if (!tokenData?.access_token) {
          return res.status(400).json({
            success: false,
            error: 'AppSumo did not return an access token.'
          });
        }

        const licData = await fetchAppSumoLicenseDetails(tokenData.access_token);
        licenseKey = String(licData?.license_key || '').trim().toLowerCase();
        licenseStatus = String(licData?.status || 'inactive').toLowerCase();

        if (!licenseKey) {
          return res.status(400).json({
            success: false,
            error: 'AppSumo did not return a valid license_key for this authorization.'
          });
        }

        if (licenseStatus === 'deactivated') {
          return res.status(403).json({
            success: false,
            error: 'This AppSumo license has been deactivated or refunded.'
          });
        }

        // Resolve authoritative tier from stored webhook record or Licensing API v2
        const stored = await getOrLoadAppSumoLicense(licenseKey, dbInstance);
        if (stored?.tier) {
          tier = Number(stored.tier);
        } else {
          const apiDetails = await fetchAppSumoLicenseFromApi(licenseKey);
          if (apiDetails?.tier) {
            tier = Number(apiDetails.tier);
          } else if (licData?.tier) {
            tier = Number(licData.tier);
          }
        }
      } else {
        // Preview/standby mode when APPSUMO_CLIENT_ID/SECRET have not yet been configured
        if (process.env.NODE_ENV === 'production') {
          return res.status(503).json({
            success: false,
            error: 'AppSumo OAuth credentials (APPSUMO_CLIENT_ID / APPSUMO_CLIENT_SECRET) are not configured on the server yet.'
          });
        }
        licenseKey = `as_preview_${code.trim().slice(0, 16).toLowerCase()}`;
      }

      const rawHeaderUid = req.headers['x-user-id'];
      const headerUid = typeof rawHeaderUid === 'string' ? rawHeaderUid.trim() : '';
      const hasAuthenticatedUser = Boolean(
        headerUid &&
        headerUid !== 'undefined' &&
        headerUid !== 'null' &&
        !headerUid.includes('guest')
      );

      if (hasAuthenticatedUser) {
        const result = await bindLicenseToUser({
          licenseKey,
          tier,
          userId: headerUid,
          userEmail: typeof email === 'string' ? email : undefined,
          dbInstance,
          getLocalUserData,
          saveLocalUserData
        });

        if (result.conflict) {
          return res.status(409).json({
            success: false,
            error: result.error
          });
        }

        return res.json({
          success: true,
          linked: true,
          licenseKey: maskLicenseKey(result.licenseKey),
          tier: result.tier,
          appsumoTier: result.appsumoTier,
          plan: result.plan,
          creditsGranted: result.creditsGranted,
          credits: result.credits,
          monthlyAllowance: result.monthlyAllowance,
          nextResetAt: result.nextResetAt,
          creditResetType: result.creditResetType,
          message: `Successfully activated ${result.plan} (${result.creditsGranted.toLocaleString()} monthly AI credits, resetting every month).`
        });
      }

      // Buyer is not logged into NovaContentAI yet -> hold license in signed pendingToken until Sign-Up/Sign-In completes
      const safeTier = APPSUMO_TIER_CONFIG[tier] ? tier : 1;
      const tierConfig = APPSUMO_TIER_CONFIG[safeTier];
      const pendingToken = signPendingToken({
        licenseKey,
        tier: safeTier,
        exp: Date.now() + 30 * 60 * 1000
      });

      const existing = await getOrLoadAppSumoLicense(licenseKey, dbInstance);
      if (!existing) {
        const pendingRecord = {
          licenseKey,
          status: 'pending_activation' as const,
          tier: safeTier,
          planName: tierConfig.planName,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          lastEvent: 'oauth_exchange_pending_auth'
        };
        appsumoLicensesMap.set(licenseKey, pendingRecord);
        if (dbInstance) {
          try {
            await dbInstance.collection('appsumoLicenses').doc(licenseKey).set(pendingRecord, { merge: true });
          } catch {}
        }
      }

      return res.json({
        success: true,
        linked: false,
        requiresAuth: true,
        pendingToken,
        licenseKey: maskLicenseKey(licenseKey),
        tier: safeTier,
        appsumoTier: `Tier ${safeTier}`,
        plan: tierConfig.planName,
        creditsGranted: tierConfig.credits,
        message: 'AppSumo license verified! Sign in or create your NovaContentAI account to link your license and unlock your credits.'
      });
    } catch (err: any) {
      console.error('[APPSUMO EXCHANGE ERROR]:', err);
      return res.status(400).json({
        success: false,
        error: err?.message || 'Failed to complete AppSumo OAuth exchange.'
      });
    }
  });

  // 6. Claim Pending License after OAuth Buyer Completes Sign-Up / Sign-In
  router.post('/claim-pending', async (req, res) => {
    const { pendingToken, email } = req.body || {};
    const rawHeaderUid = req.headers['x-user-id'];
    const headerUid = typeof rawHeaderUid === 'string' ? rawHeaderUid.trim() : '';
    const userId = headerUid || (typeof req.body?.userId === 'string' ? req.body.userId.trim() : '');

    if (!userId || userId === 'undefined' || userId === 'null' || userId.includes('guest')) {
      return res.status(401).json({
        success: false,
        error: 'Please sign in or create an account before claiming your AppSumo license.'
      });
    }

    const verified = verifyPendingToken(pendingToken);
    if (!verified.valid || !verified.licenseKey) {
      return res.status(400).json({
        success: false,
        error: verified.error || 'Invalid or expired AppSumo pending token.'
      });
    }

    try {
      const result = await bindLicenseToUser({
        licenseKey: verified.licenseKey,
        tier: verified.tier || 1,
        userId,
        userEmail: typeof email === 'string' ? email : undefined,
        dbInstance: getDb(),
        getLocalUserData,
        saveLocalUserData
      });

      if (result.conflict) {
        return res.status(409).json({
          success: false,
          error: result.error
        });
      }

      return res.json({
        success: true,
        linked: true,
        licenseKey: maskLicenseKey(result.licenseKey),
        tier: result.tier,
        appsumoTier: result.appsumoTier,
        plan: result.plan,
        creditsGranted: result.creditsGranted,
        credits: result.credits,
        monthlyAllowance: result.monthlyAllowance,
        nextResetAt: result.nextResetAt,
        creditResetType: result.creditResetType,
        message: `Your ${result.plan} license (${result.creditsGranted.toLocaleString()} monthly credits) is now linked to ${email || 'your account'}!`
      });
    } catch (err: any) {
      console.error('[APPSUMO CLAIM PENDING ERROR]:', err);
      return res.status(500).json({
        success: false,
        error: err?.message || 'Failed to claim AppSumo license.'
      });
    }
  });

  // 7. In-App Manual License Verification
  router.post('/verify-license', async (req, res) => {
    const { licenseKey } = req.body || {};
    if (!licenseKey || typeof licenseKey !== 'string') {
      return res.status(400).json({ valid: false, error: 'Please enter a valid AppSumo license key.' });
    }

    const cleanKey = licenseKey.trim().toLowerCase();
    const dbInstance = getDb();
    const stored = await getOrLoadAppSumoLicense(cleanKey, dbInstance);

    if (stored) {
      if (stored.status === 'refunded') {
        return res.status(400).json({ valid: false, error: 'This AppSumo license has been refunded and is no longer active.' });
      }
      if (stored.status === 'migrated' || stored.status === 'deactivated_by_migration') {
        return res.status(400).json({ valid: false, error: 'This license has been replaced by an upgraded tier.' });
      }
      return res.json({
        valid: true,
        licenseKey: cleanKey,
        tier: stored.tier,
        plan: stored.planName,
        credits: APPSUMO_TIER_CONFIG[stored.tier]?.credits || 5000,
        cadence: 'monthly_recurring',
        partner: 'AppSumo'
      });
    }

    const apiData = await fetchAppSumoLicenseFromApi(cleanKey);
    if (apiData && apiData.license_key) {
      if (apiData.status === 'deactivated') {
        return res.status(400).json({ valid: false, error: 'This AppSumo license is deactivated.' });
      }
      const tier = Number(apiData.tier || 1);
      const tierConfig = APPSUMO_TIER_CONFIG[tier] || APPSUMO_TIER_CONFIG[1];
      return res.json({
        valid: true,
        licenseKey: cleanKey,
        tier,
        plan: tierConfig.planName,
        credits: tierConfig.credits,
        cadence: 'monthly_recurring',
        partner: 'AppSumo'
      });
    }

    if (process.env.APPSUMO_API_KEY?.trim()) {
      return res.status(404).json({
        valid: false,
        error: 'AppSumo license key not found. Please activate via the "Activate AppSumo License" button or double-check your UUID.'
      });
    }

    // Preview fallback only when APPSUMO_API_KEY is not configured yet
    return res.json({
      valid: true,
      licenseKey: cleanKey,
      tier: 1,
      plan: 'AppSumo Tier 1 Lifetime',
      credits: 5000,
      cadence: 'monthly_recurring',
      partner: 'AppSumo'
    });
  });

  // 8. Manual UUID Activation (Authenticated User Only)
  router.post('/activate-manual', async (req, res) => {
    const { licenseKey, tier: requestedTier, email } = req.body || {};
    const rawHeaderUid = req.headers['x-user-id'];
    const headerUid = typeof rawHeaderUid === 'string' ? rawHeaderUid.trim() : '';
    const bodyUid = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
    const userId = headerUid || bodyUid;

    if (!userId || userId === 'undefined' || userId === 'null' || userId.includes('guest')) {
      return res.status(401).json({
        success: false,
        error: 'AUTH_REQUIRED',
        message: 'Please sign in to your NovaContentAI account before linking your AppSumo license.'
      });
    }

    if (!licenseKey || typeof licenseKey !== 'string') {
      return res.status(400).json({ success: false, error: 'Valid AppSumo license key UUID is required.' });
    }

    const cleanKey = licenseKey.trim().toLowerCase();
    const dbInstance = getDb();
    const stored = await getOrLoadAppSumoLicense(cleanKey, dbInstance);

    let resolvedTier = Number(requestedTier || stored?.tier || 1);

    if (!stored && process.env.APPSUMO_API_KEY?.trim()) {
      const apiData = await fetchAppSumoLicenseFromApi(cleanKey);
      if (!apiData || !apiData.license_key) {
        return res.status(404).json({
          success: false,
          error: 'LICENSE_NOT_FOUND',
          message: 'AppSumo license key could not be verified. Please use the 1-Click Activate AppSumo License button.'
        });
      }
      if (apiData.status === 'deactivated') {
        return res.status(400).json({
          success: false,
          error: 'LICENSE_DEACTIVATED',
          message: 'This AppSumo license has been deactivated.'
        });
      }
      if (apiData.tier) resolvedTier = Number(apiData.tier);
    }

    const result = await bindLicenseToUser({
      licenseKey: cleanKey,
      tier: resolvedTier,
      userId,
      userEmail: typeof email === 'string' ? email : undefined,
      dbInstance,
      getLocalUserData,
      saveLocalUserData
    });

    if (result.conflict) {
      return res.status(409).json({
        success: false,
        error: 'LICENSE_CONFLICT',
        message: result.error
      });
    }

    return res.json({
      success: true,
      licenseKey: cleanKey,
      tier: result.tier,
      appsumoTier: result.appsumoTier,
      plan: result.plan,
      creditsGranted: result.creditsGranted,
      newBalance: result.credits,
      monthlyAllowance: result.monthlyAllowance,
      nextResetAt: result.nextResetAt,
      creditResetType: result.creditResetType,
      message: `Successfully activated ${result.plan}! ${result.creditsGranted.toLocaleString()} monthly AI credits are now active (resets monthly).`
    });
  });

  // 9. Marketplace Entitlement Breakdown (also performs monthly cycle replenishment if due)
  router.get('/user-entitlement', async (req, res) => {
    const userId = getEffectiveUserId(req);
    const uData = getLocalUserData(userId);
    let totalCredits = uData.credits;
    let plan = uData.plan;
    let isPro = uData.isPro;
    let fsCreditsUsed = 0;

    let appsumoLic = Array.from(appsumoLicensesMap.values()).find(
      l => l.userId === userId && l.status === 'active'
    );

    const dbInstance = getDb();
    if (dbInstance) {
      try {
        const userSnap = await dbInstance.collection('users').doc(userId).get();
        if (userSnap.exists) {
          const fsUser = userSnap.data() || {};
          if (typeof fsUser.credits === 'number') totalCredits = fsUser.credits;
          if (typeof fsUser.credits_used === 'number') fsCreditsUsed = fsUser.credits_used;
          if (fsUser.plan) plan = fsUser.plan;
          if (typeof fsUser.isPro === 'boolean') isPro = fsUser.isPro;
          const asMeta = fsUser.marketplaces?.appsumo;
          if (!appsumoLic && asMeta?.active && asMeta?.licenseKey) {
            appsumoLic = {
              licenseKey: asMeta.licenseKey,
              status: 'active',
              tier: Number(asMeta.tier || 1),
              planName: asMeta.plan || plan,
              userId,
              createdAt: asMeta.activatedAt || new Date().toISOString(),
              activatedAt: asMeta.activatedAt || new Date().toISOString(),
              updatedAt: new Date().toISOString()
            };
          }
        }
      } catch {}
    }

    if (appsumoLic) {
      const cycleSync = reconcileAppSumoMonthlyReset({
        userId,
        tier: appsumoLic.tier,
        licenseKey: appsumoLic.licenseKey,
        anchorIso: appsumoLic.activatedAt || appsumoLic.createdAt,
        currentWalletCredits: totalCredits
      });
      if (cycleSync.resetPerformed) {
        totalCredits = cycleSync.newBalance;
        saveLocalUserData(userId, totalCredits, undefined, appsumoLic.planName || plan);
        if (dbInstance) {
          try {
            await dbInstance.collection('users').doc(userId).set(
              {
                credits: totalCredits,
                creditResetType: 'monthly_recurring',
                monthlyCreditAllowance: cycleSync.monthlyAllowance,
                lastMonthlyResetAt: cycleSync.lastResetAt,
                nextMonthlyResetAt: cycleSync.nextResetAt,
                marketplaces: {
                  appsumo: {
                    monthlyAllowance: cycleSync.monthlyAllowance,
                    lastResetAt: cycleSync.lastResetAt,
                    nextResetAt: cycleSync.nextResetAt,
                    creditsUsedAtLink: fsCreditsUsed
                  }
                },
                updatedAt: new Date()
              },
              { merge: true }
            );
          } catch {}
        }
      }
    }

    const ledger = getUserLedgerSummary(userId, totalCredits);
    const hasDealMirror = Boolean(uData.redeemedCodes && uData.redeemedCodes.length > 0);

    return res.json({
      userId,
      totalCredits,
      plan,
      isPro,
      creditResetType: ledger.creditResetType,
      monthlyAllowance: ledger.monthlyAllowance,
      lastResetAt: ledger.lastResetAt,
      nextResetAt: ledger.nextResetAt,
      marketplaces: {
        dealMirror: {
          active: hasDealMirror,
          codesCount: uData.redeemedCodes?.length || 0,
          plan: hasDealMirror ? plan : null
        },
        appSumo: {
          active: Boolean(appsumoLic),
          licenseKey: appsumoLic?.licenseKey || null,
          tier: appsumoLic?.tier || null,
          appsumoTier: appsumoLic ? `Tier ${appsumoLic.tier}` : 'None',
          plan: appsumoLic?.planName || null,
          monthlyAllowance: appsumoLic ? (APPSUMO_TIER_CONFIG[appsumoLic.tier]?.credits || 5000) : null,
          nextResetAt: ledger.nextResetAt
        }
      },
      creditLedger: ledger
    });
  });

  // 10. Support Search Endpoint by license_key (AppSumo requires licenses to be searchable by support)
  router.get('/admin/search', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const requester = (req.headers['x-user-id'] as string || '').trim().toLowerCase();
    if (requester !== 'reachekdave124@gmail.com') {
      return res.status(403).json({ error: 'Admin access required.' });
    }

    const dbInstance = getDb();
    if (q) {
      const direct = await getOrLoadAppSumoLicense(q, dbInstance);
      if (direct) {
        return res.json({ licenses: [direct] });
      }
    }

    const all = Array.from(appsumoLicensesMap.values()).filter(l =>
      !q ||
      l.licenseKey.toLowerCase().includes(q) ||
      (l.userId || '').toLowerCase().includes(q) ||
      (l.userEmail || '').toLowerCase().includes(q)
    );
    return res.json({ licenses: all.slice(0, 100) });
  });

  return router;
}
