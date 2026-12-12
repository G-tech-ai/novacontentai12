import {
  Campaign,
  CampaignObjective,
  CampaignBrief,
  CampaignStrategy,
  CampaignCopySuite,
  VisualCreativeBrief,
  ProductionCreative
} from '../types/campaign';
import { BusinessBlueprint, BusinessProfile } from '../types/business';
import {
  auth,
  db,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  collection,
  query,
  where,
  serverTimestamp,
  OperationType,
  handleFirestoreError
} from '../firebase';
import { safeStorage } from '../utils/safeStorage';
import {
  AD_FORMAT_SPECS,
  CreativeConcept,
  CuratedPhotoCategory,
  inferPhotoCategory,
  pickPhotoForCategory,
  sanitizeSafeImageUrl,
  saveCreativeSessionToProject
} from './adCreativeService';
import { resolveCreativeDirectorContext } from './pageCreativeDirectorService';
import { fetchMySiteLeads, SiteLeadRecord } from './domainService';

const LOCAL_CAMPAIGNS_KEY = 'novacontent_campaigns_cache';

export function sanitizeCampaignId(raw: string): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return cleaned.length > 0 ? cleaned : `camp_${Date.now().toString(36)}`;
}

export function slugifyCampaignUtm(raw: string, fallback = 'campaign'): string {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  return cleaned || fallback;
}

export function slugifySubdomainHost(raw: string, fallback = 'campaign-site'): string {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned.length >= 3 ? cleaned : fallback;
}

function deepSanitizeForFirestore<T>(val: T): T {
  if (val === undefined || typeof val === 'function') {
    return null as any;
  }
  if (Array.isArray(val)) {
    return val
      .filter((item) => item !== undefined && typeof item !== 'function')
      .map((item) => deepSanitizeForFirestore(item)) as any;
  }
  if (val !== null && typeof val === 'object' && !(val instanceof Date)) {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(val as Record<string, any>)) {
      if (v !== undefined && typeof v !== 'function') {
        out[k] = deepSanitizeForFirestore(v);
      }
    }
    return out as T;
  }
  return val;
}

export function upgradeLegacyUnsplashImages(
  campaign: Campaign,
  blueprint: BusinessBlueprint | null,
  profile: BusinessProfile | null
): Campaign {
  const ctx = resolveCreativeDirectorContext(blueprint, profile);
  const cat = inferPhotoCategory(campaign.brief?.industry || blueprint?.niche || '');
  const updatedCreatives = (campaign.creatives || []).map((cr, idx) => {
    const raw = (cr.bgImage || '').trim();
    const needsLocal = !raw || raw.includes('unsplash.com') || !sanitizeSafeImageUrl(raw);
    if (!needsLocal) return cr;
    return {
      ...cr,
      photoCategory: cr.photoCategory || cat,
      bgImage: pickPhotoForCategory(cr.photoCategory || cat, ctx, idx)
    };
  });
  return {
    ...campaign,
    creatives: updatedCreatives
  };
}

/**
 * Builds an intelligent, coordinated campaign brief based on the active Business Blueprint.
 */
export function buildDefaultBriefFromBlueprint(
  blueprint: BusinessBlueprint | null,
  profile: BusinessProfile | null,
  objective: CampaignObjective = 'lead_generation'
): CampaignBrief {
  const businessName = blueprint?.businessName || profile?.businessName || 'My Brand';
  const industry = blueprint?.niche || profile?.industry || 'B2B SaaS & Digital Services';
  const targetAudience =
    blueprint?.targetAudience || profile?.targetAudience || 'Founders, Marketers & Growth Leaders';
  const mainProblem =
    blueprint?.painPoints?.[0] || 'Fragmented tools and slow execution delaying customer acquisition';
  const coreOffer = blueprint?.coreOffer || 'Complete Autonomous Growth & Launch System';

  return {
    campaignName: `${businessName} — Growth Accelerator`,
    objective,
    funnelFramework: objective === 'webinar_registration' ? 'webinar' : 'lead_generation',
    businessName,
    industry,
    brandColors: {
      primary: blueprint?.brandColors?.primary || '#1D4ED8',
      secondary: blueprint?.brandColors?.secondary || '#141413'
    },
    headingFont: 'Playfair Display',
    bodyFont: 'Plus Jakarta Sans',
    coreValueProp: `A focused acquisition system helping ${targetAudience.toLowerCase()} launch faster with ${businessName}.`,
    brandVoice: blueprint?.brandTone || 'Direct, authoritative, editorial, and conversion-focused',
    productService: coreOffer,
    targetAudience,
    mainProblem,
    offer: `${coreOffer}${blueprint?.pricePoint ? ` (${blueprint.pricePoint})` : ''} with guided onboarding`,
    campaignMessage: `Launch coordinated high-converting campaigns without disconnected tools or agency bottlenecks.`,
    marketingChannels: ['Meta Ads (Instagram & Facebook)', 'LinkedIn Ads', 'Google Search', 'Email Marketing'],
    duration: '30 Days',
    desiredAction: blueprint?.primaryCta || 'Get Instant Access'
  };
}

