/**
 * NovaContentAI — Phase 2C Hardened AppSumo & DealMirror Express Routers (PREPARATION MODE)
 *
 * ISOLATED ROUTERS — NOT MOUNTED IN server.ts UNTIL PRODUCTION FIRESTORE IAM & SECRETS ARE CONFIRMED.
 */

import express, { type Request, type Response, type Router } from 'express';
import { createAuthMiddleware, type AuthMiddlewareOptions } from '../middleware/authMiddleware';
import {
  activateAppSumoLicenseForUser,
  exchangeAppSumoOAuthFailClosed,
  isFirestoreRuntimeUnavailableError,
  LicensingConfigError,
  LicensingConflictError,
  LicensingRejectedError,
  processAppSumoWebhookAtomically,
  redeemDealMirrorCodeAtomically,
  verifyAppSumoLicenseFailClosed,
  verifyAppSumoWebhookFailClosed,
  verifyDealMirrorCodeStrict,
  verifyStrictPendingToken,
  type AppSumoFallbackStore,
  type AppSumoProviderGateway,
} from '../services/licensingSecurityService';
import {
  ensureStarterFreeTrialCredits,
  getWalletBalance,
  WalletFirestoreUnavailableError,
  WalletValidationError,
  type FirestoreLike,
} from '../services/creditWalletService';
import {
  reconcileAppSumoMonthlyResetAtomically,
  searchAppSumoLicenseMasked,
} from '../appsumoFirestoreService';

const CANONICAL_APPSUMO_ORIGIN = 'https://novacontentai.app';

const EVENT_ALIASES: Record<string, string> = {
  activation: 'activate',
  activated: 'activate',
  deactivation: 'deactivate',
  deactivated: 'deactivate',
  purchased: 'purchase',
  upgraded: 'upgrade',
  downgraded: 'downgrade',
  migrated: 'migrate',
};

function resolveAppSumoRedirectUri(req: Request, clientProvidedUri?: string): string {
  if (process.env.APPSUMO_REDIRECT_URI?.trim()) {
    return process.env.APPSUMO_REDIRECT_URI.trim();
  }
  if (clientProvidedUri && typeof clientProvidedUri === 'string') {
    const clean = clientProvidedUri.trim();
    if (
      clean.endsWith('/appsumo/callback') &&
      (clean.startsWith('https://') || clean.startsWith('http://localhost'))
    ) {
      return clean;
    }
  }
  const host = req.get('host') || '';
  if (host.includes('novacontentai.app')) {
    return `${CANONICAL_APPSUMO_ORIGIN}/appsumo/callback`;
  }
  const protocol =
    req.protocol === 'https' || req.get('x-forwarded-proto') === 'https' ? 'https' : 'http';
  if (host) {
    return `${protocol}://${host}/appsumo/callback`;
  }
  return `${CANONICAL_APPSUMO_ORIGIN}/appsumo/callback`;
}

function parseWebhookBody(req: Request, rawBody: string | Buffer): Record<string, any> {
  let bodyObj: Record<string, any> = {};
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    const keys = Object.keys(req.body);
    if (keys.length === 1 && keys[0].trim().startsWith('{') && req.body[keys[0]] === '') {
      try {
        const parsedKey = JSON.parse(keys[0]);
        if (parsedKey && typeof parsedKey === 'object') {
          bodyObj = parsedKey;
        }
      } catch {}
    }
    if (Object.keys(bodyObj).length === 0) {
      bodyObj = { ...req.body };
    }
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

  if ((Object.keys(bodyObj).length === 0 || (!bodyObj.event && !bodyObj.action && bodyObj.test === undefined)) && rawBody) {
    try {
      const rawText = (typeof rawBody === 'string' ? rawBody : rawBody.toString('utf-8')).trim();
      if (rawText.startsWith('{')) {
        const parsed = JSON.parse(rawText);
        if (parsed && typeof parsed === 'object') bodyObj = { ...parsed, ...bodyObj };
      }
    } catch {}
  }

  return bodyObj;
}

