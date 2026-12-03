import crypto from 'crypto';
import type { Firestore } from 'firebase-admin/firestore';

export const CUSTOMER_PERSISTENCE_COLLECTIONS = [
  'projects',
  'conversations',
  'campaigns',
  'copywriting_items',
  'leads',
  'crm_deals',
  'brand_kits',
  'brand_assets',
  'websites',
  'published_websites',
  'funnels',
  'webinars',
  'store_configs',
  'store_products',
  'store_orders',
  'email_configs',
  'email_dispatch_logs'
] as const;

export type CustomerCollectionName = (typeof CUSTOMER_PERSISTENCE_COLLECTIONS)[number];

const COLLECTION_SET = new Set<string>(CUSTOMER_PERSISTENCE_COLLECTIONS);

export const DEFAULT_PAGE_LIMIT = 20;
export const MAX_PAGE_LIMIT = 50;
export const MAX_INLINE_MEDIA_BYTES = 512 * 1024; // 512 KiB — require Cloud Storage for larger blobs
export const MAX_DOCUMENT_PAYLOAD_BYTES = 850 * 1024; // Safety margin below Firestore's 1 MiB limit
export const MASKED_SECRET_PLACEHOLDER = '••••••••';

const DOC_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

export interface PersistedRecord<TData extends Record<string, unknown> = Record<string, unknown>> {
  id: string;
  userId: string;
  collection: CustomerCollectionName;
  version: number;
  idempotencyKey?: string;
  createdAt: string;
  updatedAt: string;
  data: TData;
}

export interface ListOptions {
  limit?: number;
  cursor?: string;
}

export interface PaginatedResult<TData extends Record<string, unknown> = Record<string, unknown>> {
  items: Array<PersistedRecord<TData>>;
  nextCursor: string | null;
  hasMore: boolean;
  limit: number;
}

export interface CreateRecordInput<TData extends Record<string, unknown> = Record<string, unknown>> {
  id?: string;
  idempotencyKey?: string;
  data: TData;
}

export interface UpdateRecordInput<TData extends Record<string, unknown> = Record<string, unknown>> {
  data: TData;
  expectedVersion?: number;
  merge?: boolean;
}

export class PersistenceValidationError extends Error {
  readonly statusCode = 400;
  readonly code = 'VALIDATION_ERROR';
  constructor(message: string) {
    super(message);
    this.name = 'PersistenceValidationError';
  }
}

export class PersistenceForbiddenError extends Error {
  readonly statusCode = 403;
  readonly code = 'FORBIDDEN';
  constructor(message: string) {
    super(message);
    this.name = 'PersistenceForbiddenError';
  }
}

export class PersistenceNotFoundError extends Error {
  readonly statusCode = 404;
  readonly code = 'NOT_FOUND';
  constructor(message: string) {
    super(message);
    this.name = 'PersistenceNotFoundError';
  }
}

export class VersionConflictError extends Error {
  readonly statusCode = 409;
  readonly code = 'VERSION_CONFLICT';
  readonly currentVersion: number;
  readonly expectedVersion: number;
  constructor(expectedVersion: number, currentVersion: number) {
    super(
      `Document version conflict: expected version ${expectedVersion}, but current version is ${currentVersion}.`
    );
    this.name = 'VersionConflictError';
    this.expectedVersion = expectedVersion;
    this.currentVersion = currentVersion;
  }
}

export class PayloadTooLargeError extends Error {
  readonly statusCode = 413;
  readonly code = 'PAYLOAD_TOO_LARGE';
  constructor(message: string) {
    super(message);
    this.name = 'PayloadTooLargeError';
  }
}

export class PersistenceUnavailableError extends Error {
  readonly statusCode = 503;
  readonly code = 'PERSISTENCE_UNAVAILABLE';
  readonly causeCode?: string | number;
  constructor(message: string, causeCode?: string | number) {
    super(message);
    this.name = 'PersistenceUnavailableError';
    this.causeCode = causeCode;
  }
}

export interface StoredDocumentEnvelope {
  id: string;
  userId: string;
  version: number;
  idempotencyKey?: string;
  createdAt: string;
  updatedAt: string;
  data: Record<string, unknown>;
}

