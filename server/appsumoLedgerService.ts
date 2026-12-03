import fs from 'fs';
import path from 'path';

export const APPSUMO_MONTHLY_ALLOWANCES: Record<number, number> = {
  1: 5000,
  2: 15000,
  3: 35000
};

export interface BillingCycleState {
  anchorAt: string;
  lastResetAt: string;
  nextResetAt: string;
  monthlyAllowance: number;
  tier: number;
  licenseKey?: string;
  creditResetType: 'monthly_recurring' | 'one_time';
}

export interface CreditGrantRecord {
  grantId: string;
  source: 'dealmirror' | 'appsumo' | 'legacy_dealmirror_preserved' | 'starter_free' | 'topup_purchase';
  licenseKey?: string;
  tier?: number;
  initialAmount: number;
  unspentAmount: number;
  status: 'active' | 'revoked' | 'migrated';
  grantedAt: string;
  updatedAt: string;
  metadata?: Record<string, any>;
}

export interface UserLedgerStore {
  userId: string;
  grants: CreditGrantRecord[];
  totalWalletBalance: number;
  billingCycle?: BillingCycleState;
  updatedAt: string;
}

function addCalendarMonthsClamped(baseDate: Date, monthsToAdd: number): Date {
  const year = baseDate.getUTCFullYear();
  const month = baseDate.getUTCMonth() + monthsToAdd;
  const day = baseDate.getUTCDate();
  const hours = baseDate.getUTCHours();
  const minutes = baseDate.getUTCMinutes();
  const seconds = baseDate.getUTCSeconds();
  const ms = baseDate.getUTCMilliseconds();

  const targetMonthStart = new Date(Date.UTC(year, month, 1, hours, minutes, seconds, ms));
  const lastDayOfTargetMonth = new Date(
    Date.UTC(targetMonthStart.getUTCFullYear(), targetMonthStart.getUTCMonth() + 1, 0)
  ).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);

  return new Date(
    Date.UTC(
      targetMonthStart.getUTCFullYear(),
      targetMonthStart.getUTCMonth(),
      clampedDay,
      hours,
      minutes,
      seconds,
      ms
    )
  );
}

/**
 * Computes the current active monthly billing window from a fixed anchor timestamp.
 * Fast-forwards across missed months without stacking unused credits.
 */
