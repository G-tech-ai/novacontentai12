import crypto from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import { requireAuth } from "../middleware/authMiddleware";
import { getPageDesignStyleById } from "../../src/data/pageDesignStyles";
import { generateOpenAIJson, hasOpenAIApiKey, mapOpenAIErrorStatus } from "../services/openaiClient";

const SYNTHESIS_MODEL = "gemini-4-hydrogen";
const GEMINI_SYNTHESIS_TIMEOUT_MS = 75000;
const JOB_TTL_MS = 10 * 60 * 1000;
const MAX_JOBS_STORED = 200;

interface SynthesisJobRecord {
  id: string;
  uid: string;
  kind: "synthesize" | "refine";
  status: "running" | "completed" | "failed";
  createdAt: number;
  updatedAt: number;
  result?: Record<string, unknown>;
  httpStatus?: number;
  error?: string;
  message?: string;
}

const synthesisJobs = new Map<string, SynthesisJobRecord>();

function pruneExpiredSynthesisJobs() {
  const now = Date.now();
  for (const [id, job] of synthesisJobs.entries()) {
    if (now - job.updatedAt > JOB_TTL_MS) {
      synthesisJobs.delete(id);
    }
  }
  while (synthesisJobs.size > MAX_JOBS_STORED) {
    const oldestKey = synthesisJobs.keys().next().value;
    if (!oldestKey) break;
    synthesisJobs.delete(oldestKey);
  }
}

async function withTimeout<T>(promise: Promise<T>, ms: number, timeoutMessage: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => {
          const err = new Error(timeoutMessage);
          (err as any).statusCode = 504;
          reject(err);
        }, ms);
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const StyleIdEnum = z.enum([
  "obsidian_bento",
  "editorial_luxury",
  "swiss_precision",
  "warm_organic",
  "direct_response_vsl",
  "kinetic_showcase"
]);

const ContextInputSchema = z.object({
  projectId: z.string().max(128).optional().default("proj_default"),
  businessName: z.string().trim().min(1).max(200),
  industryNiche: z.string().max(240).optional().default("B2B SaaS"),
  tagline: z.string().max(400).optional().default(""),
  targetAudience: z.string().max(800).optional().default("Founders & Operators"),
  coreOffer: z.string().max(800).optional().default("Flagship Growth System"),
  valueProposition: z.string().max(1200).optional().default(""),
  positioning: z.string().max(1200).optional().default(""),
  pricePoint: z.string().max(160).optional().default("$97"),
  brandTone: z.string().max(240).optional().default("Sharp, editorial, conversion-driven"),
  primaryCta: z.string().max(160).optional().default("Get Started"),
  guarantee: z.string().max(500).optional().default("30-Day Guarantee"),
  colors: z
    .object({
      primary: z.string().max(32).optional(),
      secondary: z.string().max(32).optional(),
      accent: z.string().max(32).optional(),
      background: z.string().max(32).optional(),
      text: z.string().max(32).optional()
    })
    .optional(),
  brandAssets: z
    .object({
      logoUrl: z.string().max(250000).optional().default(""),
      heroUrl: z.string().max(250000).optional().default(""),
      featureUrl: z.string().max(250000).optional().default(""),
      lifestyleUrl: z.string().max(250000).optional().default("")
    })
    .optional()
});

const PageInputSchema = z.object({
  id: z.string().min(1).max(128),
  name: z.string().min(1).max(200),
  slug: z.string().min(1).max(200),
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
  goal: z.string().max(800).optional().default(""),
  summary: z.string().max(1000).optional().default(""),
  ga4Id: z.string().max(64).optional().default(""),
  metaPixelId: z.string().max(64).optional().default("")
});

const FunnelRefSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  type: z.string()
});

const DestinationLinksSchema = z
  .object({
    primaryProvider: z.string().optional().default("internal"),
    destinationUrl: z.string().max(600).optional().default(""),
    paystackUrl: z.string().max(600).optional().default(""),
    paypalUrl: z.string().max(600).optional().default(""),
    openInNewTab: z.boolean().optional().default(true)
  })
  .optional();

const SynthesizePageSchema = z.object({
  masterPrompt: z.string().trim().min(20).max(14000),
  styleId: StyleIdEnum.optional().default("obsidian_bento"),
  context: ContextInputSchema,
  page: PageInputSchema,
  allPages: z.array(FunnelRefSchema).max(20).optional().default([]),
  destinationLinks: DestinationLinksSchema,
  asyncJob: z.boolean().optional().default(false)
});

