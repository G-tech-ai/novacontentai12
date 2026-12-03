import {
  auth,
  db,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  OperationType,
  handleFirestoreError
} from '../firebase';
import { BusinessProject, StageNumber } from '../types/coFounder';

export type CrmDealStage = 'lead' | 'contacted' | 'meeting' | 'proposal' | 'won' | 'lost';

export interface CrmDealActivity {
  id: string;
  type: 'created' | 'stage_changed' | 'note' | 'outreach' | 'synced';
  summary: string;
  timestamp: string;
}

export interface CrmDealRecord {
  id: string;
  name: string;
  company: string;
  email?: string;
  phone?: string;
  industry?: string;
  source?: string;
  tags?: string[];
  value: number;
  stage: CrmDealStage;
  date: string;
  probability: number;
  notes?: string;
  nextFollowUpAt?: string;
  nextAction?: string;
  lostReason?: string;
  campaignId?: string;
  funnelId?: string;
  webinarId?: string;
  utmSource?: string;
  utmCampaign?: string;
  activities?: CrmDealActivity[];
}

const VALID_STAGES: CrmDealStage[] = ['lead', 'contacted', 'meeting', 'proposal', 'won', 'lost'];
const VALID_ACTIVITY_TYPES: CrmDealActivity['type'][] = ['created', 'stage_changed', 'note', 'outreach', 'synced'];

export function sanitizeDocId(raw: string, prefix = 'rec'): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 110);
  return cleaned.length > 0 ? cleaned : `${prefix}_${Date.now()}`;
}

function clampString(val: unknown, maxLen: number): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

function clampEditableString(val: unknown, maxLen: number): string | undefined {
  if (typeof val !== 'string') return undefined;
  return val.trim().slice(0, maxLen);
}

function clampRequiredString(val: unknown, fallback: string, maxLen: number): string {
  const trimmed = typeof val === 'string' ? val.trim() : '';
  return (trimmed || fallback).slice(0, maxLen);
}

function normalizeActivities(raw: unknown): CrmDealActivity[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const cleaned: CrmDealActivity[] = [];
  for (const item of raw.slice(0, 25)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const type = VALID_ACTIVITY_TYPES.includes(obj.type as CrmDealActivity['type'])
      ? (obj.type as CrmDealActivity['type'])
      : 'note';
    const summary = clampString(obj.summary, 300);
    if (!summary) continue;
    cleaned.push({
      id: clampRequiredString(obj.id, `act_${Date.now()}_${cleaned.length}`, 64),
      type,
      summary,
      timestamp: clampRequiredString(obj.timestamp, new Date().toISOString(), 64)
    });
  }
  return cleaned;
}

function normalizeTimestampToIso(val: unknown): string {
  if (typeof val === 'string' && val.trim()) return val;
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as any).toDate === 'function') {
    try {
      return (val as any).toDate().toISOString();
    } catch {
      return new Date().toISOString();
    }
  }
  return new Date().toISOString();
}

function isPermissionDenied(err: unknown): boolean {
  const code = (err as any)?.code || '';
  const msg = err instanceof Error ? err.message : String(err);
  return code === 'permission-denied' || msg.toLowerCase().includes('insufficient permissions');
}

function normalizeStageNumber(val: unknown): StageNumber {
  if (val === 'ready' || val === 'launched') return val;
  const num = Math.round(Number(val));
  if (num >= 1 && num <= 6) return num as StageNumber;
  return 1;
}

function toFirestoreStageNumber(val: StageNumber): number {
  if (val === 'ready' || val === 'launched') return 6;
  return Math.min(6, Math.max(1, Number(val) || 1));
}

// ============================================================================
// CRM DEALS CLOUD SYNC (/crm_deals/{dealId})
// ============================================================================