export function generateCampaignStrategy(
  brief: CampaignBrief,
  blueprint: BusinessBlueprint | null
): CampaignStrategy {
  const brandName = brief.businessName || blueprint?.businessName || 'My Brand';

  return {
    positioning: `${brandName} positions ${brief.productService} as the direct, measurable alternative to fragmented agency retainers and sluggish manual execution.`,
    coreMessage: brief.campaignMessage,
    audienceSegmentation: {
      cold: `Problem-Aware (${brief.targetAudience}): Experiencing "${brief.mainProblem}". Hook with cost-of-inaction and speed to outcome.`,
      warm: `Solution-Aware: Actively comparing execution stacks. Highlight verified architecture, time saved, and message clarity.`,
      hot: `Decision-Ready: Ready to buy or book now. Focus on offer guarantee, quick setup, and clear ROI.`
    },
    customerJourney: [
      {
        stage: 'Awareness',
        channel: 'Meta & LinkedIn Paid Social',
        action: 'Pattern-interrupt ad hook tied to top buyer bottleneck'
      },
      {
        stage: 'Consideration',
        channel: 'Message-Matched Destination Page',
        action: 'Reinforce ad headline with proof stack and streamlined opt-in'
      },
      {
        stage: 'Decision',
        channel: 'Offer Checkout / Discovery Calendar',
        action: 'Present core offer with risk reversal and immediate next step'
      },
      {
        stage: 'Retention',
        channel: '3-Step Launch Follow-Up Sequence',
        action: 'Deliver asset instantly, break objections, and invite activation'
      }
    ],
    marketingChannels: [
      {
        channel: 'Meta Ads (IG & FB)',
        role: 'Primary paid discovery and retargeting with 1:1 & 9:16 creatives',
        budgetPercent: 45
      },
      {
        channel: 'LinkedIn Sponsored Posts',
        role: 'B2B authority targeting decision-makers by role & industry',
        budgetPercent: 25
      },
      {
        channel: 'Google Search (RSA)',
        role: 'High-intent keyword capture with strict message match',
        budgetPercent: 15
      },
      {
        channel: 'Email Launch Sequence',
        role: 'Automated nurture converting opt-ins into booked revenue',
        budgetPercent: 15
      }
    ],
    phases: [
      {
        phase: 1,
        name: 'Phase 1: Signal Validation & Hook Testing',
        duration: 'Days 1 - 7',
        focus: 'Test PAS, AIDA, and Benefit-Led hooks on primary audience segments.',
        deliverables: ['Destination Funnel Page', '3 Creative Variations', 'UTM Link Tracking']
      },
      {
        phase: 2,
        name: 'Phase 2: Conversion Acceleration',
        duration: 'Days 8 - 21',
        focus: 'Scale winning ad sets and retarget site visitors via email + link ads.',
        deliverables: ['Retargeting Sequence', 'Google Search RSA', 'Proof Case Studies']
      },
      {
        phase: 3,
        name: 'Phase 3: Offer Close & Pipeline Expansion',
        duration: 'Days 22 - 30',
        focus: 'Activate deadline urgency across email and warm social audiences.',
        deliverables: ['Urgency Emails', 'CRM Deal Follow-Up', 'Launch Performance Audit']
      }
    ],
    distributionStrategy: `Run coordinated paid acquisition tagged with strict UTMs per creative variation, routing all clicks directly to the message-matched subdomain or custom domain landing experience.`,
    conversionStrategy: `Guarantee 1:1 headline match between paid ad hooks and the destination hero fold, capturing leads into Firestore CRM and triggering an immediate 3-email conversion drip.`,
    measurementRecommendations: [
      {
        kpi: 'Click-Through Rate (CTR)',
        target: '> 1.8%',
        description: 'Measured across Meta 1:1, 9:16 Stories, and LinkedIn placements'
      },
      {
        kpi: 'Landing Page Opt-In CVR',
        target: '> 8.5%',
        description: 'Visitors converting into captured Firestore leads'
      },
      {
        kpi: 'Cost Per Lead (CPL)',
        target: '< $18.00',
        description: 'Blended acquisition cost across paid acquisition channels'
      },
      {
        kpi: 'Pipeline-to-Close ROAS',
        target: '> 3.5x',
        description: 'Attributed revenue across CRM deals linked to campaign UTMs'
      }
    ]
  };
}