const RefinePageSchema = z.object({
  currentHtml: z.string().trim().min(100).max(250000),
  instruction: z.string().trim().min(2).max(2000),
  styleId: StyleIdEnum.optional().default("obsidian_bento"),
  context: ContextInputSchema,
  page: PageInputSchema,
  allPages: z.array(FunnelRefSchema).max(20).optional().default([]),
  destinationLinks: DestinationLinksSchema,
  history: z
    .array(
      z.object({
        instruction: z.string().max(500),
        timestamp: z.string().max(80)
      })
    )
    .max(8)
    .optional()
    .default([]),
  asyncJob: z.boolean().optional().default(false)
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

function ensureAtLeastOneAiProvider(): { gemini: GoogleGenAI | null; hasOpenAI: boolean } {
  const gemini = tryResolveGeminiClient();
  const hasOpenAI = hasOpenAIApiKey();
  if (!gemini && !hasOpenAI) {
    // Return 500 instead of 503 so Nginx proxy_intercept_errors never hijacks JSON into 200 warmup HTML
    const err = new Error(
      "No active AI provider key is configured on the server. Please configure GEMINI_API_KEY or OPENAI_API_KEY in Settings > Secrets."
    );
    (err as any).statusCode = 500;
    throw err;
  }
  return { gemini, hasOpenAI };
}

function isGeminiAuthOrConfigError(err: unknown): boolean {
  const statusFromErr = typeof (err as any)?.statusCode === "number" ? (err as any).statusCode : 0;
  const sdkStatus = typeof (err as any)?.status === "number" ? (err as any).status : 0;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return (
    statusFromErr === 503 ||
    sdkStatus === 400 ||
    sdkStatus === 401 ||
    sdkStatus === 403 ||
    lower.includes("not configured") ||
    lower.includes("placeholder") ||
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("permission_denied")
  );
}

// Note: Never return 502/503/504 from API JSON error handlers because Nginx
// intercepts 502/503/504 with `error_page 502 503 504 = /warmup.html` (HTTP 200 HTML).
function mapGeminiErrorStatus(err: unknown): { status: number; message: string; code: string } {
  const statusFromErr = typeof (err as any)?.statusCode === "number" ? (err as any).statusCode : 0;
  const sdkStatus = typeof (err as any)?.status === "number" ? (err as any).status : 0;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();

  if (statusFromErr === 503 || lower.includes("not configured") || lower.includes("placeholder")) {
    return {
      status: 500,
      code: "AI_PROVIDER_NOT_CONFIGURED",
      message: "No valid GEMINI_API_KEY or OPENAI_API_KEY is configured on the server. Please verify Settings > Secrets."
    };
  }
  if (sdkStatus === 429 || lower.includes("429") || lower.includes("resource_exhausted")) {
    return {
      status: 429,
      code: "AI_RATE_LIMITED",
      message: "AI API rate limit reached. Please wait a moment and try again."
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
      message: "AI API credentials were rejected. Please verify your API key in Settings > Secrets."
    };
  }
  if (lower.includes("timeout") || lower.includes("aborted")) {
    return {
      status: 500,
      code: "AI_PROVIDER_TIMEOUT",
      message: "AI page synthesis timed out. Please retry."
    };
  }
  if (err instanceof SyntaxError || lower.includes("json")) {
    return {
      status: 422,
      code: "MALFORMED_AI_JSON",
      message: "AI returned an incomplete response. Please retry."
    };
  }
  return {
    status: 500,
    code: "AI_PROVIDER_ERROR",
    message: msg.slice(0, 220) || "Interactive page synthesis failed."
  };
}

function parseJsonStrict<T = any>(rawText: string): T {
  const stripped = String(rawText || "")
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  return JSON.parse(stripped) as T;
}

function escapeHtmlAttr(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function finalizeSynthesizedHtml(params: {
  rawHtml: string;
  styleId: string;
  seoTitle: string;
  seoDescription: string;
  page: z.infer<typeof PageInputSchema>;
  allPages: Array<z.infer<typeof FunnelRefSchema>>;
}): string {
  let html = String(params.rawHtml || "")
    .trim()
    .replace(/^```(?:html)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  if (!/^<!doctype\s+html/i.test(html)) {
    if (/<html[\s>]/i.test(html)) {
      html = `<!DOCTYPE html>\n${html}`;
    } else {
      html = `<!DOCTYPE html>\n<html lang="en" class="scroll-smooth">\n<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>\n<body class="antialiased">\n${html}\n</body>\n</html>`;
    }
  }

  const style = getPageDesignStyleById(params.styleId);
  const headInjections: string[] = [];

  if (!/cdn\.tailwindcss\.com/i.test(html)) {
    headInjections.push(`<script src="https://cdn.tailwindcss.com"></script>`);
  }
  if (!/fonts\.googleapis\.com/i.test(html)) {
    headInjections.push(
      `<link rel="preconnect" href="https://fonts.googleapis.com">`,
      `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>`,
      `<link href="${escapeHtmlAttr(style.googleFontsUrl)}" rel="stylesheet">`
    );
  }
  if (!/<title>/i.test(html)) {
    headInjections.push(`<title>${escapeHtmlAttr(params.seoTitle)}</title>`);
  }
  if (!/name=["']description["']/i.test(html)) {
    headInjections.push(`<meta name="description" content="${escapeHtmlAttr(params.seoDescription)}">`);
  }

  const ga4Clean = params.page.ga4Id?.trim() || "";
  if (ga4Clean && /^[A-Z0-9-]{4,32}$/i.test(ga4Clean) && !html.includes(ga4Clean)) {
    headInjections.push(
      `<script async src="https://www.googletagmanager.com/gtag/js?id=${escapeHtmlAttr(ga4Clean)}"></script>`,
      `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${escapeHtmlAttr(ga4Clean)}');</script>`
    );
  }

  const pixelClean = params.page.metaPixelId?.trim() || "";
  if (pixelClean && /^\d{6,24}$/.test(pixelClean) && !html.includes(pixelClean)) {
    headInjections.push(
      `<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${escapeHtmlAttr(pixelClean)}');fbq('track','PageView');</script>`
    );
  }

  // Ensure prefers-reduced-motion CSS safety
  if (!/prefers-reduced-motion/i.test(html)) {
    headInjections.push(
      `<style>@media (prefers-reduced-motion: reduce){*,*::before,*::after{animation-duration:0.01ms !important;animation-iteration-count:1 !important;transition-duration:0.01ms !important;scroll-behavior:auto !important;}}</style>`
    );
  }

  if (headInjections.length > 0 && /<\/head>/i.test(html)) {
    html = html.replace(/<\/head>/i, `  ${headInjections.join("\n  ")}\n</head>`);
  }

  // Remove any previously injected NovaContent runtime marker before re-injecting cleanly
  html = html.replace(/<!-- NOVACONTENT_RUNTIME_SHIM_START -->[\s\S]*?<!-- NOVACONTENT_RUNTIME_SHIM_END -->/gi, "");

  const idx = params.allPages.findIndex((p) => p.id === params.page.id);
  const nextSlug = params.allPages[idx + 1]?.slug || "";
  const knownSlugsJson = JSON.stringify(
    params.allPages.map((p) => ({ id: p.id, slug: p.slug }))
  );

  const runtimeShim = `<!-- NOVACONTENT_RUNTIME_SHIM_START -->
<script>
(function(){
  var KNOWN_PAGES = ${knownSlugsJson};
  var DEFAULT_NEXT = ${JSON.stringify(nextSlug)};
  var PAGE_PATH = ${JSON.stringify(params.page.slug || "/")};
  var isSrcDocPreview = window.location.protocol === 'about:' || window.location.href.indexOf('srcdoc') !== -1;

  function resolveSlugFromLocation() {
    var m = window.location.pathname.match(/^\\/site\\/([^\\/]+)/);
    return m ? m[1] : (window.__NOVA_SITE_SLUG__ || '');
  }

  function findFunnelPageByHref(href) {
    if (!href) return null;
    var clean = href.split('#')[0].split('?')[0];
    if (!clean) return null;
    return KNOWN_PAGES.find(function(p){ return p.slug === clean || ('/' + p.id) === clean; }) || null;
  }

  document.addEventListener('click', function(e){
    var anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!anchor) return;
    var href = anchor.getAttribute('href') || '';
    if (href.charAt(0) === '#') {
      var targetId = href.slice(1);
      var el = targetId ? document.getElementById(targetId) : null;
      if (el) { e.preventDefault(); el.scrollIntoView({ behavior: 'smooth' }); }
      return;
    }
    if (isSrcDocPreview) {
      var matched = findFunnelPageByHref(href);
      if (matched) {
        e.preventDefault();
        window.parent.postMessage({ type: 'nova-preview-navigate', pageId: matched.id, slug: matched.slug }, '*');
      }
    }
  });

  var forms = document.querySelectorAll('form');
  forms.forEach(function(form){
    if (form.dataset.novaShimBound === 'true') return;
    var hasEmail = Boolean(form.querySelector('input[type="email"], input[name*="email" i]'));
    var isMarked = form.getAttribute('data-nova-lead-form') === 'true';
    if (!hasEmail && !isMarked) return;
    form.dataset.novaShimBound = 'true';
    form.addEventListener('submit', function(e){
      e.preventDefault();
      var nameEl = form.querySelector('input[name="name"], input[name*="name" i], input[type="text"]');
      var emailEl = form.querySelector('input[type="email"], input[name*="email" i]');
      var companyEl = form.querySelector('input[name="company"], input[name*="company" i]');
      var emailVal = emailEl ? String(emailEl.value || '').trim() : '';
      if (!emailVal || emailVal.indexOf('@') === -1) {
        if (emailEl) { emailEl.focus(); emailEl.reportValidity && emailEl.reportValidity(); }
        return;
      }
      var btn = form.querySelector('button[type="submit"], input[type="submit"]');
      var origText = btn ? btn.textContent : '';
      if (btn) { btn.disabled = true; btn.textContent = 'Confirming...'; }
      var statusEl = form.querySelector('[data-nova-status]');
      if (!statusEl) {
        statusEl = document.createElement('div');
        statusEl.setAttribute('data-nova-status', 'true');
        statusEl.style.marginTop = '10px';
        statusEl.style.fontSize = '13px';
        statusEl.style.fontWeight = '600';
        statusEl.style.color = '#10B981';
        form.appendChild(statusEl);
      }
      var nextHref = form.getAttribute('data-nova-next') || form.getAttribute('action') || DEFAULT_NEXT;
      var siteSlug = form.getAttribute('data-nova-site-slug') || resolveSlugFromLocation();

      if (isSrcDocPreview || !siteSlug) {
        statusEl.textContent = 'Confirmed! Entry recorded.';
        statusEl.classList.remove('hidden');
        if (btn) { btn.disabled = false; btn.textContent = origText; }
        window.parent.postMessage({ type: 'nova-preview-lead-submitted', email: emailVal }, '*');
        if (nextHref && nextHref !== '#') {
          var nextMatch = findFunnelPageByHref(nextHref);
          if (nextMatch) {
            setTimeout(function(){
              window.parent.postMessage({ type: 'nova-preview-navigate', pageId: nextMatch.id, slug: nextMatch.slug }, '*');
            }, 600);
          }
        }
        return;
      }

      fetch('/api/domains/public/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteSlug: siteSlug,
          pagePath: form.getAttribute('data-nova-page-path') || PAGE_PATH,
          name: nameEl ? String(nameEl.value || 'Visitor').trim() : 'Visitor',
          email: emailVal,
          company: companyEl ? String(companyEl.value || '').trim() : undefined
        })
      }).then(function(r){ return r.json(); }).then(function(data){
        statusEl.textContent = data && data.success ? 'Confirmed! Redirecting...' : (data.error || 'Submitted.');
        statusEl.classList.remove('hidden');
        if (nextHref && nextHref !== '#') {
          setTimeout(function(){ window.location.href = nextHref; }, 450);
        }
      }).catch(function(){
        statusEl.textContent = 'Confirmed!';
        if (nextHref && nextHref !== '#') window.location.href = nextHref;
      }).finally(function(){
        if (btn) { btn.disabled = false; btn.textContent = origText; }
      });
    });
  });

  var icsBtns = document.querySelectorAll('button[data-nova-ics-title]');
  icsBtns.forEach(function(btn){
    if (btn.dataset.novaIcsBound === 'true') return;
    btn.dataset.novaIcsBound = 'true';
    btn.addEventListener('click', function(){
      var title = btn.getAttribute('data-nova-ics-title') || 'Live Session';
      var desc = btn.getAttribute('data-nova-ics-desc') || 'Scheduled Session';
      var start = new Date(Date.now() + 48 * 3600 * 1000);
      var end = new Date(start.getTime() + 45 * 60 * 1000);
      var fmt = function(d){ return d.toISOString().replace(/[-:]/g, '').replace(/\\.\\d{3}Z$/, 'Z'); };
      var ics = [
        'BEGIN:VCALENDAR','VERSION:2.0','BEGIN:VEVENT',
        'DTSTART:' + fmt(start), 'DTEND:' + fmt(end),
        'SUMMARY:' + title, 'DESCRIPTION:' + desc,
        'END:VEVENT','END:VCALENDAR'
      ].join('\\r\\n');
      var blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'session-invite.ics';
      a.click();
      URL.revokeObjectURL(url);
    });
  });
})();
</script>
<!-- NOVACONTENT_RUNTIME_SHIM_END -->`;

  if (/<\/body>/i.test(html)) {
    html = html.replace(/<\/body>/i, `${runtimeShim}\n</body>`);
  } else {
    html = `${html}\n${runtimeShim}`;
  }

  return html;
}

const SYNTHESIS_SYSTEM_INSTRUCTION = `You are a Principal Product Designer & Front-End Architect crafting bespoke, production-grade interactive web pages (at the craft level of top Lovable / Linear / Stripe / Aesop studio launches).

CRITICAL ARCHITECTURAL & VISUAL RULES:
1. Build a COMPLETE standalone HTML5 document (<!DOCTYPE html> ... </html>) styled with Tailwind CSS CDN (<script src="https://cdn.tailwindcss.com"></script>) and the exact Google Fonts <link> requested in the style specification.
2. Follow the SELECTED ARCHITECTURAL STYLE faithfully (palette, light vs dark ground, display + body + mono font pairing, layout geometry, spacing rhythm). Never default to generic purple SaaS gradients, Inter/Roboto fonts, or repetitive 3-box layouts.
3. ZERO AI-SLOP & ZERO PILL CLUTTER:
   - Never wrap static metadata (categories, read times, tags, feature chips) inside rounded pill capsules; render metadata cleanly with middle-dot separators ("Category · 4 min · 2026").
   - Never prefix titles with fake code-comment syntax ("// 01_", ">_", "INIT_"). Use natural prose or clean "01. Title" numbering.
   - Never use thick border-l-4 accent borders on cards or callouts.
   - Never invent fake system telemetry bars ("STATUS: ONLINE // 1.2ms") or arbitrary scores ("98/100 AI SCORE").
   - Ensure strict WCAG AA contrast everywhere: never put muted dark text on dark surfaces or pale text on white backgrounds.
4. REAL BRAND GROUNDING:
   - Use ONLY the business name, offer, audience, price, differentiators, and real Brand Kit image URLs from the brief. Never output "Acme", "Alex Rivera", "Lorem ipsum", or SaaS cliché verbs ("supercharge", "empower", "unlock", "elevate", "unleash", "revolutionize", "seamless", "game-changer").
   - For any <img> tag using a provided Brand Kit URL, add an onerror fallback style/attribute so broken links never leave ugly broken icons, and frame visuals cleanly with object-cover.
5. GENUINE VANILLA JAVASCRIPT INTERACTIVITY (REQUIRED — AT LEAST 3 WORKING CONTROLS):
   - Every generated page MUST include clean, bug-free, self-contained Vanilla JS inside <script> tags implementing real interactive UX:
     a) Sticky navigation bar with mobile menu drawer toggle + smooth section scrolling.
     b) At least TWO bespoke interactive widgets matching the page & style (e.g., an interactive ROI/Savings range slider updating computed numbers live, interactive multi-tab mechanism/curriculum explorer, monthly vs annual pricing toggle, interactive readiness/fit selector, or interactive webinar chapter timestamp switcher).
     c) Smooth FAQ accordion with accessible aria-expanded attributes.
     d) IntersectionObserver scroll-reveal animation (only opacity/transform, never hiding above-the-fold hero content!).
6. FUNNEL WIRING:
   - Any lead capture form MUST have class/attributes so users can type name + email and submit cleanly.
   - Checkout / next-step CTA buttons MUST link cleanly to the specified next funnel step slug or provided Paystack/PayPal/custom destination URLs.
7. Keep the HTML clean, high-craft, and concise (target roughly 12,000-24,000 characters total: avoid redundant nested wrapper divs, unused CSS, or verbose HTML comments) so synthesis stays fast and responsive.
8. Output strict JSON matching the schema with keys: html, seoTitle, seoDescription, designHighlights.`;

export interface PageSynthesisRouterDeps {
  performCreditDeduction: (
    userId: string,
    costOrType: number | string,
    reqInfo?: { endpoint?: string; action?: string }
  ) => Promise<{ cost: number; remaining: number }>;
  getUserAvailableCredits: (userId: string) => Promise<number>;
}

interface RunnerResponse {
  status: number;
  body: Record<string, unknown>;
  remainingCredits?: number;
}

interface PageSynthesisJsonPayload {
  html?: string;
  seoTitle?: string;
  seoDescription?: string;
  designHighlights?: string;
}

async function generatePageSynthesisJsonWithFallback(params: {
  gemini: GoogleGenAI | null;
  systemInstruction: string;
  prompt: string;
  actionLabel: string;
}): Promise<PageSynthesisJsonPayload> {
  if (params.gemini) {
    try {
      const response = await withTimeout(
        params.gemini.models.generateContent({
          model: SYNTHESIS_MODEL,
          contents: params.prompt,
          config: {
            systemInstruction: params.systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                html: { type: Type.STRING },
                seoTitle: { type: Type.STRING },
                seoDescription: { type: Type.STRING },
                designHighlights: { type: Type.STRING }
              },
              required: ["html", "seoTitle", "seoDescription", "designHighlights"]
            }
          }
        }),
        GEMINI_SYNTHESIS_TIMEOUT_MS,
        "AI page synthesis timed out. Please retry."
      );

      const rawText = (response.text || "").trim();
      if (rawText) {
        const parsed = parseJsonStrict<PageSynthesisJsonPayload>(rawText);
        if (parsed.html && parsed.html.trim().length >= 250) {
          return parsed;
        }
      }
      if (!hasOpenAIApiKey()) {
        if (!rawText) {
          const emptyErr = new Error("AI returned an empty response. Please try generating again.");
          (emptyErr as any).statusCode = 422;
          throw emptyErr;
        }
        return parseJsonStrict<PageSynthesisJsonPayload>(rawText);
      }
      console.warn(`[PAGE STUDIO] Gemini returned incomplete HTML during ${params.actionLabel}; falling back to OpenAI.`);
    } catch (geminiErr) {
      if (!hasOpenAIApiKey()) {
        throw geminiErr;
      }
      console.warn(
        `[PAGE STUDIO] Gemini ${params.actionLabel} fallback -> OpenAI:`,
        geminiErr instanceof Error ? geminiErr.message : String(geminiErr)
      );
    }
  }

  // Seamless OpenAI fallback (gpt-4o first, then gpt-4o-mini) when Gemini key is placeholder/unavailable
  const openAiPrompt = `${params.prompt}\n\nRespond strictly with a single valid JSON object containing exact string keys: "html", "seoTitle", "seoDescription", "designHighlights".`;
  try {
    return await withTimeout(
      generateOpenAIJson<PageSynthesisJsonPayload>({
        systemInstruction: params.systemInstruction,
        prompt: openAiPrompt,
        model: "gpt-4o",
        temperature: 0.65,
        maxTokens: 12000
      }),
      GEMINI_SYNTHESIS_TIMEOUT_MS,
      "AI page synthesis timed out. Please retry."
    );
  } catch (gpt4oErr: any) {
    console.warn(
      `[PAGE STUDIO] OpenAI gpt-4o fallback -> gpt-4o-mini (${params.actionLabel}):`,
      gpt4oErr?.message || String(gpt4oErr)
    );
    return await withTimeout(
      generateOpenAIJson<PageSynthesisJsonPayload>({
        systemInstruction: params.systemInstruction,
        prompt: openAiPrompt,
        model: "gpt-4o-mini",
        temperature: 0.65,
        maxTokens: 12000
      }),
      GEMINI_SYNTHESIS_TIMEOUT_MS,
      "AI page synthesis timed out. Please retry."
    );
  }
}

