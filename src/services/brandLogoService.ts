import { auth } from '../firebase';
import { BusinessBlueprint, BusinessProfile } from '../types/business';
import { safeStorage } from '../utils/safeStorage';

export const BRAND_LOGO_CONCEPTS_STORAGE_KEY = 'novacontent_brand_logo_concepts';

export type LogoArchetype = 'iconic_mark' | 'monogram_emblem' | 'editorial_badge';
export type ColorStrategy = 'brand_palette' | 'refined_harmony' | 'monochrome_contrast';
export type LogoImageQuality = 'standard' | 'pro';

export interface BusinessFoundationLogoContext {
  businessName: string;
  industry: string;
  businessType: string;
  businessDescription: string;
  productsAndServices: string;
  targetAudience: string;
  valueProposition: string;
  competitiveAdvantage: string;
  brandPersonality: string;
  marketPositioning: string;
  painPoints: string[];
  tagline: string;
  location: string;
  websiteUrl: string;
  brandColors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
  };
  hasOnboardingFoundation: boolean;
}

export interface GeneratedLogoConcept {
  id: string;
  archetype: LogoArchetype;
  archetypeLabel: string;
  conceptName: string;
  taglineLockup: string;
  rationale: string;
  symbolismBreakdown: string;
  typographyStyle: string;
  surfacePreference: 'light' | 'dark';
  palette: {
    primary: string;
    secondary: string;
    accent: string;
    surfaceLight: string;
    surfaceDark: string;
  };
  svgIconMarkup: string;
  svgLockupLight: string;
  svgLockupDark: string;
  imageUrl: string | null;
  modelUsed: string;
}

export interface StoredLogoStudioSession {
  businessName: string;
  concepts: GeneratedLogoConcept[];
  activeConceptId: string | null;
  generatedAt: string;
}

