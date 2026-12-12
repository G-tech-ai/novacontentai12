import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles,
  RefreshCw,
  Download,
  Copy,
  Check,
  Wand2,
  Palette,
  Layers,
  Sun,
  Moon,
  Grid,
  Maximize2,
  CheckCircle2,
  Sliders
} from 'lucide-react';
import { toast } from 'react-toastify';
import { cn } from '../../lib/utils';
import { useBrandContext } from '../../contexts/BrandContext';
import { useAuth } from '../../contexts/AuthContext';
import {
  aiGenerateThreeLogoConcepts,
  aiRegenerateSingleLogoConcept,
  ColorStrategy,
  downloadLogoPngFile,
  downloadLogoSvgFile,
  extractBusinessFoundationForLogos,
  GeneratedLogoConcept,
  loadStoredLogoStudioSession,
  LogoImageQuality,
  saveStoredLogoStudioSession,
  svgMarkupToDataUrl
} from '../../services/brandLogoService';

interface BrandLogoStudioSectionProps {
  isDark?: boolean;
  businessName: string;
  industryNiche: string;
  brandTagline: string;
  colorTokens: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    darkNeutral: string;
    lightNeutral: string;
  };
  onApplyPrimaryLogo: (payload: {
    logoUrl: string;
    svgMarkup: string;
    conceptName: string;
    palette?: { primary: string; secondary: string; accent: string };
    applyColors?: boolean;
  }) => void;
  onOpenLightbox: (url: string) => void;
  studioRef?: React.RefObject<HTMLDivElement | null>;
}

type ConceptPreviewMode = 'studio' | 'vector' | 'lockup' | 'mockup';
type SurfaceBackdrop = 'light' | 'dark' | 'checker';

const STYLE_DIRECTIONS = [
  { value: 'auto', label: 'Auto (Match Business Foundation)' },
  { value: 'Minimalist & Geometric', label: 'Minimalist & Geometric' },
  { value: 'Luxury Editorial & Crest', label: 'Luxury Editorial & Crest' },
  { value: 'Modern Tech & SaaS Emblem', label: 'Modern Tech & SaaS Emblem' },
  { value: 'Bold Monogram & Shield', label: 'Bold Monogram & Shield' },
  { value: 'Organic & Human-Centric', label: 'Organic & Human-Centric' }
];

