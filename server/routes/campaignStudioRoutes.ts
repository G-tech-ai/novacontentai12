import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../middleware/authMiddleware";
import { generateOpenAIJson, mapOpenAIErrorStatus } from "../services/openaiClient";
import type { CampaignRouterDeps } from "./campaignRoutes";

const STUDIO_MODEL = "gpt-4o-mini";

const PlatformEnum = z.enum(["facebook", "instagram", "x"]);
const ObjectiveEnum = z.enum([
  "brand_awareness",
  "reach",
  "website_traffic",
  "engagement",
  "lead_generation",
  "sales_conversions",
  "app_promotion",
  "product_service_launch"
]);

const AngleEnum = z.enum([
  "problem_solution",
  "benefit_driven",
  "emotional_appeal",
  "social_proof",
  "promotional_offer",
  "product_focused",
  "storytelling"
]);

const BusinessInfoSchema = z.object({
  businessName: z.string().min(1).max(180),
  industry: z.string().max(180).optional().default("General Business"),
  productService: z.string().max(400).optional().default(""),
  offerValueProp: z.string().max(600).optional().default(""),
  campaignAngle: z.string().max(500).optional().default(""),
  targetAudienceSummary: z.string().max(500).optional().default(""),
  targetGeography: z.string().max(240).optional().default("United States"),
  websiteUrl: z.string().max(400).optional().default(""),
  primaryCta: z.string().max(100).optional().default("Learn More"),
  promoCodeOrOffer: z.string().max(240).optional().default(""),
  brandTone: z.string().max(240).optional().default("Clear, trustworthy, and direct"),
  additionalNotes: z.string().max(1000).optional().default("")
});

const StudioStrategySchema = z.object({
  platforms: z.array(PlatformEnum).min(1).max(3),
  objective: ObjectiveEnum,
  businessInfo: BusinessInfoSchema,
  focusSection: z.string().max(80).optional()
});

const StudioTargetingSchema = z.object({
  platforms: z.array(PlatformEnum).min(1).max(3),
  objective: ObjectiveEnum,
  businessInfo: BusinessInfoSchema,
  geographyHint: z.string().max(240).optional().default("")
});

const StudioAdCopySchema = z.object({
  platforms: z.array(PlatformEnum).min(1).max(3),
  objective: ObjectiveEnum,
  businessInfo: BusinessInfoSchema,
  strategySummary: z.string().max(1200).optional().default(""),
  targetingSummary: z.string().max(800).optional().default(""),
  angles: z.array(AngleEnum).min(1).max(7).optional(),
  includeVideoScripts: z.boolean().optional().default(true)
});

const StudioAuditSchema = z.object({
  campaignName: z.string().min(1).max(180),
  platforms: z.array(PlatformEnum).min(1).max(3),
  objective: ObjectiveEnum,
  businessInfo: BusinessInfoSchema,
  hasStrategy: z.boolean().optional().default(false),
  targetingSummary: z.string().max(1200).optional().default(""),
  budgetSummary: z.string().max(600).optional().default(""),
  adCopies: z
    .array(
      z.object({
        platform: PlatformEnum,
        angle: z.string().max(80),
        headline: z.string().max(300),
        primaryText: z.string().max(1500),
        cta: z.string().max(80).optional().default("")
      })
    )
    .max(25)
    .optional()
    .default([]),
  creativesCount: z.number().min(0).max(50).optional().default(0)
});

const StudioLaunchGuideSchema = z.object({
  campaignName: z.string().min(1).max(180),
  platforms: z.array(PlatformEnum).min(1).max(3),
  objective: ObjectiveEnum,
  businessInfo: BusinessInfoSchema,
  targeting: z.record(z.string(), z.any()).optional().default({}),
  budget: z.record(z.string(), z.any()).optional().default({}),
  sampleCopy: z
    .array(
      z.object({
        platform: PlatformEnum,
        headline: z.string().max(300),
        primaryText: z.string().max(1000),
        cta: z.string().max(80).optional().default("")
      })
    )
    .max(10)
    .optional()
    .default([]),
  creativesSummary: z.array(z.string().max(200)).max(12).optional().default([])
});

const StudioAssistantSchema = z.object({
  message: z.string().trim().min(1).max(1200),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(1200)
      })
    )
    .max(12)
    .optional()
    .default([]),
  campaignContext: z.record(z.string(), z.any()),
  brandContext: z.record(z.string(), z.any()).optional().default({})
});

