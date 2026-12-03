import express, { type Request, type Response, type Router } from 'express';
import {
  createAuthMiddleware,
  type AuthMiddlewareOptions
} from '../middleware/authMiddleware.js';
import {
  CustomerPersistenceService,
  PayloadTooLargeError,
  PersistenceForbiddenError,
  PersistenceNotFoundError,
  PersistenceUnavailableError,
  PersistenceValidationError,
  VersionConflictError,
  isCustomerCollectionName
} from '../services/customerPersistenceService.js';

export interface HardenedPersistenceRouterOptions {
  persistenceService: CustomerPersistenceService;
  authOptions?: AuthMiddlewareOptions;
}

function getAuthenticatedUid(req: Request): string | null {
  return req.auth?.uid ?? null;
}

function detectUidSpoofing(req: Request, authUid: string): string | null {
  const headerUserId = req.headers['x-user-id'];
  if (typeof headerUserId === 'string' && headerUserId.trim() && headerUserId.trim() !== authUid) {
    return 'Header "x-user-id" does not match authenticated user.';
  }

  for (const key of ['userId', 'uid', 'ownerUid'] as const) {
    const qVal = req.query[key];
    if (typeof qVal === 'string' && qVal.trim() && qVal.trim() !== authUid) {
      return `Query parameter "${key}" does not match authenticated user.`;
    }
  }

  if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
    const bodyObj = req.body as Record<string, unknown>;
    for (const key of ['userId', 'uid', 'ownerUid'] as const) {
      const bVal = bodyObj[key];
      if (typeof bVal === 'string' && bVal.trim() && bVal.trim() !== authUid) {
        return `Request body field "${key}" does not match authenticated user.`;
      }
    }
  }

  return null;
}

function sendPersistenceError(res: Response, err: unknown): void {
  if (err instanceof PersistenceValidationError) {
    res.status(err.statusCode).json({ error: err.code, message: err.message });
    return;
  }
  if (err instanceof PersistenceForbiddenError) {
    res.status(err.statusCode).json({ error: err.code, message: err.message });
    return;
  }
  if (err instanceof PersistenceNotFoundError) {
    res.status(err.statusCode).json({ error: err.code, message: err.message });
    return;
  }
  if (err instanceof VersionConflictError) {
    res.status(err.statusCode).json({
      error: err.code,
      message: err.message,
      expectedVersion: err.expectedVersion,
      currentVersion: err.currentVersion
    });
    return;
  }
  if (err instanceof PayloadTooLargeError) {
    res.status(err.statusCode).json({ error: err.code, message: err.message });
    return;
  }
  if (err instanceof PersistenceUnavailableError) {
    res.status(err.statusCode).json({ error: err.code, message: err.message });
    return;
  }

  res.status(500).json({
    error: 'INTERNAL_ERROR',
    message: 'Unexpected persistence error.'
  });
}

function parseExpectedVersion(raw: unknown): number | undefined {
  if (raw === undefined || raw === null || raw === '') {
    return undefined;
  }
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 0) {
    throw new PersistenceValidationError('expectedVersion must be a non-negative integer.');
  }
  return num;
}

function extractParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

/**
 * Isolated Phase 4 hardened persistence router.
 * NOTE: Intentionally NOT mounted in server.ts until production Cloud Firestore Admin SDK IAM
 * (`roles/datastore.user`) is verified.
 */