export interface PersistenceStoreTransaction {
  get(collection: CustomerCollectionName, docId: string): Promise<StoredDocumentEnvelope | null>;
  set(collection: CustomerCollectionName, docId: string, doc: StoredDocumentEnvelope): Promise<void>;
  delete(collection: CustomerCollectionName, docId: string): Promise<void>;
}

export interface PersistenceStoreAdapter {
  get(collection: CustomerCollectionName, docId: string): Promise<StoredDocumentEnvelope | null>;
  findByIdempotencyKey(
    collection: CustomerCollectionName,
    userId: string,
    idempotencyKey: string
  ): Promise<StoredDocumentEnvelope | null>;
  listByUser(
    collection: CustomerCollectionName,
    userId: string,
    limit: number,
    cursor?: string
  ): Promise<{ items: StoredDocumentEnvelope[]; nextCursor: string | null; hasMore: boolean }>;
  runTransaction<T>(fn: (tx: PersistenceStoreTransaction) => Promise<T>): Promise<T>;
}

export function isCustomerCollectionName(value: string): value is CustomerCollectionName {
  return COLLECTION_SET.has(value);
}

function assertValidCollection(collection: string): CustomerCollectionName {
  if (!isCustomerCollectionName(collection)) {
    throw new PersistenceValidationError(`Unsupported persistence collection: "${collection}".`);
  }
  return collection;
}

function assertValidUid(uid: string): string {
  const trimmed = typeof uid === 'string' ? uid.trim() : '';
  if (!trimmed || trimmed.length > 128) {
    throw new PersistenceValidationError('Authenticated user ID is missing or invalid.');
  }
  return trimmed;
}

function assertValidDocId(docId: string): string {
  const trimmed = typeof docId === 'string' ? docId.trim() : '';
  if (!DOC_ID_PATTERN.test(trimmed)) {
    throw new PersistenceValidationError(
      'Invalid document ID. Must be 1–128 alphanumeric, underscore, or hyphen characters.'
    );
  }
  return trimmed;
}

function assertPlainObject(value: unknown, label = 'data'): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new PersistenceValidationError(`Field "${label}" must be a plain JSON object.`);
  }
  return value as Record<string, unknown>;
}

function inspectInlineMediaAndSize(payload: Record<string, unknown>): void {
  const stack: Array<{ path: string; value: unknown }> = [{ path: 'data', value: payload }];
  while (stack.length > 0) {
    const current = stack.pop()!;
    const val = current.value;
    if (typeof val === 'string') {
      const byteLen = Buffer.byteLength(val, 'utf8');
      if (val.startsWith('data:') && byteLen > MAX_INLINE_MEDIA_BYTES) {
        throw new PayloadTooLargeError(
          `Inline media payload at "${current.path}" (${byteLen} bytes) exceeds ${MAX_INLINE_MEDIA_BYTES} bytes. Upload binary assets to Cloud Storage and persist the storagePath reference instead.`
        );
      }
      if (byteLen > MAX_INLINE_MEDIA_BYTES) {
        throw new PayloadTooLargeError(
          `String value at "${current.path}" (${byteLen} bytes) exceeds ${MAX_INLINE_MEDIA_BYTES} bytes. Store large blobs in Cloud Storage and save a reference.`
        );
      }
    } else if (Array.isArray(val)) {
      for (let i = 0; i < val.length; i += 1) {
        stack.push({ path: `${current.path}[${i}]`, value: val[i] });
      }
    } else if (val && typeof val === 'object') {
      for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
        stack.push({ path: `${current.path}.${k}`, value: v });
      }
    }
  }

  let serializedBytes = 0;
  try {
    serializedBytes = Buffer.byteLength(JSON.stringify(payload), 'utf8');
  } catch {
    throw new PersistenceValidationError('Payload is not JSON-serializable.');
  }

  if (serializedBytes > MAX_DOCUMENT_PAYLOAD_BYTES) {
    throw new PayloadTooLargeError(
      `Document payload (${serializedBytes} bytes) exceeds safe Firestore document limit (${MAX_DOCUMENT_PAYLOAD_BYTES} bytes).`
    );
  }
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function sanitizeOwnedPayload(
  collection: CustomerCollectionName,
  payload: Record<string, unknown>,
  ownerUid: string
): Record<string, unknown> {
  const cloned = deepClone(payload);

  // Reject attempts to overwrite ownership fields inside payload
  for (const field of ['userId', 'ownerUid', 'uid'] as const) {
    if (field in cloned && cloned[field] !== undefined && cloned[field] !== ownerUid) {
      throw new PersistenceForbiddenError(
        `Payload field "${field}" does not match the authenticated user.`
      );
    }
  }

  // Strip envelope-managed metadata keys from inner payload to prevent tampering
  delete cloned.version;
  delete cloned.createdAt;
  delete cloned.updatedAt;
  delete cloned.idempotencyKey;

  // Enforce ownership marker consistently
  if (collection === 'email_configs') {
    const smtp = cloned.smtpConfig;
    if (smtp && typeof smtp === 'object' && !Array.isArray(smtp)) {
      const smtpRecord = smtp as Record<string, unknown>;
      delete smtpRecord.hasPassword;
    }
  }

  return cloned;
}

