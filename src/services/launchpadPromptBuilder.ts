import { auth } from '../firebase';
import { safeStorage } from '../utils/safeStorage';
import { getPageDesignStyleById, PageDesignStyleSpec } from '../data/pageDesignStyles';
import type {
  CreativeDirectorContext,
  FunnelDestinationConfig,
  FunnelStep,
  PageDesignStyleId,
} from '../types/pageArchitect';

export interface LaunchpadIntelligenceSnapshot {
  completedStepIds: string[];
  completedMilestones: string[];
  cofounderKeyPoints: string[];
  onboardingNotes: string[];
}

const LAUNCHPAD_STEP_LABELS: Record<string, string> = {
  step_1: 'Locked Ideal Customer Profile (ICP)',
  step_2: 'Formulated Unique Value Proposition (UVP)',
  step_3: 'Established Pricing Architecture',
  step_4: 'Generated Brand Logo & Monogram',
  step_5: 'Established 4-Token Color System',
  step_6: 'Built Standalone HTML5 Landing Page',
  step_7: 'Produced Multi-Format Ad Graphics',
  step_8: 'Drafted Direct-Response Copy Suite',
  step_9: 'Deployed Lead Magnet Squeeze Funnel',
  step_10: 'Orchestrated Webinar Funnel Masterclass',
  step_11: 'Qualified B2B Decision-Makers',
  step_12: 'Configured CRM Customer Pipeline',
};

export function extractLaunchpadSnapshot(
  businessName: string,
  userEmail?: string | null
): LaunchpadIntelligenceSnapshot {
  const completedStepIds: string[] = [];
  const cofounderKeyPoints: string[] = [];
  const onboardingNotes: string[] = [];

  try {
    const rawSteps = safeStorage.getItem(`novacontent_launchpad_steps_${businessName}`);
    if (rawSteps) {
      const parsed = JSON.parse(rawSteps);
      if (Array.isArray(parsed)) {
        parsed.forEach((s) => {
          if (typeof s === 'string') completedStepIds.push(s);
        });
      }
    }
  } catch {}

  try {
    const activeProjId = safeStorage.getItem('novacontent_active_project_id') || 'proj_default';
    const rawConvs = safeStorage.getItem('novacontent_cofounder_conversations');
    if (rawConvs) {
      const convs = JSON.parse(rawConvs);
      if (Array.isArray(convs)) {
        const match =
          convs.find((c: any) => c.projectId === activeProjId) || convs[0];
        if (match?.facts?.userProvidedFacts && Array.isArray(match.facts.userProvidedFacts)) {
          match.facts.userProvidedFacts.slice(0, 6).forEach((f: any) => {
            if (typeof f === 'string' && f.trim()) cofounderKeyPoints.push(f.trim());
          });
        }
        if (match?.deliverables && Array.isArray(match.deliverables)) {
          match.deliverables.slice(0, 4).forEach((d: any) => {
            if (d?.title) cofounderKeyPoints.push(`Deliverable: ${d.title}`);
          });
        }
      }
    }
  } catch {}

  try {
    if (userEmail) {
      const rawDraft = safeStorage.getItem(`novacontent_onboarding_draft_${userEmail}`);
      if (rawDraft) {
        const draft = JSON.parse(rawDraft);
        if (draft?.businessDescription) onboardingNotes.push(`Overview: ${draft.businessDescription}`);
        if (draft?.revenueGoal) onboardingNotes.push(`Revenue Goal: ${draft.revenueGoal}`);
        if (draft?.location) onboardingNotes.push(`Market/Region: ${draft.location}`);
      }
    }
  } catch {}

  const completedMilestones = completedStepIds.map(
    (id) => LAUNCHPAD_STEP_LABELS[id] || id
  );

  return {
    completedStepIds,
    completedMilestones,
    cofounderKeyPoints,
    onboardingNotes,
  };
}