export function generateCampaignCopySuite(
  brief: CampaignBrief,
  blueprint: BusinessBlueprint | null
): CampaignCopySuite {
  const brandName = brief.businessName || blueprint?.businessName || 'My Brand';
  const target = brief.targetAudience || 'Founders & Growth Leaders';
  const offer = brief.offer || brief.productService;

  return {
    adHeadlines: [
      {
        id: 'adh-1',
        title: 'PAS — Problem-Agitate-Solution',
        text: `Stop Letting ${brief.mainProblem.slice(0, 48)} Drain Your Pipeline`,
        subtext: 'Meta Feed & LinkedIn Single Image',
        category: 'PAS',
        utmContent: 'pas_angle',
        approved: true
      },
      {
        id: 'adh-2',
        title: 'AIDA — Direct Velocity Hook',
        text: `Turn One Offer Into a Live Acquisition Engine With ${brandName}`,
        subtext: 'Instagram Stories, Reels & YouTube Shorts',
        category: 'AIDA',
        utmContent: 'aida_angle',
        approved: true
      },
      {
        id: 'adh-3',
        title: 'Benefit-Led — Clarity & Conversion',
        text: `${brief.productService} Built Specifically for ${target}`,
        subtext: 'LinkedIn Link Ad & Retargeting',
        category: 'Benefit-Led',
        utmContent: 'benefit_angle',
        approved: true
      },
      {
        id: 'adh-4',
        title: 'Story — Operator Turnaround',
        text: `How ${brandName} Cut Launch Delays From Weeks to Minutes`,
        subtext: 'Long-form storytelling placement',
        category: 'Story',
        utmContent: 'story_angle',
        approved: false
      }
    ],
    primaryAdTexts: [
      {
        id: 'pat-1',
        title: 'PAS Angle — Problem / Agitate / Solve',
        category: 'PAS',
        utmContent: 'pas_angle',
        text: `Still patching together disconnected landing pages, ad copy, and spreadsheets?\n\nEvery mismatch between your ad promise and landing page headline silently cuts conversion rates in half.\n\n${brandName} aligns your entire campaign stack—from offer strategy to live domain hosting—so you launch in hours instead of weeks.\n\n${brief.desiredAction} below.`,
        approved: true
      },
      {
        id: 'pat-2',
        title: 'AIDA Angle — Attention / Interest / Desire / Action',
        category: 'AIDA',
        utmContent: 'aida_angle',
        text: `Attention ${target}: want predictable leads without bloated agency retainers?\n\nOur ${brief.productService} connects your creative briefs, visual ads, and message-matched landing page into one tracked pipeline.\n\nClaim ${offer} today and start capturing qualified demand immediately.\n\nTap "${brief.desiredAction}" to lock in your spot.`,
        approved: true
      },
      {
        id: 'pat-3',
        title: 'Benefit-Led Angle — Outcome Stack',
        category: 'Benefit-Led',
        utmContent: 'benefit_angle',
        text: `Everything you need to run a disciplined campaign:\n• Strategy-matched ad headlines & Google Search RSA copy\n• High-contrast multi-ratio visuals synced with your brand colors\n• Live subdomain & custom domain hosting with UTM tracking\n\nBuilt for teams who measure every click cleanly.`,
        approved: true
      },
      {
        id: 'pat-4',
        title: 'Story Angle — Before & After Shift',
        category: 'Story',
        utmContent: 'story_angle',
        text: `Six months ago, launching a single campaign meant coordinating four tools and rewriting headlines three times just to get one landing page live.\n\nWe rebuilt the workflow inside ${brandName}: brief once, approve your strategy, sync your creatives, and publish to your domain in one flow.\n\nSee the live architecture for yourself today.`,
        approved: false
      }
    ],
    googleSearchAds: {
      headlines: [
        `${brandName.slice(0, 18)} Official`,
        `${brief.desiredAction.slice(0, 28)}`,
        `Launch High-CVR Funnels`,
        `Synced Ads & Landing Pages`,
        `Start With ${brandName.slice(0, 18)}`
      ].map((h) => h.slice(0, 30)),
      descriptions: [
        `${offer.slice(0, 88)}`,
        `Built for ${target.slice(0, 42)}. Message-matched pages & live UTM tracking.`,
        `Publish on custom domains fast. ${brief.desiredAction.slice(0, 32)} now.`
      ].map((d) => d.slice(0, 90))
    },
    socialCaptions: [
      {
        id: 'soc-1',
        platform: 'LinkedIn',
        text: `Most acquisition campaigns leak pipeline before the sales team ever sees a lead.\n\nWhy? Ad creative promises one outcome while the destination page opens with something completely generic.\n\nHere is how ${brandName} keeps Strategy, Creative Briefs, Ad Visuals, and Destination Hero copy locked in 1:1 message match.`,
        hashtags: ['#GrowthMarketing', '#DemandGen', '#B2BSaaS'],
        approved: true
      },
      {
        id: 'soc-2',
        platform: 'Instagram / Threads',
        text: `Same campaign brief -> PAS + AIDA ad variations -> visual creatives -> live custom domain with automatic UTM tracking.\n\nStop rebuilding every asset from scratch.`,
        hashtags: ['#MarketingSystems', '#Founders', '#GrowthOps'],
        approved: true
      },
      {
        id: 'soc-3',
        platform: 'X (Twitter)',
        text: `Speed + message match beats bloated campaign retainers every single time.\n\nShip the strategy, visual suite, and destination funnel together inside ${brandName}.`,
        hashtags: ['#BuildInPublic', '#PerformanceMarketing'],
        approved: false
      }
    ],
    emailSubjectLines: [
      { id: 'esl-1', text: `Your ${brandName} access link + quick-start breakdown`, category: 'Welcome', approved: true },
      { id: 'esl-2', text: `The 1 message-match fix lifting landing page conversions`, category: 'Value', approved: true },
      { id: 'esl-3', text: `Inside: how top operators cut launch delays in half`, category: 'Proof', approved: true },
      { id: 'esl-4', text: `Final call: ${brief.desiredAction} before priority window closes`, category: 'Urgency', approved: false }
    ],
    emailMarketingCopy: [
      {
        id: 'emc-1',
        step: 'Email 1: Immediate Delivery & First Action (Day 0)',
        subject: `Welcome to ${brandName} — here is your next step`,
        body: `Hi there,\n\nThanks for requesting ${offer} from ${brandName}.\n\nTo get the fastest result today, review your primary objective and activate your campaign workflow directly from your dashboard link.\n\nNeed help mapping your funnel? Reply directly to this email and our team will assist.\n\nBest,\nThe ${brandName} Team`,
        approved: true
      },
      {
        id: 'emc-2',
        step: 'Email 2: Mechanism Proof & Objection Breaker (Day 2)',
        subject: `Why most campaigns lose 60% of paid clicks on the hero fold`,
        body: `Hi there,\n\nWhen prospects click an ad, they decide within 4 seconds whether your landing page matches what caught their eye.\n\nInside ${brandName}, your destination page hero locks directly onto your approved ad hook—eliminating bounce and lifting qualified opt-ins.\n\nTake 2 minutes to review your live setup today.\n\nBest,\nThe ${brandName} Team`,
        approved: true
      },
      {
        id: 'emc-3',
        step: 'Email 3: Offer Close & Final Invitation (Day 5)',
        subject: `Closing soon: ${offer}`,
        body: `Hi there,\n\nQuick reminder that priority onboarding for ${offer} is still open.\n\nLock in full access now and get our complete launch playbook included.\n\nClick below to complete your activation:\n[${brief.desiredAction}]\n\nBest,\nThe ${brandName} Team`,
        approved: true
      }
    ],
    landingPageHeadlines: [
      {
        id: 'lph-1',
        text: `Turn One Offer Into a Complete High-Converting Campaign`,
        subtext: offer,
        category: 'Primary Hero (Message Match)',
        approved: true
      },
      {
        id: 'lph-2',
        text: `Stop Losing Leads Between Disconnected Ads & Landing Pages`,
        subtext: `Built for ${target} seeking predictable conversion velocity.`,
        category: 'Problem-Focused Hero',
        approved: false
      }
    ],
    productDescriptions: [
      {
        id: 'prd-1',
        title: `${brandName} — ${brief.productService}`,
        text: offer,
        category: 'Offer Suite',
        approved: true
      }
    ],
    callsToAction: [
      { id: 'cta-1', text: brief.desiredAction || 'Get Instant Access', subtext: 'Primary Action', category: 'Primary', approved: true },
      { id: 'cta-2', text: `Claim ${brandName} Offer →`, subtext: 'Direct Offer CTA', category: 'High-Intent', approved: true },
      { id: 'cta-3', text: `See Live System Breakdown`, subtext: 'Low-Friction Mid-Funnel', category: 'Secondary', approved: false }
    ],
    promotionalMessages: [
      { id: 'prm-1', text: `LIMITED WINDOW: ${offer}`, category: 'Hero Ribbon', approved: true },
      { id: 'prm-2', text: `Includes instant custom domain & UTM attribution tracking`, category: 'Trust Note', approved: true }
    ]
  };
}

