import {
  AdPlatformId,
  AdStudioObjectiveId,
  Campaign,
  CampaignAdCreativeItem,
  CampaignAiStrategy10,
  CampaignAssistantMessage,
  CampaignAudienceTargeting,
  CampaignBudgetSchedule,
  CampaignBusinessInfo,
  CampaignCalendarEntry,
  CampaignPlatformSplit,
  CampaignQualityAudit,
  CampaignTemplateDefinition,
  ManualLaunchGuide,
  PlatformAdCopyVariation,
  VideoAdScript
} from '../types/campaign';
import { BusinessBlueprint, BusinessProfile } from '../types/business';
import {
  auth,
  db,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  handleFirestoreError,
  OperationType,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where
} from '../firebase';
import { safeStorage } from '../utils/safeStorage';
import {
  AD_STUDIO_OBJECTIVES,
  CURRENCY_OPTIONS
} from '../data/campaignStudioTemplates';
import {
  createCampaignPipeline,
  sanitizeCampaignId,
  saveCampaignToFirestore
} from './campaignService';
import { inferPhotoCategory, pickPhotoForCategory } from './adCreativeService';
import { resolveCreativeDirectorContext } from './pageCreativeDirectorService';

const LOCAL_CALENDAR_KEY = 'novacontent_campaign_calendar_v1';
const LOCAL_TEMPLATES_KEY = 'novacontent_campaign_templates_v1';

function deepSanitize<T>(val: T): T {
  if (val === undefined || typeof val === 'function') {
    return null as any;
  }
  if (Array.isArray(val)) {
    return val
      .filter((item) => item !== undefined && typeof item !== 'function')
      .map((item) => deepSanitize(item)) as any;
  }
  if (val !== null && typeof val === 'object' && !(val instanceof Date)) {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(val as Record<string, any>)) {
      if (v !== undefined && typeof v !== 'function') {
        out[k] = deepSanitize(v);
      }
    }
    return out as T;
  }
  return val;
}

function addDaysIsoDate(baseDate: string, days: number): string {
  const d = baseDate ? new Date(`${baseDate}T00:00:00`) : new Date();
  if (Number.isNaN(d.getTime())) {
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + days);
    return fallback.toISOString().split('T')[0];
  }
  d.setDate(d.getDate() + Math.max(1, days));
  return d.toISOString().split('T')[0];
}

export function computeDurationDays(startDate: string, endDate: string): number {
  if (!startDate || !endDate) return 14;
  const s = new Date(`${startDate}T00:00:00`).getTime();
  const e = new Date(`${endDate}T00:00:00`).getTime();
  if (Number.isNaN(s) || Number.isNaN(e)) return 14;
  return Math.max(1, Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1);
}

export function buildPlatformAllocation(
  platforms: AdPlatformId[],
  budgetType: 'daily' | 'lifetime',
  amount: number,
  durationDays: number
): CampaignPlatformSplit[] {
  const safePlatforms: AdPlatformId[] = platforms.length > 0 ? platforms : ['facebook', 'instagram'];
  const dailyTotal = budgetType === 'daily' ? amount : amount / Math.max(1, durationDays);

  const rawWeights: Record<AdPlatformId, number> = {
    facebook: 42,
    instagram: 38,
    x: 20
  };
  const totalWeight = safePlatforms.reduce((sum, p) => sum + (rawWeights[p] || 33), 0);

  let runningPct = 0;
  return safePlatforms.map((platform, idx) => {
    const isLast = idx === safePlatforms.length - 1;
    const pct = isLast
      ? Math.max(1, 100 - runningPct)
      : Math.round(((rawWeights[platform] || 33) / totalWeight) * 100);
    runningPct += pct;
    const dailyEquivalent = Number(((dailyTotal * pct) / 100).toFixed(2));
    const rationaleMap: Record<AdPlatformId, string> = {
      facebook: 'Broad algorithmic delivery, detailed interests & retargeting efficiency inside Meta Ads Manager.',
      instagram: 'Mobile-first discovery across Feed, Stories & Reels with strong visual creative engagement.',
      x: 'Real-time conversation capture, product announcements & keyword-aligned traffic.'
    };
    return {
      platform,
      percentage: pct,
      dailyEquivalent,
      rationale: rationaleMap[platform]
    };
  });
}

