import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/authMiddleware";
import { generateOpenAIJson, mapOpenAIErrorStatus } from "../services/openaiClient";
import { createCampaignStudioRouter } from "./campaignStudioRoutes";

const CAMPAIGN_TEXT_MODEL = "gpt-4o-mini";

const BrandContextSchema = z.object({
  businessName: z.string().min(1).max(160),
  industry: z.string().max(180).optional().default("B2B SaaS & Services"),
  targetAudience: z.string().max(320).optional().default("Founders and Marketing Leaders"),
  coreValueProp: z.string().max(500).optional().default(""),
  brandVoice: z.string().max(240).optional().default("Direct, editorial, conversion-focused"),
  brandColors: z
    .object({
      primary: z.string().max(32).optional(),
      secondary: z.string().max(32).optional()
    })
    .optional()
});

const BriefInputSchema = z.object({
  campaignName: z.string().min(1).max(180),
  funnelFramework: z.string().max(80).optional().default("lead_generation"),
  productService: z.string().min(1).max(400),
  coreOffer: z.string().min(1).max(500),
  desiredCta: z.string().min(1).max(100),
  mainProblem: z.string().max(400).optional().default(""),
  webinarTitle: z.string().max(200).optional(),
  outcomes: z.array(z.string().max(240)).max(6).optional()
});

const GenerateStrategySchema = z.object({
  brand: BrandContextSchema,
  brief: BriefInputSchema
});

const GenerateCopySchema = z.object({
  brand: BrandContextSchema,
  brief: BriefInputSchema,
  strategy: z.object({
    positioning: z.string().max(2500),
    coreMessage: z.string().max(2000),
    audienceSegmentation: z
      .object({
        cold: z.string().max(1500).optional(),
        warm: z.string().max(1500).optional(),
        hot: z.string().max(1500).optional()
      })
      .optional(),
    conversionStrategy: z.string().max(2000).optional()
  })
});

const GenerateBriefsSchema = z.object({
  brand: BrandContextSchema,
  brief: BriefInputSchema,
  strategyCoreMessage: z.string().max(600).optional().default(""),
  approvedHeadlines: z.array(z.string().max(240)).max(6).optional().default([]),
  primaryAdTexts: z
    .array(
      z.object({
        title: z.string().max(120).optional(),
        category: z.string().max(80).optional(),
        text: z.string().max(1200),
        utmContent: z.string().max(80).optional()
      })
    )
    .max(6)
    .optional()
    .default([])
});

const GenerateVisualsSchema = z.object({
  brand: BrandContextSchema,
  brief: BriefInputSchema,
  creativeBriefs: z
    .array(
      z.object({
        id: z.string().max(128),
        conceptName: z.string().max(160),
        visualDirection: z.string().max(500),
        headline: z.string().max(240),
        supportingCopy: z.string().max(450),
        cta: z.string().max(80),
        aspectRatio: z.string().max(16).optional().default("1:1"),
        photoCategory: z.string().max(40).optional(),
        utmContent: z.string().max(80).optional()
      })
    )
    .min(1)
    .max(6),
  primaryBodyCopy: z.string().max(1000).optional().default("")
});

function isValidHex(color: unknown): color is string {
  return typeof color === "string" && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(color.trim());
}

function sanitizeSlug(raw: string, fallback = "angle"): string {
  const cleaned = String(raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 48);
  return cleaned || fallback;
}

const CAMPAIGN_SYSTEM_INSTRUCTION = `You are a Principal Full-Funnel Growth Strategist, Direct-Response Copywriter, and Paid Acquisition Creative Director.
RULES:
1. Anchor every single claim, metric framing, headline, and CTA strictly in the brand and offer supplied. Never emit placeholder copy or generic boilerplate.
2. NEVER use cliché SaaS buzzwords: "supercharge", "empower", "unlock", "elevate", "unleash", "revolutionize", "seamless", "game-changer", "delve", "cutting-edge", or "next-gen".
3. Ensure strict message match across Strategy -> Copy -> Creative Briefs -> Visual Ads -> Destination Hero.
4. Keep ad headlines tight (5-11 words), Google RSA headlines <= 30 characters, Google RSA descriptions <= 90 characters, and primary body copy punchy and immediately usable.
5. Return ONLY valid JSON matching the exact schema requested.`;