export function autoRecommendDesignStyle(
  context: CreativeDirectorContext,
  page: FunnelStep
): PageDesignStyleId {
  if (page.designStyleId) return page.designStyleId;

  if (
    page.type === 'webinar_registration' ||
    page.type === 'webinar_confirmation' ||
    page.type === 'webinar_replay' ||
    page.type === 'upsell'
  ) {
    return 'direct_response_vsl';
  }

  const haystack = `${context.industryNiche} ${context.brandTone} ${context.coreOffer}`.toLowerCase();

  if (/(luxury|boutique|consult|wealth|advisory|real estate|architecture|legal|concierge)/.test(haystack)) {
    return 'editorial_luxury';
  }
  if (/(wellness|health|coach|fitness|nutrition|education|mindset|sustainable|organic|therapy)/.test(haystack)) {
    return 'warm_organic';
  }
  if (/(creative|studio|design|agency|creator|ecommerce|fashion|media|video|brand)/.test(haystack)) {
    return 'kinetic_showcase';
  }
  if (/(fintech|enterprise|b2b|ops|logistics|finance|accounting|compliance|engineering)/.test(haystack)) {
    return 'swiss_precision';
  }
  if (/(ai|saas|software|platform|automation|analytics|dev|cloud|cyber)/.test(haystack)) {
    return 'obsidian_bento';
  }

  return page.type === 'product_sales' || page.type === 'checkout'
    ? 'swiss_precision'
    : 'obsidian_bento';
}

function resolveCheckoutDestinationNote(
  page: FunnelStep,
  allPages: FunnelStep[],
  destinationLinks?: FunnelDestinationConfig
): string {
  const idx = allPages.findIndex((p) => p.id === page.id);
  const nextStep = allPages[idx + 1] || null;
  const lines: string[] = [];

  if (nextStep) {
    lines.push(
      `- Primary Funnel Progression Target: "${nextStep.name}" (href="${nextStep.slug || '/'}")`
    );
  }

  if (destinationLinks && destinationLinks.primaryProvider !== 'internal') {
    if (destinationLinks.paystackUrl) {
      lines.push(`- Paystack Payment URL (wire to payment buttons): ${destinationLinks.paystackUrl}`);
    }
    if (destinationLinks.paypalUrl) {
      lines.push(`- PayPal Payment URL (wire to payment buttons): ${destinationLinks.paypalUrl}`);
    }
    if (destinationLinks.destinationUrl) {
      lines.push(`- External Checkout / Booking URL: ${destinationLinks.destinationUrl}`);
    }
  }

  return lines.join('\n');
}

function getInteractiveRequirementsForStep(page: FunnelStep, style: PageDesignStyleSpec): string {
  const shared = [
    '1. Sticky responsive header with smooth anchor scrolling + working mobile drawer toggle button.',
    '2. Scroll-triggered entrance animations via IntersectionObserver (respecting prefers-reduced-motion).',
    '3. Smooth single-open or multi-open FAQ accordion with rotating +/- indicator.',
  ];

  if (page.type === 'optin' || page.type === 'webinar_registration') {
    return [
      ...shared,
      '4. Working lead capture <form data-nova-lead-form="true"> with name, email, and optional company inputs, instant inline validation, and confirmation feedback state.',
      page.type === 'webinar_registration'
        ? '5. Interactive session time-slot selector buttons (clicking updates selected session summary) + Agenda Topic tabs.'
        : '5. Interactive preview / inside-the-playbook chapter tabs letting visitors inspect what they receive before opting in.',
    ].join('\n');
  }

  if (page.type === 'webinar_confirmation') {
    return [
      ...shared,
      '4. Working "Add to Calendar (.ics)" button with data-nova-ics-title attribute + interactive 3-step Pre-Training Checklist checkboxes with live completion counter.',
    ].join('\n');
  }

  if (page.type === 'webinar_replay') {
    return [
      ...shared,
      '4. Interactive chapter timestamp switcher updating the active takeaway highlight & jumping straight into the offer stack.',
      '5. Interactive Pricing / Value-Stack breakdown with FAQ objection toggle.',
    ].join('\n');
  }

  if (page.type === 'checkout' || page.type === 'product_sales' || page.type === 'upsell') {
    return [
      ...shared,
      '4. Interactive Billing / Package Tier Selector (e.g. Starter vs Growth vs VIP, or Monthly vs Annual) dynamically updating price & CTA state.',
      '5. Interactive Guarantee & Deliverables Drawer/Tabs + live checkout action routing.',
    ].join('\n');
  }

  // Default landing / thank_you
  return [
    ...shared,
    `4. ${style.recommendedInteractions[0] || 'Interactive ROI / Outcome Calculator slider updating live metrics.'}`,
    `5. ${style.recommendedInteractions[1] || 'Tabbed Solution / Mechanism Showcase letting users switch between 3-4 workflows.'}`,
    '6. Embedded lead-capture or newsletter/audit <form data-nova-lead-form="true"> with instant inline validation.',
  ].join('\n');
}

