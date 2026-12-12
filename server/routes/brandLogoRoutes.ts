import { Router } from "express";
import { z } from "zod";
import { GoogleGenAI, Type } from "@google/genai";
import { requireAuth } from "../middleware/authMiddleware";

const LOGO_CONCEPT_TEXT_MODEL = "gemini-4-hydrogen";
const LOGO_IMAGE_STANDARD_MODEL = "gemini-3.1-flash-lite-image";
const LOGO_IMAGE_PRO_MODEL = "gemini-nano-banana-2.1";

const FoundationContextSchema = z.object({
  businessName: z.string().trim().min(1).max(160),
  industry: z.string().max(180).optional().default("Modern Digital Business"),
  businessType: z.string().max(120).optional().default(""),
  businessDescription: z.string().max(1500).optional().default(""),
  productsAndServices: z.string().max(800).optional().default(""),
  targetAudience: z.string().max(400).optional().default("Decision makers and modern buyers"),
  valueProposition: z.string().max(600).optional().default(""),
  competitiveAdvantage: z.string().max(500).optional().default(""),
  brandPersonality: z.string().max(240).optional().default("Authoritative, modern, trustworthy"),
  marketPositioning: z.string().max(400).optional().default(""),
  painPoints: z.array(z.string().max(240)).max(8).optional().default([]),
  tagline: z.string().max(240).optional().default(""),
  location: z.string().max(160).optional().default(""),
  websiteUrl: z.string().max(240).optional().default(""),
  brandColors: z
    .object({
      primary: z.string().max(32).optional(),
      secondary: z.string().max(32).optional(),
      accent: z.string().max(32).optional(),
      background: z.string().max(32).optional()
    })
    .optional()
});

const GenerateThreeLogosSchema = z.object({
  foundation: FoundationContextSchema,
  styleDirection: z.string().max(120).optional().default("auto"),
  colorStrategy: z.enum(["brand_palette", "refined_harmony", "monochrome_contrast"]).optional().default("brand_palette"),
  symbolMotif: z.string().max(240).optional().default(""),
  includeTagline: z.boolean().optional().default(true),
  imageQuality: z.enum(["standard", "pro"]).optional().default("standard")
});

