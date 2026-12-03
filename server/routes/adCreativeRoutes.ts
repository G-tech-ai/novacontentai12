import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/authMiddleware";
import { generateOpenAIJson, mapOpenAIErrorStatus } from "../services/openaiClient";

const AD_TEXT_MODEL = "gpt-4o-mini";

const ContextSchema = z.object({
  projectId: z.string().max(128).optional().default("proj_default"),
  businessName: z.string().min(1).max(160),
  industryNiche: z.string().max(160).optional().default("B2B SaaS"),
  tagline: z.string().max(240).optional().default(""),
  targetAudience: z.string().max(240).optional().default("Founders & Operators"),
  coreOffer: z.string().max(300).optional().default("Growth Platform"),
  valueProposition: z.string().max(400).optional().default(""),
  positioning: z.string().max(400).optional().default(""),
  painPoints: z.array(z.string().max(240)).max(8).optional().default([]),
  differentiators: z.array(z.string().max(240)).max(8).optional().default([]),
  pricePoint: z.string().max(80).optional().default("$97/mo"),
  brandTone: z.string().max(160).optional().default("Direct, editorial, conversion-focused"),
  primaryCta: z.string().max(80).optional().default("Get Started"),
  guarantee: z.string().max(240).optional().default("30-Day Guarantee"),
  cofounderDecisions: z.array(z.string().max(300)).max(8).optional().default([]),
  brandColors: z
    .object({
      primary: z.string().max(32).optional(),
      secondary: z.string().max(32).optional(),
      accent: z.string().max(32).optional()
    })
    .optional()
});

const GenerateCreativesRequestSchema = z.object({
  context: ContextSchema,
  formatPlacement: z.string().min(1).max(120),
  preferredRatio: z.enum(["1:1", "9:16", "1.91:1", "16:9", "2:3", "4:5"]).optional().default("1:1"),
  objective: z.string().min(1).max(160),
  visualDirection: z.string().min(1).max(160),
  selectedAssetTags: z.array(z.string().max(64)).max(12).optional().default([]),
  creativeBrief: z.string().max(600).optional().default(""),
  targetLandingUrl: z.string().max(400).optional().default("")
});

const TweakCreativeRequestSchema = z.object({
  context: ContextSchema,
  prompt: z.string().trim().min(2).max(800),
  concept: z.object({
    id: z.string().max(128),
    title: z.string().max(160),
    format: z.string().max(24),
    styleType: z.string().max(64).optional().default("full_bleed"),
    eyebrow: z.string().max(120).optional().default(""),
    headline: z.string().max(300),
    subheadline: z.string().max(600),
    proofPoints: z.array(z.string().max(180)).max(6).optional().default([]),
    ctaText: z.string().max(100),
    badgeText: z.string().max(100).optional().default(""),
    scrimDarkness: z.number().min(0).max(100).optional().default(70),
    primaryAdText: z.string().max(1200).optional().default(""),
    palette: z.object({
      primary: z.string().max(32),
      accent: z.string().max(32),
      bg: z.string().max(32),
      text: z.string().max(32)
    })
  })
});

function isValidHex(color: unknown): color is string {
  return typeof color === "string" && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(color.trim());
}

function buildContextPrompt(ctx: z.infer<typeof ContextSchema>): string {
  return [
    "BRAND FOUNDATION & IDENTITY:",
    `- Brand: ${ctx.businessName}`,
    `- Industry / Niche: ${ctx.industryNiche}`,
    ctx.tagline ? `- Tagline: ${ctx.tagline}` : "",
    `- Ideal Buyer (ICP): ${ctx.targetAudience}`,
    `- Core Offer: ${ctx.coreOffer} (${ctx.pricePoint})`,
    ctx.valueProposition ? `- Core Promise: ${ctx.valueProposition}` : "",
    ctx.positioning ? `- Positioning: ${ctx.positioning}` : "",
    `- Tone of Voice: ${ctx.brandTone}`,
    `- Primary CTA: ${ctx.primaryCta}`,
    `- Risk Reversal / Guarantee: ${ctx.guarantee}`,
    ctx.painPoints.length ? `- Audience Pain Points: ${ctx.painPoints.join(" | ")}` : "",
    ctx.differentiators.length ? `- Key Differentiators: ${ctx.differentiators.join(" | ")}` : "",
    ctx.cofounderDecisions.length
      ? `- Cofounder Strategic Directives: ${ctx.cofounderDecisions.join(" | ")}`
      : "",
    ctx.brandColors?.primary ? `- Brand Primary Hex: ${ctx.brandColors.primary}` : ""
  ]
    .filter(Boolean)
    .join("\n");
}

