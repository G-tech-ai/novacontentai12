import { BusinessBlueprint, BusinessProfile } from '../types/business';
import { BusinessProject, ConversationSession } from '../types/coFounder';
import {
  BrandIdentityAssetItem,
  BrandIdentityAssetsBundle,
  CreativeDirectorContext,
  FunnelBlueprintPresetId,
  FunnelDestinationConfig,
  FunnelStep,
  PageArchitectProjectState,
  SectionData,
  SectionType,
} from '../types/pageArchitect';
import { safeStorage } from '../utils/safeStorage';
import { auth } from '../firebase';
import defaultHeroImg from '../assets/images/pa_default_hero_1795658219331.jpg';
import defaultFeatureImg from '../assets/images/pa_default_feature_1795658219657.jpg';
import defaultLifestyleImg from '../assets/images/pa_default_lifestyle_1795658219762.jpg';

const BRAND_ASSETS_STORAGE_KEY = 'novacontent_brand_identity_assets';

const DEFAULT_BRAND_IMAGES = {
  heroUrl: defaultHeroImg,
  featureUrl: defaultFeatureImg,
  lifestyleUrl: defaultLifestyleImg,
};

export function loadBrandIdentityAssets(
  blueprint: BusinessBlueprint | null
): BrandIdentityAssetsBundle {
  let stored: Record<string, any> | null = null;
  try {
    const raw = safeStorage.getItem(BRAND_ASSETS_STORAGE_KEY);
    if (raw) stored = JSON.parse(raw);
  } catch {
    // fallback to blueprint / defaults
  }

  const bpMedia = blueprint?.brandTokens?.mediaAssets || {};
  const logoUrl: string = stored?.logoUrl || bpMedia.logoUrl || '';
  const heroUrl: string =
    stored?.heroUrl || bpMedia.heroUrl || DEFAULT_BRAND_IMAGES.heroUrl;
  const featureUrl: string =
    stored?.featureUrl || bpMedia.featureUrl || DEFAULT_BRAND_IMAGES.featureUrl;
  const lifestyleUrl: string =
    stored?.lifestyleUrl || bpMedia.lifestyleUrl || DEFAULT_BRAND_IMAGES.lifestyleUrl;

  const gallery: BrandIdentityAssetItem[] = [
    {
      id: 'brand-hero',
      label: 'Hero Spotlight',
      slot: 'hero',
      url: heroUrl,
      ratio: '16:9',
    },
    {
      id: 'brand-feature',
      label: 'Feature Context',
      slot: 'feature',
      url: featureUrl,
      ratio: '4:3',
    },
    {
      id: 'brand-lifestyle',
      label: 'Lifestyle & Social',
      slot: 'lifestyle',
      url: lifestyleUrl,
      ratio: '1:1',
    },
  ];

  if (logoUrl) {
    gallery.unshift({
      id: 'brand-logo',
      label: 'Brand Logo',
      slot: 'logo',
      url: logoUrl,
      ratio: '1:1',
    });
  }

  return {
    logoUrl: logoUrl || undefined,
    heroUrl,
    featureUrl,
    lifestyleUrl,
    gallery,
  };
}

export const SECTION_TYPE_CATALOG: Array<{
  type: SectionType;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  { type: 'navbar', label: 'Navigation Bar', shortLabel: 'Navbar', description: 'Brand lockup, anchor links & primary CTA' },
  { type: 'hero', label: 'Hero Value Proposition', shortLabel: 'Hero', description: 'Core positioning headline, subheadline & action' },
  { type: 'showcase', label: 'Mechanism & Solution Showcase', shortLabel: 'Showcase', description: 'Pain-to-outcome breakdown & visual preview' },
  { type: 'amenities', label: 'Core Capabilities Bento', shortLabel: 'Capabilities', description: 'Differentiators & deliverables grid' },
  { type: 'optin_form', label: 'Lead Capture Squeeze Form', shortLabel: 'Opt-in Form', description: 'Email capture with offer bullet stack' },
  { type: 'webinar_registration', label: 'Webinar Registration Block', shortLabel: 'Webinar Reg', description: 'Live training schedule, host bio & seat reservation form' },
  { type: 'webinar_confirmation', label: 'Webinar Confirmation & Calendar', shortLabel: 'Confirmation', description: 'Confirmed seat ticket, .ics calendar download & readiness steps' },
  { type: 'webinar_replay', label: 'Webinar Replay & Timestamps', shortLabel: 'Replay Theater', description: '16:9 screening player, timestamped chapters & direct offer CTA' },
  { type: 'product_offer', label: 'Product Offer Stack & Pay Links', shortLabel: 'Product Offer', description: 'Compare-at pricing, guarantee & Paystack / PayPal / URL routing' },
  { type: 'checkout_form', label: 'Checkout & Order Summary', shortLabel: 'Checkout', description: 'Offer tiers, guarantee & Paystack / PayPal / Card checkout' },
  { type: 'upsell_offer', label: 'One-Click Upsell Offer', shortLabel: 'Upsell', description: 'Exclusive session upgrade & decline link' },
  { type: 'testimonials', label: 'Proof & Client Outcomes', shortLabel: 'Proof', description: 'Verified customer testimonials & impact' },
  { type: 'faq', label: 'Objection-Handling FAQ', shortLabel: 'FAQ', description: 'Collapsible questions addressing buyer friction' },
  { type: 'cta', label: 'Conversion Call-to-Action', shortLabel: 'CTA Banner', description: 'High-contrast closing conversion banner' },
  { type: 'footer', label: 'Brand Footer', shortLabel: 'Footer', description: 'Legal links, brand line & copyright' },
];

export function getSectionLabel(type: SectionType): string {
  return SECTION_TYPE_CATALOG.find((s) => s.type === type)?.shortLabel || type;
}

export function resolveCreativeDirectorContext(
  blueprint: BusinessBlueprint | null,
  profile: BusinessProfile | null,
  userEmail?: string | null
): CreativeDirectorContext {
  let activeProjectId = 'proj_default';
  let activeProject: BusinessProject | undefined;
  let activeConversation: ConversationSession | undefined;
  let onboardingDraft: Record<string, any> | null = null;

  try {
    activeProjectId = safeStorage.getItem('novacontent_active_project_id') || 'proj_default';
    const rawProjects = safeStorage.getItem('novacontent_cofounder_projects');
    if (rawProjects) {
      const projects: BusinessProject[] = JSON.parse(rawProjects);
      activeProject = projects.find((p) => p.id === activeProjectId) || projects[0];
      if (activeProject?.id) activeProjectId = activeProject.id;
    }

    const rawConvs = safeStorage.getItem('novacontent_cofounder_conversations');
    if (rawConvs) {
      const convs: ConversationSession[] = JSON.parse(rawConvs);
      const activeConvId = safeStorage.getItem('novacontent_active_conversation_id');
      activeConversation =
        convs.find((c) => c.id === activeConvId && c.projectId === activeProjectId) ||
        convs.find((c) => c.projectId === activeProjectId && (c.foundationCard || (c.facts?.userProvidedFacts?.length || 0) > 0)) ||
        convs.find((c) => c.id === activeConvId) ||
        convs[0];
    }

    const draftEmail = userEmail || profile?.email || '';
    const draftRaw = draftEmail ? safeStorage.getItem(`novacontent_onboarding_draft_${draftEmail}`) : null;
    if (draftRaw) {
      onboardingDraft = JSON.parse(draftRaw);
    }
  } catch {
    // Keep safe defaults
  }

  const card = activeConversation?.foundationCard;
  const facts = activeConversation?.facts;
  const deliverables = activeConversation?.deliverables || [];

  const businessName =
    card?.businessOverview?.name ||
    blueprint?.businessName ||
    activeProject?.name ||
    onboardingDraft?.businessName ||
    profile?.businessName ||
    'NovaContentAI';

  const industryNiche =
    card?.businessOverview?.industry ||
    blueprint?.niche ||
    activeProject?.industry ||
    onboardingDraft?.industry ||
    profile?.industry ||
    'B2B SaaS & Digital Growth';

  const tagline =
    card?.businessOverview?.tagline ||
    activeProject?.tagline ||
    profile?.tagline ||
    `Built for ${industryNiche}`;

  const targetAudience =
    card?.targetMarket?.personaName ||
    blueprint?.targetAudience ||
    profile?.foundationData?.icp ||
    onboardingDraft?.targetAudience ||
    profile?.targetAudience ||
    'Founders, Operators, and Growth Teams';

  const coreOffer =
    card?.valueProposition?.coreUvp ||
    blueprint?.coreOffer ||
    onboardingDraft?.uniqueValueProposition ||
    'Autonomous High-Converting Funnel & Revenue System';

  const valueProposition =
    blueprint?.valueProposition ||
    profile?.foundationData?.uvp ||
    card?.businessOverview?.elevatorPitch ||
    coreOffer;

  const positioning =
    profile?.foundationData?.marketPositioning ||
    onboardingDraft?.marketPositioning ||
    blueprint?.competitiveAdvantage ||
    profile?.foundationData?.competitiveAdvantage ||
    `${businessName} unifies strategy, conversion pages, and acquisition for ${targetAudience}.`;

  const painPointsRaw: string[] = [
    ...(card?.targetMarket?.painPoints || []),
    ...(blueprint?.painPoints || []),
    ...(profile?.foundationData?.painPoints || []),
    ...(profile?.businessGoals?.challenges || []),
  ].filter(Boolean);

  if (onboardingDraft?.customerPainPoints && typeof onboardingDraft.customerPainPoints === 'string') {
    painPointsRaw.push(onboardingDraft.customerPainPoints);
  }

  const painPoints =
    painPointsRaw.length > 0
      ? Array.from(new Set(painPointsRaw)).slice(0, 4)
      : [
          `Disconnected tools slowing down ${industryNiche.toLowerCase()} execution`,
          `Generic messaging failing to convert ${targetAudience.toLowerCase()}`,
          'Weeks lost waiting on manual revisions and fragmented launches',
        ];

  const differentiatorsRaw: string[] = [
    ...(card?.valueProposition?.primaryDifferentiators || []),
    ...(blueprint?.differentiators || []),
    ...(blueprint?.keyBenefits || []),
  ].filter(Boolean);

  const differentiators =
    differentiatorsRaw.length > 0
      ? Array.from(new Set(differentiatorsRaw)).slice(0, 4)
      : [
          `Tailored workflow architecture for ${targetAudience}`,
          'Instant deployment with clean portable HTML5 code',
          'Full-funnel conversion alignment across every stage',
          'Predictable ROI with transparent performance tracking',
        ];

  const pricePoint =
    card?.revenueModel?.estimatedPrice ||
    blueprint?.pricePoint ||
    '$97';

  const brandTone =
    card?.brandPersonality?.tone ||
    blueprint?.brandTone ||
    profile?.preferredTone ||
    'Direct, Authoritative, High-Converting';

  const primaryCta =
    blueprint?.primaryCta ||
    'Get Instant Access';

  const guarantee =
    card?.valueProposition?.guarantee ||
    blueprint?.guarantee ||
    '30-Day 100% Satisfaction & Risk-Free Guarantee';

  const colors = {
    primary: card?.brandPersonality?.colors?.primary || blueprint?.brandColors?.primary || '#f97316',
    secondary: card?.brandPersonality?.colors?.secondary || blueprint?.brandColors?.secondary || '#3b82f6',
    accent: card?.brandPersonality?.colors?.accent || blueprint?.brandColors?.accent || '#10b981',
    background: card?.brandPersonality?.colors?.background || blueprint?.brandColors?.background || '#090d16',
    text: card?.brandPersonality?.colors?.text || blueprint?.brandColors?.text || '#ffffff',
  };

  const cofounderDecisions: string[] = [
    ...(facts?.userApprovedModifications || []),
    ...(facts?.userProvidedFacts || []),
    ...(facts?.aiRecommendations || []),
    ...deliverables
      .filter((d) => d.status === 'completed')
      .map((d) => `${d.title}: ${d.description}`),
  ]
    .filter(Boolean)
    .slice(0, 6);

  const hasFoundationData = Boolean(blueprint?.businessName || profile?.foundationData?.uvp || card);
  const hasCofounderData = Boolean(
    activeConversation &&
      ((activeConversation.messages?.length || 0) > 1 ||
        activeConversation.foundationCard ||
        cofounderDecisions.length > 0)
  );

  const brandAssets = loadBrandIdentityAssets(blueprint);

  const contextFingerprint = JSON.stringify({
    projectId: activeProjectId,
    businessName,
    industryNiche,
    targetAudience,
    coreOffer,
    pricePoint,
    painPoints: painPoints[0],
    positioning,
    colors: colors.primary,
    heroUrl: brandAssets.heroUrl.slice(0, 64),
  });

  return {
    projectId: activeProjectId,
    businessName,
    industryNiche,
    tagline,
    targetAudience,
    coreOffer,
    valueProposition,
    positioning,
    painPoints,
    differentiators,
    pricePoint,
    brandTone,
    primaryCta,
    guarantee,
    colors,
    brandAssets,
    cofounderDecisions,
    hasFoundationData,
    hasCofounderData,
    contextFingerprint,
  };
}