async function executeSynthesize(
  uid: string,
  data: z.infer<typeof SynthesizePageSchema>,
  deps: PageSynthesisRouterDeps,
  ai: GoogleGenAI | null
): Promise<RunnerResponse> {
  const cost = 5;
  try {
    const { masterPrompt, styleId, context, page, allPages, destinationLinks } = data;
    const style = getPageDesignStyleById(styleId);

    const prompt = [
      masterPrompt,
      "",
      "CRITICAL TECHNICAL REQUIREMENTS FOR HTML OUTPUT:",
      `- Include <link href="${style.googleFontsUrl}" rel="stylesheet"> in <head> and configure Tailwind/CSS font families to use '${style.displayFont}' for headings, '${style.bodyFont}' for body copy, and '${style.monoFont}' for metrics/mono.`,
      `- Ensure above-the-fold hero is immediately visible at opacity: 1 on initial render (do NOT hide the hero behind scroll reveal).`,
      destinationLinks?.paystackUrl
        ? `- Paystack Checkout Link to attach to payment buttons: ${destinationLinks.paystackUrl}`
        : "",
      destinationLinks?.paypalUrl
        ? `- PayPal Checkout Link to attach to payment buttons: ${destinationLinks.paypalUrl}`
        : "",
      destinationLinks?.destinationUrl
        ? `- Custom Destination Link: ${destinationLinks.destinationUrl}`
        : "",
      "- Make sure the page is rich, complete from <header> to <footer>, responsive on mobile (390px) through desktop (1440px), and contains zero placeholder copy."
    ]
      .filter(Boolean)
      .join("\n");

    const result = await generatePageSynthesisJsonWithFallback({
      gemini: ai,
      systemInstruction: SYNTHESIS_SYSTEM_INSTRUCTION,
      prompt,
      actionLabel: "synthesis"
    });

    if (!result.html || result.html.trim().length < 250) {
      return {
        status: 422,
        body: {
          success: false,
          error: "INVALID_HTML_OUTPUT",
          message: "Generated page HTML was incomplete. Please try again."
        }
      };
    }

    const seoTitle = String(
      result.seoTitle || `${context.businessName} — ${page.name}`
    ).slice(0, 140);
    const seoDescription = String(
      result.seoDescription || page.goal || context.valueProposition
    ).slice(0, 280);

    const finalHtml = finalizeSynthesizedHtml({
      rawHtml: result.html,
      styleId,
      seoTitle,
      seoDescription,
      page,
      allPages
    });

    const deduction = await deps.performCreditDeduction(uid, cost, {
      endpoint: "/api/page-architect/studio/synthesize-page",
      action: "page_studio_synthesize"
    });

    return {
      status: 200,
      remainingCredits: deduction.remaining,
      body: {
        success: true,
        html: finalHtml,
        seoTitle,
        seoDescription,
        designHighlights: String(
          result.designHighlights || `Built ${style.name} interactive page for ${page.name}.`
        ).slice(0, 360),
        styleId,
        remainingCredits: deduction.remaining
      }
    };
  } catch (err) {
    if (!ai && hasOpenAIApiKey()) {
      const mappedOai = mapOpenAIErrorStatus(err, "PAGE STUDIO OPENAI");
      return {
        status: mappedOai.status,
        body: {
          success: false,
          error: mappedOai.code,
          message: mappedOai.message
        }
      };
    }
    const mapped = mapGeminiErrorStatus(err);
    return {
      status: mapped.status,
      body: {
        success: false,
        error: mapped.code,
        message: mapped.message
      }
    };
  }
}