export function buildMasterPagePrompt(params: {
  context: CreativeDirectorContext;
  page: FunnelStep;
  allPages: FunnelStep[];
  destinationLinks?: FunnelDestinationConfig;
  styleId?: PageDesignStyleId;
  userEmail?: string | null;
}): string {
  const { context, page, allPages, destinationLinks, userEmail } = params;
  const resolvedStyleId = params.styleId || autoRecommendDesignStyle(context, page);
  const style = getPageDesignStyleById(resolvedStyleId);
  const launchpad = extractLaunchpadSnapshot(context.businessName, userEmail);
  const routingNote = resolveCheckoutDestinationNote(page, allPages, destinationLinks);

  const funnelFlowText = allPages
    .map((p, i) => `${i + 1}. ${p.name} (${p.slug}) [${p.type}]`)
    .join(' -> ');

  const lines: string[] = [
    `BUILD A BESPOKE, HIGH-CONVERSION INTERACTIVE FUNNEL PAGE FOR "${context.businessName.toUpperCase()}"`,
    '',
    `[1. SELECTED ARCHITECTURAL STYLE: ${style.name.toUpperCase()}]`,
    `- Aesthetic Direction: ${style.tagline}`,
    `- Display Font: ${style.displayFont} | Body Font: ${style.bodyFont} | Mono Font: ${style.monoFont}`,
    `- Color System: Canvas ${style.palettePreview.bg} | Surface ${style.palettePreview.surface} | Ink ${style.palettePreview.text} | Muted ${style.palettePreview.muted} | Accent ${style.palettePreview.accent}`,
    `- Brand Accent Reference: Primary ${context.colors.primary}, Accent ${context.colors.accent}`,
    `- Hero Composition: ${style.heroComposition}`,
    `- Layout Grammar: ${style.layoutRules}`,
    `- Anti-Slop Discipline: ${style.antiSlopDirectives.join('; ')}`,
    '',
    `[2. BUSINESS FOUNDATION & OFFER BRIEF]`,
    `- Business Name: ${context.businessName}`,
    `- Industry / Niche: ${context.industryNiche}`,
    `- Tagline: ${context.tagline}`,
    `- Ideal Customer (ICP): ${context.targetAudience}`,
    `- Core Offer: ${context.coreOffer} (${context.pricePoint})`,
    `- Value Proposition: ${context.valueProposition}`,
    `- Market Positioning: ${context.positioning}`,
    `- Audience Pain Points Solved: ${context.painPoints.join(' | ')}`,
    `- Key Differentiators: ${context.differentiators.join(' | ')}`,
    `- Risk Reversal / Guarantee: ${context.guarantee}`,
    `- Brand Voice & Tone: ${context.brandTone}`,
    `- Primary CTA: ${context.primaryCta}`,
  ];

  if (context.cofounderDecisions.length > 0 || launchpad.cofounderKeyPoints.length > 0) {
    lines.push('');
    lines.push('[3. BUSINESS LAUNCHPAD & AI CO-FOUNDER INTELLIGENCE]');
    if (launchpad.completedMilestones.length > 0) {
      lines.push(`- Completed Launchpad Milestones: ${launchpad.completedMilestones.slice(0, 6).join(', ')}`);
    }
    const strategicFacts = [...context.cofounderDecisions, ...launchpad.cofounderKeyPoints].slice(0, 6);
    if (strategicFacts.length > 0) {
      lines.push(`- Strategic Context: ${strategicFacts.join(' | ')}`);
    }
    if (launchpad.onboardingNotes.length > 0) {
      lines.push(`- Launch Notes: ${launchpad.onboardingNotes.join(' | ')}`);
    }
  }

  lines.push('');
  lines.push('[4. FUNNEL CONTEXT & CURRENT PAGE MISSION]');
  lines.push(`- Funnel Architecture: ${funnelFlowText}`);
  lines.push(`- Active Page: "${page.name}" (${page.slug}, stage type: ${page.type})`);
  lines.push(`- Primary Conversion Goal: ${page.goal}`);
  lines.push(`- Page Strategy Summary: ${page.summary}`);
  lines.push(`- Planned Narrative Flow: ${page.plannedSections.join(' -> ')}`);
  if (routingNote) lines.push(routingNote);

  const safeAssetRef = (url: string | undefined, token: string): string => {
    if (!url) return '';
    return url.startsWith('data:') && url.length > 300 ? token : url;
  };

  lines.push('');
  lines.push('[5. BRAND KIT VISUAL ASSETS (USE EXACT URL OR TOKEN IF EMBEDDING IMAGES)]');
  if (context.brandAssets.logoUrl) {
    lines.push(`- Brand Logo URL: ${safeAssetRef(context.brandAssets.logoUrl, '{{BRAND_LOGO_ASSET}}')}`);
  }
  lines.push(`- Hero Visual URL: ${safeAssetRef(context.brandAssets.heroUrl, '{{BRAND_HERO_ASSET}}')}`);
  lines.push(`- Feature Context URL: ${safeAssetRef(context.brandAssets.featureUrl, '{{BRAND_FEATURE_ASSET}}')}`);
  lines.push(`- Lifestyle / Social URL: ${safeAssetRef(context.brandAssets.lifestyleUrl, '{{BRAND_LIFESTYLE_ASSET}}')}`);

  lines.push('');
  lines.push('[6. REQUIRED INTERACTIVE VANILLA JAVASCRIPT MICRO-INTERACTIONS]');
  lines.push(getInteractiveRequirementsForStep(page, style));

  return lines.join('\n');
}