export function createDefaultFunnelPlan(ctx: CreativeDirectorContext): FunnelStep[] {
  return [
    {
      id: 'home',
      name: 'Home Landing',
      slug: '/',
      type: 'landing',
      isPrimary: true,
      goal: `Position ${ctx.businessName} for ${ctx.targetAudience} and qualify core buyers.`,
      summary: 'Anchor positioning hero, pain-to-outcome showcase, differentiators, proof, FAQ, CTA.',
      plannedSections: ['navbar', 'hero', 'showcase', 'amenities', 'testimonials', 'faq', 'cta', 'footer'],
      conversionRate: '16.4%',
      avgTime: '2m 24s',
    },
    {
      id: 'optin',
      name: 'Lead Squeeze',
      slug: '/optin',
      type: 'optin',
      goal: `Capture high-intent ${ctx.targetAudience} emails with a friction-free value offer.`,
      summary: 'Focused squeeze header, direct hook, lead capture form, and trust footer.',
      plannedSections: ['navbar', 'hero', 'optin_form', 'footer'],
      conversionRate: '41.2%',
      avgTime: '1m 18s',
    },
    {
      id: 'checkout',
      name: 'VIP Checkout',
      slug: '/checkout',
      type: 'checkout',
      goal: `Convert qualified leads into ${ctx.coreOffer} (${ctx.pricePoint}) customers.`,
      summary: 'SSL verification header, itemized offer summary, risk-reversal guarantee & card form.',
      plannedSections: ['navbar', 'checkout_form', 'faq', 'footer'],
      conversionRate: '24.8%',
      avgTime: '2m 38s',
    },
    {
      id: 'upsell',
      name: 'VIP Upsell Offer',
      slug: '/upsell',
      type: 'upsell',
      goal: 'Maximize average order value with an immediate implementation accelerator add-on.',
      summary: 'One-time session upgrade offer, high-impact deliverables, accept & decline paths.',
      plannedSections: ['navbar', 'upsell_offer', 'footer'],
      conversionRate: '29.5%',
      avgTime: '1m 52s',
    },
    {
      id: 'thank-you',
      name: 'Resource Delivery',
      slug: '/thank-you',
      type: 'thank_you',
      goal: 'Deliver promised resources, confirm onboarding, and outline Day-1 actions.',
      summary: 'Confirmation banner, resource access hero, next-steps action plan, support footer.',
      plannedSections: ['navbar', 'hero', 'amenities', 'footer'],
      conversionRate: '88.0%',
      avgTime: '1m 10s',
    },
  ];
}