const STUDIO_SYSTEM_INSTRUCTION = `You are a Senior Paid Social Media Strategist & Ads Operations Advisor for Meta Ads Manager (Facebook & Instagram) and X (Twitter) Ads Manager.
STRICT GUIDELINES:
1. Write practical, transparent, non-hyped recommendations specifically grounded in the user's business, platforms, and objective.
2. NEVER promise or fabricate guaranteed ROI, ROAS, click volume, or revenue outcomes. Phrase benchmarks strictly as test hypotheses or monitoring ranges.
3. Explicitly respect platform advertising policies: Meta Special Ad Categories (housing, employment, credit, social issues), prohibited personal attributes ("Are you overweight/broke?"), unrealistic claims, and X Ads 280-character post constraints.
4. Keep explanations beginner-friendly without dumbing down operational accuracy.
5. Return ONLY valid JSON matching the exact schema requested.`;

function sanitizeStringsArray(arr: unknown, maxItems = 12, maxLen = 220): string[] {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((x) => String(x || "").trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function createCampaignStudioRouter(deps: CampaignRouterDeps) {
  const router = Router();

  /**
   * POST /api/campaigns/studio/strategy (4 credits)
   * Generates a 10-section advertising strategy grounded in platforms, objective, and brand DNA.
   */
  router.post("/strategy", requireAuth, async (req, res) => {
    const parsed = StudioStrategySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: parsed.error.errors[0]?.message || "Invalid studio strategy request."
      });
    }

    const uid = req.auth!.uid;
    const cost = 4;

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

      const { platforms, objective, businessInfo, focusSection } = parsed.data;
      const prompt = [
        `SELECTED PLATFORMS: ${platforms.join(", ").toUpperCase()}`,
        `CAMPAIGN OBJECTIVE: ${objective}`,
        focusSection ? `REGENERATE FOCUS NOTE: Emphasize and refresh section "${focusSection}".` : "",
        "",
        "BUSINESS & CAMPAIGN CONTEXT:",
        `- Business Name: ${businessInfo.businessName}`,
        `- Industry: ${businessInfo.industry}`,
        `- Product / Service: ${businessInfo.productService || "Core offering"}`,
        `- Offer / Value Prop: ${businessInfo.offerValueProp}`,
        `- Campaign Angle: ${businessInfo.campaignAngle}`,
        `- Target Audience: ${businessInfo.targetAudienceSummary}`,
        `- Geography: ${businessInfo.targetGeography}`,
        `- Website / Landing Page: ${businessInfo.websiteUrl || "Not specified yet"}`,
        `- Primary CTA: ${businessInfo.primaryCta}`,
        businessInfo.promoCodeOrOffer ? `- Promo / Bonus: ${businessInfo.promoCodeOrOffer}` : "",
        `- Brand Tone: ${businessInfo.brandTone}`,
        businessInfo.additionalNotes ? `- Additional Notes: ${businessInfo.additionalNotes}` : "",
        "",
        "TASK:",
        "Produce a clear, actionable 10-part Campaign Strategy tailored strictly to the selected platforms above.",
        "Do NOT guarantee ROAS or results. Keep guidance honest and practical for manual setup in Meta Ads Manager and/or X Ads Manager.",
        "Return ONLY valid JSON matching:",
        JSON.stringify(
          {
            recommendedApproach: "string (3-4 sentences explaining the strategic campaign structure)",
            objectiveExplanation: "string (how the selected objective optimizes ad delivery across the chosen platforms)",
            recommendedPlatformsAndPlacements: "string (specific placements across selected platforms: e.g., FB Feed, IG Stories/Reels, X Timeline)",
            funnelAndMessagingDirection: "string (cold -> warm messaging progression and landing page alignment)",
            targetAudienceStrategy: "string (interest, demographic, and warm retargeting audience structure)",
            creativeStrategy: "string (visual formats, aspect ratios, thumb-stop hooks, and video script cues)",
            adCopyStrategy: "string (messaging angles to test and platform copy length nuances)",
            budgetAndTestingStrategy: "string (how to split testing vs winning ads over the campaign window without fake promises)",
            optimizationAndLaunchTips: "string (what to review in first 72 hours, frequency checks, and manual checklist tips)",
            recommendedKeyMetrics: ["string (4-6 concise metrics to watch inside Ads Manager)"],
            beginnerNotes: "string (1-2 friendly sentences explaining what to expect as you configure Ads Manager manually)"
          },
          null,
          2
        )
      ]
        .filter(Boolean)
        .join("\n");

      const aiData = await generateOpenAIJson<any>({
        systemInstruction: STUDIO_SYSTEM_INSTRUCTION,
        prompt,
        model: STUDIO_MODEL,
        temperature: 0.6,
        maxTokens: 3200
      });

      const strategy = {
        recommendedApproach: String(aiData.recommendedApproach || "").slice(0, 1500),
        objectiveExplanation: String(aiData.objectiveExplanation || "").slice(0, 1200),
        recommendedPlatformsAndPlacements: String(aiData.recommendedPlatformsAndPlacements || "").slice(0, 1200),
        funnelAndMessagingDirection: String(aiData.funnelAndMessagingDirection || "").slice(0, 1200),
        targetAudienceStrategy: String(aiData.targetAudienceStrategy || "").slice(0, 1200),
        creativeStrategy: String(aiData.creativeStrategy || "").slice(0, 1200),
        adCopyStrategy: String(aiData.adCopyStrategy || "").slice(0, 1200),
        budgetAndTestingStrategy: String(aiData.budgetAndTestingStrategy || "").slice(0, 1200),
        optimizationAndLaunchTips: String(aiData.optimizationAndLaunchTips || "").slice(0, 1200),
        recommendedKeyMetrics: sanitizeStringsArray(aiData.recommendedKeyMetrics, 8, 120),
        beginnerNotes: String(aiData.beginnerNotes || "").slice(0, 800),
        generatedAt: new Date().toISOString()
      };

      const deduction = await deps.performCreditDeduction(uid, cost, {
        endpoint: "/api/campaigns/studio/strategy",
        action: "campaign_studio_strategy"
      });

      return res.json({
        success: true,
        strategy,
        remainingCredits: deduction.remaining
      });
    } catch (err) {
      const mapped = mapOpenAIErrorStatus(err, "CAMPAIGN STUDIO STRATEGY AI");
      return res.status(mapped.status).json({
        success: false,
        error: mapped.code,
        message: mapped.message
      });
    }
  });

  /**
   * POST /api/campaigns/studio/targeting (3 credits)
   * Generates AI Audience Targeting & Platform Compliance Guidance.
   */
  router.post("/targeting", requireAuth, async (req, res) => {
    const parsed = StudioTargetingSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: parsed.error.errors[0]?.message || "Invalid audience targeting request."
      });
    }

    const uid = req.auth!.uid;
    const cost = 3;

    try {
      const available = await deps.getUserAvailableCredits(uid);
      if (available < cost) {
        return res.status(402).json({
          success: false,
          error: "INSUFFICIENT_CREDITS",
          required: cost,
          available,
          message: `Generating AI Audience Targeting requires ${cost} credits (${available} remaining).`
        });
      }

      const { platforms, objective, businessInfo, geographyHint } = parsed.data;
      const prompt = [
        `PLATFORMS: ${platforms.join(", ").toUpperCase()}`,
        `OBJECTIVE: ${objective}`,
        `BUSINESS: ${businessInfo.businessName} (${businessInfo.industry})`,
        `OFFER: ${businessInfo.productService} — ${businessInfo.offerValueProp}`,
        `TARGET AUDIENCE HINT: ${businessInfo.targetAudienceSummary}`,
        `GEOGRAPHY: ${geographyHint || businessInfo.targetGeography}`,
        "",
        "TASK:",
        "Recommend structured paid advertising audience targeting settings plus explicit platform policy compliance notes.",
        "Determine if this offer might trigger Meta Special Ad Categories ('housing' | 'employment' | 'credit' | 'social_political' | 'none').",
        "Return ONLY valid JSON matching:",
        JSON.stringify(
          {
            countries: ["string"],
            statesOrRegions: ["string"],
            citiesOrLocalAreas: ["string"],
            ageMin: 22,
            ageMax: 55,
            gender: "all | female | male | not_restricted",
            languages: ["English"],
            interests: ["string (6-10 realistic Meta/X interest tags)"],
            behaviors: ["string (3-5 buyer behaviors or conversation signals)"],
            retargetingSuggestions: ["string (3 practical custom audience ideas: website visitors, video/post engagers, past leads)"],
            platformAudienceTips: {
              meta: "string (how to layer or keep broad Advantage+ audience in Meta Ads Manager)",
              x: "string (keyword, follower-lookalike, and conversation targeting tips for X Ads Manager)"
            },
            specialAdCategory: "none | housing | employment | credit | social_political",
            policyComplianceNotes: ["string (explicit age/gender/interest restriction reminders for compliance)"]
          },
          null,
          2
        )
      ].join("\n");

      const aiData = await generateOpenAIJson<any>({
        systemInstruction: STUDIO_SYSTEM_INSTRUCTION,
        prompt,
        model: STUDIO_MODEL,
        temperature: 0.5,
        maxTokens: 2200
      });

      const ageMin = Math.min(64, Math.max(18, Number(aiData.ageMin) || 21));
      const ageMax = Math.min(65, Math.max(ageMin, Number(aiData.ageMax) || 55));
      const gender = ["all", "female", "male", "not_restricted"].includes(aiData.gender) ? aiData.gender : "all";
      const specialAdCategory = ["none", "housing", "employment", "credit", "social_political"].includes(
        aiData.specialAdCategory
      )
        ? aiData.specialAdCategory
        : "none";

      const targeting = {
        mode: "ai" as const,
        countries: sanitizeStringsArray(aiData.countries, 8, 80),
        statesOrRegions: sanitizeStringsArray(aiData.statesOrRegions, 8, 80),
        citiesOrLocalAreas: sanitizeStringsArray(aiData.citiesOrLocalAreas, 8, 80),
        ageMin,
        ageMax,
        gender,
        languages: sanitizeStringsArray(aiData.languages, 5, 40),
        interests: sanitizeStringsArray(aiData.interests, 14, 80),
        behaviors: sanitizeStringsArray(aiData.behaviors, 8, 80),
        retargetingSuggestions: sanitizeStringsArray(aiData.retargetingSuggestions, 6, 180),
        platformAudienceTips: {
          meta: String(aiData.platformAudienceTips?.meta || "").slice(0, 600),
          x: String(aiData.platformAudienceTips?.x || "").slice(0, 600)
        },
        specialAdCategory,
        policyComplianceNotes: sanitizeStringsArray(aiData.policyComplianceNotes, 6, 260)
      };

      const deduction = await deps.performCreditDeduction(uid, cost, {
        endpoint: "/api/campaigns/studio/targeting",
        action: "campaign_studio_targeting"
      });

      return res.json({
        success: true,
        targeting,
        remainingCredits: deduction.remaining
      });
    } catch (err) {
      const mapped = mapOpenAIErrorStatus(err, "CAMPAIGN STUDIO TARGETING AI");
      return res.status(mapped.status).json({
        success: false,
        error: mapped.code,
        message: mapped.message
      });
    }
  });

  /**
   * POST /api/campaigns/studio/ad-copy (4 credits)
   * Generates platform-adapted ad copy variations + optional video ad scripts/storyboards.
   */
  router.post("/ad-copy", requireAuth, async (req, res) => {
    const parsed = StudioAdCopySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: parsed.error.errors[0]?.message || "Invalid ad copy request."
      });
    }

    const uid = req.auth!.uid;
    const cost = 4;

    try {
      const available = await deps.getUserAvailableCredits(uid);
      if (available < cost) {
        return res.status(402).json({
          success: false,
          error: "INSUFFICIENT_CREDITS",
          required: cost,
          available,
          message: `Generating Platform Ad Copy requires ${cost} credits (${available} remaining).`
        });
      }

      const {
        platforms,
        objective,
        businessInfo,
        strategySummary,
        targetingSummary,
        angles,
        includeVideoScripts
      } = parsed.data;

      const requestedAngles =
        angles && angles.length > 0
          ? angles
          : [
              "problem_solution",
              "benefit_driven",
              "emotional_appeal",
              "social_proof",
              "promotional_offer",
              "product_focused",
              "storytelling"
            ];

      const prompt = [
        `SELECTED PLATFORMS: ${platforms.join(", ").toUpperCase()}`,
        `OBJECTIVE: ${objective}`,
        `BUSINESS: ${businessInfo.businessName} (${businessInfo.industry})`,
        `OFFER: ${businessInfo.productService} — ${businessInfo.offerValueProp}`,
        `CAMPAIGN ANGLE: ${businessInfo.campaignAngle}`,
        `PRIMARY CTA: ${businessInfo.primaryCta}`,
        `BRAND TONE: ${businessInfo.brandTone}`,
        businessInfo.promoCodeOrOffer ? `PROMO / OFFER: ${businessInfo.promoCodeOrOffer}` : "",
        strategySummary ? `STRATEGY CONTEXT: ${strategySummary}` : "",
        targetingSummary ? `TARGETING CONTEXT: ${targetingSummary}` : "",
        `ANGLES TO COVER: ${requestedAngles.join(", ")}`,
        "",
        "PLATFORM COPY RULES:",
        "- If 'facebook' is selected: generate punchy Feed variations with clear primaryText (2-4 sentences), tight headline (<=40-60 chars), and concise linkDescription.",
        "- If 'instagram' is selected: generate mobile-first captions with thumb-stop opening line, 3-5 focused hashtags, and clear headline.",
        "- If 'x' is selected: keep primaryText STRICTLY <= 250 characters (leaving room for a URL in X's 280-char limit), tight card headline, and 1-2 relevant hashtags max.",
        "- Every variation MUST avoid personal-attribute accusations ('Are you struggling/overweight/broke?') and avoid unverified income/medical guarantees.",
        includeVideoScripts
          ? "- Also produce 1 crisp 20-30s Video Ad Script & Storyboard per selected platform (explicitly script/production guidance, no rendered video claim)."
          : "",
        "",
        "Return ONLY valid JSON matching:",
        JSON.stringify(
          {
            adCopies: [
              {
                platform: "facebook | instagram | x",
                angle: "problem_solution | benefit_driven | emotional_appeal | social_proof | promotional_offer | product_focused | storytelling",
                angleLabel: "string",
                headline: "string",
                primaryText: "string",
                linkDescription: "string",
                cta: "string",
                hashtags: ["#tag"],
                policyCheckNote: "string (short compliance note verifying clean claims)"
              }
            ],
            videoScripts: [
              {
                platform: "facebook | instagram | x",
                title: "string",
                durationSeconds: 30,
                hook0to3s: "string",
                body3to15s: "string",
                offerCta15to30s: "string",
                visualShots: ["string"],
                onScreenText: ["string"],
                productionGuidance: "string"
              }
            ]
          },
          null,
          2
        )
      ]
        .filter(Boolean)
        .join("\n");

      const aiData = await generateOpenAIJson<any>({
        systemInstruction: STUDIO_SYSTEM_INSTRUCTION,
        prompt,
        model: STUDIO_MODEL,
        temperature: 0.7,
        maxTokens: 5200
      });

      const angleLabels: Record<string, string> = {
        problem_solution: "Problem-Solution",
        benefit_driven: "Benefit-Driven",
        emotional_appeal: "Emotional Appeal",
        social_proof: "Social Proof",
        promotional_offer: "Promotional Offer",
        product_focused: "Product-Focused",
        storytelling: "Storytelling"
      };

      const adCopies = (Array.isArray(aiData.adCopies) ? aiData.adCopies : [])
        .filter((item: any) => platforms.includes(item.platform))
        .slice(0, 21)
        .map((item: any, idx: number) => {
          const angle = angleLabels[item.angle] ? item.angle : requestedAngles[idx % requestedAngles.length];
          let primaryText = String(item.primaryText || "").trim().slice(0, 2400);
          if (item.platform === "x" && primaryText.length > 265) {
            primaryText = `${primaryText.slice(0, 260).trim()}…`;
          }
          return {
            id: `copy_${Date.now()}_${idx + 1}`,
            platform: item.platform,
            angle,
            angleLabel: String(item.angleLabel || angleLabels[angle] || "Direct Response").slice(0, 60),
            headline: String(item.headline || businessInfo.productService).slice(0, 200),
            primaryText,
            linkDescription: String(item.linkDescription || "").slice(0, 160),
            cta: String(item.cta || businessInfo.primaryCta || "Learn More").slice(0, 60),
            hashtags: sanitizeStringsArray(item.hashtags, 5, 40),
            policyCheckNote: String(item.policyCheckNote || "Reviewed for clean platform policy framing.").slice(0, 220),
            isFavorite: false,
            updatedAt: new Date().toISOString()
          };
        });

      const videoScripts = includeVideoScripts
        ? (Array.isArray(aiData.videoScripts) ? aiData.videoScripts : [])
            .filter((v: any) => platforms.includes(v.platform))
            .slice(0, 6)
            .map((v: any, idx: number) => ({
              id: `vid_${Date.now()}_${idx + 1}`,
              platform: v.platform,
              title: String(v.title || `${v.platform.toUpperCase()} Video Ad Concept ${idx + 1}`).slice(0, 140),
              durationSeconds: Math.min(60, Math.max(10, Number(v.durationSeconds) || 30)),
              hook0to3s: String(v.hook0to3s || "").slice(0, 400),
              body3to15s: String(v.body3to15s || "").slice(0, 600),
              offerCta15to30s: String(v.offerCta15to30s || "").slice(0, 400),
              visualShots: sanitizeStringsArray(v.visualShots, 6, 180),
              onScreenText: sanitizeStringsArray(v.onScreenText, 6, 100),
              productionGuidance: String(
                v.productionGuidance ||
                  "Script & storyboard guide only — film natively or record voiceover matching your brand colors."
              ).slice(0, 400)
            }))
        : [];

      const deduction = await deps.performCreditDeduction(uid, cost, {
        endpoint: "/api/campaigns/studio/ad-copy",
        action: "campaign_studio_ad_copy"
      });

      return res.json({
        success: true,
        adCopies,
        videoScripts,
        remainingCredits: deduction.remaining
      });
    } catch (err) {
      const mapped = mapOpenAIErrorStatus(err, "CAMPAIGN STUDIO AD COPY AI");
      return res.status(mapped.status).json({
        success: false,
        error: mapped.code,
        message: mapped.message
      });
    }
  });

  /**
   * POST /api/campaigns/studio/audit (2 credits)
   * Runs AI Readiness & Ad Policy Review Audit on the complete campaign.
   */
  router.post("/audit", requireAuth, async (req, res) => {
    const parsed = StudioAuditSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: parsed.error.errors[0]?.message || "Invalid campaign audit request."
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
          message: `Running Campaign Readiness Audit requires ${cost} credits (${available} remaining).`
        });
      }

      const payload = parsed.data;
      const prompt = [
        `CAMPAIGN: ${payload.campaignName}`,
        `PLATFORMS: ${payload.platforms.join(", ").toUpperCase()}`,
        `OBJECTIVE: ${payload.objective}`,
        `BUSINESS INFO: ${JSON.stringify(payload.businessInfo)}`,
        `STRATEGY GENERATED: ${payload.hasStrategy ? "Yes" : "No"}`,
        `TARGETING: ${payload.targetingSummary || "Not specified"}`,
        `BUDGET & DATES: ${payload.budgetSummary || "Not specified"}`,
        `CREATIVES COUNT: ${payload.creativesCount}`,
        `AD COPIES SAMPLE: ${JSON.stringify(payload.adCopies.slice(0, 12))}`,
        "",
        "TASK:",
        "Perform an honest, thorough pre-launch QA and Meta/X Advertising Policy compliance audit.",
        "Check: message match with objective & destination URL, X 280-char post limit compliance, personal attribute risks, missing fields, Special Ad Category triggers, and creative coverage.",
        "Return ONLY valid JSON matching:",
        JSON.stringify(
          {
            readinessScore: 82,
            readinessLabel: "Strong — Ready With Minor Tweaks | Needs Attention | Launch Ready",
            strengths: ["string (3-5 concrete strengths)"],
            warnings: ["string (gaps, missing URLs, weak alignment, budget cautions)"],
            policyComplianceFlags: ["string (Meta/X policy items to double-check before submission)"],
            improvementActions: [
              { section: "Targeting | Budget | Ad Copy | Creatives | Destination", recommendation: "string" }
            ]
          },
          null,
          2
        )
      ].join("\n");

      const aiData = await generateOpenAIJson<any>({
        systemInstruction: STUDIO_SYSTEM_INSTRUCTION,
        prompt,
        model: STUDIO_MODEL,
        temperature: 0.4,
        maxTokens: 2000
      });

      const audit = {
        readinessScore: Math.min(100, Math.max(0, Number(aiData.readinessScore) || 70)),
        readinessLabel: String(aiData.readinessLabel || "Ready for Review").slice(0, 80),
        strengths: sanitizeStringsArray(aiData.strengths, 8, 240),
        warnings: sanitizeStringsArray(aiData.warnings, 8, 240),
        policyComplianceFlags: sanitizeStringsArray(aiData.policyComplianceFlags, 8, 260),
        improvementActions: (Array.isArray(aiData.improvementActions) ? aiData.improvementActions : [])
          .slice(0, 8)
          .map((item: any) => ({
            section: String(item.section || "General").slice(0, 60),
            recommendation: String(item.recommendation || "").slice(0, 280)
          })),
        auditedAt: new Date().toISOString()
      };

      const deduction = await deps.performCreditDeduction(uid, cost, {
        endpoint: "/api/campaigns/studio/audit",
        action: "campaign_studio_audit"
      });

      return res.json({
        success: true,
        audit,
        remainingCredits: deduction.remaining
      });
    } catch (err) {
      const mapped = mapOpenAIErrorStatus(err, "CAMPAIGN STUDIO AUDIT AI");
      return res.status(mapped.status).json({
        success: false,
        error: mapped.code,
        message: mapped.message
      });
    }
  });

  /**
   * POST /api/campaigns/studio/launch-guide (2 credits)
   * Prepares step-by-step manual setup instructions for Meta Ads Manager and X Ads Manager.
   */
  router.post("/launch-guide", requireAuth, async (req, res) => {
    const parsed = StudioLaunchGuideSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: parsed.error.errors[0]?.message || "Invalid launch guide request."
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
          message: `Generating Campaign Launch Guide requires ${cost} credits (${available} remaining).`
        });
      }

      const payload = parsed.data;
      const usesMeta = payload.platforms.includes("facebook") || payload.platforms.includes("instagram");
      const usesX = payload.platforms.includes("x");

      const prompt = [
        `CAMPAIGN NAME: ${payload.campaignName}`,
        `PLATFORMS: ${payload.platforms.join(", ").toUpperCase()}`,
        `OBJECTIVE: ${payload.objective}`,
        `BUSINESS: ${JSON.stringify(payload.businessInfo)}`,
        `TARGETING: ${JSON.stringify(payload.targeting)}`,
        `BUDGET: ${JSON.stringify(payload.budget)}`,
        `SAMPLE COPY: ${JSON.stringify(payload.sampleCopy)}`,
        `CREATIVES READY: ${payload.creativesSummary.join(" | ") || "Static visuals prepared"}`,
        "",
        "TASK:",
        "Build a clear, beginner-friendly MANUAL Launch Guide showing the exact clicks, levels, and field values the user should enter inside:",
        usesMeta ? "- Meta Ads Manager (covering Facebook and/or Instagram)" : "- Meta Ads Manager (omit steps if not selected)",
        usesX ? "- X Ads Manager (omit steps if not selected)" : "- X Ads Manager (omit steps if not selected)",
        "Explicitly emphasize that NovaContentAI prepares these assets and instructions; the user creates & publishes manually in their own ad account.",
        "Return ONLY valid JSON matching:",
        JSON.stringify(
          {
            overviewNote: "string",
            metaAdsManagerSteps: usesMeta
              ? [
                  {
                    stepNumber: 1,
                    title: "string",
                    level: "Campaign | Ad Set / Ad Group | Ad / Creative | Pre-Launch",
                    instructions: ["string"],
                    fieldValues: [{ label: "string", value: "string" }]
                  }
                ]
              : [],
            xAdsManagerSteps: usesX
              ? [
                  {
                    stepNumber: 1,
                    title: "string",
                    level: "Campaign | Ad Set / Ad Group | Ad / Creative | Pre-Launch",
                    instructions: ["string"],
                    fieldValues: [{ label: "string", value: "string" }]
                  }
                ]
              : [],
            preLaunchChecklist: ["string (5-7 manual verification checks before hitting Publish)"]
          },
          null,
          2
        )
      ].join("\n");

      const aiData = await generateOpenAIJson<any>({
        systemInstruction: STUDIO_SYSTEM_INSTRUCTION,
        prompt,
        model: STUDIO_MODEL,
        temperature: 0.4,
        maxTokens: 3600
      });

      const normalizeSteps = (arr: any[]) =>
        (Array.isArray(arr) ? arr : []).slice(0, 10).map((s: any, idx: number) => ({
          stepNumber: Number(s.stepNumber) || idx + 1,
          title: String(s.title || `Step ${idx + 1}`).slice(0, 120),
          level: ["Campaign", "Ad Set / Ad Group", "Ad / Creative", "Pre-Launch"].includes(s.level)
            ? s.level
            : "Campaign",
          instructions: sanitizeStringsArray(s.instructions, 8, 280),
          fieldValues: Array.isArray(s.fieldValues)
            ? s.fieldValues.slice(0, 8).map((fv: any) => ({
                label: String(fv.label || "").slice(0, 80),
                value: String(fv.value || "").slice(0, 320)
              }))
            : []
        }));

      const launchGuide = {
        generatedAt: new Date().toISOString(),
        overviewNote: String(
          aiData.overviewNote ||
            "Follow these exact manual steps inside your advertising account. Direct auto-publishing is intentionally disabled in this version."
        ).slice(0, 500),
        metaAdsManagerSteps: usesMeta ? normalizeSteps(aiData.metaAdsManagerSteps) : [],
        xAdsManagerSteps: usesX ? normalizeSteps(aiData.xAdsManagerSteps) : [],
        preLaunchChecklist: sanitizeStringsArray(aiData.preLaunchChecklist, 10, 220)
      };

      const deduction = await deps.performCreditDeduction(uid, cost, {
        endpoint: "/api/campaigns/studio/launch-guide",
        action: "campaign_studio_launch_guide"
      });

      return res.json({
        success: true,
        launchGuide,
        remainingCredits: deduction.remaining
      });
    } catch (err) {
      const mapped = mapOpenAIErrorStatus(err, "CAMPAIGN STUDIO LAUNCH GUIDE AI");
      return res.status(mapped.status).json({
        success: false,
        error: mapped.code,
        message: mapped.message
      });
    }
  });

  /**
   * POST /api/campaigns/studio/assistant (1 credit)
   * Interactive AI Campaign Assistant grounded in active campaign + Brand DNA.
   */
  router.post("/assistant", requireAuth, async (req, res) => {
    const parsed = StudioAssistantSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: parsed.error.errors[0]?.message || "Invalid assistant message."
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
          message: `Using the AI Campaign Assistant requires ${cost} credit (${available} remaining).`
        });
      }

      const { message, history, campaignContext, brandContext } = parsed.data;
      const historyBlock = history
        .slice(-8)
        .map((m) => `${m.role === "user" ? "USER" : "ASSISTANT"}: ${m.content}`)
        .join("\n");

      const prompt = [
        "ACTIVE BRAND BLUEPRINT & DNA:",
        JSON.stringify(brandContext).slice(0, 1800),
        "",
        "ACTIVE CAMPAIGN STATE:",
        JSON.stringify(campaignContext).slice(0, 3200),
        "",
        historyBlock ? `RECENT CONVERSATION:\n${historyBlock}\n` : "",
        `USER QUESTION / REQUEST: "${message}"`,
        "",
        "TASK:",
        "Provide clear, direct advertising advice grounded strictly in this user's campaign, platforms (Meta Facebook/Instagram and/or X), and brand.",
        "If the user asked to refine/update a specific part of their campaign (businessInfo, aiStrategy, targeting, budget, or add a fresh adCopy), optionally include `suggestedPatch` with clean JSON updates that the app can apply with 1 click. Otherwise set `suggestedPatch` to null.",
        "Return ONLY valid JSON matching:",
        JSON.stringify(
          {
            reply: "string (clear, helpful response with bullet takeaways if helpful)",
            suggestedPatch: null
          },
          null,
          2
        )
      ]
        .filter(Boolean)
        .join("\n");

      const aiData = await generateOpenAIJson<any>({
        systemInstruction: STUDIO_SYSTEM_INSTRUCTION,
        prompt,
        model: STUDIO_MODEL,
        temperature: 0.6,
        maxTokens: 1800
      });

      let suggestedPatch: any = undefined;
      if (
        aiData.suggestedPatch &&
        typeof aiData.suggestedPatch === "object" &&
        ["businessInfo", "aiStrategy", "targeting", "budget", "adCopy"].includes(aiData.suggestedPatch.section) &&
        aiData.suggestedPatch.updates &&
        typeof aiData.suggestedPatch.updates === "object"
      ) {
        suggestedPatch = {
          section: aiData.suggestedPatch.section,
          summary: String(aiData.suggestedPatch.summary || "Apply recommended campaign update").slice(0, 160),
          updates: aiData.suggestedPatch.updates
        };
      }

      const deduction = await deps.performCreditDeduction(uid, cost, {
        endpoint: "/api/campaigns/studio/assistant",
        action: "campaign_studio_assistant"
      });

      return res.json({
        success: true,
        reply: String(aiData.reply || "Here is my recommendation based on your campaign setup.").slice(0, 3000),
        suggestedPatch,
        remainingCredits: deduction.remaining
      });
    } catch (err) {
      const mapped = mapOpenAIErrorStatus(err, "CAMPAIGN ASSISTANT AI");
      return res.status(mapped.status).json({
        success: false,
        error: mapped.code,
        message: mapped.message
      });
    }
  });

  return router;
}
