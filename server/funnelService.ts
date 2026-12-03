import fs from "fs";
import path from "path";
import { generateOpenAIJson, hasOpenAIApiKey } from "./services/openaiClient";
import {
  Funnel,
  FunnelBundle,
  FunnelLead,
  FormSubmission,
  ConversionEvent,
  AnalyticsEvent,
  AnalyticsEventType,
  PublicFunnel,
  FunnelAnalyticsSummary,
  LandingPageConfig,
  ThankYouPageConfig
} from "../src/types/funnel";
import { sendFunnelEmail } from "./emailService";

const DATA_DIR = path.join(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "funnels_store.json");

interface FunnelsStore {
  bundles: Record<string, FunnelBundle>;
  slugToFunnelId: Record<string, string>;
}

let storeCache: FunnelsStore | null = null;

function ensureStore(): FunnelsStore {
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
          slugToFunnelId: parsed.slugToFunnelId || {}
        };
        return storeCache;
      }
    }
  } catch (err) {
    console.warn("[FUNNEL STORE] Failed loading persisted store, initializing empty store:", err);
  }
  storeCache = { bundles: {}, slugToFunnelId: {} };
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
    console.warn("[FUNNEL STORE] Failed persisting store to disk:", err);
  }
}

export function computeAnalyticsSummary(bundle: FunnelBundle): FunnelAnalyticsSummary {
  const events = bundle.analyticsEvents || [];
  const conversions = bundle.conversions || [];

  const countByType = (t: AnalyticsEventType) =>
    events.filter((e) => e.eventType === t).length;

  const pageViews = countByType("page_view");
  const formStarts = countByType("form_start");
  const formSubmissions = Math.max(countByType("form_submit"), (bundle.submissions || []).length);
  const leadMagnetDownloads = countByType("lead_magnet_download");
  const thankYouViews = countByType("thank_you_view");
  const ctaClicks = countByType("cta_click");
  const emailsSent = countByType("email_sent");
  const conversionCount = Math.max(countByType("conversion"), conversions.length);
  const totalRevenue = conversions.reduce((acc, c) => acc + (Number(c.amount) || 0), 0);

  const optInRate = pageViews > 0 ? Number(((formSubmissions / pageViews) * 100).toFixed(1)) : 0;
  const conversionRate = formSubmissions > 0
    ? Number(((conversionCount / formSubmissions) * 100).toFixed(1))
    : 0;
  const revenuePerVisitor = pageViews > 0 ? Number((totalRevenue / pageViews).toFixed(2)) : 0;

  const sourceMap = new Map<string, { visits: number; leads: number; conversions: number; revenue: number }>();
  const ensureSource = (src: string) => {
    const key = (src || "direct").trim().toLowerCase() || "direct";
    if (!sourceMap.has(key)) {
      sourceMap.set(key, { visits: 0, leads: 0, conversions: 0, revenue: 0 });
    }
    return sourceMap.get(key)!;
  };

  for (const ev of events) {
    if (ev.eventType === "page_view") {
      ensureSource(ev.utmSource || "direct").visits += 1;
    } else if (ev.eventType === "form_submit") {
      ensureSource(ev.utmSource || "direct").leads += 1;
    }
  }

  for (const conv of conversions) {
    const bucket = ensureSource(conv.utmSource || "direct");
    bucket.conversions += 1;
    bucket.revenue += Number(conv.amount) || 0;
  }

  const sourceBreakdown = Array.from(sourceMap.entries()).map(([source, metrics]) => ({
    source,
    ...metrics
  }));

  return {
    pageViews,
    formStarts,
    formSubmissions,
    leadMagnetDownloads,
    thankYouViews,
    ctaClicks,
    emailsSent,
    conversions: conversionCount,
    totalRevenue,
    optInRate,
    conversionRate,
    revenuePerVisitor,
    sourceBreakdown
  };
}