export function buildInitialStudioDataFromBrand(params: {
  blueprint: BusinessBlueprint | null;
  profile: BusinessProfile | null;
  userEmail?: string | null;
  platforms?: AdPlatformId[];
  adObjective?: AdStudioObjectiveId;
  template?: CampaignTemplateDefinition;
}): Campaign['studioData'] {
  const ctx = resolveCreativeDirectorContext(params.blueprint, params.profile, params.userEmail);
  const platforms: AdPlatformId[] =
    params.template?.recommendedPlatforms || params.platforms || ['facebook', 'instagram'];
  const adObjective: AdStudioObjectiveId = params.template?.objective || params.adObjective || 'lead_generation';
  const objMeta = AD_STUDIO_OBJECTIVES.find((o) => o.id === adObjective) || AD_STUDIO_OBJECTIVES[4];
  const durationDays = params.template?.defaultDurationDays || objMeta.recommendedDurationDays || 14;

  const today = new Date().toISOString().split('T')[0];
  const endDate = addDaysIsoDate(today, durationDays - 1);

  const businessInfo: CampaignBusinessInfo = {
    businessName: ctx.businessName || params.blueprint?.businessName || 'My Brand',
    industry: ctx.industryNiche || params.profile?.industry || 'Digital Business',
    productService: ctx.coreOffer || params.blueprint?.coreOffer || 'Flagship Offer',
    offerValueProp:
      ctx.valueProposition ||
      params.blueprint?.coreOffer ||
      'Clear, practical customer outcome backed by trusted expertise.',
    campaignAngle:
      params.template?.defaultAngle ||
      `Help ${ctx.targetAudience || 'our ideal buyers'} solve ${ctx.painPoints?.[0] || 'their top bottleneck'} smoothly.`,
    targetAudienceSummary: ctx.targetAudience || 'Founders, decision makers, and growth-focused buyers',
    targetGeography: params.profile?.primaryMarket || 'United States',
    websiteUrl: params.profile?.websiteUrl || '',
    primaryCta: ctx.primaryCta || params.blueprint?.primaryCta || 'Learn More',
    promoCodeOrOffer: params.blueprint?.pricePoint ? `Featured rate: ${params.blueprint.pricePoint}` : '',
    brandTone: ctx.brandTone || params.blueprint?.brandTone || 'Clear, trustworthy, and direct',
    brandColors: {
      primary: ctx.colors?.primary || '#1D4ED8',
      secondary: ctx.colors?.secondary || '#111827',
      accent: ctx.colors?.accent || '#FF9B35'
    },
    brandLogoUrl: ctx.brandAssets?.logoUrl || undefined,
    additionalNotes: params.template?.creativeTip || ''
  };

  const budgetAmount = 25;
  const currency = 'USD';

  const targeting: CampaignAudienceTargeting = {
    mode: 'ai',
    countries: [businessInfo.targetGeography || 'United States'],
    statesOrRegions: [],
    citiesOrLocalAreas: [],
    ageMin: 22,
    ageMax: 54,
    gender: 'all',
    languages: ['English'],
    interests: params.template?.audienceHints || [
      businessInfo.industry,
      'Small business owners',
      'Digital marketing',
      'Online shopping'
    ],
    behaviors: ['Engaged buyers', 'Business decision makers'],
    retargetingSuggestions: [
      'Website visitors in the last 30 days (Meta Pixel / X Pixel)',
      'People who engaged with your Instagram or Facebook posts in the last 60 days',
      'Existing subscriber or customer list exclusion / lookalike seed'
    ],
    platformAudienceTips: {
      meta: 'Keep Advantage+ detailed targeting reasonably broad inside Meta Ads Manager once pixel events accumulate.',
      x: 'Layer 5-10 niche conversation keywords and relevant industry accounts in X Ad Groups.'
    },
    specialAdCategory: 'none',
    policyComplianceNotes: [
      'If your ad relates to Housing, Employment, Credit, or Social Issues, you must declare a Special Ad Category in Meta Ads Manager, which restricts age, gender, and ZIP/postal targeting.',
      'Avoid personal-attribute wording ("Are you struggling/broke/overweight?") in ad text or targeting assumptions.'
    ]
  };

  const budget: CampaignBudgetSchedule = {
    budgetType: 'daily',
    amount: budgetAmount,
    currency,
    startDate: today,
    endDate,
    durationDays,
    platformAllocation: buildPlatformAllocation(platforms, 'daily', budgetAmount, durationDays),
    testingBudgetRecommendation: `Dedicate ~25-30% of early spend during Days 1-${Math.min(5, durationDays)} to testing 2-3 copy angles and placements before consolidating budget onto the strongest performers.`,
    recommendedPhases: [
      { phase: 'Phase 1: Learning & Creative Test', days: `Days 1–${Math.min(5, durationDays)}`, objective: 'Compare copy angles and creative formats safely without frequent edits.' },
      { phase: 'Phase 2: Optimization & Refinement', days: `Days ${Math.min(6, durationDays)}–${Math.max(7, Math.round(durationDays * 0.7))}`, objective: 'Pause underperforming ads cleanly and shift spend toward top CTR/conversion combinations.' },
      { phase: 'Phase 3: Pacing & Wrap-Up', days: `Days ${Math.max(8, Math.round(durationDays * 0.7) + 1)}–${durationDays}`, objective: 'Monitor ad frequency and review results in Ads Manager.' }
    ],
    minimumSpendDisclaimer:
      'Minimum daily budgets vary by ad platform, currency, billing country, and optimization event. Always verify platform minimums inside Meta Ads Manager and X Ads Manager before launching.'
  };

  const cat = inferPhotoCategory(businessInfo.industry);
  const defaultPlacementList: {
    platform: AdPlatformId;
    placement: string;
    aspectRatio: CampaignAdCreativeItem['aspectRatio'];
  }[] = [
    { platform: 'facebook', placement: 'Facebook Feed (1:1)', aspectRatio: '1:1' },
    { platform: 'instagram', placement: 'Instagram Feed (4:5)', aspectRatio: '4:5' },
    { platform: 'instagram', placement: 'Instagram Stories & Reels (9:16)', aspectRatio: '9:16' },
    { platform: 'x', placement: 'X Image Ad (16:9)', aspectRatio: '16:9' }
  ];

  const adCreatives: CampaignAdCreativeItem[] = defaultPlacementList
    .filter((p) => platforms.includes(p.platform))
    .map((p, idx) => ({
      id: `cr_${Date.now()}_${idx + 1}`,
      platform: p.platform,
      placement: p.placement,
      aspectRatio: p.aspectRatio,
      styleType: idx % 2 === 0 ? 'split_editorial' : 'full_bleed',
      title: `${businessInfo.businessName} — ${p.placement}`,
      eyebrow: businessInfo.industry.toUpperCase().slice(0, 28),
      badge: objMeta.label.toUpperCase().slice(0, 24),
      headline: `${businessInfo.productService.slice(0, 62)}`,
      subheadline: businessInfo.offerValueProp.slice(0, 120),
      ctaText: businessInfo.primaryCta || 'Learn More',
      bgImage: pickPhotoForCategory(cat, ctx, idx),
      scrimDarkness: 74,
      includeBrandLogo: Boolean(businessInfo.brandLogoUrl),
      palette: {
        primary: businessInfo.brandColors.primary,
        accent: businessInfo.brandColors.accent || '#FF9B35',
        bg: '#090D16',
        text: '#FFFFFF'
      },
      createdAt: new Date().toISOString()
    }));

  const aiStrategy: CampaignAiStrategy10 = {
    recommendedApproach: `Use a ${objMeta.label} campaign across ${platforms.map((p) => (p === 'x' ? 'X (Twitter)' : p[0].toUpperCase() + p.slice(1))).join(', ')} built around a clear promise for ${businessInfo.targetAudienceSummary}.`,
    objectiveExplanation: objMeta.shortDesc,
    recommendedPlatformsAndPlacements: platforms
      .map((p) =>
        p === 'facebook'
          ? 'Facebook Feed & Stories'
          : p === 'instagram'
          ? 'Instagram Feed, Stories & Reels'
          : 'X Promoted Timeline Posts'
      )
      .join(' · '),
    funnelAndMessagingDirection: `Align ad hooks directly with your destination (${businessInfo.websiteUrl || 'landing page'}) so prospects experience immediate clarity on click.`,
    targetAudienceStrategy: `Start with defined location + niche interest clusters, and test retargeting warm website/social engagers once traffic builds.`,
    creativeStrategy: `Pair crisp branded visuals (1:1/4:5 for Feed, 9:16 for Stories/Reels, 16:9 for X) with concise mobile-readable overlays.`,
    adCopyStrategy: `Test 3–7 distinct copy angles (Problem-Solution, Benefit-Driven, Social Proof, Promotional Offer) adapted natively per platform.`,
    budgetAndTestingStrategy: budget.testingBudgetRecommendation,
    optimizationAndLaunchTips: `Allow new ad sets 48–72 hours of steady delivery before making big budget or audience changes.`,
    recommendedKeyMetrics: ['Click-Through Rate (CTR)', 'Cost Per Click (CPC)', 'Landing Page Views / Conversion Rate', 'Ad Frequency'],
    beginnerNotes: 'Click "Generate AI Strategy" to tailor every section to your exact product, audience, and platforms.'
  };

  const adCopies: PlatformAdCopyVariation[] = platforms.map((platform, idx) => ({
    id: `cp_init_${platform}_${idx + 1}`,
    platform,
    angle: 'benefit_driven',
    angleLabel: 'Benefit-Driven',
    headline:
      platform === 'x'
        ? `${businessInfo.businessName}: ${businessInfo.productService.slice(0, 40)}`
        : `${businessInfo.productService.slice(0, 38)}`,
    primaryText:
      platform === 'x'
        ? `${businessInfo.offerValueProp.slice(0, 180)} — ${businessInfo.primaryCta}.`
        : `Looking for a clearer way to handle ${businessInfo.productService}?\n\n${businessInfo.offerValueProp}\n\nClick "${businessInfo.primaryCta}" to see how ${businessInfo.businessName} can help today.`,
    linkDescription: businessInfo.offerValueProp.slice(0, 75),
    cta: businessInfo.primaryCta || 'Learn More',
    hashtags: platform === 'instagram' ? ['#SmallBusiness', '#BrandGrowth', '#Marketing'] : ['#Marketing'],
    policyCheckNote: 'Starter draft — run AI Ad Copy Generator for tailored policy-checked variations.',
    isFavorite: false,
    updatedAt: new Date().toISOString()
  }));

  const videoScripts: VideoAdScript[] = platforms.map((platform, idx) => ({
    id: `vid_init_${platform}_${idx + 1}`,
    platform,
    title: `${businessInfo.businessName} — ${platform.toUpperCase()} 25s Hook Script`,
    durationSeconds: 25,
    hook0to3s: `"Here is the fastest way ${businessInfo.targetAudienceSummary} are simplifying ${businessInfo.productService}."`,
    body3to15s: `Show ${businessInfo.productService} in action while highlighting ${businessInfo.offerValueProp.slice(0, 120)}.`,
    offerCta15to30s: `"Tap ${businessInfo.primaryCta} below to get started with ${businessInfo.businessName}."`,
    visualShots: ['0-3s: Bold direct-to-camera or product close-up', '3-15s: Quick 2-step workflow/proof demonstration', '15-25s: Brand logo card + clear CTA'],
    onScreenText: [businessInfo.productService.slice(0, 40), businessInfo.primaryCta],
    productionGuidance: 'Video script & storyboard guide only (NovaContentAI prepares scripts; film or edit in your preferred video tool).'
  }));

  return {
    platforms,
    adObjective,
    businessInfo,
    aiStrategy,
    targeting,
    budget,
    adCopies,
    videoScripts,
    adCreatives,
    lastAutosavedAt: new Date().toISOString()
  };
}

