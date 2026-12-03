import fs from 'fs';
import path from 'path';

export interface DealMirrorCodeRecord {
  code: string;
  status: 'unused' | 'used' | 'disabled' | 'expired';
  partner: string;
  plan: string;
  credits: number;
  timesRedeemed: number;
  maxRedemptions: number;
  createdAt: string;
  redeemedAt?: string;
  redeemedBy?: string[];
  expiresAt?: string;
}

// In-memory catalog of all DealMirror license vouchers
export const dealMirrorCatalog = new Map<string, DealMirrorCodeRecord>();

// Normalize code helper
export function normalizeCode(raw: string): { normalized: string; stripped: string } {
  if (!raw) return { normalized: '', stripped: '' };
  const upper = raw.toString().trim().toUpperCase();
  const normalized = upper.replace(/\s+/g, '');
  const stripped = normalized.replace(/[-_]/g, '');
  return { normalized, stripped };
}

// Simple CSV parser for DealMirror exports
function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

export function loadAllDealMirrorCodes(workspaceRoot: string = process.cwd()): number {
  const csvFiles = [
    'public/assets/aistudio/novacontent-redemption-codes-500_starter_98180bae.csv',
    'public/assets/aistudio/novacontent-redemption-codes-1000__1__d565a0f4.csv',
    'public/assets/aistudio/novacontent-redemption-codes-1500_for_Agency_92f32a42.csv'
  ];

  let loadedCount = 0;

  for (const relPath of csvFiles) {
    const fullPath = path.resolve(workspaceRoot, relPath);
    if (!fs.existsSync(fullPath)) {
      continue;
    }

    try {
      const content = fs.readFileSync(fullPath, 'utf-8');
      const lines = content.split(/\r?\n/).filter(l => l.trim().length > 0);
      if (lines.length <= 1) continue;

      // Header: Code,Status,Partner,Plan,Credits,TimesRedeemed,MaxRedemptions,CreatedAt
      for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i]);
        if (cols.length < 5) continue;

        const rawCode = cols[0].replace(/^"|"$/g, '').trim().toUpperCase();
        const rawStatus = (cols[1].replace(/^"|"$/g, '').trim().toLowerCase() || 'unused') as any;
        const partner = cols[2].replace(/^"|"$/g, '').trim() || 'DealMirror';
        const plan = cols[3].replace(/^"|"$/g, '').trim() || 'Starter Lifetime';
        const credits = parseInt(cols[4].replace(/^"|"$/g, '').trim(), 10) || 5000;
        const timesRedeemed = parseInt(cols[5]?.replace(/^"|"$/g, '').trim() || '0', 10) || 0;
        const maxRedemptions = parseInt(cols[6]?.replace(/^"|"$/g, '').trim() || '1', 10) || 1;
        const createdAt = cols[7]?.replace(/^"|"$/g, '').trim() || new Date().toISOString();

        const { normalized } = normalizeCode(rawCode);
        if (!normalized) continue;

        // If code already in catalog, retain used state if already used
        const existing = dealMirrorCatalog.get(normalized);
        const effectiveStatus = existing?.status === 'used' ? 'used' : (rawStatus === 'used' ? 'used' : 'unused');

        dealMirrorCatalog.set(normalized, {
          code: normalized,
          status: effectiveStatus,
          partner,
          plan,
          credits,
          timesRedeemed: existing?.timesRedeemed ?? timesRedeemed,
          maxRedemptions,
          createdAt,
          redeemedAt: existing?.redeemedAt,
          redeemedBy: existing?.redeemedBy || []
        });
        loadedCount++;
      }
    } catch (err) {
      console.warn(`[DEALMIRROR] Note loading CSV file ${relPath}:`, err);
    }
  }

  // Also include general DealMirror promo codes
  const staticPromos: DealMirrorCodeRecord[] = [
    { code: 'DEALMIRROR-5K', status: 'unused', partner: 'DealMirror', plan: 'Starter Lifetime', credits: 5000, timesRedeemed: 0, maxRedemptions: 1, createdAt: new Date().toISOString() },
    { code: 'DEALMIRROR-15K', status: 'unused', partner: 'DealMirror', plan: 'Business Lifetime', credits: 15000, timesRedeemed: 0, maxRedemptions: 1, createdAt: new Date().toISOString() },
    { code: 'DEALMIRROR-25K', status: 'unused', partner: 'DealMirror', plan: 'Business Lifetime', credits: 25000, timesRedeemed: 0, maxRedemptions: 1, createdAt: new Date().toISOString() },
    { code: 'DEALMIRROR-35K', status: 'unused', partner: 'DealMirror', plan: 'Agency Lifetime', credits: 35000, timesRedeemed: 0, maxRedemptions: 1, createdAt: new Date().toISOString() },
    { code: 'DEALMIRROR-100K', status: 'unused', partner: 'DealMirror', plan: 'Agency Lifetime', credits: 100000, timesRedeemed: 0, maxRedemptions: 1, createdAt: new Date().toISOString() }
  ];

  for (const promo of staticPromos) {
    if (!dealMirrorCatalog.has(promo.code)) {
      dealMirrorCatalog.set(promo.code, promo);
    }
  }

  console.log(`[DEALMIRROR] Successfully indexed ${dealMirrorCatalog.size} total DealMirror license codes in memory.`);
  return dealMirrorCatalog.size;
}

// Background sync to Firestore in 500-doc chunks
export async function seedDealMirrorCodesToFirestore(firestoreDb: any): Promise<void> {
  if (!firestoreDb) return;
  try {
    const codes = Array.from(dealMirrorCatalog.values());
    console.log(`[DEALMIRROR] Starting Firestore sync for ${codes.length} codes...`);
    
    // Batch in chunks of 450 (Firestore limit is 500 per batch)
    const chunkSize = 450;
    for (let i = 0; i < codes.length; i += chunkSize) {
      const chunk = codes.slice(i, i + chunkSize);
      const batch = firestoreDb.batch();

      for (const item of chunk) {
        const ref = firestoreDb.collection('redemptionCodes').doc(item.code);
        // Only set if not already existing, or update status/credits/plan
        batch.set(ref, {
          code: item.code,
          status: item.status,
          partner: item.partner,
          plan: item.plan,
          credits: item.credits,
          maxRedemptions: item.maxRedemptions,
          timesRedeemed: item.timesRedeemed,
          createdAt: item.createdAt,
          source: 'dealmirror_csv'
        }, { merge: true });
      }

      await batch.commit();
      console.log(`[DEALMIRROR] Synced batch ${Math.floor(i / chunkSize) + 1} (${chunk.length} codes) to Firestore.`);
    }
    console.log(`[DEALMIRROR] Firestore codes synchronization complete!`);
  } catch (err: any) {
    console.warn(`[DEALMIRROR] Firestore seeding notice (operating with memory store fallback):`, err?.message || err);
  }
}