export function extractBusinessFoundationForLogos(params: {
  blueprint: BusinessBlueprint | null;
  profile: BusinessProfile | null;
  userEmail?: string | null;
  overrides?: {
    businessName?: string;
    industry?: string;
    tagline?: string;
    brandColors?: {
      primary?: string;
      secondary?: string;
      accent?: string;
      background?: string;
    };
  };
}): BusinessFoundationLogoContext {
  const { blueprint, profile, userEmail, overrides } = params;

  let onboardingDraft: Record<string, any> | null = null;
  let foundationCard: any = null;

  try {
    const emailKey = userEmail || profile?.email || '';
    if (emailKey) {
      const draftRaw = safeStorage.getItem(`novacontent_onboarding_draft_${emailKey}`);
      if (draftRaw) onboardingDraft = JSON.parse(draftRaw);
    }

    const activeProjectId = safeStorage.getItem('novacontent_active_project_id') || 'proj_default';
    const rawConvs = safeStorage.getItem('novacontent_cofounder_conversations');
    if (rawConvs) {
      const convs = JSON.parse(rawConvs) as any[];
      const conv =
        convs.find((c) => c.projectId === activeProjectId && c.foundationCard) ||
        convs.find((c) => c.foundationCard);
      foundationCard = conv?.foundationCard || null;
    }
  } catch {
    // Keep safe defaults
  }

  const userProvided = profile?.userProvidedData || blueprint?.userProvidedData || {};

  const businessName =
    (overrides?.businessName && overrides.businessName !== 'My Brand' ? overrides.businessName : '') ||
    foundationCard?.businessOverview?.name ||
    userProvided.businessName ||
    blueprint?.businessName ||
    profile?.businessName ||
    onboardingDraft?.businessName ||
    overrides?.businessName ||
    'Nova Brand';

  const industry =
    (overrides?.industry && overrides.industry !== 'Digital Products & Services' ? overrides.industry : '') ||
    foundationCard?.businessOverview?.industry ||
    userProvided.industry ||
    blueprint?.niche ||
    profile?.industry ||
    onboardingDraft?.industry ||
    overrides?.industry ||
    'Modern Digital Business';

  const businessType =
    userProvided.businessType ||
    blueprint?.businessType ||
    profile?.businessType ||
    onboardingDraft?.businessType ||
    '';

  const businessDescription =
    foundationCard?.businessOverview?.elevatorPitch ||
    userProvided.businessDescription ||
    blueprint?.businessDescription ||
    profile?.businessDescription ||
    onboardingDraft?.businessDescription ||
    '';

  const rawProducts =
    userProvided.productsAndServices ||
    profile?.productsAndServices ||
    onboardingDraft?.productsAndServices ||
    blueprint?.coreOffer ||
    '';
  const productsAndServices = Array.isArray(rawProducts)
    ? rawProducts.filter(Boolean).join(', ')
    : String(rawProducts || '');

  const targetAudience =
    foundationCard?.targetMarket?.personaName ||
    userProvided.targetAudience ||
    profile?.foundationData?.icp ||
    blueprint?.targetAudience ||
    profile?.targetAudience ||
    onboardingDraft?.targetAudience ||
    'Growth-oriented decision makers';

  const valueProposition =
    (overrides?.tagline && overrides.tagline !== 'Describe your core offer and brand promise'
      ? overrides.tagline
      : '') ||
    foundationCard?.valueProposition?.coreUvp ||
    profile?.foundationData?.uvp ||
    userProvided.uniqueValueProposition ||
    blueprint?.valueProposition ||
    blueprint?.coreOffer ||
    onboardingDraft?.uniqueValueProposition ||
    '';

  const competitiveAdvantage =
    profile?.foundationData?.competitiveAdvantage ||
    userProvided.competitiveAdvantage ||
    blueprint?.competitiveAdvantage ||
    onboardingDraft?.competitiveAdvantage ||
    '';

  const brandPersonality =
    foundationCard?.brandPersonality?.tone ||
    profile?.foundationData?.brandPersonality ||
    userProvided.brandPersonality ||
    blueprint?.brandTone ||
    profile?.preferredTone ||
    onboardingDraft?.brandPersonality ||
    'Modern, authoritative, crisp, and trustworthy';

  const marketPositioning =
    profile?.foundationData?.marketPositioning ||
    userProvided.marketPositioning ||
    onboardingDraft?.marketPositioning ||
    '';

  const painPointsRaw = [
    ...(foundationCard?.targetMarket?.painPoints || []),
    ...(profile?.foundationData?.painPoints || []),
    ...(blueprint?.painPoints || []),
    ...(onboardingDraft?.customerPainPoints ? [onboardingDraft.customerPainPoints] : [])
  ]
    .map((p) => String(p || '').trim())
    .filter(Boolean);

  const tagline =
    (overrides?.tagline && overrides.tagline !== 'Describe your core offer and brand promise'
      ? overrides.tagline
      : '') ||
    foundationCard?.businessOverview?.tagline ||
    profile?.tagline ||
    '';

  const location = userProvided.location || profile?.location || onboardingDraft?.location || '';
  const websiteUrl = userProvided.websiteUrl || profile?.websiteUrl || onboardingDraft?.websiteUrl || '';

  const hasOnboardingFoundation = Boolean(
    profile?.onboardingCompleted ||
      blueprint?.onboardingCompleted ||
      foundationCard?.businessOverview?.name ||
      profile?.foundationData?.uvp ||
      (businessName && businessName !== 'My Brand')
  );

  return {
    businessName,
    industry,
    businessType,
    businessDescription,
    productsAndServices,
    targetAudience,
    valueProposition,
    competitiveAdvantage,
    brandPersonality,
    marketPositioning,
    painPoints: Array.from(new Set(painPointsRaw)).slice(0, 6),
    tagline,
    location,
    websiteUrl,
    brandColors: {
      primary: overrides?.brandColors?.primary || blueprint?.brandColors?.primary || '#1D4ED8',
      secondary: overrides?.brandColors?.secondary || blueprint?.brandColors?.secondary || '#111318',
      accent: overrides?.brandColors?.accent || blueprint?.brandColors?.accent || '#F59E0B',
      background: overrides?.brandColors?.background || blueprint?.brandColors?.background || '#FCFBF9'
    },
    hasOnboardingFoundation
  };
}

async function postAuthorizedLogoApi<T extends Record<string, any>>(
  endpoint: string,
  payload: unknown,
  fallbackError: string
): Promise<T> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in to generate AI Brand Logos.');
  }
  const token = await currentUser.getIdToken();

  const maxAttempts = 2;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    });

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const rawText = await res.text();
    const trimmed = rawText.trim();
    const looksLikeHtml =
      contentType.includes('text/html') ||
      trimmed.startsWith('<!doctype') ||
      trimmed.startsWith('<html');

    if (looksLikeHtml) {
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 1200));
        continue;
      }
      throw new Error('Server was restarting. Please retry logo generation.');
    }

    let data: any = {};
    if (trimmed) {
      try {
        data = JSON.parse(trimmed);
      } catch {
        throw new Error(`${fallbackError} (${res.status})`);
      }
    }

    if (!res.ok || !data?.success) {
      throw new Error(data?.message || data?.error || `${fallbackError} (${res.status})`);
    }

    return data as T;
  }

  throw new Error(fallbackError);
}

