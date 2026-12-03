import { Router } from "express";
import { z } from "zod";
import { getEmailDispatchLogs, getEmailProviderStatus, sendFunnelEmail } from "../emailService";
import {
  deleteWebinarById,
  dispatchFollowUpGroup,
  dispatchWebinarReminderStep,
  duplicateWebinarById,
  generateWebinarIcsFile,
  generateWebinarWithAI,
  getConfirmationAccessPayload,
  getPublicWebinarBySlug,
  getWebinarBundleById,
  getWebinarPlatformsStatus,
  importAttendanceCsv,
  listWebinarsForUser,
  processPublicWebinarRegistration,
  recordPublicWebinarEvent,
  recordWebinarConversion,
  renderPresentationHtmlDeck,
  renderPresentationMarkdown,
  syncWebinarBundle,
  unsubscribeRegistrant,
  updateRegistrantAttendance
} from "../webinarService";

const TrackWebinarEventSchema = z.object({
  eventType: z.enum([
    "registration_page_view",
    "form_start",
    "registration_submit",
    "confirmation_view",
    "add_to_calendar",
    "join_click",
    "replay_view",
    "offer_cta_click",
    "email_sent",
    "conversion"
  ]),
  registrationId: z.string().max(128).optional(),
  utmSource: z.string().max(160).optional(),
  utmMedium: z.string().max(160).optional(),
  utmCampaign: z.string().max(160).optional(),
  preview: z.boolean().optional()
});

const PublicRegisterSchema = z.object({
  firstName: z.string().trim().min(1, "Full name is required").max(120),
  lastName: z.string().trim().max(120).optional(),
  email: z.string().trim().email("Valid email address is required").max(254),
  phone: z.string().trim().max(40).optional(),
  company: z.string().trim().max(160).optional(),
  timezone: z.string().trim().max(80).optional(),
  customAnswers: z.record(z.string()).optional(),
  utmSource: z.string().max(160).optional(),
  utmMedium: z.string().max(160).optional(),
  utmCampaign: z.string().max(160).optional(),
  preview: z.boolean().optional()
});

const WebinarConversionSchema = z.object({
  registrationId: z.string().max(128).optional(),
  registrantEmail: z.string().email().max(254).optional(),
  offerName: z.string().trim().min(1, "Offer name is required").max(200),
  eventType: z.enum(["sale", "booking", "enquiry", "cta_click"]).default("cta_click"),
  verifiedPurchase: z.boolean().default(false),
  amount: z.coerce.number().min(0).max(10000000).default(0),
  currency: z.string().max(10).default("USD"),
  utmSource: z.string().max(160).optional(),
  recordedBy: z.enum(["visitor", "owner"]).default("owner")
});

function getRequestBaseUrl(req: any): string {
  const proto = req.headers["x-forwarded-proto"] || req.protocol || "http";
  const host = req.headers["x-forwarded-host"] || req.get("host") || "localhost:3000";
  return `${proto}://${host}`;
}