export function buildSectionFromType(
  type: SectionType,
  page: FunnelStep,
  ctx: CreativeDirectorContext,
  nextPageSlug: string,
  indexSuffix = ''
): SectionData {
  const uid = `${page.id}-${type}${indexSuffix ? `-${indexSuffix}` : ''}`;
  const brandUpper = ctx.businessName.toUpperCase();
  const pain0 = ctx.painPoints[0] || `Slow manual workflows in ${ctx.industryNiche}`;
  const pain1 = ctx.painPoints[1] || `Low conversion efficiency for ${ctx.targetAudience}`;
  const diff0 = ctx.differentiators[0] || ctx.coreOffer;
  const diff1 = ctx.differentiators[1] || 'Clean, conversion-first architecture';
  const diff2 = ctx.differentiators[2] || 'Rapid implementation without technical debt';
  const diff3 = ctx.differentiators[3] || ctx.guarantee;
  const cofounderHighlight = ctx.cofounderDecisions[0];

  const baseBg = ctx.colors.background || '#06080F';
  const brandAccent = ctx.colors.primary || '#FBBF24';

  switch (type) {
    case 'navbar':
      return {
        id: uid,
        type: 'navbar',
        name: 'Navigation Bar',
        locked: false,
        visible: true,
        headline: brandUpper,
        logoUrl: ctx.brandAssets.logoUrl,
        badge: page.type === 'checkout' ? '256-BIT SSL CHECKOUT' : ctx.industryNiche.toUpperCase(),
        primaryCtaText:
          page.type === 'checkout' || page.type === 'product_sales'
            ? 'CLAIM OFFER NOW'
            : page.type === 'webinar_confirmation'
            ? 'ADD TO CALENDAR'
            : page.type === 'webinar_replay'
            ? 'CLAIM OFFER ACCESS'
            : page.type === 'webinar_registration'
            ? 'RESERVE SEAT'
            : page.type === 'thank_you'
            ? 'ACCESS DASHBOARD'
            : ctx.primaryCta,
        primaryCtaHref:
          page.type === 'webinar_registration'
            ? '#webinar-register'
            : page.type === 'webinar_replay'
            ? nextPageSlug
            : nextPageSlug,
        bgColor: baseBg,
        accentColor: brandAccent,
        buttonAnimation: 'lift',
      };

    case 'hero': {
      if (page.type === 'optin') {
        return {
          id: uid,
          type: 'hero',
          name: 'Lead Squeeze Hero',
          locked: false,
          visible: true,
          badge: `${brandUpper} BRIEFING`,
          headline: `Eliminate ${pain0.replace(/\.$/, '')} — Built for ${ctx.targetAudience}`,
          subheadline: `${ctx.valueProposition}${cofounderHighlight ? ` Key insight: ${cofounderHighlight}` : ''}`,
          primaryCtaText: 'Claim Immediate Access',
          primaryCtaHref: '#optin-form',
          imageUrl: ctx.brandAssets.lifestyleUrl,
          bgImageUrl: ctx.brandAssets.heroUrl,
          bgOverlayOpacity: 78,
          bgColor: baseBg,
          accentColor: brandAccent,
          visualTag: 'LEAD BRIEFING PREVIEW',
          proofMetric: `Tailored for ${ctx.targetAudience}`,
          animation: 'fade-up',
          animationDuration: 650,
          buttonAnimation: 'lift',
          spacingY: 16,
        };
      }
      if (page.type === 'thank_you') {
        return {
          id: uid,
          type: 'hero',
          name: 'Resource Delivery Hero',
          locked: false,
          visible: true,
          badge: 'ACCESS CONFIRMED',
          headline: `Welcome to ${ctx.businessName} — Your ${ctx.coreOffer} Is Ready`,
          subheadline: `We dispatched confirmation details to your inbox. Start your onboarding checklist below to capture immediate wins.`,
          primaryCtaText: 'Open Resource Vault',
          primaryCtaHref: '#features',
          secondaryCtaText: 'Book Onboarding Walkthrough',
          secondaryCtaHref: '#features',
          imageUrl: ctx.brandAssets.heroUrl,
          bgColor: baseBg,
          accentColor: brandAccent,
          visualTag: 'DELIVERY VAULT',
          proofMetric: 'Instant Provisioning Active',
          animation: 'fade-up',
          animationDuration: 650,
          buttonAnimation: 'lift',
          spacingY: 16,
        };
      }
      return {
        id: uid,
        type: 'hero',
        name: 'Hero Value Proposition',
        locked: false,
        visible: true,
        badge: `${brandUpper} · ${ctx.industryNiche.toUpperCase()}`,
        headline: `${ctx.coreOffer} for ${ctx.targetAudience}`,
        subheadline: `${ctx.positioning} Solve ${pain0.toLowerCase()} with a ${ctx.brandTone.toLowerCase()} execution system backed by ${ctx.guarantee.toLowerCase()}.`,
        primaryCtaText: ctx.primaryCta,
        primaryCtaHref: nextPageSlug,
        secondaryCtaText: 'See How It Works',
        secondaryCtaHref: '#showcase',
        imageUrl: ctx.brandAssets.heroUrl,
        bgImageUrl: ctx.brandAssets.heroUrl,
        bgOverlayOpacity: 82,
        bgColor: baseBg,
        accentColor: brandAccent,
        visualTag: `${ctx.businessName} Brand Showcase`,
        proofMetric: ctx.pricePoint,
        animation: 'fade-up',
        animationDuration: 700,
        buttonAnimation: 'lift',
        spacingY: 20,
      };
    }

    case 'showcase':
      return {
        id: uid,
        type: 'showcase',
        name: 'Pain-to-Outcome Showcase',
        locked: false,
        visible: true,
        badge: 'STRATEGIC ARCHITECTURE',
        headline: `Why ${ctx.targetAudience} Switch to ${ctx.businessName}`,
        subheadline: ctx.valueProposition,
        imageUrl: ctx.brandAssets.featureUrl,
        bgColor: baseBg,
        accentColor: brandAccent,
        visualTag: `${ctx.industryNiche} System Map`,
        animation: 'slide-left',
        animationDuration: 650,
        items: [
          {
            title: 'Solves Core Bottleneck',
            description: `Directly eliminates: ${pain0}`,
            badge: 'PAIN SOLVED',
          },
          {
            title: 'Fixes Conversion Leakage',
            description: `Addresses: ${pain1}`,
            badge: 'OUTCOME',
          },
          {
            title: 'Positioning Advantage',
            description: ctx.positioning,
            badge: 'MOAT',
          },
          {
            title: 'Co-Founder Strategic Focus',
            description: cofounderHighlight || diff0,
            badge: 'VERIFIED',
          },
        ],
      };

    case 'amenities':
      return {
        id: uid,
        type: 'amenities',
        name: page.type === 'thank_you' ? 'Day-1 Action Plan' : 'Core Capabilities Bento',
        locked: false,
        visible: true,
        badge: page.type === 'thank_you' ? 'NEXT STEPS' : 'CORE DELIVERABLES',
        headline:
          page.type === 'thank_you'
            ? `Your First 3 Steps with ${ctx.businessName}`
            : `What You Get Inside ${ctx.businessName}`,
        subheadline: `Every module aligned to ${ctx.coreOffer} (${ctx.pricePoint}).`,
        imageUrl: ctx.brandAssets.lifestyleUrl,
        bgColor: baseBg,
        accentColor: brandAccent,
        animation: 'fade-up',
        animationDuration: 650,
        items:
          page.type === 'thank_you'
            ? [
                { title: '1. Download Blueprint Assets', description: `Grab your ${ctx.coreOffer} starter templates and checklist.`, badge: 'STEP 01' },
                { title: '2. Configure Target Parameters', description: `Align your campaign around ${ctx.targetAudience}.`, badge: 'STEP 02' },
                { title: '3. Launch Live Conversion Flow', description: `Publish directly on your domain and track real responses.`, badge: 'STEP 03' },
                { title: '4. Priority Support Access', description: ctx.guarantee, badge: 'SUPPORT' },
              ]
            : [
                { title: diff0, description: `Engineered to deliver rapid clarity for ${ctx.targetAudience}.`, badge: 'CORE 01' },
                { title: diff1, description: `Built-in ${ctx.brandTone.toLowerCase()} positioning across every touchpoint.`, badge: 'CORE 02' },
                { title: diff2, description: `Addresses ${pain0.toLowerCase()} without manual bottlenecks.`, badge: 'CORE 03' },
                { title: diff3, description: ctx.guarantee, badge: 'GUARANTEE' },
              ],
      };

    case 'optin_form':
      return {
        id: uid,
        type: 'optin_form',
        name: 'Lead Capture Form',
        locked: false,
        visible: true,
        badge: 'STEP 1 OF 2 · INSTANT DELIVERY',
        headline: `Receive the ${ctx.businessName} Playbook`,
        subheadline: `Enter your email to access ${ctx.coreOffer} built specifically for ${ctx.targetAudience}.`,
        primaryCtaText: `Send My ${ctx.businessName} Access`,
        primaryCtaHref: nextPageSlug,
        imageUrl: ctx.brandAssets.featureUrl,
        bgColor: baseBg,
        accentColor: brandAccent,
        animation: 'fade-up',
        animationDuration: 650,
        buttonAnimation: 'lift',
        items: [
          { title: 'Direct Blueprint Breakdown', description: ctx.positioning },
          { title: 'Actionable ROI Framework', description: diff0 },
          { title: 'Zero Spam Commitment', description: 'Private delivery encrypted end-to-end.' },
        ],
      };

    case 'checkout_form':
      return {
        id: uid,
        type: 'checkout_form',
        name: 'Checkout & Order Summary',
        locked: false,
        visible: true,
        badge: 'SECURE ORDER FORM',
        headline: `Complete Your ${ctx.businessName} Access`,
        subheadline: `${ctx.coreOffer} — backed by ${ctx.guarantee}.`,
        primaryCtaText: `Complete Order (${ctx.pricePoint})`,
        primaryCtaHref: nextPageSlug,
        imageUrl: ctx.brandAssets.heroUrl,
        bgColor: baseBg,
        accentColor: brandAccent,
        animation: 'fade-up',
        animationDuration: 650,
        buttonAnimation: 'lift',
        items: [
          {
            title: ctx.coreOffer,
            description: `Full system configured for ${ctx.targetAudience}`,
            price: ctx.pricePoint,
          },
          {
            title: diff1,
            description: 'Included implementation templates & positioning kit',
            price: 'INCLUDED',
          },
        ],
      };

    case 'upsell_offer':
      return {
        id: uid,
        type: 'upsell_offer',
        name: 'VIP Accelerator Upsell',
        locked: false,
        visible: true,
        badge: 'ONE-TIME UPGRADE · SESSION ONLY',
        headline: `Accelerate ${ctx.businessName} Results With Done-With-You Optimization`,
        subheadline: `Add priority conversion audits, custom copy calibration, and direct funnel optimization for ${ctx.targetAudience}.`,
        primaryCtaText: `Yes, Upgrade My ${ctx.businessName} Order (+$97)`,
        primaryCtaHref: nextPageSlug,
        secondaryCtaText: 'No thanks, continue to my resources',
        secondaryCtaHref: nextPageSlug,
        imageUrl: ctx.brandAssets.featureUrl,
        bgColor: baseBg,
        accentColor: brandAccent,
        animation: 'zoom-in',
        animationDuration: 650,
        buttonAnimation: 'glow',
        items: [
          { title: '1-on-1 Funnel & Positioning Calibration', description: ctx.positioning },
          { title: 'Custom Pain-Point Messaging Pack', description: `Addresses: ${pain0}` },
          { title: 'Priority VIP Implementation Review', description: ctx.guarantee },
        ],
      };

    case 'webinar_registration':
      return {
        id: uid,
        type: 'webinar_registration',
        name: 'Webinar Seat Registration',
        locked: false,
        visible: true,
        badge: `LIVE EXECUTIVE BRIEFING · ${ctx.industryNiche.toUpperCase()}`,
        headline: `How ${ctx.targetAudience} Solve ${pain0.replace(/\.$/, '')} in 45 Minutes`,
        subheadline: `Join ${ctx.businessName} live to see the exact architecture behind ${ctx.coreOffer} — without manual bottlenecks or agency delays.`,
        primaryCtaText: 'Reserve My Live Seat',
        primaryCtaHref: nextPageSlug,
        presenterName: `${ctx.businessName} Strategy Team`,
        presenterTitle: `Principal Architect · ${ctx.industryNiche}`,
        eventDateText: 'This Thursday · Live Broadcast',
        eventTimeText: '2:00 PM EST / 19:00 UTC',
        durationText: '45 Min Session + Live Q&A',
        formNameLabel: 'Full Name',
        formEmailLabel: 'Work Email',
        imageUrl: ctx.brandAssets.heroUrl,
        bgColor: baseBg,
        accentColor: brandAccent,
        animation: 'fade-up',
        animationDuration: 650,
        buttonAnimation: 'lift',
        items: [
          {
            title: 'Diagnostic Audit Framework',
            description: `Pinpoint where ${pain0.toLowerCase()} leaks pipeline before scaling acquisition.`,
            badge: 'SECRET 01',
          },
          {
            title: 'Repeatable Execution Architecture',
            description: `Deploy ${ctx.coreOffer} tailored specifically for ${ctx.targetAudience}.`,
            badge: 'SECRET 02',
          },
          {
            title: '90-Day Conversion Benchmarks',
            description: ctx.positioning,
            badge: 'SECRET 03',
          },
        ],
      };

    case 'webinar_confirmation':
      return {
        id: uid,
        type: 'webinar_confirmation',
        name: 'Webinar Seat Confirmed',
        locked: false,
        visible: true,
        badge: 'SEAT RESERVED · CALENDAR PASS ISSUED',
        headline: `You Are Registered for the ${ctx.businessName} Live Training`,
        subheadline: `Add the session to your calendar right now and review the 3-step readiness briefing before broadcast starts.`,
        primaryCtaText: 'Continue to Pre-Session Training',
        primaryCtaHref: nextPageSlug,
        secondaryCtaText: 'Go Directly to Checkout',
        secondaryCtaHref: '/checkout',
        presenterName: `${ctx.businessName} Strategy Team`,
        presenterTitle: `Host · ${ctx.industryNiche}`,
        eventDateText: 'This Thursday · Live Broadcast',
        eventTimeText: '2:00 PM EST / 19:00 UTC',
        durationText: '45 Min Session + Live Q&A',
        calendarNote: `${ctx.businessName}: Live Architecture Briefing — bring your current offer metrics.`,
        meetingAccessUrl: '',
        imageUrl: ctx.brandAssets.featureUrl,
        bgColor: baseBg,
        accentColor: brandAccent,
        animation: 'fade-up',
        animationDuration: 650,
        buttonAnimation: 'lift',
        items: [
          {
            title: 'Add Event to Your Calendar',
            description: 'Download the .ics calendar invite so your broadcast link stays pinned.',
            badge: 'STEP 01',
          },
          {
            title: 'Check Your Confirmation Inbox',
            description: 'Whitelist our domain so session worksheets and replay links arrive cleanly.',
            badge: 'STEP 02',
          },
          {
            title: 'Prepare Your Core Offer Numbers',
            description: `Bring your baseline metrics for ${ctx.coreOffer} to apply the walkthrough live.`,
            badge: 'STEP 03',
          },
        ],
      };

    case 'webinar_replay':
      return {
        id: uid,
        type: 'webinar_replay',
        name: 'Encore Replay Theater',
        locked: false,
        visible: true,
        badge: 'ENCORE REPLAY AVAILABLE',
        headline: `Watch the ${ctx.businessName} Full Briefing Replay`,
        subheadline: `Jump straight to key timestamps below or claim ${ctx.coreOffer} (${ctx.pricePoint}) before the cohort enrollment window closes.`,
        primaryCtaText: `Claim ${ctx.coreOffer} (${ctx.pricePoint})`,
        primaryCtaHref: nextPageSlug,
        secondaryCtaText: 'Review What Is Included',
        secondaryCtaHref: '#product-offer',
        videoUrl: '',
        replayExpiresText: 'Replay Vault closes in 48 hours',
        durationText: '46:18 Full HD',
        imageUrl: ctx.brandAssets.heroUrl,
        bgColor: baseBg,
        accentColor: brandAccent,
        animation: 'fade-up',
        animationDuration: 650,
        buttonAnimation: 'lift',
        items: [
          {
            title: 'Diagnosing Hidden Pipeline Drop-Off',
            description: `How ${ctx.targetAudience} isolate and fix ${pain0.toLowerCase()}.`,
            badge: '00:00',
          },
          {
            title: 'The Core Architecture Breakdown',
            description: ctx.positioning,
            badge: '14:20',
          },
          {
            title: 'Live Deployment & Proof Walkthrough',
            description: diff0,
            badge: '29:45',
          },
          {
            title: `${ctx.coreOffer} Offer & Action Steps`,
            description: `Direct onboarding access backed by ${ctx.guarantee}.`,
            badge: '41:10',
          },
        ],
      };

    case 'product_offer':
      return {
        id: uid,
        type: 'product_offer',
        name: 'Product Offer Stack & Payment',
        locked: false,
        visible: true,
        badge: `FLAGSHIP OFFER · ${ctx.pricePoint}`,
        headline: `Everything Included in ${ctx.coreOffer}`,
        subheadline: `${ctx.valueProposition} Immediate access after checkout with ${ctx.guarantee.toLowerCase()}.`,
        primaryCtaText: `Get Instant Access — ${ctx.pricePoint}`,
        primaryCtaHref: nextPageSlug,
        secondaryCtaText: 'Read Buyer Questions',
        secondaryCtaHref: '#faq',
        compareAtPrice: '$497',
        guaranteeText: ctx.guarantee,
        paymentProvider: 'internal',
        imageUrl: ctx.brandAssets.featureUrl,
        bgColor: baseBg,
        accentColor: brandAccent,
        animation: 'fade-up',
        animationDuration: 650,
        buttonAnimation: 'lift',
        items: [
          {
            title: ctx.coreOffer,
            description: `Complete system engineered for ${ctx.targetAudience}.`,
            badge: 'CORE PRODUCT',
            price: ctx.pricePoint,
          },
          {
            title: diff0,
            description: `Eliminates ${pain0.toLowerCase()} with ready-to-deploy templates.`,
            badge: 'INCLUDED',
            price: 'Included',
          },
          {
            title: diff1,
            description: 'Step-by-step operational checklists and conversion playbooks.',
            badge: 'INCLUDED',
            price: 'Included',
          },
          {
            title: 'Fast-Action Implementation Bonus',
            description: diff2,
            badge: 'BONUS',
            price: 'Free',
          },
        ],
      };

    case 'testimonials':
      return {
        id: uid,
        type: 'testimonials',
        name: 'Proof & Outcomes',
        locked: false,
        visible: true,
        badge: 'VERIFIED CLIENT IMPACT',
        headline: `Built for ${ctx.targetAudience} Who Demand Outcomes`,
        subheadline: `How operators in ${ctx.industryNiche} deploy ${ctx.businessName} without agency delays.`,
        imageUrl: ctx.brandAssets.lifestyleUrl,
        bgColor: baseBg,
        accentColor: brandAccent,
        animation: 'fade-up',
        animationDuration: 650,
        items: [
          {
            title: 'Hannah Brooks',
            description: `“Switching to ${ctx.businessName} resolved ${pain0.toLowerCase()} in our first week live and cut response lag by half.”`,
            badge: `VP of Operations · ${ctx.industryNiche}`,
          },
          {
            title: 'Samuel Okafor',
            description: `“${ctx.valueProposition} — our team shipped the new funnel in one afternoon and immediately saw stronger buyer fit.”`,
            badge: 'Founder & Managing Partner',
          },
        ],
      };

    case 'faq':
      return {
        id: uid,
        type: 'faq',
        name: 'Objection-Handling FAQ',
        locked: false,
        visible: true,
        badge: 'QUESTIONS & CLARITY',
        headline: `Frequently Asked Questions About ${ctx.businessName}`,
        subheadline: `Clear answers regarding ${ctx.coreOffer}, implementation, and our guarantee.`,
        bgColor: baseBg,
        accentColor: brandAccent,
        animation: 'fade-in',
        animationDuration: 600,
        items: [
          {
            title: `Who is ${ctx.businessName} specifically designed for?`,
            description: `${ctx.businessName} is built for ${ctx.targetAudience} dealing with ${pain0.toLowerCase()}.`,
          },
          {
            title: 'How quickly do we see value after joining?',
            description: `You receive immediate access to ${ctx.coreOffer} with step-by-step onboarding built for rapid deployment.`,
          },
          {
            title: 'What happens if it is not the right fit?',
            description: ctx.guarantee,
          },
        ],
      };

    case 'cta':
      return {
        id: uid,
        type: 'cta',
        name: 'Conversion CTA Banner',
        locked: false,
        visible: true,
        badge: 'READY TO LAUNCH',
        headline: `Deploy ${ctx.businessName} Today`,
        subheadline: `${ctx.coreOffer} · ${ctx.pricePoint} · ${ctx.guarantee}`,
        primaryCtaText: ctx.primaryCta,
        primaryCtaHref: nextPageSlug,
        bgImageUrl: ctx.brandAssets.heroUrl,
        bgOverlayOpacity: 74,
        bgColor: baseBg,
        accentColor: brandAccent,
        animation: 'zoom-in',
        animationDuration: 650,
        buttonAnimation: 'glow',
      };

    case 'footer':
    default:
      return {
        id: uid,
        type: 'footer',
        name: 'Brand Footer',
        locked: false,
        visible: true,
        headline: `${ctx.businessName} © ${new Date().getFullYear()}. ${ctx.tagline}.`,
        bgColor: '#040508',
        accentColor: brandAccent,
      };
  }
}

