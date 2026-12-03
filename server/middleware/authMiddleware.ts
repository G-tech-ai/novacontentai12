import fs from 'fs';
import path from 'path';
import type { NextFunction, Request, Response } from 'express';
import admin from 'firebase-admin';
import { getAuth, type Auth, type DecodedIdToken } from 'firebase-admin/auth';

export interface AuthenticatedIdentity {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  claims: DecodedIdToken;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthenticatedIdentity;
    }
  }
}

export type IdTokenVerifier = (token: string) => Promise<DecodedIdToken>;

export interface AuthMiddlewareOptions {
  verifyIdToken?: IdTokenVerifier;
  getAdminEmails?: () => string | undefined;
}

interface FirebaseAppletConfig {
  projectId?: string;
}

const CONFIG_PATH = path.resolve(process.cwd(), 'firebase-applet-config.json');
const PLACEHOLDER_PROJECT_IDS = new Set([
  '',
  'missing-project-id',
  'remixed-project-id',
  'your-project-id'
]);

function readProjectIdFromAppletConfig(): string | undefined {
  try {
    if (!fs.existsSync(CONFIG_PATH)) return undefined;
    const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
    const parsed = JSON.parse(raw) as FirebaseAppletConfig;
    const projectId = typeof parsed?.projectId === 'string' ? parsed.projectId.trim() : '';
    return projectId && !PLACEHOLDER_PROJECT_IDS.has(projectId) ? projectId : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Reuses the existing default Firebase Admin app initialized by server.ts whenever available.
 * If called before server initialization (e.g., isolated middleware unit tests), initializes
 * a single default app without requiring Firestore IAM permissions.
 * Fails securely (throws) if configuration is missing or invalid.
 */
export function getFirebaseAdminAuth(): Auth {
  if (admin.apps.length > 0) {
    return getAuth(admin.app());
  }

  let credential: admin.credential.Credential | undefined;
  let serviceAccountProjectId: string | undefined;

  const rawServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (rawServiceAccount) {
    let parsedSa: admin.ServiceAccount & { project_id?: string };
    try {
      parsedSa = JSON.parse(rawServiceAccount) as admin.ServiceAccount & { project_id?: string };
    } catch {
      throw new Error('FIREBASE_SERVICE_ACCOUNT is configured but contains invalid JSON.');
    }
    credential = admin.credential.cert(parsedSa);
    serviceAccountProjectId =
      typeof parsedSa.project_id === 'string' ? parsedSa.project_id.trim() : undefined;
  }

  const envProjectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const gcpProjectId = process.env.GOOGLE_CLOUD_PROJECT?.trim();
  const configProjectId = readProjectIdFromAppletConfig();

  const resolvedProjectId =
    serviceAccountProjectId || envProjectId || configProjectId || gcpProjectId || '';

  if (!resolvedProjectId || PLACEHOLDER_PROJECT_IDS.has(resolvedProjectId)) {
    throw new Error('Firebase project ID is not configured; refusing to initialize auth verifier.');
  }

  const options: admin.AppOptions = { projectId: resolvedProjectId };
  if (credential) {
    options.credential = credential;
  }

  const app = admin.initializeApp(options);
  return getAuth(app);
}

/**
 * Verifies a Firebase ID token using verifyIdToken(token) without checkRevoked: true,
 * which requires no GCP IAM permissions and validates signature, expiry, issuer, and audience.
 */
export async function verifyFirebaseIdToken(token: string): Promise<DecodedIdToken> {
  const auth = getFirebaseAdminAuth();
  return auth.verifyIdToken(token);
}

type BearerExtractionResult =
  | { state: 'missing' }
  | { state: 'invalid_format' }
  | { state: 'present'; token: string };

function extractBearerToken(req: Request): BearerExtractionResult {
  const rawHeader = req.headers.authorization;
  if (rawHeader === undefined) {
    return { state: 'missing' };
  }
  if (typeof rawHeader !== 'string') {
    return { state: 'invalid_format' };
  }

  const trimmed = rawHeader.trim();
  if (!trimmed) {
    return { state: 'invalid_format' };
  }

  const spaceIdx = trimmed.search(/\s/);
  if (spaceIdx === -1) {
    return { state: 'invalid_format' };
  }

  const scheme = trimmed.slice(0, spaceIdx);
  const token = trimmed.slice(spaceIdx).trim();

  if (scheme.toLowerCase() !== 'bearer' || !token || /\s/.test(token)) {
    return { state: 'invalid_format' };
  }

  return { state: 'present', token };
}

function buildAuthenticatedIdentity(decoded: DecodedIdToken): AuthenticatedIdentity | null {
  if (!decoded || typeof decoded.uid !== 'string' || decoded.uid.trim().length === 0) {
    return null;
  }
  const normalizedEmail =
    typeof decoded.email === 'string' && decoded.email.trim().length > 0
      ? decoded.email.trim().toLowerCase()
      : null;

  return {
    uid: decoded.uid.trim(),
    email: normalizedEmail,
    emailVerified: decoded.email_verified === true,
    claims: decoded
  };
}

function parseAdminAllowlist(rawAllowlist?: string): Set<string> {
  if (!rawAllowlist || typeof rawAllowlist !== 'string') {
    return new Set();
  }
  return new Set(
    rawAllowlist
      .split(',')
      .map((entry) => entry.trim().toLowerCase())
      .filter((entry) => entry.length > 0 && entry.includes('@'))
  );
}

export function createAuthMiddleware(options: AuthMiddlewareOptions = {}) {
  const verifyIdToken = options.verifyIdToken ?? verifyFirebaseIdToken;
  const getAdminEmails = options.getAdminEmails ?? (() => process.env.ADMIN_EMAILS);

  const requireAuth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    delete req.auth;

    const extracted = extractBearerToken(req);
    if (extracted.state === 'missing') {
      res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'Authentication required. Provide an Authorization: Bearer <token> header.'
      });
      return;
    }

    if (extracted.state === 'invalid_format') {
      res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'Malformed Authorization header. Expected Bearer <Firebase ID token>.'
      });
      return;
    }

    try {
      const decoded = await verifyIdToken(extracted.token);
      const identity = buildAuthenticatedIdentity(decoded);
      if (!identity) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Invalid authentication token claims.'
        });
        return;
      }
      req.auth = identity;
      next();
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      if (
        errMsg.includes('not configured') ||
        errMsg.includes('FIREBASE_SERVICE_ACCOUNT')
      ) {
        res.status(503).json({
          error: 'AUTH_SERVICE_UNAVAILABLE',
          message: 'Authentication service initialization failed.'
        });
        return;
      }
      res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'Invalid, expired, or unauthorized Firebase ID token.'
      });
    }
  };

  const optionalAuth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    delete req.auth;

    const extracted = extractBearerToken(req);
    if (extracted.state === 'missing') {
      next();
      return;
    }

    if (extracted.state === 'invalid_format') {
      res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'Malformed Authorization header. Expected Bearer <Firebase ID token>.'
      });
      return;
    }

    try {
      const decoded = await verifyIdToken(extracted.token);
      const identity = buildAuthenticatedIdentity(decoded);
      if (!identity) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Invalid authentication token claims.'
        });
        return;
      }
      req.auth = identity;
      next();
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : String(err);
      if (
        errMsg.includes('not configured') ||
        errMsg.includes('FIREBASE_SERVICE_ACCOUNT')
      ) {
        res.status(503).json({
          error: 'AUTH_SERVICE_UNAVAILABLE',
          message: 'Authentication service initialization failed.'
        });
        return;
      }
      res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'Invalid or expired supplied Firebase ID token.'
      });
    }
  };

  const requireAdmin = (req: Request, res: Response, next: NextFunction): void => {
    const auth = req.auth;
    if (!auth) {
      res.status(403).json({
        error: 'FORBIDDEN',
        message: 'Administrator privileges required.'
      });
      return;
    }

    if (!auth.emailVerified) {
      res.status(403).json({
        error: 'FORBIDDEN',
        message: 'Verified email address required for administrator access.'
      });
      return;
    }

    const hasAdminClaim = auth.claims.admin === true;
    const allowlist = parseAdminAllowlist(getAdminEmails());
    const isAllowlisted = Boolean(auth.email && allowlist.has(auth.email));

    if (!hasAdminClaim && !isAllowlisted) {
      res.status(403).json({
        error: 'FORBIDDEN',
        message: 'Administrator privileges required.'
      });
      return;
    }

    next();
  };

  return {
    requireAuth,
    optionalAuth,
    requireAdmin
  };
}

const defaultAuthMiddleware = createAuthMiddleware();

export const requireAuth = defaultAuthMiddleware.requireAuth;
export const optionalAuth = defaultAuthMiddleware.optionalAuth;
export const requireAdmin = defaultAuthMiddleware.requireAdmin;