function preserveMaskedSecrets(
  collection: CustomerCollectionName,
  incoming: Record<string, unknown>,
  existing?: Record<string, unknown>
): Record<string, unknown> {
  if (collection !== 'email_configs' || !existing) {
    return incoming;
  }

  const incomingSmtp = incoming.smtpConfig;
  const existingSmtp = existing.smtpConfig;
  if (
    incomingSmtp &&
    typeof incomingSmtp === 'object' &&
    !Array.isArray(incomingSmtp) &&
    existingSmtp &&
    typeof existingSmtp === 'object' &&
    !Array.isArray(existingSmtp)
  ) {
    const inObj = incomingSmtp as Record<string, unknown>;
    const exObj = existingSmtp as Record<string, unknown>;
    if (
      (inObj.pass === MASKED_SECRET_PLACEHOLDER || inObj.pass === '' || inObj.pass === undefined) &&
      typeof exObj.pass === 'string' &&
      exObj.pass.length > 0
    ) {
      inObj.pass = exObj.pass;
    }
  }

  return incoming;
}

export function maskSensitiveFieldsForResponse<TData extends Record<string, unknown>>(
  collection: CustomerCollectionName,
  data: TData
): TData {
  if (collection !== 'email_configs') {
    return deepClone(data);
  }
  const cloned = deepClone(data) as Record<string, unknown>;
  const smtp = cloned.smtpConfig;
  if (smtp && typeof smtp === 'object' && !Array.isArray(smtp)) {
    const smtpObj = smtp as Record<string, unknown>;
    const hasPass = typeof smtpObj.pass === 'string' && smtpObj.pass.trim().length > 0;
    smtpObj.hasPassword = hasPass;
    smtpObj.pass = hasPass ? MASKED_SECRET_PLACEHOLDER : '';
  }
  return cloned as TData;
}

function classifyBackendError(err: unknown): Error {
  if (
    err instanceof PersistenceValidationError ||
    err instanceof PersistenceForbiddenError ||
    err instanceof PersistenceNotFoundError ||
    err instanceof VersionConflictError ||
    err instanceof PayloadTooLargeError ||
    err instanceof PersistenceUnavailableError
  ) {
    return err;
  }

  const errObj = err as { code?: string | number; message?: string } | null;
  const code = errObj?.code;
  const msg = err instanceof Error ? err.message : String(err);

  if (
    code === 7 ||
    code === 'permission-denied' ||
    code === 'PERMISSION_DENIED' ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('Missing or insufficient permissions')
  ) {
    return new PersistenceUnavailableError(
      'Authoritative Cloud Firestore storage is unavailable due to IAM permission denial. Operation failed closed without local fallback.',
      code ?? 'PERMISSION_DENIED'
    );
  }

  if (
    code === 14 ||
    code === 4 ||
    code === 'unavailable' ||
    code === 'UNAVAILABLE' ||
    code === 'deadline-exceeded' ||
    code === 'DEADLINE_EXCEEDED' ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('DEADLINE_EXCEEDED')
  ) {
    return new PersistenceUnavailableError(
      'Authoritative Cloud Firestore storage is temporarily unavailable. Please retry.',
      code ?? 'UNAVAILABLE'
    );
  }

  return new PersistenceUnavailableError(
    'Authoritative persistence backend failed to complete the operation.',
    code
  );
}

function encodeCursor(updatedAt: string, id: string): string {
  return Buffer.from(JSON.stringify({ updatedAt, id }), 'utf8').toString('base64url');
}

