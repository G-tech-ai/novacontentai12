import { Router } from "express";
import { z } from "zod";
import { GoogleGenAI, Type } from "@google/genai";
import { requireAuth } from "../middleware/authMiddleware";
import { generateOpenAIJson, hasOpenAIApiKey, mapOpenAIErrorStatus } from "../services/openaiClient";

const PA_TEXT_MODEL = "gemini-4-hydrogen";

const ContextSchema = z.object({
  projectId: z.string().max(128).optional().default("proj_default"),
  businessName: z.string().min(1).max(160),
  industryNiche: z.string().max(160).optional().default("B2B SaaS"),
  tagline: z.string().max(240).optional().default(""),
  targetAudience: z.string().max(240).optional().default("Founders & Operators"),
  coreOffer: z.string().max(300).optional().default("High-Converting Growth Platform"),
  valueProposition: z.string().max(400).optional().default(""),
  positioning: z.string().max(400).optional().default(""),
  painPoints: z.array(z.string().max(240)).max(8).optional().default([]),
  differentiators: z.array(z.string().max(240)).max(8).optional().default([]),
  pricePoint: z.string().max(80).optional().default("$97/mo"),
  brandTone: z.string().max(160).optional().default("Sharp, editorial, conversion-driven"),
  primaryCta: z.string().max(80).optional().default("Get Started"),
  guarantee: z.string().max(240).optional().default("30-Day Performance Guarantee"),
  cofounderDecisions: z.array(z.string().max(300)).max(8).optional().default([])
});

const PageMetaSchema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().min(1).max(160),
  slug: z.string().min(1).max(160),
  type: z.enum([
    "landing",
    "optin",
    "checkout",
    "upsell",
    "thank_you",
    "webinar_registration",
    "webinar_confirmation",
    "webinar_replay",
    "product_sales"
  ]),
  goal: z.string().max(300).optional().default(""),
  summary: z.string().max(400).optional().default(""),
  plannedSections: z.array(z.string().max(64)).min(1).max(20)
});

const ExistingSectionInputSchema = z.object({
  id: z.string().min(1).max(128),
  type: z.string().min(1).max(64),
  name: z.string().max(120).optional(),
  locked: z.boolean().optional(),
  badge: z.string().max(160).optional(),
  headline: z.string().max(320).optional(),
  subheadline: z.string().max(600).optional(),
  primaryCtaText: z.string().max(120).optional(),
  secondaryCtaText: z.string().max(120).optional(),
  guaranteeText: z.string().max(280).optional(),
  navLinks: z.array(z.string().max(60)).max(8).optional(),
  footerLinks: z.array(z.string().max(60)).max(8).optional(),
  visualTag: z.string().max(120).optional(),
  proofMetric: z.string().max(120).optional(),
  items: z
    .array(
      z.object({
        title: z.string().max(180),
        description: z.string().max(450),
        badge: z.string().max(80).optional(),
        price: z.string().max(60).optional()
      })
    )
    .max(12)
    .optional()
});

const GeneratePageRequestSchema = z.object({
  context: ContextSchema,
  page: PageMetaSchema,
  allPages: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        slug: z.string(),
        type: z.string()
      })
    )
    .max(20)
    .optional()
    .default([]),
  existingSections: z.array(ExistingSectionInputSchema).max(25).optional().default([]),
  creativeBrief: z.string().max(600).optional().default("")
});

const RegenerateBlockRequestSchema = z.object({
  context: ContextSchema,
  page: PageMetaSchema,
  section: ExistingSectionInputSchema,
  prompt: z.string().trim().min(2).max(800)
});

const ChatRequestSchema = z.object({
  context: ContextSchema,
  page: PageMetaSchema,
  section: ExistingSectionInputSchema.optional(),
  message: z.string().trim().min(1).max(1000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(1000)
      })
    )
    .max(12)
    .optional()
    .default([])
});

