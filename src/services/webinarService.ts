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
  FollowUpGroupKey,
  PublicWebinar,
  WebinarAnalyticsEventType,
  WebinarAttendanceStatus,
  WebinarBundle,
  WebinarConversionEvent,
  WebinarEmailStep,
  WebinarRegistration
} from '../types/webinar';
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
  console.warn('Firestore Webinar Diagnostic:', JSON.stringify(errInfo));
  return errInfo;
}

const LOCAL_WEBINARS_KEY = 'novacontent_webinar_funnels_v1';

function stripUndefined<T extends Record<string, any>>(obj: T): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export function sanitizeWebinarUserId(raw: string): string {
  const cleaned = (raw || 'workspace_owner').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `owner_${Date.now().toString(36)}`;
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

export function saveLocalWebinarCache(bundle: WebinarBundle): void {
  try {
    const all = loadLocalWebinarCache();
    const next = [bundle, ...all.filter((b) => b.webinar.id !== bundle.webinar.id)];
    safeStorage.setItem(LOCAL_WEBINARS_KEY, JSON.stringify(next));
  } catch {}
}

export function loadLocalWebinarCache(): WebinarBundle[] {
  try {
    const raw = safeStorage.getItem(LOCAL_WEBINARS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

export function removeLocalWebinarCache(webinarId: string): void {
  try {
    const next = loadLocalWebinarCache().filter((b) => b.webinar.id !== webinarId);
    safeStorage.setItem(LOCAL_WEBINARS_KEY, JSON.stringify(next));
  } catch {}
}

export async function saveWebinarBundle(bundle: WebinarBundle): Promise<WebinarBundle> {
  const activeUid = auth.currentUser?.uid || sanitizeWebinarUserId(bundle.webinar.userId || 'workspace_owner');
  const nowIso = new Date().toISOString();
  const normalizedBundle: WebinarBundle = {
    ...bundle,
    webinar: {
      ...bundle.webinar,
      userId: activeUid,
      updatedAt: nowIso
    },
    presentation: {
      ...bundle.presentation,
      userId: activeUid,
      webinarId: bundle.webinar.id,
      updatedAt: nowIso
    }
  };

  saveLocalWebinarCache(normalizedBundle);
  syncWebinarAutomationsToWorkspace(normalizedBundle.webinar.automations, normalizedBundle.webinar.title);

  let serverBundle = normalizedBundle;
  try {
    const res = await fetch('/api/webinars/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bundle: normalizedBundle })
    });
    if (res.ok) {
      const json = await res.json();
      if (json?.bundle) serverBundle = json.bundle;
    }
  } catch (err) {
    console.warn('[WEBINAR SYNC] Backend sync notice:', err);
  }

  if (auth.currentUser && auth.currentUser.uid === activeUid) {
    const w = serverBundle.webinar;
    await upsertFirestoreDoc(
      'webinars',
      w.id,
      {
        id: w.id,
        userId: activeUid,
        templateId: (w.templateId || '').slice(0, 128),
        title: w.title.slice(0, 200),
        slug: w.slug.slice(0, 128),
        description: (w.description || '').slice(0, 1000),
        category: (w.category || '').slice(0, 120),
        targetAudience: (w.targetAudience || '').slice(0, 500),
        presenterName: (w.presenterName || '').slice(0, 160),
        status: w.status,
        format: w.format,
        scheduledAt: (w.scheduledAt || '').slice(0, 64),
        timezone: (w.timezone || 'UTC').slice(0, 64),
        durationMinutes: w.durationMinutes,
        businessName: (w.businessName || '').slice(0, 160),
        brandColors: w.brandColors,
        platformConfig: w.platformConfig,
        strategy: w.strategy,
        registrationPage: w.registrationPage,
        registrationForm: w.registrationForm,
        confirmationPage: w.confirmationPage,
        replayPage: w.replayPage,
        salesOffer: w.salesOffer,
        reminderEmails: w.reminderEmails,
        followUpGroups: w.followUpGroups,
        automations: w.automations,
        publishedAt: (w.publishedAt || '').slice(0, 64)
      },
      {
        templateId: (w.templateId || '').slice(0, 128),
        title: w.title.slice(0, 200),
        slug: w.slug.slice(0, 128),
        description: (w.description || '').slice(0, 1000),
        category: (w.category || '').slice(0, 120),
        targetAudience: (w.targetAudience || '').slice(0, 500),
        presenterName: (w.presenterName || '').slice(0, 160),
        status: w.status,
        format: w.format,
        scheduledAt: (w.scheduledAt || '').slice(0, 64),
        timezone: (w.timezone || 'UTC').slice(0, 64),
        durationMinutes: w.durationMinutes,
        businessName: (w.businessName || '').slice(0, 160),
        brandColors: w.brandColors,
        platformConfig: w.platformConfig,
        strategy: w.strategy,
        registrationPage: w.registrationPage,
        registrationForm: w.registrationForm,
        confirmationPage: w.confirmationPage,
        replayPage: w.replayPage,
        salesOffer: w.salesOffer,
        reminderEmails: w.reminderEmails,
        followUpGroups: w.followUpGroups,
        automations: w.automations,
        publishedAt: (w.publishedAt || '').slice(0, 64)
      }
    );

    const p = serverBundle.presentation;
    if (p && p.sections?.length) {
      await upsertFirestoreDoc(
        'webinar_presentations',
        p.id,
        {
          id: p.id,
          webinarId: w.id,
          userId: activeUid,
          title: (p.title || w.title).slice(0, 200),
          sections: p.sections.slice(0, 30)
        },
        {
          title: (p.title || w.title).slice(0, 200),
          sections: p.sections.slice(0, 30)
        }
      );
    }

    await upsertFirestoreDoc(
      'public_webinars',
      w.id,
      {
        id: w.id,
        webinarId: w.id,
        userId: activeUid,
        slug: w.slug.slice(0, 128),
        status: w.status,
        businessName: (w.businessName || '').slice(0, 160),
        title: w.title.slice(0, 200),
        description: (w.description || '').slice(0, 1000),
        category: (w.category || '').slice(0, 120),
        presenterName: (w.presenterName || '').slice(0, 160),
        format: w.format,
        scheduledAt: (w.scheduledAt || '').slice(0, 64),
        timezone: (w.timezone || 'UTC').slice(0, 64),
        durationMinutes: w.durationMinutes,
        brandColors: w.brandColors,
        registrationPage: w.registrationPage,
        registrationForm: w.registrationForm,
        confirmationPage: w.confirmationPage,
        replayPage: w.replayPage,
        salesOffer: w.salesOffer,
        platformPublic: {
          platform: w.platformConfig.platform,
          hasAccessUrl: Boolean(w.platformConfig.accessUrl?.trim()),
          joinInstructions: w.platformConfig.joinInstructions || ''
        },
        publishedAt: (w.publishedAt || '').slice(0, 64)
      },
      {
        slug: w.slug.slice(0, 128),
        status: w.status,
        businessName: (w.businessName || '').slice(0, 160),
        title: w.title.slice(0, 200),
        description: (w.description || '').slice(0, 1000),
        category: (w.category || '').slice(0, 120),
        presenterName: (w.presenterName || '').slice(0, 160),
        format: w.format,
        scheduledAt: (w.scheduledAt || '').slice(0, 64),
        timezone: (w.timezone || 'UTC').slice(0, 64),
        durationMinutes: w.durationMinutes,
        brandColors: w.brandColors,
        registrationPage: w.registrationPage,
        registrationForm: w.registrationForm,
        confirmationPage: w.confirmationPage,
        replayPage: w.replayPage,
        salesOffer: w.salesOffer,
        platformPublic: {
          platform: w.platformConfig.platform,
          hasAccessUrl: Boolean(w.platformConfig.accessUrl?.trim()),
          joinInstructions: w.platformConfig.joinInstructions || ''
        },
        publishedAt: (w.publishedAt || '').slice(0, 64)
      }
    );
  }

  saveLocalWebinarCache(serverBundle);
  return serverBundle;
}

export async function loadUserWebinars(userId: string): Promise<WebinarBundle[]> {
  const uid = auth.currentUser?.uid || sanitizeWebinarUserId(userId);
  const local = loadLocalWebinarCache().filter((b) => b.webinar.userId === uid);
  const byId = new Map<string, WebinarBundle>();
  for (const item of local) byId.set(item.webinar.id, item);

  try {
    const res = await fetch(`/api/webinars/user/${encodeURIComponent(uid)}`);
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json?.bundles)) {
        for (const b of json.bundles) {
          byId.set(b.webinar.id, b);
        }
      }
    }
  } catch (err) {
    console.warn('[WEBINAR LOAD] Server list fallback notice:', err);
  }

  if (auth.currentUser && auth.currentUser.uid === uid) {
    try {
      const snap = await getDocs(query(collection(db, 'webinars'), where('userId', '==', uid)));
      for (const docSnap of snap.docs) {
        const w = docSnap.data() as any;
        if (!byId.has(w.id)) {
          const [presSnap, regsSnap, convsSnap, evsSnap] = await Promise.all([
            getDoc(doc(db, 'webinar_presentations', `pres_${w.id}`)).catch(() => null),
            getDocs(query(collection(db, 'webinar_registrations'), where('webinarId', '==', w.id))).catch(() => null),
            getDocs(query(collection(db, 'webinar_conversions'), where('webinarId', '==', w.id))).catch(() => null),
            getDocs(query(collection(db, 'webinar_analytics'), where('webinarId', '==', w.id))).catch(() => null)
          ]);
          const presentation = presSnap && presSnap.exists()
            ? (presSnap.data() as any)
            : {
                id: `pres_${w.id}`,
                webinarId: w.id,
                userId: uid,
                title: `${w.title} — Presentation`,
                sections: [],
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
              };
          const registrations = regsSnap ? regsSnap.docs.map((d) => d.data() as WebinarRegistration) : [];
          const conversions = convsSnap ? convsSnap.docs.map((d) => d.data() as WebinarConversionEvent) : [];
          const analyticsEvents = evsSnap ? evsSnap.docs.map((d) => d.data() as any) : [];

          const hydrated: WebinarBundle = {
            webinar: w,
            presentation,
            registrations,
            conversions,
            analyticsEvents,
            analyticsSummary: {
              uniqueVisitors: analyticsEvents.filter((e) => e.eventType === 'registration_page_view').length,
              formStarts: analyticsEvents.filter((e) => e.eventType === 'form_start').length,
              totalRegistrations: registrations.length,
              confirmedRegistrations: registrations.filter((r) => !r.unsubscribed).length,
              verifiedAttendees: null,
              noShowCount: null,
              attendanceDataRecorded: false,
              attendanceRate: null,
              noShowRate: null,
              registrationConversionRate: null,
              salesConversionRate: null,
              averageWatchDurationMin: null,
              replayViews: analyticsEvents.filter((e) => e.eventType === 'replay_view').length,
              emailsSent: analyticsEvents.filter((e) => e.eventType === 'email_sent').length,
              ctaClicks: analyticsEvents.filter((e) => e.eventType === 'offer_cta_click').length,
              leadsGenerated: registrations.length,
              qualifiedLeads: registrations.filter((r) => r.leadStatus === 'qualified' || r.leadStatus === 'converted').length,
              confirmedSales: conversions.filter((c) => c.eventType === 'sale' && c.verifiedPurchase).length,
              revenueGenerated: conversions.filter((c) => c.eventType === 'sale' && c.verifiedPurchase).reduce((a, b) => a + (b.amount || 0), 0),
              sourceBreakdown: []
            }
          };
          const synced = await saveWebinarBundle(hydrated);
          byId.set(w.id, synced);
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'webinars');
    }
  }

  return Array.from(byId.values()).sort((a, b) =>
    (b.webinar.updatedAt || '').localeCompare(a.webinar.updatedAt || '')
  );
}

export async function refreshWebinarState(webinarId: string, dateFrom?: string, dateTo?: string): Promise<{
  bundle: WebinarBundle;
  dispatchLogs?: any[];
  providerStatus?: any;
} | null> {
  try {
    const qs = new URLSearchParams();
    if (dateFrom) qs.set('from', dateFrom);
    if (dateTo) qs.set('to', dateTo);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const res = await fetch(`/api/webinars/${encodeURIComponent(webinarId)}/state${suffix}`);
    if (!res.ok) return null;
    const json = await res.json();
    if (json?.bundle) {
      saveLocalWebinarCache(json.bundle);
      syncAllWebinarRegistrationsToCrm(json.bundle.registrations || [], json.bundle.webinar.title);
      return {
        bundle: json.bundle,
        dispatchLogs: json.dispatchLogs || [],
        providerStatus: json.providerStatus
      };
    }
  } catch (err) {
    console.warn('[WEBINAR STATE] Refresh warning:', err);
  }
  return null;
}

export async function duplicateWebinarApi(webinarId: string): Promise<WebinarBundle | null> {
  try {
    const res = await fetch(`/api/webinars/${encodeURIComponent(webinarId)}/duplicate`, {
      method: 'POST'
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (json?.bundle) {
      return await saveWebinarBundle(json.bundle);
    }
  } catch (err) {
    console.warn('[WEBINAR DUPLICATE] Warning:', err);
  }
  return null;
}

export async function deleteWebinarApi(webinarId: string): Promise<void> {
  removeLocalWebinarCache(webinarId);
  try {
    await fetch(`/api/webinars/${encodeURIComponent(webinarId)}`, { method: 'DELETE' });
  } catch {}
  if (auth.currentUser) {
    try {
      await deleteDoc(doc(db, 'webinars', webinarId));
      await deleteDoc(doc(db, 'public_webinars', webinarId));
      await deleteDoc(doc(db, 'webinar_presentations', `pres_${webinarId}`));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `webinars/${webinarId}`);
    }
  }
}

// ---------------- PUBLIC VISITOR OPERATIONS ----------------
export async function fetchPublicWebinarBySlug(slug: string, allowPreview = false): Promise<PublicWebinar | null> {
  try {
    const res = await fetch(`/api/webinars/public/${encodeURIComponent(slug)}${allowPreview ? '?preview=true' : ''}`);
    if (res.ok) {
      const json = await res.json();
      if (json?.publicWebinar) return json.publicWebinar;
    }
  } catch {}

  try {
    const snap = await getDocs(query(collection(db, 'public_webinars'), where('slug', '==', slug)));
    if (!snap.empty) {
      const pub = snap.docs[0].data() as PublicWebinar;
      if (allowPreview || ['published', 'scheduled', 'live', 'completed'].includes(pub.status)) {
        return pub;
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'public_webinars');
  }
  return null;
}

export async function fetchPublicConfirmationAccess(slug: string, regId?: string, allowPreview = false) {
  try {
    const qs = new URLSearchParams();
    if (regId) qs.set('regId', regId);
    if (allowPreview) qs.set('preview', 'true');
    const res = await fetch(
      `/api/webinars/public/${encodeURIComponent(slug)}/confirmation-access?${qs.toString()}`
    );
    if (res.ok) {
      const json = await res.json();
      return json?.access || null;
    }
  } catch {}
  return null;
}

export async function trackPublicWebinarEvent(
  slug: string,
  payload: {
    eventType: WebinarAnalyticsEventType;
    registrationId?: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
    preview?: boolean;
  },
  pubContext?: { webinarId: string; userId: string }
) {
  try {
    await fetch(`/api/webinars/public/${encodeURIComponent(slug)}/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
  } catch {}

  if (!payload.preview && pubContext?.webinarId && pubContext?.userId) {
    try {
      const evtId = `wevt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      await setDoc(doc(db, 'webinar_analytics', evtId), {
        id: evtId,
        webinarId: pubContext.webinarId,
        userId: pubContext.userId,
        registrationId: payload.registrationId || '',
        eventType: payload.eventType,
        pageSlug: slug,
        utmSource: payload.utmSource || 'direct',
        utmMedium: payload.utmMedium || '',
        utmCampaign: payload.utmCampaign || '',
        createdAt: serverTimestamp()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'webinar_analytics');
    }
  }
}

export async function submitPublicWebinarRegistration(params: {
  publicWebinar: PublicWebinar;
  firstName: string;
  lastName?: string;
  email: string;
  phone?: string;
  company?: string;
  timezone?: string;
  customAnswers?: Record<string, string>;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  preview?: boolean;
}) {
  const res = await fetch(`/api/webinars/public/${encodeURIComponent(params.publicWebinar.slug)}/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      firstName: params.firstName,
      lastName: params.lastName,
      email: params.email,
      phone: params.phone,
      company: params.company,
      timezone: params.timezone,
      customAnswers: params.customAnswers,
      utmSource: params.utmSource,
      utmMedium: params.utmMedium,
      utmCampaign: params.utmCampaign,
      preview: Boolean(params.preview)
    })
  });

  const json = await res.json();
  if (res.status === 409 && json?.duplicate) {
    return {
      success: false,
      duplicate: true,
      error: json.message || 'This email is already registered for this webinar.',
      confirmationUrl: json.confirmationUrl,
      registration: json.registration
    };
  }
  if (!res.ok || !json.success) {
    return {
      success: false,
      duplicate: false,
      error: json?.error || 'Unable to register right now.'
    };
  }

  const reg: WebinarRegistration = json.registration;

  if (!params.preview && reg) {
    try {
      await setDoc(doc(db, 'webinar_registrations', reg.id), {
        id: reg.id,
        webinarId: params.publicWebinar.webinarId,
        userId: params.publicWebinar.userId,
        firstName: reg.firstName,
        lastName: reg.lastName || '',
        email: reg.email,
        phone: reg.phone || '',
        company: reg.company || '',
        timezone: reg.timezone || 'UTC',
        customAnswers: reg.customAnswers || {},
        trafficSource: reg.trafficSource || 'direct',
        utmSource: reg.utmSource || 'direct',
        utmMedium: reg.utmMedium || '',
        utmCampaign: reg.utmCampaign || '',
        attendanceStatus: reg.attendanceStatus,
        engagementStatus: reg.engagementStatus,
        leadStatus: reg.leadStatus,
        leadTags: reg.leadTags,
        followUpStatus: reg.followUpStatus || '',
        conversionValue: 0,
        remindersSent: reg.remindersSent || [],
        unsubscribed: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      const evtId = `wevt_${Date.now().toString(36)}_reg`;
      await setDoc(doc(db, 'webinar_analytics', evtId), {
        id: evtId,
        webinarId: params.publicWebinar.webinarId,
        userId: params.publicWebinar.userId,
        registrationId: reg.id,
        eventType: 'registration_submit',
        pageSlug: params.publicWebinar.slug,
        utmSource: reg.utmSource || 'direct',
        utmMedium: params.utmMedium || '',
        utmCampaign: params.utmCampaign || '',
        createdAt: serverTimestamp()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'webinar_registrations');
    }
  }

  if (reg) {
    syncWebinarRegistrationToCrm(reg, params.publicWebinar.title);
  }

  return {
    success: true,
    duplicate: false,
    registration: reg,
    confirmationUrl: json.confirmationUrl,
    emailResult: json.emailResult
  };
}

// ---------------- ATTENDANCE, EMAILS, CONVERSIONS & AI API ----------------
export async function updateRegistrantAttendanceApi(params: {
  webinarId: string;
  webinarTitle: string;
  registrationId: string;
  attendanceStatus: WebinarAttendanceStatus;
  durationMin?: number;
  notes?: string;
}) {
  const res = await fetch(
    `/api/webinars/${encodeURIComponent(params.webinarId)}/registrations/${encodeURIComponent(params.registrationId)}/attendance`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        attendanceStatus: params.attendanceStatus,
        durationMin: params.durationMin,
        notes: params.notes
      })
    }
  );
  const json = await res.json();
  if (json?.registration && auth.currentUser) {
    const r: WebinarRegistration = json.registration;
    try {
      await updateDoc(doc(db, 'webinar_registrations', r.id), {
        attendanceStatus: r.attendanceStatus,
        attendanceDurationMin: r.attendanceDurationMin ?? 0,
        engagementStatus: r.engagementStatus,
        leadStatus: r.leadStatus,
        leadTags: r.leadTags,
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `webinar_registrations/${r.id}`);
    }
  }
  if (json?.registration) {
    syncWebinarRegistrationToCrm(json.registration, params.webinarTitle);
  }
  return json;
}

export async function importAttendanceCsvApi(params: {
  webinarId: string;
  webinarTitle: string;
  csvText: string;
  defaultDurationMin?: number;
}) {
  const res = await fetch(`/api/webinars/${encodeURIComponent(params.webinarId)}/attendance/import-csv`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      csvText: params.csvText,
      defaultDurationMin: params.defaultDurationMin
    })
  });
  const json = await res.json();
  if (Array.isArray(json?.updatedRegistrations)) {
    syncAllWebinarRegistrationsToCrm(json.updatedRegistrations, params.webinarTitle);
  }
  return json;
}

export async function dispatchWebinarRemindersApi(params: {
  webinarId: string;
  stepKey?: WebinarEmailStep['key'];
  onlyDue?: boolean;
}) {
  const res = await fetch(`/api/webinars/${encodeURIComponent(params.webinarId)}/emails/dispatch-reminders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ stepKey: params.stepKey, onlyDue: Boolean(params.onlyDue) })
  });
  return res.json();
}

export async function dispatchFollowUpGroupApi(params: {
  webinarId: string;
  groupKey: FollowUpGroupKey;
}) {
  const res = await fetch(`/api/webinars/${encodeURIComponent(params.webinarId)}/emails/dispatch-followup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ groupKey: params.groupKey })
  });
  return res.json();
}

export async function sendTestWebinarEmailApi(params: {
  webinarId: string;
  to: string;
  subject: string;
  body: string;
}) {
  const res = await fetch(`/api/webinars/${encodeURIComponent(params.webinarId)}/emails/send-test`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ to: params.to, subject: params.subject, body: params.body })
  });
  return res.json();
}

export async function recordWebinarConversionApi(params: {
  mode: 'visitor' | 'owner';
  slug?: string;
  webinarId: string;
  webinarTitle?: string;
  userId: string;
  registrationId?: string;
  registrantEmail?: string;
  offerName: string;
  eventType: 'sale' | 'booking' | 'enquiry' | 'cta_click';
  verifiedPurchase: boolean;
  amount: number;
  utmSource?: string;
  preview?: boolean;
}) {
  const endpoint =
    params.mode === 'visitor' && params.slug
      ? `/api/webinars/public/${encodeURIComponent(params.slug)}/conversion`
      : `/api/webinars/${encodeURIComponent(params.webinarId)}/conversions/record`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      registrationId: params.registrationId,
      registrantEmail: params.registrantEmail,
      offerName: params.offerName,
      eventType: params.eventType,
      verifiedPurchase: params.mode === 'owner' ? params.verifiedPurchase : false,
      amount: params.amount,
      currency: 'USD',
      utmSource: params.utmSource,
      recordedBy: params.mode,
      preview: Boolean(params.preview)
    })
  });

  const json = await res.json();
  if (!res.ok || !json.success) {
    return { success: false, error: json?.error || 'Failed recording conversion event.' };
  }

  const conv: WebinarConversionEvent = json.conversion;
  if (!params.preview && conv) {
    try {
      await setDoc(doc(db, 'webinar_conversions', conv.id), {
        id: conv.id,
        webinarId: conv.webinarId,
        userId: conv.userId,
        registrationId: conv.registrationId || '',
        registrantEmail: conv.registrantEmail || '',
        eventType: conv.eventType,
        verifiedPurchase: Boolean(conv.verifiedPurchase),
        offerName: conv.offerName,
        amount: conv.amount,
        currency: conv.currency,
        utmSource: conv.utmSource || 'direct',
        recordedBy: params.mode,
        createdAt: serverTimestamp()
      });

      if (auth.currentUser && json.updatedReg && conv.verifiedPurchase) {
        await updateDoc(doc(db, 'webinar_registrations', json.updatedReg.id), {
          attendanceStatus: 'converted',
          leadStatus: 'converted',
          engagementStatus: 'converted',
          conversionValue: json.updatedReg.conversionValue,
          leadTags: json.updatedReg.leadTags,
          updatedAt: serverTimestamp()
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'webinar_conversions');
    }
  }

  if (json.updatedReg) {
    syncWebinarRegistrationToCrm(json.updatedReg, params.webinarTitle || 'Webinar Funnel');
  }

  return { success: true, ...json };
}

export async function getWebinarPlatformsStatusApi() {
  const res = await fetch('/api/webinars/platforms/status');
  return res.json();
}

export async function generateWebinarAiApi(payload: {
  mode: 'strategy' | 'registration_page' | 'presentation' | 'presentation_section' | 'emails' | 'full_funnel';
  businessName: string;
  industry: string;
  targetAudience: string;
  coreOffer: string;
  painPoint: string;
  presenterName: string;
  pricePoint?: string;
  businessPrompt?: string;
  sectionLabel?: string;
  sectionType?: string;
}) {
  const res = await fetch('/api/webinars/ai/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return res.json();
}

// ---------------- EXISTING CRM & AUTOMATION INTEGRATION ----------------
function mapRegToCrmStage(reg: WebinarRegistration): CrmDealStage {
  if (reg.attendanceStatus === 'converted' || reg.leadStatus === 'converted') return 'won';
  if (reg.leadStatus === 'qualified' || reg.attendanceStatus === 'attended' || reg.attendanceStatus === 'watched_recording') {
    return 'meeting';
  }
  if (reg.remindersSent.length > 0 || reg.attendanceStatus === 'did_not_attend') return 'contacted';
  return 'lead';
}

export function syncWebinarRegistrationToCrm(reg: WebinarRegistration, webinarTitle: string): void {
  try {
    const raw = localStorage.getItem('novacontent_crm_deals');
    const deals: CrmDealRecord[] = raw ? JSON.parse(raw) : [];
    const dealId = `webinar_${reg.id}`;
    const crmStage = mapRegToCrmStage(reg);
    const createdTimestamp = reg.createdAt || new Date().toISOString();

    const dealRecord: CrmDealRecord = {
      id: dealId,
      name: `${reg.firstName}${reg.lastName ? ` ${reg.lastName}` : ''}`.trim() || reg.email,
      company: reg.company || webinarTitle,
      email: reg.email,
      ...(reg.phone ? { phone: reg.phone } : {}),
      source: `Webinar: ${webinarTitle}`,
      webinarId: reg.webinarId,
      ...(reg.utmSource ? { utmSource: reg.utmSource } : {}),
      ...(reg.utmCampaign ? { utmCampaign: reg.utmCampaign } : {}),
      tags: (reg.leadTags && reg.leadTags.length > 0 ? reg.leadTags : ['Webinar Registrant']).slice(0, 10),
      value: Math.max(0, Number(reg.conversionValue) || 0),
      stage: crmStage,
      date: new Date(createdTimestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      probability: crmStage === 'won' ? 100 : crmStage === 'meeting' ? 65 : crmStage === 'contacted' ? 40 : 25,
      activities: [
        {
          id: `act_web_${reg.id}`,
          type: 'synced',
          summary: `Synced from webinar "${webinarTitle}" (${reg.attendanceStatus})`,
          timestamp: createdTimestamp
        }
      ]
    };

    const existingIdx = deals.findIndex(
      (d) => d.id === dealId || (d.email && d.email.toLowerCase() === reg.email.toLowerCase())
    );
    let finalDeal: CrmDealRecord = dealRecord;
    if (existingIdx >= 0) {
      const prev = deals[existingIdx];
      const mergedTags = Array.from(new Set([...(prev.tags || []), ...(dealRecord.tags || [])])).slice(0, 10);
      finalDeal = {
        ...prev,
        ...dealRecord,
        id: prev.id,
        tags: mergedTags,
        value: Math.max(Number(prev.value) || 0, dealRecord.value),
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

export function syncAllWebinarRegistrationsToCrm(registrations: WebinarRegistration[], webinarTitle: string): void {
  for (const reg of registrations) {
    syncWebinarRegistrationToCrm(reg, webinarTitle);
  }
}

export function syncWebinarAutomationsToWorkspace(
  automations: WebinarBundle['webinar']['automations'],
  webinarTitle: string
): void {
  try {
    const mapped = (automations || []).map((a) => ({
      id: a.id,
      name: `[Webinar: ${webinarTitle}] ${a.name}`,
      trigger: a.trigger,
      action: `${a.action} — ${a.actionDetail}`,
      status: a.enabled ? 'active' : 'paused',
      executions: a.executionsCount || 0,
      lastRun: a.lastRunAt ? new Date(a.lastRunAt).toLocaleString() : 'Awaiting trigger'
    }));
    localStorage.setItem('novacontent_webinar_automations', JSON.stringify(mapped));
    window.dispatchEvent(new CustomEvent('novacontent_webinar_automations_updated', { detail: mapped }));
  } catch {}
}