function decodeCursor(cursor: string): { updatedAt: string; id: string } {
  try {
    const raw = Buffer.from(cursor, 'base64url').toString('utf8');
    const parsed = JSON.parse(raw) as { updatedAt?: unknown; id?: unknown };
    if (typeof parsed.updatedAt !== 'string' || typeof parsed.id !== 'string') {
      throw new Error('Malformed cursor fields');
    }
    return { updatedAt: parsed.updatedAt, id: parsed.id };
  } catch {
    throw new PersistenceValidationError('Invalid pagination cursor.');
  }
}

/**
 * Production Cloud Firestore adapter (prepared for activation once Admin SDK IAM is verified).
 * Uses Firestore transactions for atomic version checks and idempotent creation.
 */
export class FirestorePersistenceAdapter implements PersistenceStoreAdapter {
  private readonly db: Firestore;

  constructor(db: Firestore) {
    this.db = db;
  }

  async get(
    collection: CustomerCollectionName,
    docId: string
  ): Promise<StoredDocumentEnvelope | null> {
    try {
      const snap = await this.db.collection(collection).doc(docId).get();
      if (!snap.exists) return null;
      return snap.data() as StoredDocumentEnvelope;
    } catch (err) {
      throw classifyBackendError(err);
    }
  }

  async findByIdempotencyKey(
    collection: CustomerCollectionName,
    userId: string,
    idempotencyKey: string
  ): Promise<StoredDocumentEnvelope | null> {
    try {
      const snap = await this.db
        .collection(collection)
        .where('userId', '==', userId)
        .where('idempotencyKey', '==', idempotencyKey)
        .limit(1)
        .get();
      if (snap.empty) return null;
      return snap.docs[0].data() as StoredDocumentEnvelope;
    } catch (err) {
      throw classifyBackendError(err);
    }
  }

  async listByUser(
    collection: CustomerCollectionName,
    userId: string,
    limit: number,
    cursor?: string
  ): Promise<{ items: StoredDocumentEnvelope[]; nextCursor: string | null; hasMore: boolean }> {
    try {
      let query = this.db
        .collection(collection)
        .where('userId', '==', userId)
        .orderBy('updatedAt', 'desc')
        .orderBy('id', 'desc');

      if (cursor) {
        const decoded = decodeCursor(cursor);
        query = query.startAfter(decoded.updatedAt, decoded.id);
      }

      const snap = await query.limit(limit + 1).get();
      const hasMore = snap.docs.length > limit;
      const pageDocs = hasMore ? snap.docs.slice(0, limit) : snap.docs;
      const items = pageDocs.map((d) => d.data() as StoredDocumentEnvelope);
      const last = items[items.length - 1];
      const nextCursor = hasMore && last ? encodeCursor(last.updatedAt, last.id) : null;

      return { items, nextCursor, hasMore };
    } catch (err) {
      throw classifyBackendError(err);
    }
  }

  async runTransaction<T>(fn: (tx: PersistenceStoreTransaction) => Promise<T>): Promise<T> {
    try {
      return await this.db.runTransaction(async (fsTx) => {
        const txAdapter: PersistenceStoreTransaction = {
          get: async (collection, docId) => {
            const snap = await fsTx.get(this.db.collection(collection).doc(docId));
            return snap.exists ? (snap.data() as StoredDocumentEnvelope) : null;
          },
          set: async (collection, docId, doc) => {
            fsTx.set(this.db.collection(collection).doc(docId), doc);
          },
          delete: async (collection, docId) => {
            fsTx.delete(this.db.collection(collection).doc(docId));
          }
        };
        return fn(txAdapter);
      });
    } catch (err) {
      throw classifyBackendError(err);
    }
  }
}

/**
 * Isolated ACID in-memory store adapter for unit/integration verification and multi-instance
 * simulation without touching production Firestore or local JSON files.
 */
export class InMemoryTransactionalStoreAdapter implements PersistenceStoreAdapter {
  private readonly store = new Map<string, Map<string, StoredDocumentEnvelope>>();
  private injectedFailure: { code: string | number; message: string } | null = null;

  setFault(fault: { code: string | number; message: string } | null): void {
    this.injectedFailure = fault;
  }

  private assertHealthy(): void {
    if (this.injectedFailure) {
      const err = new Error(this.injectedFailure.message) as Error & { code?: string | number };
      err.code = this.injectedFailure.code;
      throw classifyBackendError(err);
    }
  }