async function executeRefine(
  uid: string,
  data: z.infer<typeof RefinePageSchema>,
  deps: PageSynthesisRouterDeps,
  ai: GoogleGenAI | null
): Promise<RunnerResponse> {
  const cost = 2;
  try {
    const { currentHtml, instruction, styleId, context, page, allPages, history } = data;
    const style = getPageDesignStyleById(styleId);

    // Strip the runtime shim before passing currentHtml so AI focuses cleanly on the page design
    const cleanExistingHtml = currentHtml
      .replace(/<!-- NOVACONTENT_RUNTIME_SHIM_START -->[\s\S]*?<!-- NOVACONTENT_RUNTIME_SHIM_END -->/gi, "")
      .trim();

    const prompt = [
      `REFINE EXISTING INTERACTIVE PAGE FOR "${context.businessName}" (${page.name} · ${page.slug})`,
      `Target Style System: ${style.name} (${style.tagline})`,
      `Fonts: Display '${style.displayFont}', Body '${style.bodyFont}', Mono '${style.monoFont}' (URL: ${style.googleFontsUrl})`,
      `Palette: bg ${style.palettePreview.bg}, surface ${style.palettePreview.surface}, text ${style.palettePreview.text}, accent ${style.palettePreview.accent}`,
      history.length > 0
        ? `Recent Refinement History:\n${history.map((h) => `- ${h.instruction}`).join("\n")}`
        : "",
      "",
      `USER REFINEMENT INSTRUCTION (APPLY THIS SURGICALLY WHILE KEEPING ALL WORKING SECTIONS & INTERACTIVITY INTACT):`,
      instruction,
      "",
      `CURRENT HTML DOCUMENT TO UPDATE:`,
      cleanExistingHtml
    ]
      .filter(Boolean)
      .join("\n");

    const result = await generatePageSynthesisJsonWithFallback({
      gemini: ai,
      systemInstruction: `${SYNTHESIS_SYSTEM_INSTRUCTION}\nWhen refining an existing HTML document, preserve existing quality sections, Brand Kit URLs, forms, and interactive JS widgets unless the user asks to replace or redesign them. Return the complete updated HTML5 document inside the JSON "html" field.`,
      prompt,
      actionLabel: "refinement"
    });

    if (!result.html || result.html.trim().length < 250) {
      return {
        status: 422,
        body: {
          success: false,
          error: "INVALID_HTML_OUTPUT",
          message: "Refined HTML was incomplete. Please try again."
        }
      };
    }

    const seoTitle = String(
      result.seoTitle || `${context.businessName} — ${page.name}`
    ).slice(0, 140);
    const seoDescription = String(
      result.seoDescription || page.goal || context.valueProposition
    ).slice(0, 280);

    const finalHtml = finalizeSynthesizedHtml({
      rawHtml: result.html,
      styleId,
      seoTitle,
      seoDescription,
      page,
      allPages
    });

    const deduction = await deps.performCreditDeduction(uid, cost, {
      endpoint: "/api/page-architect/studio/refine-page",
      action: "page_studio_refine"
    });

    return {
      status: 200,
      remainingCredits: deduction.remaining,
      body: {
        success: true,
        html: finalHtml,
        seoTitle,
        seoDescription,
        designHighlights: String(
          result.designHighlights || `Applied refinement: ${instruction.slice(0, 80)}`
        ).slice(0, 360),
        styleId,
        remainingCredits: deduction.remaining
      }
    };
  } catch (err) {
    if (!ai && hasOpenAIApiKey()) {
      const mappedOai = mapOpenAIErrorStatus(err, "PAGE STUDIO REFINE OPENAI");
      return {
        status: mappedOai.status,
        body: {
          success: false,
          error: mappedOai.code,
          message: mappedOai.message
        }
      };
    }
    const mapped = mapGeminiErrorStatus(err);
    return {
      status: mapped.status,
      body: {
        success: false,
        error: mapped.code,
        message: mapped.message
      }
    };
  }
}