export function subscribeUserCrmDeals(
  uid: string,
  onDeals: (deals: CrmDealRecord[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid) {
    return () => {};
  }

  const q = query(collection(db, 'crm_deals'), where('userId', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Array<CrmDealRecord & { _sortMs: number }> = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const stage: CrmDealStage = VALID_STAGES.includes(d.stage) ? d.stage : 'lead';
        const updatedIso = normalizeTimestampToIso(d.updatedAt || d.createdAt);
        items.push({
          id: docSnap.id,
          name: String(d.name || 'Unnamed Contact'),
          company: String(d.company || 'Independent'),
          email: typeof d.email === 'string' && d.email.trim() ? d.email : undefined,
          phone: typeof d.phone === 'string' && d.phone.trim() ? d.phone : undefined,
          industry: typeof d.industry === 'string' && d.industry.trim() ? d.industry : undefined,
          source: typeof d.source === 'string' && d.source.trim() ? d.source : undefined,
          tags: Array.isArray(d.tags) ? d.tags.filter((t: unknown): t is string => typeof t === 'string' && t.trim().length > 0) : undefined,
          value: typeof d.value === 'number' && Number.isFinite(d.value) ? d.value : 0,
          stage,
          date: typeof d.date === 'string' && d.date ? d.date : 'Synced',
          probability: typeof d.probability === 'number' && Number.isFinite(d.probability) ? d.probability : 30,
          notes: typeof d.notes === 'string' && d.notes.trim() ? d.notes : undefined,
          nextFollowUpAt: typeof d.nextFollowUpAt === 'string' && d.nextFollowUpAt.trim() ? d.nextFollowUpAt : undefined,
          nextAction: typeof d.nextAction === 'string' && d.nextAction.trim() ? d.nextAction : undefined,
          lostReason: typeof d.lostReason === 'string' && d.lostReason.trim() ? d.lostReason : undefined,
          campaignId: typeof d.campaignId === 'string' && d.campaignId.trim() ? d.campaignId : undefined,
          funnelId: typeof d.funnelId === 'string' && d.funnelId.trim() ? d.funnelId : undefined,
          webinarId: typeof d.webinarId === 'string' && d.webinarId.trim() ? d.webinarId : undefined,
          utmSource: typeof d.utmSource === 'string' && d.utmSource.trim() ? d.utmSource : undefined,
          utmCampaign: typeof d.utmCampaign === 'string' && d.utmCampaign.trim() ? d.utmCampaign : undefined,
          activities: normalizeActivities(d.activities),
          _sortMs: Date.parse(updatedIso) || 0
        });
      });

      items.sort((a, b) => b._sortMs - a._sortMs);
      const cleaned: CrmDealRecord[] = items.map(({ _sortMs, ...rest }) => rest);

      try {
        localStorage.setItem('novacontent_crm_deals', JSON.stringify(cleaned));
      } catch {}

      onDeals(cleaned);
    },
    (error) => {
      if (isPermissionDenied(error)) {
        try {
          handleFirestoreError(error, OperationType.LIST, 'crm_deals');
        } catch (wrapped) {
          onError?.(wrapped as Error);
        }
      } else {
        console.warn('[WorkspaceSync] crm_deals snapshot warning:', error);
        onError?.(error);
      }
    }
  );
}

