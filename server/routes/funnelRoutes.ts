import { Router } from "express";
import { z } from "zod";
import {
  getEmailConfig,
  getEmailDispatchLogs,
  getEmailProviderStatus,
  saveEmailConfig,
  sendFunnelEmail,
  testSmtpConnection
} from "../emailService";
import {
  deleteFunnelById,
  executeDueSequenceSteps,
  generateFunnelStageWithAI,
  getFunnelBundleById,
  getPublicFunnelBySlug,
  listFunnelsForUser,
  processPublicLeadSubmission,
  recordFunnelConversion,
  recordPublicAnalyticsEvent,
  renderLeadMagnetWorkbookHtml,
  syncFunnelBundle
} from "../funnelService";

const TrackEventSchema = z.object({
  eventType: z.enum([
    "page_view",
    "form_start",
    "form_submit",
    "lead_magnet_download",
    "thank_you_view",
    "cta_click"
  ]),
  leadId: z.string().max(128).optional(),
  utmSource: z.string().max(160).optional(),
  utmMedium: z.string().max(160).optional(),
  utmCampaign: z.string().max(160).optional(),
  preview: z.boolean().optional()
});

const PublicSubmitSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(120),
  lastName: z.string().trim().max(120).optional(),
  email: z.string().trim().email("Valid email address is required").max(254),
  phone: z.string().trim().max(40).optional(),
  company: z.string().trim().max(160).optional(),
  answers: z.record(z.string()).optional(),
  utmSource: z.string().max(160).optional(),
  utmMedium: z.string().max(160).optional(),
  utmCampaign: z.string().max(160).optional(),
  preview: z.boolean().optional()
});

const ConversionSchema = z.object({
  leadId: z.string().max(128).optional(),
  leadEmail: z.string().email().max(254).optional(),
  offerName: z.string().trim().min(1, "Offer name is required").max(200),
  eventType: z.enum(["sale", "booking", "upsell"]).default("sale"),
  amount: z.coerce.number().min(0).max(10000000),
  currency: z.string().max(10).default("USD"),
  utmSource: z.string().max(160).optional(),
  recordedBy: z.enum(["visitor", "owner"]).default("owner")
});

function getRequestBaseUrl(req: any): string {
  const proto = req.headers["x-forwarded-proto"] || req.protocol || "http";
  const host = req.headers["x-forwarded-host"] || req.get("host") || "localhost:3000";
  return `${proto}://${host}`;
}