export interface SynthesizePageResult {
  html: string;
  seoTitle: string;
  seoDescription: string;
  designHighlights: string;
  styleId: PageDesignStyleId;
  remainingCredits?: number;
}

const SESSION_EXPIRED_ERROR =
  'Your preview session expired or blocked cookies. Please reload this browser tab (or open the app in a new tab) and try again.';

function compactBrandAssetsForTransport(brandAssets: CreativeDirectorContext['brandAssets']) {
  const tokenMap: Array<{ token: string; value: string }> = [];
  const compact = (val: string | undefined, token: string): string => {
    const raw = val || '';
    if (raw.startsWith('data:') && raw.length > 300) {
      tokenMap.push({ token, value: raw });
      return token;
    }
    return raw;
  };

  return {
    transportAssets: {
      logoUrl: compact(brandAssets.logoUrl, '{{BRAND_LOGO_ASSET}}'),
      heroUrl: compact(brandAssets.heroUrl, '{{BRAND_HERO_ASSET}}'),
      featureUrl: compact(brandAssets.featureUrl, '{{BRAND_FEATURE_ASSET}}'),
      lifestyleUrl: compact(brandAssets.lifestyleUrl, '{{BRAND_LIFESTYLE_ASSET}}'),
    },
    tokenMap,
  };
}