export function createNewStudioCampaign(params: {
  name?: string;
  userId: string;
  projectId: string;
  blueprint: BusinessBlueprint | null;
  profile: BusinessProfile | null;
  userEmail?: string | null;
  platforms?: AdPlatformId[];
  adObjective?: AdStudioObjectiveId;
  template?: CampaignTemplateDefinition;
}): Campaign {
  const objMeta =
    AD_STUDIO_OBJECTIVES.find((o) => o.id === (params.template?.objective || params.adObjective || 'lead_generation')) ||
    AD_STUDIO_OBJECTIVES[4];
  const base = createCampaignPipeline(
    params.name || `${params.blueprint?.businessName || params.profile?.businessName || 'My Brand'} — ${params.template?.name || 'Ad Campaign'}`,
    objMeta.legacyObjective,
    params.blueprint,
    params.profile,
    params.userId,
    params.projectId
  );

  const studioData = buildInitialStudioDataFromBrand({
    blueprint: params.blueprint,
    profile: params.profile,
    userEmail: params.userEmail,
    platforms: params.platforms,
    adObjective: params.adObjective,
    template: params.template
  });

  return {
    ...base,
    currentStage: 1,
    wizardStep: 1,
    status: 'draft',
    studioStatus: 'draft',
    platforms: studioData!.platforms,
    templateId: params.template?.id,
    startDate: studioData!.budget.startDate,
    endDate: studioData!.budget.endDate,
    completedStages: [1],
    studioData
  };
}