export interface HardenedLicensingDeps {
  getDb: () => FirestoreLike | null | undefined;
  authOptions?: AuthMiddlewareOptions;
  providerGateway?: AppSumoProviderGateway;
  fallbackStore?: AppSumoFallbackStore;
  onFirestoreUnavailable?: (context: string, err: unknown) => void;
  processWebhookFallback?: (payload: any) => Promise<{
    event: string;
    success: boolean;
    status?: string;
    message?: string;
  }>;
}

async function runWithTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`DEADLINE_EXCEEDED: ${label} exceeded ${timeoutMs}ms timeout.`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const VALID_WEBHOOK_EVENTS = new Set([
  'purchase',
  'activate',
  'upgrade',
  'downgrade',
  'migrate',
  'deactivate',
]);

function isPlaceholderTestLicenseKey(key: string): boolean {
  const lower = key.trim().toLowerCase();
  if (!lower) return false;
  return (
    lower === 'test' ||
    lower === 'test_key' ||
    lower === 'test-key' ||
    /^test[-_](?:license|probe|uuid|key|activation)/i.test(lower) ||
    /^appsumo[-_]test[-_]/i.test(lower) ||
    /^0{8}-0{4}-0{4}-0{4}-0{12}$/.test(lower) ||
    /^1{8}-1{4}-1{4}-1{4}-1{12}$/.test(lower)
  );
}

function handleLicensingError(res: Response, err: any, eventName?: string): Response {
  const base = eventName ? { event: eventName } : {};

  if (err instanceof LicensingConfigError) {
    return res.status(503).json({
      ...base,
      success: false,
      valid: false,
      error: err.errorCode,
      message: err.message,
    });
  }
  if (err instanceof LicensingConflictError) {
    return res.status(409).json({
      ...base,
      success: false,
      valid: false,
      error: err.errorCode,
      message: err.message,
    });
  }
  if (err instanceof LicensingRejectedError) {
    return res.status(err.statusCode).json({
      ...base,
      success: false,
      valid: false,
      error: err.errorCode,
      message: err.message,
    });
  }
  if (err instanceof WalletValidationError) {
    return res.status(err.statusCode).json({
      ...base,
      success: false,
      error: err.errorCode,
      message: err.message,
    });
  }
  if (err instanceof WalletFirestoreUnavailableError) {
    return res.status(503).json({
      ...base,
      success: false,
      error: err.errorCode,
      message: err.message,
    });
  }
  return res.status(500).json({
    ...base,
    success: false,
    error: 'LICENSING_INTERNAL_ERROR',
    message: 'Licensing operation failed safely without modifying entitlements.',
  });
}

function resolveCrossUserViolation(req: Request, uid: string): string | null {
  const bodyUid = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
  const queryUid = typeof req.query?.userId === 'string' ? req.query.userId.trim() : '';
  if (bodyUid && bodyUid !== uid) return bodyUid;
  if (queryUid && queryUid !== uid) return queryUid;
  return null;
}

