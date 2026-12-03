export type AppSumoTier = 'Tier 1' | 'Tier 2' | 'Tier 3' | 'None';

export const CANONICAL_APPSUMO_REDIRECT_URI = 'https://novacontentai.app/appsumo/callback';

/**
 * Normalizes the user's AppSumo tier from Firestore profile data
 * into one of: 'Tier 1' | 'Tier 2' | 'Tier 3' | 'None'.
 */
export function normalizeAppSumoTier(raw: unknown): AppSumoTier {
  if (raw === null || raw === undefined) return 'None';
  if (typeof raw === 'number') {
    if (raw === 1) return 'Tier 1';
    if (raw === 2) return 'Tier 2';
    if (raw === 3) return 'Tier 3';
    return 'None';
  }
  const str = String(raw).trim().toLowerCase();
  if (!str || str === 'none' || str === '0' || str === 'false') return 'None';
  if (str === '1' || str === 'tier 1' || str === 'tier_1' || str === 'tier1') return 'Tier 1';
  if (str === '2' || str === 'tier 2' || str === 'tier_2' || str === 'tier2') return 'Tier 2';
  if (str === '3' || str === 'tier 3' || str === 'tier_3' || str === 'tier3') return 'Tier 3';
  if (str.includes('tier 1') || str.includes('tier1')) return 'Tier 1';
  if (str.includes('tier 2') || str.includes('tier2')) return 'Tier 2';
  if (str.includes('tier 3') || str.includes('tier3')) return 'Tier 3';
  return 'None';
}

/**
 * Resolves the canonical OAuth redirect URI so frontend authorize, callback exchange,
 * and AppSumo Partner Portal configuration always match byte-for-byte.
 */
export function getAppSumoRedirectUri(): string {
  const configured = (import.meta.env.VITE_APPSUMO_REDIRECT_URI || '').trim();
  if (configured) return configured;

  if (typeof window !== 'undefined') {
    const host = window.location.hostname.toLowerCase();
    if (host === 'novacontentai.app' || host === 'www.novacontentai.app') {
      return CANONICAL_APPSUMO_REDIRECT_URI;
    }
    return `${window.location.origin}/appsumo/callback`;
  }
  return CANONICAL_APPSUMO_REDIRECT_URI;
}

/**
 * Returns the backend base URL (empty string for same-origin Express + Vite hosting).
 */
export function getAppSumoBackendBaseUrl(): string {
  return (import.meta.env.VITE_BACKEND_URL || '').trim().replace(/\/+$/, '');
}

/**
 * Builds the AppSumo OpenID OAuth authorization URL strictly using
 * browser-compatible Vite environment variables (import.meta.env).
 */
export function getAppSumoAuthorizeUrl(): string {
  const clientId = (import.meta.env.VITE_APPSUMO_CLIENT_ID || '075808332472').trim();
  const redirectUri = encodeURIComponent(getAppSumoRedirectUri());
  return `https://appsumo.com/openid/authorize?client_id=${encodeURIComponent(clientId)}&redirect_uri=${redirectUri}&response_type=code`;
}

/**
 * Redirects the browser to AppSumo's OpenID authorization endpoint.
 */
export function redirectToAppSumoAuthorize(): void {
  window.location.href = getAppSumoAuthorizeUrl();
}
