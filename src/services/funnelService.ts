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
  getDocs,
  serverTimestamp
} from '../firebase';
import {
  AnalyticsEvent,
  AnalyticsEventType,
  AutomationConfig,
  ConversionEvent,
  EmailDispatchLogItem,
  EmailProviderStatus,
  EmailSequence,
  FormSubmission,
  Funnel,
  FunnelBundle,
  FunnelLead,
  FunnelLeadStage,
  FunnelStageRecord,
  LandingPageRecord,
  LeadForm,
  LeadMagnet,
  PublicFunnel
} from '../types/funnel';
import { safeStorage } from '../utils/safeStorage';
import {
  CrmDealRecord,
  CrmDealStage,
  saveCrmDealToCloud
} from './workspaceSyncService';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write'
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: Array<{
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const currentUser = auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo: (currentUser?.providerData || []).map((p) => ({
        providerId: p.providerId,
        displayName: p.displayName,
        email: p.email,
        photoUrl: p.photoURL
      }))
    }
  };
  console.warn('Firestore Operation Diagnostic:', JSON.stringify(errInfo));
  return errInfo;
}

const LOCAL_FUNNELS_KEY = 'novacontent_leadgen_funnels_v1';

function stripUndefined<T extends Record<string, any>>(obj: T): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export function sanitizeFirestoreId(raw: string): string {
  const cleaned = (raw || 'id').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `id_${Date.now().toString(36)}`;
}