function replaceDataTokensInText(text: string, tokenMap: Array<{ token: string; value: string }>): string {
  let out = text;
  for (const { token, value } of tokenMap) {
    if (value && out.includes(value)) {
      out = out.split(value).join(token);
    }
  }
  return out;
}

function restoreDataTokensInHtml(html: string, tokenMap: Array<{ token: string; value: string }>): string {
  let out = html;
  for (const { token, value } of tokenMap) {
    if (value && out.includes(token)) {
      out = out.split(token).join(value);
    }
  }
  return out;
}

type HtmlProxyKind = 'cookie_check' | 'spa_shell' | 'warmup' | 'unknown_html';

function classifyHtmlProxyResponse(rawText: string, status: number): HtmlProxyKind {
  if (/cookie check|__cookie_check|applet-auth-bridge|__aistudio_auth|_aistudio-iframe\.js|accounts\.google\.com|<title>\s*302 Found/i.test(rawText)) {
    return 'cookie_check';
  }
  if (/<div\s+id=["']root["']\s*>/i.test(rawText)) {
    return 'spa_shell';
  }
  if (
    status === 502 ||
    status === 503 ||
    status === 504 ||
    /starting server|warmup_start_time|warming up|please wait.*server|application loading/i.test(rawText)
  ) {
    return 'warmup';
  }
  return 'unknown_html';
}

function extractHtmlDiagnosticHint(rawText: string): string {
  const titleMatch = rawText.match(/<title[^>]*>([^<]{1,120})<\/title>/i);
  if (titleMatch?.[1]?.trim()) {
    return titleMatch[1].replace(/\s+/g, ' ').trim();
  }
  const stripped = rawText
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return stripped ? stripped.slice(0, 90) : 'Unexpected HTML response';
}

async function waitForBackendReady(maxWaitMs = 25000): Promise<'ready' | 'auth_redirect' | 'timeout'> {
  const deadline = Date.now() + maxWaitMs;
  while (Date.now() < deadline) {
    try {
      const healthRes = await fetch('/api/health', {
        method: 'GET',
        cache: 'no-store',
        redirect: 'manual',
      });
      if (healthRes.type === 'opaqueredirect' || (healthRes.status >= 300 && healthRes.status < 400)) {
        return 'auth_redirect';
      }
      const ct = (healthRes.headers.get('content-type') || '').toLowerCase();
      if (healthRes.ok && ct.includes('application/json')) {
        const healthBody = await healthRes.json().catch(() => null);
        if (healthBody?.status === 'ok') {
          return 'ready';
        }
      } else {
        const txt = await healthRes.text().catch(() => '');
        if (txt && classifyHtmlProxyResponse(txt, healthRes.status) === 'cookie_check') {
          return 'auth_redirect';
        }
      }
    } catch {
      // Server still booting; continue polling until deadline
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
  return 'timeout';
}

async function ensureBackendWarm(): Promise<void> {
  try {
    const res = await fetch('/api/health', {
      method: 'GET',
      cache: 'no-store',
      redirect: 'manual',
    });
    if (res.type === 'opaqueredirect' || (res.status >= 300 && res.status < 400)) {
      throw new Error(SESSION_EXPIRED_ERROR);
    }
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (res.ok && ct.includes('application/json')) {
      const body = await res.json().catch(() => null);
      if (body?.status === 'ok') return;
    } else {
      const txt = await res.text().catch(() => '');
      if (txt && classifyHtmlProxyResponse(txt, res.status) === 'cookie_check') {
        throw new Error(SESSION_EXPIRED_ERROR);
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message === SESSION_EXPIRED_ERROR) {
      throw err;
    }
  }

  const readyState = await waitForBackendReady(25000);
  if (readyState === 'auth_redirect') {
    throw new Error(SESSION_EXPIRED_ERROR);
  }
  if (readyState === 'timeout') {
    throw new Error(
      'The backend server is still warming up. Please wait a few seconds and try again.'
    );
  }
}

async function pollStudioJob<T>(
  jobId: string,
  currentUser: NonNullable<typeof auth.currentUser>,
  fallbackError: string
): Promise<{ status: 'completed'; data: T } | { status: 'job_lost' }> {
  const pollUrl = `/api/page-architect/studio/jobs/${encodeURIComponent(jobId)}`;
  const deadline = Date.now() + 95000;

  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 1600));
    const token = await currentUser.getIdToken();
    let res: Response;
    try {
      res = await fetch(pollUrl, {
        method: 'GET',
        cache: 'no-store',
        redirect: 'manual',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    } catch {
      const ready = await waitForBackendReady(15000);
      if (ready === 'auth_redirect') throw new Error(SESSION_EXPIRED_ERROR);
      continue;
    }

    if (res.type === 'opaqueredirect' || (res.status >= 300 && res.status < 400)) {
      throw new Error(SESSION_EXPIRED_ERROR);
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const rawText = await res.text();
    const trimmed = rawText.trim();
    const looksLikeHtml =
      contentType.includes('text/html') ||
      trimmed.startsWith('<!doctype') ||
      trimmed.startsWith('<html') ||
      trimmed.startsWith('<');

    if (looksLikeHtml || res.status === 502 || res.status === 503 || res.status === 504) {
      const kind = looksLikeHtml ? classifyHtmlProxyResponse(trimmed, res.status) : 'warmup';
      if (kind === 'cookie_check') throw new Error(SESSION_EXPIRED_ERROR);
      if (kind === 'spa_shell') {
        throw new Error(
          'API route returned the app shell HTML instead of JSON. Please refresh the Dev preview or republish your Shared App URL.'
        );
      }
      const ready = await waitForBackendReady(15000);
      if (ready === 'auth_redirect') throw new Error(SESSION_EXPIRED_ERROR);
      continue;
    }

    let data: any = null;
    if (trimmed) {
      try {
        data = JSON.parse(trimmed);
      } catch {
        continue;
      }
    }

    if (res.status === 404 && data?.error === 'JOB_NOT_FOUND') {
      return { status: 'job_lost' };
    }

    if (!res.ok) {
      throw new Error(data?.message || data?.error || `${fallbackError} (HTTP ${res.status}).`);
    }

    if (data?.status === 'running') {
      continue;
    }

    if (data?.status === 'completed' && data?.result) {
      return { status: 'completed', data: data.result as T };
    }

    if (data?.status === 'failed') {
      throw new Error(data?.message || data?.error || fallbackError);
    }
  }

  throw new Error('Page synthesis took longer than expected. Please try again.');
}

async function postStudioJson<T>(
  endpoint: string,
  payload: Record<string, unknown>,
  fallbackError: string
): Promise<T> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in to generate interactive pages with AI.');
  }

  await ensureBackendWarm();

  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const token = await currentUser.getIdToken(attempt > 1);
    let res: Response;
    try {
      res = await fetch(endpoint, {
        method: 'POST',
        redirect: 'manual',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ...payload, asyncJob: true }),
      });
    } catch {
      if (attempt < maxAttempts) {
        const health = await waitForBackendReady(25000);
        if (health === 'auth_redirect') {
          throw new Error(SESSION_EXPIRED_ERROR);
        }
        if (health === 'ready') {
          continue;
        }
      }
      throw new Error(
        'Could not reach the server. Please check your connection or refresh the page and try again.'
      );
    }

    if (res.type === 'opaqueredirect' || (res.status >= 300 && res.status < 400)) {
      throw new Error(SESSION_EXPIRED_ERROR);
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const rawText = await res.text();
    const trimmed = rawText.trim();
    const looksLikeHtml =
      contentType.includes('text/html') ||
      trimmed.startsWith('<!doctype') ||
      trimmed.startsWith('<html') ||
      trimmed.startsWith('<');

    if (looksLikeHtml || res.status === 502 || res.status === 503 || res.status === 504) {
      const kind = looksLikeHtml ? classifyHtmlProxyResponse(trimmed, res.status) : 'warmup';
      if (kind === 'cookie_check') {
        throw new Error(SESSION_EXPIRED_ERROR);
      }
      if (kind === 'spa_shell') {
        throw new Error(
          'API route returned the app shell HTML instead of JSON. Please refresh the Dev preview or republish your Shared App URL.'
        );
      }

      if (attempt < maxAttempts) {
        const health = await waitForBackendReady(25000);
        if (health === 'auth_redirect') {
          throw new Error(SESSION_EXPIRED_ERROR);
        }
        if (health === 'ready') {
          continue;
        }
      }

      if (kind === 'unknown_html') {
        const hint = extractHtmlDiagnosticHint(trimmed);
        throw new Error(
          `Preview proxy returned an unexpected HTML page ("${hint}", HTTP ${res.status}). Reload the app tab and try again.`
        );
      }

      throw new Error(
        `The server is restarting or timed out (HTTP ${res.status}). Please wait a few seconds and try again.`
      );
    }

    let data: any = null;
    if (trimmed) {
      try {
        data = JSON.parse(trimmed);
      } catch {
        throw new Error(`${fallbackError} (malformed server response, HTTP ${res.status}).`);
      }
    }

    if (res.status === 202 && data?.async && data?.jobId) {
      const polled = await pollStudioJob<T>(String(data.jobId), currentUser, fallbackError);
      if (polled.status === 'completed') {
        return polled.data;
      }
      if (polled.status === 'job_lost' && attempt < maxAttempts) {
        const ready = await waitForBackendReady(25000);
        if (ready === 'auth_redirect') throw new Error(SESSION_EXPIRED_ERROR);
        continue;
      }
      throw new Error(
        'The server restarted while building your page. Please click generate again.'
      );
    }

    if (!res.ok || !data?.success) {
      throw new Error(
        data?.message || data?.error || `${fallbackError} (HTTP ${res.status}).`
      );
    }

    return data as T;
  }

  throw new Error(fallbackError);
}