export function syncFunnelBundle(incomingBundle: FunnelBundle): FunnelBundle {
  const store = ensureStore();
  const funnelId = incomingBundle.funnel.id;
  const existing = store.bundles[funnelId];

  // Clean old slug mapping if slug changed
  if (existing && existing.funnel.slug !== incomingBundle.funnel.slug) {
    delete store.slugToFunnelId[existing.funnel.slug];
  }

  const merged: FunnelBundle = {
    ...incomingBundle,
    leads: existing?.leads?.length ? mergeById(existing.leads, incomingBundle.leads || []) : (incomingBundle.leads || []),
    submissions: existing?.submissions?.length ? mergeById(existing.submissions, incomingBundle.submissions || []) : (incomingBundle.submissions || []),
    conversions: existing?.conversions?.length ? mergeById(existing.conversions, incomingBundle.conversions || []) : (incomingBundle.conversions || []),
    analyticsEvents: existing?.analyticsEvents?.length ? mergeById(existing.analyticsEvents, incomingBundle.analyticsEvents || []) : (incomingBundle.analyticsEvents || [])
  };

  merged.analyticsSummary = computeAnalyticsSummary(merged);
  store.bundles[funnelId] = merged;
  store.slugToFunnelId[merged.funnel.slug] = funnelId;
  persistStore();
  return merged;
}

function mergeById<T extends { id: string }>(a: T[], b: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of b) map.set(item.id, item);
  for (const item of a) {
    if (!map.has(item.id)) map.set(item.id, item);
  }
  return Array.from(map.values());
}

export function listFunnelsForUser(userId: string): FunnelBundle[] {
  const store = ensureStore();
  return Object.values(store.bundles)
    .filter((b) => b.funnel.userId === userId)
    .map((b) => ({
      ...b,
      analyticsSummary: computeAnalyticsSummary(b)
    }))
    .sort((a, b) => (b.funnel.updatedAt || "").localeCompare(a.funnel.updatedAt || ""));
}

export function getFunnelBundleById(funnelId: string): FunnelBundle | null {
  const store = ensureStore();
  const b = store.bundles[funnelId];
  if (!b) return null;
  return {
    ...b,
    analyticsSummary: computeAnalyticsSummary(b)
  };
}

export function deleteFunnelById(funnelId: string): boolean {
  const store = ensureStore();
  const existing = store.bundles[funnelId];
  if (!existing) return false;
  delete store.slugToFunnelId[existing.funnel.slug];
  delete store.bundles[funnelId];
  persistStore();
  return true;
}

export function getPublicFunnelBySlug(slug: string, allowDraftPreview = false): PublicFunnel | null {
  const store = ensureStore();
  const funnelId = store.slugToFunnelId[slug] || Object.keys(store.bundles).find(
    (id) => store.bundles[id].funnel.slug === slug
  );
  if (!funnelId) return null;
  const bundle = store.bundles[funnelId];
  if (!bundle) return null;
  if (!allowDraftPreview && bundle.funnel.status !== "published") {
    return null;
  }

  return {
    id: bundle.funnel.id,
    funnelId: bundle.funnel.id,
    userId: bundle.funnel.userId,
    slug: bundle.funnel.slug,
    status: bundle.funnel.status === "published" ? "published" : "unpublished",
    businessName: bundle.funnel.businessName,
    landingPage: {
      ...(bundle.landingPage.config as LandingPageConfig),
      brandColors: bundle.funnel.brandColors
    },
    thankYouPage: bundle.thankYouPage.config as ThankYouPageConfig,
    formConfig: {
      id: bundle.leadForm.id,
      title: bundle.leadForm.title,
      subtitle: bundle.leadForm.subtitle,
      submitButtonText: bundle.leadForm.submitButtonText,
      privacyNote: bundle.leadForm.privacyNote,
      requireConsent: bundle.leadForm.requireConsent,
      consentLabel: bundle.leadForm.consentLabel,
      redirectToThankYou: bundle.leadForm.redirectToThankYou,
      fields: bundle.leadForm.fields
    },
    leadMagnetSummary: {
      id: bundle.leadMagnet.id,
      title: bundle.leadMagnet.title,
      subtitle: bundle.leadMagnet.subtitle,
      format: bundle.leadMagnet.format,
      deliveryMethod: bundle.leadMagnet.deliveryMethod,
      externalUrl: bundle.leadMagnet.externalUrl
    },
    publishedAt: bundle.funnel.publishedAt,
    createdAt: bundle.funnel.createdAt,
    updatedAt: bundle.funnel.updatedAt
  };
}