export function createFunnelRouter() {
  const router = Router();

  // ---------------- EMAIL PROVIDER CONFIGURATION ----------------
  router.get("/email-provider/status", (req, res) => {
    const userId = String(req.query.userId || "default");
    const status = getEmailProviderStatus(userId);
    const logs = getEmailDispatchLogs(userId);
    const cfg = getEmailConfig(userId);
    res.json({
      success: true,
      status,
      logs,
      smtpSummary: {
        host: cfg?.smtpConfig?.host || "",
        port: cfg?.smtpConfig?.port || 587,
        secure: Boolean(cfg?.smtpConfig?.secure),
        user: cfg?.smtpConfig?.user || "",
        fromEmail: cfg?.smtpConfig?.fromEmail || "",
        fromName: cfg?.smtpConfig?.fromName || "NovaContentAI Growth",
        hasPassword: Boolean(cfg?.smtpConfig?.pass)
      }
    });
  });

  router.post("/email-provider/config", (req, res) => {
    const { userId = "default", host, port, secure, user, pass, fromEmail, fromName } = req.body || {};
    if (!host || !user) {
      return res.status(400).json({ success: false, error: "SMTP host and username are required." });
    }
    const existing = getEmailConfig(userId);
    const updated = saveEmailConfig(userId, {
      provider: "smtp",
      isEnabled: true,
      smtpConfig: {
        host: String(host).trim(),
        port: Number(port) || 587,
        secure: Boolean(secure ?? Number(port) === 465),
        user: String(user).trim(),
        pass: pass !== undefined && pass !== "" ? String(pass) : existing?.smtpConfig?.pass || "",
        fromEmail: String(fromEmail || user).trim(),
        fromName: String(fromName || "NovaContentAI Growth").trim()
      }
    });
    res.json({
      success: true,
      status: getEmailProviderStatus(userId),
      smtpSummary: {
        host: updated.smtpConfig.host,
        port: updated.smtpConfig.port,
        secure: updated.smtpConfig.secure,
        user: updated.smtpConfig.user,
        fromEmail: updated.smtpConfig.fromEmail,
        fromName: updated.smtpConfig.fromName,
        hasPassword: Boolean(updated.smtpConfig.pass)
      }
    });
  });

  router.post("/email-provider/verify", async (req, res) => {
    const { userId = "default", host, port, secure, user, pass } = req.body || {};
    const existing = getEmailConfig(userId)?.smtpConfig || {};
    const cfg = {
      host: host || existing.host,
      port: port || existing.port,
      secure: secure ?? existing.secure,
      user: user || existing.user,
      pass: pass || existing.pass
    };
    const result = await testSmtpConnection(cfg);
    if (!result.success) {
      return res.status(400).json(result);
    }
    res.json(result);
  });

  router.post("/email-provider/send-test", async (req, res) => {
    const { userId = "default", to, businessName = "NovaContentAI" } = req.body || {};
    if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      return res.status(400).json({ success: false, error: "Valid recipient email is required." });
    }
    const result = await sendFunnelEmail({
      userId,
      to,
      subject: `${businessName} — Live Funnel Email Delivery Test`,
      htmlContent: `<p>Your automated email nurturing pipeline for <strong>${businessName}</strong> is connected and delivering real emails.</p>`,
      fromName: businessName
    });
    if (!result.success) {
      return res.status(result.status === "unconfigured" ? 412 : 500).json(result);
    }
    res.json(result);
  });

  // ---------------- OWNER FUNNEL MANAGEMENT ----------------
  router.get("/user/:userId", (req, res) => {
    const bundles = listFunnelsForUser(req.params.userId);
    res.json({ success: true, bundles });
  });

  router.post("/sync", (req, res) => {
    try {
      const bundle = req.body?.bundle;
      if (!bundle?.funnel?.id || !bundle?.funnel?.slug || !bundle?.funnel?.userId) {
        return res.status(400).json({ success: false, error: "Invalid funnel bundle payload." });
      }
      const saved = syncFunnelBundle(bundle);
      res.json({ success: true, bundle: saved });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Failed syncing funnel bundle." });
    }
  });

  router.get("/:funnelId/state", (req, res) => {
    const bundle = getFunnelBundleById(req.params.funnelId);
    if (!bundle) {
      return res.status(404).json({ success: false, error: "Funnel not found on backend store." });
    }
    const dispatchLogs = getEmailDispatchLogs(bundle.funnel.userId).filter(
      (l) => !l.funnelId || l.funnelId === bundle.funnel.id
    );
    res.json({ success: true, bundle: { ...bundle, dispatchLogs } });
  });

  router.delete("/:funnelId", (req, res) => {
    const deleted = deleteFunnelById(req.params.funnelId);
    res.json({ success: true, deleted });
  });

  router.post("/:funnelId/leads/:leadId/stage", (req, res) => {
    const bundle = getFunnelBundleById(req.params.funnelId);
    if (!bundle) return res.status(404).json({ success: false, error: "Funnel not found." });
    const stage = req.body?.stage;
    if (!["new", "nurturing", "qualified", "converted", "lost"].includes(stage)) {
      return res.status(400).json({ success: false, error: "Invalid lead stage." });
    }
    const lead = bundle.leads.find((l) => l.id === req.params.leadId);
    if (!lead) return res.status(404).json({ success: false, error: "Lead not found." });
    lead.stage = stage;
    lead.updatedAt = new Date().toISOString();
    syncFunnelBundle(bundle);
    res.json({ success: true, lead });
  });

  router.post("/:funnelId/conversions/record", (req, res) => {
    const parsed = ConversionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.errors[0]?.message || "Invalid conversion input" });
    }
    try {
      const result = recordFunnelConversion({
        funnelId: req.params.funnelId,
        leadId: parsed.data.leadId,
        leadEmail: parsed.data.leadEmail,
        offerName: parsed.data.offerName,
        eventType: parsed.data.eventType,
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

  router.post("/:funnelId/sequences/execute-due", async (req, res) => {
    try {
      const result = await executeDueSequenceSteps({
        funnelId: req.params.funnelId,
        baseUrl: getRequestBaseUrl(req),
        leadId: req.body?.leadId
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(404).json({ success: false, error: err?.message || "Failed executing email sequence." });
    }
  });

  // ---------------- PUBLIC VISITOR FUNNEL ROUTES ----------------
  router.get("/public/:slug", (req, res) => {
    const allowPreview = req.query.preview === "true";
    const pub = getPublicFunnelBySlug(req.params.slug, allowPreview);
    if (!pub) {
      return res.status(404).json({
        success: false,
        error: "Funnel not found or not currently published."
      });
    }
    res.json({ success: true, publicFunnel: pub });
  });

  router.post("/public/:slug/track", (req, res) => {
    const parsed = TrackEventSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: "Invalid analytics event payload." });
    }
    const ev = recordPublicAnalyticsEvent(
      req.params.slug,
      {
        eventType: parsed.data.eventType!,
        leadId: parsed.data.leadId,
        utmSource: parsed.data.utmSource,
        utmMedium: parsed.data.utmMedium,
        utmCampaign: parsed.data.utmCampaign
      },
      Boolean(parsed.data.preview)
    );
    if (!ev) {
      return res.status(404).json({ success: false, error: "Published funnel not found." });
    }
    res.json({ success: true, event: ev });
  });

  router.post("/public/:slug/submit", async (req, res) => {
    const parsed = PublicSubmitSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: parsed.error.errors[0]?.message || "Invalid form submission."
      });
    }
    try {
      const result = await processPublicLeadSubmission({
        slug: req.params.slug,
        baseUrl: getRequestBaseUrl(req),
        firstName: parsed.data.firstName,
        lastName: parsed.data.lastName,
        email: parsed.data.email,
        phone: parsed.data.phone,
        company: parsed.data.company,
        answers: parsed.data.answers,
        utmSource: parsed.data.utmSource,
        utmMedium: parsed.data.utmMedium,
        utmCampaign: parsed.data.utmCampaign,
        allowDraftPreview: Boolean(parsed.data.preview)
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || "Failed processing lead capture submission." });
    }
  });

  router.post("/public/:slug/conversion", (req, res) => {
    const pub = getPublicFunnelBySlug(req.params.slug, Boolean(req.body?.preview));
    if (!pub) {
      return res.status(404).json({ success: false, error: "Published funnel not found." });
    }
    const parsed = ConversionSchema.safeParse({ ...req.body, recordedBy: "visitor" });
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: parsed.error.errors[0]?.message || "Invalid conversion." });
    }
    try {
      const result = recordFunnelConversion({
        funnelId: pub.funnelId,
        leadId: parsed.data.leadId,
        leadEmail: parsed.data.leadEmail,
        offerName: parsed.data.offerName,
        eventType: parsed.data.eventType,
        amount: parsed.data.amount,
        currency: parsed.data.currency,
        utmSource: parsed.data.utmSource,
        recordedBy: "visitor"
      });
      res.json({ success: true, ...result });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err?.message || "Failed recording conversion." });
    }
  });

  // ---------------- LEAD MAGNET WORKBOOK DELIVERY ----------------
  router.get("/download/:funnelId", (req, res) => {
    const bundle = getFunnelBundleById(req.params.funnelId);
    if (!bundle) {
      return res.status(404).send("Lead magnet workbook not found.");
    }
    if (bundle.leadMagnet.deliveryMethod === "external_url" && bundle.leadMagnet.externalUrl) {
      return res.redirect(bundle.leadMagnet.externalUrl);
    }
    const html = renderLeadMagnetWorkbookHtml(bundle);
    const downloadMode = req.query.download === "1";
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    if (downloadMode) {
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${bundle.funnel.slug}-workbook.html"`
      );
    }
    res.send(html);
  });

  // ---------------- SERVER-SIDE AI STAGE GENERATORS ----------------
  router.post("/ai/generate-stage", async (req, res) => {
    const {
      stage,
      businessName = "NovaContentAI",
      industry = "Digital Business",
      targetAudience = "Business Founders",
      coreOffer = "Flagship Service",
      painPoint = "Fragmented growth systems",
      pricePoint = "$497",
      currentPromptNote = ""
    } = req.body || {};

    if (!["traffic_strategy", "lead_magnet", "landing_page", "thank_you_page", "email_sequence"].includes(stage)) {
      return res.status(400).json({ success: false, error: "Unsupported AI funnel stage." });
    }

    const result = await generateFunnelStageWithAI({
      stage,
      businessName,
      industry,
      targetAudience,
      coreOffer,
      painPoint,
      pricePoint,
      currentPromptNote
    });

    res.json({ success: true, ...result });
  });

  return router;
}