// ============================================================================
// AUTHENTICATED BACKEND AI CALLS (/api/campaigns/studio/*)
// ============================================================================

async function getAuthHeaders(): Promise<Record<string, string>> {
  const u = auth.currentUser;
  if (!u) throw new Error('Please sign in to use AI Campaign Studio features.');
  const token = await u.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  };
}

async function postStudioAi<T extends Record<string, any>>(
  endpoint: string,
  payload: unknown,
  label: string
): Promise<T> {
  const headers = await getAuthHeaders();
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const rawText = await res.text();
    const trimmed = rawText.trim();
    const isHtml =
      contentType.includes('text/html') ||
      trimmed.startsWith('<!doctype') ||
      trimmed.startsWith('<html') ||
      trimmed.startsWith('<');

    if (isHtml) {
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 1400));
        continue;
      }
      throw new Error(`Server returned an HTML warmup page instead of JSON (HTTP ${res.status}). Please retry.`);
    }

    let data: any = {};
    if (trimmed) {
      try {
        data = JSON.parse(trimmed);
      } catch {
        throw new Error(`${label} returned malformed JSON (HTTP ${res.status}).`);
      }
    }

    if (!res.ok || !data?.success) {
      throw new Error(data?.message || data?.error || `${label} failed (HTTP ${res.status}).`);
    }
    return data as T;
  }

  throw new Error(`${label} failed after retry.`);
}

export async function studioGenerateStrategy(params: {
  platforms: AdPlatformId[];
  objective: AdStudioObjectiveId;
  businessInfo: CampaignBusinessInfo;
  focusSection?: string;
}): Promise<{ strategy: CampaignAiStrategy10; remainingCredits?: number }> {
  return postStudioAi('/api/campaigns/studio/strategy', params, 'AI Campaign Strategy');
}

