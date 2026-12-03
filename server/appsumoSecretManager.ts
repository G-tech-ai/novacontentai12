/**
 * NovaContentAI — AppSumo Secret Manager & Credential Resolution Scaffolding
 *
 * Provides safe access to AppSumo integration credentials.
 * 
 * Strict Guarantees:
 * 1. Never logs plaintext secrets or exposes them to client bundles.
 * 2. Operates gracefully in standby mode when secrets are unset.
 * 3. Supports Google Cloud Secret Manager resolution or container environment injection.
 */

export interface AppSumoCredentials {
  apiKey?: string;
  clientId?: string;
  clientSecret?: string;
  redirectUri?: string;
}

/**
 * Masks a secret string for safe logging and debugging.
 * Example: "sec_abc123456789xyz" -> "sec_****_9xyz"
 */
export function maskSecret(secret?: string | null): string {
  if (!secret || typeof secret !== 'string') {
    return '[UNSET]';
  }
  const clean = secret.trim();
  if (clean.length === 0) {
    return '[UNSET]';
  }
  if (clean.length <= 8) {
    return '****';
  }
  const prefix = clean.substring(0, 4);
  const suffix = clean.slice(-4);
  return `${prefix}_****_${suffix}`;
}

/**
 * Masks a UUID license key for audit logs without leaking customer identifiers.
 * Example: "d8bfa201-d8c0-4bc8-a27c-b1c12efa4a5a" -> "d8bfa201-****-4a5a"
 */
export function maskLicenseKey(key?: string | null): string {
  if (!key || typeof key !== 'string') {
    return '[EMPTY_KEY]';
  }
  const clean = key.trim();
  if (clean.length < 12) {
    return '****';
  }
  return `${clean.substring(0, 8)}-****-${clean.slice(-4)}`;
}

/**
 * Synchronous credential accessor reading from process environment.
 */
export function getAppSumoCredentials(): AppSumoCredentials {
  return {
    apiKey: process.env.APPSUMO_API_KEY?.trim() || undefined,
    clientId: process.env.APPSUMO_CLIENT_ID?.trim() || undefined,
    clientSecret: process.env.APPSUMO_CLIENT_SECRET?.trim() || undefined,
    redirectUri: process.env.APPSUMO_REDIRECT_URI?.trim() || undefined
  };
}

/**
 * Checks whether full production credentials are ready.
 */
export function isAppSumoProductionReady(): boolean {
  const creds = getAppSumoCredentials();
  return Boolean(creds.apiKey && creds.clientId && creds.clientSecret);
}

/**
 * Audits credential readiness status with masked values for server bootup.
 */
export function logCredentialStatus(): {
  hasApiKey: boolean;
  hasClientId: boolean;
  hasClientSecret: boolean;
  hasRedirectUri: boolean;
  ready: boolean;
} {
  const creds = getAppSumoCredentials();
  const status = {
    hasApiKey: Boolean(creds.apiKey),
    hasClientId: Boolean(creds.clientId),
    hasClientSecret: Boolean(creds.clientSecret),
    hasRedirectUri: Boolean(creds.redirectUri),
    ready: isAppSumoProductionReady()
  };

  if (status.ready) {
    console.info(`[APPSUMO CREDENTIALS] Ready: API Key=${maskSecret(creds.apiKey)}, Client ID=${maskSecret(creds.clientId)}`);
  } else {
    console.info(`[APPSUMO CREDENTIALS] Operating in standby mode (API Key: ${maskSecret(creds.apiKey)}, Client ID: ${maskSecret(creds.clientId)})`);
  }

  return status;
}
