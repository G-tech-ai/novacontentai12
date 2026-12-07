/**
 * NovaContentAI — Phase 2C Hardened AppSumo & DealMirror Security Services (PREPARATION MODE)
 *
 * ISOLATED MODULE — NOT ACTIVATED IN server.ts UNTIL PRODUCTION FIRESTORE IAM & APPSUMO SECRETS ARE CONFIRMED.
 *
 * Guarantees:
 * 1. Fail-closed AppSumo verification, OAuth exchange, pending-token signing, and webhook HMAC.
 * 2. Preserves separate licensing collections:
 *    - AppSumo: `appsumoLicenses`, `appsumoEvents` (camelCase)
 *    - DealMirror: `redemptionCodes`, `redemptionHistory`
 * 3. Atomic Firestore transactions with strict Read-Before-Write ordering across licensing docs + wallet + creditLedgers.
 * 4. Strict source separation (`appsumo` vs `dealmirror` vs `legacy_dealmirror_preserved`):
 *    AppSumo refunds/downgrades never revoke DealMirror or legacy balances.
 * 5. Never trusts client-supplied `userId`, `tier`, or `credits`; masks license keys in logs.
 */

import crypto from 'crypto';
import admin from 'firebase-admin';
import {
  APPSUMO_TIER_CONFIG,
  computeEventFingerprint,
  type AppSumoWebhookPayload,
} from '../appsumoLicensingService';
import { maskLicenseKey } from '../appsumoSecretManager';
import {
  activateAppSumoLicenseAtomically,
  AppSumoFirestoreUnavailableError,
  AppSumoLicenseStatusError,
  AppSumoTransactionConflictError,
  assertFirestoreAvailable,
  createPendingOAuthLicenseAtomically,
  getAppSumoLicenseDoc,
  processAppSumoWebhookEventAtomically,
} from '../appsumoFirestoreService';
import {
  WalletFirestoreUnavailableError,
  WalletValidationError,
  type CreditGrantRecord,
  type FirestoreLike,
  type UserLedgerDocument,
} from './creditWalletService';

export class LicensingConfigError extends Error {
  public readonly statusCode = 503;
  public readonly errorCode: string;

  constructor(message: string, errorCode = 'LICENSING_NOT_CONFIGURED') {
    super(message);
    this.name = 'LicensingConfigError';
    this.errorCode = errorCode;
  }
}

export class LicensingConflictError extends Error {
  public readonly statusCode = 409;
  public readonly errorCode: string;

  constructor(message: string, errorCode = 'LICENSE_CONFLICT') {
    super(message);
    this.name = 'LicensingConflictError';
    this.errorCode = errorCode;
  }
}

export class LicensingRejectedError extends Error {
  public readonly statusCode: number;
  public readonly errorCode: string;

  constructor(message: string, errorCode = 'LICENSE_REJECTED', statusCode = 400) {
    super(message);
    this.name = 'LicensingRejectedError';
    this.errorCode = errorCode;
    this.statusCode = statusCode;
  }
}

export interface AppSumoProviderGateway {
  getEnv?: () => NodeJS.ProcessEnv;
  fetchLicenseFromApi?: (
    licenseKey: string,
    apiKey: string
  ) => Promise<{
    license_key?: string;
    status?: string;
    tier?: number | string;
    plan_id?: string;
    partner_plan_name?: string;
  } | null>;
  exchangeOAuthCode?: (params: {
    code: string;
    redirectUri: string;
    clientId: string;
    clientSecret: string;
  }) => Promise<{ access_token?: string }>;
  fetchOAuthLicenseDetails?: (accessToken: string) => Promise<{
    license_key?: string;
    status?: string;
    tier?: number | string;
    plan_id?: string;
    partner_plan_name?: string;
  }>;
}

export interface AppSumoFallbackLicenseRecord {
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

export interface AppSumoFallbackStore {
  getLicense: (cleanKey: string) => AppSumoFallbackLicenseRecord | undefined;
  saveLicense: (record: AppSumoFallbackLicenseRecord) => void;
  activateLicenseForUser: (params: {
    uid: string;
    email: string | null;
    cleanKey: string;
    tier: number;
    planName: string;
    monthlyAllowance: number;
  }) => {
    success: true;
    alreadyLinked: boolean;
    licenseKeyMasked: string;
    tier: number;
    appsumoTier: 'Tier 1' | 'Tier 2' | 'Tier 3';
    plan: string;
    creditsGranted: number;
    credits: number;
    monthlyAllowance: number;
    creditResetType: 'monthly_recurring';
    lastResetAt: string;
    nextResetAt: string;
  };
  getUserEntitlement?: (params: { uid: string; email: string | null }) => Promise<{
    success: true;
    userId: string;
    totalCredits: number;
    plan: string;
    isPro: boolean;
    appsumoTier: string;
    creditResetType: 'monthly_recurring' | 'one_time' | 'trial_one_time';
    monthlyCreditAllowance: number | null;
    lastMonthlyResetAt: string | null;
    nextMonthlyResetAt: string | null;
    marketplaces: {
      appSumo: {
        appsumoTier: string;
        tier: string;
        monthlyAllowance: number | null;
        nextResetAt: string | null;
      };
    };
  }>;
}

export function isFirestoreRuntimeUnavailableError(err: unknown): boolean {
  const code = (err as any)?.code;
  const msg = String((err as any)?.message || err || '');
  const upperMsg = msg.toUpperCase().replace(/-/g, '_');
  const grpcUnavailableCodes = new Set([2, 4, 5, 7, 8, 9, 10, 13, 14, 16]);
  return (
    err instanceof WalletFirestoreUnavailableError ||
    err instanceof AppSumoFirestoreUnavailableError ||
    (typeof code === 'number' && grpcUnavailableCodes.has(code)) ||
    upperMsg.includes('PERMISSION_DENIED') ||
    upperMsg.includes('MISSING OR INSUFFICIENT PERMISSIONS') ||
    upperMsg.includes('NOT_FOUND') ||
    upperMsg.includes('UNAVAILABLE') ||
    upperMsg.includes('UNAUTHENTICATED') ||
    upperMsg.includes('DEADLINE_EXCEEDED') ||
    upperMsg.includes('RESOURCE_EXHAUSTED') ||
    upperMsg.includes('QUOTA EXCEEDED') ||
    upperMsg.includes('FAILED_PRECONDITION') ||
    upperMsg.includes('ABORTED') ||
    upperMsg.includes('COULD NOT LOAD THE DEFAULT CREDENTIALS') ||
    upperMsg.includes('COULD NOT REFRESH ACCESS TOKEN') ||
    upperMsg.includes('FAILED TO DETERMINE PROJECT ID') ||
    upperMsg.includes('ECONNREFUSED') ||
    upperMsg.includes('ECONNRESET') ||
    upperMsg.includes('ETIMEDOUT') ||
    upperMsg.includes('ENOTFOUND')
  );
}

async function withFirestoreTimeout<T>(promise: Promise<T>, timeoutMs = 4500): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`DEADLINE_EXCEEDED: Firestore operation exceeded ${timeoutMs}ms timeout.`));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function getEnvMap(gateway?: AppSumoProviderGateway): Record<string, string | undefined> {
  return (gateway?.getEnv ? gateway.getEnv() : process.env) as Record<string, string | undefined>;
}