export async function studioGenerateTargeting(params: {
  platforms: AdPlatformId[];
  objective: AdStudioObjectiveId;
  businessInfo: CampaignBusinessInfo;
  geographyHint?: string;
}): Promise<{ targeting: CampaignAudienceTargeting; remainingCredits?: number }> {
  return postStudioAi('/api/campaigns/studio/targeting', params, 'AI Audience Targeting');
}

export async function studioGenerateAdCopy(params: {
  platforms: AdPlatformId[];
  objective: AdStudioObjectiveId;
  businessInfo: CampaignBusinessInfo;
  strategySummary?: string;
  targetingSummary?: string;
  angles?: string[];
  includeVideoScripts?: boolean;
}): Promise<{ adCopies: PlatformAdCopyVariation[]; videoScripts: VideoAdScript[]; remainingCredits?: number }> {
  return postStudioAi('/api/campaigns/studio/ad-copy', params, 'AI Ad Copy Generator');
}

export async function studioRunQualityAudit(params: {
  campaignName: string;
  platforms: AdPlatformId[];
  objective: AdStudioObjectiveId;
  businessInfo: CampaignBusinessInfo;
  hasStrategy: boolean;
  targetingSummary: string;
  budgetSummary: string;
  adCopies: Array<{ platform: AdPlatformId; angle: string; headline: string; primaryText: string; cta?: string }>;
  creativesCount: number;
}): Promise<{ audit: CampaignQualityAudit; remainingCredits?: number }> {
  return postStudioAi('/api/campaigns/studio/audit', params, 'AI Readiness & Policy Audit');
}

export async function studioGenerateLaunchGuide(params: {
  campaignName: string;
  platforms: AdPlatformId[];
  objective: AdStudioObjectiveId;
  businessInfo: CampaignBusinessInfo;
  targeting: CampaignAudienceTargeting;
  budget: CampaignBudgetSchedule;
  sampleCopy: Array<{ platform: AdPlatformId; headline: string; primaryText: string; cta?: string }>;
  creativesSummary: string[];
}): Promise<{ launchGuide: ManualLaunchGuide; remainingCredits?: number }> {
  return postStudioAi('/api/campaigns/studio/launch-guide', params, 'Manual Launch Guide');
}

export async function studioAskAssistant(params: {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  campaignContext: Record<string, any>;
  brandContext: Record<string, any>;
}): Promise<{ reply: string; suggestedPatch?: CampaignAssistantMessage['suggestedPatch']; remainingCredits?: number }> {
  return postStudioAi('/api/campaigns/studio/assistant', params, 'AI Campaign Assistant');
}

/**
 * Generates an AI ad backdrop image using the existing Gemini /api/brand/image/generate endpoint.
 */
export async function generateCampaignBackdropImage(params: {
  prompt: string;
  aspectRatio?: '1:1' | '9:16' | '16:9' | '4:5' | '1.91:1';
  style?: string;
}): Promise<{ imageUrl: string; remainingCredits?: number }> {
  const headers = await getAuthHeaders();
  const safeRatio =
    params.aspectRatio === '1.91:1'
      ? '16:9'
      : params.aspectRatio === '4:5'
      ? '3:4'
      : params.aspectRatio || '1:1';
  const res = await fetch('/api/brand/image/generate', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      prompt: params.prompt,
      aspectRatio: safeRatio,
      style: params.style || 'Modern Commercial Advertising Photography'
    })
  });
  const data = await res.json();
  if (!res.ok || !data?.success || !data?.imageUrl) {
    throw new Error(data?.message || data?.error || 'Could not generate backdrop image.');
  }
  return {
    imageUrl: data.imageUrl,
    remainingCredits: typeof data.remainingCredits === 'number' ? data.remainingCredits : undefined
  };
}

// ============================================================================
// NORMALIZED FIRESTORE SYNC & COLLECTIONS
// ============================================================================

export async function saveFullStudioCampaign(campaign: Campaign): Promise<Campaign> {
  const saved = await saveCampaignToFirestore(campaign);
  syncNormalizedCampaignCollections(saved).catch((err) => {
    console.warn('[CAMPAIGN STUDIO] Secondary collection sync note:', err?.message || err);
  });
  return saved;
}