  private getBucket(collection: CustomerCollectionName): Map<string, StoredDocumentEnvelope> {
    let bucket = this.store.get(collection);
    if (!bucket) {
      bucket = new Map();
      this.store.set(collection, bucket);
    }
    return bucket;
  }

  async get(
    collection: CustomerCollectionName,
    docId: string
  ): Promise<StoredDocumentEnvelope | null> {
    this.assertHealthy();
    const doc = this.getBucket(collection).get(docId);
    return doc ? deepClone(doc) : null;
  }

  async findByIdempotencyKey(
    collection: CustomerCollectionName,
    userId: string,
    idempotencyKey: string
  ): Promise<StoredDocumentEnvelope | null> {
    this.assertHealthy();
    for (const doc of this.getBucket(collection).values()) {
      if (doc.userId === userId && doc.idempotencyKey === idempotencyKey) {
        return deepClone(doc);
      }
    }
    return null;
  }

  async listByUser(
    collection: CustomerCollectionName,
    userId: string,
    limit: number,
    cursor?: string
  ): Promise<{ items: StoredDocumentEnvelope[]; nextCursor: string | null; hasMore: boolean }> {
    this.assertHealthy();
    const owned = Array.from(this.getBucket(collection).values())
      .filter((doc) => doc.userId === userId)
      .sort((a, b) => {
        if (a.updatedAt !== b.updatedAt) {
          return b.updatedAt.localeCompare(a.updatedAt);
        }
        return b.id.localeCompare(a.id);
      });

    let filtered = owned;
    if (cursor) {
      const decoded = decodeCursor(cursor);
      filtered = owned.filter(
        (doc) =>
          doc.updatedAt < decoded.updatedAt ||
          (doc.updatedAt === decoded.updatedAt && doc.id < decoded.id)
      );
    }

    const hasMore = filtered.length > limit;
    const pageItems = filtered.slice(0, limit).map((doc) => deepClone(doc));
    const last = pageItems[pageItems.length - 1];
    const nextCursor = hasMore && last ? encodeCursor(last.updatedAt, last.id) : null;

    return { items: pageItems, nextCursor, hasMore };
  }

  async runTransaction<T>(fn: (tx: PersistenceStoreTransaction) => Promise<T>): Promise<T> {
    this.assertHealthy();
    const stagedWrites: Array<{
      op: 'set' | 'delete';
      collection: CustomerCollectionName;
      docId: string;
      doc?: StoredDocumentEnvelope;
    }> = [];

    const tx: PersistenceStoreTransaction = {
      get: async (collection, docId) => {
        this.assertHealthy();
        const existing = this.getBucket(collection).get(docId);
        return existing ? deepClone(existing) : null;
      },
      set: async (collection, docId, doc) => {
        stagedWrites.push({ op: 'set', collection, docId, doc: deepClone(doc) });
      },
      delete: async (collection, docId) => {
        stagedWrites.push({ op: 'delete', collection, docId });
      }
    };

    const result = await fn(tx);
    this.assertHealthy();

    for (const write of stagedWrites) {
      const bucket = this.getBucket(write.collection);
      if (write.op === 'set' && write.doc) {
        bucket.set(write.docId, write.doc);
      } else if (write.op === 'delete') {
        bucket.delete(write.docId);
      }
    }

    return result;
  }
}

export class CustomerPersistenceService {
  private readonly adapter: PersistenceStoreAdapter;
  private readonly nowFn: () => Date;

  constructor(adapter: PersistenceStoreAdapter, nowFn: () => Date = () => new Date()) {
    this.adapter = adapter;
    this.nowFn = nowFn;
  }

  private toRecord<TData extends Record<string, unknown>>(
    collection: CustomerCollectionName,
    envelope: StoredDocumentEnvelope
  ): PersistedRecord<TData> {
    return {
      id: envelope.id,
      userId: envelope.userId,
      collection,
      version: envelope.version,
      ...(envelope.idempotencyKey ? { idempotencyKey: envelope.idempotencyKey } : {}),
      createdAt: envelope.createdAt,
      updatedAt: envelope.updatedAt,
      data: maskSensitiveFieldsForResponse(collection, envelope.data as TData)
    };
  }