const AD_DIRECTOR_SYSTEM_RULES = `You are a Principal Paid Acquisition Creative Director and Direct-Response Copywriter.
RULES:
1. Write concrete, scroll-stopping ad creatives strictly grounded in the Brand Foundation provided. Never use generic templates or placeholder brand names.
2. NEVER use banned SaaS buzzwords: "supercharge", "empower", "unlock", "elevate", "unleash", "revolutionize", "seamless", "game-changer", "delve", "cutting-edge", or "next-gen".
3. Keep creative headlines punchy (5-11 words) so they remain crisp on mobile 1:1, 4:5, and 9:16 canvases.
4. Keep visual subheadlines tight (12-22 words) and proof bullets ultra-concise (3-7 words each).
5. Ensure high text-contrast palettes: dark obsidian/navy backgrounds (#080A10, #0C111E, #111318) paired with crisp white text (#FFFFFF) and high-contrast vibrant accent buttons, OR warm editorial ivory (#FAF8F5) with deep ink (#0F172A) when an editorial light aesthetic fits.
6. Write primaryAdText as genuine ready-to-publish Meta/LinkedIn primary ad body copy (2-3 crisp sentences + clear CTA line, zero hashtag spam).
7. Return ONLY valid JSON matching the exact schema requested.`;

export interface AdCreativeRouterDeps {
  performCreditDeduction: (
    userId: string,
    costOrType: number | string,
    reqInfo?: { endpoint?: string; action?: string }
  ) => Promise<{ cost: number; remaining: number }>;
  getUserAvailableCredits: (userId: string) => Promise<number>;
}