export function recordPublicAnalyticsEvent(
  slug: string,
  payload: {
    eventType: AnalyticsEventType;
    leadId?: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
  },
  allowDraftPreview = false
): AnalyticsEvent | null {
  const store = ensureStore();
  const funnelId = store.slugToFunnelId[slug];
  if (!funnelId) return null;
  const bundle = store.bundles[funnelId];
  if (!bundle) return null;
  if (!allowDraftPreview && bundle.funnel.status !== "published") return null;

  const event: AnalyticsEvent = {
    id: `evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    funnelId: bundle.funnel.id,
    userId: bundle.funnel.userId,
    leadId: payload.leadId,
    eventType: payload.eventType,
    pageSlug: slug,
    utmSource: payload.utmSource,
    utmMedium: payload.utmMedium,
    utmCampaign: payload.utmCampaign,
    createdAt: new Date().toISOString()
  };

  bundle.analyticsEvents = bundle.analyticsEvents || [];
  bundle.analyticsEvents.push(event);
  bundle.analyticsSummary = computeAnalyticsSummary(bundle);
  persistStore();
  return event;
}

function interpolateTemplate(
  template: string,
  vars: {
    firstName: string;
    lastName?: string;
    company?: string;
    leadMagnetUrl: string;
    thankYouUrl: string;
  }
) {
  return template
    .replace(/\{\{first_name\}\}/gi, vars.firstName || "there")
    .replace(/\{\{last_name\}\}/gi, vars.lastName || "")
    .replace(/\{\{company\}\}/gi, vars.company || "your business")
    .replace(/\{\{lead_magnet_url\}\}/gi, vars.leadMagnetUrl)
    .replace(/\{\{thank_you_url\}\}/gi, vars.thankYouUrl);
}

export async function processPublicLeadSubmission(params: {
  slug: string;
  baseUrl: string;
  firstName: string;
  lastName?: string;
  email: string;
  phone?: string;
  company?: string;
  answers?: Record<string, string>;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  allowDraftPreview?: boolean;
}) {
  const store = ensureStore();
  const funnelId = store.slugToFunnelId[params.slug];
  if (!funnelId || !store.bundles[funnelId]) {
    throw new Error("Funnel not found.");
  }
  const bundle = store.bundles[funnelId];
  if (!params.allowDraftPreview && bundle.funnel.status !== "published") {
    throw new Error("This funnel is currently in draft mode and not accepting public submissions.");
  }

  const nowIso = new Date().toISOString();
  const leadId = `lead_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const submissionId = `sub_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

  const submission: FormSubmission = {
    id: submissionId,
    funnelId: bundle.funnel.id,
    formId: bundle.leadForm.id,
    userId: bundle.funnel.userId,
    leadId,
    firstName: params.firstName.trim(),
    lastName: params.lastName?.trim() || "",
    email: params.email.trim().toLowerCase(),
    phone: params.phone?.trim() || "",
    company: params.company?.trim() || "",
    answers: params.answers || {},
    utmSource: params.utmSource || "direct",
    utmMedium: params.utmMedium || "",
    utmCampaign: params.utmCampaign || "",
    createdAt: nowIso
  };

  // Increment automation execution counters where enabled
  const automations = bundle.automations || [];
  const crmAuto = automations.find((a) => a.trigger === "form_submit" && a.id.includes("crm"));
  if (crmAuto?.enabled) {
    crmAuto.executionsCount += 1;
    crmAuto.lastRunAt = nowIso;
  }
  const magnetAuto = automations.find((a) => a.trigger === "form_submit" && a.id.includes("magnet"));
  if (magnetAuto?.enabled) {
    magnetAuto.executionsCount += 1;
    magnetAuto.lastRunAt = nowIso;
  }

  // Real welcome email attempt (step 0 of sequence if enabled)
  const leadMagnetUrl =
    bundle.leadMagnet.deliveryMethod === "external_url" && bundle.leadMagnet.externalUrl
      ? bundle.leadMagnet.externalUrl
      : `${params.baseUrl}/api/funnels/download/${bundle.funnel.id}`;
  const thankYouUrl = `${params.baseUrl}/f/${bundle.funnel.slug}/thank-you`;

  let welcomeEmailStatus = "skipped_sequence_paused";
  let welcomeEmailDetail: any = null;
  const welcomeStep = bundle.emailSequence?.steps?.[0];

  if (bundle.emailSequence?.status === "active" && welcomeStep?.enabled) {
    const subj = interpolateTemplate(welcomeStep.subject, {
      firstName: submission.firstName,
      lastName: submission.lastName,
      company: submission.company,
      leadMagnetUrl,
      thankYouUrl
    });
    const textBody = interpolateTemplate(welcomeStep.body, {
      firstName: submission.firstName,
      lastName: submission.lastName,
      company: submission.company,
      leadMagnetUrl,
      thankYouUrl
    });
    const htmlBody = `
      <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#0f172a;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;">
        <p style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#5555e8;font-weight:700;margin-bottom:8px;">${bundle.funnel.businessName}</p>
        <h2 style="margin:0 0 16px;font-size:20px;">${subj}</h2>
        <div style="white-space:pre-line;line-height:1.65;font-size:15px;color:#334155;">${textBody}</div>
        <div style="margin-top:24px;">
          <a href="${leadMagnetUrl}" style="display:inline-block;padding:12px 20px;background:${bundle.funnel.brandColors?.primary || '#5555e8'};color:#ffffff;text-decoration:none;border-radius:8px;font-weight:700;">${welcomeStep.ctaText || 'Download Your Resource'}</a>
        </div>
      </div>
    `;

    const dispatchRes = await sendFunnelEmail({
      userId: bundle.funnel.userId,
      funnelId: bundle.funnel.id,
      leadId,
      to: submission.email,
      subject: subj,
      htmlContent: htmlBody,
      textContent: textBody,
      fromName: bundle.funnel.businessName
    });

    welcomeEmailDetail = dispatchRes;
    if (dispatchRes.success) {
      welcomeEmailStatus = "sent";
      const emailAuto = automations.find((a) => a.trigger === "lead_created");
      if (emailAuto?.enabled) {
        emailAuto.executionsCount += 1;
        emailAuto.lastRunAt = nowIso;
      }
      bundle.analyticsEvents.push({
        id: `evt_${Date.now().toString(36)}_em`,
        funnelId: bundle.funnel.id,
        userId: bundle.funnel.userId,
        leadId,
        eventType: "email_sent",
        pageSlug: params.slug,
        utmSource: params.utmSource || "direct",
        createdAt: nowIso
      });
    } else if (dispatchRes.status === "unconfigured") {
      welcomeEmailStatus = "unconfigured_provider";
    } else {
      welcomeEmailStatus = `failed: ${dispatchRes.error || "dispatch error"}`;
    }
  }

  const lead: FunnelLead = {
    id: leadId,
    funnelId: bundle.funnel.id,
    userId: bundle.funnel.userId,
    submissionId,
    firstName: submission.firstName,
    lastName: submission.lastName,
    email: submission.email,
    phone: submission.phone,
    company: submission.company,
    source: `${bundle.funnel.name} (${params.utmSource || "direct"})`,
    utmSource: params.utmSource || "direct",
    utmCampaign: params.utmCampaign || bundle.funnel.slug,
    stage: welcomeEmailStatus === "sent" ? "nurturing" : "new",
    leadMagnetDelivered: true,
    welcomeEmailStatus,
    currentSequenceStep: welcomeEmailStatus === "sent" ? 1 : 0,
    conversionValue: 0,
    createdAt: nowIso,
    updatedAt: nowIso
  };

  bundle.submissions = [submission, ...(bundle.submissions || [])];
  bundle.leads = [lead, ...(bundle.leads || [])];
  bundle.analyticsEvents = bundle.analyticsEvents || [];
  bundle.analyticsEvents.push({
    id: `evt_${Date.now().toString(36)}_sub`,
    funnelId: bundle.funnel.id,
    userId: bundle.funnel.userId,
    leadId,
    eventType: "form_submit",
    pageSlug: params.slug,
    utmSource: params.utmSource || "direct",
    utmMedium: params.utmMedium,
    utmCampaign: params.utmCampaign,
    createdAt: nowIso
  });
  bundle.analyticsSummary = computeAnalyticsSummary(bundle);
  persistStore();

  return {
    submission,
    lead,
    welcomeEmail: welcomeEmailDetail,
    redirectUrl: `/f/${bundle.funnel.slug}/thank-you?leadId=${lead.id}&name=${encodeURIComponent(lead.firstName)}&email=${encodeURIComponent(lead.email)}`,
    leadMagnetUrl
  };
}

export function recordFunnelConversion(params: {
  funnelId: string;
  leadId?: string;
  leadEmail?: string;
  offerName: string;
  eventType: "sale" | "booking" | "upsell";
  amount: number;
  currency?: string;
  utmSource?: string;
  recordedBy: "visitor" | "owner";
}) {
  const store = ensureStore();
  const bundle = store.bundles[params.funnelId];
  if (!bundle) {
    throw new Error("Funnel not found.");
  }

  const nowIso = new Date().toISOString();
  const matchedLead = (bundle.leads || []).find(
    (l) =>
      (params.leadId && l.id === params.leadId) ||
      (params.leadEmail && l.email.toLowerCase() === params.leadEmail.toLowerCase())
  );

  const event: ConversionEvent = {
    id: `conv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    funnelId: bundle.funnel.id,
    userId: bundle.funnel.userId,
    leadId: matchedLead?.id || params.leadId,
    leadEmail: matchedLead?.email || params.leadEmail,
    eventType: params.eventType,
    offerName: params.offerName,
    amount: Number(params.amount) || 0,
    currency: params.currency || "USD",
    utmSource: matchedLead?.utmSource || params.utmSource || "direct",
    recordedBy: params.recordedBy,
    createdAt: nowIso
  };

  if (matchedLead) {
    matchedLead.stage = "converted";
    matchedLead.conversionValue = (Number(matchedLead.conversionValue) || 0) + event.amount;
    matchedLead.updatedAt = nowIso;
  }

  const convAuto = (bundle.automations || []).find((a) => a.trigger === "conversion_recorded");
  if (convAuto?.enabled) {
    convAuto.executionsCount += 1;
    convAuto.lastRunAt = nowIso;
  }

  bundle.conversions = [event, ...(bundle.conversions || [])];
  bundle.analyticsEvents = bundle.analyticsEvents || [];
  bundle.analyticsEvents.push({
    id: `evt_${Date.now().toString(36)}_conv`,
    funnelId: bundle.funnel.id,
    userId: bundle.funnel.userId,
    leadId: event.leadId,
    eventType: "conversion",
    pageSlug: bundle.funnel.slug,
    utmSource: event.utmSource,
    createdAt: nowIso
  });

  bundle.analyticsSummary = computeAnalyticsSummary(bundle);
  persistStore();

  return {
    conversion: event,
    updatedLead: matchedLead || null,
    analyticsSummary: bundle.analyticsSummary
  };
}