export function generatePageSectionsForStep(
  page: FunnelStep,
  allPages: FunnelStep[],
  ctx: CreativeDirectorContext
): SectionData[] {
  const idx = allPages.findIndex((p) => p.id === page.id);
  const nextPage = allPages[idx + 1] || allPages[allPages.length - 1];
  const nextSlug = nextPage ? nextPage.slug : '/thank-you';

  const sectionsList = page.plannedSections?.length
    ? page.plannedSections
    : (['navbar', 'hero', 'amenities', 'cta', 'footer'] as SectionType[]);

  const typeCounts: Record<string, number> = {};
  return sectionsList.map((secType) => {
    typeCounts[secType] = (typeCounts[secType] || 0) + 1;
    const suffix = typeCounts[secType] > 1 ? String(typeCounts[secType]) : '';
    return buildSectionFromType(secType, page, ctx, nextSlug, suffix);
  });
}

export function regenerateSingleSection(
  existing: SectionData,
  page: FunnelStep,
  allPages: FunnelStep[],
  ctx: CreativeDirectorContext,
  customPrompt?: string
): SectionData {
  const idx = allPages.findIndex((p) => p.id === page.id);
  const nextPage = allPages[idx + 1] || allPages[allPages.length - 1];
  const nextSlug = nextPage ? nextPage.slug : '/thank-you';

  const fresh = buildSectionFromType(existing.type, page, ctx, nextSlug);

  let headline = fresh.headline;
  let subheadline = fresh.subheadline;
  let badge = fresh.badge;

  if (customPrompt && customPrompt.trim()) {
    const lower = customPrompt.toLowerCase();
    if (lower.includes('guarantee') || lower.includes('risk')) {
      subheadline = `${fresh.subheadline || ''} Protected by ${ctx.guarantee}.`;
      badge = 'RISK-FREE VERIFIED';
    } else if (lower.includes('urgent') || lower.includes('urgency') || lower.includes('punchy')) {
      headline = `${ctx.businessName}: ${ctx.coreOffer} — Start Today`;
      badge = 'HIGH-CONVERSION PRIORITY';
    } else if (lower.includes('pain') || lower.includes('problem')) {
      headline = `Stop ${ctx.painPoints[0] || 'Slow Manual Growth'} With ${ctx.businessName}`;
      subheadline = ctx.positioning;
    } else {
      subheadline = `${fresh.subheadline || ''} (${customPrompt.trim()})`;
    }
  }

  return {
    ...fresh,
    id: existing.id,
    locked: existing.locked,
    visible: existing.visible,
    headline,
    subheadline,
    badge,
  };
}

function getStorageKey(projectId: string): string {
  return `novacontent_page_architect_v2_${projectId || 'proj_default'}`;
}

function hydrateSectionsWithBrandAssets(
  sections: SectionData[],
  ctx: CreativeDirectorContext
): SectionData[] {
  const hasAnyImage = sections.some((s) => Boolean(s.imageUrl || s.bgImageUrl));
  if (hasAnyImage) return sections;

  return sections.map((sec) => {
    switch (sec.type) {
      case 'navbar':
        return { ...sec, logoUrl: sec.logoUrl || ctx.brandAssets.logoUrl };
      case 'hero':
        return {
          ...sec,
          imageUrl: ctx.brandAssets.heroUrl,
          bgImageUrl: ctx.brandAssets.heroUrl,
          bgOverlayOpacity: sec.bgOverlayOpacity ?? 82,
          animation: sec.animation || 'fade-up',
          buttonAnimation: sec.buttonAnimation || 'lift',
        };
      case 'showcase':
        return { ...sec, imageUrl: ctx.brandAssets.featureUrl, animation: sec.animation || 'slide-left' };
      case 'amenities':
        return { ...sec, imageUrl: ctx.brandAssets.lifestyleUrl, animation: sec.animation || 'fade-up' };
      case 'optin_form':
        return { ...sec, imageUrl: ctx.brandAssets.featureUrl, animation: sec.animation || 'fade-up' };
      case 'upsell_offer':
        return { ...sec, imageUrl: ctx.brandAssets.featureUrl, animation: sec.animation || 'zoom-in' };
      case 'testimonials':
        return { ...sec, imageUrl: ctx.brandAssets.lifestyleUrl, animation: sec.animation || 'fade-up' };
      case 'cta':
        return {
          ...sec,
          bgImageUrl: ctx.brandAssets.heroUrl,
          bgOverlayOpacity: sec.bgOverlayOpacity ?? 74,
          animation: sec.animation || 'zoom-in',
          buttonAnimation: sec.buttonAnimation || 'glow',
        };
      default:
        return sec;
    }
  });
}