export async function saveCrmDealToCloud(
  uid: string,
  deal: CrmDealRecord & { leadEmail?: string }
): Promise<CrmDealRecord> {
  const safeId = sanitizeDocId(deal.id, 'deal');
  const stage: CrmDealStage = VALID_STAGES.includes(deal.stage) ? deal.stage : 'lead';
  const safeValue = Math.min(100000000, Math.max(0, Number(deal.value) || 0));
  const rawProb = Number(deal.probability);
  const safeProb = Math.min(100, Math.max(0, Number.isFinite(rawProb) ? Math.round(rawProb) : 30));

  const emailVal = clampEditableString(deal.email ?? deal.leadEmail, 254);
  const phoneVal = clampEditableString(deal.phone, 40);
  const industryVal = clampEditableString(deal.industry, 160);
  const sourceVal = clampEditableString(deal.source, 120);
  const notesVal = clampEditableString(deal.notes, 2000);
  const followUpVal = clampEditableString(deal.nextFollowUpAt, 64);
  const nextActionVal = clampEditableString(deal.nextAction, 240);
  const lostReasonVal = clampEditableString(deal.lostReason, 300);
  const campaignIdVal = clampString(deal.campaignId, 128);
  const funnelIdVal = clampString(deal.funnelId, 128);
  const webinarIdVal = clampString(deal.webinarId, 128);
  const utmSourceVal = clampString(deal.utmSource, 160);
  const utmCampaignVal = clampString(deal.utmCampaign, 160);
  const tagsVal = Array.isArray(deal.tags)
    ? deal.tags
        .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        .map((t) => t.trim().slice(0, 40))
        .slice(0, 10)
    : undefined;
  const activitiesVal = normalizeActivities(deal.activities);

  const normalized: CrmDealRecord = {
    id: safeId,
    name: clampRequiredString(deal.name, 'Prospect', 160),
    company: clampRequiredString(deal.company, 'Company', 160),
    value: safeValue,
    stage,
    date: clampString(deal.date, 64) || 'Today',
    probability: safeProb,
    ...(emailVal ? { email: emailVal } : {}),
    ...(phoneVal ? { phone: phoneVal } : {}),
    ...(industryVal ? { industry: industryVal } : {}),
    ...(sourceVal ? { source: sourceVal } : {}),
    ...(tagsVal && tagsVal.length > 0 ? { tags: tagsVal } : {}),
    ...(notesVal ? { notes: notesVal } : {}),
    ...(followUpVal ? { nextFollowUpAt: followUpVal } : {}),
    ...(nextActionVal ? { nextAction: nextActionVal } : {}),
    ...(lostReasonVal ? { lostReason: lostReasonVal } : {}),
    ...(campaignIdVal ? { campaignId: campaignIdVal } : {}),
    ...(funnelIdVal ? { funnelId: funnelIdVal } : {}),
    ...(webinarIdVal ? { webinarId: webinarIdVal } : {}),
    ...(utmSourceVal ? { utmSource: utmSourceVal } : {}),
    ...(utmCampaignVal ? { utmCampaign: utmCampaignVal } : {}),
    ...(activitiesVal && activitiesVal.length > 0 ? { activities: activitiesVal } : {})
  };

  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid) {
    return normalized;
  }

  const path = `crm_deals/${safeId}`;
  const ref = doc(db, 'crm_deals', safeId);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const updatePayload: Record<string, unknown> = {
        name: normalized.name,
        company: normalized.company,
        value: normalized.value,
        stage: normalized.stage,
        date: normalized.date,
        probability: normalized.probability,
        updatedAt: serverTimestamp()
      };
      if (emailVal !== undefined) updatePayload.email = emailVal;
      if (phoneVal !== undefined) updatePayload.phone = phoneVal;
      if (industryVal !== undefined) updatePayload.industry = industryVal;
      if (sourceVal !== undefined) updatePayload.source = sourceVal;
      if (tagsVal !== undefined) updatePayload.tags = tagsVal;
      if (notesVal !== undefined) updatePayload.notes = notesVal;
      if (followUpVal !== undefined) updatePayload.nextFollowUpAt = followUpVal;
      if (nextActionVal !== undefined) updatePayload.nextAction = nextActionVal;
      if (lostReasonVal !== undefined) updatePayload.lostReason = lostReasonVal;
      if (campaignIdVal !== undefined) updatePayload.campaignId = campaignIdVal;
      if (funnelIdVal !== undefined) updatePayload.funnelId = funnelIdVal;
      if (webinarIdVal !== undefined) updatePayload.webinarId = webinarIdVal;
      if (utmSourceVal !== undefined) updatePayload.utmSource = utmSourceVal;
      if (utmCampaignVal !== undefined) updatePayload.utmCampaign = utmCampaignVal;
      if (activitiesVal !== undefined) updatePayload.activities = activitiesVal;

      await updateDoc(ref, updatePayload);
    } else {
      const createPayload: Record<string, unknown> = {
        id: safeId,
        userId: uid,
        name: normalized.name,
        company: normalized.company,
        value: normalized.value,
        stage: normalized.stage,
        date: normalized.date,
        probability: normalized.probability,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      if (emailVal) createPayload.email = emailVal;
      if (phoneVal) createPayload.phone = phoneVal;
      if (industryVal) createPayload.industry = industryVal;
      if (sourceVal) createPayload.source = sourceVal;
      if (tagsVal && tagsVal.length > 0) createPayload.tags = tagsVal;
      if (notesVal) createPayload.notes = notesVal;
      if (followUpVal) createPayload.nextFollowUpAt = followUpVal;
      if (nextActionVal) createPayload.nextAction = nextActionVal;
      if (lostReasonVal) createPayload.lostReason = lostReasonVal;
      if (campaignIdVal) createPayload.campaignId = campaignIdVal;
      if (funnelIdVal) createPayload.funnelId = funnelIdVal;
      if (webinarIdVal) createPayload.webinarId = webinarIdVal;
      if (utmSourceVal) createPayload.utmSource = utmSourceVal;
      if (utmCampaignVal) createPayload.utmCampaign = utmCampaignVal;
      if (activitiesVal && activitiesVal.length > 0) createPayload.activities = activitiesVal;

      await setDoc(ref, createPayload);
    }
  } catch (error) {
    if (isPermissionDenied(error)) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
    console.warn('[WorkspaceSync] saveCrmDealToCloud failed:', error);
  }

  return normalized;
}