export async function executeDueSequenceSteps(params: {
  funnelId: string;
  baseUrl: string;
  leadId?: string;
}) {
  const store = ensureStore();
  const bundle = store.bundles[params.funnelId];
  if (!bundle) {
    throw new Error("Funnel not found.");
  }

  const sequence = bundle.emailSequence;
  if (!sequence || sequence.status !== "active") {
    return {
      executed: 0,
      sent: 0,
      unconfigured: 0,
      failed: 0,
      message: "Email sequence is currently paused.",
      results: [] as any[]
    };
  }

  const targetLeads = (bundle.leads || []).filter((l) => {
    if (params.leadId && l.id !== params.leadId) return false;
    return l.stage !== "converted" && l.stage !== "lost";
  });

  const leadMagnetUrl =
    bundle.leadMagnet.deliveryMethod === "external_url" && bundle.leadMagnet.externalUrl
      ? bundle.leadMagnet.externalUrl
      : `${params.baseUrl}/api/funnels/download/${bundle.funnel.id}`;
  const thankYouUrl = `${params.baseUrl}/f/${bundle.funnel.slug}/thank-you`;

  const results: any[] = [];
  let sent = 0;
  let unconfigured = 0;
  let failed = 0;

  for (const lead of targetLeads) {
    const nextStepIdx = lead.currentSequenceStep || 0;
    const step = sequence.steps[nextStepIdx];
    if (!step || !step.enabled) continue;

    const subj = interpolateTemplate(step.subject, {
      firstName: lead.firstName,
      lastName: lead.lastName,
      company: lead.company,
      leadMagnetUrl,
      thankYouUrl
    });
    const body = interpolateTemplate(step.body, {
      firstName: lead.firstName,
      lastName: lead.lastName,
      company: lead.company,
      leadMagnetUrl,
      thankYouUrl
    });
    const htmlContent = `
      <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#0f172a;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;">
        <p style="font-size:12px;text-transform:uppercase;letter-spacing:0.08em;color:#5555e8;font-weight:700;margin-bottom:8px;">${bundle.funnel.businessName}</p>
        <h2 style="margin:0 0 16px;font-size:20px;">${subj}</h2>
        <div style="white-space:pre-line;line-height:1.65;font-size:15px;color:#334155;">${body}</div>
        <div style="margin-top:24px;">
          <a href="${thankYouUrl}" style="display:inline-block;padding:12px 20px;background:${bundle.funnel.brandColors?.primary || '#5555e8'};color:#ffffff;text-decoration:none;border-radius:8px;font-weight:700;">${step.ctaText || 'Continue'}</a>
        </div>
      </div>
    `;

    const res = await sendFunnelEmail({
      userId: bundle.funnel.userId,
      funnelId: bundle.funnel.id,
      leadId: lead.id,
      to: lead.email,
      subject: subj,
      htmlContent,
      textContent: body,
      fromName: bundle.funnel.businessName
    });

    if (res.success) {
      sent += 1;
      lead.currentSequenceStep = nextStepIdx + 1;
      lead.stage = "nurturing";
      lead.welcomeEmailStatus = nextStepIdx === 0 ? "sent" : lead.welcomeEmailStatus;
      lead.updatedAt = new Date().toISOString();
      bundle.analyticsEvents.push({
        id: `evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        funnelId: bundle.funnel.id,
        userId: bundle.funnel.userId,
        leadId: lead.id,
        eventType: "email_sent",
        pageSlug: bundle.funnel.slug,
        utmSource: lead.utmSource,
        createdAt: new Date().toISOString()
      });
    } else if (res.status === "unconfigured") {
      unconfigured += 1;
    } else {
      failed += 1;
    }

    results.push({
      leadId: lead.id,
      email: lead.email,
      stepIndex: nextStepIdx,
      status: res.status,
      error: res.error
    });
  }

  bundle.analyticsSummary = computeAnalyticsSummary(bundle);
  persistStore();

  return {
    executed: results.length,
    sent,
    unconfigured,
    failed,
    results
  };
}

export function renderLeadMagnetWorkbookHtml(bundle: FunnelBundle): string {
  const { leadMagnet, funnel } = bundle;
  const primary = funnel.brandColors?.primary || "#5555E8";
  const esc = (s: string) =>
    String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

  const chaptersHtml = (leadMagnet.content?.chapters || [])
    .map(
      (ch, idx) => `
      <section style="margin-top:28px;padding:22px;border:1px solid #e2e8f0;border-radius:12px;background:#f8fafc;">
        <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${primary};margin-bottom:6px;">Chapter ${idx + 1}</div>
        <h2 style="margin:0 0 10px;font-size:20px;color:#0f172a;">${esc(ch.title)}</h2>
        <p style="margin:0 0 14px;line-height:1.65;color:#334155;">${esc(ch.summary)}</p>
        <div style="font-size:13px;font-weight:700;color:#0f172a;margin-bottom:8px;">Action Steps:</div>
        <ul style="margin:0;padding-left:20px;color:#334155;line-height:1.6;">
          ${(ch.actionSteps || []).map((st) => `<li style="margin-bottom:4px;">${esc(st)}</li>`).join("")}
        </ul>
      </section>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(leadMagnet.title)} — ${esc(funnel.businessName)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, sans-serif; background:#f1f5f9; color:#0f172a; margin:0; padding:32px 16px; }
    .sheet { max-width:780px; margin:0 auto; background:#ffffff; border-radius:18px; padding:42px; box-shadow:0 10px 30px rgba(15,23,42,0.08); }
    .print-btn { display:inline-block; margin-bottom:20px; padding:10px 18px; background:${primary}; color:#fff; border:none; border-radius:8px; font-weight:700; cursor:pointer; font-size:13px; }
    @media print { .print-btn { display:none; } body { background:#fff; padding:0; } .sheet { box-shadow:none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
    <div style="font-size:12px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:${primary};margin-bottom:8px;">${esc(funnel.businessName)} • ${esc(leadMagnet.format)}</div>
    <h1 style="font-size:32px;line-height:1.15;margin:0 0 10px;color:#0f172a;">${esc(leadMagnet.title)}</h1>
    <p style="font-size:16px;color:#475569;margin:0 0 24px;line-height:1.6;">${esc(leadMagnet.subtitle || "")}</p>
    <div style="padding:18px 20px;border-left:4px solid ${primary};background:#f8fafc;border-radius:0 10px 10px 0;margin-bottom:24px;">
      <strong style="display:block;margin-bottom:6px;">Executive Overview</strong>
      <p style="margin:0;color:#334155;line-height:1.65;">${esc(leadMagnet.content?.overview || "")}</p>
    </div>
    <h3 style="font-size:16px;margin:20px 0 10px;">Key Takeaways</h3>
    <ul style="line-height:1.7;color:#334155;">
      ${(leadMagnet.content?.keyTakeaways || []).map((k) => `<li>${esc(k)}</li>`).join("")}
    </ul>
    ${chaptersHtml}
    <section style="margin-top:28px;padding:22px;border:2px dashed ${primary};border-radius:12px;">
      <h3 style="margin:0 0 12px;font-size:17px;">Implementation Checklist</h3>
      ${(leadMagnet.content?.checklistItems || [])
        .map((item) => `<div style="margin-bottom:8px;color:#1e293b;">&#9744; ${esc(item)}</div>`)
        .join("")}
    </section>
    <footer style="margin-top:32px;padding-top:18px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
      Published by ${esc(funnel.businessName)} • ${esc(funnel.coreOffer || "")}
    </footer>
  </div>
</body>
</html>`;
}

export async function generateFunnelStageWithAI(params: {
  stage: "traffic_strategy" | "lead_magnet" | "landing_page" | "thank_you_page" | "email_sequence";
  businessName: string;
  industry: string;
  targetAudience: string;
  coreOffer: string;
  painPoint: string;
  pricePoint?: string;
  currentPromptNote?: string;
}) {
  if (!hasOpenAIApiKey()) {
    return {
      aiMode: "unconfigured" as const,
      warning:
        "OPENAI_API_KEY is not configured in server environment variables. Returned structured template suggestions tailored to your Business Foundation inputs instead.",
      data: null
    };
  }

  try {
    const contextPrompt = `Business Name: ${params.businessName}
Industry: ${params.industry}
Target Audience (ICP): ${params.targetAudience}
Core Paid Offer: ${params.coreOffer} (${params.pricePoint || "premium offer"})
Primary Pain Point: ${params.painPoint}
Additional Direction: ${params.currentPromptNote || "Make it direct-response, clear, specific, and high-converting for B2B/modern buyers."}`;

    if (params.stage === "traffic_strategy") {
      const data = await generateOpenAIJson({
        systemInstruction: "You are a senior growth strategist. Return concise, practical JSON only.",
        model: "gpt-4o-mini",
        temperature: 0.65,
        prompt: `Generate a focused lead generation traffic & audience strategy:\n${contextPrompt}\n\nReturn ONLY valid JSON matching:\n${JSON.stringify({
          idealCustomerProfile: "string",
          corePainPoint: "string",
          desiredOutcome: "string",
          positioningHook: "string",
          utmSource: "string",
          utmMedium: "string",
          utmCampaign: "string",
          channels: [{ channel: "string", role: "string", targetAudienceSegment: "string", adHook: "string", primaryCta: "string", estimatedCpl: "string" }]
        })}`
      });
      return { aiMode: "openai" as const, data };
    }

    if (params.stage === "lead_magnet") {
      const data = await generateOpenAIJson({
        systemInstruction: "You are a direct-response product marketer creating an actionable lead magnet workbook. Return valid JSON only.",
        model: "gpt-4o-mini",
        temperature: 0.65,
        prompt: `Generate a high-value lead magnet resource workbook:\n${contextPrompt}\n\nReturn ONLY valid JSON matching:\n${JSON.stringify({
          title: "string",
          subtitle: "string",
          format: "string",
          overview: "string",
          keyTakeaways: ["string"],
          chapters: [{ title: "string", summary: "string", actionSteps: ["string"] }],
          checklistItems: ["string"]
        })}`
      });
      return { aiMode: "openai" as const, data };
    }

    if (params.stage === "landing_page") {
      const data = await generateOpenAIJson({
        systemInstruction: "You are a conversion copywriter creating a distraction-free lead magnet landing page. Return valid JSON only.",
        model: "gpt-4o-mini",
        temperature: 0.65,
        prompt: `Generate high-converting opt-in landing page copy:\n${contextPrompt}\n\nReturn ONLY valid JSON matching:\n${JSON.stringify({
          badgeText: "string",
          headline: "string",
          subheadline: "string",
          heroCtaText: "string",
          bulletBenefits: ["string"],
          painPointsTitle: "string",
          painPoints: ["string"],
          trustSignals: ["string"],
          faqItems: [{ question: "string", answer: "string" }]
        })}`
      });
      return { aiMode: "openai" as const, data };
    }

    if (params.stage === "thank_you_page") {
      const data = await generateOpenAIJson({
        systemInstruction: "You are a funnel conversion strategist creating a post-opt-in Thank You delivery & next-step offer page. Return valid JSON only.",
        model: "gpt-4o-mini",
        temperature: 0.65,
        prompt: `Generate a Thank You & next-step conversion offer page:\n${contextPrompt}\n\nReturn ONLY valid JSON matching:\n${JSON.stringify({
          badgeText: "string",
          headline: "string",
          subheadline: "string",
          deliveryInstructions: "string",
          downloadButtonText: "string",
          nextStepTitle: "string",
          nextStepDescription: "string",
          nextStepOfferName: "string",
          nextStepCtaText: "string"
        })}`
      });
      return { aiMode: "openai" as const, data };
    }

    const data = await generateOpenAIJson({
      systemInstruction:
        "You are a lifecycle email marketer. Keep placeholders {{first_name}}, {{company}}, {{lead_magnet_url}}, {{thank_you_url}}. Return valid JSON only.",
      model: "gpt-4o-mini",
      temperature: 0.65,
      prompt: `Generate a 3-step automated email nurturing sequence (Day 0 immediate lead magnet delivery, Day 2 value & case insight, Day 5 core offer conversion invitation). Keep placeholders {{first_name}}, {{company}}, {{lead_magnet_url}}, {{thank_you_url}} intact:\n${contextPrompt}\n\nReturn ONLY valid JSON matching:\n${JSON.stringify({
        steps: [{ dayOffset: 0, subject: "string", previewText: "string", body: "string", ctaText: "string" }]
      })}`
    });
    return { aiMode: "openai" as const, data };
  } catch (err: any) {
    return {
      aiMode: "error" as const,
      warning: `OpenAI call failed (${err?.message || "unknown error"}). Existing editable content preserved.`,
      data: null
    };
  }
}
