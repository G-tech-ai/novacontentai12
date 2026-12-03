import fs from "fs";
import path from "path";
import { generateOpenAIJson, hasOpenAIApiKey } from "./services/openaiClient";
import {
  FollowUpGroupKey,
  PublicWebinar,
  WebinarAnalyticsEvent,
  WebinarAnalyticsEventType,
  WebinarAnalyticsSummary,
  WebinarAttendanceStatus,
  WebinarBundle,
  WebinarConversionEvent,
  WebinarEmailStep,
  WebinarFunnel,
  WebinarPresentation,
  WebinarPresentationSection,
  WebinarRegistration,
  WebinarTag
} from "../src/types/webinar";
import { buildWebinarBundleFromTemplate, WEBINAR_TEMPLATES } from "../src/data/webinarTemplates";
import { getEmailProviderStatus, sendFunnelEmail } from "./emailService";

const DATA_DIR = path.join(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "webinars_store.json");

interface WebinarsStore {
  bundles: Record<string, WebinarBundle>;
  slugToWebinarId: Record<string, string>;
}

let storeCache: WebinarsStore | null = null;

function ensureStore(): WebinarsStore {
  if (storeCache) return storeCache;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, "utf-8");
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.bundles === "object") {
        storeCache = {
          bundles: parsed.bundles || {},
          slugToWebinarId: parsed.slugToWebinarId || {}
        };
        return storeCache;
      }
    }
  } catch (err) {
    console.warn("[WEBINAR STORE] Failed loading persisted store, initializing fresh store:", err);
  }
  storeCache = { bundles: {}, slugToWebinarId: {} };
  return storeCache;
}

function persistStore() {
  const store = ensureStore();
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), "utf-8");
  } catch (err) {
    console.warn("[WEBINAR STORE] Failed persisting webinar store:", err);
  }
}

function mergeById<T extends { id: string }>(existingList: T[], incomingList: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of incomingList) map.set(item.id, item);
  for (const item of existingList) {
    if (!map.has(item.id)) map.set(item.id, item);
  }
  return Array.from(map.values());
}