  async listRecords<TData extends Record<string, unknown> = Record<string, unknown>>(
    collectionInput: string,
    ownerUidInput: string,
    options: ListOptions = {}
  ): Promise<PaginatedResult<TData>> {
    const collection = assertValidCollection(collectionInput);
    const ownerUid = assertValidUid(ownerUidInput);

    let limit = DEFAULT_PAGE_LIMIT;
    if (options.limit !== undefined) {
      if (!Number.isInteger(options.limit) || options.limit < 1 || options.limit > MAX_PAGE_LIMIT) {
        throw new PersistenceValidationError(
          `Pagination "limit" must be an integer between 1 and ${MAX_PAGE_LIMIT}.`
        );
      }
      limit = options.limit;
    }

    if (options.cursor !== undefined && options.cursor !== '') {
      decodeCursor(options.cursor);
    }

    const page = await this.adapter.listByUser(
      collection,
      ownerUid,
      limit,
      options.cursor || undefined
    );

    return {
      items: page.items.map((env) => this.toRecord<TData>(collection, env)),
      nextCursor: page.nextCursor,
      hasMore: page.hasMore,
      limit
    };
  }

  async getRecord<TData extends Record<string, unknown> = Record<string, unknown>>(
    collectionInput: string,
    ownerUidInput: string,
    docIdInput: string
  ): Promise<PersistedRecord<TData>> {
    const collection = assertValidCollection(collectionInput);
    const ownerUid = assertValidUid(ownerUidInput);
    const docId = assertValidDocId(docIdInput);

    const existing = await this.adapter.get(collection, docId);
    if (!existing || existing.userId !== ownerUid) {
      throw new PersistenceNotFoundError(`Record "${docId}" not found in "${collection}".`);
    }

    return this.toRecord<TData>(collection, existing);
  }

  async createRecord<TData extends Record<string, unknown> = Record<string, unknown>>(
    collectionInput: string,
    ownerUidInput: string,
    input: CreateRecordInput<TData>
  ): Promise<{ record: PersistedRecord<TData>; created: boolean }> {
    const collection = assertValidCollection(collectionInput);
    const ownerUid = assertValidUid(ownerUidInput);
    const rawData = assertPlainObject(input?.data, 'data');

    const idempotencyKey =
      typeof input.idempotencyKey === 'string' && input.idempotencyKey.trim().length > 0
        ? input.idempotencyKey.trim()
        : undefined;

    if (idempotencyKey && idempotencyKey.length > 128) {
      throw new PersistenceValidationError('idempotencyKey must be at most 128 characters.');
    }

    const sanitizedData = sanitizeOwnedPayload(collection, rawData, ownerUid);
    inspectInlineMediaAndSize(sanitizedData);

    if (idempotencyKey) {
      const prior = await this.adapter.findByIdempotencyKey(collection, ownerUid, idempotencyKey);
      if (prior) {
        return { record: this.toRecord<TData>(collection, prior), created: false };
      }
    }

    const docId = input.id
      ? assertValidDocId(input.id)
      : `${collection.slice(0, 6)}_${crypto.randomBytes(10).toString('hex')}`;

    const result = await this.adapter.runTransaction(async (tx) => {
      const existing = await tx.get(collection, docId);
      if (existing) {
        if (existing.userId !== ownerUid) {
          throw new PersistenceForbiddenError(
            `Record ID "${docId}" is not available for the authenticated user.`
          );
        }
        if (idempotencyKey && existing.idempotencyKey === idempotencyKey) {
          return { envelope: existing, created: false };
        }
        throw new VersionConflictError(0, existing.version);
      }

      const nowIso = this.nowFn().toISOString();
      const envelope: StoredDocumentEnvelope = {
        id: docId,
        userId: ownerUid,
        version: 1,
        ...(idempotencyKey ? { idempotencyKey } : {}),
        createdAt: nowIso,
        updatedAt: nowIso,
        data: sanitizedData
      };

      await tx.set(collection, docId, envelope);
      return { envelope, created: true };
    });

    return {
      record: this.toRecord<TData>(collection, result.envelope),
      created: result.created
    };
  }