export function computeCalendarMonthlyCycle(
  anchorIso: string,
  nowDate: Date = new Date()
): { anchorAt: string; cycleStartAt: string; nextResetAt: string; cyclesElapsed: number } {
  const parsedAnchor = new Date(anchorIso);
  const safeAnchor = Number.isNaN(parsedAnchor.getTime()) ? nowDate : parsedAnchor;

  if (nowDate.getTime() < safeAnchor.getTime()) {
    const next = addCalendarMonthsClamped(safeAnchor, 1);
    return {
      anchorAt: safeAnchor.toISOString(),
      cycleStartAt: safeAnchor.toISOString(),
      nextResetAt: next.toISOString(),
      cyclesElapsed: 0
    };
  }

  let cyclesElapsed = 0;
  let cycleStart = safeAnchor;
  let nextReset = addCalendarMonthsClamped(safeAnchor, 1);

  while (nowDate.getTime() >= nextReset.getTime() && cyclesElapsed < 240) {
    cyclesElapsed += 1;
    cycleStart = nextReset;
    nextReset = addCalendarMonthsClamped(safeAnchor, cyclesElapsed + 1);
  }

  return {
    anchorAt: safeAnchor.toISOString(),
    cycleStartAt: cycleStart.toISOString(),
    nextResetAt: nextReset.toISOString(),
    cyclesElapsed
  };
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const LEDGER_STORAGE_FILE = path.join(DATA_DIR, 'credit_ledger_store.json');

// In-memory cache of user ledgers
const memoryLedgers = new Map<string, UserLedgerStore>();

// Ensure data directory exists
try {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
} catch (e) {
  console.warn('[LEDGER] Directory check note:', e);
}

// Load ledgers from disk
try {
  if (fs.existsSync(LEDGER_STORAGE_FILE)) {
    const raw = fs.readFileSync(LEDGER_STORAGE_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    Object.entries(parsed).forEach(([uid, store]: [string, any]) => {
      memoryLedgers.set(uid, store);
    });
    console.log(`[LEDGER] Loaded ${memoryLedgers.size} user ledgers from disk.`);
  }
} catch (err) {
  console.warn('[LEDGER] Note reading ledger storage file:', err);
}

function persistLedgerToDisk() {
  try {
    const obj: Record<string, UserLedgerStore> = {};
    memoryLedgers.forEach((val, key) => {
      obj[key] = val;
    });
    fs.writeFileSync(LEDGER_STORAGE_FILE, JSON.stringify(obj, null, 2), 'utf-8');
  } catch (err) {
    console.error('[LEDGER] Error writing ledger to disk:', err);
  }
}

/**
 * Ensures user has an initialized ledger while 100% preserving any pre-existing wallet credits.
 * If a ledger does not exist, the existing wallet credits are wrapped into a 'legacy_dealmirror_preserved' grant.
 */
export function ensureUserLedger(userId: string, currentWalletCredits?: number): UserLedgerStore {
  const targetId = userId || 'reachekdave124@gmail.com';
  let store = memoryLedgers.get(targetId);

  if (!store) {
    const nowIso = new Date().toISOString();
    const grants: CreditGrantRecord[] = [];
    const baselineCredits = Math.max(0, currentWalletCredits ?? 300);

    if (baselineCredits > 0) {
      grants.push({
        grantId: `grant_legacy_${Date.now()}`,
        source: 'legacy_dealmirror_preserved',
        initialAmount: baselineCredits,
        unspentAmount: baselineCredits,
        status: 'active',
        grantedAt: nowIso,
        updatedAt: nowIso,
        metadata: {
          note: 'Preserved pre-existing wallet balance from DealMirror and legacy activity'
        }
      });
    }

    store = {
      userId: targetId,
      grants,
      totalWalletBalance: baselineCredits,
      updatedAt: nowIso
    };

    memoryLedgers.set(targetId, store);
    persistLedgerToDisk();
  } else {
    // Only reconcile if currentWalletCredits is explicitly passed as a valid positive number
    // and is greater than the current active sum (indicating an external DealMirror code redemption)
    const currentActiveSum = calculateTotalBalance(store);

    if (typeof currentWalletCredits === 'number' && currentWalletCredits > currentActiveSum) {
      const diff = currentWalletCredits - currentActiveSum;
      store.grants.push({
        grantId: `grant_dealmirror_reconcile_${Date.now()}`,
        source: 'dealmirror',
        initialAmount: diff,
        unspentAmount: diff,
        status: 'active',
        grantedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      store.totalWalletBalance = calculateTotalBalance(store);
      store.updatedAt = new Date().toISOString();
      persistLedgerToDisk();
    } else {
      store.totalWalletBalance = calculateTotalBalance(store);
    }
  }

  return store;
}

/**
 * Calculates total active wallet balance from active grants.
 */
export function calculateTotalBalance(store: UserLedgerStore): number {
  return store.grants
    .filter(g => g.status === 'active')
    .reduce((sum, g) => sum + g.unspentAmount, 0);
}

/**
 * Appends a new AppSumo credit grant for a customer.
 */
export function applyAppSumoGrant(
  userId: string,
  licenseKey: string,
  tier: number,
  creditsToAdd: number,
  currentWalletCredits: number
): { newBalance: number; grant: CreditGrantRecord } {
  const store = ensureUserLedger(userId, currentWalletCredits);
  const nowIso = new Date().toISOString();

  // Prevent duplicate grant for the same licenseKey
  const existing = store.grants.find(
    g => g.source === 'appsumo' && g.licenseKey === licenseKey && g.status === 'active'
  );
  if (existing) {
    return { newBalance: store.totalWalletBalance, grant: existing };
  }

  const grant: CreditGrantRecord = {
    grantId: `grant_appsumo_${licenseKey}_t${tier}`,
    source: 'appsumo',
    licenseKey,
    tier,
    initialAmount: creditsToAdd,
    unspentAmount: creditsToAdd,
    status: 'active',
    grantedAt: nowIso,
    updatedAt: nowIso,
    metadata: {
      marketplace: 'AppSumo',
      tier
    }
  };

  store.grants.push(grant);
  store.totalWalletBalance = calculateTotalBalance(store);
  store.updatedAt = nowIso;
  persistLedgerToDisk();

  return { newBalance: store.totalWalletBalance, grant };
}

/**
 * Upgrades an AppSumo grant safely: adds differential credits and migrates previous grant.
 * Rolls forward any remaining unspent credits from the previous license into the upgraded license.
 */
export function applyAppSumoUpgrade(
  userId: string,
  oldLicenseKey: string,
  newLicenseKey: string,
  newTier: number,
  additionalCredits: number,
  currentWalletCredits?: number
): { newBalance: number; grant: CreditGrantRecord } {
  const store = ensureUserLedger(userId, currentWalletCredits);
  const nowIso = new Date().toISOString();

  let rolledForwardUnspent = 0;

  // Mark old grant as migrated and transfer its unspent credits
  store.grants.forEach(g => {
    if (g.source === 'appsumo' && g.licenseKey === oldLicenseKey && g.status === 'active') {
      rolledForwardUnspent += g.unspentAmount;
      g.unspentAmount = 0;
      g.status = 'migrated';
      g.updatedAt = nowIso;
      g.metadata = {
        ...g.metadata,
        migratedTo: newLicenseKey,
        migratedAt: nowIso
      };
    }
  });

  const totalNewUnspent = rolledForwardUnspent + additionalCredits;

  // Create new grant for the upgraded tier
  const grant: CreditGrantRecord = {
    grantId: `grant_appsumo_${newLicenseKey}_t${newTier}_upgrade`,
    source: 'appsumo',
    licenseKey: newLicenseKey,
    tier: newTier,
    initialAmount: additionalCredits,
    unspentAmount: totalNewUnspent,
    status: 'active',
    grantedAt: nowIso,
    updatedAt: nowIso,
    metadata: {
      marketplace: 'AppSumo',
      tier: newTier,
      isUpgrade: true,
      previousLicenseKey: oldLicenseKey,
      rolledForwardFromPrevious: rolledForwardUnspent
    }
  };

  store.grants.push(grant);
  if (store.billingCycle) {
    store.billingCycle = {
      ...store.billingCycle,
      tier: newTier,
      licenseKey: newLicenseKey,
      monthlyAllowance: APPSUMO_MONTHLY_ALLOWANCES[newTier] || store.billingCycle.monthlyAllowance
    };
  }
  store.totalWalletBalance = calculateTotalBalance(store);
  store.updatedAt = nowIso;
  persistLedgerToDisk();

  return { newBalance: store.totalWalletBalance, grant };
}

/**
 * Handles AppSumo Downgrade: revokes up to the tier difference from unspent AppSumo credits.
 * Transfers any remaining unspent credits to the new downgraded license.
 * Never touches DealMirror or legacy balances.
 */
export function applyAppSumoDowngrade(
  userId: string,
  oldLicenseKey: string,
  newLicenseKey: string,
  newTier: number,
  creditsDifferenceToReduce: number,
  currentWalletCredits?: number
): { newBalance: number; reducedAmount: number } {
  const store = ensureUserLedger(userId, currentWalletCredits);
  const nowIso = new Date().toISOString();

  let remainingReductionNeeded = Math.max(0, creditsDifferenceToReduce);
  let actuallyReduced = 0;
  let rolledForwardUnspent = 0;

  // Mark old grant as migrated, deduct tier difference from its unspent credits, and roll forward remainder
  store.grants.forEach(g => {
    if (g.source === 'appsumo' && (g.licenseKey === oldLicenseKey || g.metadata?.previousLicenseKey === oldLicenseKey) && g.status === 'active') {
      const deduction = Math.min(g.unspentAmount, remainingReductionNeeded);
      g.unspentAmount -= deduction;
      actuallyReduced += deduction;
      remainingReductionNeeded -= deduction;

      rolledForwardUnspent += g.unspentAmount;
      g.unspentAmount = 0;
      g.status = 'migrated';
      g.updatedAt = nowIso;
      g.metadata = {
        ...g.metadata,
        migratedTo: newLicenseKey,
        migratedAt: nowIso,
        downgradeToTier: newTier
      };
    }
  });

  // If reduction is still needed, deduct from any other active AppSumo grants
  if (remainingReductionNeeded > 0) {
    for (const grant of store.grants) {
      if (grant.source === 'appsumo' && grant.unspentAmount > 0 && grant.status === 'active') {
        const deduction = Math.min(grant.unspentAmount, remainingReductionNeeded);
        grant.unspentAmount -= deduction;
        actuallyReduced += deduction;
        remainingReductionNeeded -= deduction;
        if (remainingReductionNeeded <= 0) break;
      }
    }
  }

  // Register the new downgraded license with the rolled-forward unspent balance
  const existingNew = store.grants.find(g => g.licenseKey === newLicenseKey);
  if (!existingNew) {
    store.grants.push({
      grantId: `grant_appsumo_${newLicenseKey}_t${newTier}_downgrade`,
      source: 'appsumo',
      licenseKey: newLicenseKey,
      tier: newTier,
      initialAmount: rolledForwardUnspent,
      unspentAmount: rolledForwardUnspent,
      status: 'active',
      grantedAt: nowIso,
      updatedAt: nowIso,
      metadata: {
        marketplace: 'AppSumo',
        tier: newTier,
        isDowngrade: true,
        previousLicenseKey: oldLicenseKey,
        rolledForwardFromPrevious: rolledForwardUnspent
      }
    });
  } else {
    existingNew.unspentAmount = rolledForwardUnspent;
    existingNew.status = 'active';
  }

  if (store.billingCycle) {
    store.billingCycle = {
      ...store.billingCycle,
      tier: newTier,
      licenseKey: newLicenseKey,
      monthlyAllowance: APPSUMO_MONTHLY_ALLOWANCES[newTier] || store.billingCycle.monthlyAllowance
    };
  }
  store.totalWalletBalance = calculateTotalBalance(store);
  store.updatedAt = nowIso;
  persistLedgerToDisk();

  return { newBalance: store.totalWalletBalance, reducedAmount: actuallyReduced };
}

/**
 * Implements Option A Refund Policy:
 * Revokes ONLY the remaining unspent AppSumo-originated credits.
 * Never deducts DealMirror credits, existing legacy balances, or unrelated purchases.
 */
export function applyAppSumoRefund(
  userId: string,
  licenseKey: string,
  currentWalletCredits: number
): { newBalance: number; revokedAmount: number } {
  const store = ensureUserLedger(userId, currentWalletCredits);
  const nowIso = new Date().toISOString();

  let revokedAmount = 0;

  store.grants.forEach(grant => {
    // Only target grants originated from AppSumo matching the license or chain
    if (grant.source === 'appsumo' && (grant.licenseKey === licenseKey || grant.metadata?.previousLicenseKey === licenseKey)) {
      if (grant.unspentAmount > 0) {
        revokedAmount += grant.unspentAmount;
        grant.unspentAmount = 0;
      }
      grant.status = 'revoked';
      grant.updatedAt = nowIso;
      grant.metadata = {
        ...grant.metadata,
        refundedAt: nowIso
      };
    }
  });

  if (store.billingCycle) {
    delete store.billingCycle;
  }
  store.totalWalletBalance = calculateTotalBalance(store);
  store.updatedAt = nowIso;
  persistLedgerToDisk();

  return { newBalance: store.totalWalletBalance, revokedAmount };
}

/**
 * Atomically consumes credits from the active grants (AppSumo first, then DealMirror/legacy).
 * Keeps wallet balance and ledger grants completely synchronous.
 */
export function deductFromLedger(
  userId: string,
  cost: number,
  currentWalletCredits: number
): { success: boolean; remaining: number } {
  const store = ensureUserLedger(userId, currentWalletCredits);
  const totalAvailable = calculateTotalBalance(store);

  if (totalAvailable < cost) {
    return { success: false, remaining: totalAvailable };
  }

  let costRemaining = cost;
  const nowIso = new Date().toISOString();

  // Priority: 1. AppSumo active grants first, 2. DealMirror / Legacy grants
  const sortedGrants = [...store.grants.filter(g => g.status === 'active')].sort((a, b) => {
    if (a.source === 'appsumo' && b.source !== 'appsumo') return -1;
    if (b.source === 'appsumo' && a.source !== 'appsumo') return 1;
    return new Date(a.grantedAt).getTime() - new Date(b.grantedAt).getTime();
  });

  for (const grant of sortedGrants) {
    if (grant.unspentAmount > 0) {
      const take = Math.min(grant.unspentAmount, costRemaining);
      grant.unspentAmount -= take;
      grant.updatedAt = nowIso;
      costRemaining -= take;
      if (costRemaining <= 0) break;
    }
  }

  store.totalWalletBalance = calculateTotalBalance(store);
  store.updatedAt = nowIso;
  persistLedgerToDisk();

  return { success: true, remaining: store.totalWalletBalance };
}

/**
 * Initializes or reconciles a user's AppSumo monthly recurring credit cycle.
 * On a new billing month, resets ONLY active AppSumo recurring grants back to the tier's
 * monthly allowance (5,000 / 15,000 / 35,000). DealMirror, legacy, and top-up balances remain untouched.
 */
export function reconcileAppSumoMonthlyReset(params: {
  userId: string;
  tier: number;
  licenseKey?: string;
  anchorIso?: string;
  currentWalletCredits?: number;
  now?: Date;
}): {
  resetPerformed: boolean;
  previousBalance: number;
  newBalance: number;
  monthlyAllowance: number;
  lastResetAt: string;
  nextResetAt: string;
  creditResetType: 'monthly_recurring';
} {
  const {
    userId,
    tier,
    licenseKey,
    anchorIso,
    currentWalletCredits,
    now = new Date()
  } = params;

  const store = ensureUserLedger(userId, currentWalletCredits);
  const safeTier = APPSUMO_MONTHLY_ALLOWANCES[tier] ? tier : 1;
  const monthlyAllowance = APPSUMO_MONTHLY_ALLOWANCES[safeTier];
  const nowIso = now.toISOString();

  if (!store.billingCycle) {
    const cycle = computeCalendarMonthlyCycle(anchorIso || nowIso, now);
    store.billingCycle = {
      anchorAt: cycle.anchorAt,
      lastResetAt: cycle.cycleStartAt,
      nextResetAt: cycle.nextResetAt,
      monthlyAllowance,
      tier: safeTier,
      licenseKey,
      creditResetType: 'monthly_recurring'
    };

    // If the anchor was already in a past month and no reset had ever been recorded
    if (cycle.cyclesElapsed > 0) {
      const previousBalance = store.totalWalletBalance;
      const activeAppSumoGrants = store.grants.filter(
        g => g.source === 'appsumo' && g.status === 'active'
      );
      if (activeAppSumoGrants.length > 0) {
        activeAppSumoGrants[0].unspentAmount = monthlyAllowance;
        activeAppSumoGrants[0].initialAmount = monthlyAllowance;
        activeAppSumoGrants[0].updatedAt = nowIso;
        for (let i = 1; i < activeAppSumoGrants.length; i += 1) {
          activeAppSumoGrants[i].unspentAmount = 0;
          activeAppSumoGrants[i].status = 'migrated';
          activeAppSumoGrants[i].updatedAt = nowIso;
        }
      }
      store.totalWalletBalance = calculateTotalBalance(store);
      store.updatedAt = nowIso;
      persistLedgerToDisk();
      return {
        resetPerformed: true,
        previousBalance,
        newBalance: store.totalWalletBalance,
        monthlyAllowance,
        lastResetAt: store.billingCycle.lastResetAt,
        nextResetAt: store.billingCycle.nextResetAt,
        creditResetType: 'monthly_recurring'
      };
    }

    store.updatedAt = nowIso;
    persistLedgerToDisk();
    return {
      resetPerformed: false,
      previousBalance: store.totalWalletBalance,
      newBalance: store.totalWalletBalance,
      monthlyAllowance,
      lastResetAt: store.billingCycle.lastResetAt,
      nextResetAt: store.billingCycle.nextResetAt,
      creditResetType: 'monthly_recurring'
    };
  }

  // Update tier/allowance metadata if changed
  store.billingCycle.tier = safeTier;
  store.billingCycle.monthlyAllowance = monthlyAllowance;
  if (licenseKey) {
    store.billingCycle.licenseKey = licenseKey;
  }

  const nextResetMs = new Date(store.billingCycle.nextResetAt).getTime();
  if (!Number.isNaN(nextResetMs) && now.getTime() >= nextResetMs) {
    const previousBalance = store.totalWalletBalance;
    const cycle = computeCalendarMonthlyCycle(store.billingCycle.anchorAt || anchorIso || nowIso, now);

    // Reset active AppSumo monthly grant(s) to the monthly tier allowance (unused monthly credits expire)
    const activeAppSumoGrants = store.grants.filter(
      g => g.source === 'appsumo' && g.status === 'active'
    );

    if (activeAppSumoGrants.length > 0) {
      activeAppSumoGrants[0].unspentAmount = monthlyAllowance;
      activeAppSumoGrants[0].initialAmount = monthlyAllowance;
      activeAppSumoGrants[0].tier = safeTier;
      activeAppSumoGrants[0].updatedAt = nowIso;
      activeAppSumoGrants[0].metadata = {
        ...activeAppSumoGrants[0].metadata,
        lastMonthlyResetAt: cycle.cycleStartAt,
        nextMonthlyResetAt: cycle.nextResetAt
      };
      for (let i = 1; i < activeAppSumoGrants.length; i += 1) {
        activeAppSumoGrants[i].unspentAmount = 0;
        activeAppSumoGrants[i].status = 'migrated';
        activeAppSumoGrants[i].updatedAt = nowIso;
      }
    } else {
      store.grants.push({
        grantId: `grant_appsumo_cycle_${Date.now()}_t${safeTier}`,
        source: 'appsumo',
        licenseKey,
        tier: safeTier,
        initialAmount: monthlyAllowance,
        unspentAmount: monthlyAllowance,
        status: 'active',
        grantedAt: nowIso,
        updatedAt: nowIso,
        metadata: {
          marketplace: 'AppSumo',
          tier: safeTier,
          cadence: 'monthly_recurring',
          lastMonthlyResetAt: cycle.cycleStartAt,
          nextMonthlyResetAt: cycle.nextResetAt
        }
      });
    }

    store.billingCycle.lastResetAt = cycle.cycleStartAt;
    store.billingCycle.nextResetAt = cycle.nextResetAt;
    store.totalWalletBalance = calculateTotalBalance(store);
    store.updatedAt = nowIso;
    persistLedgerToDisk();

    return {
      resetPerformed: true,
      previousBalance,
      newBalance: store.totalWalletBalance,
      monthlyAllowance,
      lastResetAt: cycle.cycleStartAt,
      nextResetAt: cycle.nextResetAt,
      creditResetType: 'monthly_recurring'
    };
  }

  persistLedgerToDisk();
  return {
    resetPerformed: false,
    previousBalance: store.totalWalletBalance,
    newBalance: store.totalWalletBalance,
    monthlyAllowance,
    lastResetAt: store.billingCycle.lastResetAt,
    nextResetAt: store.billingCycle.nextResetAt,
    creditResetType: 'monthly_recurring'
  };
}

/**
 * Returns breakdown of user's credits by source (AppSumo vs DealMirror vs Legacy)
 * along with monthly reset schedule metadata.
 */
export function getUserLedgerSummary(userId: string, currentWalletCredits?: number) {
  const store = ensureUserLedger(userId, currentWalletCredits ?? 0);
  let appsumoCredits = 0;
  let dealmirrorCredits = 0;
  let legacyCredits = 0;

  store.grants.forEach(g => {
    if (g.status === 'active') {
      if (g.source === 'appsumo') appsumoCredits += g.unspentAmount;
      else if (g.source === 'dealmirror') dealmirrorCredits += g.unspentAmount;
      else legacyCredits += g.unspentAmount;
    }
  });

  return {
    totalCredits: store.totalWalletBalance,
    breakdown: {
      appsumo: appsumoCredits,
      dealmirror: dealmirrorCredits,
      legacy: legacyCredits
    },
    creditResetType: store.billingCycle ? 'monthly_recurring' as const : 'one_time' as const,
    monthlyAllowance: store.billingCycle?.monthlyAllowance ?? null,
    lastResetAt: store.billingCycle?.lastResetAt ?? null,
    nextResetAt: store.billingCycle?.nextResetAt ?? null,
    grants: store.grants
  };
}