export async function aiSynthesizeInteractivePage(params: {
  masterPrompt: string;
  styleId: PageDesignStyleId;
  context: CreativeDirectorContext;
  page: FunnelStep;
  allPages: FunnelStep[];
  destinationLinks?: FunnelDestinationConfig;
}): Promise<SynthesizePageResult> {
  const { transportAssets, tokenMap } = compactBrandAssetsForTransport(params.context.brandAssets);
  const compactPrompt = replaceDataTokensInText(params.masterPrompt, tokenMap).slice(0, 13800);

  const data = await postStudioJson<any>(
    '/api/page-architect/studio/synthesize-page',
    {
      masterPrompt: compactPrompt,
      styleId: params.styleId,
      context: {
        projectId: (params.context.projectId || 'proj_default').slice(0, 128),
        businessName: (params.context.businessName || 'Brand').slice(0, 200),
        industryNiche: (params.context.industryNiche || '').slice(0, 240),
        tagline: (params.context.tagline || '').slice(0, 400),
        targetAudience: (params.context.targetAudience || '').slice(0, 800),
        coreOffer: (params.context.coreOffer || '').slice(0, 800),
        valueProposition: (params.context.valueProposition || '').slice(0, 1200),
        positioning: (params.context.positioning || '').slice(0, 1200),
        pricePoint: (params.context.pricePoint || '').slice(0, 160),
        brandTone: (params.context.brandTone || '').slice(0, 240),
        primaryCta: (params.context.primaryCta || '').slice(0, 160),
        guarantee: (params.context.guarantee || '').slice(0, 500),
        colors: params.context.colors,
        brandAssets: transportAssets,
      },
      page: {
        id: params.page.id.slice(0, 128),
        name: params.page.name.slice(0, 200),
        slug: params.page.slug.slice(0, 200),
        type: params.page.type,
        goal: (params.page.goal || '').slice(0, 800),
        summary: (params.page.summary || '').slice(0, 1000),
        ga4Id: (params.page.ga4Id || '').slice(0, 64),
        metaPixelId: (params.page.metaPixelId || '').slice(0, 64),
      },
      allPages: params.allPages.slice(0, 20).map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        type: p.type,
      })),
      destinationLinks: params.destinationLinks || { primaryProvider: 'internal' },
    },
    'AI Interactive Page synthesis failed'
  );

  return {
    html: restoreDataTokensInHtml(data.html, tokenMap),
    seoTitle: data.seoTitle || `${params.context.businessName} — ${params.page.name}`,
    seoDescription: data.seoDescription || params.page.goal,
    designHighlights: data.designHighlights || 'Generated bespoke interactive funnel page.',
    styleId: params.styleId,
    remainingCredits:
      typeof data.remainingCredits === 'number' ? data.remainingCredits : undefined,
  };
}

