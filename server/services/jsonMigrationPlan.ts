import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export type RecordClassification =
  | 'production_owner'
  | 'test_eval'
  | 'legacy_voucher'
  | 'burned_license'
  | 'webhook_event_log'
  | 'empty_store'
  | 'unknown';

export interface FileMigrationInspection {
  relativePath: string;
  exists: boolean;
  sizeBytes: number;
  sha256: string | null;
  targetFirestoreCollection: string;
  totalEntries: number;
  classificationCounts: Record<RecordClassification, number>;
  migrationAction: 'MIGRATE_AFTER_IAM' | 'VERIFY_AND_MIGRATE_AFTER_IAM' | 'EXCLUDE_TEST_DATA' | 'NOOP_EMPTY' | 'NOT_PRESENT';
  requiresUidResolution: boolean;
  duplicateCount: number;
  sampleMaskedKeys: string[];
  notes: string[];
}

export interface JsonMigrationDryRunReport {
  mode: 'READ_ONLY_DRY_RUN';
  executedWrites: 0;
  inspectedAt: string;
  files: FileMigrationInspection[];
  totals: {
    filesFound: number;
    totalEntries: number;
    productionOrVoucherEntries: number;
    testOrEvalEntries: number;
  };
  prerequisitesBeforeMigration: string[];
  rollbackPlan: string[];
}

const TEST_KEY_REGEX =
  /(^test[_-]|_test$|^eval[_-]|^smoke[_-]|^debug[_-]|example\.com|test@|fake_|mock_|phase\d|sandbox|demo_user)/i;

const KNOWN_DATA_TARGETS: Array<{
  relativePath: string;
  targetFirestoreCollection: string;
}> = [
  { relativePath: 'data/user_memory.json', targetFirestoreCollection: 'users' },
  { relativePath: 'data/credit_ledger_store.json', targetFirestoreCollection: 'users/{uid}/credit_transactions' },
  { relativePath: 'data/appsumo_licenses.json', targetFirestoreCollection: 'appsumoLicenses' },
  { relativePath: 'data/appsumo_events.json', targetFirestoreCollection: 'appsumoEvents' },
  { relativePath: 'data/redemption_codes.json', targetFirestoreCollection: 'redemptionCodes' },
  { relativePath: 'data/redemption_logs.json', targetFirestoreCollection: 'redemptionHistory' },
  { relativePath: 'data/burned_license_codes.json', targetFirestoreCollection: 'burnedLicenseCodes' },
  { relativePath: 'data/funnels_store.json', targetFirestoreCollection: 'funnels' },
  { relativePath: 'data/webinars_store.json', targetFirestoreCollection: 'webinars' },
  { relativePath: 'data/published_websites.json', targetFirestoreCollection: 'published_websites' },
  { relativePath: 'data/saved_websites.json', targetFirestoreCollection: 'websites' },
  { relativePath: 'data/published_stores.json', targetFirestoreCollection: 'store_configs' },
  { relativePath: '.data_copy_conversations.json', targetFirestoreCollection: 'conversations' }
];

function createEmptyCounts(): Record<RecordClassification, number> {
  return {
    production_owner: 0,
    test_eval: 0,
    legacy_voucher: 0,
    burned_license: 0,
    webhook_event_log: 0,
    empty_store: 0,
    unknown: 0
  };
}

export function maskIdentifier(raw: string): string {
  const s = raw.trim();
  if (!s) return '***';
  if (s.includes('@')) {
    const [local, domain] = s.split('@');
    const maskedLocal = local.length <= 2 ? `${local[0] ?? '*'}*` : `${local.slice(0, 2)}***`;
    return `${maskedLocal}@${domain ?? '***'}`;
  }
  if (s.length <= 6) {
    return `${s.slice(0, 2)}***`;
  }
  return `${s.slice(0, 4)}***${s.slice(-2)}`;
}