export const BrandLogoStudioSection: React.FC<BrandLogoStudioSectionProps> = ({
  isDark = false,
  businessName,
  industryNiche,
  brandTagline,
  colorTokens,
  onApplyPrimaryLogo,
  onOpenLightbox,
  studioRef
}) => {
  const { blueprint, profile } = useBrandContext();
  const { user, syncCreditsBalance, openAuthModal } = useAuth();

  const [styleDirection, setStyleDirection] = useState<string>('auto');
  const [colorStrategy, setColorStrategy] = useState<ColorStrategy>('brand_palette');
  const [imageQuality, setImageQuality] = useState<LogoImageQuality>('standard');
  const [symbolMotif, setSymbolMotif] = useState<string>('');
  const [includeTagline, setIncludeTagline] = useState<boolean>(true);

  const [concepts, setConcepts] = useState<GeneratedLogoConcept[]>(() => {
    const stored = loadStoredLogoStudioSession();
    return stored?.concepts || [];
  });
  const [activeConceptId, setActiveConceptId] = useState<string | null>(() => {
    const stored = loadStoredLogoStudioSession();
    return stored?.activeConceptId || null;
  });

  const [isGeneratingAll, setIsGeneratingAll] = useState(false);
  const [regeneratingConceptId, setRegeneratingConceptId] = useState<string | null>(null);
  const [previewModes, setPreviewModes] = useState<Record<string, ConceptPreviewMode>>({});
  const [surfaceBackdrop, setSurfaceBackdrop] = useState<SurfaceBackdrop>('light');

  const foundation = useMemo(
    () =>
      extractBusinessFoundationForLogos({
        blueprint,
        profile,
        userEmail: user?.email,
        overrides: {
          businessName,
          industry: industryNiche,
          tagline: brandTagline,
          brandColors: {
            primary: colorTokens.primary,
            secondary: colorTokens.secondary,
            accent: colorTokens.accent,
            background: colorTokens.background
          }
        }
      }),
    [blueprint, profile, user?.email, businessName, industryNiche, brandTagline, colorTokens]
  );

  useEffect(() => {
    if (concepts.length > 0) {
      saveStoredLogoStudioSession({
        businessName: foundation.businessName,
        concepts,
        activeConceptId,
        generatedAt: new Date().toISOString()
      });
    }
  }, [concepts, activeConceptId, foundation.businessName]);

  const getModeForConcept = (concept: GeneratedLogoConcept): ConceptPreviewMode => {
    const chosen = previewModes[concept.id];
    if (chosen) return chosen;
    return concept.imageUrl ? 'studio' : 'vector';
  };

  const handleGenerateAllThree = async () => {
    if (!user) {
      openAuthModal('signin');
      toast.info('Sign in to generate AI Logo Concepts with Gemini.');
      return;
    }

    setIsGeneratingAll(true);
    try {
      const res = await aiGenerateThreeLogoConcepts({
        foundation,
        styleDirection,
        colorStrategy,
        symbolMotif: symbolMotif.trim(),
        includeTagline,
        imageQuality
      });

      setConcepts(res.concepts);
      setPreviewModes({});
      if (typeof res.remainingCredits === 'number') {
        syncCreditsBalance(res.remainingCredits);
      }

      if (res.imageWarning && res.rasterCount === 0) {
        toast.success('3 distinct Gemini vector logo concepts generated! (Raster preview skipped by API quota; crisp SVGs & PNG export ready.)');
      } else {
        toast.success(`3 distinct AI logo concepts generated for ${foundation.businessName}!`);
      }
    } catch (err: any) {
      toast.error(err?.message || 'Failed to generate AI logo concepts.');
    } finally {
      setIsGeneratingAll(false);
    }
  };

  const handleRegenerateSingle = async (concept: GeneratedLogoConcept, idx: number) => {
    if (!user) {
      openAuthModal('signin');
      return;
    }

    setRegeneratingConceptId(concept.id);
    try {
      const res = await aiRegenerateSingleLogoConcept({
        foundation,
        archetype: concept.archetype,
        conceptIndex: idx,
        styleDirection,
        colorStrategy,
        symbolMotif: symbolMotif.trim(),
        includeTagline,
        imageQuality,
        previousConceptName: concept.conceptName
      });

      setConcepts((prev) => prev.map((c, i) => (i === idx ? res.concept : c)));
      if (typeof res.remainingCredits === 'number') {
        syncCreditsBalance(res.remainingCredits);
      }
      toast.success(`Refreshed "${res.concept.conceptName}"!`);
    } catch (err: any) {
      toast.error(err?.message || 'Could not regenerate logo concept.');
    } finally {
      setRegeneratingConceptId(null);
    }
  };

  const handleApplyConcept = (concept: GeneratedLogoConcept, applyPalette = false) => {
    const mode = getModeForConcept(concept);
    const chosenLogoUrl =
      mode === 'lockup'
        ? svgMarkupToDataUrl(surfaceBackdrop === 'dark' ? concept.svgLockupDark : concept.svgLockupLight)
        : mode === 'studio' && concept.imageUrl
        ? concept.imageUrl
        : svgMarkupToDataUrl(concept.svgIconMarkup);

    setActiveConceptId(concept.id);
    onApplyPrimaryLogo({
      logoUrl: chosenLogoUrl,
      svgMarkup: concept.svgIconMarkup,
      conceptName: concept.conceptName,
      palette: concept.palette,
      applyColors: applyPalette
    });
  };

  const slugify = (text: string) =>
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'brand-logo';

  return (
    <div
      ref={studioRef}
      className={cn(
        'p-6 sm:p-7 rounded-3xl border shadow-xs space-y-6 transition-colors',
        isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#E8E4DC]'
      )}
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={cn('font-semibold tracking-tight flex items-center gap-1.5', isDark ? 'text-[#FF9B35]' : 'text-[#F36D78]')}>
              <Sparkles size={13} />
              AI Brand Identity Generator · Gemini Engine
            </span>
            <span aria-hidden="true" className="text-zinc-400">·</span>
            <span className={cn('font-medium', isDark ? 'text-emerald-400' : 'text-emerald-700')}>
              {foundation.hasOnboardingFoundation ? 'Business Foundation Synced' : 'Using Live Brand Profile'}
            </span>
          </div>

          <h2 className={cn('text-xl sm:text-2xl font-bold tracking-tight', isDark ? 'text-white' : 'text-[#17191D]')}>
            AI Logo Studio — 3 Distinct Brand Concepts
          </h2>
          <p className={cn('text-xs sm:text-sm max-w-3xl leading-relaxed', isDark ? 'text-zinc-400' : 'text-[#52545A]')}>
            Architects three distinct, agency-grade logo directions (Iconic Symbol, Monogram Crest, and Editorial Emblem) directly from <strong className={isDark ? 'text-zinc-200' : 'text-[#17191D]'}>{foundation.businessName}</strong>&apos;s Business Foundation questionnaire.
          </p>
        </div>

        <button
          onClick={handleGenerateAllThree}
          disabled={isGeneratingAll}
          className={cn(
            'flex items-center justify-center gap-2 px-5 py-3 rounded-full text-xs font-semibold shadow-sm transition-all cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0',
            isDark ? 'bg-white hover:bg-zinc-200 text-[#17191D]' : 'bg-[#17191D] hover:bg-[#262930] text-white'
          )}
        >
          <Sparkles size={14} className={cn('text-[#FF9B35]', isGeneratingAll && 'animate-spin')} />
          <span>{isGeneratingAll ? 'Crafting 3 Logo Concepts...' : concepts.length > 0 ? 'Regenerate All 3 Concepts · 5 Credits' : 'Generate 3 AI Logo Concepts · 5 Credits'}</span>
        </button>
      </div>

      {/* Business Foundation Context Strip (read-only snapshot) */}
      <div
        className={cn(
          'p-4 rounded-2xl border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3',
          isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]'
        )}
      >
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#777A80] block">Brand &amp; Industry</span>
          <p className={cn('text-xs font-semibold truncate mt-0.5', isDark ? 'text-zinc-100' : 'text-[#17191D]')}>
            {foundation.businessName} · {foundation.industry}
          </p>
        </div>
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#777A80] block">Target Audience (ICP)</span>
          <p className={cn('text-xs font-semibold truncate mt-0.5', isDark ? 'text-zinc-200' : 'text-[#17191D]')}>
            {foundation.targetAudience}
          </p>
        </div>
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#777A80] block">Brand Personality</span>
          <p className={cn('text-xs font-semibold truncate mt-0.5', isDark ? 'text-zinc-200' : 'text-[#17191D]')}>
            {foundation.brandPersonality}
          </p>
        </div>
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#777A80] block">Value Proposition</span>
          <p className={cn('text-xs font-semibold truncate mt-0.5', isDark ? 'text-zinc-200' : 'text-[#17191D]')}>
            {foundation.valueProposition || foundation.productsAndServices || 'High-impact brand positioning'}
          </p>
        </div>
      </div>

      {/* Studio Creative Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <div className="space-y-1">
          <label className={cn('text-[11px] font-semibold flex items-center gap-1', isDark ? 'text-zinc-400' : 'text-[#52545A]')}>
            <Sliders size={11} />
            Visual Direction
          </label>
          <select
            value={styleDirection}
            onChange={(e) => setStyleDirection(e.target.value)}
            className={cn(
              'w-full px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer focus:outline-none',
              isDark ? 'bg-zinc-950 border-zinc-800 text-white' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
            )}
          >
            {STYLE_DIRECTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className={cn('text-[11px] font-semibold flex items-center gap-1', isDark ? 'text-zinc-400' : 'text-[#52545A]')}>
            <Palette size={11} />
            Color Strategy
          </label>
          <select
            value={colorStrategy}
            onChange={(e) => setColorStrategy(e.target.value as ColorStrategy)}
            className={cn(
              'w-full px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer focus:outline-none',
              isDark ? 'bg-zinc-950 border-zinc-800 text-white' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
            )}
          >
            <option value="brand_palette">Anchor to Brand Kit Palette</option>
            <option value="refined_harmony">Evolve Fresh Studio Harmony</option>
            <option value="monochrome_contrast">Editorial Monochrome + Accent</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className={cn('text-[11px] font-semibold flex items-center gap-1', isDark ? 'text-zinc-400' : 'text-[#52545A]')}>
            <Wand2 size={11} />
            Gemini Artwork Engine
          </label>
          <select
            value={imageQuality}
            onChange={(e) => setImageQuality(e.target.value as LogoImageQuality)}
            className={cn(
              'w-full px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer focus:outline-none',
              isDark ? 'bg-zinc-950 border-zinc-800 text-white' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
            )}
          >
            <option value="standard">Gemini 3.1 Flash Image + Vector</option>
            <option value="pro">Gemini Nano Banana 2.1 + Vector</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className={cn('text-[11px] font-semibold', isDark ? 'text-zinc-400' : 'text-[#52545A]')}>
            Optional Motif / Symbol
          </label>
          <input
            type="text"
            value={symbolMotif}
            onChange={(e) => setSymbolMotif(e.target.value)}
            placeholder="e.g. compass, prism, leaf..."
            className={cn(
              'w-full px-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#FF9B35]/20 focus:border-[#FF9B35]',
              isDark ? 'bg-zinc-950 border-zinc-800 text-white placeholder-zinc-600' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
            )}
          />
        </div>

        <div className="flex items-center justify-between gap-2 pb-1">
          <label className={cn('flex items-center gap-2 text-xs font-semibold cursor-pointer select-none', isDark ? 'text-zinc-300' : 'text-[#17191D]')}>
            <input
              type="checkbox"
              checked={includeTagline}
              onChange={(e) => setIncludeTagline(e.target.checked)}
              className="rounded accent-[#FF9B35] w-4 h-4 cursor-pointer"
            />
            <span>Tagline in Lockup</span>
          </label>

          {/* Preview Canvas Backdrop Switcher */}
          <div className={cn('flex items-center gap-1 p-1 rounded-full border', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]')}>
            <button
              type="button"
              onClick={() => setSurfaceBackdrop('light')}
              title="Light canvas preview"
              className={cn(
                'p-1.5 rounded-full cursor-pointer transition-colors',
                surfaceBackdrop === 'light'
                  ? 'bg-white text-[#17191D] shadow-xs'
                  : 'text-zinc-400 hover:text-zinc-200'
              )}
            >
              <Sun size={12} />
            </button>
            <button
              type="button"
              onClick={() => setSurfaceBackdrop('dark')}
              title="Dark canvas preview"
              className={cn(
                'p-1.5 rounded-full cursor-pointer transition-colors',
                surfaceBackdrop === 'dark'
                  ? 'bg-[#17191D] text-white shadow-xs'
                  : 'text-zinc-400 hover:text-zinc-600'
              )}
            >
              <Moon size={12} />
            </button>
            <button
              type="button"
              onClick={() => setSurfaceBackdrop('checker')}
              title="Transparent grid preview"
              className={cn(
                'p-1.5 rounded-full cursor-pointer transition-colors',
                surfaceBackdrop === 'checker'
                  ? 'bg-[#FF9B35] text-white shadow-xs'
                  : 'text-zinc-400 hover:text-zinc-600'
              )}
            >
              <Grid size={12} />
            </button>
          </div>
        </div>
      </div>

      {/* Loading Skeleton when Generating 3 Concepts */}
      {isGeneratingAll && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className={cn(
                'p-5 rounded-3xl border animate-pulse space-y-4',
                isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]'
              )}
            >
              <div className="flex justify-between items-center">
                <div className="h-4 w-32 rounded bg-zinc-700/30" />
                <div className="h-4 w-20 rounded bg-zinc-700/30" />
              </div>
              <div className="w-full aspect-square rounded-2xl bg-zinc-700/20 flex items-center justify-center">
                <Sparkles size={24} className="text-[#FF9B35] animate-spin" />
              </div>
              <div className="h-3 w-full rounded bg-zinc-700/30" />
              <div className="h-3 w-3/4 rounded bg-zinc-700/20" />
            </div>
          ))}
        </div>
      )}

      {/* 3 Concept Cards */}
      {!isGeneratingAll && concepts.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {concepts.map((concept, idx) => {
            const mode = getModeForConcept(concept);
            const isSelected = activeConceptId === concept.id;
            const isRegenOne = regeneratingConceptId === concept.id;
            const conceptSlug = slugify(`${foundation.businessName}-${concept.conceptName}`);

            const canvasClasses =
              surfaceBackdrop === 'dark'
                ? 'bg-[#0B0F17] border-zinc-800'
                : surfaceBackdrop === 'checker'
                ? 'bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:14px_14px] bg-white border-[#E8E4DC]'
                : 'bg-[#FFFFFF] border-[#E8E4DC]';

            return (
              <div
                key={concept.id}
                className={cn(
                  'p-5 rounded-3xl border flex flex-col justify-between space-y-4 transition-all',
                  isSelected
                    ? 'border-[#FF9B35] ring-2 ring-[#FF9B35]/20'
                    : isDark
                    ? 'bg-zinc-950 border-zinc-800'
                    : 'bg-[#F8F7F4] border-[#E8E4DC]'
                )}
              >
                <div className="space-y-3.5">
                  {/* Concept Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold">
                        <span className="text-[#FF9B35] font-mono">CONCEPT 0{idx + 1}</span>
                        <span className="text-zinc-400">·</span>
                        <span className={isDark ? 'text-zinc-400' : 'text-[#52545A]'}>{concept.archetypeLabel}</span>
                      </div>
                      <h3 className={cn('text-base font-bold truncate mt-0.5', isDark ? 'text-white' : 'text-[#17191D]')}>
                        {concept.conceptName}
                      </h3>
                    </div>

                    {isSelected && (
                      <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-500 shrink-0">
                        <CheckCircle2 size={14} />
                        Active
                      </span>
                    )}
                  </div>

                  {/* Preview Mode Tabs */}
                  <div
                    className={cn(
                      'grid grid-cols-4 gap-1 p-1 rounded-full border text-[11px] font-semibold',
                      isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#E8E4DC]'
                    )}
                  >
                    {[
                      { id: 'studio', label: concept.imageUrl ? 'AI Render' : 'Artwork' },
                      { id: 'vector', label: 'Vector SVG' },
                      { id: 'lockup', label: 'Lockup' },
                      { id: 'mockup', label: 'Mockup' }
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() =>
                          setPreviewModes((prev) => ({
                            ...prev,
                            [concept.id]: tab.id as ConceptPreviewMode
                          }))
                        }
                        className={cn(
                          'py-1 rounded-full transition-all cursor-pointer whitespace-nowrap',
                          mode === tab.id
                            ? isDark
                              ? 'bg-white text-[#17191D] shadow-xs'
                              : 'bg-[#17191D] text-white shadow-xs'
                            : isDark
                            ? 'text-zinc-400 hover:text-white'
                            : 'text-[#52545A] hover:text-[#17191D]'
                        )}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {/* Main Preview Canvas */}
                  <div
                    className={cn(
                      'w-full aspect-square rounded-2xl border relative overflow-hidden flex items-center justify-center p-4 group',
                      canvasClasses
                    )}
                  >
                    {isRegenOne ? (
                      <div className="flex flex-col items-center gap-2 text-center">
                        <Sparkles size={22} className="text-[#FF9B35] animate-spin" />
                        <span className="text-xs font-semibold text-zinc-400">Re-crafting concept...</span>
                      </div>
                    ) : mode === 'studio' && concept.imageUrl ? (
                      <>
                        <img
                          src={concept.imageUrl}
                          alt={concept.conceptName}
                          className="w-full h-full object-contain rounded-xl"
                        />
                        <button
                          type="button"
                          onClick={() => onOpenLightbox(concept.imageUrl!)}
                          className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/55 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                          title="Inspect full-screen"
                        >
                          <Maximize2 size={14} />
                        </button>
                      </>
                    ) : mode === 'lockup' ? (
                      <div
                        className="w-full flex items-center justify-center"
                        dangerouslySetInnerHTML={{
                          __html: surfaceBackdrop === 'dark' ? concept.svgLockupDark : concept.svgLockupLight
                        }}
                      />
                    ) : mode === 'mockup' ? (
                      <div className="w-full h-full flex flex-col justify-between gap-2.5 p-1">
                        {/* Website Header Mockup */}
                        <div
                          className={cn(
                            'rounded-xl border px-3 py-2.5 flex items-center justify-between',
                            surfaceBackdrop === 'dark' ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
                          )}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <div
                              className="w-6 h-6 shrink-0"
                              dangerouslySetInnerHTML={{ __html: concept.svgIconMarkup }}
                            />
                            <span className="text-xs font-bold truncate">{foundation.businessName}</span>
                          </div>
                          <span
                            className="px-2.5 py-1 rounded-full text-[9px] font-bold text-white shrink-0"
                            style={{ backgroundColor: concept.palette.primary }}
                          >
                            Get Started
                          </span>
                        </div>

                        {/* App Icon & Social Avatar Row */}
                        <div className="grid grid-cols-2 gap-2.5 flex-1">
                          <div
                            className="rounded-2xl flex flex-col items-center justify-center gap-1.5 p-3 border border-black/5"
                            style={{ backgroundColor: concept.palette.surfaceDark }}
                          >
                            <div
                              className="w-14 h-14 rounded-2xl overflow-hidden shadow-md bg-white/5 p-1.5"
                              dangerouslySetInnerHTML={{ __html: concept.svgIconMarkup }}
                            />
                            <span className="text-[10px] font-semibold text-zinc-300">App Icon</span>
                          </div>
                          <div
                            className="rounded-2xl flex flex-col items-center justify-center gap-1.5 p-3 border border-black/10"
                            style={{ backgroundColor: concept.palette.surfaceLight }}
                          >
                            <div
                              className="w-14 h-14 rounded-full overflow-hidden shadow-sm bg-white p-1.5 border border-black/10"
                              dangerouslySetInnerHTML={{ __html: concept.svgIconMarkup }}
                            />
                            <span className="text-[10px] font-semibold text-[#52545A]">Social Avatar</span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div
                        className="w-4/5 h-4/5 flex items-center justify-center transition-transform duration-300 group-hover:scale-105"
                        dangerouslySetInnerHTML={{ __html: concept.svgIconMarkup }}
                      />
                    )}
                  </div>

                  {/* Rationale & Symbolism */}
                  <div className="space-y-1.5">
                    <p className={cn('text-xs leading-relaxed', isDark ? 'text-zinc-300' : 'text-[#17191D]')}>
                      {concept.rationale}
                    </p>
                    <p className={cn('text-[11px] leading-relaxed', isDark ? 'text-zinc-400' : 'text-[#52545A]')}>
                      <strong className={isDark ? 'text-zinc-300' : 'text-[#17191D]'}>Symbolism:</strong> {concept.symbolismBreakdown}
                    </p>
                  </div>

                  {/* Palette + Typography Info */}
                  <div className={cn('flex items-center justify-between gap-2 pt-1 text-[11px]', isDark ? 'text-zinc-400' : 'text-[#52545A]')}>
                    <div className="flex items-center gap-1.5">
                      {[concept.palette.primary, concept.palette.secondary, concept.palette.accent].map((hex, hIdx) => (
                        <span
                          key={hIdx}
                          title={hex}
                          className="w-4 h-4 rounded-md border border-black/15 shadow-2xs"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                      <span className="font-mono text-[10px]">{concept.palette.primary}</span>
                    </div>
                    <span className="truncate font-medium">{concept.typographyStyle}</span>
                  </div>
                </div>

                {/* Actions Footer */}
                <div className={cn('pt-3 border-t space-y-2', isDark ? 'border-zinc-800' : 'border-[#E8E4DC]')}>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleApplyConcept(concept, false)}
                      className={cn(
                        'flex-1 py-2 px-3 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-xs',
                        isSelected
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                          : isDark
                          ? 'bg-white text-[#17191D] hover:bg-zinc-200'
                          : 'bg-[#17191D] text-white hover:bg-[#262930]'
                      )}
                    >
                      <Check size={13} />
                      <span>{isSelected ? 'Applied as Primary' : 'Use Primary Logo'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleApplyConcept(concept, true)}
                      title="Apply both Logo & Concept Colors to Brand Kit"
                      className={cn(
                        'px-3 py-2 rounded-full border text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap',
                        isDark
                          ? 'border-zinc-700 text-zinc-200 hover:bg-zinc-800'
                          : 'border-[#E8E4DC] bg-white text-[#17191D] hover:bg-[#F2EFE9]'
                      )}
                    >
                      + Colors
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-1 text-[11px]">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          downloadLogoSvgFile(
                            mode === 'lockup'
                              ? surfaceBackdrop === 'dark'
                                ? concept.svgLockupDark
                                : concept.svgLockupLight
                              : concept.svgIconMarkup,
                            `${conceptSlug}${mode === 'lockup' ? '-lockup' : ''}`
                          );
                          toast.success('SVG logo downloaded!');
                        }}
                        className={cn(
                          'flex items-center gap-1 px-2.5 py-1 rounded-full font-semibold cursor-pointer transition-colors',
                          isDark ? 'text-zinc-300 hover:bg-zinc-800' : 'text-[#52545A] hover:bg-white'
                        )}
                      >
                        <Download size={11} />
                        <span>SVG</span>
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await downloadLogoPngFile(concept, conceptSlug, Boolean(concept.imageUrl));
                            toast.success('High-res PNG downloaded!');
                          } catch (err: any) {
                            toast.error(err?.message || 'PNG export failed.');
                          }
                        }}
                        className={cn(
                          'flex items-center gap-1 px-2.5 py-1 rounded-full font-semibold cursor-pointer transition-colors',
                          isDark ? 'text-zinc-300 hover:bg-zinc-800' : 'text-[#52545A] hover:bg-white'
                        )}
                      >
                        <Download size={11} />
                        <span>PNG</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(concept.svgIconMarkup);
                          toast.success('Vector SVG copied!');
                        }}
                        className={cn(
                          'flex items-center gap-1 px-2 py-1 rounded-full font-semibold cursor-pointer transition-colors',
                          isDark ? 'text-zinc-300 hover:bg-zinc-800' : 'text-[#52545A] hover:bg-white'
                        )}
                        title="Copy SVG code"
                      >
                        <Copy size={11} />
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={isRegenOne}
                      onClick={() => handleRegenerateSingle(concept, idx)}
                      className={cn(
                        'flex items-center gap-1 px-2.5 py-1 rounded-full font-semibold cursor-pointer transition-colors disabled:opacity-50',
                        isDark ? 'text-zinc-300 hover:text-white hover:bg-zinc-800' : 'text-[#52545A] hover:text-[#17191D] hover:bg-white'
                      )}
                    >
                      <RefreshCw size={11} className={isRegenOne ? 'animate-spin' : ''} />
                      <span>Redo (2 Cr)</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Initial Empty State Preview of the 3 Archetypes */}
      {!isGeneratingAll && concepts.length === 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              num: '01',
              title: 'Iconic Symbol Mark',
              desc: `Custom geometric metaphor engineered for ${foundation.industry} clarity at any resolution.`
            },
            {
              num: '02',
              title: 'Architectural Monogram Crest',
              desc: `Interlocking "${foundation.businessName.slice(0, 2).toUpperCase()}" letterform badge built for high-trust authority.`
            },
            {
              num: '03',
              title: 'Editorial Wordmark & Emblem',
              desc: `Balanced modern seal paired with Light/Dark lockups tailored to your target audience.`
            }
          ].map((item) => (
            <div
              key={item.num}
              className={cn(
                'p-5 rounded-2xl border border-dashed flex flex-col justify-between space-y-2',
                isDark ? 'bg-zinc-950/60 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]'
              )}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold text-[#FF9B35]">CONCEPT {item.num}</span>
                <Layers size={14} className="text-[#777A80]" />
              </div>
              <div className="space-y-1 pt-1">
                <h3 className={cn('text-sm font-bold', isDark ? 'text-white' : 'text-[#17191D]')}>{item.title}</h3>
                <p className={cn('text-xs leading-relaxed', isDark ? 'text-zinc-400' : 'text-[#52545A]')}>{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