export function createAdCreativeRouter(deps: AdCreativeRouterDeps) {
  const router = Router();

  /**
   * POST /api/ad-creatives/generate — OpenAI written ad copy & creative concept specs
   */
  router.post("/generate", requireAuth, async (req, res) => {
    const parsed = GenerateCreativesRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: parsed.error.errors[0]?.message || "Invalid ad creative generation payload."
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
          message: `Generating AI ad concepts requires ${cost} credits, but you have ${available} remaining.`
        });
      }

      const {
        context,
        formatPlacement,
        preferredRatio,
        objective,
        visualDirection,
        selectedAssetTags,
        creativeBrief,
        targetLandingUrl
      } = parsed.data;

      const prompt = [
        buildContextPrompt(context),
        "",
        "CAMPAIGN BRIEF:",
        `- Placement Focus: ${formatPlacement} (Primary Ratio: ${preferredRatio})`,
        `- Campaign Objective: ${objective}`,
        `- Art & Visual Direction: ${visualDirection}`,
        selectedAssetTags.length ? `- Included Brand Inputs: ${selectedAssetTags.join(", ")}` : "",
        targetLandingUrl ? `- Destination Landing URL: ${targetLandingUrl}` : "",
        creativeBrief ? `- Custom Creative Note: ${creativeBrief}` : "",
        "",
        "TASK:",
        "Generate exactly 5 distinct high-converting ad creative concepts showcasing all 5 layout templates and conversion angles:",
        "1. Direct Value & Outcome Offer (styleType: 'split_editorial', format matching the user's primary placement)",
        "2. High-Status Authority / Mechanism Proof (styleType: 'minimal_authority', ideally '9:16' Stories/Reels or preferred ratio)",
        "3. Pain-Agitation Pattern Interrupt (styleType: 'full_bleed', ideally '1.91:1' or '4:5' feed contrast)",
        "4. Quantified KPI / Outcome Benchmark Card (styleType: 'metric_proof_card', badgeText MUST be a concise quantified KPI/metric or price benchmark e.g. '3.4X ROI' or '+42% PIPELINE', format '4:5' or preferred ratio)",
        "5. Customer Spotlight & Social Proof Showcase (styleType: 'testimonial_spotlight', headline formatted as a crisp customer result quote, format '1:1' or preferred ratio)",
        "",
        "For photoCategory choose strictly one of: 'saas', 'agency', 'ecommerce', 'real_estate', 'coaching' matching the business niche.",
        "",
        "Return ONLY valid JSON matching:",
        JSON.stringify(
          {
            concepts: [
              {
                title: "string",
                subtitle: "string",
                format: "1:1 | 9:16 | 1.91:1 | 16:9 | 4:5 | 2:3",
                formatLabel: "string",
                styleType: "full_bleed | split_editorial | minimal_authority | metric_proof_card | testimonial_spotlight",
                eyebrow: "string",
                headline: "string",
                subheadline: "string",
                proofPoints: ["string", "string"],
                ctaText: "string",
                badgeText: "string",
                scrimDarkness: 72,
                photoCategory: "saas | agency | ecommerce | real_estate | coaching",
                primaryAdText: "string",
                utmCampaignSlug: "string",
                palette: {
                  primary: "#2563EB",
                  accent: "#0F172A",
                  bg: "#090D16",
                  text: "#FFFFFF"
                }
              }
            ]
          },
          null,
          2
        )
      ]
        .filter(Boolean)
        .join("\n");

      const parsedAi = await generateOpenAIJson<{ concepts?: any[] }>({
        systemInstruction: AD_DIRECTOR_SYSTEM_RULES,
        prompt,
        model: AD_TEXT_MODEL,
        temperature: 0.7,
        maxTokens: 4096
      });

      const rawConcepts = Array.isArray(parsedAi.concepts) ? parsedAi.concepts : [];
      if (rawConcepts.length === 0) {
        return res.status(422).json({
          success: false,
          error: "NO_CONCEPTS_GENERATED",
          message: "OpenAI did not return any ad creative concepts. Please retry."
        });
      }

      const brandPrimary = isValidHex(context.brandColors?.primary) ? context.brandColors!.primary : "#2563EB";
      const brandAccent = isValidHex(context.brandColors?.secondary) ? context.brandColors!.secondary : "#0F172A";

      const normalizedConcepts = rawConcepts.slice(0, 5).map((c, idx) => {
        const pal = c.palette || {};
        const fallbackStyles = [
          "split_editorial",
          "minimal_authority",
          "full_bleed",
          "metric_proof_card",
          "testimonial_spotlight"
        ];
        return {
          id: `ad_${Date.now()}_${idx + 1}`,
          title: String(c.title || `Concept ${idx + 1}`).slice(0, 90),
          subtitle: String(c.subtitle || "").slice(0, 140),
          format: ["1:1", "9:16", "1.91:1", "16:9", "4:5", "2:3"].includes(c.format)
            ? c.format
            : preferredRatio,
          formatLabel: String(c.formatLabel || formatPlacement).slice(0, 80),
          styleType: [
            "full_bleed",
            "split_editorial",
            "minimal_authority",
            "metric_proof_card",
            "testimonial_spotlight"
          ].includes(c.styleType)
            ? c.styleType
            : fallbackStyles[idx % fallbackStyles.length],
          eyebrow: String(c.eyebrow || context.industryNiche).slice(0, 60),
          headline: String(c.headline || context.coreOffer).slice(0, 180),
          subheadline: String(c.subheadline || context.valueProposition || "").slice(0, 320),
          proofPoints: Array.isArray(c.proofPoints)
            ? c.proofPoints.map((p: unknown) => String(p).slice(0, 90)).filter(Boolean).slice(0, 3)
            : [],
          ctaText: String(c.ctaText || context.primaryCta || "Get Started").slice(0, 48),
          badgeText: String(c.badgeText || context.pricePoint || "").slice(0, 48),
          scrimDarkness: Math.min(92, Math.max(35, Number(c.scrimDarkness) || 72)),
          photoCategory: ["saas", "agency", "ecommerce", "real_estate", "coaching"].includes(c.photoCategory)
            ? c.photoCategory
            : "saas",
          primaryAdText: String(c.primaryAdText || "").slice(0, 800),
          utmCampaignSlug: String(c.utmCampaignSlug || `${context.businessName}-ads-${idx + 1}`)
            .toLowerCase()
            .replace(/[^a-z0-9-_]+/g, "-")
            .slice(0, 64),
          palette: {
            primary: isValidHex(pal.primary) ? pal.primary : brandPrimary,
            accent: isValidHex(pal.accent) ? pal.accent : brandAccent,
            bg: isValidHex(pal.bg) ? pal.bg : "#090D16",
            text: isValidHex(pal.text) ? pal.text : "#FFFFFF"
          },
          createdAt: new Date().toISOString()
        };
      });

      const deduction = await deps.performCreditDeduction(uid, cost, {
        endpoint: "/api/ad-creatives/generate",
        action: "ad_creatives_generate"
      });

      return res.json({
        success: true,
        concepts: normalizedConcepts,
        remainingCredits: deduction.remaining
      });
    } catch (err) {
      const mapped = mapOpenAIErrorStatus(err, "AD CREATIVE AI");
      return res.status(mapped.status).json({
        success: false,
        error: mapped.code,
        message: mapped.message
      });
    }
  });

  /**
   * POST /api/ad-creatives/tweak — OpenAI conversational ad copy & creative refinement
   */
  router.post("/tweak", requireAuth, async (req, res) => {
    const parsed = TweakCreativeRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: parsed.error.errors[0]?.message || "Invalid creative tweak payload."
      });
    }

    const uid = req.auth!.uid;
    const cost = 1;

    try {
      const available = await deps.getUserAvailableCredits(uid);
      if (available < cost) {
        return res.status(402).json({
          success: false,
          error: "INSUFFICIENT_CREDITS",
          required: cost,
          available,
          message: `Applying an AI creative refinement requires ${cost} credit, but you have ${available} remaining.`
        });
      }

      const { context, concept, prompt: tweakPrompt } = parsed.data;

      const fullPrompt = [
        buildContextPrompt(context),
        "",
        "CURRENT ACTIVE CREATIVE CONCEPT:",
        JSON.stringify(
          {
            title: concept.title,
            format: concept.format,
            styleType: concept.styleType,
            eyebrow: concept.eyebrow,
            headline: concept.headline,
            subheadline: concept.subheadline,
            proofPoints: concept.proofPoints,
            ctaText: concept.ctaText,
            badgeText: concept.badgeText,
            scrimDarkness: concept.scrimDarkness,
            primaryAdText: concept.primaryAdText,
            palette: concept.palette
          },
          null,
          2
        ),
        "",
        `USER REFINEMENT INSTRUCTION: "${tweakPrompt}"`,
        "",
        "Return ONLY valid JSON with updated creative fields and a 1-2 sentence explanation matching:",
        JSON.stringify(
          {
            explanation: "string",
            styleType: "full_bleed | split_editorial | minimal_authority | metric_proof_card | testimonial_spotlight",
            eyebrow: "string",
            headline: "string",
            subheadline: "string",
            proofPoints: ["string", "string"],
            ctaText: "string",
            badgeText: "string",
            scrimDarkness: 72,
            primaryAdText: "string",
            palette: {
              primary: "#2563EB",
              accent: "#0F172A",
              bg: "#090D16",
              text: "#FFFFFF"
            }
          },
          null,
          2
        )
      ].join("\n");

      const parsedAi = await generateOpenAIJson<any>({
        systemInstruction: AD_DIRECTOR_SYSTEM_RULES,
        prompt: fullPrompt,
        model: AD_TEXT_MODEL,
        temperature: 0.65,
        maxTokens: 2048
      });

      const pal = parsedAi.palette || {};
      const updatedFields = {
        styleType: [
          "full_bleed",
          "split_editorial",
          "minimal_authority",
          "metric_proof_card",
          "testimonial_spotlight"
        ].includes(parsedAi.styleType)
          ? parsedAi.styleType
          : concept.styleType,
        eyebrow: String(parsedAi.eyebrow ?? concept.eyebrow).slice(0, 80),
        headline: String(parsedAi.headline || concept.headline).slice(0, 220),
        subheadline: String(parsedAi.subheadline || concept.subheadline).slice(0, 360),
        proofPoints: Array.isArray(parsedAi.proofPoints)
          ? parsedAi.proofPoints.map((p: unknown) => String(p).slice(0, 90)).filter(Boolean).slice(0, 3)
          : concept.proofPoints,
        ctaText: String(parsedAi.ctaText || concept.ctaText).slice(0, 60),
        badgeText: String(parsedAi.badgeText ?? concept.badgeText).slice(0, 60),
        scrimDarkness: Math.min(92, Math.max(30, Number(parsedAi.scrimDarkness) || concept.scrimDarkness)),
        primaryAdText: String(parsedAi.primaryAdText || concept.primaryAdText || "").slice(0, 900),
        palette: {
          primary: isValidHex(pal.primary) ? pal.primary : concept.palette.primary,
          accent: isValidHex(pal.accent) ? pal.accent : concept.palette.accent,
          bg: isValidHex(pal.bg) ? pal.bg : concept.palette.bg,
          text: isValidHex(pal.text) ? pal.text : concept.palette.text
        }
      };

      const deduction = await deps.performCreditDeduction(uid, cost, {
        endpoint: "/api/ad-creatives/tweak",
        action: "ad_creatives_tweak"
      });

      return res.json({
        success: true,
        explanation: String(parsedAi.explanation || "Updated creative styling and copy.").slice(0, 300),
        updates: updatedFields,
        remainingCredits: deduction.remaining
      });
    } catch (err) {
      const mapped = mapOpenAIErrorStatus(err, "AD CREATIVE TWEAK AI");
      return res.status(mapped.status).json({
        success: false,
        error: mapped.code,
        message: mapped.message
      });
    }
  });

  return router;
}