export function loadPageArchitectState(ctx: CreativeDirectorContext): PageArchitectProjectState {
  try {
    const raw = safeStorage.getItem(getStorageKey(ctx.projectId));
    if (raw) {
      const parsed = JSON.parse(raw) as PageArchitectProjectState;
      if (parsed && Array.isArray(parsed.funnelPages) && parsed.funnelPages.length > 0) {
        const hydratedMap: Record<string, SectionData[]> = {};
        for (const [pageId, secs] of Object.entries(parsed.pageSectionsMap || {})) {
          hydratedMap[pageId] = Array.isArray(secs)
            ? hydrateSectionsWithBrandAssets(secs, ctx)
            : secs;
        }
        return {
          projectId: ctx.projectId,
          presetId: parsed.presetId || 'conversion_5step',
          templateId: parsed.templateId || parsed.presetId || 'webinar_masterclass',
          mapApproved: Boolean(parsed.mapApproved),
          approvedAt: parsed.approvedAt,
          webhookUrl: parsed.webhookUrl || '',
          destinationLinks: parsed.destinationLinks || {
            primaryProvider: 'internal',
            destinationUrl: '',
            paystackUrl: '',
            paypalUrl: '',
            openInNewTab: true,
          },
          funnelPages: parsed.funnelPages,
          pageSectionsMap: hydratedMap,
          activePageId: parsed.activePageId || parsed.funnelPages[0].id,
        };
      }
    }
  } catch {
    // Fall back to fresh plan
  }

  const defaultPages = createDefaultFunnelPlan(ctx);
  return {
    projectId: ctx.projectId,
    presetId: 'conversion_5step',
    templateId: 'conversion_5step',
    mapApproved: false,
    webhookUrl: '',
    destinationLinks: {
      primaryProvider: 'internal',
      destinationUrl: '',
      paystackUrl: '',
      paypalUrl: '',
      openInNewTab: true,
    },
    funnelPages: defaultPages,
    pageSectionsMap: {},
    activePageId: defaultPages[0].id,
  };
}

export function savePageArchitectState(state: PageArchitectProjectState): void {
  try {
    safeStorage.setItem(getStorageKey(state.projectId), JSON.stringify(state));
  } catch (err) {
    console.warn('Could not persist Page Architect state:', err);
  }
}

export interface FunnelBlueprintPresetMeta {
  id: FunnelBlueprintPresetId;
  label: string;
  description: string;
  stepCount: number;
}

export const FUNNEL_BLUEPRINT_PRESETS: FunnelBlueprintPresetMeta[] = [
  {
    id: 'conversion_5step',
    label: '5-Step Flagship Funnel',
    description: 'Home -> Lead Squeeze -> Checkout -> VIP Upsell -> Delivery',
    stepCount: 5,
  },
  {
    id: 'webinar_masterclass',
    label: 'Authority Live Masterclass (Webinar)',
    description: 'Registration -> Confirmation -> Replay -> Checkout',
    stepCount: 4,
  },
  {
    id: 'webinar_saas_demo',
    label: 'Evergreen SaaS & Product Demo (Webinar)',
    description: 'Demo Registration -> Access Confirmed -> Replay -> Checkout',
    stepCount: 4,
  },
  {
    id: 'product_flagship_sales',
    label: 'Flagship Product Sales Funnel',
    description: 'Sales Page -> Paystack / PayPal Checkout -> Upsell -> Confirmation',
    stepCount: 4,
  },
  {
    id: 'webinar_coaching_program',
    label: 'High-Ticket Coaching Webinar Funnel',
    description: 'Masterclass Reg -> Pre-Session Pass -> Replay -> Cohort Checkout',
    stepCount: 4,
  },
  {
    id: 'product_vsl_drop',
    label: 'Rapid VSL & Product Launch Funnel',
    description: 'Early-Access Reg -> Pass Confirmed -> VSL Replay -> Direct Checkout',
    stepCount: 4,
  },
  {
    id: 'saas_trial',
    label: 'SaaS Product Launch',
    description: 'Product Landing -> Interactive Trial Signup -> Onboarding',
    stepCount: 3,
  },
  {
    id: 'lead_magnet',
    label: 'Executive Lead Magnet',
    description: 'Playbook Opt-In -> Authority Bridge -> Resource Vault',
    stepCount: 3,
  },
  {
    id: 'high_ticket_booking',
    label: 'High-Ticket Strategy Funnel',
    description: 'Authority Page -> Qualification Opt-In -> Audit Confirmation',
    stepCount: 3,
  },
  {
    id: 'lead_diagnostic_scorecard',
    label: 'Diagnostic Scorecard & Audit Funnel',
    description: 'Diagnostic -> Scorecard Opt-In -> Fast-Track Audit -> Report Ready',
    stepCount: 4,
  },
  {
    id: 'tripwire_bundle_bridge',
    label: 'Tripwire Starter Kit & OTO Funnel',
    description: 'Free Kit -> Starter Offer -> Checkout -> Pro Upsell -> Kit Vault',
    stepCount: 5,
  },
  {
    id: 'challenge_sprint_funnel',
    label: '5-Day Live Challenge & VIP Pass',
    description: 'Sprint Reg -> VIP Upgrade -> Replay Vault -> Cohort Checkout',
    stepCount: 4,
  },
  {
    id: 'b2b_case_study_booking',
    label: 'B2B Case Study & Strategy Call',
    description: 'Proof Landing -> 12-Min Case Study -> Call Apply -> Call Confirmed',
    stepCount: 4,
  },
  {
    id: 'newsletter_playbook_monetizer',
    label: 'Newsletter Playbook & Membership',
    description: 'Playbook Opt-In -> Welcome Offer -> Membership Checkout -> Issue Vault',
    stepCount: 4,
  },
];

export function sanitizeExternalUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return '';
  if (/^www\./i.test(trimmed)) return `https://${trimmed}`;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^mailto:|^tel:|^[#/]/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function applyDestinationLinksToSectionsMap(
  pageSectionsMap: Record<string, SectionData[]>,
  config?: FunnelDestinationConfig
): Record<string, SectionData[]> {
  if (!config) return pageSectionsMap;
  const provider = config.primaryProvider || 'internal';
  const cleanDest = sanitizeExternalUrl(config.destinationUrl);
  const cleanPaystack = sanitizeExternalUrl(config.paystackUrl);
  const cleanPaypal = sanitizeExternalUrl(config.paypalUrl);
  const openNewTab = config.openInNewTab !== false;

  const primaryDirectHref =
    provider === 'paystack'
      ? cleanPaystack
      : provider === 'paypal'
      ? cleanPaypal
      : provider === 'custom_url'
      ? cleanDest
      : provider === 'paystack_and_paypal'
      ? cleanPaystack || cleanPaypal || cleanDest
      : '';

  const nextMap: Record<string, SectionData[]> = {};
  for (const [pageId, sections] of Object.entries(pageSectionsMap)) {
    nextMap[pageId] = sections.map((sec) => {
      if (
        sec.type === 'product_offer' ||
        sec.type === 'checkout_form' ||
        sec.type === 'upsell_offer' ||
        sec.type === 'webinar_replay'
      ) {
        return {
          ...sec,
          paymentProvider: provider,
          destinationUrl: cleanDest || sec.destinationUrl || '',
          paystackUrl: cleanPaystack || sec.paystackUrl || '',
          paypalUrl: cleanPaypal || sec.paypalUrl || '',
          ...(primaryDirectHref
            ? {
                primaryCtaHref: primaryDirectHref,
                primaryCtaNewTab: openNewTab,
              }
            : {}),
        };
      }
      if (sec.type === 'webinar_confirmation' && cleanDest) {
        return {
          ...sec,
          destinationUrl: cleanDest,
          meetingAccessUrl: sec.meetingAccessUrl || cleanDest,
        };
      }
      if (sec.type === 'cta' && primaryDirectHref && (pageId === 'replay' || pageId === 'home' || pageId === 'sales')) {
        return {
          ...sec,
          paymentProvider: provider,
          destinationUrl: cleanDest || sec.destinationUrl || '',
          paystackUrl: cleanPaystack || sec.paystackUrl || '',
          paypalUrl: cleanPaypal || sec.paypalUrl || '',
          primaryCtaHref: primaryDirectHref,
          primaryCtaNewTab: openNewTab,
        };
      }
      return sec;
    });
  }
  return nextMap;
}