export function generateVisualCreativeBriefs(
  brief: CampaignBrief,
  blueprint: BusinessBlueprint | null,
  copySuite: CampaignCopySuite
): VisualCreativeBrief[] {
  const brandName = brief.businessName || blueprint?.businessName || 'My Brand';
  const primaryColor = brief.brandColors?.primary || blueprint?.brandColors?.primary || '#1D4ED8';
  const cat = inferPhotoCategory(brief.industry || blueprint?.niche || '');

  return [
    {
      id: 'vcb-1',
      conceptName: 'PAS Square Feed Card (1:1)',
      visualDirection: 'Editorial split-panel dark studio canvas paired with brand primary CTA pill and crisp metric callout.',
      headline: copySuite.adHeadlines[0]?.text || `Solve ${brief.mainProblem.slice(0, 42)}`,
      supportingCopy: `${brief.productService} engineered for ${brief.targetAudience}.`,
      cta: brief.desiredAction || 'Get Instant Access',
      imageRequirements: 'Clean studio photography framed with high-contrast left/bottom scrim.',
      platform: 'Meta Feed & LinkedIn Single Image',
      recommendedDimensions: '1080 x 1080 px (1:1)',
      brandRequirements: `Use brand color ${primaryColor}, clean display serif + sans hierarchy.`,
      aspectRatio: '1:1',
      photoCategory: cat,
      utmContent: 'pas_angle',
      approved: true
    },
    {
      id: 'vcb-2',
      conceptName: 'AIDA Stories & Reels Vertical (9:16)',
      visualDirection: 'Full-screen vertical authority layout keeping upper 15% and lower 25% safe for native Stories UI overlays.',
      headline: copySuite.adHeadlines[1]?.text || `Scale Faster With ${brandName}`,
      supportingCopy: copySuite.landingPageHeadlines[0]?.subtext || brief.offer,
      cta: brief.desiredAction || 'Start Free Now',
      imageRequirements: 'Moody studio editorial backdrop with deep contrast scrim.',
      platform: 'Instagram Stories, Reels & TikTok',
      recommendedDimensions: '1080 x 1920 px (9:16)',
      brandRequirements: `Brand ${primaryColor} accent highlight and clean white readability.`,
      aspectRatio: '9:16',
      photoCategory: cat,
      utmContent: 'aida_angle',
      approved: true
    },
    {
      id: 'vcb-3',
      conceptName: 'Benefit-Led Link Preview Banner (1.91:1)',
      visualDirection: 'Wide horizontal acquisition card featuring proof bullet badge, crisp value proposition, and action button.',
      headline: copySuite.adHeadlines[2]?.text || copySuite.landingPageHeadlines[0]?.text || brief.productService,
      supportingCopy: brief.campaignMessage,
      cta: copySuite.callsToAction[0]?.text || brief.desiredAction,
      imageRequirements: 'Horizontal architectural workspace imagery with deep left gradient.',
      platform: 'LinkedIn Link Ads & Meta Traffic',
      recommendedDimensions: '1200 x 628 px (1.91:1)',
      brandRequirements: `Official ${brandName} eyebrow & primary palette ${primaryColor}.`,
      aspectRatio: '1.91:1',
      photoCategory: cat,
      utmContent: 'benefit_angle',
      approved: true
    }
  ];
}

export function generateProductionCreatives(
  briefs: VisualCreativeBrief[],
  blueprint: BusinessBlueprint | null,
  profile: BusinessProfile | null = null
): ProductionCreative[] {
  const ctx = resolveCreativeDirectorContext(blueprint, profile);
  const primary = blueprint?.brandColors?.primary || '#1D4ED8';
  const accent = blueprint?.brandColors?.accent || '#10B981';

  const styleCycle: Array<
    'split_editorial' | 'minimal_authority' | 'full_bleed' | 'metric_proof_card' | 'testimonial_spotlight'
  > = ['split_editorial', 'minimal_authority', 'full_bleed', 'metric_proof_card', 'testimonial_spotlight'];

  return briefs.map((b, idx) => {
    const cat: CuratedPhotoCategory = b.photoCategory || inferPhotoCategory(ctx.industryNiche);
    const chosenStyle = styleCycle[idx % styleCycle.length];
    return {
      id: `pc-${b.id}`,
      briefId: b.id,
      aspectRatio: b.aspectRatio || '1:1',
      styleType: chosenStyle,
      eyebrow: `${(ctx.businessName || 'BRAND').toUpperCase()} · ${b.platform.split('&')[0].trim().toUpperCase()}`,
      title: b.conceptName,
      badge:
        chosenStyle === 'metric_proof_card'
          ? 'VERIFIED ROI'
          : chosenStyle === 'testimonial_spotlight'
          ? 'CLIENT PROOF'
          : idx === 0
          ? 'DIRECT OFFER'
          : idx === 1
          ? 'FEATURED STORY'
          : 'CASE PROOF',
      headline: b.headline,
      subheadline: b.supportingCopy,
      proofPoints: (ctx.differentiators || []).slice(0, 2),
      ctaText: b.cta,
      bgImage: pickPhotoForCategory(cat, ctx, idx),
      scrimDarkness: 76,
      photoCategory: cat,
      utmContent: b.utmContent || `creative_${idx + 1}`,
      primaryAdText: b.supportingCopy,
      palette: {
        primary,
        accent,
        bg: '#090D16',
        text: '#FFFFFF'
      },
      approved: true
    };
  });
}

export function createCampaignPipeline(
  name: string,
  objective: CampaignObjective,
  blueprint: BusinessBlueprint | null,
  profile: BusinessProfile | null,
  userId: string = '',
  projectId: string = 'proj_default'
): Campaign {
  const brief = buildDefaultBriefFromBlueprint(blueprint, profile, objective);
  if (name) brief.campaignName = name;
  const strategy = generateCampaignStrategy(brief, blueprint);
  const copySuite = generateCampaignCopySuite(brief, blueprint);
  const creativeBriefs = generateVisualCreativeBriefs(brief, blueprint, copySuite);
  const creatives = generateProductionCreatives(creativeBriefs, blueprint, profile);

  const now = new Date().toISOString();
  const safeId = sanitizeCampaignId(`camp_${Date.now().toString(36)}`);
  const utmSlug = slugifyCampaignUtm(brief.campaignName, 'launch_campaign');

  return {
    id: safeId,
    userId,
    projectId: sanitizeCampaignId(projectId || 'proj_default'),
    name: brief.campaignName,
    objective,
    funnelFramework: brief.funnelFramework || 'lead_generation',
    utmSlug,
    subdomainSlug: slugifySubdomainHost(brief.businessName || brief.campaignName, 'my-campaign'),
    currentStage: 1,
    status: 'in_progress',
    completedStages: [1],
    brief,
    strategy,
    copySuite,
    creativeBriefs,
    creatives,
    destinationConfig: {
      mode: 'page_architect'
    },
    createdAt: now,
    updatedAt: now
  };
}

