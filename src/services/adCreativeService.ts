import { auth } from '../firebase';
import { CreativeDirectorContext } from '../types/pageArchitect';
import { safeStorage } from '../utils/safeStorage';
import { fetchMyDomainsAndSites } from './domainService';

import saasCommandImg from '../assets/images/ad_saas_command_1795713169451.jpg';
import executiveBoardroomImg from '../assets/images/ad_executive_boardroom_1795713169902.jpg';
import luxuryProductImg from '../assets/images/ad_luxury_product_1795713170284.jpg';
import architecturalVillaImg from '../assets/images/ad_architectural_villa_1795713171811.jpg';
import keynoteWorkshopImg from '../assets/images/ad_keynote_workshop_1795713171687.jpg';
import paHeroImg from '../assets/images/pa_default_hero_1795658219331.jpg';
import paFeatureImg from '../assets/images/pa_default_feature_1795658219657.jpg';
import paLifestyleImg from '../assets/images/pa_default_lifestyle_1795658219762.jpg';

export type AdAspectRatio = '1:1' | '9:16' | '1.91:1' | '16:9' | '4:5' | '2:3';
export type AdStyleType =
  | 'full_bleed'
  | 'split_editorial'
  | 'minimal_authority'
  | 'metric_proof_card'
  | 'testimonial_spotlight'
  | 'diagonal_offer_burst'
  | 'comparison_before_after'
  | 'editorial_magazine_cover'
  | 'blueprint_3step_flow'
  | 'browser_mockup_spotlight';
export type CuratedPhotoCategory = 'saas' | 'agency' | 'ecommerce' | 'real_estate' | 'coaching';

export interface AdStyleTemplateMeta {
  id: AdStyleType;
  label: string;
  shortDesc: string;
}

export const AD_STYLE_TEMPLATES: AdStyleTemplateMeta[] = [
  {
    id: 'split_editorial',
    label: 'Split Editorial',
    shortDesc: 'Half canvas copy panel + structured photography',
  },
  {
    id: 'full_bleed',
    label: 'Bold Full-Bleed',
    shortDesc: 'Cinematic backdrop photo + high-contrast gradient scrim',
  },
  {
    id: 'minimal_authority',
    label: 'Minimal Authority',
    shortDesc: 'Executive ruled framing built for vertical & feed clarity',
  },
  {
    id: 'metric_proof_card',
    label: 'KPI Metric Proof',
    shortDesc: 'Focused outcome metric block + bulleted verification strip',
  },
  {
    id: 'testimonial_spotlight',
    label: 'Social Proof Spotlight',
    shortDesc: 'Quoted customer proof paired with framed media showcase',
  },
  {
    id: 'diagonal_offer_burst',
    label: 'Diagonal Offer Showcase',
    shortDesc: 'Angled geometric split frame with bold offer ribbon & CTA bar',
  },
  {
    id: 'comparison_before_after',
    label: 'Before vs. After Contrast',
    shortDesc: 'Side-by-side bottleneck vs. solution matrix with proof visual',
  },
  {
    id: 'editorial_magazine_cover',
    label: 'Editorial Magazine Cover',
    shortDesc: 'Print masthead framing, hairline perimeter & inset studio photo',
  },
  {
    id: 'blueprint_3step_flow',
    label: '3-Step Mechanism Card',
    shortDesc: 'Numbered 01-03 workflow blueprint with architectural grid',
  },
  {
    id: 'browser_mockup_spotlight',
    label: 'Product Frame Spotlight',
    shortDesc: 'Sleek browser/device frame highlighting platform or offer media',
  },
];

export interface CreativeConcept {
  id: string;
  title: string;
  subtitle: string;
  format: AdAspectRatio;
  formatLabel: string;
  styleType: AdStyleType;
  eyebrow: string;
  headline: string;
  subheadline: string;
  proofPoints: string[];
  ctaText: string;
  badgeText: string;
  bgImageUrl: string;
  scrimDarkness: number;
  photoCategory: CuratedPhotoCategory;
  primaryAdText: string;
  utmCampaignSlug: string;
  palette: {
    primary: string;
    accent: string;
    bg: string;
    text: string;
  };
  createdAt: string;
}