export function buildFunnelPlanFromPreset(
  presetId: FunnelBlueprintPresetId,
  ctx: CreativeDirectorContext
): FunnelStep[] {
  if (presetId === 'webinar_masterclass' || presetId === 'webinar_coaching_program') {
    const isCoaching = presetId === 'webinar_coaching_program';
    return [
      {
        id: 'register',
        name: isCoaching ? 'Masterclass Registration' : 'Webinar Registration',
        slug: '/',
        type: 'webinar_registration',
        isPrimary: true,
        goal: `Register qualified ${ctx.targetAudience} for the live ${ctx.businessName} training.`,
        summary: 'Split keynote hero, host credentials, live seat registration form, agenda secrets, proof, FAQ.',
        plannedSections: ['navbar', 'webinar_registration', 'showcase', 'testimonials', 'faq', 'footer'],
      },
      {
        id: 'confirmation',
        name: isCoaching ? 'Pre-Session Briefing Pass' : 'Seat Confirmation',
        slug: '/confirmation',
        type: 'webinar_confirmation',
        goal: 'Confirm seat reservation, drive .ics calendar saves, and set pre-session preparation.',
        summary: 'Ticket confirmation banner, calendar download, live room URL, and 3-step prep list.',
        plannedSections: ['navbar', 'webinar_confirmation', 'amenities', 'footer'],
      },
      {
        id: 'replay',
        name: isCoaching ? 'Keynote Replay Vault' : 'Encore Replay Theater',
        slug: '/replay',
        type: 'webinar_replay',
        goal: `Deliver the recorded training replay with timestamped insights bridging straight into ${ctx.coreOffer}.`,
        summary: '16:9 cinema replay player, timestamped chapters, product offer stack, proof, CTA.',
        plannedSections: ['navbar', 'webinar_replay', 'product_offer', 'testimonials', 'faq', 'footer'],
      },
      {
        id: 'checkout',
        name: isCoaching ? 'Cohort & Program Checkout' : 'Program Offer Checkout',
        slug: '/checkout',
        type: 'checkout',
        goal: `Convert engaged attendees into ${ctx.coreOffer} (${ctx.pricePoint}) via card, Paystack, PayPal, or custom URL.`,
        summary: 'SSL verification bar, itemized value stack, Paystack/PayPal/destination routing, guarantee.',
        plannedSections: ['navbar', 'checkout_form', 'faq', 'footer'],
      },
    ];
  }

  if (presetId === 'webinar_saas_demo' || presetId === 'product_vsl_drop') {
    const isVsl = presetId === 'product_vsl_drop';
    return [
      {
        id: 'register',
        name: isVsl ? 'Early-Access Launch Registration' : 'Live Product Demo Registration',
        slug: '/',
        type: 'webinar_registration',
        isPrimary: true,
        goal: `Capture ${ctx.targetAudience} registrations for the ${ctx.coreOffer} walkthrough.`,
        summary: 'Clean registration block, demo deliverables, social proof, FAQ.',
        plannedSections: ['navbar', 'webinar_registration', 'amenities', 'testimonials', 'faq', 'footer'],
      },
      {
        id: 'confirmation',
        name: isVsl ? 'VIP Pass Confirmed' : 'Demo Access Confirmed',
        slug: '/confirmation',
        type: 'webinar_confirmation',
        goal: 'Confirm demo/launch pass and route qualified visitors straight into the replay or checkout.',
        summary: 'Pass confirmation card, .ics calendar block, preparation steps.',
        plannedSections: ['navbar', 'webinar_confirmation', 'footer'],
      },
      {
        id: 'replay',
        name: isVsl ? 'Product Reveal VSL Replay' : 'Interactive Demo Replay',
        slug: '/replay',
        type: 'webinar_replay',
        goal: `Showcase ${ctx.coreOffer} in action and route buyers to direct Paystack/PayPal/custom checkout.`,
        summary: 'Replay video theater, timestamped walkthrough, flagship offer card, CTA.',
        plannedSections: ['navbar', 'webinar_replay', 'product_offer', 'cta', 'footer'],
      },
      {
        id: 'checkout',
        name: isVsl ? 'Direct Product Checkout' : 'Plan & License Checkout',
        slug: '/checkout',
        type: 'checkout',
        goal: `Finalize enrollment for ${ctx.coreOffer} (${ctx.pricePoint}) with instant payment link support.`,
        summary: 'Order summary, Paystack/PayPal/destination link buttons, guarantee FAQ.',
        plannedSections: ['navbar', 'checkout_form', 'faq', 'footer'],
      },
    ];
  }

  if (presetId === 'product_flagship_sales') {
    return [
      {
        id: 'sales',
        name: 'Flagship Product Sales Page',
        slug: '/',
        type: 'product_sales',
        isPrimary: true,
        goal: `Present ${ctx.coreOffer} (${ctx.pricePoint}) with full deliverables, proof, and direct purchase options.`,
        summary: 'Hero, pain-to-outcome showcase, capabilities grid, product offer stack (Paystack/PayPal), testimonials, FAQ.',
        plannedSections: ['navbar', 'hero', 'showcase', 'amenities', 'product_offer', 'testimonials', 'faq', 'footer'],
      },
      {
        id: 'checkout',
        name: 'Express Product Checkout',
        slug: '/checkout',
        type: 'checkout',
        goal: `Convert product buyers via internal order flow, Paystack, PayPal, or custom checkout link.`,
        summary: 'SSL checkout form + instant Paystack / PayPal / Custom URL routing and guarantee.',
        plannedSections: ['navbar', 'checkout_form', 'faq', 'footer'],
      },
      {
        id: 'upsell',
        name: 'VIP Accelerator Upsell',
        slug: '/upsell',
        type: 'upsell',
        goal: 'Increase average order value with a one-time fast-track implementation bundle.',
        summary: 'Session-only upgrade stack with accept / decline paths.',
        plannedSections: ['navbar', 'upsell_offer', 'footer'],
      },
      {
        id: 'confirmation',
        name: 'Order Confirmation & Onboarding',
        slug: '/confirmation',
        type: 'thank_you',
        goal: 'Confirm product purchase, deliver access instructions, and outline Day-1 actions.',
        summary: 'Confirmed delivery hero, onboarding checklist, support footer.',
        plannedSections: ['navbar', 'hero', 'amenities', 'footer'],
      },
    ];
  }

  if (presetId === 'saas_trial') {
    return [
      {
        id: 'home',
        name: 'Product Showcase',
        slug: '/',
        type: 'landing',
        isPrimary: true,
        goal: `Demonstrate ${ctx.coreOffer} for ${ctx.targetAudience} and route traffic into trial activation.`,
        summary: 'Positioning hero, architecture showcase, capability bento, proof, FAQ, CTA.',
        plannedSections: ['navbar', 'hero', 'showcase', 'amenities', 'testimonials', 'faq', 'cta', 'footer'],
      },
      {
        id: 'optin',
        name: 'Workspace Signup',
        slug: '/optin',
        type: 'optin',
        goal: `Activate trial workspaces for ${ctx.targetAudience} with minimal form friction.`,
        summary: 'Focused hero hook, email workspace registration, and assurance footer.',
        plannedSections: ['navbar', 'hero', 'optin_form', 'footer'],
      },
      {
        id: 'thank-you',
        name: 'Onboarding Checklist',
        slug: '/thank-you',
        type: 'thank_you',
        goal: 'Confirm account activation and outline Day-1 setup milestones.',
        summary: 'Confirmation banner, quick-start checklist grid, support footer.',
        plannedSections: ['navbar', 'hero', 'amenities', 'footer'],
      },
    ];
  }

  if (presetId === 'lead_magnet') {
    return [
      {
        id: 'home',
        name: 'Playbook Squeeze',
        slug: '/',
        type: 'optin',
        isPrimary: true,
        goal: `Capture qualified ${ctx.targetAudience} emails in exchange for the ${ctx.businessName} guide.`,
        summary: 'Editorial hook, split lead capture form, social proof, FAQ, footer.',
        plannedSections: ['navbar', 'hero', 'optin_form', 'testimonials', 'faq', 'footer'],
      },
      {
        id: 'checkout',
        name: 'Fast-Track Offer',
        slug: '/checkout',
        type: 'checkout',
        goal: `Convert engaged subscribers straight into ${ctx.coreOffer} (${ctx.pricePoint}).`,
        summary: 'Bridge offer breakdown, risk-reversal guarantee & checkout form.',
        plannedSections: ['navbar', 'checkout_form', 'faq', 'footer'],
      },
      {
        id: 'thank-you',
        name: 'Briefing Download',
        slug: '/thank-you',
        type: 'thank_you',
        goal: 'Deliver downloadable resources and next implementation steps.',
        summary: 'Instant access hero, Day-1 checklist, support footer.',
        plannedSections: ['navbar', 'hero', 'amenities', 'footer'],
      },
    ];
  }

  if (presetId === 'high_ticket_booking') {
    return [
      {
        id: 'home',
        name: 'Authority Overview',
        slug: '/',
        type: 'landing',
        isPrimary: true,
        goal: `Establish authority with ${ctx.targetAudience} and showcase measurable outcomes.`,
        summary: 'Executive hero, mechanism showcase, client proof, objection FAQ, CTA.',
        plannedSections: ['navbar', 'hero', 'showcase', 'testimonials', 'faq', 'cta', 'footer'],
      },
      {
        id: 'optin',
        name: 'Strategy Application',
        slug: '/optin',
        type: 'optin',
        goal: `Pre-qualify leads before booking a strategy session for ${ctx.coreOffer}.`,
        summary: 'Application form stack paired with guarantee & deliverables.',
        plannedSections: ['navbar', 'hero', 'optin_form', 'footer'],
      },
      {
        id: 'thank-you',
        name: 'Session Confirmed',
        slug: '/thank-you',
        type: 'thank_you',
        goal: 'Prepare prospects for the call with pre-call briefing materials.',
        summary: 'Confirmation hero, pre-call preparation plan, footer.',
        plannedSections: ['navbar', 'hero', 'amenities', 'footer'],
      },
    ];
  }

  if (presetId === 'lead_diagnostic_scorecard') {
    return [
      {
        id: 'diagnostic',
        name: 'Diagnostic Benchmark',
        slug: '/',
        type: 'landing',
        isPrimary: true,
        goal: `Diagnose ${ctx.targetAudience} bottlenecks and prime demand for ${ctx.coreOffer}.`,
        summary: 'Benchmark hero, bottleneck showcase, scorecard pillars, proof, FAQ.',
        plannedSections: ['navbar', 'hero', 'showcase', 'amenities', 'testimonials', 'faq', 'cta', 'footer'],
      },
      {
        id: 'scorecard',
        name: 'Scorecard Request',
        slug: '/scorecard',
        type: 'optin',
        goal: `Capture qualified ${ctx.targetAudience} emails to deliver custom diagnostic results.`,
        summary: 'Scorecard opt-in form, verified client impact, FAQ footer.',
        plannedSections: ['navbar', 'optin_form', 'testimonials', 'footer'],
      },
      {
        id: 'audit-fast-track',
        name: 'Fast-Track Audit Offer',
        slug: '/audit-fast-track',
        type: 'checkout',
        goal: `Convert scorecard leads into a paid ${ctx.coreOffer} implementation audit (${ctx.pricePoint}).`,
        summary: 'Audit deliverables stack, express checkout form, guarantee FAQ.',
        plannedSections: ['navbar', 'product_offer', 'checkout_form', 'faq', 'footer'],
      },
      {
        id: 'report-ready',
        name: 'Report & Action Vault',
        slug: '/report-ready',
        type: 'thank_you',
        goal: 'Deliver diagnostic report access and outline immediate remediation actions.',
        summary: 'Report ready hero, Day-1 execution steps, brand footer.',
        plannedSections: ['navbar', 'hero', 'amenities', 'footer'],
      },
    ];
  }

  if (presetId === 'tripwire_bundle_bridge') {
    return [
      {
        id: 'free-kit',
        name: 'Free Starter Kit Opt-In',
        slug: '/',
        type: 'optin',
        isPrimary: true,
        goal: `Build buyer list with a zero-friction starter resource for ${ctx.targetAudience}.`,
        summary: 'Starter kit hero hook, squeeze form, pain-to-outcome preview, FAQ.',
        plannedSections: ['navbar', 'hero', 'optin_form', 'showcase', 'faq', 'footer'],
      },
      {
        id: 'starter-kit',
        name: 'Tripwire Starter Offer',
        slug: '/starter-kit',
        type: 'product_sales',
        goal: `Convert new subscribers on the thank-you bridge into ${ctx.coreOffer} (${ctx.pricePoint}).`,
        summary: 'Self-liquidating product stack, verified outcomes, direct purchase CTA.',
        plannedSections: ['navbar', 'product_offer', 'testimonials', 'cta', 'footer'],
      },
      {
        id: 'checkout',
        name: 'Express Kit Checkout',
        slug: '/checkout',
        type: 'checkout',
        goal: `Process fast starter-kit orders via card, Paystack, PayPal, or custom URL.`,
        summary: 'SSL checkout form, order summary, guarantee FAQ.',
        plannedSections: ['navbar', 'checkout_form', 'faq', 'footer'],
      },
      {
        id: 'vip-bundle',
        name: 'One-Click Pro Bundle OTO',
        slug: '/vip-bundle',
        type: 'upsell',
        goal: 'Maximize average order value with an immediate Pro template & implementation bundle.',
        summary: 'Session-only Pro upgrade offer, bundle breakdown grid, decline route.',
        plannedSections: ['navbar', 'upsell_offer', 'amenities', 'footer'],
      },
      {
        id: 'kit-access',
        name: 'Starter Kit Delivery Vault',
        slug: '/kit-access',
        type: 'thank_you',
        goal: 'Deliver unlocked kits and guide first-hour deployment.',
        summary: 'Access confirmation hero, onboarding steps, footer.',
        plannedSections: ['navbar', 'hero', 'amenities', 'footer'],
      },
    ];
  }

  if (presetId === 'challenge_sprint_funnel') {
    return [
      {
        id: 'register',
        name: '5-Day Sprint Registration',
        slug: '/',
        type: 'webinar_registration',
        isPrimary: true,
        goal: `Enroll ${ctx.targetAudience} into the 5-day ${ctx.businessName} live implementation sprint.`,
        summary: 'Sprint registration hero, 5-day curriculum pillars, outcomes, proof, FAQ.',
        plannedSections: ['navbar', 'webinar_registration', 'amenities', 'showcase', 'testimonials', 'faq', 'footer'],
      },
      {
        id: 'vip-upgrade',
        name: 'VIP Backstage Pass OTO',
        slug: '/vip-upgrade',
        type: 'upsell',
        goal: 'Monetize sprint registrations immediately with VIP Q&A, recordings, and workbooks.',
        summary: 'Instant VIP upgrade offer, social proof, accept/skip routes.',
        plannedSections: ['navbar', 'upsell_offer', 'testimonials', 'footer'],
      },
      {
        id: 'replay-vault',
        name: 'Sprint Replay Hub',
        slug: '/replay-vault',
        type: 'webinar_replay',
        goal: `Provide timestamped daily sprint replays bridging directly into ${ctx.coreOffer}.`,
        summary: 'Replay theater, flagship offer stack, conversion CTA banner.',
        plannedSections: ['navbar', 'webinar_replay', 'product_offer', 'cta', 'footer'],
      },
      {
        id: 'vip-checkout',
        name: 'Sprint VIP & Cohort Checkout',
        slug: '/vip-checkout',
        type: 'checkout',
        goal: `Finalize VIP pass or full cohort enrollment (${ctx.pricePoint}).`,
        summary: 'Checkout form, risk-free guarantee FAQ, footer.',
        plannedSections: ['navbar', 'checkout_form', 'faq', 'footer'],
      },
    ];
  }

  if (presetId === 'b2b_case_study_booking') {
    return [
      {
        id: 'home',
        name: 'B2B Proof & Authority',
        slug: '/',
        type: 'landing',
        isPrimary: true,
        goal: `Lead with measurable client outcomes for ${ctx.targetAudience} and drive case-study views.`,
        summary: 'Executive hero, verified client proof right up front, system showcase, deliverables.',
        plannedSections: ['navbar', 'hero', 'testimonials', 'showcase', 'amenities', 'cta', 'footer'],
      },
      {
        id: 'case-study',
        name: '12-Min Case Study Briefing',
        slug: '/case-study',
        type: 'webinar_replay',
        goal: `Walk decision-makers through the exact ${ctx.coreOffer} architecture before applying.`,
        summary: 'Case-study video theater, mechanism breakdown, call application CTA.',
        plannedSections: ['navbar', 'webinar_replay', 'showcase', 'cta', 'footer'],
      },
      {
        id: 'apply',
        name: 'Strategy Call Application',
        slug: '/apply',
        type: 'optin',
        goal: `Qualify executive buyers before booking a strategy session for ${ctx.coreOffer}.`,
        summary: 'Application form, common buyer questions, footer.',
        plannedSections: ['navbar', 'optin_form', 'faq', 'footer'],
      },
      {
        id: 'call-confirmed',
        name: 'Strategy Call Confirmed',
        slug: '/call-confirmed',
        type: 'webinar_confirmation',
        goal: 'Confirm call slot with calendar invite and pre-call audit checklist.',
        summary: 'Confirmed calendar pass, pre-call preparation steps, footer.',
        plannedSections: ['navbar', 'webinar_confirmation', 'amenities', 'footer'],
      },
    ];
  }

  if (presetId === 'newsletter_playbook_monetizer') {
    return [
      {
        id: 'home',
        name: 'Playbook Newsletter Opt-In',
        slug: '/',
        type: 'optin',
        isPrimary: true,
        goal: `Grow owned subscriber audience among ${ctx.targetAudience} with Issue #1 playbook access.`,
        summary: 'Publication hero, subscriber opt-in card, issue deliverables, reader proof.',
        plannedSections: ['navbar', 'hero', 'optin_form', 'amenities', 'testimonials', 'footer'],
      },
      {
        id: 'welcome-offer',
        name: 'Subscriber Welcome Offer',
        slug: '/welcome-offer',
        type: 'product_sales',
        goal: `Convert brand-new subscribers into paid ${ctx.coreOffer} members (${ctx.pricePoint}).`,
        summary: 'Pro membership offer stack, archive preview, membership FAQ.',
        plannedSections: ['navbar', 'product_offer', 'showcase', 'faq', 'footer'],
      },
      {
        id: 'join',
        name: 'Pro Membership Checkout',
        slug: '/join',
        type: 'checkout',
        goal: `Complete paid newsletter & playbook membership checkout (${ctx.pricePoint}).`,
        summary: 'Checkout form, guarantee FAQ, footer.',
        plannedSections: ['navbar', 'checkout_form', 'faq', 'footer'],
      },
      {
        id: 'vault',
        name: 'Issue #1 & Archive Vault',
        slug: '/vault',
        type: 'thank_you',
        goal: 'Deliver Issue #1, full playbook archive, and Day-1 reading guide.',
        summary: 'Welcome vault hero, reading checklist, publication footer.',
        plannedSections: ['navbar', 'hero', 'amenities', 'footer'],
      },
    ];
  }

  return createDefaultFunnelPlan(ctx);
}