export interface CampaignRouterDeps {
  performCreditDeduction: (
    userId: string,
    costOrType: number | string,
    reqInfo?: { endpoint?: string; action?: string }
  ) => Promise<{ cost: number; remaining: number }>;
  getUserAvailableCredits: (userId: string) => Promise<number>;
}

export function createCampaignRouter(deps: CampaignRouterDeps) {
  const router = Router();
  router.use("/studio", createCampaignStudioRouter(deps));

  /**
   * POST /api/campaigns/generate-strategy (5 credits) — OpenAI written strategy generation
   */
  router.post("/generate-strategy", requireAuth, async (req, res) => {
    const parsed = GenerateStrategySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: parsed.error.errors[0]?.message || "Invalid campaign strategy request."
      });
    }

    const uid = req.auth!.uid;
    const cost = 5;

    try {
      const available = await deps.getUserAvailableCredits(uid);
      if (available < cost) {
        return res.status(402).json({
          success: false,
          error: "INSUFFICIENT_CREDITS",
          required: cost,
          available,
          message: `Generating Campaign Strategy requires ${cost} credits (${available} remaining).`
        });
      }

      const { brand, brief } = parsed.data;

      const prompt = [
        "BRAND CONTEXT:",
        `- Brand Name: ${brand.businessName}`,
        `- Industry / Niche: ${brand.industry}`,
        `- Ideal Customer (ICP): ${brand.targetAudience}`,
        brand.coreValueProp ? `- Core Promise: ${brand.coreValueProp}` : "",
        `- Brand Voice: ${brand.brandVoice}`,
        "",
        "CAMPAIGN BRIEF:",
        `- Campaign Name: ${brief.campaignName}`,
        `- Funnel Architecture: ${brief.funnelFramework}`,
        `- Core Product / Service: ${brief.productService}`,
        `- Core Offer & Hook: ${brief.coreOffer}`,
        `- Primary Desired CTA: ${brief.desiredCta}`,
        brief.mainProblem ? `- Primary Buyer Friction: ${brief.mainProblem}` : "",
        brief.webinarTitle ? `- Webinar Title: ${brief.webinarTitle}` : "",
        brief.outcomes?.length ? `- Key Takeaways: ${brief.outcomes.join(" | ")}` : "",
        "",
        "TASK:",
        "Synthesize an executable full-funnel Strategy Architecture tailored to this offer and funnel framework.",
        "Return ONLY valid JSON matching this exact structure:",
        JSON.stringify(
          {
            positioning: "string",
            coreMessage: "string",
            audienceSegmentation: {
              cold: "string",
              warm: "string",
              hot: "string"
            },
            customerJourney: [
              { stage: "Awareness", channel: "string", action: "string" }
            ],
            marketingChannels: [
              { channel: "string", role: "string", budgetPercent: 40 }
            ],
            phases: [
              {
                phase: 1,
                name: "string",
                duration: "string",
                focus: "string",
                deliverables: ["string"]
              }
            ],
            distributionStrategy: "string",
            conversionStrategy: "string",
            measurementRecommendations: [
              { kpi: "string", target: "string", description: "string" }
            ]
          },
          null,
          2
        )
      ]
        .filter(Boolean)
        .join("\n");

      const strategy = await generateOpenAIJson({
        systemInstruction: CAMPAIGN_SYSTEM_INSTRUCTION,
        prompt,
        model: CAMPAIGN_TEXT_MODEL,
        temperature: 0.6,
        maxTokens: 4096
      });

      const deduction = await deps.performCreditDeduction(uid, cost, {
        endpoint: "/api/campaigns/generate-strategy",
        action: "campaign_generate_strategy"
      });

      return res.json({
        success: true,
        strategy,
        remainingCredits: deduction.remaining
      });
    } catch (err) {
      const mapped = mapOpenAIErrorStatus(err, "CAMPAIGN STRATEGY AI");
      return res.status(mapped.status).json({
        success: false,
        error: mapped.code,
        message: mapped.message
      });
    }
  });

  /**
   * POST /api/campaigns/generate-copy (5 credits) — OpenAI multi-channel copywriting
   */
  router.post("/generate-copy", requireAuth, async (req, res) => {
    const parsed = GenerateCopySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: parsed.error.errors[0]?.message || "Invalid campaign copy request."
      });
    }

    const uid = req.auth!.uid;
    const cost = 5;

    try {
      const available = await deps.getUserAvailableCredits(uid);
      if (available < cost) {
        return res.status(402).json({
          success: false,
          error: "INSUFFICIENT_CREDITS",
          required: cost,
          available,
          message: `Generating Campaign Copy Suite requires ${cost} credits (${available} remaining).`
        });
      }

      const { brand, brief, strategy } = parsed.data;

      const prompt = [
        "BRAND & OFFER:",
        `- Brand: ${brand.businessName} (${brand.industry})`,
        `- ICP: ${brand.targetAudience}`,
        `- Voice: ${brand.brandVoice}`,
        `- Offer: ${brief.productService} — ${brief.coreOffer}`,
        `- Desired CTA: ${brief.desiredCta}`,
        `- Funnel Type: ${brief.funnelFramework}`,
        "",
        "APPROVED STAGE 3 STRATEGY:",
        `- Positioning: ${strategy.positioning}`,
        `- Umbrella Core Message: ${strategy.coreMessage}`,
        strategy.audienceSegmentation?.cold ? `- Cold Angle: ${strategy.audienceSegmentation.cold}` : "",
        strategy.audienceSegmentation?.hot ? `- Hot Conversion Driver: ${strategy.audienceSegmentation.hot}` : "",
        strategy.conversionStrategy ? `- Conversion Strategy: ${strategy.conversionStrategy}` : "",
        "",
        "TASK:",
        "Write the Stage 4 multi-channel Copywriting Suite grounded strictly in the Stage 3 Strategy:",
        "- 4 primaryAdTexts representing: 1) PAS (Problem-Agitate-Solution), 2) AIDA (Attention-Interest-Desire-Action), 3) Benefit-Led, and 4) Story. Include clean utmContent slugs (`pas_angle`, `aida_angle`, `benefit_angle`, `story_angle`).",
        "- 4 adHeadlines aligned to each angle.",
        "- googleSearchAds: 5 ultra-tight RSA headlines (MUST be <= 30 characters each) and 3 RSA descriptions (MUST be <= 90 characters each).",
        "- 4 emailSubjectLines across Curiosity, Benefit, Urgency, and Direct Proof.",
        "- 3 emailMarketingCopy launch emails (Day 0 Delivery & Quick Win, Day 2 Proof & Objection Breaker, Day 4 Scarcity & Final Call).",
        "- 3 socialCaptions (LinkedIn, Instagram / Threads, X).",
        "- 2 landingPageHeadlines specifically engineered for 1:1 message match with the top ad headlines.",
        "- 3 callsToAction and 2 promotionalMessages.",
        "",
        "Return ONLY valid JSON matching this exact schema:",
        JSON.stringify(
          {
            adHeadlines: [
              { title: "string", text: "string", subtext: "string", category: "string", utmContent: "string" }
            ],
            primaryAdTexts: [
              { title: "string", text: "string", category: "string", utmContent: "string" }
            ],
            googleSearchAds: {
              headlines: ["string (<=30 chars)"],
              descriptions: ["string (<=90 chars)"]
            },
            socialCaptions: [
              { platform: "string", text: "string", hashtags: ["#tag"] }
            ],
            emailSubjectLines: [
              { text: "string", category: "string" }
            ],
            emailMarketingCopy: [
              { step: "string", subject: "string", body: "string" }
            ],
            landingPageHeadlines: [
              { text: "string", subtext: "string", category: "string" }
            ],
            callsToAction: [
              { text: "string", subtext: "string", category: "string" }
            ],
            promotionalMessages: [
              { text: "string", category: "string" }
            ]
          },
          null,
          2
        )
      ]
        .filter(Boolean)
        .join("\n");

      const aiCopy = await generateOpenAIJson<any>({
        systemInstruction: CAMPAIGN_SYSTEM_INSTRUCTION,
        prompt,
        model: CAMPAIGN_TEXT_MODEL,
        temperature: 0.7,
        maxTokens: 6000
      });

      const copySuite = {
        adHeadlines: (aiCopy.adHeadlines || []).map((item: any, idx: number) => ({
          id: `adh_${Date.now()}_${idx}`,
          title: String(item.title || `Hook ${idx + 1}`).slice(0, 120),
          text: String(item.text || "").slice(0, 220),
          subtext: String(item.subtext || "").slice(0, 220),
          category: String(item.category || "Direct-Response").slice(0, 60),
          utmContent: sanitizeSlug(item.utmContent || `hook_${idx + 1}`),
          approved: true
        })),
        primaryAdTexts: (aiCopy.primaryAdTexts || []).map((item: any, idx: number) => ({
          id: `pat_${Date.now()}_${idx}`,
          title: String(item.title || `Angle ${idx + 1}`).slice(0, 120),
          text: String(item.text || "").slice(0, 1400),
          category: String(item.category || "PAS").slice(0, 60),
          utmContent: sanitizeSlug(item.utmContent || item.category || `angle_${idx + 1}`),
          approved: true
        })),
        googleSearchAds: {
          headlines: (aiCopy.googleSearchAds?.headlines || [])
            .map((h: unknown) => String(h).slice(0, 30))
            .slice(0, 5),
          descriptions: (aiCopy.googleSearchAds?.descriptions || [])
            .map((d: unknown) => String(d).slice(0, 90))
            .slice(0, 3)
        },
        socialCaptions: (aiCopy.socialCaptions || []).map((item: any, idx: number) => ({
          id: `soc_${Date.now()}_${idx}`,
          platform: String(item.platform || "LinkedIn").slice(0, 60),
          text: String(item.text || "").slice(0, 1000),
          hashtags: Array.isArray(item.hashtags) ? item.hashtags.map((h: unknown) => String(h)).slice(0, 6) : [],
          approved: true
        })),
        emailSubjectLines: (aiCopy.emailSubjectLines || []).map((item: any, idx: number) => ({
          id: `esl_${Date.now()}_${idx}`,
          text: String(item.text || "").slice(0, 180),
          category: String(item.category || "Sequence").slice(0, 60),
          approved: true
        })),
        emailMarketingCopy: (aiCopy.emailMarketingCopy || []).map((item: any, idx: number) => ({
          id: `emc_${Date.now()}_${idx}`,
          step: String(item.step || `Email ${idx + 1}`).slice(0, 120),
          subject: String(item.subject || "").slice(0, 180),
          body: String(item.body || "").slice(0, 2200),
          approved: true
        })),
        landingPageHeadlines: (aiCopy.landingPageHeadlines || []).map((item: any, idx: number) => ({
          id: `lph_${Date.now()}_${idx}`,
          text: String(item.text || "").slice(0, 220),
          subtext: String(item.subtext || "").slice(0, 400),
          category: String(item.category || "Hero").slice(0, 60),
          approved: true
        })),
        productDescriptions: [
          {
            id: `prd_${Date.now()}`,
            title: `${brand.businessName} — ${brief.productService}`,
            text: brief.coreOffer,
            category: "Offer Summary",
            approved: true
          }
        ],
        callsToAction: (aiCopy.callsToAction || []).map((item: any, idx: number) => ({
          id: `cta_${Date.now()}_${idx}`,
          text: String(item.text || brief.desiredCta).slice(0, 90),
          subtext: String(item.subtext || "").slice(0, 180),
          category: String(item.category || "Primary").slice(0, 60),
          approved: true
        })),
        promotionalMessages: (aiCopy.promotionalMessages || []).map((item: any, idx: number) => ({
          id: `prm_${Date.now()}_${idx}`,
          text: String(item.text || "").slice(0, 240),
          category: String(item.category || "Banner").slice(0, 60),
          approved: true
        }))
      };

      const deduction = await deps.performCreditDeduction(uid, cost, {
        endpoint: "/api/campaigns/generate-copy",
        action: "campaign_generate_copy"
      });

      return res.json({
        success: true,
        copySuite,
        remainingCredits: deduction.remaining
      });
    } catch (err) {
      const mapped = mapOpenAIErrorStatus(err, "CAMPAIGN COPY AI");
      return res.status(mapped.status).json({
        success: false,
        error: mapped.code,
        message: mapped.message
      });
    }
  });

  /**
   * POST /api/campaigns/generate-briefs (2 credits) — OpenAI written creative briefs
   */
  router.post("/generate-briefs", requireAuth, async (req, res) => {
    const parsed = GenerateBriefsSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: parsed.error.errors[0]?.message || "Invalid creative briefs payload."
      });
    }

    const uid = req.auth!.uid;
    const cost = 2;

    try {
      const available = await deps.getUserAvailableCredits(uid);
      if (available < cost) {
        return res.status(402).json({
          success: false,
          error: "INSUFFICIENT_CREDITS",
          required: cost,
          available,
          message: `Generating Creative Briefs requires ${cost} credits (${available} remaining).`
        });
      }

      const { brand, brief, strategyCoreMessage, approvedHeadlines, primaryAdTexts } = parsed.data;
      const primaryColor = isValidHex(brand.brandColors?.primary) ? brand.brandColors!.primary : "#2563EB";

      const prompt = [
        "BRAND & CAMPAIGN:",
        `- Brand: ${brand.businessName} (${brand.industry})`,
        `- Brand Color Primary: ${primaryColor}`,
        `- Campaign Core Message: ${strategyCoreMessage || brief.coreOffer}`,
        `- Primary CTA: ${brief.desiredCta}`,
        approvedHeadlines.length ? `- Stage 4 Approved Hooks: ${approvedHeadlines.join(" | ")}` : "",
        primaryAdTexts.length
          ? `- Stage 4 Copy Angles:\n${primaryAdTexts
              .map((a) => `  * [${a.category || a.title} | ${a.utmContent || "angle"}] ${a.text.slice(0, 220)}`)
              .join("\n")}`
          : "",
        "",
        "TASK:",
        "Create 3 distinct Stage 5 Visual Creative Briefs directly adapting those Stage 4 Copy Angles into paid social & search creative specifications:",
        "1. Aspect Ratio `1:1` (Meta & LinkedIn Square Feed) tied to the PAS/Problem hook",
        "2. Aspect Ratio `9:16` (Stories, Reels & TikTok Vertical) tied to the AIDA/Mobile hook",
        "3. Aspect Ratio `1.91:1` (LinkedIn & Google Display Banner) tied to the Benefit-Led/Authority hook",
        "For `photoCategory`, select strictly one of: `saas`, `agency`, `ecommerce`, `real_estate`, `coaching`.",
        "",
        "Return ONLY valid JSON matching:",
        JSON.stringify(
          {
            creativeBriefs: [
              {
                conceptName: "string",
                visualDirection: "string",
                headline: "string",
                supportingCopy: "string",
                cta: "string",
                imageRequirements: "string",
                platform: "string",
                recommendedDimensions: "1080 x 1080 px",
                brandRequirements: "string",
                aspectRatio: "1:1 | 9:16 | 1.91:1",
                photoCategory: "saas | agency | ecommerce | real_estate | coaching",
                utmContent: "string"
              }
            ]
          },
          null,
          2
        )
      ]
        .filter(Boolean)
        .join("\n");

      const parsedAi = await generateOpenAIJson<any>({
        systemInstruction: CAMPAIGN_SYSTEM_INSTRUCTION,
        prompt,
        model: CAMPAIGN_TEXT_MODEL,
        temperature: 0.65,
        maxTokens: 3200
      });

      const normalizedBriefs = (parsedAi.creativeBriefs || []).slice(0, 4).map((b: any, idx: number) => ({
        id: `vcb_${Date.now()}_${idx + 1}`,
        conceptName: String(b.conceptName || `Creative Brief ${idx + 1}`).slice(0, 120),
        visualDirection: String(b.visualDirection || "").slice(0, 400),
        headline: String(b.headline || brief.productService).slice(0, 160),
        supportingCopy: String(b.supportingCopy || brief.coreOffer).slice(0, 300),
        cta: String(b.cta || brief.desiredCta).slice(0, 60),
        imageRequirements: String(b.imageRequirements || "").slice(0, 300),
        platform: String(b.platform || "Meta & LinkedIn").slice(0, 100),
        recommendedDimensions: String(b.recommendedDimensions || "1080 x 1080 px").slice(0, 80),
        brandRequirements: String(b.brandRequirements || `Primary ${primaryColor}`).slice(0, 260),
        aspectRatio: ["1:1", "9:16", "1.91:1", "16:9", "4:5"].includes(b.aspectRatio)
          ? b.aspectRatio
          : idx === 0
          ? "1:1"
          : idx === 1
          ? "9:16"
          : "1.91:1",
        photoCategory: ["saas", "agency", "ecommerce", "real_estate", "coaching"].includes(b.photoCategory)
          ? b.photoCategory
          : "saas",
        utmContent: sanitizeSlug(b.utmContent || `creative_${idx + 1}`),
        approved: true
      }));

      const deduction = await deps.performCreditDeduction(uid, cost, {
        endpoint: "/api/campaigns/generate-briefs",
        action: "campaign_generate_briefs"
      });

      return res.json({
        success: true,
        creativeBriefs: normalizedBriefs,
        remainingCredits: deduction.remaining
      });
    } catch (err) {
      const mapped = mapOpenAIErrorStatus(err, "CAMPAIGN BRIEFS AI");
      return res.status(mapped.status).json({
        success: false,
        error: mapped.code,
        message: mapped.message
      });
    }
  });

  /**
   * POST /api/campaigns/generate-visuals (5 credits) — OpenAI structured ad card copy specs
   */
  router.post("/generate-visuals", requireAuth, async (req, res) => {
    const parsed = GenerateVisualsSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: parsed.error.errors[0]?.message || "Invalid visual creative generation request."
      });
    }

    const uid = req.auth!.uid;
    const cost = 5;

    try {
      const available = await deps.getUserAvailableCredits(uid);
      if (available < cost) {
        return res.status(402).json({
          success: false,
          error: "INSUFFICIENT_CREDITS",
          required: cost,
          available,
          message: `Generating Production Advertising Visuals requires ${cost} credits (${available} remaining).`
        });
      }

      const { brand, brief, creativeBriefs, primaryBodyCopy } = parsed.data;
      const primaryColor = isValidHex(brand.brandColors?.primary) ? brand.brandColors!.primary : "#2563EB";
      const accentColor = isValidHex(brand.brandColors?.secondary) ? brand.brandColors!.secondary : "#10B981";

      const prompt = [
        "BRAND PALETTE & OFFER:",
        `- Brand: ${brand.businessName} (${brand.industry})`,
        `- Primary Color: ${primaryColor} | Accent: ${accentColor}`,
        `- Target Audience: ${brand.targetAudience}`,
        `- Primary Body Context: ${primaryBodyCopy || brief.coreOffer}`,
        "",
        "STAGE 5 APPROVED VISUAL BRIEFS:",
        JSON.stringify(creativeBriefs, null, 2),
        "",
        "TASK:",
        "Transform every Stage 5 Creative Brief into a production-ready Advertising Visual copy & palette spec:",
        "- Match briefId and aspectRatio.",
        "- Vary styleType cleanly across 'split_editorial', 'minimal_authority', 'full_bleed', 'metric_proof_card', and 'testimonial_spotlight'.",
        "- Provide crisp eyebrow (2-4 words), punchy canvas headline (5-10 words), tight subheadline (10-18 words), 2-3 proofPoints (3-6 words each), badge (2-4 words — use a concrete KPI readout if styleType is 'metric_proof_card'), ctaText, scrimDarkness (65-85), primaryAdText (ready-to-run caption), utmContent, photoCategory ('saas'|'agency'|'ecommerce'|'real_estate'|'coaching'), and WCAG-safe dark obsidian or editorial ivory palette.",
        "",
        "Return ONLY valid JSON matching:",
        JSON.stringify(
          {
            creatives: [
              {
                briefId: "string",
                aspectRatio: "1:1 | 9:16 | 1.91:1 | 16:9 | 4:5",
                styleType: "split_editorial | minimal_authority | full_bleed | metric_proof_card | testimonial_spotlight",
                title: "string",
                eyebrow: "string",
                badge: "string",
                headline: "string",
                subheadline: "string",
                proofPoints: ["string", "string"],
                ctaText: "string",
                scrimDarkness: 74,
                photoCategory: "saas | agency | ecommerce | real_estate | coaching",
                utmContent: "string",
                primaryAdText: "string",
                palette: {
                  primary: "#2563EB",
                  accent: "#10B981",
                  bg: "#090D16",
                  text: "#FFFFFF"
                }
              }
            ]
          },
          null,
          2
        )
      ].join("\n");

      const parsedAi = await generateOpenAIJson<any>({
        systemInstruction: CAMPAIGN_SYSTEM_INSTRUCTION,
        prompt,
        model: CAMPAIGN_TEXT_MODEL,
        temperature: 0.65,
        maxTokens: 4096
      });

      const creatives = (parsedAi.creatives || []).slice(0, 6).map((c: any, idx: number) => {
        const sourceBrief = creativeBriefs[idx] || creativeBriefs[0];
        const pal = c.palette || {};
        const styleCycle = [
          "split_editorial",
          "minimal_authority",
          "full_bleed",
          "metric_proof_card",
          "testimonial_spotlight"
        ];
        return {
          id: `pc_${Date.now()}_${idx + 1}`,
          briefId: String(c.briefId || sourceBrief.id),
          aspectRatio: ["1:1", "9:16", "1.91:1", "16:9", "4:5", "2:3"].includes(c.aspectRatio)
            ? c.aspectRatio
            : sourceBrief.aspectRatio || "1:1",
          styleType: [
            "full_bleed",
            "split_editorial",
            "minimal_authority",
            "metric_proof_card",
            "testimonial_spotlight"
          ].includes(c.styleType)
            ? c.styleType
            : styleCycle[idx % styleCycle.length],
          title: String(c.title || sourceBrief.conceptName).slice(0, 120),
          eyebrow: String(c.eyebrow || brand.industry).slice(0, 60),
          badge: String(c.badge || "FEATURED OFFER").slice(0, 50),
          headline: String(c.headline || sourceBrief.headline).slice(0, 180),
          subheadline: String(c.subheadline || sourceBrief.supportingCopy).slice(0, 320),
          proofPoints: Array.isArray(c.proofPoints)
            ? c.proofPoints.map((p: unknown) => String(p).slice(0, 90)).filter(Boolean).slice(0, 3)
            : [],
          ctaText: String(c.ctaText || sourceBrief.cta || brief.desiredCta).slice(0, 60),
          scrimDarkness: Math.min(92, Math.max(40, Number(c.scrimDarkness) || 74)),
          photoCategory: ["saas", "agency", "ecommerce", "real_estate", "coaching"].includes(c.photoCategory)
            ? c.photoCategory
            : sourceBrief.photoCategory || "saas",
          utmContent: sanitizeSlug(c.utmContent || sourceBrief.utmContent || `visual_${idx + 1}`),
          primaryAdText: String(c.primaryAdText || "").slice(0, 1000),
          bgImage: "",
          palette: {
            primary: isValidHex(pal.primary) ? pal.primary : primaryColor,
            accent: isValidHex(pal.accent) ? pal.accent : accentColor,
            bg: isValidHex(pal.bg) ? pal.bg : "#090D16",
            text: isValidHex(pal.text) ? pal.text : "#FFFFFF"
          },
          approved: true
        };
      });

      const deduction = await deps.performCreditDeduction(uid, cost, {
        endpoint: "/api/campaigns/generate-visuals",
        action: "campaign_generate_visuals"
      });

      return res.json({
        success: true,
        creatives,
        remainingCredits: deduction.remaining
      });
    } catch (err) {
      const mapped = mapOpenAIErrorStatus(err, "CAMPAIGN VISUALS AI");
      return res.status(mapped.status).json({
        success: false,
        error: mapped.code,
        message: mapped.message
      });
    }
  });

  return router;
}