function getAppSumoApiKey(gateway?: AppSumoProviderGateway): string {
  const env = getEnvMap(gateway);
  const key = env.APPSUMO_API_KEY?.trim();
  if (!key) {
    throw new LicensingConfigError(
      'AppSumo licensing API key is not configured on the server.',
      'APPSUMO_API_KEY_NOT_CONFIGURED'
    );
  }
  return key;
}

function getAppSumoOAuthCredentials(gateway?: AppSumoProviderGateway): {
  clientId: string;
  clientSecret: string;
} {
  const env = getEnvMap(gateway);
  const clientId = env.APPSUMO_CLIENT_ID?.trim();
  const clientSecret = env.APPSUMO_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new LicensingConfigError(
      'AppSumo OAuth credentials are not configured on the server.',
      'APPSUMO_OAUTH_NOT_CONFIGURED'
    );
  }
  return { clientId, clientSecret };
}

function getStrictPendingTokenSecret(gateway?: AppSumoProviderGateway): string {
  const env = getEnvMap(gateway);
  const secret =
    env.APPSUMO_PENDING_TOKEN_SECRET?.trim() ||
    env.APPSUMO_CLIENT_SECRET?.trim() ||
    env.APPSUMO_API_KEY?.trim();
  if (!secret) {
    throw new LicensingConfigError(
      'AppSumo pending-token signing secret is not configured on the server.',
      'APPSUMO_PENDING_SECRET_NOT_CONFIGURED'
    );
  }
  return secret;
}

const APPSUMO_WEBHOOK_SECRET_ENV_KEYS = [
  'APPSUMO_WEBHOOK_SECRET',
  'APPSUMO_API_KEY',
  'APPSUMO_LICENSING_KEY',
  'APPSUMO_PRIVATE_KEY',
  'APPSUMO_WEBHOOK_PRIVATE_KEY',
  'APPSUMO_WEBHOOK_SIGNING_SECRET',
  'APPSUMO_SIGNING_SECRET',
  'APPSUMO_WEBHOOK_KEY',
  'APPSUMO_CLIENT_SECRET',
  'APPSUMO_SECRET_KEY',
  'APPSUMO_SECRET',
  'private_key',
] as const;