export function computeWebinarAnalytics(
  bundle: WebinarBundle,
  dateFrom?: string,
  dateTo?: string
): WebinarAnalyticsSummary {
  const fromMs = dateFrom ? new Date(dateFrom).getTime() : null;
  const toMs = dateTo ? new Date(dateTo).getTime() : null;

  const inRange = (iso?: string) => {
    if (!fromMs && !toMs) return true;
    const ms = iso ? new Date(iso).getTime() : NaN;
    if (Number.isNaN(ms)) return true;
    if (fromMs && ms < fromMs) return false;
    if (toMs && ms > toMs) return false;
    return true;
  };

  const events = (bundle.analyticsEvents || []).filter((e) => inRange(e.createdAt));
  const registrations = (bundle.registrations || []).filter((r) => inRange(r.createdAt));
  const conversions = (bundle.conversions || []).filter((c) => inRange(c.createdAt));

  const countType = (t: WebinarAnalyticsEventType) => events.filter((e) => e.eventType === t).length;

  const uniqueVisitors = countType("registration_page_view");
  const formStarts = countType("form_start");
  const totalRegistrations = registrations.length;
  const confirmedRegistrations = registrations.filter((r) => !r.unsubscribed).length;

  const attendanceRecordedList = registrations.filter(
    (r) =>
      r.attendanceStatus === "attended" ||
      r.attendanceStatus === "did_not_attend" ||
      r.attendanceStatus === "watched_recording" ||
      typeof r.attendanceDurationMin === "number" ||
      Boolean(r.joinedAt)
  );
  const attendanceDataRecorded = attendanceRecordedList.length > 0;

  const attendedRegistrations = registrations.filter(
    (r) => r.attendanceStatus === "attended" || r.attendanceStatus === "watched_recording"
  );
  const noShowRegistrations = registrations.filter((r) => r.attendanceStatus === "did_not_attend");

  const verifiedAttendees = attendanceDataRecorded ? attendedRegistrations.length : null;
  const noShowCount = attendanceDataRecorded ? noShowRegistrations.length : null;

  const attendanceRate =
    attendanceDataRecorded && confirmedRegistrations > 0
      ? Number(((attendedRegistrations.length / confirmedRegistrations) * 100).toFixed(1))
      : null;

  const noShowRate =
    attendanceDataRecorded && confirmedRegistrations > 0
      ? Number(((noShowRegistrations.length / confirmedRegistrations) * 100).toFixed(1))
      : null;

  const durations = attendedRegistrations
    .map((r) => r.attendanceDurationMin)
    .filter((d): d is number => typeof d === "number" && d >= 0);

  const averageWatchDurationMin =
    durations.length > 0
      ? Number((durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(1))
      : null;

  const verifiedSalesList = conversions.filter((c) => c.eventType === "sale" && c.verifiedPurchase === true);
  const confirmedSales = verifiedSalesList.length;
  const revenueGenerated = verifiedSalesList.reduce((acc, c) => acc + (Number(c.amount) || 0), 0);

  const registrationConversionRate =
    uniqueVisitors > 0 ? Number(((totalRegistrations / uniqueVisitors) * 100).toFixed(1)) : null;

  const salesConversionRate =
    totalRegistrations > 0 ? Number(((confirmedSales / totalRegistrations) * 100).toFixed(1)) : null;

  const replayViews = countType("replay_view");
  const emailsSent = countType("email_sent");
  const ctaClicks = countType("offer_cta_click") + conversions.filter((c) => c.eventType === "cta_click").length;
  const leadsGenerated = totalRegistrations;
  const qualifiedLeads = registrations.filter(
    (r) =>
      r.leadStatus === "qualified" ||
      r.leadStatus === "converted" ||
      r.attendanceStatus === "attended" ||
      r.attendanceStatus === "watched_recording"
  ).length;

  const sourceMap = new Map<
    string,
    { visitors: number; registrations: number; attended: number; conversions: number; revenue: number }
  >();
  const ensureSource = (raw?: string) => {
    const key = (raw || "direct").trim().toLowerCase() || "direct";
    if (!sourceMap.has(key)) {
      sourceMap.set(key, { visitors: 0, registrations: 0, attended: 0, conversions: 0, revenue: 0 });
    }
    return sourceMap.get(key)!;
  };

  for (const ev of events) {
    if (ev.eventType === "registration_page_view") {
      ensureSource(ev.utmSource).visitors += 1;
    }
  }
  for (const reg of registrations) {
    const b = ensureSource(reg.utmSource || reg.trafficSource);
    b.registrations += 1;
    if (reg.attendanceStatus === "attended" || reg.attendanceStatus === "watched_recording") {
      b.attended += 1;
    }
  }
  for (const conv of verifiedSalesList) {
    const b = ensureSource(conv.utmSource);
    b.conversions += 1;
    b.revenue += Number(conv.amount) || 0;
  }

  return {
    uniqueVisitors,
    formStarts,
    totalRegistrations,
    confirmedRegistrations,
    verifiedAttendees,
    noShowCount,
    attendanceDataRecorded,
    attendanceRate,
    noShowRate,
    registrationConversionRate,
    salesConversionRate,
    averageWatchDurationMin,
    replayViews,
    emailsSent,
    ctaClicks,
    leadsGenerated,
    qualifiedLeads,
    confirmedSales,
    revenueGenerated,
    sourceBreakdown: Array.from(sourceMap.entries()).map(([source, m]) => ({ source, ...m }))
  };
}

export function syncWebinarBundle(incomingBundle: WebinarBundle): WebinarBundle {
  const store = ensureStore();
  const webinarId = incomingBundle.webinar.id;
  const existing = store.bundles[webinarId];

  if (existing && existing.webinar.slug !== incomingBundle.webinar.slug) {
    delete store.slugToWebinarId[existing.webinar.slug];
  }

  const merged: WebinarBundle = {
    ...incomingBundle,
    presentation: incomingBundle.presentation || existing?.presentation,
    registrations: existing?.registrations?.length
      ? mergeById(existing.registrations, incomingBundle.registrations || [])
      : incomingBundle.registrations || [],
    conversions: existing?.conversions?.length
      ? mergeById(existing.conversions, incomingBundle.conversions || [])
      : incomingBundle.conversions || [],
    analyticsEvents: existing?.analyticsEvents?.length
      ? mergeById(existing.analyticsEvents, incomingBundle.analyticsEvents || [])
      : incomingBundle.analyticsEvents || []
  };

  merged.analyticsSummary = computeWebinarAnalytics(merged);
  store.bundles[webinarId] = merged;
  store.slugToWebinarId[merged.webinar.slug] = webinarId;
  persistStore();
  return merged;
}

export function listWebinarsForUser(userId: string): WebinarBundle[] {
  const store = ensureStore();
  return Object.values(store.bundles)
    .filter((b) => b.webinar.userId === userId)
    .map((b) => ({
      ...b,
      analyticsSummary: computeWebinarAnalytics(b)
    }))
    .sort((a, b) => (b.webinar.updatedAt || "").localeCompare(a.webinar.updatedAt || ""));
}

export function getWebinarBundleById(webinarId: string, dateFrom?: string, dateTo?: string): WebinarBundle | null {
  const store = ensureStore();
  const b = store.bundles[webinarId];
  if (!b) return null;
  return {
    ...b,
    analyticsSummary: computeWebinarAnalytics(b, dateFrom, dateTo)
  };
}

export function duplicateWebinarById(webinarId: string): WebinarBundle | null {
  const store = ensureStore();
  const orig = store.bundles[webinarId];
  if (!orig) return null;
  const nowIso = new Date().toISOString();
  const newId = `web_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const newSlug = `${orig.webinar.slug}-copy-${Math.random().toString(36).slice(2, 5)}`;

  const cloned: WebinarBundle = {
    webinar: {
      ...JSON.parse(JSON.stringify(orig.webinar)),
      id: newId,
      title: `${orig.webinar.title} (Copy)`,
      slug: newSlug,
      status: "draft",
      publishedAt: undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
      automations: (orig.webinar.automations || []).map((a) => ({
        ...a,
        executionsCount: 0,
        lastRunAt: undefined
      }))
    },
    presentation: {
      ...JSON.parse(JSON.stringify(orig.presentation)),
      id: `pres_${newId}`,
      webinarId: newId,
      title: `${orig.webinar.title} (Copy) — Presentation Deck`,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    registrations: [],
    conversions: [],
    analyticsEvents: [],
    analyticsSummary: computeWebinarAnalytics({
      ...orig,
      registrations: [],
      conversions: [],
      analyticsEvents: []
    })
  };

  return syncWebinarBundle(cloned);
}

export function deleteWebinarById(webinarId: string): boolean {
  const store = ensureStore();
  const existing = store.bundles[webinarId];
  if (!existing) return false;
  delete store.slugToWebinarId[existing.webinar.slug];
  delete store.bundles[webinarId];
  persistStore();
  return true;
}

const PUBLIC_ACTIVE_STATUSES = new Set(["published", "scheduled", "live", "completed"]);

export function getPublicWebinarBySlug(slug: string, allowDraftPreview = false): PublicWebinar | null {
  const store = ensureStore();
  const webinarId =
    store.slugToWebinarId[slug] ||
    Object.keys(store.bundles).find((id) => store.bundles[id].webinar.slug === slug);
  if (!webinarId) return null;
  const bundle = store.bundles[webinarId];
  if (!bundle) return null;

  const isPublicStatus = PUBLIC_ACTIVE_STATUSES.has(bundle.webinar.status);
  if (!allowDraftPreview && !isPublicStatus) {
    return null;
  }

  return {
    id: bundle.webinar.id,
    webinarId: bundle.webinar.id,
    userId: bundle.webinar.userId,
    slug: bundle.webinar.slug,
    status: bundle.webinar.status,
    businessName: bundle.webinar.businessName,
    title: bundle.webinar.title,
    description: bundle.webinar.description,
    category: bundle.webinar.category,
    presenterName: bundle.webinar.presenterName,
    format: bundle.webinar.format,
    scheduledAt: bundle.webinar.scheduledAt,
    timezone: bundle.webinar.timezone,
    durationMinutes: bundle.webinar.durationMinutes,
    brandColors: bundle.webinar.brandColors,
    registrationPage: bundle.webinar.registrationPage,
    registrationForm: bundle.webinar.registrationForm,
    confirmationPage: bundle.webinar.confirmationPage,
    replayPage: bundle.webinar.replayPage,
    salesOffer: bundle.webinar.salesOffer,
    platformPublic: {
      platform: bundle.webinar.platformConfig.platform,
      hasAccessUrl: Boolean(bundle.webinar.platformConfig.accessUrl?.trim()),
      joinInstructions: bundle.webinar.platformConfig.joinInstructions
    },
    publishedAt: bundle.webinar.publishedAt,
    createdAt: bundle.webinar.createdAt,
    updatedAt: bundle.webinar.updatedAt
  };
}

export function recordPublicWebinarEvent(
  slug: string,
  payload: {
    eventType: WebinarAnalyticsEventType;
    registrationId?: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
  },
  allowPreview = false
): WebinarAnalyticsEvent | null {
  const store = ensureStore();
  const webinarId =
    store.slugToWebinarId[slug] ||
    Object.keys(store.bundles).find((id) => store.bundles[id].webinar.slug === slug);
  if (!webinarId) return null;
  const bundle = store.bundles[webinarId];
  if (!bundle) return null;
  if (!allowPreview && !PUBLIC_ACTIVE_STATUSES.has(bundle.webinar.status)) {
    return null;
  }

  const event: WebinarAnalyticsEvent = {
    id: `wevt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    webinarId: bundle.webinar.id,
    userId: bundle.webinar.userId,
    registrationId: payload.registrationId,
    eventType: payload.eventType,
    pageSlug: slug,
    utmSource: payload.utmSource || "direct",
    utmMedium: payload.utmMedium || "",
    utmCampaign: payload.utmCampaign || "",
    createdAt: new Date().toISOString()
  };

  bundle.analyticsEvents = [event, ...(bundle.analyticsEvents || [])];

  if (payload.registrationId) {
    const reg = (bundle.registrations || []).find((r) => r.id === payload.registrationId);
    if (reg) {
      if (payload.eventType === "join_click" && reg.engagementStatus === "registered") {
        reg.engagementStatus = "joined";
      } else if (payload.eventType === "replay_view") {
        reg.engagementStatus = "replayed";
        if (reg.attendanceStatus === "registered" || reg.attendanceStatus === "did_not_attend") {
          reg.attendanceStatus = "watched_recording";
          reg.leadTags = mergeTags(reg.leadTags, ["Webinar Attendee", "Webinar Engaged"], ["Webinar No-show"]);
        }
      } else if (payload.eventType === "offer_cta_click") {
        reg.engagementStatus = "engaged";
        reg.leadTags = mergeTags(reg.leadTags, ["Webinar Engaged"]);
      }
      reg.updatedAt = new Date().toISOString();
    }
  }

  bundle.analyticsSummary = computeWebinarAnalytics(bundle);
  persistStore();
  return event;
}