export async function syncNormalizedCampaignCollections(campaign: Campaign): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || !campaign.studioData) return;

  const campId = sanitizeCampaignId(campaign.id);
  const sd = campaign.studioData;

  try {
    // 1. campaign_strategies
    const stratId = sanitizeCampaignId(`strat_${campId}`);
    const stratRef = doc(db, 'campaign_strategies', stratId);
    const stratSnap = await getDoc(stratRef);
    const stratPayload = deepSanitize({
      platforms: (sd.platforms || []).slice(0, 5),
      objective: String(sd.adObjective || campaign.objective).slice(0, 80),
      strategy: sd.aiStrategy || {}
    });
    if (!stratSnap.exists()) {
      await setDoc(stratRef, {
        id: stratId,
        userId: uid,
        campaignId: campId,
        ...stratPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } else if (stratSnap.data()?.userId === uid) {
      await updateDoc(stratRef, {
        ...stratPayload,
        updatedAt: serverTimestamp()
      });
    }

    // 2. campaign_audiences
    const audId = sanitizeCampaignId(`aud_${campId}`);
    const audRef = doc(db, 'campaign_audiences', audId);
    const audSnap = await getDoc(audRef);
    const audPayload = deepSanitize({
      mode: sd.targeting.mode === 'manual' ? 'manual' : 'ai',
      targeting: sd.targeting || {}
    });
    if (!audSnap.exists()) {
      await setDoc(audRef, {
        id: audId,
        userId: uid,
        campaignId: campId,
        ...audPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } else if (audSnap.data()?.userId === uid) {
      await updateDoc(audRef, {
        ...audPayload,
        updatedAt: serverTimestamp()
      });
    }

    // 3. campaign_ad_copies (sync top 10 active variations)
    for (const copy of (sd.adCopies || []).slice(0, 10)) {
      const copyId = sanitizeCampaignId(`cp_${campId}_${copy.id}`).slice(0, 120);
      const copyRef = doc(db, 'campaign_ad_copies', copyId);
      const copySnap = await getDoc(copyRef);
      const copyPayload = deepSanitize({
        platform: copy.platform,
        angle: String(copy.angle || 'benefit_driven').slice(0, 80),
        headline: String(copy.headline || 'Ad Headline').slice(0, 300),
        primaryText: String(copy.primaryText || 'Ad Primary Copy').slice(0, 3000),
        cta: String(copy.cta || 'Learn More').slice(0, 80),
        isFavorite: Boolean(copy.isFavorite),
        variation: copy
      });
      if (!copySnap.exists()) {
        await setDoc(copyRef, {
          id: copyId,
          userId: uid,
          campaignId: campId,
          ...copyPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      } else if (copySnap.data()?.userId === uid) {
        await updateDoc(copyRef, {
          ...copyPayload,
          updatedAt: serverTimestamp()
        });
      }
    }

    // 4. campaign_creatives (sync creative specs; keep image references compact)
    for (const cr of (sd.adCreatives || []).slice(0, 8)) {
      const crId = sanitizeCampaignId(`cr_${campId}_${cr.id}`).slice(0, 120);
      const crRef = doc(db, 'campaign_creatives', crId);
      const crSnap = await getDoc(crRef);
      const compactBg = cr.bgImage && cr.bgImage.length > 180000 ? '' : cr.bgImage;
      const crPayload = deepSanitize({
        platform: cr.platform,
        placement: String(cr.placement || 'Feed').slice(0, 120),
        aspectRatio: String(cr.aspectRatio || '1:1').slice(0, 24),
        creative: { ...cr, bgImage: compactBg }
      });
      if (!crSnap.exists()) {
        await setDoc(crRef, {
          id: crId,
          userId: uid,
          campaignId: campId,
          ...crPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      } else if (crSnap.data()?.userId === uid) {
        await updateDoc(crRef, {
          ...crPayload,
          updatedAt: serverTimestamp()
        });
      }
    }
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, `campaign_studio_sync/${campId}`);
    } catch {
      // Surface warning silently without interrupting UI flow
    }
  }
}

// ============================================================================
// CAMPAIGN CALENDAR (campaign_calendar collection + local fallback)
// ============================================================================

export async function fetchCampaignCalendarEntries(): Promise<CampaignCalendarEntry[]> {
  let localList: CampaignCalendarEntry[] = [];
  try {
    const raw = safeStorage.getItem(LOCAL_CALENDAR_KEY);
    if (raw) localList = JSON.parse(raw);
  } catch {}

  const uid = auth.currentUser?.uid;
  if (!uid) return localList;

  try {
    const snap = await getDocs(query(collection(db, 'campaign_calendar'), where('userId', '==', uid)));
    const items: CampaignCalendarEntry[] = [];
    snap.forEach((d) => {
      const data = d.data() as any;
      items.push({
        id: data.id || d.id,
        userId: data.userId,
        campaignId: data.campaignId || undefined,
        campaignName: data.campaignName || undefined,
        title: data.title,
        date: data.date,
        endDate: data.endDate || undefined,
        entryType: data.entryType || 'prep_task',
        platforms: Array.isArray(data.platforms) ? data.platforms : [],
        completed: Boolean(data.completed),
        notes: data.notes || '',
        createdAt: typeof data.createdAt?.toDate === 'function' ? data.createdAt.toDate().toISOString() : String(data.createdAt || new Date().toISOString()),
        updatedAt: typeof data.updatedAt?.toDate === 'function' ? data.updatedAt.toDate().toISOString() : String(data.updatedAt || new Date().toISOString())
      });
    });
    safeStorage.setItem(LOCAL_CALENDAR_KEY, JSON.stringify(items));
    return items;
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.LIST, 'campaign_calendar');
    } catch {}
    return localList;
  }
}

export async function saveCampaignCalendarEntry(
  entry: Omit<CampaignCalendarEntry, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<CampaignCalendarEntry> {
  const uid = auth.currentUser?.uid || '';
  const safeId = sanitizeCampaignId(entry.id || `cal_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`);
  const nowIso = new Date().toISOString();

  const normalized: CampaignCalendarEntry = {
    id: safeId,
    userId: uid,
    campaignId: entry.campaignId ? sanitizeCampaignId(entry.campaignId) : undefined,
    campaignName: entry.campaignName ? String(entry.campaignName).slice(0, 180) : undefined,
    title: String(entry.title || 'Campaign Task').slice(0, 200),
    date: String(entry.date || nowIso.split('T')[0]).slice(0, 32),
    endDate: entry.endDate ? String(entry.endDate).slice(0, 32) : undefined,
    entryType: entry.entryType || 'prep_task',
    platforms: (entry.platforms || []).slice(0, 5),
    completed: Boolean(entry.completed),
    notes: entry.notes ? String(entry.notes).slice(0, 1000) : '',
    createdAt: nowIso,
    updatedAt: nowIso
  };

  try {
    const raw = safeStorage.getItem(LOCAL_CALENDAR_KEY);
    const list: CampaignCalendarEntry[] = raw ? JSON.parse(raw) : [];
    const next = [normalized, ...list.filter((e) => e.id !== safeId)];
    safeStorage.setItem(LOCAL_CALENDAR_KEY, JSON.stringify(next));
  } catch {}

  if (!uid) return normalized;

  const ref = doc(db, 'campaign_calendar', safeId);
  const payload = deepSanitize({
    ...(normalized.campaignId ? { campaignId: normalized.campaignId } : {}),
    ...(normalized.campaignName ? { campaignName: normalized.campaignName } : {}),
    title: normalized.title,
    date: normalized.date,
    ...(normalized.endDate ? { endDate: normalized.endDate } : {}),
    entryType: normalized.entryType,
    platforms: normalized.platforms,
    completed: normalized.completed,
    notes: normalized.notes || ''
  });

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: safeId,
        userId: uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } else if (snap.data()?.userId === uid) {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp()
      });
    }
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, `campaign_calendar/${safeId}`);
    } catch {}
  }

  return normalized;
}