export function getConfiguredAppSumoWebhookSecretVarNames(gateway?: AppSumoProviderGateway): string[] {
  const env = getEnvMap(gateway);
  return APPSUMO_WEBHOOK_SECRET_ENV_KEYS.filter((key) => {
    const val = env[key];
    return typeof val === 'string' && val.trim().replace(/^["']|["']$/g, '').trim().length > 0;
  });
}

export function getAppSumoWebhookSecrets(gateway?: AppSumoProviderGateway): string[] {
  const env = getEnvMap(gateway);
  const secrets = Array.from(
    new Set(
      APPSUMO_WEBHOOK_SECRET_ENV_KEYS.map((key) => env[key])
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        .map((v) => v.trim().replace(/^["']|["']$/g, '').trim())
        .filter(Boolean)
    )
  );
  if (secrets.length === 0) {
    throw new LicensingConfigError(
      'AppSumo webhook secret is not configured on the server.',
      'APPSUMO_WEBHOOK_SECRET_NOT_CONFIGURED'
    );
  }
  return secrets;
}

export function verifyAppSumoWebhookFailClosed(params: {
  timestamp: string | undefined;
  signature: string | undefined;
  rawBody: string | Buffer;
  maxSkewMs?: number;
  gateway?: AppSumoProviderGateway;
}): {
  valid: boolean;
  hmacMatches?: boolean;
  reason?: string;
  configuredSecretVars?: string[];
  skewMs?: number;
} {
  const secrets = getAppSumoWebhookSecrets(params.gateway);
  const configuredSecretVars = getConfiguredAppSumoWebhookSecretVarNames(params.gateway);
  const timestamp = params.timestamp;
  const headerSignature = params.signature;

  if (!timestamp || !headerSignature) {
    return {
      valid: false,
      hmacMatches: false,
      reason: 'MISSING_SIGNATURE_HEADERS',
      configuredSecretVars,
    };
  }

  const rawBuf = Buffer.isBuffer(params.rawBody)
    ? params.rawBody
    : Buffer.from(String(params.rawBody ?? ''), 'utf-8');
  const cleanSig = headerSignature.trim().replace(/^sha256=/i, '');
  const sigHexBuf = /^[0-9a-f]+$/i.test(cleanSig) ? Buffer.from(cleanSig.toLowerCase(), 'hex') : null;
  const sigB64Buf = Buffer.from(cleanSig, 'utf-8');
  const trimmedTsForHmac = String(timestamp).trim();
  const messagesToCheck: Buffer[] = [];
  const seenMsgs = new Set<string>();
  for (const prefix of Array.from(new Set([timestamp, `${timestamp}.`, trimmedTsForHmac, `${trimmedTsForHmac}.`]))) {
    const combined = Buffer.concat([Buffer.from(prefix, 'utf-8'), rawBuf]);
    const key = combined.toString('base64');
    if (!seenMsgs.has(key)) {
      seenMsgs.add(key);
      messagesToCheck.push(combined);
    }
  }
  let matches = false;

  for (const secret of secrets) {
    for (const msg of messagesToCheck) {
      const computedHex = crypto.createHmac('sha256', secret).update(msg).digest('hex');
      if (
        sigHexBuf &&
        sigHexBuf.length === Buffer.byteLength(computedHex, 'hex') &&
        crypto.timingSafeEqual(sigHexBuf, Buffer.from(computedHex, 'hex'))
      ) {
        matches = true;
        break;
      }
      const computedB64 = crypto.createHmac('sha256', secret).update(msg).digest('base64');
      const computedB64Buf = Buffer.from(computedB64, 'utf-8');
      if (
        sigB64Buf.length === computedB64Buf.length &&
        crypto.timingSafeEqual(sigB64Buf, computedB64Buf)
      ) {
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
      reason: 'SIGNATURE_MISMATCH',
      configuredSecretVars,
    };
  }

  const trimmedTs = String(timestamp).trim();
  const numericTs = Number(trimmedTs);
  const reqTimeMs =
    trimmedTs !== '' && !isNaN(numericTs)
      ? numericTs >= 1e17
        ? numericTs / 1e6
        : numericTs >= 1e14
          ? numericTs / 1000
          : numericTs < 1e11
            ? numericTs * 1000
            : numericTs
      : Date.parse(trimmedTs);

  const allowedSkewMs =
    typeof params.maxSkewMs === 'number' && params.maxSkewMs > 0
      ? params.maxSkewMs
      : 5 * 60 * 1000;

  const skewMs = isNaN(reqTimeMs) ? NaN : Date.now() - reqTimeMs;
  if (isNaN(skewMs) || Math.abs(skewMs) > allowedSkewMs) {
    return {
      valid: false,
      hmacMatches: true,
      reason: 'TIMESTAMP_OUT_OF_BOUNDS_OR_REPLAY',
      configuredSecretVars,
      skewMs: isNaN(skewMs) ? undefined : Math.round(skewMs),
    };
  }
  return { valid: true, hmacMatches: true, configuredSecretVars, skewMs: Math.round(skewMs) };
}

export function signStrictPendingToken(
  payload: { licenseKey: string; tier: number; exp: number },
  gateway?: AppSumoProviderGateway
): string {
  const secret = getStrictPendingTokenSecret(gateway);
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyStrictPendingToken(
  token: string,
  gateway?: AppSumoProviderGateway
): { valid: boolean; licenseKey?: string; tier?: number; error?: string } {
  const secret = getStrictPendingTokenSecret(gateway);
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    return { valid: false, error: 'Invalid pending activation token.' };
  }
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) {
    return { valid: false, error: 'Malformed pending activation token.' };
  }
  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, error: 'Pending activation token signature mismatch.' };
  }
  try {
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8'));
    if (!decoded?.licenseKey || typeof decoded.exp !== 'number' || Date.now() > decoded.exp) {
      return { valid: false, error: 'Pending activation session expired.' };
    }
    return {
      valid: true,
      licenseKey: String(decoded.licenseKey).trim().toLowerCase(),
      tier: Number(decoded.tier || 1),
    };
  } catch {
    return { valid: false, error: 'Unable to decode pending activation token.' };
  }
}

function mapAppSumoFirestoreError(err: unknown): never {
  if (err instanceof AppSumoFirestoreUnavailableError) {
    throw new WalletFirestoreUnavailableError(err.message);
  }
  if (err instanceof AppSumoTransactionConflictError) {
    throw new LicensingConflictError(err.message, err.errorCode);
  }
  if (err instanceof AppSumoLicenseStatusError) {
    throw new LicensingRejectedError(err.message, err.errorCode, err.statusCode);
  }
  throw err;
}

function assertDb(db: FirestoreLike | null | undefined): FirestoreLike {
  try {
    return assertFirestoreAvailable(db);
  } catch (err) {
    return mapAppSumoFirestoreError(err);
  }
}

function serverTimestampOrIso(): unknown {
  try {
    if (admin?.firestore?.FieldValue?.serverTimestamp) {
      return admin.firestore.FieldValue.serverTimestamp();
    }
  } catch {
    // Test harness fallback
  }
  return new Date().toISOString();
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
      metadata: { note: 'Preserved pre-existing wallet balance prior to licensing grant' },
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

async function queryAppSumoApiStrict(
  cleanKey: string,
  apiKey: string,
  gateway?: AppSumoProviderGateway
): Promise<{
  license_key?: string;
  status?: string;
  tier?: number | string;
  plan_id?: string;
  partner_plan_name?: string;
} | null> {
  if (gateway?.fetchLicenseFromApi) {
    return gateway.fetchLicenseFromApi(cleanKey, apiKey);
  }
  const response = await fetch(
    `https://api.licensing.appsumo.com/v2/licenses/${encodeURIComponent(cleanKey)}`,
    {
      headers: {
        'X-AppSumo-Licensing-Key': apiKey,
        Accept: 'application/json',
      },
    }
  );
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new LicensingRejectedError(
      `AppSumo Licensing API returned status ${response.status}.`,
      'APPSUMO_PROVIDER_ERROR',
      502
    );
  }
  return (await response.json()) as {
    license_key?: string;
    status?: string;
    tier?: number | string;
    plan_id?: string;
    partner_plan_name?: string;
  };
}

export function parseAppSumoTierNumber(rawTier: unknown): number | null {
  if (rawTier === null || rawTier === undefined) return null;
  if (typeof rawTier === 'number') {
    return Number.isInteger(rawTier) && APPSUMO_TIER_CONFIG[rawTier] ? rawTier : null;
  }
  if (typeof rawTier !== 'string') {
    const num = Number(rawTier);
    return Number.isInteger(num) && APPSUMO_TIER_CONFIG[num] ? num : null;
  }
  const trimmed = rawTier.trim().toLowerCase();
  if (!trimmed) return null;

  const exactMatch = trimmed.match(/^(?:tier[\s_-]*|plan[\s_-]*|t)?([123])$/i);
  if (exactMatch) {
    return Number(exactMatch[1]);
  }
  const embeddedTier = trimmed.match(/(?:tier|plan)[\s_-]*([123])\b/i);
  if (embeddedTier) {
    return Number(embeddedTier[1]);
  }
  const trailingTier = trimmed.match(/[_\-\s]t?([123])$/i);
  if (trailingTier) {
    return Number(trailingTier[1]);
  }
  if (trimmed.includes('starter')) return 1;
  if (trimmed.includes('growth')) return 2;
  if (trimmed.includes('agency')) return 3;
  return null;
}

export function extractAppSumoTierCandidate(
  record: Record<string, any> | null | undefined,
  fallbackTier?: number
): number | unknown {
  if (record && typeof record === 'object') {
    const candidates = [
      record.tier,
      record.new_tier,
      record.plan_id,
      record.new_plan_id,
      record.partner_plan_name,
      record.plan,
      record.plan_name,
      record.extra?.tier,
      record.extra?.new_tier,
      record.extra?.plan_id,
      record.extra?.new_plan_id,
    ];
    for (const candidate of candidates) {
      const parsed = parseAppSumoTierNumber(candidate);
      if (parsed !== null) return parsed;
    }
    if (fallbackTier !== undefined) return fallbackTier;
    for (const candidate of candidates) {
      if (
        candidate !== undefined &&
        candidate !== null &&
        String(candidate).trim() !== '' &&
        Number(candidate) !== 0
      ) {
        return candidate;
      }
    }
  }
  return fallbackTier;
}

function resolveAuthoritativeTierConfig(rawTier: unknown): {
  tier: number;
  credits: number;
  planName: string;
} {
  const parsedTier = parseAppSumoTierNumber(rawTier);
  if (parsedTier === null || !APPSUMO_TIER_CONFIG[parsedTier]) {
    throw new LicensingRejectedError(
      'Unsupported or missing AppSumo license tier from provider.',
      'INVALID_APPSUMO_TIER',
      400
    );
  }
  return { tier: parsedTier, ...APPSUMO_TIER_CONFIG[parsedTier] };
}

function ensureAppSumoKeyFormat(licenseKey: unknown): string {
  if (typeof licenseKey !== 'string' || !licenseKey.trim()) {
    throw new LicensingRejectedError('A valid AppSumo license key is required.', 'INVALID_LICENSE_KEY', 400);
  }
  const cleanKey = licenseKey.trim().toLowerCase();
  if (cleanKey.length < 2 || cleanKey.includes('/')) {
    throw new LicensingRejectedError('Malformed AppSumo license key format.', 'INVALID_LICENSE_KEY', 400);
  }
  return cleanKey;
}

async function readStoredLicenseWithFallback(params: {
  db: FirestoreLike | null | undefined;
  cleanKey: string;
  fallbackStore?: AppSumoFallbackStore;
  onFirestoreUnavailable?: (context: string, err: unknown) => void;
  context: string;
}): Promise<{
  exists: boolean;
  data: Record<string, any> | undefined;
  dbUnavailable: boolean;
}> {
  if (!params.db) {
    if (!params.fallbackStore) {
      assertDb(params.db);
    }
    const localRec = params.fallbackStore?.getLicense(params.cleanKey);
    return { exists: Boolean(localRec), data: localRec, dbUnavailable: true };
  }
  try {
    const snap = await withFirestoreTimeout(getAppSumoLicenseDoc(params.db, params.cleanKey));
    return { exists: snap.exists, data: snap.data, dbUnavailable: false };
  } catch (err) {
    if (params.fallbackStore && isFirestoreRuntimeUnavailableError(err)) {
      params.onFirestoreUnavailable?.(params.context, err);
      const localRec = params.fallbackStore.getLicense(params.cleanKey);
      return { exists: Boolean(localRec), data: localRec, dbUnavailable: true };
    }
    return mapAppSumoFirestoreError(err);
  }
}

/**
 * Fail-closed AppSumo License Verification (via exclusive appsumoFirestoreService).
 * Never activates or grants credits when APPSUMO_API_KEY is missing.
 */
export async function verifyAppSumoLicenseFailClosed(params: {
  db: FirestoreLike | null | undefined;
  licenseKey: unknown;
  gateway?: AppSumoProviderGateway;
  fallbackStore?: AppSumoFallbackStore;
  onFirestoreUnavailable?: (context: string, err: unknown) => void;
}) {
  if (!params.db && !params.fallbackStore) {
    assertDb(params.db);
  }
  const cleanKey = ensureAppSumoKeyFormat(params.licenseKey);
  const apiKey = getAppSumoApiKey(params.gateway);

  // Check stored AppSumo license record first for immediate revocation/migration enforcement
  const licDoc = await readStoredLicenseWithFallback({
    db: params.db,
    cleanKey,
    fallbackStore: params.fallbackStore,
    onFirestoreUnavailable: params.onFirestoreUnavailable,
    context: 'AppSumo VerifyLicense read',
  });
  if (licDoc.exists && licDoc.data) {
    const stored = licDoc.data;
    if (stored.status === 'refunded') {
      throw new LicensingRejectedError(
        'This AppSumo license has been refunded and deactivated.',
        'LICENSE_REFUNDED',
        400
      );
    }
    if (stored.status === 'migrated' || stored.status === 'deactivated_by_migration') {
      throw new LicensingRejectedError(
        'This AppSumo license has been replaced by an upgraded tier.',
        'LICENSE_MIGRATED',
        400
      );
    }
    const cfg = resolveAuthoritativeTierConfig(stored.tier);
    return {
      valid: true as const,
      licenseKeyMasked: maskLicenseKey(cleanKey),
      tier: cfg.tier,
      plan: cfg.planName,
      credits: cfg.credits,
      creditResetType: 'monthly_recurring' as const,
      monthlyAllowance: cfg.credits,
      status: stored.status,
      partner: 'AppSumo' as const,
    };
  }

  // Verify against trusted AppSumo Licensing API v2
  const apiData = await queryAppSumoApiStrict(cleanKey, apiKey, params.gateway);
  if (!apiData || !apiData.license_key) {
    throw new LicensingRejectedError(
      'AppSumo license key not found or could not be verified.',
      'LICENSE_NOT_FOUND',
      404
    );
  }
  const providerStatus = String(apiData.status || '').toLowerCase();
  if (providerStatus === 'deactivated' || providerStatus === 'refunded' || providerStatus === 'revoked') {
    throw new LicensingRejectedError(
      `This AppSumo license is ${providerStatus}.`,
      'LICENSE_INELIGIBLE',
      400
    );
  }

  const cfg = resolveAuthoritativeTierConfig(extractAppSumoTierCandidate(apiData));
  return {
    valid: true as const,
    licenseKeyMasked: maskLicenseKey(cleanKey),
    tier: cfg.tier,
    plan: cfg.planName,
    credits: cfg.credits,
    creditResetType: 'monthly_recurring' as const,
    monthlyAllowance: cfg.credits,
    status: providerStatus || 'active',
    partner: 'AppSumo' as const,
  };
}

/**
 * Atomic AppSumo license binding & credit grant for an authenticated Firebase UID.
 * Delegates Firestore transaction strictly to `appsumoFirestoreService.activateAppSumoLicenseAtomically`,
 * with fail-safe local fallback ONLY after provider/token verification when Firestore Admin is unavailable.
 */
export async function activateAppSumoLicenseForUser(params: {
  db: FirestoreLike | null | undefined;
  uid: string;
  email: string | null;
  licenseKey: unknown;
  requireProviderApiVerification?: boolean;
  resolvedTierFromOAuth?: number;
  gateway?: AppSumoProviderGateway;
  fallbackStore?: AppSumoFallbackStore;
  onFirestoreUnavailable?: (context: string, err: unknown) => void;
}) {
  if (!params.db && !params.fallbackStore) {
    assertDb(params.db);
  }
  if (!params.uid || typeof params.uid !== 'string' || !params.uid.trim()) {
    throw new WalletValidationError('Authenticated Firebase UID is required.', 'UNAUTHENTICATED', 401);
  }
  const uid = params.uid.trim();
  const cleanKey = ensureAppSumoKeyFormat(params.licenseKey);

  // Verify provider entitlement BEFORE transaction (external HTTP call must never happen inside tx)
  let verifiedApiData: {
    license_key?: string;
    status?: string;
    tier?: number | string;
    plan_id?: string;
    partner_plan_name?: string;
  } | null = null;
  const preCheck = await readStoredLicenseWithFallback({
    db: params.db,
    cleanKey,
    fallbackStore: params.fallbackStore,
    onFirestoreUnavailable: params.onFirestoreUnavailable,
    context: 'AppSumo Activate precheck',
  });

  if (!preCheck.exists && params.requireProviderApiVerification !== false) {
    const apiKey = getAppSumoApiKey(params.gateway);
    verifiedApiData = await queryAppSumoApiStrict(cleanKey, apiKey, params.gateway);
    if (!verifiedApiData || !verifiedApiData.license_key) {
      throw new LicensingRejectedError(
        'AppSumo license key could not be verified with AppSumo.',
        'LICENSE_NOT_FOUND',
        404
      );
    }
    const status = String(verifiedApiData.status || '').toLowerCase();
    if (status === 'deactivated' || status === 'refunded' || status === 'revoked') {
      throw new LicensingRejectedError(
        `This AppSumo license is ${status}.`,
        'LICENSE_DEACTIVATED',
        400
      );
    }
  } else if (!preCheck.exists && params.resolvedTierFromOAuth === undefined) {
    throw new LicensingConfigError(
      'AppSumo provider verification credentials are required.',
      'APPSUMO_API_KEY_NOT_CONFIGURED'
    );
  }

  const verifiedTierCandidate = verifiedApiData
    ? parseAppSumoTierNumber(extractAppSumoTierCandidate(verifiedApiData)) ?? undefined
    : undefined;
  const resolvedFallbackTierCfg = resolveAuthoritativeTierConfig(
    preCheck.data?.tier ?? verifiedTierCandidate ?? params.resolvedTierFromOAuth
  );

  const runFallbackActivation = () => {
    if (!params.fallbackStore) {
      throw new WalletFirestoreUnavailableError();
    }
    const existingFallback = params.fallbackStore.getLicense(cleanKey);
    if (existingFallback) {
      if (existingFallback.status === 'refunded') {
        throw new LicensingRejectedError(
          'This AppSumo license has been refunded and deactivated.',
          'LICENSE_REFUNDED',
          400
        );
      }
      if (
        existingFallback.status === 'migrated' ||
        existingFallback.status === 'deactivated_by_migration'
      ) {
        throw new LicensingRejectedError(
          'This AppSumo license has been replaced by an upgraded license.',
          'LICENSE_MIGRATED',
          400
        );
      }
      if (
        existingFallback.userId &&
        existingFallback.userId !== uid &&
        existingFallback.status === 'active'
      ) {
        throw new LicensingConflictError(
          'This AppSumo license key is already linked to another NovaContentAI account.'
        );
      }
    }
    return params.fallbackStore.activateLicenseForUser({
      uid,
      email: params.email,
      cleanKey,
      tier: resolvedFallbackTierCfg.tier,
      planName: resolvedFallbackTierCfg.planName,
      monthlyAllowance: resolvedFallbackTierCfg.credits,
    });
  };

  if (!params.db || preCheck.dbUnavailable) {
    return runFallbackActivation();
  }

  try {
    return await withFirestoreTimeout(
      activateAppSumoLicenseAtomically(params.db, {
        uid,
        email: params.email,
        cleanKey,
        verifiedApiTier: verifiedTierCandidate,
        resolvedTierFromOAuth: params.resolvedTierFromOAuth,
        resolveTierConfig: resolveAuthoritativeTierConfig,
      }),
      5000
    );
  } catch (err) {
    if (params.fallbackStore && isFirestoreRuntimeUnavailableError(err)) {
      params.onFirestoreUnavailable?.('AppSumo Activate Firestore', err);
      return runFallbackActivation();
    }
    return mapAppSumoFirestoreError(err);
  }
}

/**
 * Fail-closed AppSumo OAuth Exchange (requires APPSUMO_CLIENT_ID & APPSUMO_CLIENT_SECRET).
 * Never re-exchanges single-use OAuth authorization codes if Firestore Admin is unavailable.
 */
export async function exchangeAppSumoOAuthFailClosed(params: {
  db: FirestoreLike | null | undefined;
  code: string;
  redirectUri: string;
  authenticatedUid?: string;
  authenticatedEmail?: string | null;
  gateway?: AppSumoProviderGateway;
  fallbackStore?: AppSumoFallbackStore;
  onFirestoreUnavailable?: (context: string, err: unknown) => void;
}) {
  if (!params.db && !params.fallbackStore) {
    assertDb(params.db);
  }
  const { clientId, clientSecret } = getAppSumoOAuthCredentials(params.gateway);

  let tokenData: { access_token?: string };
  if (params.gateway?.exchangeOAuthCode) {
    tokenData = await params.gateway.exchangeOAuthCode({
      code: params.code,
      redirectUri: params.redirectUri,
      clientId,
      clientSecret,
    });
  } else {
    const tokenRes = await fetch('https://appsumo.com/openid/token/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: clientId,
        client_secret: clientSecret,
        code: params.code,
        redirect_uri: params.redirectUri,
      }),
    });
    if (!tokenRes.ok) {
      throw new LicensingRejectedError(
        `AppSumo OAuth token exchange failed (${tokenRes.status}).`,
        'OAUTH_EXCHANGE_FAILED',
        400
      );
    }
    tokenData = (await tokenRes.json()) as { access_token?: string };
  }

  if (!tokenData?.access_token) {
    throw new LicensingRejectedError(
      'AppSumo did not return an access token.',
      'OAUTH_TOKEN_MISSING',
      400
    );
  }

  let licDetails: {
    license_key?: string;
    status?: string;
    tier?: number | string;
    plan_id?: string;
    partner_plan_name?: string;
  };
  if (params.gateway?.fetchOAuthLicenseDetails) {
    licDetails = await params.gateway.fetchOAuthLicenseDetails(tokenData.access_token);
  } else {
    const licRes = await fetch(
      `https://appsumo.com/openid/license_key/?access_token=${encodeURIComponent(tokenData.access_token)}`,
      { headers: { Authorization: `Bearer ${tokenData.access_token}` } }
    );
    if (!licRes.ok) {
      throw new LicensingRejectedError(
        `Failed to fetch AppSumo license details (${licRes.status}).`,
        'OAUTH_LICENSE_FETCH_FAILED',
        400
      );
    }
    licDetails = (await licRes.json()) as {
      license_key?: string;
      status?: string;
      tier?: number | string;
      plan_id?: string;
      partner_plan_name?: string;
    };
  }

  const cleanKey = ensureAppSumoKeyFormat(licDetails?.license_key);
  const status = String(licDetails?.status || '').toLowerCase();
  if (status === 'deactivated' || status === 'refunded' || status === 'revoked') {
    throw new LicensingRejectedError(
      'This AppSumo license has been deactivated or refunded.',
      'LICENSE_DEACTIVATED',
      403
    );
  }

  // Resolve authoritative tier from stored record (Firestore or fallback), AppSumo API v2, or OpenID license details
  const stored = await readStoredLicenseWithFallback({
    db: params.db,
    cleanKey,
    fallbackStore: params.fallbackStore,
    onFirestoreUnavailable: params.onFirestoreUnavailable,
    context: 'AppSumo OAuth stored read',
  });
  let authoritativeTier: unknown = stored.exists ? stored.data?.tier : undefined;
  if (!authoritativeTier) {
    const env = getEnvMap(params.gateway);
    if (env.APPSUMO_API_KEY?.trim()) {
      const apiDetails = await queryAppSumoApiStrict(cleanKey, env.APPSUMO_API_KEY.trim(), params.gateway);
      authoritativeTier =
        parseAppSumoTierNumber(extractAppSumoTierCandidate(apiDetails)) ??
        extractAppSumoTierCandidate(licDetails);
    } else {
      authoritativeTier = extractAppSumoTierCandidate(licDetails);
    }
  }
  const tierConfig = resolveAuthoritativeTierConfig(authoritativeTier);

  if (params.authenticatedUid) {
    const bound = await activateAppSumoLicenseForUser({
      db: stored.dbUnavailable ? null : params.db,
      uid: params.authenticatedUid,
      email: params.authenticatedEmail ?? null,
      licenseKey: cleanKey,
      requireProviderApiVerification: false,
      resolvedTierFromOAuth: tierConfig.tier,
      gateway: params.gateway,
      fallbackStore: params.fallbackStore,
      onFirestoreUnavailable: params.onFirestoreUnavailable,
    });
    return { ...bound, linked: true as const, requiresAuth: false as const };
  }

  // Sign pending token strictly (never uses hardcoded secret)
  const pendingToken = signStrictPendingToken(
    { licenseKey: cleanKey, tier: tierConfig.tier, exp: Date.now() + 30 * 60 * 1000 },
    params.gateway
  );

  if (!stored.exists) {
    const nowIso = new Date().toISOString();
    const pendingRecord: AppSumoFallbackLicenseRecord = {
      licenseKey: cleanKey,
      status: 'pending_activation',
      tier: tierConfig.tier,
      planName: tierConfig.planName,
      createdAt: nowIso,
      updatedAt: nowIso,
      lastEvent: 'oauth_exchange_pending_auth',
    };
    if (params.db && !stored.dbUnavailable) {
      try {
        await withFirestoreTimeout(
          createPendingOAuthLicenseAtomically(params.db, {
            cleanKey,
            tier: tierConfig.tier,
            planName: tierConfig.planName,
          })
        );
      } catch (err) {
        if (params.fallbackStore && isFirestoreRuntimeUnavailableError(err)) {
          params.onFirestoreUnavailable?.('AppSumo OAuth pending save', err);
          params.fallbackStore.saveLicense(pendingRecord);
        } else {
          return mapAppSumoFirestoreError(err);
        }
      }
    } else {
      params.fallbackStore?.saveLicense(pendingRecord);
    }
  }

  return {
    success: true as const,
    linked: false as const,
    requiresAuth: true as const,
    pendingToken,
    licenseKeyMasked: maskLicenseKey(cleanKey),
    tier: tierConfig.tier,
    appsumoTier: `Tier ${tierConfig.tier}` as 'Tier 1' | 'Tier 2' | 'Tier 3',
    plan: tierConfig.planName,
    creditsGranted: tierConfig.credits,
    monthlyAllowance: tierConfig.credits,
    creditResetType: 'monthly_recurring' as const,
  };
}