export interface SavedCreativeSession {
  id: string;
  projectId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  objective: string;
  visualDirection: string;
  concepts: CreativeConcept[];
  activeConceptId: string;
}

export interface AdFormatSpec {
  id: AdAspectRatio;
  label: string;
  placement: string;
  pixelDims: string;
  previewWidth: number;
  previewHeight: number;
  fileSlug: string;
}

export const AD_FORMAT_SPECS: Record<AdAspectRatio, AdFormatSpec> = {
  '1:1': {
    id: '1:1',
    label: 'Square Feed (1:1)',
    placement: 'Meta & LinkedIn Feed',
    pixelDims: '1080 × 1080 px',
    previewWidth: 440,
    previewHeight: 440,
    fileSlug: '1x1-feed-1080x1080',
  },
  '4:5': {
    id: '4:5',
    label: 'Portrait Feed (4:5)',
    placement: 'Instagram & Facebook Mobile',
    pixelDims: '1080 × 1350 px',
    previewWidth: 400,
    previewHeight: 500,
    fileSlug: '4x5-portrait-1080x1350',
  },
  '9:16': {
    id: '9:16',
    label: 'Stories & Reels (9:16)',
    placement: 'IG Stories, TikTok & Shorts',
    pixelDims: '1080 × 1920 px',
    previewWidth: 320,
    previewHeight: 568,
    fileSlug: '9x16-stories-1080x1920',
  },
  '1.91:1': {
    id: '1.91:1',
    label: 'Link Share (1.91:1)',
    placement: 'LinkedIn & Meta Link Ad',
    pixelDims: '1200 × 628 px',
    previewWidth: 540,
    previewHeight: 282,
    fileSlug: '1.91x1-link-1200x628',
  },
  '16:9': {
    id: '16:9',
    label: 'Landscape Display (16:9)',
    placement: 'YouTube & Display Header',
    pixelDims: '1280 × 720 px',
    previewWidth: 544,
    previewHeight: 306,
    fileSlug: '16x9-landscape-1280x720',
  },
  '2:3': {
    id: '2:3',
    label: 'Vertical Pin (2:3)',
    placement: 'Pinterest & Editorial Card',
    pixelDims: '1000 × 1500 px',
    previewWidth: 360,
    previewHeight: 540,
    fileSlug: '2x3-pin-1000x1500',
  },
};

export const BATCH_EXPORT_FORMATS: AdAspectRatio[] = ['1:1', '4:5', '9:16', '1.91:1', '16:9'];

export interface CuratedPhotoOption {
  id: string;
  title: string;
  url: string;
  category: CuratedPhotoCategory;
}

export const CURATED_PHOTO_CATEGORIES: Record<
  CuratedPhotoCategory,
  { label: string; photos: CuratedPhotoOption[] }
> = {
  saas: {
    label: 'SaaS & Tech Studio',
    photos: [
      { id: 'saas-cmd', title: 'Analytics Studio Desk', url: saasCommandImg, category: 'saas' },
      { id: 'saas-hero', title: 'Dark Product Stage', url: paHeroImg, category: 'saas' },
      { id: 'saas-feat', title: 'Workspace Interface', url: paFeatureImg, category: 'saas' },
    ],
  },
  agency: {
    label: 'Agency & Consulting',
    photos: [
      { id: 'ag-boardroom', title: 'Strategy Studio Table', url: executiveBoardroomImg, category: 'agency' },
      { id: 'ag-lifestyle', title: 'Founder Workspace', url: paLifestyleImg, category: 'agency' },
      { id: 'ag-cmd', title: 'Operator Workstation', url: saasCommandImg, category: 'agency' },
    ],
  },
  ecommerce: {
    label: 'Retail & Consumer Goods',
    photos: [
      { id: 'ecom-lux', title: 'Travertine Studio Product', url: luxuryProductImg, category: 'ecommerce' },
      { id: 'ecom-hero', title: 'Minimalist Showcase', url: paHeroImg, category: 'ecommerce' },
      { id: 'ecom-life', title: 'Lifestyle Context', url: paLifestyleImg, category: 'ecommerce' },
    ],
  },
  real_estate: {
    label: 'Architecture & Property',
    photos: [
      { id: 're-villa', title: 'Limestone Twilight Villa', url: architecturalVillaImg, category: 'real_estate' },
      { id: 're-studio', title: 'Architectural Interior', url: executiveBoardroomImg, category: 'real_estate' },
      { id: 're-feat', title: 'Modern Residence Line', url: paFeatureImg, category: 'real_estate' },
    ],
  },
  coaching: {
    label: 'Advisory & Workshops',
    photos: [
      { id: 'co-keynote', title: 'Executive Workshop Room', url: keynoteWorkshopImg, category: 'coaching' },
      { id: 'co-boardroom', title: 'Boardroom Advisory', url: executiveBoardroomImg, category: 'coaching' },
      { id: 'co-lifestyle', title: 'Private Session Studio', url: paLifestyleImg, category: 'coaching' },
    ],
  },
};