export async function aiGenerateThreeLogoConcepts(params: {
  foundation: BusinessFoundationLogoContext;
  styleDirection: string;
  colorStrategy: ColorStrategy;
  symbolMotif?: string;
  includeTagline: boolean;
  imageQuality: LogoImageQuality;
}): Promise<{
  concepts: GeneratedLogoConcept[];
  rasterCount: number;
  imageWarning?: string;
  remainingCredits?: number;
}> {
  const { hasOnboardingFoundation: _unused, ...foundationPayload } = params.foundation;
  const data = await postAuthorizedLogoApi<any>(
    '/api/brand/logos/generate',
    {
      foundation: foundationPayload,
      styleDirection: params.styleDirection,
      colorStrategy: params.colorStrategy,
      symbolMotif: params.symbolMotif || '',
      includeTagline: params.includeTagline,
      imageQuality: params.imageQuality
    },
    'AI Logo generation failed'
  );

  return {
    concepts: data.concepts || [],
    rasterCount: Number(data.rasterCount || 0),
    imageWarning: data.imageWarning,
    remainingCredits: typeof data.remainingCredits === 'number' ? data.remainingCredits : undefined
  };
}

export async function aiRegenerateSingleLogoConcept(params: {
  foundation: BusinessFoundationLogoContext;
  archetype: LogoArchetype;
  conceptIndex: number;
  styleDirection: string;
  colorStrategy: ColorStrategy;
  symbolMotif?: string;
  includeTagline: boolean;
  imageQuality: LogoImageQuality;
  previousConceptName?: string;
}): Promise<{
  concept: GeneratedLogoConcept;
  remainingCredits?: number;
}> {
  const { hasOnboardingFoundation: _unused, ...foundationPayload } = params.foundation;
  const data = await postAuthorizedLogoApi<any>(
    '/api/brand/logos/regenerate-one',
    {
      foundation: foundationPayload,
      archetype: params.archetype,
      conceptIndex: params.conceptIndex,
      styleDirection: params.styleDirection,
      colorStrategy: params.colorStrategy,
      symbolMotif: params.symbolMotif || '',
      includeTagline: params.includeTagline,
      imageQuality: params.imageQuality,
      previousConceptName: params.previousConceptName || ''
    },
    'Failed to regenerate logo concept'
  );

  return {
    concept: data.concept,
    remainingCredits: typeof data.remainingCredits === 'number' ? data.remainingCredits : undefined
  };
}

export function svgMarkupToDataUrl(svgMarkup: string): string {
  const bytes = new TextEncoder().encode(svgMarkup);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}

export function downloadLogoSvgFile(svgMarkup: string, fileNameSlug: string) {
  const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${fileNameSlug}.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function downloadLogoPngFile(
  concept: GeneratedLogoConcept,
  fileNameSlug: string,
  preferRaster = true
): Promise<void> {
  if (preferRaster && concept.imageUrl && concept.imageUrl.startsWith('data:image/')) {
    const a = document.createElement('a');
    a.href = concept.imageUrl;
    a.download = `${fileNameSlug}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return;
  }

  // Rasterize crisp vector SVG onto a 1024x1024 transparent PNG canvas
  const svgUrl = svgMarkupToDataUrl(concept.svgIconMarkup);
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Could not render SVG for PNG export.'));
    img.src = svgUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.drawImage(img, 0, 0, 1024, 1024);

  const pngUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = pngUrl;
  a.download = `${fileNameSlug}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function loadStoredLogoStudioSession(): StoredLogoStudioSession | null {
  try {
    const raw = safeStorage.getItem(BRAND_LOGO_CONCEPTS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.concepts) && parsed.concepts.length > 0) {
      return parsed as StoredLogoStudioSession;
    }
  } catch {}
  return null;
}

export function saveStoredLogoStudioSession(session: StoredLogoStudioSession) {
  try {
    safeStorage.setItem(BRAND_LOGO_CONCEPTS_STORAGE_KEY, JSON.stringify(session));
  } catch {}
}
