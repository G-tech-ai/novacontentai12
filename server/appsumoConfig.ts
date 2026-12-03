/**
 * Server-only configuration accessor for AppSumo integration credentials.
 * Accessible exclusively by trusted backend code; never exposed to browser bundles.
 */

import { 
  getAppSumoCredentials, 
  isAppSumoProductionReady, 
  maskSecret, 
  maskLicenseKey,
  logCredentialStatus,
  AppSumoCredentials 
} from './appsumoSecretManager';

export { maskSecret, maskLicenseKey };
export type { AppSumoCredentials };

export function getAppSumoApiKey(): string | undefined {
  return getAppSumoCredentials().apiKey;
}

export function isAppSumoApiKeyConfigured(): boolean {
  return Boolean(getAppSumoApiKey());
}

export function getAppSumoOAuthCredentials(): { clientId?: string; clientSecret?: string; redirectUri?: string } {
  const creds = getAppSumoCredentials();
  return {
    clientId: creds.clientId,
    clientSecret: creds.clientSecret,
    redirectUri: creds.redirectUri
  };
}

/**
 * Validates presence at startup without crashing or revealing secret values.
 */
export function checkAppSumoConfigStatus(): { configured: boolean; productionReady: boolean } {
  const status = logCredentialStatus();
  return {
    configured: status.hasApiKey,
    productionReady: status.ready
  };
}