/**
 * Atomic AppSumo Webhook Event Processor (delegates exclusively to `appsumoFirestoreService`).
 */
export async function processAppSumoWebhookAtomically(params: {
  db: FirestoreLike | null | undefined;
  payload: AppSumoWebhookPayload;
}) {
  const payload = params.payload;
  const receivedEvent = String(payload?.event || 'purchase').trim().toLowerCase();
  if (payload?.test === true || String(payload?.test).toLowerCase() === 'true' || receivedEvent === 'test') {
    return {
      event: receivedEvent || 'test',
      success: true,
      status: 'test_acknowledged',
      message: 'Test webhook verified and acknowledged.',
    };
  }

  const db = assertDb(params.db);

  const cleanKey = ensureAppSumoKeyFormat(payload?.license_key);
  const prevKey = (payload.prev_license_key || payload.previous_license_key || '')
    .trim()
    .toLowerCase();
  const fingerprint = computeEventFingerprint({
    ...payload,
    license_key: cleanKey,
    event: receivedEvent as AppSumoWebhookPayload['event'],
  });

  try {
    return await processAppSumoWebhookEventAtomically(db, {
      payload,
      fingerprint,
      cleanKey,
      prevKey,
      receivedEvent,
      resolveTierConfig: resolveAuthoritativeTierConfig,
    });
  } catch (err) {
    return mapAppSumoFirestoreError(err);
  }
}