function mergeTags(existing: WebinarTag[], add: WebinarTag[], remove: WebinarTag[] = []): WebinarTag[] {
  const set = new Set<WebinarTag>(existing || []);
  for (const r of remove) set.delete(r);
  for (const a of add) set.add(a);
  return Array.from(set);
}

function interpolateEmailVariables(
  templateText: string,
  params: {
    firstName: string;
    businessName: string;
    webinarTitle: string;
    webinarDatetime: string;
    timezone: string;
    confirmationUrl: string;
    joinUrl: string;
    replayUrl: string;
    offerUrl: string;
    unsubscribeUrl: string;
  }
): string {
  return (templateText || "")
    .replace(/\{\{first_name\}\}/gi, params.firstName || "Friend")
    .replace(/\{\{business_name\}\}/gi, params.businessName)
    .replace(/\{\{webinar_title\}\}/gi, params.webinarTitle)
    .replace(/\{\{webinar_datetime\}\}/gi, params.webinarDatetime)
    .replace(/\{\{timezone\}\}/gi, params.timezone)
    .replace(/\{\{confirmation_url\}\}/gi, params.confirmationUrl)
    .replace(/\{\{join_url\}\}/gi, params.joinUrl)
    .replace(/\{\{replay_url\}\}/gi, params.replayUrl)
    .replace(/\{\{offer_url\}\}/gi, params.offerUrl)
    .replace(/\{\{unsubscribe_url\}\}/gi, params.unsubscribeUrl);
}

function bumpAutomation(bundle: WebinarBundle, triggerName: string) {
  const nowIso = new Date().toISOString();
  bundle.webinar.automations = (bundle.webinar.automations || []).map((rule) =>
    rule.trigger === triggerName && rule.enabled
      ? { ...rule, executionsCount: (rule.executionsCount || 0) + 1, lastRunAt: nowIso }
      : rule
  );
}