export interface PageThemePreset {
  id: string;
  label: string;
  fontFamily: string;
  bgColor: string;
  surfaceColor: string;
  textColor: string;
  mutedTextColor: string;
  accentColor: string;
  accentTextColor: string;
}

export const PAGE_THEME_PRESETS: PageThemePreset[] = [
  {
    id: 'obsidian_amber',
    label: 'Obsidian & Amber',
    fontFamily: '"Plus Jakarta Sans", sans-serif',
    bgColor: '#06080F',
    surfaceColor: '#0B0F1A',
    textColor: '#F8FAFC',
    mutedTextColor: '#94A3B8',
    accentColor: '#FBBF24',
    accentTextColor: '#090D16',
  },
  {
    id: 'swiss_ivory',
    label: 'Swiss Ivory & Ink',
    fontFamily: '"Instrument Serif", Georgia, serif',
    bgColor: '#FAF8F5',
    surfaceColor: '#FFFFFF',
    textColor: '#111827',
    mutedTextColor: '#4B5563',
    accentColor: '#0F172A',
    accentTextColor: '#FFFFFF',
  },
  {
    id: 'crisp_slate',
    label: 'Crisp White & Cobalt',
    fontFamily: '"DM Sans", sans-serif',
    bgColor: '#FFFFFF',
    surfaceColor: '#F8FAFC',
    textColor: '#0F172A',
    mutedTextColor: '#475569',
    accentColor: '#2563EB',
    accentTextColor: '#FFFFFF',
  },
  {
    id: 'midnight_emerald',
    label: 'Noir & Emerald',
    fontFamily: '"Space Grotesk", sans-serif',
    bgColor: '#09090B',
    surfaceColor: '#111318',
    textColor: '#F4F4F5',
    mutedTextColor: '#A1A1AA',
    accentColor: '#10B981',
    accentTextColor: '#052E16',
  },
];

export function applyThemePaletteToSections(
  sections: SectionData[],
  theme: PageThemePreset
): SectionData[] {
  const isLight = theme.bgColor.toUpperCase() === '#FFFFFF' || theme.bgColor.toUpperCase() === '#FAF8F5';
  return sections.map((sec) => {
    const isFooter = sec.type === 'footer';
    return {
      ...sec,
      bgColor: isFooter && !isLight ? '#040508' : theme.bgColor,
      surfaceColor: theme.surfaceColor,
      textColor: theme.textColor,
      mutedTextColor: theme.mutedTextColor,
      accentColor: theme.accentColor,
      accentTextColor: theme.accentTextColor,
      fontFamily: theme.fontFamily,
    };
  });
}

async function getAuthorizedJsonHeaders(): Promise<Record<string, string>> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in to run AI Page Architect generation.');
  }
  const token = await currentUser.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

function serializeContextForServer(ctx: CreativeDirectorContext) {
  return {
    projectId: ctx.projectId,
    businessName: ctx.businessName,
    industryNiche: ctx.industryNiche,
    tagline: ctx.tagline,
    targetAudience: ctx.targetAudience,
    coreOffer: ctx.coreOffer,
    valueProposition: ctx.valueProposition,
    positioning: ctx.positioning,
    painPoints: ctx.painPoints.slice(0, 6),
    differentiators: ctx.differentiators.slice(0, 6),
    pricePoint: ctx.pricePoint,
    brandTone: ctx.brandTone,
    primaryCta: ctx.primaryCta,
    guarantee: ctx.guarantee,
    cofounderDecisions: ctx.cofounderDecisions.slice(0, 6),
  };
}

async function waitForPageArchitectBackendReady(maxWaitMs = 15000): Promise<'ready' | 'auth_redirect' | 'timeout'> {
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
        const body = await healthRes.json().catch(() => null);
        if (body?.status === 'ok') return 'ready';
      } else {
        const txt = await healthRes.text().catch(() => '');
        if (/cookie check|__cookie_check|applet-auth-bridge|__aistudio_auth|_aistudio-iframe\.js|accounts\.google\.com|<title>\s*302 Found/i.test(txt)) {
          return 'auth_redirect';
        }
      }
    } catch {
      // Backend still restarting
    }
    await new Promise((resolve) => setTimeout(resolve, 1400));
  }
  return 'timeout';
}