export const LOCAL_STOCK_GALLERY: CuratedPhotoOption[] = [
  { id: 'stock-saas', title: 'SaaS Analytics Desk', url: saasCommandImg, category: 'saas' },
  { id: 'stock-agency', title: 'Architectural Studio', url: executiveBoardroomImg, category: 'agency' },
  { id: 'stock-retail', title: 'Luxury Travertine Product', url: luxuryProductImg, category: 'ecommerce' },
  { id: 'stock-villa', title: 'Modern Villa Twilight', url: architecturalVillaImg, category: 'real_estate' },
  { id: 'stock-workshop', title: 'Executive Auditorium', url: keynoteWorkshopImg, category: 'coaching' },
  { id: 'stock-brand', title: 'Studio Hero Stage', url: paHeroImg, category: 'saas' },
];

export function pickPhotoForCategory(
  category: CuratedPhotoCategory,
  ctx?: CreativeDirectorContext | null,
  variantIndex = 0
): string {
  const catPhotos = CURATED_PHOTO_CATEGORIES[category]?.photos || CURATED_PHOTO_CATEGORIES.saas.photos;
  if (variantIndex === 0 && ctx?.brandAssets?.heroUrl && sanitizeSafeImageUrl(ctx.brandAssets.heroUrl)) {
    return ctx.brandAssets.heroUrl;
  }
  return catPhotos[variantIndex % catPhotos.length]?.url || saasCommandImg;
}

export function sanitizeSafeImageUrl(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/') ||
    /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(trimmed)
  ) {
    return trimmed;
  }
  return '';
}

export function inferPhotoCategory(industryNiche: string): CuratedPhotoCategory {
  const lower = (industryNiche || '').toLowerCase();
  if (lower.includes('real estate') || lower.includes('property') || lower.includes('architect')) {
    return 'real_estate';
  }
  if (lower.includes('ecom') || lower.includes('retail') || lower.includes('product') || lower.includes('fashion')) {
    return 'ecommerce';
  }
  if (lower.includes('coach') || lower.includes('educat') || lower.includes('academy') || lower.includes('course')) {
    return 'coaching';
  }
  if (lower.includes('agency') || lower.includes('consult') || lower.includes('studio') || lower.includes('service')) {
    return 'agency';
  }
  return 'saas';
}