export function createWebinarRouter() {
  const router = Router();

  // ---------------- PLATFORM & PROVIDER STATUS ----------------
  router.get("/platforms/status", (_req, res) => {
    res.json({ success: true, ...getWebinarPlatformsStatus() });
  });

  // ---------------- OWNER WEBINAR MANAGEMENT ----------------
  router.get("/user/:userId", (req, res) => {
    const bundles = listWebinarsForUser(req.params.userId);
    res.json({ success: true, bundles });
  });

  router.post("/sync", (req, res) => {
    try {
      const bundle = req.body?.bundle;
      if (!bundle?.webinar?.id || !bundle?.webinar?.slug || !bundle?.webinar?.userId) {
        return res.status(400).json({ success: false, error: "Invalid webinar bundle payload." });
      }
      const saved = syncWebinarBundle(bundle);
      res.json({ success: true, bundle: saved });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Failed syncing webinar bundle." });
    }
  });

  router.get("/:webinarId/state", (req, res) => {
    const dateFrom = typeof req.query.from === "string" ? req.query.from : undefined;
    const dateTo = typeof req.query.to === "string" ? req.query.to : undefined;
    const bundle = getWebinarBundleById(req.params.webinarId, dateFrom, dateTo);
    if (!bundle) {
      return res.status(404).json({ success: false, error: "Webinar not found." });
    }
    const dispatchLogs = getEmailDispatchLogs(bundle.webinar.userId).filter(
      (l) => !l.funnelId || l.funnelId === bundle.webinar.id
    );
    res.json({
      success: true,
      bundle,
      dispatchLogs,
      providerStatus: getEmailProviderStatus(bundle.webinar.userId)
    });
  });

  router.post("/:webinarId/duplicate", (req, res) => {
    const duplicated = duplicateWebinarById(req.params.webinarId);
    if (!duplicated) {
      return res.status(404).json({ success: false, error: "Webinar not found." });
    }
    res.json({ success: true, bundle: duplicated });
  });

  router.delete("/:webinarId", (req, res) => {
    const deleted = deleteWebinarById(req.params.webinarId);
    res.json({ success: true, deleted });
  });

  // ---------------- ATTENDANCE & ENGAGEMENT ----------------
  router.post("/:webinarId/registrations/:regId/attendance", (req, res) => {
    const { attendanceStatus, durationMin, joinedAt, leftAt, notes } = req.body || {};
    if (!["registered", "attended", "did_not_attend", "watched_recording", "converted"].includes(attendanceStatus)) {
      return res.status(400).json({ success: false, error: "Invalid attendanceStatus." });
    }
    const updated = updateRegistrantAttendance({
      webinarId: req.params.webinarId,
      registrationId: req.params.regId,
      attendanceStatus,
      durationMin: durationMin !== undefined ? Number(durationMin) : undefined,
      joinedAt,
      leftAt,
      notes
    });
    if (!updated) {
      return res.status(404).json({ success: false, error: "Webinar or registration not found." });
    }
    const bundle = getWebinarBundleById(req.params.webinarId);
    res.json({ success: true, registration: updated, analyticsSummary: bundle?.analyticsSummary });
  });

  router.post("/:webinarId/attendance/import-csv", (req, res) => {
    try {
      const { csvText, defaultDurationMin } = req.body || {};
      if (!csvText || typeof csvText !== "string") {
        return res.status(400).json({ success: false, error: "CSV attendance text is required." });
      }
      const result = importAttendanceCsv({
        webinarId: req.params.webinarId,
        csvText,
        defaultDurationMin: defaultDurationMin !== undefined ? Number(defaultDurationMin) : undefined
      });
      const bundle = getWebinarBundleById(req.params.webinarId);
      res.json({ success: true, ...result, analyticsSummary: bundle?.analyticsSummary });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || "Failed importing attendance CSV." });
    }
  });

  router.post("/:webinarId/webhooks/attendance", (req, res) => {
    const bundle = getWebinarBundleById(req.params.webinarId);
    if (!bundle) return res.status(404).json({ success: false, error: "Webinar not found." });
    const configuredSecret = bundle.webinar.platformConfig.webhookSecret?.trim();
    if (configuredSecret) {
      const provided = req.headers["x-webinar-secret"] || req.body?.secret;
      if (provided !== configuredSecret) {
        return res.status(403).json({ success: false, error: "Invalid webhook secret." });
      }
    }
    const { email, attendanceStatus = "attended", durationMin, joinedAt, leftAt } = req.body || {};
    if (!email || typeof email !== "string") {
      return res.status(400).json({ success: false, error: "Registrant email is required." });
    }
    const reg = (bundle.registrations || []).find(
      (r) => r.email.trim().toLowerCase() === email.trim().toLowerCase()
    );
    if (!reg) {
      return res.status(404).json({ success: false, error: "No matching registrant for that email." });
    }
    const updated = updateRegistrantAttendance({
      webinarId: bundle.webinar.id,
      registrationId: reg.id,
      attendanceStatus,
      durationMin: durationMin !== undefined ? Number(durationMin) : undefined,
      joinedAt,
      leftAt,
      notes: "Updated via inbound attendance webhook"
    });
    res.json({ success: true, registration: updated });
  });

  // ---------------- REMINDERS & POST-WEBINAR FOLLOW-UP DISPATCH ----------------
  router.post("/:webinarId/emails/dispatch-reminders", async (req, res) => {
    try {
      const { stepKey, onlyDue = false } = req.body || {};
      const result = await dispatchWebinarReminderStep({
        webinarId: req.params.webinarId,
        baseUrl: getRequestBaseUrl(req),
        stepKey,
        onlyDue: Boolean(onlyDue)
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(404).json({ success: false, error: err?.message || "Failed dispatching webinar reminders." });
    }
  });

  router.post("/:webinarId/emails/dispatch-followup", async (req, res) => {
    try {
      const { groupKey } = req.body || {};
      if (
        !["group_a_attended", "group_b_no_show", "group_c_attended_not_converted", "group_d_converted"].includes(
          groupKey
        )
      ) {
        return res.status(400).json({ success: false, error: "Invalid follow-up group key." });
      }
      const result = await dispatchFollowUpGroup({
        webinarId: req.params.webinarId,
        baseUrl: getRequestBaseUrl(req),
        groupKey
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || "Failed dispatching follow-up emails." });
    }
  });

  router.post("/:webinarId/emails/send-test", async (req, res) => {
    const bundle = getWebinarBundleById(req.params.webinarId);
    if (!bundle) return res.status(404).json({ success: false, error: "Webinar not found." });
    const { to, subject, body } = req.body || {};
    if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      return res.status(400).json({ success: false, error: "Valid recipient email is required." });
    }
    const dispatch = await sendFunnelEmail({
      userId: bundle.webinar.userId,
      funnelId: bundle.webinar.id,
      to,
      subject: subject || `[Test] ${bundle.webinar.title}`,
      htmlContent: `<div style="font-family:Inter,Arial,sans-serif;padding:24px;"><p style="white-space:pre-line;">${body || "Test email from NovaContentAI Webinar Funnel Builder."}</p></div>`,
      fromName: bundle.webinar.businessName
    });
    if (!dispatch.success) {
      return res.status(dispatch.status === "unconfigured" ? 412 : 500).json(dispatch);
    }
    res.json(dispatch);
  });

  // ---------------- CONVERSIONS (OWNER RECORDING) ----------------
  router.post("/:webinarId/conversions/record", (req, res) => {
    const parsed = WebinarConversionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: parsed.error.errors[0]?.message || "Invalid conversion payload."
      });
    }
    try {
      const result = recordWebinarConversion({
        webinarId: req.params.webinarId,
        registrationId: parsed.data.registrationId,
        registrantEmail: parsed.data.registrantEmail,
        offerName: parsed.data.offerName,
        eventType: parsed.data.eventType,
        verifiedPurchase: parsed.data.verifiedPurchase,
        amount: parsed.data.amount,
        currency: parsed.data.currency,
        utmSource: parsed.data.utmSource,
        recordedBy: parsed.data.recordedBy
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(404).json({ success: false, error: err?.message || "Failed recording conversion." });
    }
  });

  // ---------------- EXPORTS (.ICS & SLIDE DECK) ----------------
  router.get("/:webinarId/calendar.ics", (req, res) => {
    const bundle = getWebinarBundleById(req.params.webinarId);
    if (!bundle) return res.status(404).send("Webinar not found.");
    const ics = generateWebinarIcsFile(bundle);
    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${bundle.webinar.slug}.ics"`);
    res.send(ics);
  });

  router.get("/:webinarId/presentation/export", (req, res) => {
    const bundle = getWebinarBundleById(req.params.webinarId);
    if (!bundle) return res.status(404).send("Webinar presentation not found.");
    const format = req.query.format === "html" ? "html" : "md";
    if (format === "html") {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${bundle.webinar.slug}-slides.html"`);
      return res.send(renderPresentationHtmlDeck(bundle));
    }
    res.setHeader("Content-Type", "text/markdown; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${bundle.webinar.slug}-deck.md"`);
    return res.send(renderPresentationMarkdown(bundle));
  });

  // ---------------- UNSUBSCRIBE ENDPOINT ----------------
  router.get("/unsubscribe", (req, res) => {
    const webinarId = String(req.query.webinarId || "");
    const regId = String(req.query.regId || "");
    const ok = webinarId && regId ? unsubscribeRegistrant(webinarId, regId) : false;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(
      `<!DOCTYPE html><html><body style="font-family:Inter,sans-serif;max-width:480px;margin:80px auto;padding:24px;border:1px solid #e5e7eb;border-radius:16px;">
        <h2 style="margin-top:0;">${ok ? "You have been unsubscribed" : "Unsubscribe link expired"}</h2>
        <p style="color:#4b5563;">${ok ? "You will no longer receive automated reminders or follow-up emails for this webinar." : "Could not locate that registration record."}</p>
      </body></html>`
    );
  });

  // ---------------- PUBLIC VISITOR ROUTES ----------------
  router.get("/public/:slug", (req, res) => {
    const allowPreview = req.query.preview === "true";
    const pub = getPublicWebinarBySlug(req.params.slug, allowPreview);
    if (!pub) {
      return res.status(404).json({
        success: false,
        error: "Webinar page not found or not currently published."
      });
    }
    res.json({ success: true, publicWebinar: pub });
  });

  router.get("/public/:slug/confirmation-access", (req, res) => {
    const allowPreview = req.query.preview === "true";
    const regId = typeof req.query.regId === "string" ? req.query.regId : undefined;
    const access = getConfirmationAccessPayload(req.params.slug, regId, allowPreview);
    if (!access) {
      return res.status(404).json({ success: false, error: "Confirmation access details unavailable." });
    }
    res.json({ success: true, access });
  });

  router.get("/public/:slug/calendar.ics", (req, res) => {
    const allowPreview = req.query.preview === "true";
    const pub = getPublicWebinarBySlug(req.params.slug, allowPreview);
    if (!pub) return res.status(404).send("Webinar not found.");
    const bundle = getWebinarBundleById(pub.webinarId);
    if (!bundle) return res.status(404).send("Webinar not found.");
    const ics = generateWebinarIcsFile(bundle);
    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${bundle.webinar.slug}.ics"`);
    res.send(ics);
  });

  router.post("/public/:slug/track", (req, res) => {
    const parsed = TrackWebinarEventSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: "Invalid webinar analytics event." });
    }
    const ev = recordPublicWebinarEvent(
      req.params.slug,
      {
        eventType: parsed.data.eventType,
        registrationId: parsed.data.registrationId,
        utmSource: parsed.data.utmSource,
        utmMedium: parsed.data.utmMedium,
        utmCampaign: parsed.data.utmCampaign
      },
      Boolean(parsed.data.preview)
    );
    if (!ev) {
      return res.status(404).json({ success: false, error: "Published webinar not found." });
    }
    res.json({ success: true, event: ev });
  });

  router.post("/public/:slug/register", async (req, res) => {
    const parsed = PublicRegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: parsed.error.errors[0]?.message || "Invalid registration details."
      });
    }
    try {
      const result = await processPublicWebinarRegistration({
        slug: req.params.slug,
        baseUrl: getRequestBaseUrl(req),
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName,
        email: parsed.data.email,
        phone: parsed.data.phone,
        company: parsed.data.company,
        timezone: parsed.data.timezone,
        customAnswers: parsed.data.customAnswers,
        utmSource: parsed.data.utmSource,
        utmMedium: parsed.data.utmMedium,
        utmCampaign: parsed.data.utmCampaign,
        allowDraftPreview: Boolean(parsed.data.preview)
      });
      if (result.duplicate) {
        return res.status(409).json({ success: false, ...result });
      }
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || "Failed completing webinar registration." });
    }
  });

  router.post("/public/:slug/conversion", (req, res) => {
    const pub = getPublicWebinarBySlug(req.params.slug, Boolean(req.body?.preview));
    if (!pub) {
      return res.status(404).json({ success: false, error: "Published webinar not found." });
    }
    const parsed = WebinarConversionSchema.safeParse({
      ...req.body,
      recordedBy: "visitor",
      verifiedPurchase: false
    });
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: parsed.error.errors[0]?.message || "Invalid offer event."
      });
    }
    try {
      const result = recordWebinarConversion({
        webinarId: pub.webinarId,
        registrationId: parsed.data.registrationId,
        registrantEmail: parsed.data.registrantEmail,
        offerName: parsed.data.offerName,
        eventType: parsed.data.eventType === "sale" ? "cta_click" : parsed.data.eventType,
        verifiedPurchase: false,
        amount: 0,
        currency: parsed.data.currency,
        utmSource: parsed.data.utmSource,
        recordedBy: "visitor"
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || "Failed recording visitor action." });
    }
  });

  // ---------------- SERVER-SIDE AI WEBINAR GENERATORS ----------------
  router.post("/ai/generate", async (req, res) => {
    const {
      mode = "strategy",
      businessName = "NovaContentAI",
      industry = "Digital Services",
      targetAudience = "Business Founders",
      coreOffer = "Flagship Service",
      painPoint = "Fragmented conversion systems",
      presenterName = "Lead Strategist",
      pricePoint = "$497",
      businessPrompt = "",
      sectionLabel = "",
      sectionType = ""
    } = req.body || {};

    if (
      !["strategy", "registration_page", "presentation", "presentation_section", "emails", "full_funnel"].includes(
        mode
      )
    ) {
      return res.status(400).json({ success: false, error: "Unsupported AI webinar generation mode." });
    }

    const result = await generateWebinarWithAI({
      mode,
      businessName,
      industry,
      targetAudience,
      coreOffer,
      painPoint,
      presenterName,
      pricePoint,
      businessPrompt,
      sectionLabel,
      sectionType
    });

    res.json({ success: true, ...result });
  });

  return router;
}