export async function deleteCrmDealFromCloud(uid: string, dealId: string): Promise<void> {
  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid) return;
  const safeId = sanitizeDocId(dealId, 'deal');
  const path = `crm_deals/${safeId}`;
  try {
    await deleteDoc(doc(db, 'crm_deals', safeId));
  } catch (error) {
    if (isPermissionDenied(error)) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
    console.warn('[WorkspaceSync] deleteCrmDealFromCloud failed:', error);
  }
}

// ============================================================================
// BUSINESS PROJECTS CLOUD SYNC (/projects/{projectId})
// ============================================================================

export function subscribeUserProjects(
  uid: string,
  onProjects: (projects: BusinessProject[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid) {
    return () => {};
  }

  const q = query(collection(db, 'projects'), where('userId', '==', uid));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: BusinessProject[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        items.push({
          id: docSnap.id,
          name: String(d.name || 'Untitled Workspace'),
          industry: String(d.industry || 'Digital Products & Services'),
          tagline: typeof d.tagline === 'string' ? d.tagline : undefined,
          currentStage: normalizeStageNumber(d.currentStage),
          completedDeliverablesCount: typeof d.completedDeliverablesCount === 'number' ? d.completedDeliverablesCount : 0,
          createdAt: normalizeTimestampToIso(d.createdAt),
          updatedAt: normalizeTimestampToIso(d.updatedAt)
        });
      });

      items.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));

      try {
        localStorage.setItem('novacontent_cofounder_projects', JSON.stringify(items));
      } catch {}

      onProjects(items);
    },
    (error) => {
      if (isPermissionDenied(error)) {
        try {
          handleFirestoreError(error, OperationType.LIST, 'projects');
        } catch (wrapped) {
          onError?.(wrapped as Error);
        }
      } else {
        console.warn('[WorkspaceSync] projects snapshot warning:', error);
        onError?.(error);
      }
    }
  );
}

export async function saveProjectToCloud(
  uid: string,
  project: BusinessProject
): Promise<BusinessProject> {
  const safeId = sanitizeDocId(project.id, 'proj');
  const safeName = clampRequiredString(project.name, 'My Workspace', 160);
  const safeIndustry = clampRequiredString(project.industry, 'Digital Products & Services', 160);
  const safeTagline = clampString(project.tagline, 300);
  const safeStage: StageNumber = normalizeStageNumber(project.currentStage);
  const safeFirestoreStage = toFirestoreStageNumber(safeStage);
  const safeDeliverables = Math.min(100, Math.max(0, Math.round(Number(project.completedDeliverablesCount) || 0)));

  const normalized: BusinessProject = {
    ...project,
    id: safeId,
    name: safeName,
    industry: safeIndustry,
    tagline: safeTagline,
    currentStage: safeStage,
    completedDeliverablesCount: safeDeliverables,
    updatedAt: new Date().toISOString()
  };

  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid) {
    return normalized;
  }

  const path = `projects/${safeId}`;
  const ref = doc(db, 'projects', safeId);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const updatePayload: Record<string, unknown> = {
        name: safeName,
        industry: safeIndustry,
        currentStage: safeFirestoreStage,
        completedDeliverablesCount: safeDeliverables,
        updatedAt: serverTimestamp()
      };
      if (safeTagline !== undefined) updatePayload.tagline = safeTagline;
      await updateDoc(ref, updatePayload);
    } else {
      const createPayload: Record<string, unknown> = {
        id: safeId,
        userId: uid,
        name: safeName,
        industry: safeIndustry,
        currentStage: safeFirestoreStage,
        completedDeliverablesCount: safeDeliverables,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      if (safeTagline !== undefined) createPayload.tagline = safeTagline;
      await setDoc(ref, createPayload);
    }
  } catch (error) {
    if (isPermissionDenied(error)) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
    console.warn('[WorkspaceSync] saveProjectToCloud failed:', error);
  }

  return normalized;
}

export async function deleteProjectFromCloud(uid: string, projectId: string): Promise<void> {
  if (!uid || !auth.currentUser || auth.currentUser.uid !== uid) return;
  const safeId = sanitizeDocId(projectId, 'proj');
  const path = `projects/${safeId}`;
  try {
    await deleteDoc(doc(db, 'projects', safeId));
  } catch (error) {
    if (isPermissionDenied(error)) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
    console.warn('[WorkspaceSync] deleteProjectFromCloud failed:', error);
  }
}