export function buildDefaultConceptsFromContext(ctx: CreativeDirectorContext): CreativeConcept[] {
  const cat = inferPhotoCategory(ctx.industryNiche);
  const primary = ctx.colors.primary || '#2563EB';
  const accent = ctx.colors.secondary || '#10B981';
  const slugBase = ctx.businessName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'campaign';

  return [
    {
      id: 'concept-1',
      title: 'Direct Value & Outcome Split',
      subtitle: 'Clear mechanism hook tailored to buyer pain points',
      format: '1:1',
      formatLabel: AD_FORMAT_SPECS['1:1'].label,
      styleType: 'split_editorial',
      eyebrow: `${ctx.businessName.toUpperCase()} · ${ctx.industryNiche.toUpperCase()}`,
      headline: `${ctx.coreOffer} Built For ${ctx.targetAudience}`,
      subheadline: ctx.valueProposition || ctx.positioning,
      proofPoints: (ctx.differentiators || []).slice(0, 3),
      ctaText: ctx.primaryCta || 'Get Instant Access',
      badgeText: ctx.pricePoint || 'NEW RELEASE',
      bgImageUrl: pickPhotoForCategory(cat, ctx, 0),
      scrimDarkness: 74,
      photoCategory: cat,
      primaryAdText: `${ctx.businessName} helps ${ctx.targetAudience} replace manual bottlenecks with ${ctx.coreOffer}. Backed by ${ctx.guarantee}.`,
      utmCampaignSlug: `${slugBase}-direct-offer`,
      palette: {
        primary,
        accent,
        bg: '#090D16',
        text: '#FFFFFF',
      },
      createdAt: new Date().toISOString(),
    },
    {
      id: 'concept-2',
      title: 'Executive Authority Story',
      subtitle: 'Full-screen vertical hierarchy built for high tap-through rate',
      format: '9:16',
      formatLabel: AD_FORMAT_SPECS['9:16'].label,
      styleType: 'minimal_authority',
      eyebrow: ctx.industryNiche.toUpperCase(),
      headline: `Why ${ctx.targetAudience} Choose ${ctx.businessName}`,
      subheadline: ctx.painPoints[0]
        ? `Stop letting "${ctx.painPoints[0].toLowerCase()}" slow down execution.`
        : ctx.positioning,
      proofPoints: (ctx.differentiators || []).slice(0, 2),
      ctaText: ctx.primaryCta || 'See How It Works',
      badgeText: ctx.guarantee ? 'RISK-FREE GUARANTEE' : 'VERIFIED',
      bgImageUrl: pickPhotoForCategory(cat, ctx, 1),
      scrimDarkness: 78,
      photoCategory: cat,
      primaryAdText: `Tired of ${ctx.painPoints[0] || 'fragmented acquisition tools'}? Discover how ${ctx.businessName} streamlines execution for ${ctx.targetAudience}.`,
      utmCampaignSlug: `${slugBase}-authority-story`,
      palette: {
        primary: accent,
        accent: primary,
        bg: '#0B0F1A',
        text: '#FFFFFF',
      },
      createdAt: new Date().toISOString(),
    },
    {
      id: 'concept-3',
      title: 'Problem-to-Outcome Link Card',
      subtitle: 'Widescreen link preview engineered for LinkedIn & Meta traffic',
      format: '1.91:1',
      formatLabel: AD_FORMAT_SPECS['1.91:1'].label,
      styleType: 'full_bleed',
      eyebrow: 'PERFORMANCE BRIEFING',
      headline: `Eliminate ${ctx.painPoints[0]?.slice(0, 48) || 'Slow Manual Growth'}`,
      subheadline: `${ctx.coreOffer} — configured for ${ctx.targetAudience}.`,
      proofPoints: [(ctx.differentiators[0] || ctx.coreOffer), ctx.guarantee].filter(Boolean),
      ctaText: ctx.primaryCta || 'Explore Now',
      badgeText: ctx.pricePoint || 'FEATURED OFFER',
      bgImageUrl: pickPhotoForCategory(cat, ctx, 2),
      scrimDarkness: 76,
      photoCategory: cat,
      primaryAdText: `${ctx.positioning} Explore ${ctx.coreOffer} and launch with confidence.`,
      utmCampaignSlug: `${slugBase}-link-card`,
      palette: {
        primary,
        accent,
        bg: '#0F172A',
        text: '#FFFFFF',
      },
      createdAt: new Date().toISOString(),
    },
    {
      id: 'concept-4',
      title: 'KPI Outcome Proof Card',
      subtitle: 'Structured ROI card pairing measurable impact with core differentiators',
      format: '4:5',
      formatLabel: AD_FORMAT_SPECS['4:5'].label,
      styleType: 'metric_proof_card',
      eyebrow: `${ctx.businessName.toUpperCase()} · VERIFIED BENCHMARK`,
      headline: `${ctx.coreOffer} Without Manual Overhead`,
      subheadline: `Built for ${ctx.targetAudience} ready to cut wasted cycles and move core revenue metrics faster.`,
      proofPoints: [
        ...(ctx.differentiators || []).slice(0, 2),
        ctx.guarantee || 'Backed by clear SLA accountability',
      ].filter(Boolean),
      ctaText: ctx.primaryCta || 'Review Benchmark',
      badgeText: ctx.pricePoint || '3.4X ROI',
      bgImageUrl: pickPhotoForCategory(cat, ctx, 0),
      scrimDarkness: 78,
      photoCategory: cat,
      primaryAdText: `${ctx.businessName} gives ${ctx.targetAudience} a repeatable operating cadence for ${ctx.coreOffer}. ${ctx.guarantee ? `Covered by ${ctx.guarantee}.` : ''}`,
      utmCampaignSlug: `${slugBase}-metric-proof`,
      palette: {
        primary,
        accent,
        bg: '#090D16',
        text: '#FFFFFF',
      },
      createdAt: new Date().toISOString(),
    },
    {
      id: 'concept-5',
      title: 'Client Spotlight Showcase',
      subtitle: 'Customer validation paired with framed studio visual for warm retargeting',
      format: '1:1',
      formatLabel: AD_FORMAT_SPECS['1:1'].label,
      styleType: 'testimonial_spotlight',
      eyebrow: `CLIENT RESULT · ${ctx.industryNiche.toUpperCase()}`,
      headline: `"${ctx.businessName} transformed how our team delivers ${ctx.coreOffer}."`,
      subheadline: `${ctx.valueProposition || ctx.positioning} — Trusted by ${ctx.targetAudience}.`,
      proofPoints: (ctx.differentiators || []).slice(0, 2),
      ctaText: ctx.primaryCta || 'See Case Study',
      badgeText: '5.0 / 5 RATING',
      bgImageUrl: pickPhotoForCategory(cat, ctx, 1),
      scrimDarkness: 70,
      photoCategory: cat,
      primaryAdText: `See why teams in ${ctx.industryNiche} switch to ${ctx.businessName} for ${ctx.coreOffer}. Click to inspect the walkthrough.`,
      utmCampaignSlug: `${slugBase}-social-proof`,
      palette: {
        primary,
        accent,
        bg: '#0D1321',
        text: '#FFFFFF',
      },
      createdAt: new Date().toISOString(),
    },
    {
      id: 'concept-6',
      title: 'Diagonal Offer Showcase',
      subtitle: 'High-contrast angled visual split engineered to stop feed scrolling',
      format: '1:1',
      formatLabel: AD_FORMAT_SPECS['1:1'].label,
      styleType: 'diagonal_offer_burst',
      eyebrow: `LIMITED LAUNCH · ${ctx.businessName.toUpperCase()}`,
      headline: `${ctx.coreOffer} Ready Today`,
      subheadline: `${ctx.valueProposition || ctx.positioning} Built specifically for ${ctx.targetAudience}.`,
      proofPoints: (ctx.differentiators || []).slice(0, 3),
      ctaText: ctx.primaryCta || 'Claim Offer Now',
      badgeText: ctx.pricePoint || 'FAST DEPLOY',
      bgImageUrl: pickPhotoForCategory(cat, ctx, 2),
      scrimDarkness: 68,
      photoCategory: cat,
      primaryAdText: `Deploy ${ctx.coreOffer} with ${ctx.businessName} today (${ctx.pricePoint}). Backed by ${ctx.guarantee}.`,
      utmCampaignSlug: `${slugBase}-diagonal-offer`,
      palette: {
        primary: '#EA580C',
        accent,
        bg: '#0B0F17',
        text: '#FFFFFF',
      },
      createdAt: new Date().toISOString(),
    },
    {
      id: 'concept-7',
      title: 'Before vs. After Contrast',
      subtitle: 'Two-column comparison pitting old friction against your modern workflow',
      format: '4:5',
      formatLabel: AD_FORMAT_SPECS['4:5'].label,
      styleType: 'comparison_before_after',
      eyebrow: `${ctx.industryNiche.toUpperCase()} COMPARISON`,
      headline: `Stop Manual Guesswork. Switch to ${ctx.businessName}.`,
      subheadline: ctx.painPoints[0] || `Manual fragmented processes cost teams pipeline every week.`,
      proofPoints: [
        ...(ctx.differentiators || []).slice(0, 2),
        ctx.guarantee || 'Instant deployment with zero lock-in',
      ].filter(Boolean),
      ctaText: ctx.primaryCta || 'See the Difference',
      badgeText: 'OLD WAY VS. NEW WAY',
      bgImageUrl: pickPhotoForCategory(cat, ctx, 0),
      scrimDarkness: 74,
      photoCategory: cat,
      primaryAdText: `Why ${ctx.targetAudience} leave manual spreadsheets behind for ${ctx.businessName}: ${ctx.valueProposition}`,
      utmCampaignSlug: `${slugBase}-comparison`,
      palette: {
        primary: '#0284C7',
        accent: '#10B981',
        bg: '#0F172A',
        text: '#FFFFFF',
      },
      createdAt: new Date().toISOString(),
    },
    {
      id: 'concept-8',
      title: 'Editorial Magazine Cover',
      subtitle: 'Warm print-inspired editorial aesthetic crafted for authority positioning',
      format: '4:5',
      formatLabel: AD_FORMAT_SPECS['4:5'].label,
      styleType: 'editorial_magazine_cover',
      eyebrow: `EDITION NO. 01 · ${ctx.industryNiche.toUpperCase()}`,
      headline: `The New Standard for ${ctx.targetAudience}`,
      subheadline: ctx.positioning || `${ctx.businessName} delivers ${ctx.coreOffer} without agency friction.`,
      proofPoints: (ctx.differentiators || []).slice(0, 2),
      ctaText: ctx.primaryCta || 'Read Full Brief',
      badgeText: ctx.pricePoint || 'FEATURED ISSUE',
      bgImageUrl: pickPhotoForCategory(cat, ctx, 1),
      scrimDarkness: 55,
      photoCategory: cat,
      primaryAdText: `Featured briefing: how ${ctx.targetAudience} deploy ${ctx.coreOffer} in days instead of quarters.`,
      utmCampaignSlug: `${slugBase}-editorial-cover`,
      palette: {
        primary: '#047857',
        accent: '#0F172A',
        bg: '#FAF8F5',
        text: '#0F172A',
      },
      createdAt: new Date().toISOString(),
    },
    {
      id: 'concept-9',
      title: '3-Step Mechanism Blueprint',
      subtitle: 'Structured 01-03 execution card clarifying how buyers get outcomes fast',
      format: '1:1',
      formatLabel: AD_FORMAT_SPECS['1:1'].label,
      styleType: 'blueprint_3step_flow',
      eyebrow: `HOW ${ctx.businessName.toUpperCase()} WORKS`,
      headline: `3 Steps From Bottleneck to ${ctx.coreOffer}`,
      subheadline: `Designed specifically for ${ctx.targetAudience} who want predictable execution.`,
      proofPoints: [
        ctx.differentiators[0] || 'Audit core pipeline friction',
        ctx.differentiators[1] || 'Deploy conversion-ready architecture',
        ctx.differentiators[2] || 'Scale qualified demand predictably',
      ],
      ctaText: ctx.primaryCta || 'Start Step 01',
      badgeText: '3-STEP SYSTEM',
      bgImageUrl: pickPhotoForCategory(cat, ctx, 2),
      scrimDarkness: 76,
      photoCategory: cat,
      primaryAdText: `See the exact 3-step blueprint behind ${ctx.businessName} and launch ${ctx.coreOffer} without technical overhead.`,
      utmCampaignSlug: `${slugBase}-blueprint-flow`,
      palette: {
        primary: '#4F46E5',
        accent: '#06B6D4',
        bg: '#090D16',
        text: '#FFFFFF',
      },
      createdAt: new Date().toISOString(),
    },
    {
      id: 'concept-10',
      title: 'Product Frame Spotlight',
      subtitle: 'Clean browser window frame showcasing product visuals for SaaS & workshops',
      format: '1.91:1',
      formatLabel: AD_FORMAT_SPECS['1.91:1'].label,
      styleType: 'browser_mockup_spotlight',
      eyebrow: `${ctx.businessName.toUpperCase()} PLATFORM PREVIEW`,
      headline: `${ctx.coreOffer} in One Unified Workspace`,
      subheadline: ctx.valueProposition || `Built for ${ctx.targetAudience} at ${ctx.pricePoint}.`,
      proofPoints: (ctx.differentiators || []).slice(0, 2),
      ctaText: ctx.primaryCta || 'Launch Workspace',
      badgeText: ctx.pricePoint || 'LIVE PREVIEW',
      bgImageUrl: pickPhotoForCategory(cat, ctx, 0),
      scrimDarkness: 64,
      photoCategory: cat,
      primaryAdText: `Inspect ${ctx.businessName} live: built for ${ctx.targetAudience} to solve ${ctx.painPoints[0] || 'manual growth bottlenecks'}.`,
      utmCampaignSlug: `${slugBase}-browser-frame`,
      palette: {
        primary: '#0891B2',
        accent: '#1E293B',
        bg: '#0F172A',
        text: '#FFFFFF',
      },
      createdAt: new Date().toISOString(),
    },
  ];
}