async function postPageArchitectJson<T extends Record<string, any>>(
  endpoint: string,
  payload: unknown,
  fallbackError: string
): Promise<T> {
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const headers = await getAuthorizedJsonHeaders();
    let res: Response;
    try {
      res = await fetch(endpoint, {
        method: 'POST',
        redirect: 'manual',
        headers,
        body: JSON.stringify(payload),
      });
    } catch {
      if (attempt < maxAttempts) {
        const ready = await waitForPageArchitectBackendReady(15000);
        if (ready === 'auth_redirect') {
          throw new Error(
            'Your preview session expired or blocked cookies. Please reload this browser tab and try again.'
          );
        }
        if (ready === 'ready') continue;
      }
      throw new Error(
        'Could not reach the server. Please check your connection or reload the page and try again.'
      );
    }

    if (res.type === 'opaqueredirect' || (res.status >= 300 && res.status < 400)) {
      throw new Error(
        'Your preview session expired or blocked cookies. Please reload this browser tab and try again.'
      );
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
      if (/cookie check|__cookie_check|applet-auth-bridge|__aistudio_auth|_aistudio-iframe\.js|accounts\.google\.com|<title>\s*302 Found/i.test(trimmed)) {
        throw new Error(
          'Your preview session expired or blocked cookies. Please reload this browser tab and try again.'
        );
      }
      if (/<div\s+id=["']root["']\s*>/i.test(trimmed)) {
        throw new Error(
          'API route returned the app shell HTML instead of JSON. Please refresh the Dev preview or republish your Shared App URL.'
        );
      }
      if (attempt < maxAttempts) {
        const ready = await waitForPageArchitectBackendReady(15000);
        if (ready === 'auth_redirect') {
          throw new Error(
            'Your preview session expired or blocked cookies. Please reload this browser tab and try again.'
          );
        }
        if (ready === 'ready') continue;
      }
      throw new Error(
        `The server is restarting or timed out (HTTP ${res.status}). Please wait a few seconds and try again.`
      );
    }

    let data: any = {};
    if (trimmed) {
      try {
        data = JSON.parse(trimmed);
      } catch {
        throw new Error(`${fallbackError} (malformed response ${res.status}).`);
      }
    }

    if (!res.ok || !data?.success) {
      throw new Error(data?.message || data?.error || `${fallbackError} (${res.status}).`);
    }

    return data as T;
  }

  throw new Error(fallbackError);
}

export async function aiGeneratePageSections(params: {
  page: FunnelStep;
  allPages: FunnelStep[];
  context: CreativeDirectorContext;
  existingSections?: SectionData[];
  creativeBrief?: string;
}): Promise<{
  sections: SectionData[];
  seoTitle: string;
  seoDescription: string;
  remainingCredits?: number;
}> {
  const data = await postPageArchitectJson<any>(
    '/api/page-architect/generate-page',
    {
      context: serializeContextForServer(params.context),
      page: {
        id: params.page.id,
        name: params.page.name,
        slug: params.page.slug,
        type: params.page.type,
        goal: params.page.goal,
        summary: params.page.summary,
        plannedSections: params.page.plannedSections,
      },
      allPages: params.allPages.map((p) => ({
        id: p.id,
        name: p.name,
        slug: p.slug,
        type: p.type,
      })),
      existingSections: (params.existingSections || []).map((s) => ({
        id: s.id,
        type: s.type,
        name: s.name,
        locked: s.locked,
        headline: s.headline,
      })),
      creativeBrief: params.creativeBrief || '',
    },
    'AI page generation failed'
  );

  const baseSections = generatePageSectionsForStep(params.page, params.allPages, params.context);
  const aiList: any[] = Array.isArray(data.sections) ? data.sections : [];

  const merged: SectionData[] = baseSections.map((base, idx) => {
    const existing = params.existingSections?.[idx];
    if (existing?.locked) {
      return existing;
    }
    const aiMatch =
      aiList.find((item) => item.index === idx) ||
      aiList.find((item) => item.type === base.type) ||
      aiList[idx];

    if (!aiMatch) return existing ? { ...base, ...existing } : base;

    return {
      ...base,
      ...(existing
        ? {
            bgColor: existing.bgColor,
            surfaceColor: existing.surfaceColor,
            textColor: existing.textColor,
            mutedTextColor: existing.mutedTextColor,
            accentColor: existing.accentColor,
            accentTextColor: existing.accentTextColor,
            fontFamily: existing.fontFamily,
            layoutVariant: existing.layoutVariant,
            imageUrl: existing.imageUrl ?? base.imageUrl,
            bgImageUrl: existing.bgImageUrl ?? base.bgImageUrl,
            logoUrl: existing.logoUrl ?? base.logoUrl,
          }
        : {}),
      badge: aiMatch.badge || base.badge,
      headline: aiMatch.headline || base.headline,
      subheadline: aiMatch.subheadline || base.subheadline,
      primaryCtaText: aiMatch.primaryCtaText || base.primaryCtaText,
      secondaryCtaText: aiMatch.secondaryCtaText || base.secondaryCtaText,
      guaranteeText: aiMatch.guaranteeText || base.guaranteeText,
      visualTag: aiMatch.visualTag || base.visualTag,
      proofMetric: aiMatch.proofMetric || base.proofMetric,
      navLinks: Array.isArray(aiMatch.navLinks) && aiMatch.navLinks.length > 0 ? aiMatch.navLinks : base.navLinks,
      footerLinks:
        Array.isArray(aiMatch.footerLinks) && aiMatch.footerLinks.length > 0
          ? aiMatch.footerLinks
          : base.footerLinks,
      items: Array.isArray(aiMatch.items) && aiMatch.items.length > 0 ? aiMatch.items : base.items,
    };
  });

  return {
    sections: merged,
    seoTitle: data.seoTitle || `${params.context.businessName} — ${params.page.name}`,
    seoDescription: data.seoDescription || params.page.goal,
    remainingCredits: typeof data.remainingCredits === 'number' ? data.remainingCredits : undefined,
  };
}

export async function aiRegenerateSingleSection(params: {
  section: SectionData;
  page: FunnelStep;
  context: CreativeDirectorContext;
  prompt: string;
}): Promise<{
  section: SectionData;
  rationale?: string;
  remainingCredits?: number;
}> {
  const data = await postPageArchitectJson<any>(
    '/api/page-architect/regenerate-block',
    {
      context: serializeContextForServer(params.context),
      page: {
        id: params.page.id,
        name: params.page.name,
        slug: params.page.slug,
        type: params.page.type,
        goal: params.page.goal,
        summary: params.page.summary,
        plannedSections: params.page.plannedSections,
      },
      section: {
        id: params.section.id,
        type: params.section.type,
        name: params.section.name,
        locked: params.section.locked,
        badge: params.section.badge,
        headline: params.section.headline,
        subheadline: params.section.subheadline,
        primaryCtaText: params.section.primaryCtaText,
        secondaryCtaText: params.section.secondaryCtaText,
        guaranteeText: params.section.guaranteeText,
        items: params.section.items?.map((i) => ({
          title: i.title,
          description: i.description,
          badge: i.badge,
          price: i.price,
        })),
      },
      prompt: params.prompt,
    },
    'AI block regeneration failed'
  );

  const patch = data.patch || {};
  const nextSection: SectionData = {
    ...params.section,
    badge: patch.badge ?? params.section.badge,
    headline: patch.headline ?? params.section.headline,
    subheadline: patch.subheadline ?? params.section.subheadline,
    primaryCtaText: patch.primaryCtaText ?? params.section.primaryCtaText,
    secondaryCtaText: patch.secondaryCtaText ?? params.section.secondaryCtaText,
    guaranteeText: patch.guaranteeText ?? params.section.guaranteeText,
    visualTag: patch.visualTag ?? params.section.visualTag,
    proofMetric: patch.proofMetric ?? params.section.proofMetric,
    navLinks:
      Array.isArray(patch.navLinks) && patch.navLinks.length > 0
        ? patch.navLinks
        : params.section.navLinks,
    footerLinks:
      Array.isArray(patch.footerLinks) && patch.footerLinks.length > 0
        ? patch.footerLinks
        : params.section.footerLinks,
    items:
      Array.isArray(patch.items) && patch.items.length > 0
        ? patch.items
        : params.section.items,
  };

  return {
    section: nextSection,
    rationale: patch.rationale,
    remainingCredits: typeof data.remainingCredits === 'number' ? data.remainingCredits : undefined,
  };
}

export async function aiChatWithCreativeDirector(params: {
  page: FunnelStep;
  section?: SectionData | null;
  context: CreativeDirectorContext;
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
}): Promise<{
  assistantReply: string;
  updatedSection: SectionData | null;
  remainingCredits?: number;
}> {
  const data = await postPageArchitectJson<any>(
    '/api/page-architect/chat',
    {
      context: serializeContextForServer(params.context),
      page: {
        id: params.page.id,
        name: params.page.name,
        slug: params.page.slug,
        type: params.page.type,
        goal: params.page.goal,
        summary: params.page.summary,
        plannedSections: params.page.plannedSections,
      },
      section: params.section
        ? {
            id: params.section.id,
            type: params.section.type,
            name: params.section.name,
            locked: params.section.locked,
            badge: params.section.badge,
            headline: params.section.headline,
            subheadline: params.section.subheadline,
            primaryCtaText: params.section.primaryCtaText,
            secondaryCtaText: params.section.secondaryCtaText,
            guaranteeText: params.section.guaranteeText,
            items: params.section.items?.map((i) => ({
              title: i.title,
              description: i.description,
              badge: i.badge,
              price: i.price,
            })),
          }
        : undefined,
      message: params.message,
      history: params.history.slice(-8),
    },
    'AI Creative Director chat failed'
  );

  let updatedSection: SectionData | null = null;
  if (params.section && data.shouldApplyPatch && data.patch) {
    const p = data.patch;
    updatedSection = {
      ...params.section,
      badge: p.badge ?? params.section.badge,
      headline: p.headline ?? params.section.headline,
      subheadline: p.subheadline ?? params.section.subheadline,
      primaryCtaText: p.primaryCtaText ?? params.section.primaryCtaText,
      secondaryCtaText: p.secondaryCtaText ?? params.section.secondaryCtaText,
      guaranteeText: p.guaranteeText ?? params.section.guaranteeText,
      items: Array.isArray(p.items) && p.items.length > 0 ? p.items : params.section.items,
    };
  }

  return {
    assistantReply: data.assistantReply || 'Updated block.',
    updatedSection,
    remainingCredits: typeof data.remainingCredits === 'number' ? data.remainingCredits : undefined,
  };
}