export async function aiRefineInteractivePage(params: {
  currentHtml: string;
  instruction: string;
  styleId: PageDesignStyleId;
  context: CreativeDirectorContext;
  page: FunnelStep;
  allPages: FunnelStep[];
  destinationLinks?: FunnelDestinationConfig;
  history?: Array<{ instruction: string; timestamp: string }>;
}): Promise<SynthesizePageResult> {
  const { transportAssets, tokenMap } = compactBrandAssetsForTransport(params.context.brandAssets);
  const compactHtml = replaceDataTokensInText(params.currentHtml, tokenMap);

  const data = await postStudioJson<any>(
    '/api/page-architect/studio/refine-page',
    {
      currentHtml: compactHtml,
      instruction: params.instruction.slice(0, 2000),
      styleId: params.styleId,
      context: {
        projectId: (params.context.projectId || 'proj_default').slice(0, 128),
        businessName: (params.context.businessName || 'Brand').slice(0, 200),
        industryNiche: (params.context.industryNiche || '').slice(0, 240),
        tagline: (params.context.tagline || '').slice(0, 400),
        targetAudience: (params.context.targetAudience || '').slice(0, 800),
        coreOffer: (params.context.coreOffer || '').slice(0, 800),
        valueProposition: (params.context.valueProposition || '').slice(0, 1200),
        positioning: (params.context.positioning || '').slice(0, 1200),
        pricePoint: (params.context.pricePoint || '').slice(0, 160),
        brandTone: (params.context.brandTone || '').slice(0, 240),
        primaryCta: (params.context.primaryCta || '').slice(0, 160),
        guarantee: (params.context.guarantee || '').slice(0, 500),
        colors: params.context.colors,
        brandAssets: transportAssets,
      },
      page: {
        id: params.page.id.slice(0, 128),
        name: params.page.name.slice(0, 200),
        slug: params.page.slug.slice(0, 200),
        type: params.page.type,
        goal: (params.page.goal || '').slice(0, 800),
        summary: (params.page.summary || '').slice(0, 1000),
        ga4Id: (params.page.ga4Id || '').slice(0, 64),
        metaPixelId: (params.page.metaPixelId || '').slice(0, 64),
      },
      allPages: params.allPages.slice(0, 20).map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        type: p.type,
      })),
      destinationLinks: params.destinationLinks || { primaryProvider: 'internal' },
      history: (params.history || []).slice(-6),
    },
    'AI Interactive Page refinement failed'
  );

  return {
    html: restoreDataTokensInHtml(data.html, tokenMap),
    seoTitle: data.seoTitle || params.page.seoTitle || `${params.context.businessName} — ${params.page.name}`,
    seoDescription: data.seoDescription || params.page.seoDescription || params.page.goal,
    designHighlights: data.designHighlights || 'Applied interactive page refinement.',
    styleId: params.styleId,
    remainingCredits:
      typeof data.remainingCredits === 'number' ? data.remainingCredits : undefined,
  };
}