function getStorageKey(projectId: string): string {
  return `novacontent_ad_creative_sessions_${projectId || 'proj_default'}`;
}

export function loadSavedCreativeSessions(projectId: string): SavedCreativeSession[] {
  try {
    const raw = safeStorage.getItem(getStorageKey(projectId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCreativeSessionToProject(
  projectId: string,
  session: SavedCreativeSession
): SavedCreativeSession[] {
  const existing = loadSavedCreativeSessions(projectId);
  const filtered = existing.filter((s) => s.id !== session.id);
  const next = [session, ...filtered].slice(0, 20);
  try {
    safeStorage.setItem(getStorageKey(projectId), JSON.stringify(next));
  } catch (err) {
    console.warn('Could not save ad creative session:', err);
  }
  return next;
}

export function deleteCreativeSessionFromProject(
  projectId: string,
  sessionId: string
): SavedCreativeSession[] {
  const existing = loadSavedCreativeSessions(projectId);
  const next = existing.filter((s) => s.id !== sessionId);
  try {
    safeStorage.setItem(getStorageKey(projectId), JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export async function resolveProjectPublishedUrl(projectId: string): Promise<string> {
  try {
    const { sites } = await fetchMyDomainsAndSites();
    const match =
      sites.find((s) => s.projectId === projectId && s.status === 'published') ||
      sites.find((s) => s.status === 'published') ||
      sites[0];
    if (match) {
      if (match.customDomain) {
        return `https://${match.customDomain.replace(/^https?:\/\//i, '')}`;
      }
      if (match.subdomainSlug) {
        return `${window.location.origin}/site/${match.subdomainSlug}`;
      }
    }
  } catch {
    // ignore fetch error when unauthenticated or offline
  }
  return `${window.location.origin}/site/${projectId || 'demo'}`;
}

export function buildUtmLink(
  baseUrl: string,
  utmCampaign: string,
  utmMedium = 'paid_social',
  utmContent = 'concept_1'
): string {
  try {
    const url = new URL(baseUrl);
    url.searchParams.set('utm_source', 'novacontent_ads');
    url.searchParams.set('utm_medium', utmMedium);
    url.searchParams.set('utm_campaign', utmCampaign || 'campaign');
    url.searchParams.set('utm_content', utmContent);
    return url.toString();
  } catch {
    const sep = baseUrl.includes('?') ? '&' : '?';
    return `${baseUrl}${sep}utm_source=novacontent_ads&utm_medium=${encodeURIComponent(utmMedium)}&utm_campaign=${encodeURIComponent(utmCampaign || 'campaign')}&utm_content=${encodeURIComponent(utmContent)}`;
  }
}

async function getAuthorizedHeaders(): Promise<Record<string, string>> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in to run AI Ad Creative generation.');
  }
  const token = await currentUser.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

function serializeContext(ctx: CreativeDirectorContext) {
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
    brandColors: {
      primary: ctx.colors.primary,
      secondary: ctx.colors.secondary,
      accent: ctx.colors.accent,
    },
  };
}

async function postAdCreativeJson<T extends Record<string, any>>(
  endpoint: string,
  payload: unknown,
  fallbackError: string
): Promise<T> {
  const headers = await getAuthorizedHeaders();
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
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
        throw new Error(`${fallbackError} (malformed response ${res.status}).`);
      }
    }

    if (!res.ok || !data?.success) {
      throw new Error(data?.message || data?.error || `${fallbackError} (${res.status}).`);
    }

    return data as T;
  }

  throw new Error(`${fallbackError}.`);
}

export async function aiGenerateAdConcepts(params: {
  context: CreativeDirectorContext;
  formatPlacement: string;
  preferredRatio: AdAspectRatio;
  objective: string;
  visualDirection: string;
  selectedAssetTags: string[];
  creativeBrief?: string;
  targetLandingUrl?: string;
}): Promise<{ concepts: CreativeConcept[]; remainingCredits?: number }> {
  const data = await postAdCreativeJson<any>(
    '/api/ad-creatives/generate',
    {
      context: serializeContext(params.context),
      formatPlacement: params.formatPlacement,
      preferredRatio: params.preferredRatio,
      objective: params.objective,
      visualDirection: params.visualDirection,
      selectedAssetTags: params.selectedAssetTags,
      creativeBrief: params.creativeBrief || '',
      targetLandingUrl: params.targetLandingUrl || '',
    },
    'AI generation failed'
  );

  const customDirectionTpl = AD_STYLE_TEMPLATES.find(
    (t) =>
      t.label.toLowerCase() === params.visualDirection.trim().toLowerCase() &&
      [
        'diagonal_offer_burst',
        'comparison_before_after',
        'editorial_magazine_cover',
        'blueprint_3step_flow',
        'browser_mockup_spotlight',
      ].includes(t.id)
  );

  const mapped: CreativeConcept[] = (data.concepts || []).map((c: any, idx: number) => {
    const category = (['saas', 'agency', 'ecommerce', 'real_estate', 'coaching'].includes(
      c.photoCategory
    )
      ? c.photoCategory
      : inferPhotoCategory(params.context.industryNiche)) as CuratedPhotoCategory;
    return {
      ...c,
      ...(idx === 0 && customDirectionTpl ? { styleType: customDirectionTpl.id } : {}),
      bgImageUrl: pickPhotoForCategory(category, params.context, idx),
    };
  });

  return {
    concepts: mapped,
    remainingCredits: typeof data.remainingCredits === 'number' ? data.remainingCredits : undefined,
  };
}

export async function aiTweakAdCreative(params: {
  context: CreativeDirectorContext;
  concept: CreativeConcept;
  prompt: string;
}): Promise<{
  explanation: string;
  updates: Partial<CreativeConcept>;
  remainingCredits?: number;
}> {
  const data = await postAdCreativeJson<any>(
    '/api/ad-creatives/tweak',
    {
      context: serializeContext(params.context),
      prompt: params.prompt,
      concept: {
        id: params.concept.id,
        title: params.concept.title,
        format: params.concept.format,
        styleType: params.concept.styleType,
        eyebrow: params.concept.eyebrow,
        headline: params.concept.headline,
        subheadline: params.concept.subheadline,
        proofPoints: params.concept.proofPoints,
        ctaText: params.concept.ctaText,
        badgeText: params.concept.badgeText,
        scrimDarkness: params.concept.scrimDarkness,
        primaryAdText: params.concept.primaryAdText,
        palette: params.concept.palette,
      },
    },
    'AI refinement failed'
  );

  return {
    explanation: data.explanation || 'Updated creative concept.',
    updates: data.updates || {},
    remainingCredits: typeof data.remainingCredits === 'number' ? data.remainingCredits : undefined,
  };
}