/**
 * DealMirror Exact Catalog Verification (NO wildcard / prefix pattern guessing).
 */
export async function verifyDealMirrorCodeStrict(params: {
  db: FirestoreLike | null | undefined;
  code: unknown;
}) {
  const db = assertDb(params.db);
  if (typeof params.code !== 'string' || !params.code.trim()) {
    throw new LicensingRejectedError('Redemption code is required.', 'MISSING_CODE', 400);
  }
  const normalizedCode = params.code.trim().toUpperCase().replace(/\s+/g, '');

  const codeSnap = await db.collection('redemptionCodes').doc(normalizedCode).get();
  if (!codeSnap.exists) {
    throw new LicensingRejectedError(
      'Invalid redemption code. Code not found in authorized voucher catalog.',
      'CODE_NOT_FOUND',
      400
    );
  }

  const data = codeSnap.data()!;
  if (data.status === 'disabled') {
    throw new LicensingRejectedError('This redemption code has been disabled.', 'CODE_DISABLED', 400);
  }
  if (data.status === 'used' || (Number(data.timesRedeemed) || 0) >= (Number(data.maxRedemptions) || 1)) {
    throw new LicensingRejectedError(
      'This redemption code has already been redeemed and cannot be used twice.',
      'CODE_ALREADY_REDEEMED',
      400
    );
  }
  if (data.expiresAt && Date.now() > Date.parse(String(data.expiresAt))) {
    throw new LicensingRejectedError('This redemption code has expired.', 'CODE_EXPIRED', 400);
  }

  return {
    valid: true as const,
    code: normalizedCode,
    credits: Number(data.credits || 0),
    plan: String(data.plan || 'Starter Lifetime'),
    partner: String(data.partner || 'DealMirror'),
  };
}

