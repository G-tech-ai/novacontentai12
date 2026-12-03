import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/authMiddleware";
import {
  deleteDomainBinding,
  deleteUserSiteLead,
  getDomainPlatformConfig,
  isDomainAllowedForTls,
  listUserSiteLeads,
  listUserSitesAndBindings,
  publishSiteToSubdomain,
  recordPublishedSiteLead,
  registerCustomDomain,
  verifyCustomDomainDns
} from "../domainService";
import type FirebaseFirestore from "firebase-admin/firestore";

const PublishSubdomainSchema = z.object({
  projectId: z.string().min(1).max(128).default("proj_default"),
  siteId: z.string().max(128).optional(),
  businessName: z.string().trim().min(1).max(160),
  subdomainSlug: z.string().trim().min(2).max(64),
  targetType: z
    .enum(["page_architect", "campaign_landing", "funnel", "webinar"])
    .default("page_architect"),
  funnelSlug: z.string().max(128).optional(),
  webhookUrl: z.string().trim().max(500).optional(),
  pages: z
    .array(
      z.object({
        id: z.string().min(1).max(128),
        path: z.string().min(1).max(200),
        title: z.string().max(160).default("Landing Page"),
        html: z.string().min(20).max(1_500_000)
      })
    )
    .min(1)
    .max(25)
});

const PublicLeadSubmissionSchema = z.object({
  siteSlug: z.string().trim().min(2).max(64),
  pagePath: z.string().trim().max(200).optional().default("/"),
  name: z.string().trim().min(1, "Please enter your name.").max(140),
  email: z.string().trim().email("Please enter a valid email address.").max(180),
  phone: z.string().trim().max(48).optional(),
  company: z.string().trim().max(140).optional(),
  note: z.string().trim().max(500).optional()
});

const RegisterCustomDomainSchema = z.object({
  projectId: z.string().min(1).max(128).default("proj_default"),
  siteId: z.string().max(128).optional(),
  businessName: z.string().trim().max(160).optional(),
  subdomainSlug: z.string().trim().max(64).optional(),
  hostname: z.string().trim().min(3).max(253),
  targetType: z
    .enum(["page_architect", "campaign_landing", "funnel", "webinar"])
    .default("page_architect"),
  pages: z
    .array(
      z.object({
        id: z.string().min(1).max(128),
        path: z.string().min(1).max(200),
        title: z.string().max(160).default("Landing Page"),
        html: z.string().min(20).max(1_500_000)
      })
    )
    .max(25)
    .optional()
});