export async function deleteCampaignCalendarEntry(entryId: string): Promise<void> {
  const safeId = sanitizeCampaignId(entryId);
  try {
    const raw = safeStorage.getItem(LOCAL_CALENDAR_KEY);
    if (raw) {
      const list: CampaignCalendarEntry[] = JSON.parse(raw);
      safeStorage.setItem(LOCAL_CALENDAR_KEY, JSON.stringify(list.filter((e) => e.id !== safeId)));
    }
  } catch {}

  if (!auth.currentUser) return;
  try {
    await deleteDoc(doc(db, 'campaign_calendar', safeId));
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.DELETE, `campaign_calendar/${safeId}`);
    } catch {}
  }
}

// ============================================================================
// USER CAMPAIGN TEMPLATES (campaign_templates collection)
// ============================================================================

export async function fetchUserCampaignTemplates(): Promise<CampaignTemplateDefinition[]> {
  let localList: CampaignTemplateDefinition[] = [];
  try {
    const raw = safeStorage.getItem(LOCAL_TEMPLATES_KEY);
    if (raw) localList = JSON.parse(raw);
  } catch {}

  const uid = auth.currentUser?.uid;
  if (!uid) return localList;

  try {
    const snap = await getDocs(query(collection(db, 'campaign_templates'), where('userId', '==', uid)));
    const items: CampaignTemplateDefinition[] = [];
    snap.forEach((d) => {
      const data = d.data() as any;
      if (data.template) {
        items.push({ ...data.template, id: data.id || d.id, userId: data.userId, isCustom: true });
      }
    });
    safeStorage.setItem(LOCAL_TEMPLATES_KEY, JSON.stringify(items));
    return items;
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.LIST, 'campaign_templates');
    } catch {}
    return localList;
  }
}