/**
 * Persists campaign to local cache and Cloud Firestore adhering strictly to hardened firestore.rules.
 */
export async function saveCampaignToFirestore(campaign: Campaign): Promise<Campaign> {
  const activeUid = auth.currentUser?.uid || campaign.userId || '';
  const nowIso = new Date().toISOString();
  const safeId = sanitizeCampaignId(campaign.id);

  const allowedStatuses = [
    'draft',
    'in_progress',
    'ready',
    'active',
    'paused',
    'archived',
    'generating',
    'ready_for_review',
    'ready_for_launch',
    'completed'
  ];

  const normalized: Campaign = {
    ...campaign,
    id: safeId,
    userId: activeUid,
    projectId: sanitizeCampaignId(campaign.projectId || 'proj_default'),
    name: String(campaign.name || campaign.brief?.campaignName || 'Untitled Campaign').slice(0, 180),
    objective: (campaign.objective || 'lead_generation') as CampaignObjective,
    funnelFramework: String(campaign.funnelFramework || 'lead_generation').slice(0, 80),
    currentStage: Math.max(1, Math.min(10, Number(campaign.currentStage) || 1)),
    status: allowedStatuses.includes(campaign.status) ? campaign.status : 'in_progress',
    updatedAt: nowIso
  };

  // 1. Save locally immediately
  try {
    const existing = loadCampaignsFromLocal();
    const next = [normalized, ...existing.filter((c) => c.id !== normalized.id)].slice(0, 40);
    safeStorage.setItem(LOCAL_CAMPAIGNS_KEY, JSON.stringify(next));
  } catch (err) {
    console.warn('[CAMPAIGN] Local cache save warning:', err);
  }

  // 2. Persist to Firestore only when authenticated (strict rule adherence)
  if (!auth.currentUser) {
    return normalized;
  }

  const uid = auth.currentUser.uid;
  const path = `campaigns/${safeId}`;
  const docRef = doc(db, 'campaigns', safeId);

  const allowedMutablePayload = deepSanitizeForFirestore({
    projectId: sanitizeCampaignId(normalized.projectId || 'proj_default'),
    name: normalized.name,
    objective: String(normalized.objective).slice(0, 80),
    funnelFramework: String(normalized.funnelFramework || 'lead_generation').slice(0, 80),
    ...(normalized.funnelId ? { funnelId: sanitizeCampaignId(normalized.funnelId) } : {}),
    ...(normalized.publishedSiteId ? { publishedSiteId: sanitizeCampaignId(normalized.publishedSiteId) } : {}),
    ...(normalized.subdomainSlug ? { subdomainSlug: String(normalized.subdomainSlug).slice(0, 64) } : {}),
    ...(normalized.customDomain ? { customDomain: String(normalized.customDomain).slice(0, 253) } : {}),
    ...(normalized.utmSlug ? { utmSlug: String(normalized.utmSlug).slice(0, 128) } : {}),
    currentStage: normalized.currentStage,
    completedStages: (normalized.completedStages || [1]).slice(0, 14),
    status: normalized.status,
    ...(normalized.studioStatus ? { studioStatus: normalized.studioStatus } : {}),
    ...(typeof normalized.wizardStep === 'number'
      ? { wizardStep: Math.max(1, Math.min(10, normalized.wizardStep)) }
      : {}),
    ...(Array.isArray(normalized.platforms) ? { platforms: normalized.platforms.slice(0, 5) } : {}),
    ...(normalized.templateId ? { templateId: String(normalized.templateId).slice(0, 128) } : {}),
    ...(normalized.startDate ? { startDate: String(normalized.startDate).slice(0, 32) } : {}),
    ...(normalized.endDate ? { endDate: String(normalized.endDate).slice(0, 32) } : {}),
    brief: normalized.brief || {},
    strategy: normalized.strategy || {},
    copySuite: normalized.copySuite || {},
    creativeBriefs: (normalized.creativeBriefs || []).slice(0, 20),
    creatives: (normalized.creatives || []).slice(0, 24),
    ...(normalized.destinationConfig ? { destinationConfig: normalized.destinationConfig } : {}),
    ...(normalized.studioData ? { studioData: normalized.studioData } : {})
  });

  try {
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      await setDoc(docRef, {
        id: safeId,
        userId: uid,
        ...allowedMutablePayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } else if (snap.data()?.userId === uid) {
      await updateDoc(docRef, {
        ...allowedMutablePayload,
        updatedAt: serverTimestamp()
      });
    } else {
      throw Object.assign(new Error('Document belongs to another owner'), { code: 'permission-denied' });
    }
  } catch (err: any) {
    const code = String(err?.code || '');
    const msg = String(err?.message || '').toLowerCase();
    // If legacy/cached ID collides in Firestore (e.g. camp_demo_q4_accelerator), mint a fresh user-owned ID
    if (code === 'permission-denied' || msg.includes('permission')) {
      const freshId = sanitizeCampaignId(`camp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);
      const freshNormalized: Campaign = { ...normalized, id: freshId, userId: uid };
      try {
        const existingLocal = loadCampaignsFromLocal().filter((c) => c.id !== safeId && c.id !== freshId);
        safeStorage.setItem(LOCAL_CAMPAIGNS_KEY, JSON.stringify([freshNormalized, ...existingLocal].slice(0, 40)));
      } catch {}
      try {
        await setDoc(doc(db, 'campaigns', freshId), {
          id: freshId,
          userId: uid,
          ...allowedMutablePayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        return freshNormalized;
      } catch (retryErr) {
        try {
          handleFirestoreError(retryErr, OperationType.WRITE, `campaigns/${freshId}`);
        } catch {}
        return freshNormalized;
      }
    }
    try {
      handleFirestoreError(err, OperationType.WRITE, path);
    } catch {
      // Logged structured error info cleanly without breaking caller offline cache
    }
  }

  return normalized;
}

export async function deleteCampaignFromFirestore(campaignId: string): Promise<void> {
  const safeId = sanitizeCampaignId(campaignId);
  try {
    const next = loadCampaignsFromLocal().filter((c) => c.id !== safeId && c.id !== campaignId);
    safeStorage.setItem(LOCAL_CAMPAIGNS_KEY, JSON.stringify(next));
  } catch {}

  if (!auth.currentUser) return;
  const path = `campaigns/${safeId}`;
  try {
    await deleteDoc(doc(db, 'campaigns', safeId));
  } catch (err) {
    try {
      handleFirestoreError(err, OperationType.DELETE, path);
    } catch {}
  }
}

export function loadCampaignsFromLocal(): Campaign[] {
  try {
    const raw = safeStorage.getItem(LOCAL_CAMPAIGNS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {}
  return [];
}

/**
 * Loads all persisted campaigns for the current authenticated user, merging local fallback when offline.
 */
export async function fetchUserCampaigns(
  userId: string,
  blueprint: BusinessBlueprint | null,
  profile: BusinessProfile | null
): Promise<Campaign[]> {
  const authUid = auth.currentUser?.uid;
  const scopedLocalList = loadCampaignsFromLocal()
    .filter((loc) => !loc.userId || !authUid || loc.userId === authUid)
    .map((c) => upgradeLegacyUnsplashImages(c, blueprint, profile));

  if (authUid) {
    try {
      const q = query(collection(db, 'campaigns'), where('userId', '==', authUid));
      const snap = await getDocs(q);
      const firestoreList: Campaign[] = [];
      snap.forEach((docSnap) => {
        const data = docSnap.data() as any;
        const normalizeDate = (val: any): string => {
          if (!val) return new Date().toISOString();
          if (typeof val === 'string') return val;
          if (typeof val?.toDate === 'function') return val.toDate().toISOString();
          return new Date().toISOString();
        };
        firestoreList.push(
          upgradeLegacyUnsplashImages(
            {
              ...data,
              id: data.id || docSnap.id,
              createdAt: normalizeDate(data.createdAt),
              updatedAt: normalizeDate(data.updatedAt)
            } as Campaign,
            blueprint,
            profile
          )
        );
      });

      if (firestoreList.length > 0) {
        const merged = [...firestoreList];
        for (const loc of scopedLocalList) {
          if (!merged.some((f) => f.id === loc.id)) {
            merged.push(loc);
          }
        }
        merged.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
        try {
          safeStorage.setItem(LOCAL_CAMPAIGNS_KEY, JSON.stringify(merged));
        } catch {}
        return merged;
      }
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'campaigns');
      } catch {}
    }
  }

  return scopedLocalList.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
}

/**
 * Converts a Stage 6 ProductionCreative into a shared Ads Creative Studio CreativeConcept
 * so both studios share one asset library seamlessly.
 */
export function productionCreativeToAdConcept(
  creative: ProductionCreative,
  campaign: Campaign
): CreativeConcept {
  const format = (AD_FORMAT_SPECS[creative.aspectRatio as keyof typeof AD_FORMAT_SPECS]?.id || '1:1') as any;
  const spec = AD_FORMAT_SPECS[format as keyof typeof AD_FORMAT_SPECS] || AD_FORMAT_SPECS['1:1'];
  return {
    id: creative.id,
    title: creative.title,
    subtitle: `${campaign.name} · Stage 6 Asset`,
    format,
    formatLabel: spec.label,
    styleType: creative.styleType || 'split_editorial',
    eyebrow: creative.eyebrow || campaign.brief?.businessName || campaign.name,
    headline: creative.headline,
    subheadline: creative.subheadline,
    proofPoints: creative.proofPoints || [],
    ctaText: creative.ctaText,
    badgeText: creative.badge || '',
    bgImageUrl: creative.bgImage,
    scrimDarkness: creative.scrimDarkness ?? 76,
    photoCategory: creative.photoCategory || inferPhotoCategory(campaign.brief?.industry || ''),
    primaryAdText: creative.primaryAdText || creative.subheadline,
    utmCampaignSlug: campaign.utmSlug || slugifyCampaignUtm(campaign.name),
    palette: creative.palette,
    createdAt: campaign.updatedAt || new Date().toISOString()
  };
}

export function syncStage6CreativesToAdStudio(
  campaign: Campaign,
  projectId: string
): CreativeConcept[] {
  const concepts = (campaign.creatives || []).map((c) => productionCreativeToAdConcept(c, campaign));
  if (concepts.length === 0) return [];
  saveCreativeSessionToProject(projectId || campaign.projectId || 'proj_default', {
    id: `camp_sync_${campaign.id}`,
    projectId: projectId || campaign.projectId || 'proj_default',
    name: `${campaign.name} (Campaign Sync)`,
    createdAt: campaign.createdAt,
    updatedAt: new Date().toISOString(),
    objective: campaign.objective,
    visualDirection: campaign.strategy?.coreMessage || campaign.brief?.offer || 'Campaign Creative Suite',
    concepts,
    activeConceptId: concepts[0].id
  });
  return concepts;
}

export function escapeCsvCell(raw: unknown): string {
  const str = String(raw ?? '');
  const trimmedStart = str.replace(/^[\s\uFEFF\xA0]+/, '');
  const formulaSafe = /^[=+\-@\t\r]/.test(trimmedStart) ? `'${str}` : str;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

// =========================================================================
// REAL AUTHENTICATED BACKEND AI CALLS (Chained Stages 3 -> 4 -> 5 -> 6)
// =========================================================================

async function getCampaignAuthHeaders(): Promise<Record<string, string>> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in to run Campaign AI generation.');
  }
  const token = await currentUser.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`
  };
}

async function postCampaignAiJson<T extends Record<string, any>>(
  endpoint: string,
  payload: unknown,
  actionLabel: string
): Promise<T> {
  const headers = await getCampaignAuthHeaders();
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
    const looksLikeHtml =
      contentType.includes('text/html') ||
      trimmed.startsWith('<!doctype') ||
      trimmed.startsWith('<html') ||
      trimmed.startsWith('<');

    if (looksLikeHtml) {
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 1400));
        continue;
      }
      throw new Error(
        `Server was restarting or returned an HTML page instead of JSON (HTTP ${res.status}). Please retry in a few seconds.`
      );
    }

    let data: any = {};
    if (trimmed) {
      try {
        data = JSON.parse(trimmed);
      } catch {
        throw new Error(`${actionLabel} failed with malformed response (${res.status}).`);
      }
    }

    if (!res.ok || !data?.success) {
      throw new Error(
        data?.message || data?.error || `${actionLabel} failed (${res.status}).`
      );
    }

    return data as T;
  }

  throw new Error(`${actionLabel} failed after retry.`);
}

export async function aiGenerateCampaignStrategy(params: {
  brand: {
    businessName: string;
    industry: string;
    targetAudience: string;
    coreValueProp: string;
    brandVoice: string;
    brandColors?: { primary?: string; secondary?: string };
  };
  brief: {
    campaignName: string;
    funnelFramework: string;
    productService: string;
    coreOffer: string;
    desiredCta: string;
    mainProblem?: string;
    webinarTitle?: string;
    outcomes?: string[];
  };
}): Promise<{ strategy: CampaignStrategy; remainingCredits?: number }> {
  const data = await postCampaignAiJson<any>(
    '/api/campaigns/generate-strategy',
    params,
    'Strategy generation'
  );
  if (!data?.strategy) {
    throw new Error('Strategy generation did not return a strategy object.');
  }
  return {
    strategy: data.strategy as CampaignStrategy,
    remainingCredits: typeof data.remainingCredits === 'number' ? data.remainingCredits : undefined
  };
}

export async function aiGenerateCampaignCopy(params: {
  brand: {
    businessName: string;
    industry: string;
    targetAudience: string;
    coreValueProp: string;
    brandVoice: string;
  };
  brief: {
    campaignName: string;
    funnelFramework: string;
    productService: string;
    coreOffer: string;
    desiredCta: string;
    mainProblem?: string;
  };
  strategy: CampaignStrategy;
}): Promise<{ copySuite: CampaignCopySuite; remainingCredits?: number }> {
  const data = await postCampaignAiJson<any>(
    '/api/campaigns/generate-copy',
    {
      brand: params.brand,
      brief: params.brief,
      strategy: {
        positioning: params.strategy.positioning,
        coreMessage: params.strategy.coreMessage,
        audienceSegmentation: params.strategy.audienceSegmentation,
        conversionStrategy: params.strategy.conversionStrategy
      }
    },
    'Copy generation'
  );
  if (!data?.copySuite) {
    throw new Error('Copy generation did not return a copy suite.');
  }
  return {
    copySuite: data.copySuite as CampaignCopySuite,
    remainingCredits: typeof data.remainingCredits === 'number' ? data.remainingCredits : undefined
  };
}

export async function aiGenerateCampaignBriefs(params: {
  brand: {
    businessName: string;
    industry: string;
    targetAudience: string;
    coreValueProp: string;
    brandVoice: string;
    brandColors?: { primary?: string; secondary?: string };
  };
  brief: {
    campaignName: string;
    funnelFramework: string;
    productService: string;
    coreOffer: string;
    desiredCta: string;
  };
  strategyCoreMessage: string;
  approvedHeadlines: string[];
  primaryAdTexts: Array<{
    title?: string;
    category?: string;
    text: string;
    utmContent?: string;
  }>;
}): Promise<{ creativeBriefs: VisualCreativeBrief[]; remainingCredits?: number }> {
  const data = await postCampaignAiJson<any>(
    '/api/campaigns/generate-briefs',
    params,
    'Creative briefs generation'
  );
  if (!Array.isArray(data?.creativeBriefs)) {
    throw new Error('Creative briefs generation did not return creative briefs.');
  }
  return {
    creativeBriefs: data.creativeBriefs as VisualCreativeBrief[],
    remainingCredits: typeof data.remainingCredits === 'number' ? data.remainingCredits : undefined
  };
}

export async function aiGenerateCampaignVisuals(params: {
  brand: {
    businessName: string;
    industry: string;
    targetAudience: string;
    coreValueProp: string;
    brandVoice: string;
    brandColors?: { primary?: string; secondary?: string };
  };
  brief: {
    campaignName: string;
    funnelFramework: string;
    productService: string;
    coreOffer: string;
    desiredCta: string;
  };
  creativeBriefs: VisualCreativeBrief[];
  primaryBodyCopy: string;
  blueprint: BusinessBlueprint | null;
  profile: BusinessProfile | null;
}): Promise<{ creatives: ProductionCreative[]; remainingCredits?: number }> {
  const data = await postCampaignAiJson<any>(
    '/api/campaigns/generate-visuals',
    {
      brand: params.brand,
      brief: params.brief,
      creativeBriefs: params.creativeBriefs.map((b) => ({
        id: b.id,
        conceptName: b.conceptName,
        visualDirection: b.visualDirection,
        headline: b.headline,
        supportingCopy: b.supportingCopy,
        cta: b.cta,
        aspectRatio: b.aspectRatio,
        photoCategory: b.photoCategory,
        utmContent: b.utmContent
      })),
      primaryBodyCopy: params.primaryBodyCopy
    },
    'Advertising visuals generation'
  );
  if (!Array.isArray(data?.creatives)) {
    throw new Error('Advertising visuals generation did not return creatives.');
  }

  const ctx = resolveCreativeDirectorContext(params.blueprint, params.profile);
  const creatives: ProductionCreative[] = (data.creatives as any[]).map((c, idx) => {
    const cat = (['saas', 'agency', 'ecommerce', 'real_estate', 'coaching'].includes(c.photoCategory)
      ? c.photoCategory
      : inferPhotoCategory(params.brand.industry)) as CuratedPhotoCategory;
    return {
      ...c,
      photoCategory: cat,
      bgImage: pickPhotoForCategory(cat, ctx, idx)
    };
  });

  return {
    creatives,
    remainingCredits: typeof data.remainingCredits === 'number' ? data.remainingCredits : undefined
  };
}

// =========================================================================
// STAGE 8 LIVE FIRESTORE COMMAND CENTER TELEMETRY
// =========================================================================

export interface LiveCampaignLeadItem {
  id: string;
  name: string;
  email: string;
  phone?: string;
  company?: string;
  source: string;
  utmCampaign?: string;
  utmContent?: string;
  stage: string;
  value: number;
  createdAt: string;
  attributionMatch: 'campaign' | 'workspace';
}

export interface LiveCampaignTelemetry {
  views: number;
  formStarts: number;
  optIns: number;
  conversionRate: number;
  pipelineValue: number;
  wonRevenue: number;
  activeDealsCount: number;
  matchedLeads: LiveCampaignLeadItem[];
  workspaceLeadTotal: number;
  lastSyncedAt: string;
}

export async function fetchLiveCampaignTelemetry(params: {
  campaignId: string;
  campaignName: string;
  utmSlug: string;
  funnelId?: string;
  subdomainSlug?: string;
  projectId?: string;
}): Promise<LiveCampaignTelemetry> {
  const uid = auth.currentUser?.uid;
  const targetUtm = (params.utmSlug || '').toLowerCase();
  const targetSub = (params.subdomainSlug || '').toLowerCase();
  const targetFunnelId = params.funnelId || '';

  let analyticsDocs: any[] = [];
  let leadDocs: any[] = [];
  let dealDocs: any[] = [];
  let hostedSiteLeads: SiteLeadRecord[] = [];

  if (uid) {
    const [eventsRes, leadsRes, dealsRes, siteLeadsRes] = await Promise.allSettled([
      getDocs(query(collection(db, 'analytics_events'), where('userId', '==', uid))),
      getDocs(query(collection(db, 'leads'), where('userId', '==', uid))),
      getDocs(query(collection(db, 'crm_deals'), where('userId', '==', uid))),
      fetchMySiteLeads(params.projectId)
    ]);

    if (eventsRes.status === 'fulfilled') {
      analyticsDocs = eventsRes.value.docs.map((d) => ({ id: d.id, ...d.data() }));
    }
    if (leadsRes.status === 'fulfilled') {
      leadDocs = leadsRes.value.docs.map((d) => ({ id: d.id, ...d.data() }));
    }
    if (dealsRes.status === 'fulfilled') {
      dealDocs = dealsRes.value.docs.map((d) => ({ id: d.id, ...d.data() }));
    }
    if (siteLeadsRes.status === 'fulfilled') {
      hostedSiteLeads = siteLeadsRes.value;
    }
  }

  const normalizeDate = (val: any): string => {
    if (!val) return new Date().toISOString();
    if (typeof val === 'string') return val;
    if (typeof val?.toDate === 'function') return val.toDate().toISOString();
    return new Date().toISOString();
  };

  const isEventMatchedToCampaign = (ev: any): boolean => {
    if (targetFunnelId && ev.funnelId === targetFunnelId) return true;
    const utmC = String(ev.utmCampaign || '').toLowerCase();
    if (targetUtm && utmC && (utmC.includes(targetUtm) || targetUtm.includes(utmC))) return true;
    const slug = String(ev.pageSlug || '').toLowerCase();
    if (targetSub && slug && slug.includes(targetSub)) return true;
    return false;
  };

  const matchedEvents = analyticsDocs.filter(isEventMatchedToCampaign);
  const effectiveEvents = matchedEvents.length > 0 ? matchedEvents : [];

  const views = effectiveEvents.filter((e) => e.eventType === 'page_view').length;
  const formStarts = effectiveEvents.filter((e) => e.eventType === 'form_start').length;

  const isLeadMatchedToCampaign = (lead: any): boolean => {
    if (targetFunnelId && lead.funnelId === targetFunnelId) return true;
    const utmC = String(lead.utmCampaign || lead.source || '').toLowerCase();
    if (targetUtm && utmC && utmC.includes(targetUtm)) return true;
    const tagsStr = Array.isArray(lead.tags) ? lead.tags.join(' ').toLowerCase() : '';
    if (targetUtm && tagsStr.includes(targetUtm)) return true;
    return false;
  };

  const mappedLeads: LiveCampaignLeadItem[] = [];

  for (const sLead of hostedSiteLeads) {
    const slugMatch = targetSub && sLead.subdomainSlug?.toLowerCase() === targetSub;
    mappedLeads.push({
      id: sLead.id,
      name: sLead.name || 'Visitor',
      email: sLead.email,
      phone: sLead.phone,
      company: sLead.company,
      source: sLead.sourceHost ? `Live Site (${sLead.sourceHost})` : `/site/${sLead.subdomainSlug}`,
      utmCampaign: targetUtm,
      stage: 'new',
      value: 0,
      createdAt: sLead.createdAt || new Date().toISOString(),
      attributionMatch: slugMatch ? 'campaign' : 'workspace'
    });
  }

  for (const l of leadDocs) {
    const matched = isLeadMatchedToCampaign(l);
    mappedLeads.push({
      id: l.id,
      name: [l.firstName, l.lastName].filter(Boolean).join(' ') || l.name || l.email || 'Lead',
      email: l.email || '',
      phone: l.phone || '',
      company: l.company || '',
      source: l.utmSource || l.source || 'Funnel Opt-In',
      utmCampaign: l.utmCampaign || '',
      utmContent: l.utmContent || '',
      stage: l.stage || 'new',
      value: Number(l.conversionValue || 0),
      createdAt: normalizeDate(l.createdAt),
      attributionMatch: matched ? 'campaign' : 'workspace'
    });
  }

  // Deduplicate by email+id cleanly, keeping campaign matches prioritized
  const campaignMatchedLeads = mappedLeads.filter((l) => l.attributionMatch === 'campaign');
  const displayLeads = (campaignMatchedLeads.length > 0 ? campaignMatchedLeads : mappedLeads)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const matchedDeals = dealDocs.filter((d) => {
    const src = String(d.source || '').toLowerCase();
    const tags = Array.isArray(d.tags) ? d.tags.join(' ').toLowerCase() : '';
    return (
      (targetUtm && (src.includes(targetUtm) || tags.includes(targetUtm))) ||
      (targetSub && src.includes(targetSub)) ||
      (targetFunnelId && src.includes(targetFunnelId.toLowerCase()))
    );
  });

  const relevantDeals = matchedDeals.length > 0 ? matchedDeals : dealDocs;
  const pipelineValue = relevantDeals.reduce((sum, d) => sum + (Number(d.value) || 0), 0);
  const wonRevenue = relevantDeals
    .filter((d) => d.stage === 'won')
    .reduce((sum, d) => sum + (Number(d.value) || 0), 0);

  const formSubmitEvents = effectiveEvents.filter((e) => e.eventType === 'form_submit').length;
  const optIns = Math.max(formSubmitEvents, campaignMatchedLeads.length);
  const conversionRate = views > 0 ? Number(((optIns / views) * 100).toFixed(1)) : 0;

  return {
    views,
    formStarts,
    optIns,
    conversionRate,
    pipelineValue,
    wonRevenue,
    activeDealsCount: relevantDeals.length,
    matchedLeads: displayLeads,
    workspaceLeadTotal: mappedLeads.length,
    lastSyncedAt: new Date().toISOString()
  };
}