export async function processPublicWebinarRegistration(params: {
  slug: string;
  baseUrl: string;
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
  allowDraftPreview?: boolean;
}) {
  const store = ensureStore();
  const webinarId =
    store.slugToWebinarId[params.slug] ||
    Object.keys(store.bundles).find((id) => store.bundles[id].webinar.slug === params.slug);
  if (!webinarId) {
    throw new Error("Webinar registration page not found.");
  }
  const bundle = store.bundles[webinarId];
  if (!bundle) {
    throw new Error("Webinar not found.");
  }
  if (!params.allowDraftPreview && !PUBLIC_ACTIVE_STATUSES.has(bundle.webinar.status)) {
    throw new Error("This webinar is not currently accepting public registrations.");
  }

  const normalizedEmail = params.email.trim().toLowerCase();
  const duplicateReg = (bundle.registrations || []).find(
    (r) => r.email.trim().toLowerCase() === normalizedEmail
  );

  const previewSuffix = params.allowDraftPreview ? "&preview=true" : "";
  if (duplicateReg) {
    return {
      duplicate: true,
      registration: duplicateReg,
      confirmationUrl: `/w/${bundle.webinar.slug}/confirmation?regId=${encodeURIComponent(duplicateReg.id)}&email=${encodeURIComponent(duplicateReg.email)}&name=${encodeURIComponent(duplicateReg.firstName)}${previewSuffix}`,
      message: "This email address is already registered for this webinar. Opening your existing confirmation pass."
    };
  }

  const nowIso = new Date().toISOString();
  const regId = `wreg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const utmSource = params.utmSource || "direct";

  const registration: WebinarRegistration = {
    id: regId,
    webinarId: bundle.webinar.id,
    userId: bundle.webinar.userId,
    firstName: params.firstName.trim(),
    lastName: params.lastName?.trim() || "",
    email: normalizedEmail,
    phone: params.phone?.trim() || "",
    company: params.company?.trim() || "",
    timezone: params.timezone?.trim() || bundle.webinar.timezone || "America/New_York",
    customAnswers: params.customAnswers || {},
    trafficSource: utmSource,
    utmSource,
    utmMedium: params.utmMedium || "",
    utmCampaign: params.utmCampaign || bundle.webinar.slug,
    attendanceStatus: "registered",
    engagementStatus: "registered",
    leadStatus: "new",
    leadTags: ["Webinar Registrant", "Webinar Lead"],
    followUpStatus: "Email 1 pending",
    conversionValue: 0,
    remindersSent: [],
    unsubscribed: false,
    createdAt: nowIso,
    updatedAt: nowIso
  };

  bundle.registrations = [registration, ...(bundle.registrations || [])];

  bundle.analyticsEvents = [
    {
      id: `wevt_${Date.now().toString(36)}_reg`,
      webinarId: bundle.webinar.id,
      userId: bundle.webinar.userId,
      registrationId: regId,
      eventType: "registration_submit",
      pageSlug: bundle.webinar.slug,
      utmSource,
      utmMedium: params.utmMedium || "",
      utmCampaign: params.utmCampaign || "",
      createdAt: nowIso
    },
    ...(bundle.analyticsEvents || [])
  ];

  bumpAutomation(bundle, "new_registration");

  const confirmationUrlAbs = `${params.baseUrl}/w/${bundle.webinar.slug}/confirmation?regId=${encodeURIComponent(regId)}&email=${encodeURIComponent(normalizedEmail)}`;
  const replayUrlAbs = `${params.baseUrl}/w/${bundle.webinar.slug}/replay?regId=${encodeURIComponent(regId)}`;
  const joinUrlAbs = bundle.webinar.platformConfig.accessUrl?.trim() || confirmationUrlAbs;
  const offerUrlAbs = bundle.webinar.salesOffer.offerUrl?.trim() || confirmationUrlAbs;
  const unsubscribeUrlAbs = `${params.baseUrl}/api/webinars/unsubscribe?webinarId=${encodeURIComponent(bundle.webinar.id)}&regId=${encodeURIComponent(regId)}`;

  const immediateStep = (bundle.webinar.reminderEmails || []).find((e) => e.key === "immediate" && e.enabled);
  let emailResult: any = {
    attempted: false,
    status: "unconfigured",
    provider: "unconfigured",
    error: "Immediate confirmation email step is disabled or email provider not connected."
  };

  if (immediateStep) {
    const formattedDate = new Date(bundle.webinar.scheduledAt).toLocaleString("en-US", {
      timeZone: registration.timezone || "UTC",
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
    const renderedBody = interpolateEmailVariables(immediateStep.body, {
      firstName: registration.firstName,
      businessName: bundle.webinar.businessName,
      webinarTitle: bundle.webinar.title,
      webinarDatetime: formattedDate,
      timezone: registration.timezone,
      confirmationUrl: confirmationUrlAbs,
      joinUrl: joinUrlAbs,
      replayUrl: replayUrlAbs,
      offerUrl: offerUrlAbs,
      unsubscribeUrl: unsubscribeUrlAbs
    });
    const renderedSubject = interpolateEmailVariables(immediateStep.subject, {
      firstName: registration.firstName,
      businessName: bundle.webinar.businessName,
      webinarTitle: bundle.webinar.title,
      webinarDatetime: formattedDate,
      timezone: registration.timezone,
      confirmationUrl: confirmationUrlAbs,
      joinUrl: joinUrlAbs,
      replayUrl: replayUrlAbs,
      offerUrl: offerUrlAbs,
      unsubscribeUrl: unsubscribeUrlAbs
    });

    const htmlContent = `<div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#111827;line-height:1.6;">
      <p style="white-space:pre-line;">${renderedBody}</p>
      <div style="margin:24px 0;">
        <a href="${confirmationUrlAbs}" style="display:inline-block;background:${bundle.webinar.brandColors?.primary || "#5555E8"};color:#ffffff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:700;">
          ${immediateStep.ctaText || "View Confirmation & Calendar"}
        </a>
      </div>
      <p style="font-size:12px;color:#6b7280;border-top:1px solid #e5e7eb;padding-top:12px;">
        <a href="${unsubscribeUrlAbs}" style="color:#6b7280;">Unsubscribe from webinar emails</a>
      </p>
    </div>`;

    const dispatch = await sendFunnelEmail({
      userId: bundle.webinar.userId,
      funnelId: bundle.webinar.id,
      leadId: regId,
      to: normalizedEmail,
      subject: renderedSubject,
      htmlContent,
      textContent: renderedBody,
      fromName: immediateStep.senderName || bundle.webinar.businessName
    });

    emailResult = {
      attempted: true,
      ...dispatch
    };

    if (dispatch.status === "sent") {
      registration.remindersSent = ["immediate"];
      registration.engagementStatus = "reminder_sent";
      registration.followUpStatus = "Email 1 confirmation sent";
      bumpAutomation(bundle, "registration_confirmed");
      bundle.analyticsEvents.unshift({
        id: `wevt_${Date.now().toString(36)}_em`,
        webinarId: bundle.webinar.id,
        userId: bundle.webinar.userId,
        registrationId: regId,
        eventType: "email_sent",
        pageSlug: bundle.webinar.slug,
        utmSource,
        createdAt: new Date().toISOString()
      });
    } else if (dispatch.status === "unconfigured") {
      registration.followUpStatus = "Email skipped (provider not configured)";
    } else {
      registration.followUpStatus = `Email failed: ${dispatch.error || "provider error"}`;
    }
  }

  bundle.analyticsSummary = computeWebinarAnalytics(bundle);
  persistStore();

  return {
    duplicate: false,
    registration,
    confirmationUrl: `/w/${bundle.webinar.slug}/confirmation?regId=${encodeURIComponent(regId)}&email=${encodeURIComponent(normalizedEmail)}&name=${encodeURIComponent(registration.firstName)}${previewSuffix}`,
    emailResult
  };
}

export function getConfirmationAccessPayload(slug: string, regId?: string, allowDraftPreview = false) {
  const store = ensureStore();
  const webinarId =
    store.slugToWebinarId[slug] ||
    Object.keys(store.bundles).find((id) => store.bundles[id].webinar.slug === slug);
  if (!webinarId) return null;
  const bundle = store.bundles[webinarId];
  if (!bundle) return null;
  if (!allowDraftPreview && !PUBLIC_ACTIVE_STATUSES.has(bundle.webinar.status)) return null;

  const reg = regId ? (bundle.registrations || []).find((r) => r.id === regId) : null;
  return {
    accessUrl: bundle.webinar.platformConfig.accessUrl || "",
    passcode: bundle.webinar.platformConfig.passcode || "",
    meetingId: bundle.webinar.platformConfig.meetingId || "",
    joinInstructions: bundle.webinar.platformConfig.joinInstructions || "",
    platform: bundle.webinar.platformConfig.platform,
    hostName: bundle.webinar.platformConfig.hostName,
    registrantTimezone: reg?.timezone || bundle.webinar.timezone,
    registrantName: reg?.firstName || ""
  };
}

export function generateWebinarIcsFile(bundle: WebinarBundle): string {
  const w = bundle.webinar;
  const start = new Date(w.scheduledAt);
  const safeStart = Number.isNaN(start.getTime()) ? new Date() : start;
  const safeEnd = new Date(safeStart.getTime() + (Number(w.durationMinutes) || 60) * 60000);

  const fmt = (d: Date) =>
    d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const esc = (s: string) =>
    (s || "").replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");

  const joinLine = w.platformConfig.accessUrl
    ? `Join Link: ${w.platformConfig.accessUrl}`
    : `Platform: ${w.platformConfig.platform}`;

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//NovaContentAI//WebinarFunnel//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${w.id}@novacontentai`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(safeStart)}`,
    `DTEND:${fmt(safeEnd)}`,
    `SUMMARY:${esc(w.title)}`,
    `DESCRIPTION:${esc(`${w.description}\n\nHost: ${w.presenterName}\n${joinLine}\n${w.platformConfig.joinInstructions}`)}`,
    `LOCATION:${esc(w.platformConfig.accessUrl || w.platformConfig.platform.toUpperCase())}`,
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");
}

export function updateRegistrantAttendance(params: {
  webinarId: string;
  registrationId: string;
  attendanceStatus: WebinarAttendanceStatus;
  durationMin?: number;
  joinedAt?: string;
  leftAt?: string;
  notes?: string;
}): WebinarRegistration | null {
  const store = ensureStore();
  const bundle = store.bundles[params.webinarId];
  if (!bundle) return null;
  const reg = (bundle.registrations || []).find((r) => r.id === params.registrationId);
  if (!reg) return null;

  reg.attendanceStatus = params.attendanceStatus;
  if (typeof params.durationMin === "number") {
    reg.attendanceDurationMin = Math.max(0, Math.round(params.durationMin));
  }
  if (params.joinedAt) reg.joinedAt = params.joinedAt;
  if (params.leftAt) reg.leftAt = params.leftAt;
  if (params.notes !== undefined) reg.notes = params.notes;

  if (params.attendanceStatus === "attended" || params.attendanceStatus === "watched_recording") {
    const adds: WebinarTag[] = ["Webinar Attendee"];
    if ((reg.attendanceDurationMin || 0) >= 15 || params.attendanceStatus === "watched_recording") {
      adds.push("Webinar Engaged");
    }
    reg.leadTags = mergeTags(reg.leadTags, adds, ["Webinar No-show"]);
    reg.engagementStatus = params.attendanceStatus === "watched_recording" ? "replayed" : "joined";
    if (reg.leadStatus !== "converted") reg.leadStatus = "qualified";
  } else if (params.attendanceStatus === "did_not_attend") {
    reg.leadTags = mergeTags(reg.leadTags, ["Webinar No-show"], ["Webinar Attendee"]);
  } else if (params.attendanceStatus === "converted") {
    reg.leadTags = mergeTags(reg.leadTags, ["Webinar Customer", "Webinar Engaged"], ["Webinar No-show"]);
    reg.leadStatus = "converted";
    reg.engagementStatus = "converted";
  }

  reg.updatedAt = new Date().toISOString();
  bumpAutomation(bundle, "attendance_recorded");
  bundle.analyticsSummary = computeWebinarAnalytics(bundle);
  persistStore();
  return reg;
}

export function importAttendanceCsv(params: {
  webinarId: string;
  csvText: string;
  defaultDurationMin?: number;
}): {
  matchedCount: number;
  unmatchedEmails: string[];
  updatedRegistrations: WebinarRegistration[];
  noShowMarkedCount: number;
} {
  const store = ensureStore();
  const bundle = store.bundles[params.webinarId];
  if (!bundle) {
    throw new Error("Webinar not found.");
  }

  const lines = (params.csvText || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) {
    throw new Error("CSV input is empty.");
  }

  const headerLower = lines[0].toLowerCase();
  const hasHeader = headerLower.includes("email") || headerLower.includes("attendee") || headerLower.includes("duration");
  const dataLines = hasHeader ? lines.slice(1) : lines;

  let emailCol = 0;
  let joinCol = 1;
  let leaveCol = 2;
  let durCol = 3;

  if (hasHeader) {
    const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
    const idxEmail = headers.findIndex((h) => h.includes("email"));
    const idxJoin = headers.findIndex((h) => h.includes("join"));
    const idxLeave = headers.findIndex((h) => h.includes("leave"));
    const idxDur = headers.findIndex((h) => h.includes("duration") || h.includes("min"));
    if (idxEmail >= 0) emailCol = idxEmail;
    if (idxJoin >= 0) joinCol = idxJoin;
    if (idxLeave >= 0) leaveCol = idxLeave;
    if (idxDur >= 0) durCol = idxDur;
  }

  const matchedEmails = new Set<string>();
  const unmatchedEmails: string[] = [];
  const updatedRegistrations: WebinarRegistration[] = [];

  for (const row of dataLines) {
    const cols = row.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    const rawEmail = (cols[emailCol] || "").toLowerCase();
    if (!rawEmail || !rawEmail.includes("@")) continue;

    const reg = (bundle.registrations || []).find((r) => r.email.trim().toLowerCase() === rawEmail);
    if (!reg) {
      unmatchedEmails.push(rawEmail);
      continue;
    }

    const durParsed = Number(cols[durCol]);
    const durationMin =
      !Number.isNaN(durParsed) && durParsed > 0 ? durParsed : params.defaultDurationMin ?? bundle.webinar.durationMinutes;

    const updated = updateRegistrantAttendance({
      webinarId: bundle.webinar.id,
      registrationId: reg.id,
      attendanceStatus: "attended",
      durationMin,
      joinedAt: cols[joinCol] || undefined,
      leftAt: cols[leaveCol] || undefined,
      notes: reg.notes || "Imported via CSV attendance report"
    });
    if (updated) {
      matchedEmails.add(rawEmail);
      updatedRegistrations.push(updated);
    }
  }

  // Remaining registered (unmarked) registrants become did_not_attend for honest completion stats
  let noShowMarkedCount = 0;
  for (const reg of bundle.registrations || []) {
    if (!matchedEmails.has(reg.email.trim().toLowerCase()) && reg.attendanceStatus === "registered") {
      updateRegistrantAttendance({
        webinarId: bundle.webinar.id,
        registrationId: reg.id,
        attendanceStatus: "did_not_attend",
        durationMin: 0
      });
      noShowMarkedCount += 1;
    }
  }

  return {
    matchedCount: updatedRegistrations.length,
    unmatchedEmails,
    updatedRegistrations,
    noShowMarkedCount
  };
}

export async function dispatchWebinarReminderStep(params: {
  webinarId: string;
  baseUrl: string;
  stepKey?: WebinarEmailStep["key"];
  onlyDue?: boolean;
}) {
  const store = ensureStore();
  const bundle = store.bundles[params.webinarId];
  if (!bundle) throw new Error("Webinar not found.");

  const providerStatus = getEmailProviderStatus(bundle.webinar.userId);
  const nowMs = Date.now();
  const scheduledMs = new Date(bundle.webinar.scheduledAt).getTime();

  const candidateSteps = (bundle.webinar.reminderEmails || []).filter((step) => {
    if (!step.enabled) return false;
    if (params.stepKey && step.key !== params.stepKey) return false;
    if (params.onlyDue && !Number.isNaN(scheduledMs)) {
      const triggerAtMs = scheduledMs - (step.offsetMinutesBefore || 0) * 60000;
      return nowMs >= triggerAtMs;
    }
    return true;
  });

  if (candidateSteps.length === 0) {
    return {
      sentCount: 0,
      failedCount: 0,
      skippedCount: bundle.registrations.length,
      providerStatus,
      message: params.onlyDue
        ? "No reminder steps are currently due based on webinar schedule."
        : "Selected reminder step is disabled."
    };
  }

  let sentCount = 0;
  let failedCount = 0;
  let skippedCount = 0;
  const results: any[] = [];

  for (const step of candidateSteps) {
    for (const reg of bundle.registrations || []) {
      if (reg.unsubscribed || reg.attendanceStatus === "converted" || reg.remindersSent.includes(step.key)) {
        skippedCount += 1;
        continue;
      }

      const confirmationUrlAbs = `${params.baseUrl}/w/${bundle.webinar.slug}/confirmation?regId=${encodeURIComponent(reg.id)}&email=${encodeURIComponent(reg.email)}`;
      const joinUrlAbs = bundle.webinar.platformConfig.accessUrl?.trim() || confirmationUrlAbs;
      const replayUrlAbs = `${params.baseUrl}/w/${bundle.webinar.slug}/replay?regId=${encodeURIComponent(reg.id)}`;
      const offerUrlAbs = bundle.webinar.salesOffer.offerUrl?.trim() || confirmationUrlAbs;
      const unsubscribeUrlAbs = `${params.baseUrl}/api/webinars/unsubscribe?webinarId=${encodeURIComponent(bundle.webinar.id)}&regId=${encodeURIComponent(reg.id)}`;

      const formattedDate = new Date(bundle.webinar.scheduledAt).toLocaleString("en-US", {
        timeZone: reg.timezone || "UTC",
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit"
      });

      const vars = {
        firstName: reg.firstName,
        businessName: bundle.webinar.businessName,
        webinarTitle: bundle.webinar.title,
        webinarDatetime: formattedDate,
        timezone: reg.timezone,
        confirmationUrl: confirmationUrlAbs,
        joinUrl: joinUrlAbs,
        replayUrl: replayUrlAbs,
        offerUrl: offerUrlAbs,
        unsubscribeUrl: unsubscribeUrlAbs
      };

      const subject = interpolateEmailVariables(step.subject, vars);
      const bodyText = interpolateEmailVariables(step.body, vars);
      const htmlContent = `<div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#111827;line-height:1.6;">
        <p style="white-space:pre-line;">${bodyText}</p>
        <div style="margin:24px 0;">
          <a href="${joinUrlAbs}" style="display:inline-block;background:${bundle.webinar.brandColors?.primary || "#5555E8"};color:#ffffff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:700;">
            ${step.ctaText || "Join Webinar"}
          </a>
        </div>
        <p style="font-size:12px;color:#6b7280;border-top:1px solid #e5e7eb;padding-top:12px;">
          <a href="${unsubscribeUrlAbs}" style="color:#6b7280;">Unsubscribe</a>
        </p>
      </div>`;

      const dispatch = await sendFunnelEmail({
        userId: bundle.webinar.userId,
        funnelId: bundle.webinar.id,
        leadId: reg.id,
        to: reg.email,
        subject,
        htmlContent,
        textContent: bodyText,
        fromName: step.senderName || bundle.webinar.businessName
      });

      results.push({ email: reg.email, step: step.key, ...dispatch });

      if (dispatch.status === "sent") {
        sentCount += 1;
        reg.remindersSent = Array.from(new Set([...(reg.remindersSent || []), step.key]));
        reg.engagementStatus = "reminder_sent";
        reg.followUpStatus = `${step.label} sent`;
        reg.updatedAt = new Date().toISOString();
        bundle.analyticsEvents.unshift({
          id: `wevt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          webinarId: bundle.webinar.id,
          userId: bundle.webinar.userId,
          registrationId: reg.id,
          eventType: "email_sent",
          pageSlug: bundle.webinar.slug,
          utmSource: reg.utmSource,
          createdAt: new Date().toISOString()
        });
      } else {
        failedCount += 1;
      }
    }
  }

  if (sentCount > 0) {
    bumpAutomation(bundle, "reminder_due");
  }
  bundle.analyticsSummary = computeWebinarAnalytics(bundle);
  persistStore();

  return {
    sentCount,
    failedCount,
    skippedCount,
    providerStatus,
    results
  };
}