function classifySingleEntry(
  relativePath: string,
  key: string,
  value: unknown
): RecordClassification {
  const serializedHint =
    typeof value === 'string'
      ? value
      : value && typeof value === 'object'
        ? JSON.stringify(value).slice(0, 240)
        : '';

  if (relativePath === 'data/redemption_codes.json') {
    if (TEST_KEY_REGEX.test(key) || TEST_KEY_REGEX.test(serializedHint)) {
      return 'test_eval';
    }
    return 'legacy_voucher';
  }

  if (relativePath === 'data/burned_license_codes.json') {
    return 'burned_license';
  }

  if (relativePath === 'data/appsumo_events.json') {
    return 'webhook_event_log';
  }

  if (TEST_KEY_REGEX.test(key) || TEST_KEY_REGEX.test(serializedHint)) {
    return 'test_eval';
  }

  if (
    relativePath === 'data/user_memory.json' ||
    relativePath === 'data/credit_ledger_store.json' ||
    relativePath === 'data/appsumo_licenses.json' ||
    relativePath === 'data/redemption_logs.json'
  ) {
    return 'production_owner';
  }

  return 'unknown';
}

function inspectSingleFile(
  rootDir: string,
  relativePath: string,
  targetFirestoreCollection: string
): FileMigrationInspection {
  const fullPath = path.resolve(rootDir, relativePath);
  const counts = createEmptyCounts();
  const notes: string[] = [];

  if (!fs.existsSync(fullPath)) {
    return {
      relativePath,
      exists: false,
      sizeBytes: 0,
      sha256: null,
      targetFirestoreCollection,
      totalEntries: 0,
      classificationCounts: counts,
      migrationAction: 'NOT_PRESENT',
      requiresUidResolution: false,
      duplicateCount: 0,
      sampleMaskedKeys: [],
      notes: ['File does not currently exist on disk (created dynamically on write in legacy code).']
    };
  }

  const rawBuffer = fs.readFileSync(fullPath);
  const sha256 = crypto.createHash('sha256').update(rawBuffer).digest('hex');
  const sizeBytes = rawBuffer.byteLength;

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBuffer.toString('utf8'));
  } catch {
    notes.push('Malformed JSON — requires manual inspection prior to migration.');
    return {
      relativePath,
      exists: true,
      sizeBytes,
      sha256,
      targetFirestoreCollection,
      totalEntries: 0,
      classificationCounts: counts,
      migrationAction: 'VERIFY_AND_MIGRATE_AFTER_IAM',
      requiresUidResolution: false,
      duplicateCount: 0,
      sampleMaskedKeys: [],
      notes
    };
  }

  const entries: Array<[string, unknown]> = [];
  if (Array.isArray(parsed)) {
    parsed.forEach((item, idx) => {
      const key =
        typeof item === 'string'
          ? item
          : item && typeof item === 'object' && 'code' in item && typeof (item as { code?: unknown }).code === 'string'
            ? (item as { code: string }).code
            : item && typeof item === 'object' && 'id' in item && typeof (item as { id?: unknown }).id === 'string'
              ? (item as { id: string }).id
              : `index_${idx}`;
      entries.push([key, item]);
    });
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    // Handle nested store format such as funnels_store.json ({ funnels: {}, ... })
    const allNestedEmpty =
      relativePath === 'data/funnels_store.json' &&
      Object.values(obj).every(
        (v) =>
          (Array.isArray(v) && v.length === 0) ||
          (v && typeof v === 'object' && Object.keys(v as Record<string, unknown>).length === 0)
      );

    if (allNestedEmpty) {
      counts.empty_store = 1;
      notes.push('Store structure is present but contains 0 records.');
    } else {
      for (const [k, v] of Object.entries(obj)) {
        entries.push([k, v]);
      }
    }
  }

  let requiresUidResolution = false;
  const seenNormalized = new Set<string>();
  let duplicateCount = 0;

  for (const [k, v] of entries) {
    const norm = k.trim().toLowerCase();
    if (seenNormalized.has(norm)) {
      duplicateCount += 1;
    } else {
      seenNormalized.add(norm);
    }

    if (relativePath === 'data/user_memory.json' && k.includes('@')) {
      requiresUidResolution = true;
    }

    const cls = classifySingleEntry(relativePath, k, v);
    counts[cls] += 1;
  }

  if (requiresUidResolution) {
    notes.push(
      'Contains email-keyed entries; resolve each email to its authoritative Firebase Auth UID before writing to users/{uid}.'
    );
  }
  if (duplicateCount > 0) {
    notes.push(`Detected ${duplicateCount} case-insensitive duplicate key(s); deduplicate deterministically before import.`);
  }

  let migrationAction: FileMigrationInspection['migrationAction'] = 'NOOP_EMPTY';
  if (entries.length === 0) {
    migrationAction = 'NOOP_EMPTY';
  } else if (
    counts.production_owner === 0 &&
    counts.legacy_voucher === 0 &&
    counts.burned_license === 0 &&
    counts.webhook_event_log === 0 &&
    counts.test_eval > 0
  ) {
    migrationAction = 'EXCLUDE_TEST_DATA';
    notes.push('All entries classified as synthetic test/eval records; exclude from production Firestore import.');
  } else if (requiresUidResolution || counts.test_eval > 0) {
    migrationAction = 'VERIFY_AND_MIGRATE_AFTER_IAM';
    notes.push('Contains a mix of legitimate records and test/eval entries; filter test records and verify UIDs before batch import.');
  } else {
    migrationAction = 'MIGRATE_AFTER_IAM';
  }

  const sampleMaskedKeys = entries.slice(0, 4).map(([k]) => maskIdentifier(k));

  return {
    relativePath,
    exists: true,
    sizeBytes,
    sha256,
    targetFirestoreCollection,
    totalEntries: entries.length,
    classificationCounts: counts,
    migrationAction,
    requiresUidResolution,
    duplicateCount,
    sampleMaskedKeys,
    notes
  };
}