/**
 * DealMirror Atomic Single-Use Redemption inside a Firestore Transaction.
 * - Requires verified Firebase UID (`req.auth.uid`).
 * - Rejects uncatalogued wildcard codes.
 * - Updates `redemptionCodes/{code}`, `redemptionHistory/{txId}`, `creditLedgers/{uid}`,
 *   `users/{uid}`, and `credit_transactions/{txId}` atomically in one transaction.
 */
export async function redeemDealMirrorCodeAtomically(params: {
  db: FirestoreLike | null | undefined;
  uid: string;
  email: string | null;
  code: unknown;
}) {
  const db = assertDb(params.db);
  if (!params.uid || typeof params.uid !== 'string' || !params.uid.trim()) {
    throw new WalletValidationError('Authenticated Firebase UID is required.', 'UNAUTHENTICATED', 401);
  }
  const uid = params.uid.trim();
  if (typeof params.code !== 'string' || !params.code.trim()) {
    throw new LicensingRejectedError('Redemption code is required.', 'MISSING_CODE', 400);
  }
  const normalizedCode = params.code.trim().toUpperCase().replace(/\s+/g, '');

  const codeRef = db.collection('redemptionCodes').doc(normalizedCode);
  const userRef = db.collection('users').doc(uid);
  const ledgerRef = db.collection('creditLedgers').doc(uid);

  return await db.runTransaction(async (tx) => {
    // READ PHASE
    const [codeSnap, userSnap, ledgerSnap] = await Promise.all([
      tx.get(codeRef),
      tx.get(userRef),
      tx.get(ledgerRef),
    ]);

    if (!codeSnap.exists) {
      throw new LicensingRejectedError(
        'Invalid redemption code. Please verify your voucher code and try again.',
        'CODE_NOT_FOUND',
        400
      );
    }

    const codeData = codeSnap.data()!;
    const maxRedemptions = Math.max(1, Number(codeData.maxRedemptions || 1));
    const timesRedeemed = Math.max(0, Number(codeData.timesRedeemed || 0));

    if (codeData.status === 'disabled') {
      throw new LicensingRejectedError('This redemption code has been disabled.', 'CODE_DISABLED', 400);
    }
    if (codeData.status === 'used' || timesRedeemed >= maxRedemptions) {
      throw new LicensingRejectedError(
        'This redemption code has already been redeemed and cannot be used twice.',
        'CODE_ALREADY_REDEEMED',
        400
      );
    }
    if (codeData.expiresAt && Date.now() > Date.parse(String(codeData.expiresAt))) {
      throw new LicensingRejectedError('This redemption code has expired.', 'CODE_EXPIRED', 400);
    }

    const creditsToAdd = Math.floor(Number(codeData.credits || 0));
    if (!Number.isFinite(creditsToAdd) || creditsToAdd <= 0) {
      throw new LicensingRejectedError(
        'Redemption code has invalid credit allocation.',
        'INVALID_CODE_CREDITS',
        400
      );
    }

    const plan = String(codeData.plan || 'Starter Lifetime');
    const partner = String(codeData.partner || 'DealMirror');
    const nowIso = new Date().toISOString();
    const ts = serverTimestampOrIso();

    const userData = userSnap.exists ? userSnap.data()! : undefined;
    const currentWallet =
      userData && typeof userData.credits === 'number' && !Number.isNaN(userData.credits)
        ? Math.max(0, Math.floor(userData.credits))
        : 0;
    const newBalance = currentWallet + creditsToAdd;

    const ledger = cloneLedger(
      uid,
      userSnap.exists ? currentWallet : null,
      ledgerSnap.exists ? ledgerSnap.data() : undefined,
      nowIso
    );
    ledger.grants.push({
      grantId: `grant_dealmirror_${normalizedCode}_${crypto.randomBytes(3).toString('hex')}`,
      source: 'dealmirror',
      initialAmount: creditsToAdd,
      unspentAmount: creditsToAdd,
      status: 'active',
      grantedAt: nowIso,
      updatedAt: nowIso,
      metadata: { partner, plan, code: normalizedCode },
    });
    ledger.totalWalletBalance = newBalance;
    ledger.updatedAt = nowIso;

    const txId = `tx_dm_${Date.now()}_${crypto.randomBytes(5).toString('hex')}`;
    const historyRef = db.collection('redemptionHistory').doc(txId);
    const txRef = userRef.collection('credit_transactions').doc(txId);

    const nextTimesRedeemed = timesRedeemed + 1;
    const redeemedBy = Array.isArray(codeData.redeemedBy) ? [...codeData.redeemedBy] : [];
    if (!redeemedBy.includes(uid)) redeemedBy.push(uid);

    // WRITE PHASE
    tx.set(
      codeRef,
      {
        status: nextTimesRedeemed >= maxRedemptions ? 'used' : 'unused',
        timesRedeemed: nextTimesRedeemed,
        redeemedAt: nowIso,
        redeemedBy,
      },
      { merge: true }
    );

    tx.set(historyRef, {
      id: txId,
      userId: uid,
      email: params.email || null,
      partner,
      plan,
      creditsAdded: creditsToAdd,
      code: normalizedCode,
      redeemedAt: nowIso,
    });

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
        plan,
        isPro: true,
        redeemedCodes: Array.isArray(userData?.redeemedCodes)
          ? Array.from(new Set([...userData.redeemedCodes, normalizedCode]))
          : [normalizedCode],
        updatedAt: ts,
      },
      { merge: true }
    );

    tx.set(txRef, {
      transactionId: txId,
      uid,
      type: 'grant',
      amount: creditsToAdd,
      signedDelta: creditsToAdd,
      balanceBefore: currentWallet,
      balanceAfter: newBalance,
      source: 'dealmirror',
      operationKey: null,
      referenceId: normalizedCode,
      idempotencyKey: `dealmirror_redeem:${normalizedCode}`,
      description: `Redeemed ${partner} voucher (${plan})`,
      status: 'completed',
      createdAt: ts,
    });

    return {
      success: true as const,
      balance: newBalance,
      creditsGranted: creditsToAdd,
      code: normalizedCode,
      plan,
      partner,
    };
  });
}