export async function dispatchFollowUpGroup(params: {
  webinarId: string;
  baseUrl: string;
  groupKey: FollowUpGroupKey;
}) {
  const store = ensureStore();
  const bundle = store.bundles[params.webinarId];
  if (!bundle) throw new Error("Webinar not found.");

  const group = (bundle.webinar.followUpGroups || []).find((g) => g.groupKey === params.groupKey);
  if (!group || !group.enabled) {
    throw new Error("Selected post-webinar follow-up group is disabled or not found.");
  }

  const providerStatus = getEmailProviderStatus(bundle.webinar.userId);
  const audience = (bundle.registrations || []).filter((reg) => {
    if (reg.unsubscribed) return false;
    const isConverted = reg.attendanceStatus === "converted" || reg.conversionValue > 0;
    const isAttended = reg.attendanceStatus === "attended" || reg.attendanceStatus === "watched_recording";

    switch (params.groupKey) {
      case "group_a_attended":
        return isAttended && !isConverted;
      case "group_b_no_show":
        return reg.attendanceStatus === "did_not_attend" && !isConverted;
      case "group_c_attended_not_converted":
        return isAttended && !isConverted;
      case "group_d_converted":
        return isConverted;
      default:
        return false;
    }
  });

  if (audience.length === 0) {
    return {
      sentCount: 0,
      failedCount: 0,
      targetedCount: 0,
      providerStatus,
      message: "No registrants currently match this post-webinar audience segment."
    };
  }

  let sentCount = 0;
  let failedCount = 0;
  const results: any[] = [];

  for (const reg of audience) {
    const confirmationUrlAbs = `${params.baseUrl}/w/${bundle.webinar.slug}/confirmation?regId=${encodeURIComponent(reg.id)}&email=${encodeURIComponent(reg.email)}`;
    const replayUrlAbs = `${params.baseUrl}/w/${bundle.webinar.slug}/replay?regId=${encodeURIComponent(reg.id)}`;
    const joinUrlAbs = bundle.webinar.platformConfig.accessUrl?.trim() || confirmationUrlAbs;
    const offerUrlAbs = bundle.webinar.salesOffer.offerUrl?.trim() || replayUrlAbs;
    const unsubscribeUrlAbs = `${params.baseUrl}/api/webinars/unsubscribe?webinarId=${encodeURIComponent(bundle.webinar.id)}&regId=${encodeURIComponent(reg.id)}`;

    const vars = {
      firstName: reg.firstName,
      businessName: bundle.webinar.businessName,
      webinarTitle: bundle.webinar.title,
      webinarDatetime: new Date(bundle.webinar.scheduledAt).toLocaleString("en-US", {
        timeZone: reg.timezone || "UTC",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit"
      }),
      timezone: reg.timezone,
      confirmationUrl: confirmationUrlAbs,
      joinUrl: joinUrlAbs,
      replayUrl: replayUrlAbs,
      offerUrl: offerUrlAbs,
      unsubscribeUrl: unsubscribeUrlAbs
    };

    const subject = interpolateEmailVariables(group.subject, vars);
    const bodyText = interpolateEmailVariables(group.body, vars);
    const htmlContent = `<div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#111827;line-height:1.6;">
      <p style="white-space:pre-line;">${bodyText}</p>
      <div style="margin:24px 0;">
        <a href="${params.groupKey === "group_b_no_show" ? replayUrlAbs : offerUrlAbs}" style="display:inline-block;background:${bundle.webinar.brandColors?.primary || "#5555E8"};color:#ffffff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:700;">
          ${group.ctaText || "Continue"}
        </a>
      </div>
      <p style="font-size:12px;color:#6b7280;border-top:1px solid #e5e7eb;padding-top:12px;">
        <a href="${unsubscribeUrlAbs}" style="color:#6b7280;">Unsubscribe</a>
      </p>
    </div>`;

    const dispatch = await sendFunnelEmail({
      userId: bundle.webinar.userId,
      funnelId: bundle.webinar.id,
      leadId: reg.id,
      to: reg.email,
      subject,
      htmlContent,
      textContent: bodyText,
      fromName: bundle.webinar.businessName
    });
    results.push({ email: reg.email, ...dispatch });

    if (dispatch.status === "sent") {
      sentCount += 1;
      reg.followUpStatus = `${group.title} sent`;
      reg.updatedAt = new Date().toISOString();
      bundle.analyticsEvents.unshift({
        id: `wevt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        webinarId: bundle.webinar.id,
        userId: bundle.webinar.userId,
        registrationId: reg.id,
        eventType: "email_sent",
        pageSlug: bundle.webinar.slug,
        utmSource: reg.utmSource,
        createdAt: new Date().toISOString()
      });
    } else {
      failedCount += 1;
    }
  }

  if (sentCount > 0) {
    bumpAutomation(bundle, "webinar_completed");
  }
  bundle.analyticsSummary = computeWebinarAnalytics(bundle);
  persistStore();

  return {
    sentCount,
    failedCount,
    targetedCount: audience.length,
    providerStatus,
    results
  };
}

export function unsubscribeRegistrant(webinarId: string, regId: string): boolean {
  const store = ensureStore();
  const bundle = store.bundles[webinarId];
  if (!bundle) return false;
  const reg = (bundle.registrations || []).find((r) => r.id === regId);
  if (!reg) return false;
  reg.unsubscribed = true;
  reg.followUpStatus = "Unsubscribed by recipient";
  reg.updatedAt = new Date().toISOString();
  persistStore();
  return true;
}

export function recordWebinarConversion(params: {
  webinarId: string;
  registrationId?: string;
  registrantEmail?: string;
  offerName: string;
  eventType: "sale" | "booking" | "enquiry" | "cta_click";
  verifiedPurchase: boolean;
  amount: number;
  currency?: string;
  utmSource?: string;
  recordedBy?: "visitor" | "owner";
}) {
  const store = ensureStore();
  const bundle = store.bundles[params.webinarId];
  if (!bundle) throw new Error("Webinar not found.");

  const nowIso = new Date().toISOString();
  const isVerifiedSale = params.eventType === "sale" && params.verifiedPurchase === true;

  const conversion: WebinarConversionEvent = {
    id: `wconv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    webinarId: bundle.webinar.id,
    userId: bundle.webinar.userId,
    registrationId: params.registrationId || "",
    registrantEmail: params.registrantEmail || "",
    eventType: params.eventType,
    verifiedPurchase: isVerifiedSale,
    offerName: params.offerName,
    amount: isVerifiedSale ? Number(params.amount) || 0 : 0,
    currency: params.currency || "USD",
    utmSource: params.utmSource || "direct",
    recordedBy: params.recordedBy || "owner",
    createdAt: nowIso
  };

  bundle.conversions = [conversion, ...(bundle.conversions || [])];

  if (params.eventType === "cta_click" || params.eventType === "booking" || params.eventType === "enquiry") {
    bundle.analyticsEvents.unshift({
      id: `wevt_${Date.now().toString(36)}_cta`,
      webinarId: bundle.webinar.id,
      userId: bundle.webinar.userId,
      registrationId: params.registrationId,
      eventType: "offer_cta_click",
      pageSlug: bundle.webinar.slug,
      utmSource: params.utmSource || "direct",
      createdAt: nowIso
    });
  } else if (isVerifiedSale) {
    bundle.analyticsEvents.unshift({
      id: `wevt_${Date.now().toString(36)}_sale`,
      webinarId: bundle.webinar.id,
      userId: bundle.webinar.userId,
      registrationId: params.registrationId,
      eventType: "conversion",
      pageSlug: bundle.webinar.slug,
      utmSource: params.utmSource || "direct",
      createdAt: nowIso
    });
  }

  let updatedReg: WebinarRegistration | null = null;
  if (params.registrationId || params.registrantEmail) {
    const emailLower = (params.registrantEmail || "").trim().toLowerCase();
    const target = (bundle.registrations || []).find(
      (r) => r.id === params.registrationId || (emailLower && r.email.toLowerCase() === emailLower)
    );
    if (target) {
      if (isVerifiedSale) {
        target.attendanceStatus = "converted";
        target.leadStatus = "converted";
        target.engagementStatus = "converted";
        target.conversionValue = (target.conversionValue || 0) + (Number(params.amount) || 0);
        target.leadTags = mergeTags(target.leadTags, ["Webinar Customer", "Webinar Engaged"]);
        target.followUpStatus = "Converted — Sales drips stopped, Group D onboarding active";
        bumpAutomation(bundle, "lead_converted");
      } else {
        target.engagementStatus = "engaged";
        target.leadTags = mergeTags(target.leadTags, ["Webinar Engaged"]);
        target.followUpStatus = `${params.eventType.replace("_", " ")} recorded (awaiting verified purchase)`;
      }
      target.updatedAt = nowIso;
      updatedReg = target;
    }
  }

  bundle.analyticsSummary = computeWebinarAnalytics(bundle);
  persistStore();

  return { conversion, updatedReg, analyticsSummary: bundle.analyticsSummary };
}

export function getWebinarPlatformsStatus() {
  const zoomAccountId = process.env.ZOOM_ACCOUNT_ID?.trim();
  const zoomClientId = process.env.ZOOM_CLIENT_ID?.trim();
  const zoomClientSecret = process.env.ZOOM_CLIENT_SECRET?.trim();
  const zoomOAuthConfigured = Boolean(zoomAccountId && zoomClientId && zoomClientSecret);

  return {
    hostingNotice:
      "NovaContentAI powers registration pages, confirmations, reminders, attendance imports, CRM sync, and conversion tracking. Live video hosting uses your connected external Zoom, Google Meet, Microsoft Teams, or custom webinar URL.",
    platforms: {
      zoom: {
        mode: zoomOAuthConfigured ? "oauth_api_ready" : "manual_meeting_link",
        apiConnected: zoomOAuthConfigured,
        missingEnvVars: zoomOAuthConfigured ? [] : ["ZOOM_ACCOUNT_ID", "ZOOM_CLIENT_ID", "ZOOM_CLIENT_SECRET"]
      },
      google_meet: {
        mode: "manual_meeting_link",
        apiConnected: false,
        note: "Paste your Google Meet joining URL and meeting ID directly."
      },
      microsoft_teams: {
        mode: "manual_meeting_link",
        apiConnected: false,
        note: "Paste your Microsoft Teams webinar link and instructions directly."
      },
      custom: {
        mode: "custom_url",
        apiConnected: true,
        note: "Works with any streaming, Vimeo, YouTube Live, or custom webinar platform URL."
      }
    }
  };
}

export function renderPresentationMarkdown(bundle: WebinarBundle): string {
  const { webinar, presentation } = bundle;
  const lines: string[] = [
    `# ${presentation.title}`,
    `**Business:** ${webinar.businessName}`,
    `**Presenter:** ${webinar.presenterName}`,
    `**Target Audience:** ${webinar.targetAudience}`,
    `**Duration:** ${webinar.durationMinutes} minutes`,
    "",
    "---",
    ""
  ];
  for (const s of presentation.sections || []) {
    lines.push(`## ${s.label}: ${s.title} (${s.durationMin} min)`);
    lines.push(`**Slide Headline:** ${s.slideHeadline}`);
    lines.push("");
    lines.push("**Key Points:**");
    for (const b of s.bulletPoints || []) {
      lines.push(`- ${b}`);
    }
    lines.push("");
    lines.push(`**Teaching Script:**\n${s.teachingScript}`);
    lines.push("");
    lines.push(`> *Presenter Notes:* ${s.presenterNotes}`);
    lines.push("");
    lines.push("---");
    lines.push("");
  }
  return lines.join("\n");
}

export function renderPresentationHtmlDeck(bundle: WebinarBundle): string {
  const { webinar, presentation } = bundle;
  const primary = webinar.brandColors?.primary || "#5555E8";
  const slidesHtml = (presentation.sections || [])
    .map(
      (s, i) => `<section style="page-break-after:always;background:#ffffff;border:1px solid #e5e7eb;border-radius:20px;padding:42px;margin-bottom:28px;box-shadow:0 6px 24px rgba(15,23,42,0.05);">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;">
        <span style="background:${primary}15;color:${primary};font-size:12px;font-weight:700;padding:5px 12px;border-radius:999px;">${s.label}</span>
        <span style="font-size:12px;color:#64748b;">Slide ${i + 1} / ${presentation.sections.length} • ${s.durationMin} min</span>
      </div>
      <h2 style="font-size:28px;margin:0 0 8px 0;color:#0f172a;">${s.slideHeadline}</h2>
      <p style="font-size:14px;color:#475569;margin:0 0 20px 0;">${s.title}</p>
      <ul style="padding-left:20px;color:#1e293b;font-size:16px;line-height:1.7;">
        ${(s.bulletPoints || []).map((bp) => `<li>${bp}</li>`).join("")}
      </ul>
      <div style="margin-top:24px;padding:16px;background:#f8fafc;border-left:4px solid ${primary};border-radius:8px;">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;margin-bottom:4px;">Teaching Script</div>
        <div style="font-size:14px;color:#334155;line-height:1.6;">${s.teachingScript}</div>
      </div>
      <div style="margin-top:12px;font-size:12px;color:#64748b;"><strong>Presenter Note:</strong> ${s.presenterNotes}</div>
    </section>`
    )
    .join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${presentation.title}</title>
</head>
<body style="font-family:Inter,system-ui,sans-serif;background:#f1f5f9;margin:0;padding:32px;">
  <div style="max-width:920px;margin:0 auto;">
    <header style="margin-bottom:28px;">
      <div style="font-size:12px;font-weight:700;color:${primary};text-transform:uppercase;letter-spacing:.08em;">${webinar.businessName} • Webinar Slide Deck</div>
      <h1 style="margin:6px 0;font-size:32px;color:#0f172a;">${webinar.title}</h1>
      <div style="font-size:14px;color:#64748b;">Presenter: ${webinar.presenterName} • Audience: ${webinar.targetAudience}</div>
    </header>
    ${slidesHtml}
  </div>
</body>
</html>`;
}

// ---------------- OPENAI WRITTEN CONTENT GENERATORS ----------------
export async function generateWebinarWithAI(params: {
  mode: "strategy" | "registration_page" | "presentation" | "presentation_section" | "emails" | "full_funnel";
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
  if (!hasOpenAIApiKey()) {
    return {
      aiMode: "unconfigured" as const,
      warning:
        "OPENAI_API_KEY is not configured in server environment variables. Configure OPENAI_API_KEY in Settings > Secrets to enable AI generation.",
      data: null
    };
  }

  const contextStr = `Business: ${params.businessName}
Industry: ${params.industry}
Target Audience: ${params.targetAudience}
Core Paid Offer: ${params.coreOffer} (${params.pricePoint || "standard tier"})
Primary Audience Pain Point: ${params.painPoint}
Presenter: ${params.presenterName}
User Prompt / Goal: ${params.businessPrompt || `Host a high-converting webinar educating ${params.targetAudience} and introducing ${params.coreOffer}.`}
IMPORTANT RULE: Write concise, practical, business-specific copy. Never invent fake statistics, fake revenue claims, or fake customer testimonials.`;

  try {
    if (params.mode === "strategy" || params.mode === "full_funnel") {
      const data = await generateOpenAIJson({
        systemInstruction: "You are a senior webinar funnel strategist and direct-response copywriter. Return valid JSON only.",
        model: "gpt-4o-mini",
        temperature: 0.65,
        maxTokens: 4096,
        prompt: `Generate a comprehensive, cohesive webinar strategy and funnel messaging for this business:\n${contextStr}\n\nReturn ONLY valid JSON matching:\n${JSON.stringify({
          webinarTitle: "string",
          webinarSubtitle: "string",
          webinarObjective: "string",
          idealAudience: "string",
          painPoints: ["string"],
          mainPromise: "string",
          learningOutcomes: ["string"],
          agenda: [{ time: "string", topic: "string", description: "string" }],
          presentationOutline: ["string"],
          recommendedDurationMinutes: 45,
          marketingStrategy: "string",
          registrationPageCopy: "string",
          promotionalHeadlines: ["string"],
          socialPromoPosts: ["string"],
          emailInvitationCopy: "string",
          recommendedSalesOffer: "string",
          faqItems: [{ question: "string", answer: "string" }]
        })}`
      });
      return { aiMode: "openai" as const, data };
    }

    if (params.mode === "registration_page") {
      const data = await generateOpenAIJson({
        systemInstruction: "You are a conversion copywriter writing webinar registration copy. Return valid JSON only.",
        model: "gpt-4o-mini",
        temperature: 0.65,
        prompt: `Generate conversion-focused webinar registration page copy (Hero, Learning Outcomes, Problems Addressed, FAQ, Final CTA) for:\n${contextStr}\n\nReturn ONLY valid JSON matching:\n${JSON.stringify({
          badgeText: "string",
          heroTitle: "string",
          heroHeadline: "string",
          heroDescription: "string",
          heroCtaText: "string",
          learningOutcomes: ["string"],
          problemsAddressed: ["string"],
          presenterBio: "string",
          faqItems: [{ question: "string", answer: "string" }],
          finalCtaHeadline: "string",
          finalCtaButtonText: "string"
        })}`
      });
      return { aiMode: "openai" as const, data };
    }

    if (params.mode === "presentation") {
      const data = await generateOpenAIJson({
        systemInstruction: "You are an expert webinar deck scriptwriter. Return valid JSON only.",
        model: "gpt-4o-mini",
        temperature: 0.65,
        maxTokens: 5500,
        prompt: `Generate a 13-section structured webinar presentation deck (slide headlines, bullet points, teaching script, presenter notes, durationMin) covering: 1. Introduction, 2. Welcome Message, 3. Presenter Introduction, 4. Audience Problem, 5. Main Educational Content, 6. Step-by-Step Teaching, 7. Practical Examples, 8. Case Studies placeholder for user verification, 9. Key Takeaways, 10. Question & Answer, 11. Product/Service Introduction, 12. Final Sales Offer, 13. Closing Remarks.\n${contextStr}\n\nReturn ONLY valid JSON matching:\n${JSON.stringify({
          sections: [
            {
              sectionType: "string",
              label: "string",
              title: "string",
              slideHeadline: "string",
              bulletPoints: ["string"],
              teachingScript: "string",
              presenterNotes: "string",
              durationMin: 4
            }
          ]
        })}`
      });
      return { aiMode: "openai" as const, data };
    }

    if (params.mode === "presentation_section") {
      const data = await generateOpenAIJson({
        systemInstruction: "You are an expert webinar deck scriptwriter. Return valid JSON only.",
        model: "gpt-4o-mini",
        temperature: 0.65,
        prompt: `Regenerate ONE webinar presentation slide section "${params.sectionLabel || params.sectionType || "Main Section"}" with slide headline, 3 bullet points, conversational teaching script, and presenter notes.\n${contextStr}\n\nReturn ONLY valid JSON matching:\n${JSON.stringify({
          title: "string",
          slideHeadline: "string",
          bulletPoints: ["string"],
          teachingScript: "string",
          presenterNotes: "string",
          durationMin: 4
        })}`
      });
      return { aiMode: "openai" as const, data };
    }

    const data = await generateOpenAIJson({
      systemInstruction:
        "You are an email lifecycle copywriter. Keep all template tokens intact. Return valid JSON only.",
      model: "gpt-4o-mini",
      temperature: 0.65,
      maxTokens: 4500,
      prompt: `Generate 5 pre-webinar reminder emails (keys: immediate, 24h_before, 1h_before, 15m_before, starting_now) AND 4 post-webinar follow-up group emails (group_a_attended, group_b_no_show, group_c_attended_not_converted, group_d_converted). Keep tokens {{first_name}}, {{webinar_datetime}}, {{timezone}}, {{confirmation_url}}, {{join_url}}, {{replay_url}}, {{offer_url}}, {{unsubscribe_url}} intact.\n${contextStr}\n\nReturn ONLY valid JSON matching:\n${JSON.stringify({
        reminderEmails: [{ key: "immediate", subject: "string", body: "string", ctaText: "string" }],
        followUpGroups: [{ groupKey: "group_a_attended", subject: "string", body: "string", ctaText: "string" }]
      })}`
    });
    return { aiMode: "openai" as const, data };
  } catch (err: any) {
    return {
      aiMode: "error" as const,
      warning: `OpenAI request failed (${err?.message || "unknown error"}). Verify OPENAI_API_KEY permissions and quota.`,
      data: null
    };
  }
}

export function createWebinarSeedIfEmpty(userId: string): WebinarBundle[] {
  const existing = listWebinarsForUser(userId);
  if (existing.length > 0) return existing;
  const tpl = WEBINAR_TEMPLATES[0];
  const bundle = buildWebinarBundleFromTemplate({
    template: tpl,
    userId,
    businessName: "NovaContentAI",
    industry: "AI Growth & Marketing Automation",
    targetAudience: "Small Business Owners & Agency Founders",
    coreOffer: "AI Growth System Implementation",
    painPoint: "Disconnected marketing tools and low webinar show-up rates",
    presenterName: "Lead Strategist"
  });
  return [bundle];
}