/**
 * Strictly read-only dry-run inspector for legacy local JSON files.
 * Executes ZERO writes to disk or Firestore.
 */
export function inspectJsonMigrationDryRun(
  rootDir: string = process.cwd()
): JsonMigrationDryRunReport {
  const files = KNOWN_DATA_TARGETS.map((target) =>
    inspectSingleFile(rootDir, target.relativePath, target.targetFirestoreCollection)
  );

  const filesFound = files.filter((f) => f.exists).length;
  const totalEntries = files.reduce((acc, f) => acc + f.totalEntries, 0);
  const productionOrVoucherEntries = files.reduce(
    (acc, f) =>
      acc +
      f.classificationCounts.production_owner +
      f.classificationCounts.legacy_voucher +
      f.classificationCounts.burned_license +
      f.classificationCounts.webhook_event_log,
    0
  );
  const testOrEvalEntries = files.reduce((acc, f) => acc + f.classificationCounts.test_eval, 0);

  return {
    mode: 'READ_ONLY_DRY_RUN',
    executedWrites: 0,
    inspectedAt: new Date().toISOString(),
    files,
    totals: {
      filesFound,
      totalEntries,
      productionOrVoucherEntries,
      testOrEvalEntries
    },
    prerequisitesBeforeMigration: [
      '1. Grant roles/datastore.user to the actual production Cloud Run runtime service account on project gen-lang-client-0605981256.',
      '2. Verify live Admin SDK read/write/transaction access against named database ai-studio-novacontentaisaa-3ac398bc-09da-40e1-8fe8-b039bcf8f70b.',
      '3. Snapshot Cloud Firestore (gcloud firestore export) and archive /data/*.json with SHA-256 manifests prior to any import.',
      '4. Resolve email-keyed entries in data/user_memory.json to authoritative Firebase Auth UIDs and merge without overwriting higher Firestore balances.',
      '5. Filter out synthetic test/eval entries and import legitimate vouchers, burned keys, licenses, and owner ledger records idempotently.'
    ],
    rollbackPlan: [
      '1. Keep legacy /data/*.json archives immutable in secure object storage until post-cutover reconciliation passes 100%.',
      '2. Tag every imported Firestore document with migratedFromLegacyJson=true and migrationBatchId for deterministic rollback.',
      '3. If post-cutover verification fails, revert Cloud Run traffic to the previous revision and restore the pre-migration Firestore export.'
    ]
  };
}