export async function saveUserCampaignTemplate(
  tpl: CampaignTemplateDefinition
): Promise<CampaignTemplateDefinition> {
  const uid = auth.currentUser?.uid || '';
  const safeId = sanitizeCampaignId(tpl.id || `utpl_${Date.now().toString(36)}`);
  const nowIso = new Date().toISOString();
  const normalized: CampaignTemplateDefinition = {
    ...tpl,
    id: safeId,
    userId: uid,
    isCustom: true,
    createdAt: tpl.createdAt || nowIso,
    updatedAt: nowIso
  };

  try {
    const raw = safeStorage.getItem(LOCAL_TEMPLATES_KEY);
    const list: CampaignTemplateDefinition[] = raw ? JSON.parse(raw) : [];
    safeStorage.setItem(LOCAL_TEMPLATES_KEY, JSON.stringify([normalized, ...list.filter((t) => t.id !== safeId)]));
  } catch {}

  if (!uid) return normalized;

  const ref = doc(db, 'campaign_templates', safeId);
  try {
    const snap = await getDoc(ref);
    const payload = deepSanitize({
      name: String(normalized.name).slice(0, 160),
      category: String(normalized.category || 'Custom').slice(0, 80),
      objective: String(normalized.objective).slice(0, 80),
      template: normalized
    });
    if (!snap.exists()) {
      await setDoc(ref, {
        id: safeId,
        userId: uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } else if (snap.data()?.userId === uid) {
      await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
    }
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.WRITE, `campaign_templates/${safeId}`);
    } catch {}
  }

  return normalized;
}

// ============================================================================
// EXPORT HELPERS (LAUNCH GUIDE MARKDOWN & JSON)
// ============================================================================

export function buildLaunchGuideMarkdown(campaign: Campaign): string {
  const sd = campaign.studioData;
  if (!sd) return `# ${campaign.name}\n\nNo Campaign Studio data available.`;

  const currSymbol = CURRENCY_OPTIONS.find((c) => c.code === sd.budget.currency)?.symbol || '$';
  const lines: string[] = [
    `# ${campaign.name} — Manual Ad Campaign Launch Guide`,
    ``,
    `> **Important**: NovaContentAI prepares your advertising strategy, copy, creative visuals, and manual launch instructions. Direct platform publishing and ad-account connections are not enabled in this version — follow the steps below inside your ad accounts.`,
    ``,
    `## 1. Campaign Overview`,
    `- **Business:** ${sd.businessInfo.businessName} (${sd.businessInfo.industry})`,
    `- **Platforms:** ${sd.platforms.map((p) => (p === 'x' ? 'X (Twitter)' : p[0].toUpperCase() + p.slice(1))).join(', ')}`,
    `- **Objective:** ${sd.adObjective}`,
    `- **Destination URL:** ${sd.businessInfo.websiteUrl || 'Add your website/landing URL before launching'}`,
    `- **Budget:** ${currSymbol}${sd.budget.amount} (${sd.budget.budgetType}) · ${sd.budget.startDate} to ${sd.budget.endDate} (${sd.budget.durationDays} days)`,
    ``,
    `## 2. Audience Targeting`,
    `- **Locations:** ${[...sd.targeting.countries, ...sd.targeting.statesOrRegions, ...sd.targeting.citiesOrLocalAreas].join(', ') || 'Broad'}`,
    `- **Age & Gender:** ${sd.targeting.ageMin}–${sd.targeting.ageMax} (${sd.targeting.gender})`,
    `- **Interests:** ${sd.targeting.interests.join(', ')}`,
    `- **Special Ad Category:** ${sd.targeting.specialAdCategory}`,
    ``,
    `## 3. Ad Copy Variations`
  ];

  for (const cp of sd.adCopies) {
    lines.push(
      `### [${cp.platform.toUpperCase()}] ${cp.angleLabel}`,
      `- **Headline:** ${cp.headline}`,
      `- **Primary Text:** ${cp.primaryText}`,
      cp.linkDescription ? `- **Description:** ${cp.linkDescription}` : '',
      `- **CTA:** ${cp.cta}`,
      cp.hashtags.length ? `- **Hashtags:** ${cp.hashtags.join(' ')}` : '',
      ``
    );
  }

  if (sd.launchGuide) {
    if (sd.launchGuide.metaAdsManagerSteps.length > 0) {
      lines.push(`## 4. Meta Ads Manager Setup (Facebook & Instagram)`);
      for (const step of sd.launchGuide.metaAdsManagerSteps) {
        lines.push(`### Step ${step.stepNumber}: ${step.title} (${step.level})`);
        step.instructions.forEach((ins) => lines.push(`- ${ins}`));
        (step.fieldValues || []).forEach((fv) => lines.push(`  - **${fv.label}:** ${fv.value}`));
        lines.push('');
      }
    }
    if (sd.launchGuide.xAdsManagerSteps.length > 0) {
      lines.push(`## 5. X (Twitter) Ads Manager Setup`);
      for (const step of sd.launchGuide.xAdsManagerSteps) {
        lines.push(`### Step ${step.stepNumber}: ${step.title} (${step.level})`);
        step.instructions.forEach((ins) => lines.push(`- ${ins}`));
        (step.fieldValues || []).forEach((fv) => lines.push(`  - **${fv.label}:** ${fv.value}`));
        lines.push('');
      }
    }
    if (sd.launchGuide.preLaunchChecklist.length > 0) {
      lines.push(`## 6. Pre-Launch Checklist`);
      sd.launchGuide.preLaunchChecklist.forEach((item) => lines.push(`- [ ] ${item}`));
    }
  }

  return lines.filter((l) => l !== undefined).join('\n');
}