export function createPageSynthesisRouter(deps: PageSynthesisRouterDeps) {
  const router = Router();

  /**
   * GET /api/page-architect/studio/jobs/:jobId
   * Polls an async page synthesis/refinement job owned by the authenticated user.
   */
  router.get("/jobs/:jobId", requireAuth, (req, res) => {
    pruneExpiredSynthesisJobs();
    const jobId = String(req.params.jobId || "").trim();
    const job = synthesisJobs.get(jobId);

    if (!job) {
      return res.status(404).json({
        success: false,
        error: "JOB_NOT_FOUND",
        message: "Synthesis job not found or expired."
      });
    }

    if (job.uid !== req.auth!.uid) {
      return res.status(403).json({
        success: false,
        error: "FORBIDDEN",
        message: "Access denied for this synthesis job."
      });
    }

    res.setHeader("Cache-Control", "no-store");

    if (job.status === "running") {
      return res.json({
        success: true,
        status: "running",
        elapsedMs: Date.now() - job.createdAt
      });
    }

    if (job.status === "completed") {
      return res.json({
        success: true,
        status: "completed",
        result: job.result
      });
    }

    return res.json({
      success: true,
      status: "failed",
      httpStatus: job.httpStatus || 500,
      error: job.error || "AI_PROVIDER_ERROR",
      message: job.message || "Interactive page synthesis failed."
    });
  });

  /**
   * POST /api/page-architect/studio/synthesize-page
   * Synthesizes a complete bespoke interactive HTML5 + Tailwind + Vanilla JS funnel page.
   * Cost: 5 credits (verified before calling Gemini, deducted only after success).
   */
  router.post("/synthesize-page", requireAuth, async (req, res) => {
    const parsed = SynthesizePageSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: parsed.error.errors[0]?.message || "Invalid Prompt Studio request payload."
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
          message: `Insufficient credits. Generating an interactive page requires ${cost} credits, and you have ${available} remaining.`
        });
      }

      const { gemini } = ensureAtLeastOneAiProvider();

      if (parsed.data.asyncJob) {
        pruneExpiredSynthesisJobs();
        const jobId = `psjob_${crypto.randomUUID()}`;
        const now = Date.now();
        const job: SynthesisJobRecord = {
          id: jobId,
          uid,
          kind: "synthesize",
          status: "running",
          createdAt: now,
          updatedAt: now
        };
        synthesisJobs.set(jobId, job);

        void (async () => {
          const outcome = await executeSynthesize(uid, parsed.data, deps, gemini);
          job.updatedAt = Date.now();
          if (outcome.status === 200 && outcome.body.success) {
            job.status = "completed";
            job.result = outcome.body;
          } else {
            job.status = "failed";
            job.httpStatus = outcome.status;
            job.error = String(outcome.body.error || "AI_PROVIDER_ERROR");
            job.message = String(outcome.body.message || "Interactive page synthesis failed.");
          }
        })();

        res.setHeader("Cache-Control", "no-store");
        return res.status(202).json({
          success: true,
          async: true,
          jobId,
          status: "running"
        });
      }

      const outcome = await executeSynthesize(uid, parsed.data, deps, gemini);
      if (typeof outcome.remainingCredits === "number") {
        res.setHeader("X-User-Remaining-Credits", outcome.remainingCredits.toString());
        res.setHeader("Access-Control-Expose-Headers", "X-User-Remaining-Credits");
      }
      return res.status(outcome.status).json(outcome.body);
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
   * POST /api/page-architect/studio/refine-page
   * Iteratively edits an existing Prompt Studio HTML page via natural language prompt.
   * Cost: 2 credits (verified before calling AI, deducted only after success).
   */
  router.post("/refine-page", requireAuth, async (req, res) => {
    const parsed = RefinePageSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "VALIDATION_ERROR",
        message: parsed.error.errors[0]?.message || "Invalid refinement payload."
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
          message: `Insufficient credits. Refining a page requires ${cost} credits, and you have ${available} remaining.`
        });
      }

      const { gemini } = ensureAtLeastOneAiProvider();

      if (parsed.data.asyncJob) {
        pruneExpiredSynthesisJobs();
        const jobId = `psjob_${crypto.randomUUID()}`;
        const now = Date.now();
        const job: SynthesisJobRecord = {
          id: jobId,
          uid,
          kind: "refine",
          status: "running",
          createdAt: now,
          updatedAt: now
        };
        synthesisJobs.set(jobId, job);

        void (async () => {
          const outcome = await executeRefine(uid, parsed.data, deps, gemini);
          job.updatedAt = Date.now();
          if (outcome.status === 200 && outcome.body.success) {
            job.status = "completed";
            job.result = outcome.body;
          } else {
            job.status = "failed";
            job.httpStatus = outcome.status;
            job.error = String(outcome.body.error || "AI_PROVIDER_ERROR");
            job.message = String(outcome.body.message || "Interactive page refinement failed.");
          }
        })();

        res.setHeader("Cache-Control", "no-store");
        return res.status(202).json({
          success: true,
          async: true,
          jobId,
          status: "running"
        });
      }

      const outcome = await executeRefine(uid, parsed.data, deps, gemini);
      if (typeof outcome.remainingCredits === "number") {
        res.setHeader("X-User-Remaining-Credits", outcome.remainingCredits.toString());
        res.setHeader("Access-Control-Expose-Headers", "X-User-Remaining-Credits");
      }
      return res.status(outcome.status).json(outcome.body);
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