const RegenerateSingleLogoSchema = z.object({
  foundation: FoundationContextSchema,
  archetype: z.enum(["iconic_mark", "monogram_emblem", "editorial_badge"]),
  conceptIndex: z.number().int().min(0).max(2).optional().default(0),
  styleDirection: z.string().max(120).optional().default("auto"),
  colorStrategy: z.enum(["brand_palette", "refined_harmony", "monochrome_contrast"]).optional().default("brand_palette"),
  symbolMotif: z.string().max(240).optional().default(""),
  includeTagline: z.boolean().optional().default(true),
  imageQuality: z.enum(["standard", "pro"]).optional().default("standard"),
  previousConceptName: z.string().max(160).optional().default("")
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

function resolveGeminiClient(): GoogleGenAI {
  const candidates = [
    process.env.GEMINI_API_KEY,
    process.env.GOOGLE_API_KEY,
    process.env.API_KEY
  ]
    .map((v) => (v || "").trim().replace(/^["']|["']$/g, ""))
    .filter(Boolean);

  const apiKey = candidates.find(isUsableGeminiApiKey) || "";
  if (!apiKey) {
    const err = new Error(
      "GEMINI_API_KEY is not configured on the server. Please add or select a valid GEMINI_API_KEY in Settings > Secrets."
    );
    (err as any).statusCode = 500;
    throw err;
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

function mapGeminiErrorStatus(err: unknown): { status: number; message: string; code: string } {
  const statusFromErr = typeof (err as any)?.statusCode === "number" ? (err as any).statusCode : 0;
  const sdkStatus = typeof (err as any)?.status === "number" ? (err as any).status : 0;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();

  if (statusFromErr === 503 || statusFromErr === 500 && lower.includes("not configured") || lower.includes("not configured") || lower.includes("placeholder")) {
    return {
      status: 500,
      code: "AI_PROVIDER_NOT_CONFIGURED",
      message: "GEMINI_API_KEY is not configured on the server. Please select a valid key in Settings > Secrets."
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
      message: "Gemini API credentials were rejected. Please verify GEMINI_API_KEY in Settings > Secrets."
    };
  }
  if (lower.includes("timeout") || lower.includes("aborted")) {
    return {
      status: 500,
      code: "AI_PROVIDER_TIMEOUT",
      message: "Gemini logo generation timed out. Please retry."
    };
  }
  return {
    status: 500,
    code: "AI_PROVIDER_ERROR",
    message: msg.slice(0, 220) || "Gemini logo generation failed."
  };
}

function isValidHex(color: unknown, fallback: string): string {
  if (typeof color === "string" && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(color.trim())) {
    return color.trim().toUpperCase();
  }
  return fallback;
}

function escapeXml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function sanitizeSvgMarkup(rawSvg: string, fallbackColors: { primary: string; secondary: string; accent: string }, businessName: string, archetype: string): string {
  const cleaned = String(rawSvg || "")
    .trim()
    .replace(/^```(?:svg|xml)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/javascript:/gi, "");

  const svgMatch = cleaned.match(/<svg[\s\S]*<\/svg>/i);
  if (svgMatch && svgMatch[0].length > 80 && /<(path|circle|rect|polygon|polyline|line|ellipse|g)/i.test(svgMatch[0])) {
    let svg = svgMatch[0];
    if (!/xmlns\s*=/i.test(svg)) {
      svg = svg.replace(/^<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    if (!/viewBox\s*=/i.test(svg)) {
      svg = svg.replace(/^<svg/i, '<svg viewBox="0 0 240 240"');
    }
    return svg;
  }

  // Fallback geometric vector emblem only if SVG XML validation fails
  const words = businessName.trim().split(/\s+/).filter(Boolean);
  const initials = words.length >= 2
    ? (words[0][0] + words[1][0]).toUpperCase()
    : businessName.slice(0, 2).toUpperCase() || "NB";
  const p = fallbackColors.primary;
  const a = fallbackColors.accent;
  const s = fallbackColors.secondary;

  if (archetype === "monogram_emblem") {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">
  <rect x="24" y="24" width="192" height="192" rx="44" fill="${s}"/>
  <rect x="38" y="38" width="164" height="164" rx="34" fill="none" stroke="${a}" stroke-width="4" stroke-opacity="0.75"/>
  <path d="M120 56L176 88V152L120 184L64 152V88L120 56Z" fill="${p}" fill-opacity="0.22" stroke="${p}" stroke-width="5"/>
  <text x="120" y="138" font-family="Plus Jakarta Sans, Inter, sans-serif" font-size="60" font-weight="800" fill="#FFFFFF" text-anchor="middle" letter-spacing="-2">${escapeXml(initials)}</text>
</svg>`;
  }

  if (archetype === "editorial_badge") {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">
  <circle cx="120" cy="120" r="92" fill="${p}"/>
  <circle cx="120" cy="120" r="76" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-opacity="0.45"/>
  <path d="M84 154C84 114 116 86 158 86C158 128 128 154 84 154Z" fill="#FFFFFF"/>
  <circle cx="152" cy="148" r="14" fill="${a}"/>
</svg>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">
  <defs>
    <linearGradient id="logoGradPrimary" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${p}"/>
      <stop offset="100%" stop-color="${a}"/>
    </linearGradient>
  </defs>
  <rect x="20" y="20" width="200" height="200" rx="48" fill="url(#logoGradPrimary)"/>
  <path d="M68 158L120 64L172 158H142L120 116L98 158H68Z" fill="#FFFFFF"/>
  <circle cx="120" cy="146" r="12" fill="${s}"/>
</svg>`;
}

function buildSvgLockup(params: {
  iconSvg: string;
  businessName: string;
  tagline: string;
  includeTagline: boolean;
  mode: "light" | "dark";
  accentColor: string;
}): string {
  const textColor = params.mode === "dark" ? "#F8FAFC" : "#111318";
  const subColor = params.mode === "dark" ? "#94A3B8" : "#52545A";
  const bgColor = params.mode === "dark" ? "#0B0F17" : "#FFFFFF";
  const borderColor = params.mode === "dark" ? "#1E293B" : "#E8E4DC";

  // Extract inner elements + viewBox from iconSvg so it embeds cleanly inside horizontal SVG lockup
  const vbMatch = params.iconSvg.match(/viewBox\s*=\s*["']([^"']+)["']/i);
  const viewBox = vbMatch ? vbMatch[1] : "0 0 240 240";
  const inner = params.iconSvg
    .replace(/^[\s\S]*?<svg[^>]*>/i, "")
    .replace(/<\/svg>\s*$/i, "");

  const cleanName = escapeXml(params.businessName.slice(0, 28));
  const cleanTag = escapeXml(params.tagline.slice(0, 48));
  const nameFontSize = params.businessName.length > 18 ? 26 : 32;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 180" width="640" height="180">
  <rect width="640" height="180" rx="24" fill="${bgColor}" stroke="${borderColor}" stroke-width="2"/>
  <svg x="36" y="30" width="120" height="120" viewBox="${escapeXml(viewBox)}">
    ${inner}
  </svg>
  <line x1="180" y1="44" x2="180" y2="136" stroke="${params.accentColor}" stroke-opacity="0.35" stroke-width="2"/>
  <text x="206" y="${params.includeTagline && cleanTag ? "86" : "100"}" font-family="'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" font-size="${nameFontSize}" font-weight="800" fill="${textColor}" letter-spacing="-0.6">${cleanName}</text>
  ${
    params.includeTagline && cleanTag
      ? `<text x="206" y="120" font-family="'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" font-size="14" font-weight="600" fill="${subColor}" letter-spacing="0.4">${cleanTag}</text>`
      : ""
  }
</svg>`;
}

function buildFoundationDossier(f: z.infer<typeof FoundationContextSchema>): string {
  return [
    "BUSINESS FOUNDATION DOSSIER:",
    `- Business Name: ${f.businessName}`,
    `- Industry / Niche: ${f.industry}`,
    f.businessType ? `- Business Model / Type: ${f.businessType}` : "",
    f.businessDescription ? `- What The Business Does: ${f.businessDescription}` : "",
    f.productsAndServices ? `- Core Products & Services: ${f.productsAndServices}` : "",
    f.targetAudience ? `- Ideal Customer Profile (ICP): ${f.targetAudience}` : "",
    f.valueProposition ? `- Unique Value Proposition (UVP): ${f.valueProposition}` : "",
    f.competitiveAdvantage ? `- Competitive Advantage / Moat: ${f.competitiveAdvantage}` : "",
    f.brandPersonality ? `- Brand Personality & Tone: ${f.brandPersonality}` : "",
    f.marketPositioning ? `- Market Positioning: ${f.marketPositioning}` : "",
    f.painPoints.length ? `- Customer Pain Points Solved: ${f.painPoints.join(" | ")}` : "",
    f.tagline ? `- Existing Tagline: ${f.tagline}` : "",
    f.location ? `- Geographic Market / Location: ${f.location}` : "",
    f.brandColors?.primary
      ? `- Brand Kit Palette Colors: Primary ${f.brandColors.primary}, Secondary ${f.brandColors.secondary || "#141413"}, Accent ${f.brandColors.accent || "#F59E0B"}`
      : ""
  ]
    .filter(Boolean)
    .join("\n");
}

function parseJsonStrict<T = any>(rawText: string): T {
  const clean = rawText
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  return JSON.parse(clean) as T;
}

async function generateGeminiLogoRasterImage(params: {
  ai: GoogleGenAI;
  prompt: string;
  imageQuality: "standard" | "pro";
}): Promise<{ imageUrl: string | null; modelUsed: string; errorNote?: string }> {
  const modelsToTry =
    params.imageQuality === "pro"
      ? [LOGO_IMAGE_PRO_MODEL, LOGO_IMAGE_STANDARD_MODEL]
      : [LOGO_IMAGE_STANDARD_MODEL, LOGO_IMAGE_PRO_MODEL];

  let lastErrorNote = "";

  for (const modelName of modelsToTry) {
    try {
      const imgConfig: { aspectRatio: string; imageSize?: string } = {
        aspectRatio: "1:1"
      };
      if (modelName === LOGO_IMAGE_PRO_MODEL) {
        imgConfig.imageSize = "1K";
      }

      const response = await params.ai.models.generateContent({
        model: modelName,
        contents: {
          parts: [
            {
              text: params.prompt
            }
          ]
        },
        config: {
          imageConfig: imgConfig
        }
      });

      const parts = response.candidates?.[0]?.content?.parts || [];
      for (const part of parts) {
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType || "image/png";
          return {
            imageUrl: `data:${mime};base64,${part.inlineData.data}`,
            modelUsed: modelName
          };
        }
      }
    } catch (err: any) {
      const msg = err?.message || String(err);
      lastErrorNote = msg.slice(0, 160);
      const lower = msg.toLowerCase();
      if (lower.includes("api_key_invalid") || lower.includes("permission_denied")) {
        break;
      }
    }
  }

  return {
    imageUrl: null,
    modelUsed: LOGO_CONCEPT_TEXT_MODEL,
    errorNote: lastErrorNote || "Image raster model unavailable; vector SVG mark active."
  };
}

export interface BrandLogoRouterDeps {
  performCreditDeduction: (
    userId: string,
    costOrType: number | string,
    reqInfo?: { endpoint?: string; action?: string }
  ) => Promise<{ cost: number; remaining: number }>;
  getUserAvailableCredits: (userId: string) => Promise<number>;
}

export function createBrandLogoRouter(deps: BrandLogoRouterDeps) {
  const router = Router();

  /**
   * POST /api/brand/logos/generate
   * Uses Gemini (gemini-4-hydrogen + gemini-3.1-flash-lite-image / gemini-nano-banana-2.1)
   * to architect and render 3 distinct professional logo concepts grounded in Business Foundation.
   */
  router.post("/generate", requireAuth, async (req, res) => {
    const parsed = GenerateThreeLogosSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: parsed.error.errors[0]?.message || "Invalid logo generation request."
      });
    }

    const uid = req.auth!.uid;
    const creditCost = 5;

    try {
      const available = await deps.getUserAvailableCredits(uid);
      if (available < creditCost) {
        return res.status(402).json({
          success: false,
          error: "INSUFFICIENT_CREDITS",
          required: creditCost,
          available,
          message: `Generating 3 AI logo concepts requires ${creditCost} credits, but you have ${available} remaining.`
        });
      }

      const ai = resolveGeminiClient();
      const {
        foundation,
        styleDirection,
        colorStrategy,
        symbolMotif,
        includeTagline,
        imageQuality
      } = parsed.data;

      const brandPrimary = isValidHex(foundation.brandColors?.primary, "#1D4ED8");
      const brandSecondary = isValidHex(foundation.brandColors?.secondary, "#111318");
      const brandAccent = isValidHex(foundation.brandColors?.accent, "#F59E0B");

      const systemInstruction = `You are a Principal Brand Identity Director (Pentagram / Wolff Olins caliber) creating bespoke commercial brand marks and vector SVG symbols.
STRICT DESIGN RULES:
1. Design THREE GENUINELY DISTINCT logo concepts tailored specifically to the business's industry, audience, positioning, and personality:
   - Concept 0: archetype "iconic_mark" — A distinctive, memorable geometric/abstract symbol capturing the business's core value or transformation.
   - Concept 1: archetype "monogram_emblem" — An architectural monogram, shield, or interlocking letterform mark built from the brand's initials with bespoke geometry.
   - Concept 2: archetype "editorial_badge" — A refined modern badge/wordmark emblem combining crisp typography character with an unexpected minimalist visual motif.
2. NEVER generate generic placeholder triangles or clipart stars. Craft bespoke vector <svg viewBox="0 0 240 240"> symbol artwork using clean paths, negative space, golden-ratio curves, geometric cuts, and harmonious proportions.
3. Keep SVG markup self-contained, crisp, valid XML (xmlns="http://www.w3.org/2000/svg", viewBox="0 0 240 240"), zero external images or scripts, and visibly legible at both 32px favicon size and 512px display size.
4. For each concept's "imageGenerationPrompt", write an expert studio graphic-design prompt for a flat minimalist vector-style commercial logo centered on a solid clean white (#FFFFFF) or deep obsidian (#0B0F17) background: crisp edges, balanced negative space, NO 3D mockup frames, NO business cards, NO T-shirts, NO watermarks, NO cluttered small text.
5. Respect the user's Color Strategy:
   - "brand_palette": Anchor palettes directly in Primary (${brandPrimary}), Secondary (${brandSecondary}), Accent (${brandAccent}).
   - "refined_harmony": Evolve cohesive, elevated studio hex pairings inspired by the industry and brand personality.
   - "monochrome_contrast": High-contrast editorial monochrome ink + metallic/warm highlight accent.`;

      const prompt = [
        buildFoundationDossier(foundation),
        "",
        "CREATIVE BRIEF PARAMETERS:",
        `- Style Direction Preference: ${styleDirection === "auto" ? "Choose best fit from Business Foundation" : styleDirection}`,
        `- Color Strategy: ${colorStrategy}`,
        symbolMotif ? `- Requested Visual Motif / Metaphor: ${symbolMotif}` : "",
        `- Include Tagline in Lockup: ${includeTagline ? "Yes" : "No"}`,
        "",
        "Generate exactly 3 distinct logo concepts (indexes 0, 1, 2 matching archetypes: iconic_mark, monogram_emblem, editorial_badge). Return strict JSON matching the schema."
      ]
        .filter(Boolean)
        .join("\n");

      const textResponse = await ai.models.generateContent({
        model: LOGO_CONCEPT_TEXT_MODEL,
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              concepts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    archetype: { type: Type.STRING },
                    conceptName: { type: Type.STRING },
                    taglineLockup: { type: Type.STRING },
                    rationale: { type: Type.STRING },
                    symbolismBreakdown: { type: Type.STRING },
                    typographyStyle: { type: Type.STRING },
                    surfacePreference: { type: Type.STRING },
                    palette: {
                      type: Type.OBJECT,
                      properties: {
                        primary: { type: Type.STRING },
                        secondary: { type: Type.STRING },
                        accent: { type: Type.STRING },
                        surfaceLight: { type: Type.STRING },
                        surfaceDark: { type: Type.STRING }
                      },
                      required: ["primary", "secondary", "accent"]
                    },
                    svgIconMarkup: { type: Type.STRING },
                    imageGenerationPrompt: { type: Type.STRING }
                  },
                  required: [
                    "archetype",
                    "conceptName",
                    "rationale",
                    "symbolismBreakdown",
                    "typographyStyle",
                    "palette",
                    "svgIconMarkup",
                    "imageGenerationPrompt"
                  ]
                }
              }
            },
            required: ["concepts"]
          }
        }
      });

      const rawText = (textResponse.text || "").trim();
      if (!rawText) {
        return res.status(422).json({
          success: false,
          error: "AI_EMPTY_RESPONSE",
          message: "Gemini returned empty logo concept specifications. Please retry."
        });
      }

      const parsedJson = parseJsonStrict<{ concepts?: any[] }>(rawText);
      const rawConcepts = Array.isArray(parsedJson.concepts) ? parsedJson.concepts.slice(0, 3) : [];
      if (rawConcepts.length === 0) {
        return res.status(422).json({
          success: false,
          error: "AI_INVALID_SCHEMA",
          message: "Gemini did not return logo concepts. Please retry."
        });
      }

      const orderedArchetypes: Array<"iconic_mark" | "monogram_emblem" | "editorial_badge"> = [
        "iconic_mark",
        "monogram_emblem",
        "editorial_badge"
      ];

      // Normalize concept metadata and sanitize SVGs, then generate studio raster logo images in parallel
      const preparedConcepts = rawConcepts.map((c, idx) => {
        const archetype = orderedArchetypes[idx] || "iconic_mark";
        const pal = c.palette || {};
        const colors = {
          primary: isValidHex(pal.primary, brandPrimary),
          secondary: isValidHex(pal.secondary, brandSecondary),
          accent: isValidHex(pal.accent, brandAccent),
          surfaceLight: isValidHex(pal.surfaceLight, "#FAF9F6"),
          surfaceDark: isValidHex(pal.surfaceDark, "#0B0F17")
        };
        const safeSvg = sanitizeSvgMarkup(c.svgIconMarkup, colors, foundation.businessName, archetype);
        const taglineLockup = String(
          c.taglineLockup || foundation.tagline || foundation.industry || ""
        ).slice(0, 64);

        const imagePrompt = `${String(c.imageGenerationPrompt || "").trim()}. Minimalist professional brand logo design for "${foundation.businessName}" (${foundation.industry}), centered vector emblem style, crisp flat geometry, color accents ${colors.primary} and ${colors.accent}, isolated on clean solid studio background, no photography mockups, no extra clutter, no watermark.`;

        return {
          id: `logo_concept_${Date.now()}_${idx + 1}`,
          archetype,
          archetypeLabel:
            archetype === "iconic_mark"
              ? "Iconic Symbol Mark"
              : archetype === "monogram_emblem"
              ? "Monogram & Crest"
              : "Editorial Emblem",
          conceptName: String(c.conceptName || `Concept ${idx + 1}`).slice(0, 80),
          taglineLockup,
          rationale: String(c.rationale || "").slice(0, 400),
          symbolismBreakdown: String(c.symbolismBreakdown || "").slice(0, 320),
          typographyStyle: String(c.typographyStyle || "Plus Jakarta Sans Bold").slice(0, 100),
          surfacePreference: c.surfacePreference === "dark" ? "dark" : "light",
          palette: colors,
          svgIconMarkup: safeSvg,
          svgLockupLight: buildSvgLockup({
            iconSvg: safeSvg,
            businessName: foundation.businessName,
            tagline: taglineLockup,
            includeTagline,
            mode: "light",
            accentColor: colors.accent
          }),
          svgLockupDark: buildSvgLockup({
            iconSvg: safeSvg,
            businessName: foundation.businessName,
            tagline: taglineLockup,
            includeTagline,
            mode: "dark",
            accentColor: colors.accent
          }),
          imagePrompt
        };
      });

      const rasterResults = await Promise.all(
        preparedConcepts.map((concept) =>
          generateGeminiLogoRasterImage({
            ai,
            prompt: concept.imagePrompt,
            imageQuality
          })
        )
      );

      let rasterSucceededCount = 0;
      let firstImageWarning = "";

      const finalConcepts = preparedConcepts.map((concept, idx) => {
        const raster = rasterResults[idx];
        if (raster?.imageUrl) rasterSucceededCount += 1;
        if (!raster?.imageUrl && raster?.errorNote && !firstImageWarning) {
          firstImageWarning = raster.errorNote;
        }
        return {
          id: concept.id,
          archetype: concept.archetype,
          archetypeLabel: concept.archetypeLabel,
          conceptName: concept.conceptName,
          taglineLockup: concept.taglineLockup,
          rationale: concept.rationale,
          symbolismBreakdown: concept.symbolismBreakdown,
          typographyStyle: concept.typographyStyle,
          surfacePreference: concept.surfacePreference,
          palette: concept.palette,
          svgIconMarkup: concept.svgIconMarkup,
          svgLockupLight: concept.svgLockupLight,
          svgLockupDark: concept.svgLockupDark,
          imageUrl: raster?.imageUrl || null,
          modelUsed: raster?.modelUsed || LOGO_CONCEPT_TEXT_MODEL
        };
      });

      const deduction = await deps.performCreditDeduction(uid, creditCost, {
        endpoint: "/api/brand/logos/generate",
        action: "brand_logo_3_concepts"
      });
      res.setHeader("X-User-Remaining-Credits", deduction.remaining.toString());
      res.setHeader("Access-Control-Expose-Headers", "X-User-Remaining-Credits");

      return res.json({
        success: true,
        concepts: finalConcepts,
        rasterCount: rasterSucceededCount,
        imageWarning: rasterSucceededCount === 0 && firstImageWarning ? firstImageWarning : undefined,
        remainingCredits: deduction.remaining,
        generatedAt: new Date().toISOString()
      });
    } catch (err) {
      const mapped = mapGeminiErrorStatus(err);
      return res.status(mapped.status).json({
        success: false,
        error: mapped.code,
        message: mapped.message
      });
    }
  });

  /**
   * POST /api/brand/logos/regenerate-one
   * Regenerates a single logo concept slot cleanly (2 credits).
   */
  router.post("/regenerate-one", requireAuth, async (req, res) => {
    const parsed = RegenerateSingleLogoSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: parsed.error.errors[0]?.message || "Invalid single logo regeneration payload."
      });
    }

    const uid = req.auth!.uid;
    const creditCost = 2;

    try {
      const available = await deps.getUserAvailableCredits(uid);
      if (available < creditCost) {
        return res.status(402).json({
          success: false,
          error: "INSUFFICIENT_CREDITS",
          required: creditCost,
          available,
          message: `Regenerating a logo concept requires ${creditCost} credits, but you have ${available} remaining.`
        });
      }

      const ai = resolveGeminiClient();
      const {
        foundation,
        archetype,
        styleDirection,
        colorStrategy,
        symbolMotif,
        includeTagline,
        imageQuality,
        previousConceptName
      } = parsed.data;

      const brandPrimary = isValidHex(foundation.brandColors?.primary, "#1D4ED8");
      const brandSecondary = isValidHex(foundation.brandColors?.secondary, "#111318");
      const brandAccent = isValidHex(foundation.brandColors?.accent, "#F59E0B");

      const archetypeInstruction =
        archetype === "iconic_mark"
          ? "Design an original geometric/abstract symbolic emblem capturing the business's transformation."
          : archetype === "monogram_emblem"
          ? "Design a distinct architectural monogram or crest built from the brand initials."
          : "Design a refined editorial emblem combining minimal character geometry with structural balance.";

      const prompt = [
        buildFoundationDossier(foundation),
        "",
        `TARGET ARCHETYPE: ${archetype} — ${archetypeInstruction}`,
        previousConceptName ? `IMPORTANT: Create a completely fresh direction different from "${previousConceptName}".` : "",
        `Style Direction: ${styleDirection}`,
        `Color Strategy: ${colorStrategy} (Brand Palette ref: Primary ${brandPrimary}, Secondary ${brandSecondary}, Accent ${brandAccent})`,
        symbolMotif ? `Requested Motif: ${symbolMotif}` : "",
        `Craft a self-contained <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"> icon mark and a detailed crisp studio logo generation prompt.`
      ]
        .filter(Boolean)
        .join("\n");

      const textResponse = await ai.models.generateContent({
        model: LOGO_CONCEPT_TEXT_MODEL,
        contents: prompt,
        config: {
          systemInstruction:
            "You are a Principal Brand Identity Director crafting a fresh, high-contrast vector SVG logo concept and studio visual prompt. Return strict JSON.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              conceptName: { type: Type.STRING },
              taglineLockup: { type: Type.STRING },
              rationale: { type: Type.STRING },
              symbolismBreakdown: { type: Type.STRING },
              typographyStyle: { type: Type.STRING },
              surfacePreference: { type: Type.STRING },
              palette: {
                type: Type.OBJECT,
                properties: {
                  primary: { type: Type.STRING },
                  secondary: { type: Type.STRING },
                  accent: { type: Type.STRING },
                  surfaceLight: { type: Type.STRING },
                  surfaceDark: { type: Type.STRING }
                },
                required: ["primary", "secondary", "accent"]
              },
              svgIconMarkup: { type: Type.STRING },
              imageGenerationPrompt: { type: Type.STRING }
            },
            required: [
              "conceptName",
              "rationale",
              "symbolismBreakdown",
              "typographyStyle",
              "palette",
              "svgIconMarkup",
              "imageGenerationPrompt"
            ]
          }
        }
      });

      const rawText = (textResponse.text || "").trim();
      if (!rawText) {
        return res.status(422).json({
          success: false,
          error: "AI_EMPTY_RESPONSE",
          message: "Gemini returned an empty response. Please retry."
        });
      }

      const c = parseJsonStrict<any>(rawText);
      const pal = c.palette || {};
      const colors = {
        primary: isValidHex(pal.primary, brandPrimary),
        secondary: isValidHex(pal.secondary, brandSecondary),
        accent: isValidHex(pal.accent, brandAccent),
        surfaceLight: isValidHex(pal.surfaceLight, "#FAF9F6"),
        surfaceDark: isValidHex(pal.surfaceDark, "#0B0F17")
      };

      const safeSvg = sanitizeSvgMarkup(c.svgIconMarkup, colors, foundation.businessName, archetype);
      const taglineLockup = String(c.taglineLockup || foundation.tagline || foundation.industry || "").slice(0, 64);
      const imagePrompt = `${String(c.imageGenerationPrompt || "").trim()}. Minimalist professional brand logo design for "${foundation.businessName}" (${foundation.industry}), centered vector emblem style, crisp flat geometry, color accents ${colors.primary} and ${colors.accent}, isolated on clean solid studio background, no photography mockups, no watermark.`;

      const raster = await generateGeminiLogoRasterImage({
        ai,
        prompt: imagePrompt,
        imageQuality
      });

      const deduction = await deps.performCreditDeduction(uid, creditCost, {
        endpoint: "/api/brand/logos/regenerate-one",
        action: "brand_logo_regenerate_single"
      });
      res.setHeader("X-User-Remaining-Credits", deduction.remaining.toString());
      res.setHeader("Access-Control-Expose-Headers", "X-User-Remaining-Credits");

      return res.json({
        success: true,
        concept: {
          id: `logo_concept_${Date.now()}_${archetype}`,
          archetype,
          archetypeLabel:
            archetype === "iconic_mark"
              ? "Iconic Symbol Mark"
              : archetype === "monogram_emblem"
              ? "Monogram & Crest"
              : "Editorial Emblem",
          conceptName: String(c.conceptName || "Refined Brand Mark").slice(0, 80),
          taglineLockup,
          rationale: String(c.rationale || "").slice(0, 400),
          symbolismBreakdown: String(c.symbolismBreakdown || "").slice(0, 320),
          typographyStyle: String(c.typographyStyle || "Plus Jakarta Sans Bold").slice(0, 100),
          surfacePreference: c.surfacePreference === "dark" ? "dark" : "light",
          palette: colors,
          svgIconMarkup: safeSvg,
          svgLockupLight: buildSvgLockup({
            iconSvg: safeSvg,
            businessName: foundation.businessName,
            tagline: taglineLockup,
            includeTagline,
            mode: "light",
            accentColor: colors.accent
          }),
          svgLockupDark: buildSvgLockup({
            iconSvg: safeSvg,
            businessName: foundation.businessName,
            tagline: taglineLockup,
            includeTagline,
            mode: "dark",
            accentColor: colors.accent
          }),
          imageUrl: raster?.imageUrl || null,
          modelUsed: raster?.modelUsed || LOGO_CONCEPT_TEXT_MODEL
        },
        remainingCredits: deduction.remaining,
        generatedAt: new Date().toISOString()
      });
    } catch (err) {
      const mapped = mapGeminiErrorStatus(err);
      return res.status(mapped.status).json({
        success: false,
        error: mapped.code,
        message: mapped.message
      });
    }
  });

  return router;
}