  async upsertRecord<TData extends Record<string, unknown> = Record<string, unknown>>(
    collectionInput: string,
    ownerUidInput: string,
    docIdInput: string,
    input: UpdateRecordInput<TData>
  ): Promise<{ record: PersistedRecord<TData>; created: boolean }> {
    const collection = assertValidCollection(collectionInput);
    const ownerUid = assertValidUid(ownerUidInput);
    const docId = assertValidDocId(docIdInput);
    const rawData = assertPlainObject(input?.data, 'data');

    const sanitizedIncoming = sanitizeOwnedPayload(collection, rawData, ownerUid);
    inspectInlineMediaAndSize(sanitizedIncoming);

    const result = await this.adapter.runTransaction(async (tx) => {
      const existing = await tx.get(collection, docId);
      const nowIso = this.nowFn().toISOString();

      if (!existing) {
        if (input.expectedVersion !== undefined && input.expectedVersion !== 0) {
          throw new VersionConflictError(input.expectedVersion, 0);
        }
        const envelope: StoredDocumentEnvelope = {
          id: docId,
          userId: ownerUid,
          version: 1,
          createdAt: nowIso,
          updatedAt: nowIso,
          data: sanitizedIncoming
        };
        await tx.set(collection, docId, envelope);
        return { envelope, created: true };
      }

      if (existing.userId !== ownerUid) {
        throw new PersistenceNotFoundError(`Record "${docId}" not found in "${collection}".`);
      }

      if (input.expectedVersion !== undefined && existing.version !== input.expectedVersion) {
        throw new VersionConflictError(input.expectedVersion, existing.version);
      }

      const merged = input.merge
        ? { ...deepClone(existing.data), ...sanitizedIncoming }
        : sanitizedIncoming;
      const finalData = preserveMaskedSecrets(collection, merged, existing.data);
      inspectInlineMediaAndSize(finalData);

      const updated: StoredDocumentEnvelope = {
        ...existing,
        version: existing.version + 1,
        updatedAt: nowIso,
        data: finalData
      };

      await tx.set(collection, docId, updated);
      return { envelope: updated, created: false };
    });

    return {
      record: this.toRecord<TData>(collection, result.envelope),
      created: result.created
    };
  }

  async updateRecord<TData extends Record<string, unknown> = Record<string, unknown>>(
    collectionInput: string,
    ownerUidInput: string,
    docIdInput: string,
    input: UpdateRecordInput<TData>
  ): Promise<PersistedRecord<TData>> {
    const collection = assertValidCollection(collectionInput);
    const ownerUid = assertValidUid(ownerUidInput);
    const docId = assertValidDocId(docIdInput);
    const rawData = assertPlainObject(input?.data, 'data');

    const sanitizedPatch = sanitizeOwnedPayload(collection, rawData, ownerUid);
    inspectInlineMediaAndSize(sanitizedPatch);

    const updatedEnvelope = await this.adapter.runTransaction(async (tx) => {
      const existing = await tx.get(collection, docId);
      if (!existing || existing.userId !== ownerUid) {
        throw new PersistenceNotFoundError(`Record "${docId}" not found in "${collection}".`);
      }

      if (input.expectedVersion !== undefined && existing.version !== input.expectedVersion) {
        throw new VersionConflictError(input.expectedVersion, existing.version);
      }

      const merged =
        input.merge === false
          ? sanitizedPatch
          : { ...deepClone(existing.data), ...sanitizedPatch };
      const finalData = preserveMaskedSecrets(collection, merged, existing.data);
      inspectInlineMediaAndSize(finalData);

      const updated: StoredDocumentEnvelope = {
        ...existing,
        version: existing.version + 1,
        updatedAt: this.nowFn().toISOString(),
        data: finalData
      };

      await tx.set(collection, docId, updated);
      return updated;
    });

    return this.toRecord<TData>(collection, updatedEnvelope);
  }

  async deleteRecord(
    collectionInput: string,
    ownerUidInput: string,
    docIdInput: string
  ): Promise<{ deleted: true; id: string }> {
    const collection = assertValidCollection(collectionInput);
    const ownerUid = assertValidUid(ownerUidInput);
    const docId = assertValidDocId(docIdInput);

    await this.adapter.runTransaction(async (tx) => {
      const existing = await tx.get(collection, docId);
      if (!existing || existing.userId !== ownerUid) {
        throw new PersistenceNotFoundError(`Record "${docId}" not found in "${collection}".`);
      }
      await tx.delete(collection, docId);
    });

    return { deleted: true, id: docId };
  }
}