export function createDomainRouter(deps: {
  getDb?: () => FirebaseFirestore.Firestore | undefined;
} = {}) {
  const router = Router();

  // Public non-secret domain hosting configuration
  router.get("/config", (_req, res) => {
    res.json({
      success: true,
      config: getDomainPlatformConfig()
    });
  });

  // On-Demand TLS check endpoint (for Caddy / reverse proxy edge SSL minting)
  router.get("/caddy-ask", (req, res) => {
    const domain = String(req.query.domain || "").trim();
    if (isDomainAllowedForTls(domain)) {
      return res.status(200).send("allowed");
    }
    return res.status(403).send("denied");
  });

  // List authenticated user's published sites & domain bindings
  router.get("/my", requireAuth, (req, res) => {
    const uid = req.auth!.uid;
    const data = listUserSitesAndBindings(uid);
    res.json({
      success: true,
      config: getDomainPlatformConfig(),
      ...data
    });
  });

  // Publish or update a multi-page site onto a *.novacontent.site subdomain + /site/:slug live route
  router.post("/publish-subdomain", requireAuth, async (req, res) => {
    const parsed = PublishSubdomainSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: parsed.error.errors[0]?.message || "Invalid subdomain publishing payload."
      });
    }

    try {
      const normalizedPages = parsed.data.pages.map((p) => ({
        id: p.id,
        path: p.path,
        title: p.title || "Landing Page",
        html: p.html
      }));
      const result = await publishSiteToSubdomain({
        userId: req.auth!.uid,
        projectId: parsed.data.projectId,
        siteId: parsed.data.siteId,
        businessName: parsed.data.businessName,
        subdomainSlug: parsed.data.subdomainSlug,
        targetType: parsed.data.targetType,
        funnelSlug: parsed.data.funnelSlug,
        webhookUrl: parsed.data.webhookUrl,
        pages: normalizedPages,
        db: deps.getDb?.()
      });

      const proto = req.headers["x-forwarded-proto"] || req.protocol || "https";
      const reqHost = req.headers["x-forwarded-host"] || req.get("host") || "";
      const livePreviewUrl = reqHost
        ? `${proto}://${reqHost}${result.livePreviewPath}`
        : result.livePreviewPath;

      return res.json({
        success: true,
        ...result,
        livePreviewUrl
      });
    } catch (err: any) {
      const msg = err?.message || "Failed publishing subdomain.";
      const status = msg.includes("already claimed") ? 409 : 400;
      return res.status(status).json({ success: false, error: msg });
    }
  });

  // Register or update a custom domain (with TXT ownership token + optional Cloudflare Custom Hostname)
  router.post("/custom", requireAuth, async (req, res) => {
    const parsed = RegisterCustomDomainSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: parsed.error.errors[0]?.message || "Invalid custom domain request."
      });
    }

    try {
      const normalizedPages = parsed.data.pages?.map((p) => ({
        id: p.id,
        path: p.path,
        title: p.title || "Landing Page",
        html: p.html
      }));
      const binding = await registerCustomDomain({
        userId: req.auth!.uid,
        projectId: parsed.data.projectId,
        siteId: parsed.data.siteId,
        businessName: parsed.data.businessName,
        subdomainSlug: parsed.data.subdomainSlug,
        hostname: parsed.data.hostname,
        targetType: parsed.data.targetType,
        pages: normalizedPages
      });

      return res.json({
        success: true,
        binding,
        config: getDomainPlatformConfig()
      });
    } catch (err: any) {
      const msg = err?.message || "Failed registering custom domain.";
      const status = msg.includes("already registered") ? 409 : 400;
      return res.status(status).json({ success: false, error: msg });
    }
  });

  // Run real DNS propagation & ownership verification for a custom domain
  router.post("/custom/:bindingId/verify", requireAuth, async (req, res) => {
    try {
      const bindingId = Array.isArray(req.params.bindingId)
        ? req.params.bindingId[0]
        : String(req.params.bindingId || "");
      const binding = await verifyCustomDomainDns({
        userId: req.auth!.uid,
        bindingId,
        fallbackHostHeader: String(req.headers["x-forwarded-host"] || req.get("host") || "")
      });
      return res.json({
        success: true,
        binding
      });
    } catch (err: any) {
      const msg = err?.message || "Failed verifying DNS records.";
      const status = msg.includes("permission") ? 403 : msg.includes("not found") ? 404 : 400;
      return res.status(status).json({ success: false, error: msg });
    }
  });

  // Remove custom domain binding
  router.delete("/custom/:bindingId", requireAuth, async (req, res) => {
    try {
      const bindingId = Array.isArray(req.params.bindingId)
        ? req.params.bindingId[0]
        : String(req.params.bindingId || "");
      const deleted = await deleteDomainBinding({
        userId: req.auth!.uid,
        bindingId
      });
      return res.json({ success: true, deleted });
    } catch (err: any) {
      const msg = err?.message || "Failed removing domain.";
      const status = msg.includes("permission") ? 403 : 400;
      return res.status(status).json({ success: false, error: msg });
    }
  });

  // Public lead capture endpoint for hosted /site/:slug & custom-domain landing pages
  router.post("/public/lead", async (req, res) => {
    const parsed = PublicLeadSubmissionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: parsed.error.errors[0]?.message || "Please provide a valid name and email."
      });
    }

    try {
      const sourceHost = String(req.headers["x-forwarded-host"] || req.get("host") || "");
      const { lead, webhookForwarded } = await recordPublishedSiteLead({
        siteSlug: parsed.data.siteSlug,
        pagePath: parsed.data.pagePath,
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone,
        company: parsed.data.company,
        note: parsed.data.note,
        sourceHost,
        db: deps.getDb?.()
      });
      return res.status(201).json({
        success: true,
        leadId: lead.id,
        webhookForwarded,
        message: "Submission recorded."
      });
    } catch (err: any) {
      const msg = err?.message || "Failed capturing submission.";
      const status = msg.includes("not found") ? 404 : 400;
      return res.status(status).json({ success: false, error: msg });
    }
  });

  // List captured leads for authenticated workspace owner
  router.get("/my/leads", requireAuth, (req, res) => {
    const projectId =
      typeof req.query.projectId === "string" && req.query.projectId.trim()
        ? req.query.projectId.trim()
        : undefined;
    const leads = listUserSiteLeads(req.auth!.uid, projectId);
    res.json({ success: true, leads });
  });

  // Delete a captured lead belonging to authenticated user
  router.delete("/my/leads/:leadId", requireAuth, (req, res) => {
    const leadId = Array.isArray(req.params.leadId)
      ? req.params.leadId[0]
      : String(req.params.leadId || "");
    const deleted = deleteUserSiteLead(req.auth!.uid, leadId);
    res.json({ success: true, deleted });
  });

  return router;
}