async function upsertFirestoreDoc(
  collectionName: string,
  docId: string,
  fullPayload: Record<string, any>,
  mutableUpdatePayload: Record<string, any>
): Promise<void> {
  if (!auth.currentUser) return;
  const path = `${collectionName}/${docId}`;
  try {
    const ref = doc(db, collectionName, docId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ...stripUndefined(fullPayload),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } else {
      await updateDoc(ref, {
        ...stripUndefined(mutableUpdatePayload),
        updatedAt: serverTimestamp()
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function saveLocalFunnelCache(bundle: FunnelBundle): void {
  try {
    const all = loadLocalFunnelCache();
    const next = [bundle, ...all.filter((b) => b.funnel.id !== bundle.funnel.id)];
    safeStorage.setItem(LOCAL_FUNNELS_KEY, JSON.stringify(next));
  } catch {}
}

export function loadLocalFunnelCache(): FunnelBundle[] {
  try {
    const raw = safeStorage.getItem(LOCAL_FUNNELS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

export function removeLocalFunnelCache(funnelId: string): void {
  try {
    const next = loadLocalFunnelCache().filter((b) => b.funnel.id !== funnelId);
    safeStorage.setItem(LOCAL_FUNNELS_KEY, JSON.stringify(next));
  } catch {}
}

/**
 * Synchronizes a funnel bundle across local storage cache, Express backend store, and Firestore.
 */
export async function saveFunnelBundle(bundle: FunnelBundle): Promise<FunnelBundle> {
  const activeUid = auth.currentUser?.uid || sanitizeFirestoreId(bundle.funnel.userId || 'owner');
  const normalizedBundle: FunnelBundle = {
    ...bundle,
    funnel: { ...bundle.funnel, userId: activeUid, updatedAt: new Date().toISOString() },
    stages: bundle.stages.map((s) => ({ ...s, userId: activeUid })),
    landingPage: { ...bundle.landingPage, userId: activeUid, slug: bundle.funnel.slug },
    thankYouPage: { ...bundle.thankYouPage, userId: activeUid, slug: bundle.funnel.slug },
    leadMagnet: { ...bundle.leadMagnet, userId: activeUid },
    leadForm: { ...bundle.leadForm, userId: activeUid },
    emailSequence: { ...bundle.emailSequence, userId: activeUid },
    automations: bundle.automations.map((a) => ({ ...a, userId: activeUid }))
  };

  saveLocalFunnelCache(normalizedBundle);
  syncAutomationsToWorkspace(normalizedBundle.automations, normalizedBundle.funnel.name);

  // Persist to Express backend store (ensures public visitor APIs /f/:slug always resolve)
  let serverBundle = normalizedBundle;
  try {
    const res = await fetch('/api/funnels/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bundle: normalizedBundle })
    });
    if (res.ok) {
      const json = await res.json();
      if (json?.bundle) serverBundle = json.bundle;
    }
  } catch (err) {
    console.warn('[FUNNEL SYNC] Backend sync notice:', err);
  }

  // Persist to Cloud Firestore when authenticated via Firebase Auth
  if (auth.currentUser && auth.currentUser.uid === activeUid) {
    const f = serverBundle.funnel;
    await upsertFirestoreDoc(
      'funnels',
      f.id,
      {
        id: f.id,
        userId: activeUid,
        name: f.name,
        slug: f.slug,
        templateId: f.templateId || '',
        status: f.status,
        businessName: f.businessName,
        industry: f.industry || '',
        targetAudience: f.targetAudience || '',
        coreOffer: f.coreOffer || '',
        pricePoint: f.pricePoint || '',
        brandColors: f.brandColors,
        trafficStrategy: f.trafficStrategy,
        utmDefaults: f.utmDefaults || { source: 'meta', medium: 'paid_social', campaign: f.slug },
        customDomain: f.customDomain || '',
        subdomainSlug: f.subdomainSlug || '',
        publishedSiteId: f.publishedSiteId || '',
        currentStage: f.currentStage || 1,
        publishedAt: f.publishedAt || ''
      },
      {
        name: f.name,
        slug: f.slug,
        templateId: f.templateId || '',
        status: f.status,
        businessName: f.businessName,
        industry: f.industry || '',
        targetAudience: f.targetAudience || '',
        coreOffer: f.coreOffer || '',
        pricePoint: f.pricePoint || '',
        brandColors: f.brandColors,
        trafficStrategy: f.trafficStrategy,
        utmDefaults: f.utmDefaults || { source: 'meta', medium: 'paid_social', campaign: f.slug },
        customDomain: f.customDomain || '',
        subdomainSlug: f.subdomainSlug || '',
        publishedSiteId: f.publishedSiteId || '',
        currentStage: f.currentStage || 1,
        publishedAt: f.publishedAt || ''
      }
    );

    for (const st of serverBundle.stages) {
      await upsertFirestoreDoc(
        'funnel_stages',
        st.id,
        {
          id: st.id,
          funnelId: st.funnelId,
          userId: activeUid,
          stageType: st.stageType,
          title: st.title,
          order: st.order,
          status: st.status,
          summary: st.summary || ''
        },
        {
          stageType: st.stageType,
          title: st.title,
          order: st.order,
          status: st.status,
          summary: st.summary || ''
        }
      );
    }

    for (const pg of [serverBundle.landingPage, serverBundle.thankYouPage]) {
      await upsertFirestoreDoc(
        'landing_pages',
        pg.id,
        {
          id: pg.id,
          funnelId: pg.funnelId,
          userId: activeUid,
          pageType: pg.pageType,
          slug: f.slug,
          status: f.status === 'published' ? 'published' : 'draft',
          config: pg.config
        },
        {
          slug: f.slug,
          status: f.status === 'published' ? 'published' : 'draft',
          config: pg.config
        }
      );
    }

    const lm = serverBundle.leadMagnet;
    await upsertFirestoreDoc(
      'lead_magnets',
      lm.id,
      {
        id: lm.id,
        funnelId: lm.funnelId,
        userId: activeUid,
        title: lm.title,
        subtitle: lm.subtitle || '',
        format: lm.format,
        deliveryMethod: lm.deliveryMethod,
        externalUrl: lm.externalUrl || '',
        content: lm.content
      },
      {
        title: lm.title,
        subtitle: lm.subtitle || '',
        format: lm.format,
        deliveryMethod: lm.deliveryMethod,
        externalUrl: lm.externalUrl || '',
        content: lm.content
      }
    );

    const lf = serverBundle.leadForm;
    await upsertFirestoreDoc(
      'lead_forms',
      lf.id,
      {
        id: lf.id,
        funnelId: lf.funnelId,
        userId: activeUid,
        title: lf.title,
        subtitle: lf.subtitle || '',
        submitButtonText: lf.submitButtonText,
        privacyNote: lf.privacyNote || '',
        requireConsent: Boolean(lf.requireConsent),
        consentLabel: lf.consentLabel || '',
        redirectToThankYou: Boolean(lf.redirectToThankYou),
        fields: lf.fields
      },
      {
        title: lf.title,
        subtitle: lf.subtitle || '',
        submitButtonText: lf.submitButtonText,
        privacyNote: lf.privacyNote || '',
        requireConsent: Boolean(lf.requireConsent),
        consentLabel: lf.consentLabel || '',
        redirectToThankYou: Boolean(lf.redirectToThankYou),
        fields: lf.fields
      }
    );

    const seq = serverBundle.emailSequence;
    await upsertFirestoreDoc(
      'email_sequences',
      seq.id,
      {
        id: seq.id,
        funnelId: seq.funnelId,
        userId: activeUid,
        name: seq.name,
        status: seq.status,
        steps: seq.steps
      },
      {
        name: seq.name,
        status: seq.status,
        steps: seq.steps
      }
    );

    for (const auto of serverBundle.automations) {
      await upsertFirestoreDoc(
        'automation_configs',
        auto.id,
        {
          id: auto.id,
          funnelId: auto.funnelId,
          userId: activeUid,
          name: auto.name,
          trigger: auto.trigger,
          action: auto.action,
          enabled: Boolean(auto.enabled),
          executionsCount: Number(auto.executionsCount) || 0,
          lastRunAt: auto.lastRunAt || ''
        },
        {
          name: auto.name,
          trigger: auto.trigger,
          action: auto.action,
          enabled: Boolean(auto.enabled),
          executionsCount: Number(auto.executionsCount) || 0,
          lastRunAt: auto.lastRunAt || ''
        }
      );
    }

    // Publish / sync PII-free public_funnels document for unauthenticated visitors
    await upsertFirestoreDoc(
      'public_funnels',
      f.id,
      {
        id: f.id,
        funnelId: f.id,
        userId: activeUid,
        slug: f.slug,
        status: f.status === 'published' ? 'published' : 'unpublished',
        businessName: f.businessName,
        landingPage: { ...(serverBundle.landingPage.config as any), brandColors: f.brandColors },
        thankYouPage: serverBundle.thankYouPage.config,
        formConfig: {
          id: lf.id,
          title: lf.title,
          subtitle: lf.subtitle || '',
          submitButtonText: lf.submitButtonText,
          privacyNote: lf.privacyNote || '',
          requireConsent: Boolean(lf.requireConsent),
          consentLabel: lf.consentLabel || '',
          redirectToThankYou: Boolean(lf.redirectToThankYou),
          fields: lf.fields
        },
        leadMagnetSummary: {
          id: lm.id,
          title: lm.title,
          subtitle: lm.subtitle || '',
          format: lm.format,
          deliveryMethod: lm.deliveryMethod,
          externalUrl: lm.externalUrl || ''
        },
        publishedAt: f.publishedAt || ''
      },
      {
        slug: f.slug,
        status: f.status === 'published' ? 'published' : 'unpublished',
        businessName: f.businessName,
        landingPage: { ...(serverBundle.landingPage.config as any), brandColors: f.brandColors },
        thankYouPage: serverBundle.thankYouPage.config,
        formConfig: {
          id: lf.id,
          title: lf.title,
          subtitle: lf.subtitle || '',
          submitButtonText: lf.submitButtonText,
          privacyNote: lf.privacyNote || '',
          requireConsent: Boolean(lf.requireConsent),
          consentLabel: lf.consentLabel || '',
          redirectToThankYou: Boolean(lf.redirectToThankYou),
          fields: lf.fields
        },
        leadMagnetSummary: {
          id: lm.id,
          title: lm.title,
          subtitle: lm.subtitle || '',
          format: lm.format,
          deliveryMethod: lm.deliveryMethod,
          externalUrl: lm.externalUrl || ''
        },
        publishedAt: f.publishedAt || ''
      }
    );
  }

  saveLocalFunnelCache(serverBundle);
  return serverBundle;
}

export async function loadUserFunnels(userId: string): Promise<FunnelBundle[]> {
  const effectiveUid = auth.currentUser?.uid || sanitizeFirestoreId(userId || 'owner');
  const map = new Map<string, FunnelBundle>();

  // 1. Load backend persisted bundles
  try {
    const res = await fetch(`/api/funnels/user/${encodeURIComponent(effectiveUid)}`);
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.bundles)) {
        for (const b of json.bundles) {
          map.set(b.funnel.id, b);
        }
      }
    }
  } catch {}

  // 2. Hydrate from Firestore if Firebase Auth session is active
  if (auth.currentUser) {
    try {
      const fSnap = await getDocs(
        query(collection(db, 'funnels'), where('userId', '==', auth.currentUser.uid))
      );
      for (const fDoc of fSnap.docs) {
        const fData = fDoc.data() as Funnel;
        if (map.has(fData.id)) {
          // Hydrate latest Firestore leads/submissions/conversions/analytics into bundle
          const existing = map.get(fData.id)!;
          const hydrated = await hydrateRuntimeDocsFromFirestore(existing);
          map.set(fData.id, hydrated);
        } else {
          // Reconstruct full bundle from Firestore child collections
          const reconstructed = await loadSingleBundleFromFirestore(fData);
          if (reconstructed) map.set(fData.id, reconstructed);
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'funnels');
    }
  }

  // 3. Merge local cache fallback
  for (const localB of loadLocalFunnelCache()) {
    if (!map.has(localB.funnel.id)) {
      map.set(localB.funnel.id, localB);
      // Ensure backend also knows about locally cached funnels
      fetch('/api/funnels/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bundle: localB })
      }).catch(() => {});
    }
  }

  return Array.from(map.values()).sort((a, b) =>
    (b.funnel.updatedAt || '').localeCompare(a.funnel.updatedAt || '')
  );
}

async function hydrateRuntimeDocsFromFirestore(bundle: FunnelBundle): Promise<FunnelBundle> {
  if (!auth.currentUser) return bundle;
  const fId = bundle.funnel.id;
  try {
    const [leadsSnap, convSnap, evtSnap] = await Promise.all([
      getDocs(query(collection(db, 'leads'), where('funnelId', '==', fId))),
      getDocs(query(collection(db, 'conversion_events'), where('funnelId', '==', fId))),
      getDocs(query(collection(db, 'analytics_events'), where('funnelId', '==', fId)))
    ]);

    const fsLeads = leadsSnap.docs.map((d) => normalizeTimestamps(d.data()) as FunnelLead);
    const fsConvs = convSnap.docs.map((d) => normalizeTimestamps(d.data()) as ConversionEvent);
    const fsEvts = evtSnap.docs.map((d) => normalizeTimestamps(d.data()) as AnalyticsEvent);

    const leads = mergeById(fsLeads, bundle.leads || []);
    const conversions = mergeById(fsConvs, bundle.conversions || []);
    const analyticsEvents = mergeById(fsEvts, bundle.analyticsEvents || []);

    return { ...bundle, leads, conversions, analyticsEvents };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `funnels/${fId}/runtime`);
    return bundle;
  }
}

async function loadSingleBundleFromFirestore(funnel: Funnel): Promise<FunnelBundle | null> {
  if (!auth.currentUser) return null;
  const fId = funnel.id;
  try {
    const [stgSnap, lpSnap, lmSnap, lfSnap, seqSnap, autoSnap, leadsSnap, subSnap, convSnap, evtSnap] =
      await Promise.all([
        getDocs(query(collection(db, 'funnel_stages'), where('funnelId', '==', fId))),
        getDocs(query(collection(db, 'landing_pages'), where('funnelId', '==', fId))),
        getDocs(query(collection(db, 'lead_magnets'), where('funnelId', '==', fId))),
        getDocs(query(collection(db, 'lead_forms'), where('funnelId', '==', fId))),
        getDocs(query(collection(db, 'email_sequences'), where('funnelId', '==', fId))),
        getDocs(query(collection(db, 'automation_configs'), where('funnelId', '==', fId))),
        getDocs(query(collection(db, 'leads'), where('funnelId', '==', fId))),
        getDocs(query(collection(db, 'form_submissions'), where('funnelId', '==', fId))),
        getDocs(query(collection(db, 'conversion_events'), where('funnelId', '==', fId))),
        getDocs(query(collection(db, 'analytics_events'), where('funnelId', '==', fId)))
      ]);

    const pages = lpSnap.docs.map((d) => normalizeTimestamps(d.data()) as LandingPageRecord);
    const landingPage = pages.find((p) => p.pageType === 'landing');
    const thankYouPage = pages.find((p) => p.pageType === 'thank_you');
    const leadMagnet = lmSnap.docs[0] ? (normalizeTimestamps(lmSnap.docs[0].data()) as LeadMagnet) : null;
    const leadForm = lfSnap.docs[0] ? (normalizeTimestamps(lfSnap.docs[0].data()) as LeadForm) : null;
    const emailSequence = seqSnap.docs[0] ? (normalizeTimestamps(seqSnap.docs[0].data()) as EmailSequence) : null;

    if (!landingPage || !thankYouPage || !leadMagnet || !leadForm || !emailSequence) return null;

    const leads = leadsSnap.docs.map((d) => normalizeTimestamps(d.data()) as FunnelLead);
    const conversions = convSnap.docs.map((d) => normalizeTimestamps(d.data()) as ConversionEvent);
    const analyticsEvents = evtSnap.docs.map((d) => normalizeTimestamps(d.data()) as AnalyticsEvent);
    const submissions = subSnap.docs.map((d) => normalizeTimestamps(d.data()) as FormSubmission);
    const stages = stgSnap.docs
      .map((d) => normalizeTimestamps(d.data()) as FunnelStageRecord)
      .sort((a, b) => a.order - b.order);
    const automations = autoSnap.docs.map((d) => normalizeTimestamps(d.data()) as AutomationConfig);

    const bundle: FunnelBundle = {
      funnel: normalizeTimestamps(funnel),
      stages,
      landingPage,
      thankYouPage,
      leadMagnet,
      leadForm,
      emailSequence,
      automations,
      leads,
      submissions,
      conversions,
      analyticsEvents,
      analyticsSummary: {
        pageViews: analyticsEvents.filter((e) => e.eventType === 'page_view').length,
        formStarts: analyticsEvents.filter((e) => e.eventType === 'form_start').length,
        formSubmissions: Math.max(
          analyticsEvents.filter((e) => e.eventType === 'form_submit').length,
          submissions.length
        ),
        leadMagnetDownloads: analyticsEvents.filter((e) => e.eventType === 'lead_magnet_download').length,
        thankYouViews: analyticsEvents.filter((e) => e.eventType === 'thank_you_view').length,
        ctaClicks: analyticsEvents.filter((e) => e.eventType === 'cta_click').length,
        emailsSent: analyticsEvents.filter((e) => e.eventType === 'email_sent').length,
        conversions: conversions.length,
        totalRevenue: conversions.reduce((s, c) => s + (Number(c.amount) || 0), 0),
        optInRate: 0,
        conversionRate: 0,
        revenuePerVisitor: 0,
        sourceBreakdown: []
      }
    };
    return bundle;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `funnels/${fId}`);
    return null;
  }
}

function normalizeTimestamps<T extends Record<string, any>>(obj: T): T {
  const copy: any = { ...obj };
  if (copy.createdAt && typeof copy.createdAt.toDate === 'function') {
    copy.createdAt = copy.createdAt.toDate().toISOString();
  }
  if (copy.updatedAt && typeof copy.updatedAt.toDate === 'function') {
    copy.updatedAt = copy.updatedAt.toDate().toISOString();
  }
  return copy;
}

function mergeById<T extends { id: string }>(primary: T[], secondary: T[]): T[] {
  const map = new Map<string, T>();
  for (const x of secondary) map.set(x.id, x);
  for (const x of primary) map.set(x.id, x);
  return Array.from(map.values());
}

export async function refreshFunnelState(funnelId: string): Promise<FunnelBundle | null> {
  try {
    const res = await fetch(`/api/funnels/${encodeURIComponent(funnelId)}/state`);
    if (res.ok) {
      const json = await res.json();
      if (json?.bundle) {
        const hydrated = await hydrateRuntimeDocsFromFirestore(json.bundle);
        saveLocalFunnelCache(hydrated);
        syncAllFunnelLeadsToCrm(hydrated.leads, hydrated.funnel.name);
        syncAutomationsToWorkspace(hydrated.automations, hydrated.funnel.name);
        return hydrated;
      }
    }
  } catch {}
  return null;
}

export async function deleteFunnel(funnelId: string): Promise<void> {
  removeLocalFunnelCache(funnelId);
  try {
    await fetch(`/api/funnels/${encodeURIComponent(funnelId)}`, { method: 'DELETE' });
  } catch {}
  if (auth.currentUser) {
    try {
      await deleteDoc(doc(db, 'funnels', funnelId));
      await deleteDoc(doc(db, 'public_funnels', funnelId)).catch(() => {});
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `funnels/${funnelId}`);
    }
  }
}

// ---------------- PUBLIC VISITOR OPERATIONS ----------------
export async function fetchPublicFunnelBySlug(
  slug: string,
  preview = false
): Promise<PublicFunnel | null> {
  // 1. Try backend API (works immediately in preview & published mode)
  try {
    const res = await fetch(
      `/api/funnels/public/${encodeURIComponent(slug)}${preview ? '?preview=true' : ''}`
    );
    if (res.ok) {
      const json = await res.json();
      if (json?.publicFunnel) return json.publicFunnel;
    }
  } catch {}

  // 2. Fallback to Firestore PII-free public_funnels collection
  try {
    const snap = await getDocs(
      query(collection(db, 'public_funnels'), where('slug', '==', slug), where('status', '==', 'published'))
    );
    if (!snap.empty) {
      return normalizeTimestamps(snap.docs[0].data()) as PublicFunnel;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `public_funnels?slug=${slug}`);
  }

  return null;
}

export async function trackPublicEvent(params: {
  slug: string;
  funnelId: string;
  userId: string;
  eventType: AnalyticsEventType;
  leadId?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  preview?: boolean;
}): Promise<void> {
  // Send to backend analytics log
  fetch(`/api/funnels/public/${encodeURIComponent(params.slug)}/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      eventType: params.eventType,
      leadId: params.leadId,
      utmSource: params.utmSource,
      utmMedium: params.utmMedium,
      utmCampaign: params.utmCampaign,
      preview: Boolean(params.preview)
    })
  }).catch(() => {});

  // Persist to Firestore analytics_events for published funnels (best-effort if public_funnels exists)
  if (!params.preview) {
    const evtId = `evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    try {
      await setDoc(doc(db, 'analytics_events', evtId), {
        id: evtId,
        funnelId: params.funnelId,
        userId: params.userId,
        leadId: params.leadId || '',
        eventType: params.eventType,
        pageSlug: params.slug,
        utmSource: params.utmSource || 'direct',
        utmMedium: params.utmMedium || '',
        utmCampaign: params.utmCampaign || '',
        createdAt: serverTimestamp()
      });
    } catch {
      // Silently ignore if funnel isn't published in Firestore public_funnels
    }
  }
}

export async function submitPublicCaptureForm(params: {
  publicFunnel: PublicFunnel;
  firstName: string;
  lastName?: string;
  email: string;
  phone?: string;
  company?: string;
  answers?: Record<string, string>;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  preview?: boolean;
}): Promise<{
  success: boolean;
  lead?: FunnelLead;
  redirectUrl?: string;
  leadMagnetUrl?: string;
  welcomeEmail?: any;
  error?: string;
}> {
  const res = await fetch(
    `/api/funnels/public/${encodeURIComponent(params.publicFunnel.slug)}/submit`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: params.firstName,
        lastName: params.lastName,
        email: params.email,
        phone: params.phone,
        company: params.company,
        answers: params.answers,
        utmSource: params.utmSource,
        utmMedium: params.utmMedium,
        utmCampaign: params.utmCampaign,
        preview: Boolean(params.preview)
      })
    }
  );

  const json = await res.json();
  if (!res.ok || !json.success) {
    return { success: false, error: json?.error || 'Submission failed' };
  }

  const lead: FunnelLead = json.lead;
  const sub = json.submission;

  // Also persist directly to Firestore collections when published (enforces visitor create rules)
  if (!params.preview && params.publicFunnel.status === 'published') {
    try {
      await setDoc(doc(db, 'form_submissions', sub.id), {
        id: sub.id,
        funnelId: params.publicFunnel.funnelId,
        formId: params.publicFunnel.formConfig.id,
        userId: params.publicFunnel.userId,
        leadId: lead.id,
        firstName: sub.firstName,
        lastName: sub.lastName || '',
        email: sub.email,
        phone: sub.phone || '',
        company: sub.company || '',
        answers: sub.answers || {},
        utmSource: sub.utmSource || 'direct',
        utmMedium: sub.utmMedium || '',
        utmCampaign: sub.utmCampaign || '',
        createdAt: serverTimestamp()
      });

      await setDoc(doc(db, 'leads', lead.id), {
        id: lead.id,
        funnelId: params.publicFunnel.funnelId,
        userId: params.publicFunnel.userId,
        submissionId: sub.id,
        firstName: lead.firstName,
        lastName: lead.lastName || '',
        email: lead.email,
        phone: lead.phone || '',
        company: lead.company || '',
        source: lead.source || params.publicFunnel.slug,
        utmSource: lead.utmSource || 'direct',
        utmCampaign: lead.utmCampaign || params.publicFunnel.slug,
        stage: 'new',
        leadMagnetDelivered: true,
        welcomeEmailStatus: lead.welcomeEmailStatus || 'pending',
        currentSequenceStep: lead.currentSequenceStep || 0,
        conversionValue: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      const subEvtId = `evt_${Date.now().toString(36)}_sub`;
      await setDoc(doc(db, 'analytics_events', subEvtId), {
        id: subEvtId,
        funnelId: params.publicFunnel.funnelId,
        userId: params.publicFunnel.userId,
        leadId: lead.id,
        eventType: 'form_submit',
        pageSlug: params.publicFunnel.slug,
        utmSource: lead.utmSource || 'direct',
        utmMedium: params.utmMedium || '',
        utmCampaign: params.utmCampaign || '',
        createdAt: serverTimestamp()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'leads');
    }
  }

  // Push lead directly into existing NovaContentAI CRM pipeline store
  syncLeadToCrmBoard(lead, params.publicFunnel.businessName);

  return {
    success: true,
    lead,
    redirectUrl: json.redirectUrl,
    leadMagnetUrl: json.leadMagnetUrl,
    welcomeEmail: json.welcomeEmail
  };
}

export async function recordVisitorOrOwnerConversion(params: {
  mode: 'visitor' | 'owner';
  slug?: string;
  funnelId: string;
  userId: string;
  leadId?: string;
  leadEmail?: string;
  offerName: string;
  eventType: 'sale' | 'booking' | 'upsell';
  amount: number;
  utmSource?: string;
  funnelName?: string;
  preview?: boolean;
}) {
  const endpoint =
    params.mode === 'visitor' && params.slug
      ? `/api/funnels/public/${encodeURIComponent(params.slug)}/conversion`
      : `/api/funnels/${encodeURIComponent(params.funnelId)}/conversions/record`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      leadId: params.leadId,
      leadEmail: params.leadEmail,
      offerName: params.offerName,
      eventType: params.eventType,
      amount: params.amount,
      currency: 'USD',
      utmSource: params.utmSource,
      recordedBy: params.mode,
      preview: Boolean(params.preview)
    })
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    return { success: false, error: json?.error || 'Conversion recording failed' };
  }

  const conv: ConversionEvent = json.conversion;

  // Write conversion event + update lead in Firestore when possible
  if (!params.preview) {
    try {
      await setDoc(doc(db, 'conversion_events', conv.id), {
        id: conv.id,
        funnelId: conv.funnelId,
        userId: conv.userId,
        leadId: conv.leadId || '',
        leadEmail: conv.leadEmail || '',
        eventType: conv.eventType,
        offerName: conv.offerName,
        amount: conv.amount,
        currency: conv.currency,
        utmSource: conv.utmSource || 'direct',
        recordedBy: params.mode,
        createdAt: serverTimestamp()
      });

      if (auth.currentUser && json.updatedLead) {
        await updateDoc(doc(db, 'leads', json.updatedLead.id), {
          stage: 'converted',
          conversionValue: json.updatedLead.conversionValue,
          updatedAt: serverTimestamp()
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'conversion_events');
    }
  }

  if (json.updatedLead) {
    syncLeadToCrmBoard(json.updatedLead, params.funnelName || 'Lead Gen Funnel');
  }

  return { success: true, ...json };
}

export async function updateLeadCrmStage(
  funnelId: string,
  lead: FunnelLead,
  stage: FunnelLeadStage,
  funnelName: string
) {
  const res = await fetch(`/api/funnels/${encodeURIComponent(funnelId)}/leads/${encodeURIComponent(lead.id)}/stage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ stage })
  });
  const json = await res.json();
  if (auth.currentUser) {
    try {
      await updateDoc(doc(db, 'leads', lead.id), {
        stage,
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `leads/${lead.id}`);
    }
  }
  syncLeadToCrmBoard({ ...lead, stage }, funnelName);
  return json;
}

// ---------------- EMAIL PROVIDER & AI GENERATION ----------------
export async function getEmailProviderStatusApi(userId: string): Promise<{
  status: EmailProviderStatus;
  logs: EmailDispatchLogItem[];
  smtpSummary?: any;
}> {
  const res = await fetch(`/api/funnels/email-provider/status?userId=${encodeURIComponent(userId)}`);
  const json = await res.json();
  return {
    status: json.status,
    logs: json.logs || [],
    smtpSummary: json.smtpSummary
  };
}

export async function saveSmtpProviderConfigApi(payload: {
  userId: string;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass?: string;
  fromEmail?: string;
  fromName?: string;
}) {
  const res = await fetch('/api/funnels/email-provider/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return res.json();
}

export async function verifySmtpConnectionApi(payload: {
  userId: string;
  host?: string;
  port?: number;
  secure?: boolean;
  user?: string;
  pass?: string;
}) {
  const res = await fetch('/api/funnels/email-provider/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return res.json();
}

export async function sendTestFunnelEmailApi(payload: {
  userId: string;
  to: string;
  businessName: string;
}) {
  const res = await fetch('/api/funnels/email-provider/send-test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return res.json();
}

export async function executeDueSequenceApi(funnelId: string, leadId?: string) {
  const res = await fetch(`/api/funnels/${encodeURIComponent(funnelId)}/sequences/execute-due`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ leadId })
  });
  return res.json();
}

export async function generateFunnelStageAiApi(payload: {
  stage: 'traffic_strategy' | 'lead_magnet' | 'landing_page' | 'thank_you_page' | 'email_sequence';
  businessName: string;
  industry: string;
  targetAudience: string;
  coreOffer: string;
  painPoint: string;
  pricePoint?: string;
  currentPromptNote?: string;
}) {
  const res = await fetch('/api/funnels/ai/generate-stage', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return res.json();
}

// ---------------- EXISTING CRM & AUTOMATION BRIDGES ----------------
function mapLeadStageToCrmStage(stage: FunnelLeadStage): CrmDealStage {
  switch (stage) {
    case 'converted':
      return 'won';
    case 'lost':
      return 'lost';
    case 'qualified':
      return 'proposal';
    case 'nurturing':
      return 'contacted';
    default:
      return 'lead';
  }
}

export function syncLeadToCrmBoard(lead: FunnelLead, funnelName: string): void {
  try {
    const raw = localStorage.getItem('novacontent_crm_deals');
    const deals: CrmDealRecord[] = raw ? JSON.parse(raw) : [];
    const dealId = `funnel_${lead.id}`;
    const crmStage = mapLeadStageToCrmStage(lead.stage);
    const createdTimestamp = lead.createdAt || new Date().toISOString();
    const dealRecord: CrmDealRecord = {
      id: dealId,
      name: `${lead.firstName}${lead.lastName ? ` ${lead.lastName}` : ''}`.trim() || lead.email,
      company: lead.company || funnelName,
      email: lead.email,
      ...(lead.phone ? { phone: lead.phone } : {}),
      source: `Funnel: ${funnelName}`,
      funnelId: lead.funnelId,
      ...(lead.utmSource ? { utmSource: lead.utmSource } : {}),
      ...(lead.utmCampaign ? { utmCampaign: lead.utmCampaign } : {}),
      tags: ['Lead Funnel', ...(lead.utmSource ? [lead.utmSource] : [])].slice(0, 10),
      value: Math.max(0, Number(lead.conversionValue) || 0),
      stage: crmStage,
      date: new Date(createdTimestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      probability:
        crmStage === 'won' ? 100 : crmStage === 'lost' ? 0 : crmStage === 'proposal' ? 75 : crmStage === 'contacted' ? 45 : 30,
      activities: [
        {
          id: `act_funnel_${lead.id}`,
          type: 'synced',
          summary: `Synced from funnel "${funnelName}" (${lead.stage})`,
          timestamp: createdTimestamp
        }
      ]
    };

    const existingIdx = deals.findIndex(
      (d) => d.id === dealId || (d.email && d.email.toLowerCase() === lead.email.toLowerCase())
    );
    let finalDeal: CrmDealRecord = dealRecord;
    if (existingIdx >= 0) {
      const prev = deals[existingIdx];
      finalDeal = {
        ...prev,
        ...dealRecord,
        id: prev.id,
        value: Math.max(Number(prev.value) || 0, dealRecord.value),
        tags: Array.from(new Set([...(prev.tags || []), ...(dealRecord.tags || [])])).slice(0, 10),
        activities: prev.activities && prev.activities.length > 0 ? prev.activities : dealRecord.activities
      };
      deals[existingIdx] = finalDeal;
    } else {
      deals.unshift(finalDeal);
    }
    localStorage.setItem('novacontent_crm_deals', JSON.stringify(deals));
    window.dispatchEvent(new CustomEvent('novacontent_deals_updated', { detail: deals }));

    if (auth.currentUser?.uid) {
      saveCrmDealToCloud(auth.currentUser.uid, finalDeal).catch(() => {});
    }
  } catch {}
}

export function syncAllFunnelLeadsToCrm(leads: FunnelLead[], funnelName: string): void {
  for (const lead of leads) {
    syncLeadToCrmBoard(lead, funnelName);
  }
}

export function syncAutomationsToWorkspace(automations: AutomationConfig[], funnelName: string): void {
  try {
    const mapped = automations.map((a) => ({
      id: a.id,
      name: `[Funnel: ${funnelName}] ${a.name}`,
      trigger: a.trigger,
      action: a.action,
      status: a.enabled ? 'active' : 'paused',
      executions: a.executionsCount || 0,
      lastRun: a.lastRunAt ? new Date(a.lastRunAt).toLocaleString() : 'Awaiting trigger'
    }));
    localStorage.setItem('novacontent_funnel_automations', JSON.stringify(mapped));
    window.dispatchEvent(new CustomEvent('novacontent_automations_updated', { detail: mapped }));
  } catch {}
}