export function createHardenedAppSumoRouter(deps: HardenedLicensingDeps): Router {
  const router = express.Router();
  const { requireAuth, optionalAuth, requireAdmin } = createAuthMiddleware(deps.authOptions);

  // Lightweight keep-warm endpoint for Cloud Run / cron keep-alive
  router.get('/warmup', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({
      success: true,
      status: 'warm',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  // Health probe for AppSumo Partner Portal validation ping (/webhook and /webhook1)
  router.get(['/webhook', '/webhook1'], (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      success: true,
      status: 'active',
      event: 'activate',
      service: 'NovaContentAI AppSumo Licensing API v2',
      timestamp: new Date().toISOString(),
    });
  });

  const readHeaderStr = (val: string | string[] | undefined): string | undefined => {
    if (Array.isArray(val)) return val[0];
    return val;
  };

  // Strict fail-closed webhook receiver (HMAC-SHA256 + timestamp replay protection + fast <3.5s SLA fallback)
  router.post(['/webhook', '/webhook1'], async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const timestamp =
      readHeaderStr(req.headers['x-appsumo-timestamp']) ??
      readHeaderStr(req.headers['x-webhook-timestamp']);
    const signature =
      readHeaderStr(req.headers['x-appsumo-signature']) ??
      readHeaderStr(req.headers['x-appsumo-signature-256']) ??
      readHeaderStr(req.headers['x-appsumo-signature-sha256']) ??
      readHeaderStr(req.headers['x-appsumo-hmac-sha256']) ??
      readHeaderStr(req.headers['x-appsumo-hmac']) ??
      readHeaderStr(req.headers['x-webhook-signature']) ??
      readHeaderStr(req.headers['message-authenticity']);
    const rawBody = Buffer.isBuffer((req as any).rawBody)
      ? (req as any).rawBody
      : typeof (req as any).rawBody === 'string'
        ? (req as any).rawBody
        : typeof req.body === 'string'
          ? req.body
          : req.headers['content-length'] === '0'
            ? ''
            : JSON.stringify(req.body || {});

    const bodyObj = parseWebhookBody(req, rawBody);
    const candidateEvent = String(
      bodyObj?.event ||
        bodyObj?.action ||
        bodyObj?.event_type ||
        bodyObj?.type ||
        (typeof req.query?.event === 'string' ? req.query.event : '') ||
        'activate'
    )
      .trim()
      .toLowerCase();
    const eventName = EVENT_ALIASES[candidateEvent] || candidateEvent || 'activate';

    const cleanLicenseKey = String(
      bodyObj?.license_key ??
        bodyObj?.licenseKey ??
        bodyObj?.activation_key ??
        bodyObj?.uuid ??
        ''
    ).trim();

    const rawTestField =
      bodyObj?.test ??
      bodyObj?.is_test ??
      bodyObj?.test_event ??
      bodyObj?.extra?.test;
    const testFlagStr = String(rawTestField ?? '').trim().toLowerCase();
    const isTestProbe =
      rawTestField === true ||
      testFlagStr === 'true' ||
      testFlagStr === '1' ||
      eventName === 'test' ||
      String(bodyObj?.license_status || '').trim().toLowerCase() === 'test' ||
      isPlaceholderTestLicenseKey(cleanLicenseKey);

    const normalizedPayload = {
      ...bodyObj,
      event: eventName,
      license_key: cleanLicenseKey,
    };

    try {
      // Strictly enforce HMAC-SHA256 + 5-minute timestamp window on EVERY webhook before test-probe checks
      const verification = verifyAppSumoWebhookFailClosed({
        timestamp,
        signature,
        rawBody,
        maxSkewMs: 5 * 60 * 1000,
        gateway: deps.providerGateway,
      });

      const hasAnyAuthHeader = timestamp !== undefined || signature !== undefined;

      if (!verification.valid) {
        // Acknowledge completely headerless test/connectivity pings without mutating any DB state;
        // if ANY timestamp or signature header is present (including bad sigs or >5m timestamps on test payloads), refuse with 401.
        if (
          !hasAnyAuthHeader &&
          (isTestProbe || (!cleanLicenseKey && VALID_WEBHOOK_EVENTS.has(eventName)))
        ) {
          console.info(`[APPSUMO WEBHOOK] Unsigned test/connectivity probe acknowledged: event=${eventName}`);
          return res.status(200).json({
            event: eventName,
            success: true,
          });
        }

        console.warn(
          `[APPSUMO WEBHOOK] Rejected event=${eventName} hasTs=${timestamp !== undefined} hasSig=${signature !== undefined} reason=${verification.reason} rawBytes=${Buffer.byteLength(rawBody)} hasRawBuf=${Buffer.isBuffer((req as any).rawBody)} contentType=${req.headers['content-type'] || 'none'} skewMs=${verification.skewMs ?? 'na'} secretVars=[${(verification.configuredSecretVars || []).join(',')}]`
        );
        return res.status(401).json({
          event: eventName,
          success: false,
          error: 'UNAUTHORIZED_SIGNATURE',
          reason: verification.reason,
          message: 'AppSumo webhook signature verification failed.',
        });
      }

      if (isTestProbe || !normalizedPayload.license_key) {
        console.info(`[APPSUMO WEBHOOK] Verified test probe acknowledged: event=${eventName}`);
        return res.status(200).json({
          event: eventName,
          success: true,
        });
      }

      const runFallback = async () => {
        if (!deps.processWebhookFallback) return null;
        const fallbackResult = await deps.processWebhookFallback(normalizedPayload);
        if (!fallbackResult.success) {
          return res.status(400).json({
            event: fallbackResult.event || eventName,
            success: false,
            error: 'WEBHOOK_EVENT_REJECTED',
            message: fallbackResult.message || 'Failed to process AppSumo webhook event.',
          });
        }
        return res.status(200).json({
          event: fallbackResult.event || eventName,
          success: true,
        });
      };

      const db = deps.getDb();
      if (!db && deps.processWebhookFallback) {
        const resp = await runFallback();
        if (resp) return resp;
      }

      try {
        const result = await runWithTimeout(
          processAppSumoWebhookAtomically({
            db,
            payload: normalizedPayload as any,
          }),
          3500,
          'AppSumo webhook Firestore transaction'
        );

        return res.status(200).json({
          event: result.event,
          success: true,
        });
      } catch (dbErr) {
        const isExplicitDomainRejection =
          dbErr instanceof LicensingRejectedError ||
          dbErr instanceof LicensingConflictError ||
          dbErr instanceof LicensingConfigError;
        if (
          deps.processWebhookFallback &&
          (!isExplicitDomainRejection || isFirestoreRuntimeUnavailableError(dbErr))
        ) {
          deps.onFirestoreUnavailable?.('AppSumo Webhook Firestore', dbErr);
          const resp = await runFallback();
          if (resp) return resp;
        }
        throw dbErr;
      }
    } catch (err) {
      console.error(
        `[APPSUMO WEBHOOK] Unhandled error for event=${eventName}:`,
        (err as any)?.message || err
      );
      return handleLicensingError(res, err, eventName);
    }
  });

  // OAuth Authorize URL generator
  router.get('/oauth/authorize', (req: Request, res: Response) => {
    const env = deps.providerGateway?.getEnv ? deps.providerGateway.getEnv() : process.env;
    const clientId = env.APPSUMO_CLIENT_ID?.trim();
    if (!clientId) {
      return res.status(503).json({
        success: false,
        error: 'APPSUMO_OAUTH_NOT_CONFIGURED',
        message: 'AppSumo OAuth client ID is not configured on the server.',
      });
    }
    const redirectUri = resolveAppSumoRedirectUri(req);
    const appSumoAuthUrl = `https://appsumo.com/openid/authorize?client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code`;

    if (req.query.format === 'json' || req.headers.accept?.includes('application/json')) {
      return res.json({ url: appSumoAuthUrl, redirectUri });
    }
    return res.redirect(appSumoAuthUrl);
  });

  // OAuth Callback forwarder
  router.get('/oauth/callback', (req: Request, res: Response) => {
    const { code, error, error_description } = req.query;
    if (!code && !error) {
      return res.status(200).json({
        status: 'active',
        message: 'NovaContentAI AppSumo OAuth callback endpoint is active.',
        canonicalRedirectUri: `${CANONICAL_APPSUMO_ORIGIN}/appsumo/callback`,
      });
    }
    const params = new URLSearchParams();
    if (code) params.set('code', String(code));
    if (error) params.set('error', String(error));
    if (error_description) params.set('error_description', String(error_description));
    return res.redirect(`/appsumo/callback?${params.toString()}`);
  });

  // Authenticated, fail-closed license verification (requires verified Firebase token & APPSUMO_API_KEY)
  router.post('/verify-license', requireAuth, async (req: Request, res: Response) => {
    try {
      const result = await verifyAppSumoLicenseFailClosed({
        db: deps.getDb(),
        licenseKey: req.body?.licenseKey,
        gateway: deps.providerGateway,
        fallbackStore: deps.fallbackStore,
        onFirestoreUnavailable: deps.onFirestoreUnavailable,
      });
      return res.json(result);
    } catch (err) {
      return handleLicensingError(res, err);
    }
  });

  // Fail-closed OAuth exchange (requires APPSUMO_CLIENT_ID & SECRET; no as_preview_* synthesis)
  router.post('/exchange', optionalAuth, async (req: Request, res: Response) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    if (!code) {
      return res.status(400).json({ success: false, error: 'Authorization code is required.' });
    }
    const redirectUri = resolveAppSumoRedirectUri(req, req.body?.redirectUri);

    try {
      const result = await exchangeAppSumoOAuthFailClosed({
        db: deps.getDb(),
        code,
        redirectUri,
        authenticatedUid: req.auth?.uid,
        authenticatedEmail: req.auth?.email,
        gateway: deps.providerGateway,
        fallbackStore: deps.fallbackStore,
        onFirestoreUnavailable: deps.onFirestoreUnavailable,
      });
      return res.json({
        ...result,
        licenseKey: result.licenseKeyMasked,
      });
    } catch (err) {
      return handleLicensingError(res, err);
    }
  });

  // Authenticated pending token claim (identity strictly from req.auth.uid)
  router.post('/claim-pending', requireAuth, async (req: Request, res: Response) => {
    const uid = req.auth!.uid;
    if (resolveCrossUserViolation(req, uid)) {
      return res.status(403).json({
        success: false,
        error: 'FORBIDDEN_CROSS_USER_ACCESS',
        message: 'Cannot claim a license onto another user account.',
      });
    }

    try {
      const verified = verifyStrictPendingToken(req.body?.pendingToken, deps.providerGateway);
      if (!verified.valid || !verified.licenseKey) {
        return res.status(400).json({
          success: false,
          error: 'INVALID_PENDING_TOKEN',
          message: verified.error || 'Invalid or expired pending token.',
        });
      }

      const result = await activateAppSumoLicenseForUser({
        db: deps.getDb(),
        uid,
        email: req.auth!.email,
        licenseKey: verified.licenseKey,
        requireProviderApiVerification: false,
        resolvedTierFromOAuth: verified.tier,
        gateway: deps.providerGateway,
        fallbackStore: deps.fallbackStore,
        onFirestoreUnavailable: deps.onFirestoreUnavailable,
      });

      return res.json({
        ...result,
        licenseKey: result.licenseKeyMasked,
        linked: true,
      });
    } catch (err) {
      return handleLicensingError(res, err);
    }
  });

  // Authenticated manual activation (never trusts client-supplied tier or x-user-id)
  router.post('/activate-manual', requireAuth, async (req: Request, res: Response) => {
    const uid = req.auth!.uid;
    if (resolveCrossUserViolation(req, uid)) {
      return res.status(403).json({
        success: false,
        error: 'FORBIDDEN_CROSS_USER_ACCESS',
        message: 'Cannot activate a license onto another user account.',
      });
    }

    try {
      const result = await activateAppSumoLicenseForUser({
        db: deps.getDb(),
        uid,
        email: req.auth!.email,
        licenseKey: req.body?.licenseKey,
        requireProviderApiVerification: true,
        gateway: deps.providerGateway,
        fallbackStore: deps.fallbackStore,
        onFirestoreUnavailable: deps.onFirestoreUnavailable,
      });

      return res.json({
        ...result,
        licenseKey: result.licenseKeyMasked,
      });
    } catch (err) {
      return handleLicensingError(res, err);
    }
  });

  // Authenticated entitlement summary (reads only req.auth.uid's wallet & ledger + monthly reset sync)
  router.get('/user-entitlement', requireAuth, async (req: Request, res: Response) => {
    const uid = req.auth!.uid;
    if (resolveCrossUserViolation(req, uid)) {
      return res.status(403).json({
        success: false,
        error: 'FORBIDDEN_CROSS_USER_ACCESS',
        message: 'Cannot read another user entitlement.',
      });
    }

    const db = deps.getDb();
    if (!db && deps.fallbackStore?.getUserEntitlement) {
      try {
        const entitlement = await deps.fallbackStore.getUserEntitlement({
          uid,
          email: req.auth!.email,
        });
        return res.json(entitlement);
      } catch (fallbackErr) {
        return handleLicensingError(res, fallbackErr);
      }
    }

    try {
      const wallet = await runWithTimeout(
        (async () => {
          await ensureStarterFreeTrialCredits(db, uid, req.auth!.email);
          await reconcileAppSumoMonthlyResetAtomically(db, uid);
          return await getWalletBalance(db, uid);
        })(),
        4500,
        'AppSumo user-entitlement Firestore lookup'
      );
      return res.json({
        success: true,
        userId: uid,
        totalCredits: wallet.credits,
        plan: wallet.plan,
        isPro: wallet.isPro,
        appsumoTier: wallet.appsumoTier,
        creditResetType: wallet.creditResetType,
        monthlyCreditAllowance: wallet.monthlyCreditAllowance,
        lastMonthlyResetAt: wallet.lastMonthlyResetAt,
        nextMonthlyResetAt: wallet.nextMonthlyResetAt,
        marketplaces: {
          appSumo: {
            appsumoTier: wallet.appsumoTier,
            tier: wallet.appsumoTier,
            monthlyAllowance: wallet.monthlyCreditAllowance,
            nextResetAt: wallet.nextMonthlyResetAt,
          },
        },
      });
    } catch (err) {
      if (deps.fallbackStore?.getUserEntitlement && isFirestoreRuntimeUnavailableError(err)) {
        deps.onFirestoreUnavailable?.('AppSumo Entitlement Firestore', err);
        const entitlement = await deps.fallbackStore.getUserEntitlement({
          uid,
          email: req.auth!.email,
        });
        return res.json(entitlement);
      }
      return handleLicensingError(res, err);
    }
  });

  // Admin-only license lookup (protected by requireAuth + requireAdmin; delegates exclusively to appsumoFirestoreService)
  router.get('/admin/search', requireAuth, requireAdmin, async (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    if (!q) {
      return res.json({ licenses: [] });
    }
    try {
      const licenses = await searchAppSumoLicenseMasked(deps.getDb(), q);
      return res.json({ licenses });
    } catch (err) {
      return handleLicensingError(res, err);
    }
  });

  return router;
}

export function createHardenedDealMirrorRouter(deps: HardenedLicensingDeps): Router {
  const router = express.Router();
  const { requireAuth } = createAuthMiddleware(deps.authOptions);

  router.post('/verify-code', requireAuth, async (req: Request, res: Response) => {
    try {
      const result = await verifyDealMirrorCodeStrict({
        db: deps.getDb(),
        code: req.body?.code,
      });
      return res.json(result);
    } catch (err) {
      return handleLicensingError(res, err);
    }
  });

  router.post('/redeem-code', requireAuth, async (req: Request, res: Response) => {
    const uid = req.auth!.uid;
    if (resolveCrossUserViolation(req, uid)) {
      return res.status(403).json({
        success: false,
        error: 'FORBIDDEN_CROSS_USER_ACCESS',
        message: 'Cannot redeem voucher codes into another user account.',
      });
    }

    try {
      const result = await redeemDealMirrorCodeAtomically({
        db: deps.getDb(),
        uid,
        email: req.auth!.email,
        code: req.body?.code,
      });
      res.setHeader('X-User-Remaining-Credits', String(result.balance));
      return res.json(result);
    } catch (err) {
      return handleLicensingError(res, err);
    }
  });

  return router;
}