function isUsableGeminiApiKey(raw: string): boolean {
  if (!raw || raw.length < 20) return false;
  const lower = raw.toLowerCase();
  if (
    raw === "MY_GEMINI_API_KEY" ||
    lower === "undefined" ||
    lower === "null" ||
    lower.includes("placeholder") ||
    lower.includes("dummy") ||
    /^your[_-]/i.test(raw) ||
    /^replace[_-]/i.test(raw)
  ) {
    return false;
  }
  return true;
}

function tryResolveGeminiClient(): GoogleGenAI | null {
  const candidates = [
    process.env.GEMINI_API_KEY,
    process.env.GOOGLE_API_KEY,
    process.env.API_KEY
  ]
    .map((v) => (v || "").trim().replace(/^["']|["']$/g, ""))
    .filter(Boolean);

  const apiKey = candidates.find(isUsableGeminiApiKey) || "";
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}

function ensurePageArchitectProvider(): GoogleGenAI | null {
  const gemini = tryResolveGeminiClient();
  if (!gemini && !hasOpenAIApiKey()) {
    const err = new Error(
      "No active AI provider key is configured on the server. Please configure GEMINI_API_KEY or OPENAI_API_KEY in Settings > Secrets."
    );
    (err as any).statusCode = 500;
    throw err;
  }
  return gemini;
}

async function generatePageArchitectJsonWithFallback<T = any>(params: {
  gemini: GoogleGenAI | null;
  systemInstruction: string;
  prompt: string;
  responseSchema: Record<string, unknown>;
  schemaHint: string;
  actionLabel: string;
}): Promise<{ data: T; model: string }> {
  if (params.gemini) {
    try {
      const response = await params.gemini.models.generateContent({
        model: PA_TEXT_MODEL,
        contents: params.prompt,
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: "application/json",
          responseSchema: params.responseSchema as any
        }
      });
      const rawText = (response.text || "").trim();
      if (rawText) {
        return { data: parseAiJsonResponse<T>(rawText), model: PA_TEXT_MODEL };
      }
      if (!hasOpenAIApiKey()) {
        const emptyErr = new Error("AI returned an empty response. Please retry.");
        (emptyErr as any).statusCode = 422;
        throw emptyErr;
      }
    } catch (geminiErr) {
      if (!hasOpenAIApiKey()) {
        throw geminiErr;
      }
      console.warn(
        `[PAGE ARCHITECT] Gemini ${params.actionLabel} fallback -> OpenAI:`,
        geminiErr instanceof Error ? geminiErr.message : String(geminiErr)
      );
    }
  }

  const openAiPrompt = `${params.prompt}\n\n${params.schemaHint}`;
  const data = await generateOpenAIJson<T>({
    systemInstruction: params.systemInstruction,
    prompt: openAiPrompt,
    model: "gpt-4o-mini",
    temperature: 0.65,
    maxTokens: 4096
  });
  return { data, model: "gpt-4o-mini" };
}

function buildContextPromptBlock(
  ctx: z.infer<typeof ContextSchema>,
  page: z.infer<typeof PageMetaSchema>,
  allPages: Array<{ id?: string; name?: string; slug?: string; type?: string }> = []
): string {
  return [
    `BUSINESS IDENTITY:`,
    `- Brand Name: ${ctx.businessName}`,
    `- Industry / Niche: ${ctx.industryNiche}`,
    ctx.tagline ? `- Tagline: ${ctx.tagline}` : "",
    `- Target Audience (ICP): ${ctx.targetAudience}`,
    `- Core Offer: ${ctx.coreOffer} (${ctx.pricePoint})`,
    ctx.valueProposition ? `- Value Proposition: ${ctx.valueProposition}` : "",
    ctx.positioning ? `- Positioning: ${ctx.positioning}` : "",
    `- Brand Tone: ${ctx.brandTone}`,
    `- Primary CTA: ${ctx.primaryCta}`,
    `- Risk Reversal / Guarantee: ${ctx.guarantee}`,
    ctx.painPoints.length ? `- Key Audience Pain Points: ${ctx.painPoints.join(" | ")}` : "",
    ctx.differentiators.length ? `- Differentiators: ${ctx.differentiators.join(" | ")}` : "",
    ctx.cofounderDecisions.length
      ? `- Strategic Cofounder Directives: ${ctx.cofounderDecisions.join(" | ")}`
      : "",
    "",
    `CURRENT FUNNEL PAGE:`,
    `- Page Title: ${page.name} (${page.slug}, stage type: ${page.type})`,
    page.goal ? `- Conversion Goal: ${page.goal}` : "",
    page.summary ? `- Strategy Summary: ${page.summary}` : "",
    allPages.length
      ? `- Full Funnel Flow: ${allPages.map((p) => `${p.name || p.id || ''} (${p.slug || '/'})`).join(" -> ")}`
      : ""
  ]
    .filter(Boolean)
    .join("\n");
}

function mapGeminiErrorStatus(err: unknown): { status: number; message: string; code: string } {
  const statusFromErr = typeof (err as any)?.statusCode === "number" ? (err as any).statusCode : 0;
  const sdkStatus = typeof (err as any)?.status === "number" ? (err as any).status : 0;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();

  const isAuthOrConfigError =
    statusFromErr === 503 ||
    sdkStatus === 401 ||
    sdkStatus === 403 ||
    lower.includes("not configured") ||
    lower.includes("placeholder") ||
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("permission_denied");

  if (isAuthOrConfigError) {
    console.warn("[PAGE ARCHITECT AI AUTH]", { statusFromErr, sdkStatus, reason: "Missing or invalid GEMINI_API_KEY" });
  } else {
    console.error("[PAGE ARCHITECT AI ERROR]", { statusFromErr, sdkStatus, message: msg });
  }

  if (statusFromErr === 503 || lower.includes("not configured") || lower.includes("placeholder")) {
    return {
      status: 500,
      code: "AI_PROVIDER_NOT_CONFIGURED",
      message:
        "GEMINI_API_KEY is not configured on the server. Please check or select a valid GEMINI_API_KEY in Settings > Secrets."
    };
  }
  if (sdkStatus === 429 || lower.includes("429") || lower.includes("resource_exhausted")) {
    return {
      status: 429,
      code: "AI_RATE_LIMITED",
      message: "Gemini API rate limit reached. Please wait a moment and try again."
    };
  }
  if (
    sdkStatus === 401 ||
    sdkStatus === 403 ||
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("permission_denied")
  ) {
    return {
      status: 500,
      code: "AI_PROVIDER_AUTH_ERROR",
      message:
        "Gemini API credentials were rejected (API_KEY_INVALID). Please check or select a valid GEMINI_API_KEY in Settings > Secrets."
    };
  }
  if (lower.includes("timeout") || lower.includes("aborted")) {
    return {
      status: 500,
      code: "AI_PROVIDER_TIMEOUT",
      message: "Gemini generation timed out. Please retry."
    };
  }
  if (err instanceof SyntaxError || lower.includes("json")) {
    return {
      status: 422,
      code: "MALFORMED_AI_JSON",
      message: "AI returned incomplete JSON output. Please retry."
    };
  }
  return {
    status: 500,
    code: "AI_PROVIDER_ERROR",
    message: msg.slice(0, 220) || "AI page generation failed."
  };
}

function parseAiJsonResponse<T = any>(rawText: string): T {
  const stripped = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  return JSON.parse(stripped) as T;
}

const SECTION_COPY_SYSTEM_RULES = `You are a Principal Direct-Response Conversion Copywriter and Editorial Web Architect.
CRITICAL QUALITY RULES:
1. Write concrete, specific, credible conversion copy grounded strictly in the Business Identity provided.
2. NEVER use generic SaaS filler buzzwords: "supercharge", "empower", "unlock", "elevate", "unleash", "revolutionize", "seamless", "game-changer", "delve", "cutting-edge", or "next-gen".
3. Use real numeric specificity and concrete outcomes instead of vague fluff. Use ordinary realistic customer names (never "Alex Rivera" or "David K.") in testimonials, and avoid fabricated celebrity quotes.
4. Keep headlines punchy (6-12 words), subheadlines crisp (18-32 words), CTA labels action-first (2-5 words), and item descriptions tight (14-26 words).`;

export interface PageArchitectRouterDeps {
  performCreditDeduction: (
    userId: string,
    costOrType: number | string,
    reqInfo?: { endpoint?: string; action?: string }
  ) => Promise<{ cost: number; remaining: number }>;
  getUserAvailableCredits: (userId: string) => Promise<number>;
}

export function createPageArchitectRouter(deps: PageArchitectRouterDeps) {
  const router = Router();

  /**
   * POST /api/page-architect/generate-page
   * Generates bespoke full-page conversion copy + SEO metadata for a funnel step using Gemini.
   */
  router.post("/generate-page", requireAuth, async (req, res) => {
    const parsed = GeneratePageRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: parsed.error.errors[0]?.message || "Invalid Page Architect payload."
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
          message: `Generating a full AI page requires ${cost} credits, but you have ${available} remaining.`
        });
      }

      const ai = ensurePageArchitectProvider();
      const { context, page, allPages, existingSections, creativeBrief } = parsed.data;

      const unlockedSections = page.plannedSections.map((secType, idx) => {
        const match = existingSections[idx];
        return {
          index: idx,
          type: secType,
          locked: Boolean(match?.locked),
          currentHeadline: match?.headline || ""
        };
      });

      const prompt = [
        buildContextPromptBlock(context, page, allPages),
        creativeBrief ? `\nCREATIVE DIRECTION FROM USER:\n${creativeBrief}` : "",
        `\nPLANNED SECTIONS ON THIS PAGE (generate tailored conversion copy for every non-locked section in exact order):`,
        JSON.stringify(unlockedSections, null, 2),
        `\nREQUIREMENTS BY SECTION TYPE:`,
        `- navbar: headline = crisp brand wordmark, navLinks = 4 relevant section labels, primaryCtaText = short action CTA.`,
        `- hero: badge = crisp positioning tag, headline = high-converting hero headline, subheadline = clear outcome statement, primaryCtaText & secondaryCtaText, visualTag = short caption for visual preview.`,
        `- showcase: badge, headline, subheadline, items = 3 before/after or step-by-step items (title, description, badge like "STEP 01").`,
        `- amenities: badge, headline, subheadline, items = 4 specific deliverable/capability cards (title, description, badge like "CORE 01").`,
        `- optin_form: badge, headline, subheadline, primaryCtaText, items = 3 crisp opt-in value bullets.`,
        `- checkout_form: badge, headline, subheadline, primaryCtaText, guaranteeText, items = 2-3 value stack line items with price.`,
        `- upsell_offer: badge, headline, subheadline, primaryCtaText, secondaryCtaText (decline link text), items = 3 bonus items.`,
        `- webinar_registration: badge = event schedule line, headline = masterclass transformation hook, subheadline = who this live session helps and core takeaway, primaryCtaText = seat reservation button, items = 3 concrete training agenda secrets.`,
        `- webinar_confirmation: badge = seat confirmed label, headline = clear confirmation headline, subheadline = calendar & preparation instruction, primaryCtaText = add to calendar / join session button, items = 3 pre-session preparation steps.`,
        `- webinar_replay: badge = replay availability window, headline = replay training headline, subheadline = action-oriented session recap + limited-time offer bridge, primaryCtaText = claim offer / go to checkout CTA, items = 4 timestamped replay chapter highlights (title = topic, badge = "00:00" / "14:20", description = takeaway).`,
        `- product_offer: badge = flagship product tier label, headline = product offer stack headline, subheadline = tangible value breakdown and guarantee, primaryCtaText = buy now CTA, guaranteeText = risk reversal guarantee, items = 3-4 included product deliverables with price/value.`,
        `- testimonials: badge, headline, subheadline, items = 2 realistic customer proof quotes (title = full realistic name, badge = role & company, description = specific outcome quote).`,
        `- faq: badge, headline, subheadline, items = 4 buyer-objection FAQs (title = question, description = clear answer).`,
        `- cta: badge, headline, subheadline, primaryCtaText.`,
        `- footer: headline = copyright & brand line, footerLinks = 3 clean footer links.`,
        `\nAlso generate concise SEO metadata: seoTitle (<= 60 chars) and seoDescription (110-155 chars).`
      ]
        .filter(Boolean)
        .join("\n");

      const { data: generated, model: usedModel } = await generatePageArchitectJsonWithFallback<any>({
        gemini: ai,
        systemInstruction: SECTION_COPY_SYSTEM_RULES,
        prompt,
        actionLabel: "generate-page",
        schemaHint: `Return ONLY valid JSON: { "seoTitle": "string", "seoDescription": "string", "sections": [{ "index": 0, "type": "string", "badge": "string", "headline": "string", "subheadline": "string", "primaryCtaText": "string", "secondaryCtaText": "string", "guaranteeText": "string", "visualTag": "string", "proofMetric": "string", "navLinks": ["string"], "footerLinks": ["string"], "items": [{ "title": "string", "description": "string", "badge": "string", "price": "string" }] }] }`,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            seoTitle: { type: Type.STRING },
            seoDescription: { type: Type.STRING },
            sections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  index: { type: Type.INTEGER },
                  type: { type: Type.STRING },
                  badge: { type: Type.STRING },
                  headline: { type: Type.STRING },
                  subheadline: { type: Type.STRING },
                  primaryCtaText: { type: Type.STRING },
                  secondaryCtaText: { type: Type.STRING },
                  guaranteeText: { type: Type.STRING },
                  visualTag: { type: Type.STRING },
                  proofMetric: { type: Type.STRING },
                  navLinks: { type: Type.ARRAY, items: { type: Type.STRING } },
                  footerLinks: { type: Type.ARRAY, items: { type: Type.STRING } },
                  items: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: { type: Type.STRING },
                        description: { type: Type.STRING },
                        badge: { type: Type.STRING },
                        price: { type: Type.STRING }
                      },
                      required: ["title", "description"]
                    }
                  }
                },
                required: ["index", "type", "headline"]
              }
            }
          },
          required: ["seoTitle", "seoDescription", "sections"]
        }
      });

      if (!Array.isArray(generated?.sections) || generated.sections.length === 0) {
        return res.status(422).json({
          success: false,
          error: "AI_INVALID_SCHEMA",
          message: "AI response did not include generated sections."
        });
      }

      const deduction = await deps.performCreditDeduction(uid, cost, {
        endpoint: "/api/page-architect/generate-page",
        action: "page_architect_ai_generate"
      });
      res.setHeader("X-User-Remaining-Credits", String(deduction.remaining));
      res.setHeader("Access-Control-Expose-Headers", "X-User-Remaining-Credits");

      return res.json({
        success: true,
        seoTitle: String(generated.seoTitle || `${context.businessName} — ${page.name}`).slice(0, 140),
        seoDescription: String(generated.seoDescription || page.goal || context.valueProposition).slice(0, 240),
        sections: generated.sections,
        remainingCredits: deduction.remaining,
        model: usedModel
      });
    } catch (err) {
      const mapped = hasOpenAIApiKey() && !tryResolveGeminiClient()
        ? mapOpenAIErrorStatus(err, "PAGE ARCHITECT OPENAI")
        : mapGeminiErrorStatus(err);
      return res.status(mapped.status).json({
        success: false,
        error: mapped.code,
        message: mapped.message
      });
    }
  });

  /**
   * POST /api/page-architect/regenerate-block
   * Rewrites a single section block using Gemini based on custom user instruction.
   */
  router.post("/regenerate-block", requireAuth, async (req, res) => {
    const parsed = RegenerateBlockRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: parsed.error.errors[0]?.message || "Invalid block regeneration payload."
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
          message: `AI block rewrite requires ${cost} credits, but you have ${available} remaining.`
        });
      }

      const ai = ensurePageArchitectProvider();
      const { context, page, section, prompt: instruction } = parsed.data;

      const userPrompt = [
        buildContextPromptBlock(context, page),
        `\nTARGET SECTION TO REWRITE:`,
        JSON.stringify(
          {
            type: section.type,
            name: section.name,
            badge: section.badge,
            headline: section.headline,
            subheadline: section.subheadline,
            primaryCtaText: section.primaryCtaText,
            secondaryCtaText: section.secondaryCtaText,
            guaranteeText: section.guaranteeText,
            items: section.items
          },
          null,
          2
        ),
        `\nUSER INSTRUCTION:\n"${instruction}"`,
        `\nRewrite ONLY the copy fields appropriate for section type "${section.type}" while applying the user's instruction directly.`
      ].join("\n");

      const { data: patch, model: usedModel } = await generatePageArchitectJsonWithFallback<any>({
        gemini: ai,
        systemInstruction: SECTION_COPY_SYSTEM_RULES,
        prompt: userPrompt,
        actionLabel: "regenerate-block",
        schemaHint: `Return ONLY valid JSON: { "badge": "string", "headline": "string", "subheadline": "string", "primaryCtaText": "string", "secondaryCtaText": "string", "guaranteeText": "string", "visualTag": "string", "proofMetric": "string", "navLinks": ["string"], "footerLinks": ["string"], "items": [{ "title": "string", "description": "string", "badge": "string", "price": "string" }], "rationale": "string" }`,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            badge: { type: Type.STRING },
            headline: { type: Type.STRING },
            subheadline: { type: Type.STRING },
            primaryCtaText: { type: Type.STRING },
            secondaryCtaText: { type: Type.STRING },
            guaranteeText: { type: Type.STRING },
            visualTag: { type: Type.STRING },
            proofMetric: { type: Type.STRING },
            navLinks: { type: Type.ARRAY, items: { type: Type.STRING } },
            footerLinks: { type: Type.ARRAY, items: { type: Type.STRING } },
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  badge: { type: Type.STRING },
                  price: { type: Type.STRING }
                },
                required: ["title", "description"]
              }
            },
            rationale: { type: Type.STRING }
          },
          required: ["headline", "rationale"]
        }
      });

      const deduction = await deps.performCreditDeduction(uid, cost, {
        endpoint: "/api/page-architect/regenerate-block",
        action: "page_architect_ai_edit"
      });
      res.setHeader("X-User-Remaining-Credits", String(deduction.remaining));
      res.setHeader("Access-Control-Expose-Headers", "X-User-Remaining-Credits");

      return res.json({
        success: true,
        patch,
        remainingCredits: deduction.remaining,
        model: usedModel
      });
    } catch (err) {
      const mapped = hasOpenAIApiKey() && !tryResolveGeminiClient()
        ? mapOpenAIErrorStatus(err, "PAGE ARCHITECT BLOCK OPENAI")
        : mapGeminiErrorStatus(err);
      return res.status(mapped.status).json({
        success: false,
        error: mapped.code,
        message: mapped.message
      });
    }
  });

  /**
   * POST /api/page-architect/chat
   * Conversational AI Creative Director chat that diagnoses & optionally updates the active block.
   */
  router.post("/chat", requireAuth, async (req, res) => {
    const parsed = ChatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: parsed.error.errors[0]?.message || "Invalid AI chat payload."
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
          message: `Creative Director AI chat requires ${cost} credit, but you have ${available} remaining.`
        });
      }

      const ai = ensurePageArchitectProvider();
      const { context, page, section, message, history } = parsed.data;

      const conversationText = history
        .slice(-6)
        .map((m) => `${m.role === "user" ? "Founder" : "Creative Director"}: ${m.content}`)
        .join("\n");

      const prompt = [
        buildContextPromptBlock(context, page),
        section
          ? `\nSELECTED BLOCK ON CANVAS:\n${JSON.stringify(
              {
                id: section.id,
                type: section.type,
                name: section.name,
                badge: section.badge,
                headline: section.headline,
                subheadline: section.subheadline,
                primaryCtaText: section.primaryCtaText,
                secondaryCtaText: section.secondaryCtaText,
                guaranteeText: section.guaranteeText,
                items: section.items
              },
              null,
              2
            )}`
          : "\nNo specific block selected.",
        conversationText ? `\nRECENT CHAT:\n${conversationText}` : "",
        `\nFOUNDER MESSAGE:\n"${message}"`,
        `\nRespond with:\n1. assistantReply: concise 1-3 sentence strategic explanation of what you improved or recommend.\n2. shouldApplyPatch: true if the user asked to rewrite, sharpen, expand, shorten, or adjust copy/structure on the selected block; false if they only asked a question.\n3. patch: only populate fields to update on the selected block when shouldApplyPatch is true.`
      ]
        .filter(Boolean)
        .join("\n");

      const { data: result, model: usedModel } = await generatePageArchitectJsonWithFallback<any>({
        gemini: ai,
        systemInstruction: SECTION_COPY_SYSTEM_RULES,
        prompt,
        actionLabel: "chat",
        schemaHint: `Return ONLY valid JSON: { "assistantReply": "string", "shouldApplyPatch": true, "patch": { "badge": "string", "headline": "string", "subheadline": "string", "primaryCtaText": "string", "secondaryCtaText": "string", "guaranteeText": "string", "items": [{ "title": "string", "description": "string", "badge": "string", "price": "string" }] } }`,
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            assistantReply: { type: Type.STRING },
            shouldApplyPatch: { type: Type.BOOLEAN },
            patch: {
              type: Type.OBJECT,
              properties: {
                badge: { type: Type.STRING },
                headline: { type: Type.STRING },
                subheadline: { type: Type.STRING },
                primaryCtaText: { type: Type.STRING },
                secondaryCtaText: { type: Type.STRING },
                guaranteeText: { type: Type.STRING },
                items: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      description: { type: Type.STRING },
                      badge: { type: Type.STRING },
                      price: { type: Type.STRING }
                    },
                    required: ["title", "description"]
                  }
                }
              }
            }
          },
          required: ["assistantReply", "shouldApplyPatch"]
        }
      });

      const deduction = await deps.performCreditDeduction(uid, cost, {
        endpoint: "/api/page-architect/chat",
        action: "page_architect_chat"
      });
      res.setHeader("X-User-Remaining-Credits", String(deduction.remaining));
      res.setHeader("Access-Control-Expose-Headers", "X-User-Remaining-Credits");

      return res.json({
        success: true,
        assistantReply: String(result.assistantReply || "Updated block copy."),
        shouldApplyPatch: Boolean(result.shouldApplyPatch && result.patch),
        patch: result.shouldApplyPatch ? result.patch : null,
        remainingCredits: deduction.remaining,
        model: usedModel
      });
    } catch (err) {
      const mapped = hasOpenAIApiKey() && !tryResolveGeminiClient()
        ? mapOpenAIErrorStatus(err, "PAGE ARCHITECT CHAT OPENAI")
        : mapGeminiErrorStatus(err);
      return res.status(mapped.status).json({
        success: false,
        error: mapped.code,
        message: mapped.message
      });
    }
  });

  return router;
}