export function createHardenedPersistenceRouter(
  options: HardenedPersistenceRouterOptions
): Router {
  const router = express.Router();
  const { persistenceService, authOptions } = options;
  const { requireAuth } = createAuthMiddleware(authOptions);

  router.use(requireAuth);

  // Enforce strict anti-spoofing before every handler
  router.use((req, res, next) => {
    const uid = getAuthenticatedUid(req);
    if (!uid) {
      res.status(401).json({ error: 'UNAUTHORIZED', message: 'Authentication required.' });
      return;
    }

    const spoofReason = detectUidSpoofing(req, uid);
    if (spoofReason) {
      res.status(403).json({ error: 'FORBIDDEN', message: spoofReason });
      return;
    }

    next();
  });

  // LIST owner-scoped records with bounded pagination (max 50)
  router.get('/v1/persistence/:collection', async (req: Request, res: Response) => {
    try {
      const uid = getAuthenticatedUid(req)!;
      const collection = extractParam(req.params.collection);
      if (!isCustomerCollectionName(collection)) {
        res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: `Unsupported collection "${collection}".`
        });
        return;
      }

      let limit: number | undefined;
      if (req.query.limit !== undefined) {
        const parsedLimit = Number(req.query.limit);
        if (!Number.isInteger(parsedLimit)) {
          throw new PersistenceValidationError('Query parameter "limit" must be an integer.');
        }
        limit = parsedLimit;
      }

      const cursor = typeof req.query.cursor === 'string' ? req.query.cursor : undefined;
      const page = await persistenceService.listRecords(collection, uid, { limit, cursor });
      res.status(200).json({ success: true, collection, ...page });
    } catch (err) {
      sendPersistenceError(res, err);
    }
  });

  // GET single owner-scoped record
  router.get('/v1/persistence/:collection/:id', async (req: Request, res: Response) => {
    try {
      const uid = getAuthenticatedUid(req)!;
      const collection = extractParam(req.params.collection);
      const id = extractParam(req.params.id);
      const record = await persistenceService.getRecord(collection, uid, id);
      res.status(200).json({ success: true, record });
    } catch (err) {
      sendPersistenceError(res, err);
    }
  });

  // CREATE record (idempotent via x-idempotency-key or body.idempotencyKey)
  router.post('/v1/persistence/:collection', async (req: Request, res: Response) => {
    try {
      const uid = getAuthenticatedUid(req)!;
      const collection = extractParam(req.params.collection);
      const body = (req.body ?? {}) as Record<string, unknown>;
      const headerIdem = req.headers['x-idempotency-key'];
      const idempotencyKey =
        typeof headerIdem === 'string' && headerIdem.trim()
          ? headerIdem.trim()
          : typeof body.idempotencyKey === 'string'
            ? body.idempotencyKey
            : undefined;

      const id = typeof body.id === 'string' ? body.id : undefined;
      const data = body.data as Record<string, unknown>;

      const { record, created } = await persistenceService.createRecord(collection, uid, {
        id,
        idempotencyKey,
        data
      });

      res.status(created ? 201 : 200).json({ success: true, created, record });
    } catch (err) {
      sendPersistenceError(res, err);
    }
  });

  // UPSERT or replace record with optional optimistic concurrency check
  router.put('/v1/persistence/:collection/:id', async (req: Request, res: Response) => {
    try {
      const uid = getAuthenticatedUid(req)!;
      const collection = extractParam(req.params.collection);
      const id = extractParam(req.params.id);
      const body = (req.body ?? {}) as Record<string, unknown>;

      const expectedVersion = parseExpectedVersion(body.expectedVersion);
      const merge = body.merge === true;
      const data = body.data as Record<string, unknown>;

      const { record, created } = await persistenceService.upsertRecord(collection, uid, id, {
        data,
        expectedVersion,
        merge
      });

      res.status(created ? 201 : 200).json({ success: true, created, record });
    } catch (err) {
      sendPersistenceError(res, err);
    }
  });

  // PATCH existing record with optional optimistic concurrency check
  router.patch('/v1/persistence/:collection/:id', async (req: Request, res: Response) => {
    try {
      const uid = getAuthenticatedUid(req)!;
      const collection = extractParam(req.params.collection);
      const id = extractParam(req.params.id);
      const body = (req.body ?? {}) as Record<string, unknown>;

      const expectedVersion = parseExpectedVersion(body.expectedVersion);
      const data = body.data as Record<string, unknown>;

      const record = await persistenceService.updateRecord(collection, uid, id, {
        data,
        expectedVersion,
        merge: true
      });

      res.status(200).json({ success: true, record });
    } catch (err) {
      sendPersistenceError(res, err);
    }
  });

  // DELETE owner-scoped record
  router.delete('/v1/persistence/:collection/:id', async (req: Request, res: Response) => {
    try {
      const uid = getAuthenticatedUid(req)!;
      const collection = extractParam(req.params.collection);
      const id = extractParam(req.params.id);
      const result = await persistenceService.deleteRecord(collection, uid, id);
      res.status(200).json({ success: true, ...result });
    } catch (err) {
      sendPersistenceError(res, err);
    }
  });

  return router;
}
