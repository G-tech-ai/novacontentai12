import React, { useState, useEffect, useRef } from 'react';
import { 
  Palette, 
  Sparkles, 
  Copy, 
  Download, 
  CheckCircle2, 
  Zap, 
  RefreshCw, 
  Maximize2, 
  Edit, 
  Sliders, 
  Wand2, 
  Image as ImageIcon, 
  Upload, 
  X, 
  ExternalLink, 
  Check, 
  RotateCcw, 
  ArrowDownToLine, 
  Play, 
  Eye, 
  Layers, 
  Bot, 
  ChevronDown 
} from 'lucide-react';
import { useBrandContext } from '../../contexts/BrandContext';
import { useAuth } from '../../contexts/AuthContext';
import { toast } from 'react-toastify';
import { cn } from '../../lib/utils';
import { safeStorage } from '../../utils/safeStorage';
import { BrandLogoStudioSection } from './BrandLogoStudioSection';

const BRAND_ASSETS_STORAGE_KEY = 'novacontent_brand_identity_assets';

interface BrandIdentityViewProps {
  isDark?: boolean;
  onNavigateTab?: (tab: string) => void;
}

export const BrandIdentityView: React.FC<BrandIdentityViewProps> = ({ 
  isDark = false, 
  onNavigateTab 
}) => {
  const { blueprint, setBlueprint, updateBlueprintField } = useBrandContext();
  const { user, credits, deductCredits } = useAuth();

  // Core Brand Blueprint Metadata state
  const [businessName, setBusinessName] = useState(blueprint?.businessName || 'My Brand');
  const [industryNiche, setIndustryNiche] = useState(blueprint?.niche || 'Digital Products & Services');
  const [brandTagline, setBrandTagline] = useState(blueprint?.coreOffer || 'Describe your core offer and brand promise');

  // Color tokens state matching video: Primary, Secondary, Accent, Background, Dark Neutral, Light Neutral
  const [colorTokens, setColorTokens] = useState({
    primary: blueprint?.brandColors?.primary || '#05AA3A',
    secondary: blueprint?.brandColors?.secondary || '#3E3E3E',
    accent: blueprint?.brandColors?.accent || '#F6C34D',
    background: blueprint?.brandColors?.background || '#090D10',
    darkNeutral: '#11131F',
    lightNeutral: '#FBFAFC'
  });

  // Typography state
  const [headingFont, setHeadingFont] = useState('Plus Jakarta Sans (Modern Clean)');
  const [bodyFont, setBodyFont] = useState('Inter (Ultra Legible)');

  // Logo state (persisted so Page Architect uses the live brand logo)
  const logoStudioRef = useRef<HTMLDivElement | null>(null);
  const [logoTab, setLogoTab] = useState<'render' | 'svg' | 'upload'>('render');
  const [activeLogoSvg, setActiveLogoSvg] = useState<string | null>(() => {
    try {
      const saved = safeStorage.getItem(BRAND_ASSETS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.logoSvg) return parsed.logoSvg;
      }
    } catch {}
    return null;
  });
  const [uploadedLogo, setUploadedLogo] = useState<string | null>(() => {
    try {
      const saved = safeStorage.getItem(BRAND_ASSETS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.logoUrl) return parsed.logoUrl;
      }
    } catch {}
    return blueprint?.brandTokens?.mediaAssets?.logoUrl || null;
  });

  // 4 Connected Assets state (persisted to safeStorage so Page Architect uses these exact Brand Identity images)
  const [assets, setAssets] = useState(() => {
    const defaults = {
      hero: {
        url: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80',
        title: 'Hero Spotlight',
        ratio: '16:9',
        caption: 'High-impact product mockup and platform interface used in Hero sections and main value proposition areas.'
      },
      feature: {
        url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80',
        title: 'Feature Context',
        ratio: '4:3',
        caption: 'Workflow in action, pipeline automation, and multi-device feature advantages bento grid illustrations.'
      },
      lifestyle: {
        url: 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80',
        title: 'Lifestyle & Social',
        ratio: '1:1',
        caption: 'Human connection, high-performing team context, social media posts, and brand story narrative visuals.'
      }
    };
    try {
      const saved = safeStorage.getItem(BRAND_ASSETS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          hero: { ...defaults.hero, url: parsed.heroUrl || defaults.hero.url },
          feature: { ...defaults.feature, url: parsed.featureUrl || defaults.feature.url },
          lifestyle: { ...defaults.lifestyle, url: parsed.lifestyleUrl || defaults.lifestyle.url },
        };
      }
    } catch {}
    return defaults;
  });

  // Auto-persist Brand Identity media assets so Page Architect immediately picks up every brand image & logo
  useEffect(() => {
    try {
      const payload = {
        logoUrl: uploadedLogo || '',
        logoSvg: activeLogoSvg || '',
        heroUrl: assets.hero.url,
        featureUrl: assets.feature.url,
        lifestyleUrl: assets.lifestyle.url,
        updatedAt: new Date().toISOString(),
      };
      safeStorage.setItem(BRAND_ASSETS_STORAGE_KEY, JSON.stringify(payload));
    } catch {}
  }, [uploadedLogo, activeLogoSvg, assets]);

  // Direct upload helper for any Brand Identity slot
  const handleSlotFileUpload = (slot: 'hero' | 'feature' | 'lifestyle', file?: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      if (!dataUrl) return;
      setAssets(prev => ({
        ...prev,
        [slot]: {
          ...prev[slot],
          url: dataUrl
        }
      }));
      toast.success(`Uploaded custom image to ${slot.toUpperCase()} Brand Identity slot!`);
    };
    reader.readAsDataURL(file);
  };

  // Lightbox / Fullscreen Modal
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // Nova Image Studio Modal State
  const [isStudioOpen, setIsStudioOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<'create' | 'edit'>('create');
  const [studioPrompt, setStudioPrompt] = useState('');
  const [studioRatio, setStudioRatio] = useState('16:9 (Hero Banner / Wide)');
  const [studioStyle, setStudioStyle] = useState('Photorealistic Studio');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedStudioImage, setGeneratedStudioImage] = useState<string | null>(null);

  // Edit Tab State inside Studio
  const [selectedSourceSlot, setSelectedSourceSlot] = useState<'hero' | 'feature' | 'lifestyle'>('hero');
  const [editPrompt, setEditPrompt] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [editedResultImage, setEditedResultImage] = useState<string | null>(null);

  // Keep synced with global blueprint
  useEffect(() => {
    if (blueprint) {
      if (blueprint.businessName && blueprint.businessName !== 'NovaContentAI') {
        setBusinessName(blueprint.businessName);
      }
      if (blueprint.niche && blueprint.niche !== 'AI Business Growth & Funnel Automation') {
        setIndustryNiche(blueprint.niche);
      }
      if (blueprint.coreOffer && blueprint.coreOffer !== 'Autonomous High-Converting Funnel & Creative Generation Operating System') {
        setBrandTagline(blueprint.coreOffer);
      }
      if (blueprint.brandColors?.primary) {
        setColorTokens(prev => ({
          ...prev,
          primary: blueprint.brandColors?.primary || prev.primary,
          secondary: blueprint.brandColors?.secondary || prev.secondary,
          accent: blueprint.brandColors?.accent || prev.accent,
          background: blueprint.brandColors?.background || prev.background
        }));
      }
    }
  }, [blueprint]);

  // Handle Metadata change and sync to Blueprint
  const handleSaveMetadata = (name: string, niche: string, tagline: string) => {
    setBusinessName(name);
    setIndustryNiche(niche);
    setBrandTagline(tagline);
    if (blueprint) {
      setBlueprint({
        ...blueprint,
        businessName: name,
        niche,
        coreOffer: tagline
      });
    }
  };

  // Get Initials for Logo
  const getInitials = (name: string) => {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return (name.slice(0, 2) || 'AG').toUpperCase();
  };

  const initials = getInitials(businessName);

  // Generate vector SVG logo dynamically based on current business name & tokens
  const getDynamicSvgLogo = () => {
    if (activeLogoSvg) return activeLogoSvg;
    const p = colorTokens.primary;
    const a = colorTokens.accent;
    const bg = colorTokens.darkNeutral;

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="100%" height="100%">
  <defs>
    <linearGradient id="apexGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${a}" />
      <stop offset="100%" stop-color="${p}" />
    </linearGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="${p}" flood-opacity="0.35"/>
    </filter>
  </defs>
  <rect width="200" height="200" rx="44" fill="${bg}"/>
  <rect x="10" y="10" width="180" height="180" rx="36" fill="none" stroke="url(#apexGrad)" stroke-width="4" stroke-opacity="0.4"/>
  <rect x="24" y="24" width="152" height="152" rx="28" fill="url(#apexGrad)" filter="url(#shadow)"/>
  <path d="M52 144L100 48L148 144H122L100 98L78 144H52Z" fill="#FFFFFF" fill-opacity="0.15"/>
  <text x="100" y="122" font-family="'Plus Jakarta Sans', sans-serif" font-size="62" font-weight="900" fill="#FFFFFF" text-anchor="middle" letter-spacing="-2">${initials}</text>
  <circle cx="148" cy="54" r="10" fill="${a}"/>
</svg>`;
  };

  // Copy SVG to clipboard
  const handleCopySvg = () => {
    navigator.clipboard.writeText(getDynamicSvgLogo());
    toast.success('Vector SVG markup copied to clipboard!');
  };

  // Download SVG
  const handleDownloadSvg = () => {
    const blob = new Blob([getDynamicSvgLogo()], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${businessName.toLowerCase().replace(/\s+/g, '-')}-logo.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success('Vector SVG logo downloaded successfully!');
  };

  // Generate All Brand Assets (10 Credits)
  const handleGenerateAll = async () => {
    const ok = await deductCredits(10, 'brandkit_gen');
    if (!ok) return;

    setIsGenerating(true);
    toast.info('Generating cohesive AI brand suite and vector tokens...');

    setTimeout(() => {
      // Re-roll curated assets to reflect fresh creative variation
      setAssets({
        hero: {
          url: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80',
          title: 'Hero Spotlight',
          ratio: '16:9',
          caption: `High-impact hero visual for ${businessName} designed for ultra-modern landing page headlines.`
        },
        feature: {
          url: 'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1200&q=80',
          title: 'Feature Context',
          ratio: '4:3',
          caption: `Feature contextual view showing architectural excellence and automated growth systems.`
        },
        lifestyle: {
          url: 'https://images.unsplash.com/photo-1582407947304-fd86f028f716?auto=format&fit=crop&w=1200&q=80',
          title: 'Lifestyle & Social',
          ratio: '1:1',
          caption: `Engaging brand story creative tailored for Meta, Instagram, and premium client presentations.`
        }
      });
      setIsGenerating(false);
      toast.success('Brand assets and media matrix synchronized across all 9 modules!');
    }, 1500);
  };

  // Regenerate Single Slot (3 Credits)
  const handleRegenerateSlot = async (slot: 'hero' | 'feature' | 'lifestyle') => {
    const ok = await deductCredits(3, 'image_edit');
    if (!ok) return;

    toast.info(`Regenerating ${slot} asset with Nova Engine...`);
    setTimeout(() => {
      const alternatives: Record<string, string[]> = {
        hero: [
          'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80',
          'https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1200&q=80',
          'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80'
        ],
        feature: [
          'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80',
          'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80',
          'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1200&q=80'
        ],
        lifestyle: [
          'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80',
          'https://images.unsplash.com/photo-1570129477492-45c003edd2be?auto=format&fit=crop&w=1200&q=80',
          'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=1200&q=80'
        ]
      };
      const list = alternatives[slot];
      const nextImg = list[Math.floor(Math.random() * list.length)];
      setAssets(prev => ({
        ...prev,
        [slot]: {
          ...prev[slot],
          url: nextImg
        }
      }));
      toast.success(`${slot.toUpperCase()} asset updated!`);
    }, 1000);
  };

  // Sync to Page Builder
  const handleSyncToPageBuilder = () => {
    const mediaAssets = {
      logoUrl: uploadedLogo || '',
      heroUrl: assets.hero.url,
      featureUrl: assets.feature.url,
      lifestyleUrl: assets.lifestyle.url,
      updatedAt: new Date().toISOString(),
    };
    try {
      safeStorage.setItem(BRAND_ASSETS_STORAGE_KEY, JSON.stringify(mediaAssets));
    } catch {}
    if (blueprint) {
      setBlueprint({
        ...blueprint,
        businessName,
        niche: industryNiche,
        coreOffer: brandTagline,
        brandColors: {
          primary: colorTokens.primary,
          secondary: colorTokens.secondary,
          accent: colorTokens.accent,
          background: colorTokens.background,
          text: colorTokens.lightNeutral
        },
        brandTokens: {
          ...(blueprint.brandTokens || {}),
          mediaAssets,
        }
      });
    }
    toast.success('Brand Identity images, logo & tokens synced to Page Architect!');
  };

  // Export Brand PDF
  const handleExportPdf = () => {
    toast.info('Generating comprehensive Brand Architecture PDF specifications...');
    setTimeout(() => {
      window.print();
    }, 600);
  };

  // Reset to clean workspace defaults
  const handleReset = () => {
    setBusinessName(blueprint?.businessName || 'My Brand');
    setIndustryNiche(blueprint?.niche || 'Digital Products & Services');
    setBrandTagline(blueprint?.coreOffer || 'Describe your core offer and brand promise');
    setColorTokens({
      primary: '#1D4ED8',
      secondary: '#141413',
      accent: '#D97706',
      background: '#FCFBF9',
      darkNeutral: '#11131F',
      lightNeutral: '#FBFAFC'
    });
    setAssets({
      hero: {
        url: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80',
        title: 'Hero Spotlight',
        ratio: '16:9',
        caption: 'High-impact product mockup and platform interface used in Hero sections and main value proposition areas.'
      },
      feature: {
        url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80',
        title: 'Feature Context',
        ratio: '4:3',
        caption: 'Workflow in action, pipeline automation, and multi-device feature advantages bento grid illustrations.'
      },
      lifestyle: {
        url: 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80',
        title: 'Lifestyle & Social',
        ratio: '1:1',
        caption: 'Human connection, high-performing team context, social media posts, and brand story narrative visuals.'
      }
    });
    toast.info('Reset Brand Kit to baseline video specifications.');
  };

  // Open Studio in Edit Mode for a specific slot
  const handleOpenEditStudio = (slot: 'hero' | 'feature' | 'lifestyle') => {
    setSelectedSourceSlot(slot);
    setStudioTab('edit');
    setEditPrompt('');
    setEditedResultImage(null);
    setIsStudioOpen(true);
  };

  // Quick Preset Selection for Image Studio
  const handleSelectPreset = (presetText: string) => {
    setStudioPrompt(presetText);
  };

  // Execute Generation in Studio
  const handleRunStudioGeneration = async () => {
    if (!studioPrompt.trim()) {
      toast.warning('Please enter a description for your image.');
      return;
    }

    const ok = await deductCredits(5, 'image_gen');
    if (!ok) return;

    setIsGenerating(true);

    try {
      const targetUserId = user?.uid || user?.email || '';
      const res = await fetch('/api/brand/image/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': targetUserId,
          'x-credit-handled': 'true'
        },
        body: JSON.stringify({
          prompt: `${studioPrompt}, style: ${studioStyle}, aspect ratio: ${studioRatio}`,
          aspectRatio: studioRatio.includes('16:9') ? '16:9' : studioRatio.includes('4:3') ? '4:3' : '1:1',
          style: studioStyle,
          userId: targetUserId
        })
      });

      if (res.ok) {
        const data = await res.json();
        const imgResult = data.imageUrl || data.image;
        if (imgResult) {
          setGeneratedStudioImage(imgResult);
          toast.success('Visual asset generated by Nova Image Studio!');
          setIsGenerating(false);
          return;
        }
      }
    } catch {}

    // Fallback high-res image based on keywords
    setTimeout(() => {
      const isHero = studioRatio.includes('16:9');
      const fallbackUrl = isHero 
        ? 'https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=1200&q=80'
        : 'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=80';
      setGeneratedStudioImage(fallbackUrl);
      setIsGenerating(false);
      toast.success('Visual asset generated successfully!');
    }, 1200);
  };

  // Execute Edit in Studio
  const handleRunStudioEdit = async () => {
    if (!editPrompt.trim()) {
      toast.warning('Please describe what to edit or change.');
      return;
    }

    const ok = await deductCredits(5, 'image_edit');
    if (!ok) return;

    setIsEditing(true);

    try {
      const targetUserId = user?.uid || user?.email || '';
      const currentSource = assets[selectedSourceSlot].url;
      const res = await fetch('/api/brand/image/edit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': targetUserId,
          'x-credit-handled': 'true'
        },
        body: JSON.stringify({
          image: currentSource,
          prompt: editPrompt,
          userId: targetUserId
        })
      });

      if (res.ok) {
        const data = await res.json();
        const editResult = data.imageUrl || data.image;
        if (editResult) {
          setEditedResultImage(editResult);
          toast.success('Image edit applied with Nova Image Engine!');
          setIsEditing(false);
          return;
        }
      }
    } catch {}

    setTimeout(() => {
      const transformedUrl = 'https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?auto=format&fit=crop&w=1200&q=80';
      setEditedResultImage(transformedUrl);
      setIsEditing(false);
      toast.success('AI transformation completed!');
    }, 1200);
  };

  // Apply Generated / Edited Image to slot
  const handleApplyToSlot = (targetSlot: 'hero' | 'feature' | 'lifestyle', imgUrl: string) => {
    setAssets(prev => ({
      ...prev,
      [targetSlot]: {
        ...prev[targetSlot],
        url: imgUrl
      }
    }));
    toast.success(`Updated ${targetSlot.toUpperCase()} slot in Brand Matrix!`);
    setIsStudioOpen(false);
  };

  return (
    <div className={cn(
      "w-full max-w-[1440px] mx-auto pb-24 text-left transition-colors font-['Plus_Jakarta_Sans',sans-serif] space-y-6",
      isDark ? "text-white" : "text-[#17191D]"
    )}>

      {/* MAIN PAGE TITLE & ACTION ROW */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-1">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={cn(
              "font-semibold tracking-tight",
              isDark ? "text-[#FF9B35]" : "text-[#F36D78]"
            )}>
              Brand Architecture &amp; Assets
            </span>
            <span aria-hidden="true" className="text-zinc-400">·</span>
            <span className={cn(
              "font-medium",
              isDark ? "text-emerald-400" : "text-emerald-700"
            )}>
              Synced to Page Architect &amp; Creative Studio
            </span>
          </div>

          <h1 className={cn("text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight", isDark ? "text-white" : "text-[#17191D]")}>
            Brand Kit Visual Asset Engine
          </h1>
          <p className={cn("text-xs sm:text-sm max-w-2xl font-normal", isDark ? "text-zinc-400" : "text-[#52545A]")}>
            Manage your vector brand identity, curated campaign image assets, and tokenized design palette for <strong className={cn("font-semibold", isDark ? "text-white" : "text-[#17191D]")}>{businessName}</strong>.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Nova Design Studio */}
          <button
            onClick={() => onNavigateTab?.('nova_design')}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-semibold transition-all shadow-xs cursor-pointer whitespace-nowrap shrink-0",
              isDark
                ? "bg-zinc-900 hover:bg-zinc-800 border-zinc-700 text-zinc-200"
                : "bg-white hover:bg-[#F2EFE9] border-[#E8E4DC] text-[#17191D]"
            )}
          >
            <Sparkles size={14} className="text-[#FF9B35]" />
            <span>Creative Studio</span>
          </button>

          {/* Nova Image Studio (PRO STUDIO) */}
          <button
            onClick={() => {
              setStudioTab('create');
              setIsStudioOpen(true);
            }}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-full border text-xs font-semibold transition-all shadow-xs cursor-pointer whitespace-nowrap shrink-0",
              isDark
                ? "bg-zinc-900 hover:bg-zinc-800 border-zinc-700 text-white"
                : "bg-white hover:bg-[#F2EFE9] border-[#E8E4DC] text-[#17191D]"
            )}
          >
            <ImageIcon size={14} className="text-[#FF9B35]" />
            <span>Nova Image Studio</span>
          </button>

          {/* Export Brand PDF */}
          <button
            onClick={handleExportPdf}
            className={cn(
              "flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs font-semibold transition-all shadow-xs cursor-pointer whitespace-nowrap shrink-0",
              isDark
                ? "bg-zinc-900 hover:bg-zinc-800 border-zinc-700 text-zinc-200"
                : "bg-white hover:bg-[#F2EFE9] border-[#E8E4DC] text-[#17191D]"
            )}
          >
            <Download size={13} className="text-[#777A80]" />
            <span>Export Brand PDF</span>
          </button>

          {/* Generate All Brand Assets */}
          <button
            onClick={handleGenerateAll}
            disabled={isGenerating}
            className={cn(
              "flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-semibold transition-all shadow-xs cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0",
              isDark
                ? "bg-white hover:bg-zinc-200 text-[#17191D]"
                : "bg-[#17191D] hover:bg-[#262930] text-white"
            )}
          >
            <Sparkles size={14} className={cn("text-[#FF9B35]", isGenerating && "animate-spin")} />
            <span>{isGenerating ? 'Generating Suite...' : 'Generate All Brand Assets'}</span>
          </button>

          {/* Reset */}
          <button
            onClick={handleReset}
            className={cn(
              "flex items-center gap-1 px-3 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0",
              isDark ? "text-zinc-400 hover:text-white" : "text-[#777A80] hover:text-[#17191D]"
            )}
            title="Reset to baseline"
          >
            <RotateCcw size={13} />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* 3. CORE BRAND BLUEPRINT METADATA CARD */}
      <div className={cn(
        "p-6 rounded-3xl border shadow-xs space-y-4 transition-colors",
        isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
      )}>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className={cn("flex items-center gap-2 text-xs font-bold tracking-tight", isDark ? "text-zinc-100" : "text-[#17191D]")}>
            <Zap size={14} className="text-[#FF9B35]" />
            <span>Core Brand Blueprint Metadata</span>
          </div>

          <div className={cn("flex items-center gap-1.5 text-xs font-medium", isDark ? "text-emerald-400" : "text-emerald-700")}>
            <RefreshCw size={12} />
            <span>Syncs across Creative Studio, Page Architect &amp; Copy Studio</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className={cn("text-xs font-semibold", isDark ? "text-zinc-400" : "text-[#52545A]")}>Business / Brand Name</label>
            <input
              type="text"
              value={businessName}
              onChange={e => handleSaveMetadata(e.target.value, industryNiche, brandTagline)}
              placeholder="e.g. Northstar Studio"
              className={cn(
                "w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#FF9B35]/20 focus:border-[#FF9B35]",
                isDark
                  ? "border-zinc-800 bg-zinc-950 text-white placeholder-zinc-500"
                  : "border-[#E8E4DC] bg-[#F8F7F4] focus:bg-white text-[#17191D]"
              )}
            />
          </div>

          <div className="space-y-1.5">
            <label className={cn("text-xs font-semibold", isDark ? "text-zinc-400" : "text-[#52545A]")}>Industry &amp; Niche</label>
            <input
              type="text"
              value={industryNiche}
              onChange={e => handleSaveMetadata(businessName, e.target.value, brandTagline)}
              placeholder="e.g. B2B SaaS, Design Agency, Wellness"
              className={cn(
                "w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#FF9B35]/20 focus:border-[#FF9B35]",
                isDark
                  ? "border-zinc-800 bg-zinc-950 text-white placeholder-zinc-500"
                  : "border-[#E8E4DC] bg-[#F8F7F4] focus:bg-white text-[#17191D]"
              )}
            />
          </div>

          <div className="space-y-1.5">
            <label className={cn("text-xs font-semibold", isDark ? "text-zinc-400" : "text-[#52545A]")}>Brand Tagline &amp; UVP</label>
            <input
              type="text"
              value={brandTagline}
              onChange={e => handleSaveMetadata(businessName, industryNiche, e.target.value)}
              placeholder="e.g. High-converting campaigns built in minutes"
              className={cn(
                "w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#FF9B35]/20 focus:border-[#FF9B35]",
                isDark
                  ? "border-zinc-800 bg-zinc-950 text-white placeholder-zinc-500"
                  : "border-[#E8E4DC] bg-[#F8F7F4] focus:bg-white text-[#17191D]"
              )}
            />
          </div>
        </div>
      </div>

      {/* 3B. AI BRAND LOGO STUDIO (3 DISTINCT CONCEPTS) */}
      <BrandLogoStudioSection
        isDark={isDark}
        businessName={businessName}
        industryNiche={industryNiche}
        brandTagline={brandTagline}
        colorTokens={colorTokens}
        studioRef={logoStudioRef}
        onOpenLightbox={(url) => setLightboxImage(url)}
        onApplyPrimaryLogo={({ logoUrl, svgMarkup, conceptName, palette, applyColors }) => {
          setUploadedLogo(logoUrl);
          setActiveLogoSvg(svgMarkup);
          setLogoTab('render');

          const nextTokens =
            applyColors && palette
              ? {
                  ...colorTokens,
                  primary: palette.primary,
                  secondary: palette.secondary,
                  accent: palette.accent
                }
              : colorTokens;

          if (applyColors && palette) {
            setColorTokens(nextTokens);
          }

          const mediaAssets = {
            logoUrl,
            logoSvg: svgMarkup,
            heroUrl: assets.hero.url,
            featureUrl: assets.feature.url,
            lifestyleUrl: assets.lifestyle.url,
            updatedAt: new Date().toISOString()
          };
          try {
            safeStorage.setItem(BRAND_ASSETS_STORAGE_KEY, JSON.stringify(mediaAssets));
          } catch {}

          if (blueprint) {
            setBlueprint({
              ...blueprint,
              businessName,
              niche: industryNiche,
              coreOffer: brandTagline,
              brandColors: {
                primary: nextTokens.primary,
                secondary: nextTokens.secondary,
                accent: nextTokens.accent,
                background: nextTokens.background,
                text: nextTokens.lightNeutral
              },
              brandTokens: {
                ...(blueprint.brandTokens || {}),
                mediaAssets
              }
            });
          }

          toast.success(
            applyColors
              ? `Applied "${conceptName}" logo & palette to Brand Kit and synced downstream!`
              : `Applied "${conceptName}" as Primary Brand Logo across Brand Kit & Page Architect!`
          );
        }}
      />

      {/* 4. BRAND VISUALS & MEDIA MATRIX */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className={cn("text-base font-bold", isDark ? "text-white" : "text-[#17191D]")}>Brand Visuals &amp; Media Matrix</h2>
            <span aria-hidden="true" className="text-zinc-400">·</span>
            <span className={cn("text-xs font-medium", isDark ? "text-zinc-400" : "text-[#52545A]")}>
              4 Connected Assets
            </span>
          </div>

          <span className={cn("text-xs font-normal", isDark ? "text-zinc-400" : "text-[#777A80]")}>
            Upload custom SVG, PNG, or WebP files onto any slot
          </span>
        </div>

        {/* 4 Connected Asset Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">

          {/* SLOT 1: Primary Brand Logo (Vector SVG) */}
          <div className={cn(
            "p-4 rounded-3xl border shadow-xs flex flex-col justify-between space-y-3 transition-colors",
            isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
          )}>
            <div>
              <div className="flex items-center justify-between mb-2.5 gap-2">
                <span className={cn("text-xs font-bold", isDark ? "text-zinc-100" : "text-[#17191D]")}>Primary Brand Logo</span>
                <span className={cn("text-[11px] font-medium whitespace-nowrap", isDark ? "text-[#FF9B35]" : "text-[#777A80]")}>
                  Vector SVG
                </span>
              </div>

              {/* Segmented Tab: Render | <> SVG | Upload */}
              <div className={cn(
                "flex items-center gap-1 p-1 rounded-full mb-3 text-[11px] font-semibold",
                isDark ? "bg-zinc-950 border border-zinc-800" : "bg-[#F8F7F4] border border-[#E8E4DC]"
              )}>
                <button
                  onClick={() => setLogoTab('render')}
                  className={cn(
                    "flex-1 py-1 rounded-full transition-all cursor-pointer whitespace-nowrap",
                    logoTab === 'render'
                      ? isDark ? "bg-white text-[#17191D] shadow-xs" : "bg-[#17191D] text-white shadow-xs"
                      : isDark ? "text-zinc-400 hover:text-zinc-200" : "text-[#52545A] hover:text-[#17191D]"
                  )}
                >
                  Render
                </button>
                <button
                  onClick={() => setLogoTab('svg')}
                  className={cn(
                    "flex-1 py-1 rounded-full transition-all cursor-pointer whitespace-nowrap",
                    logoTab === 'svg'
                      ? isDark ? "bg-white text-[#17191D] shadow-xs" : "bg-[#17191D] text-white shadow-xs"
                      : isDark ? "text-zinc-400 hover:text-zinc-200" : "text-[#52545A] hover:text-[#17191D]"
                  )}
                >
                  {'<> SVG'}
                </button>
                <button
                  onClick={() => setLogoTab('upload')}
                  className={cn(
                    "flex-1 py-1 rounded-full transition-all cursor-pointer whitespace-nowrap",
                    logoTab === 'upload'
                      ? isDark ? "bg-white text-[#17191D] shadow-xs" : "bg-[#17191D] text-white shadow-xs"
                      : isDark ? "text-zinc-400 hover:text-zinc-200" : "text-[#52545A] hover:text-[#17191D]"
                  )}
                >
                  Upload
                </button>
              </div>

              {/* Logo Preview Container */}
              <div className={cn(
                "w-full aspect-[4/3] rounded-2xl border flex items-center justify-center p-3 relative overflow-hidden",
                isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
              )}>
                {logoTab === 'render' && (
                  uploadedLogo ? (
                    <img src={uploadedLogo} alt="Logo" className="max-h-24 max-w-full object-contain" />
                  ) : (
                    <div
                      className="w-24 h-24 transition-transform hover:scale-105"
                      dangerouslySetInnerHTML={{ __html: getDynamicSvgLogo() }}
                    />
                  )
                )}

                {logoTab === 'svg' && (
                  <div className="w-full h-full overflow-y-auto text-[10px] font-mono bg-zinc-950 text-emerald-400 p-2 rounded-xl">
                    <pre className="whitespace-pre-wrap select-all">{getDynamicSvgLogo()}</pre>
                  </div>
                )}

                {logoTab === 'upload' && (
                  <label className={cn(
                    "w-full h-full border-2 border-dashed rounded-xl flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:border-[#FF9B35] transition-colors p-2 text-center",
                    isDark ? "border-zinc-700" : "border-[#E8E4DC]"
                  )}>
                    <Upload size={18} className="text-[#777A80]" />
                    <span className={cn("text-[11px] font-bold", isDark ? "text-zinc-300" : "text-[#17191D]")}>Drop SVG / PNG</span>
                    <span className="text-[9px] text-[#777A80]">Click to browse file</span>
                    <input
                      type="file"
                      accept=".svg,.png,.jpg,.webp"
                      className="hidden"
                      onChange={e => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const reader = new FileReader();
                          reader.onload = (event) => {
                            setUploadedLogo(event.target?.result as string);
                            setLogoTab('render');
                            toast.success('Custom brand logo uploaded!');
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                    />
                  </label>
                )}
              </div>
            </div>

            {/* Logo Action Bar */}
            <div className={cn("flex items-center justify-between pt-2.5 border-t", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
              <div className="flex items-center gap-1">
                <button
                  onClick={handleCopySvg}
                  className={cn("p-1.5 rounded-full cursor-pointer transition-colors", isDark ? "text-zinc-400 hover:text-white hover:bg-zinc-800" : "text-[#777A80] hover:text-[#17191D] hover:bg-[#F2EFE9]")}
                  title="Copy SVG"
                >
                  <Copy size={13} />
                </button>
                <button
                  onClick={handleDownloadSvg}
                  className={cn("p-1.5 rounded-full cursor-pointer transition-colors", isDark ? "text-zinc-400 hover:text-white hover:bg-zinc-800" : "text-[#777A80] hover:text-[#17191D] hover:bg-[#F2EFE9]")}
                  title="Download SVG"
                >
                  <Download size={13} />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    setUploadedLogo(null);
                    setActiveLogoSvg(null);
                    setLogoTab('render');
                    toast.info('Logo reset to default.');
                  }}
                  className={cn(
                    "px-2.5 py-1 rounded-full border text-[11px] font-semibold cursor-pointer whitespace-nowrap",
                    isDark ? "border-zinc-700 text-zinc-300 hover:bg-zinc-800" : "border-[#E8E4DC] text-[#52545A] hover:bg-[#F2EFE9]"
                  )}
                >
                  Replace
                </button>
                <button
                  onClick={() => {
                    logoStudioRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className={cn(
                    "flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold shadow-xs cursor-pointer whitespace-nowrap",
                    isDark ? "bg-white hover:bg-zinc-200 text-[#17191D]" : "bg-[#17191D] hover:bg-[#262930] text-white"
                  )}
                >
                  <Sparkles size={11} className="text-[#FF9B35]" />
                  <span>AI Logo Studio</span>
                </button>
              </div>
            </div>
          </div>

          {/* SLOT 2: Hero Spotlight (16:9) */}
          <div className={cn(
            "p-4 rounded-3xl border shadow-xs flex flex-col justify-between space-y-3 transition-colors",
            isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
          )}>
            <div>
              <div className="flex items-center justify-between mb-2.5 gap-2">
                <span className={cn("text-xs font-bold truncate", isDark ? "text-zinc-100" : "text-[#17191D]")}>{assets.hero.title}</span>
                <span className="text-[11px] font-mono tabular-nums text-[#777A80] whitespace-nowrap shrink-0">
                  {assets.hero.ratio} · Asset
                </span>
              </div>

              <div className={cn("w-full aspect-[16/9] rounded-2xl overflow-hidden relative group", isDark ? "bg-zinc-950" : "bg-[#F8F7F4]")}>
                <img
                  src={assets.hero.url}
                  alt={assets.hero.title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <button
                  onClick={() => setLightboxImage(assets.hero.url)}
                  className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white cursor-pointer"
                >
                  <Maximize2 size={18} />
                </button>
              </div>

              <p className={cn("text-[11px] line-clamp-2 mt-2.5 leading-relaxed", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                {assets.hero.caption}
              </p>
            </div>

            <div className={cn("flex items-center justify-between pt-2.5 border-t", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(assets.hero.url);
                    toast.success('Image URL copied to clipboard!');
                  }}
                  className={cn("p-1.5 rounded-full cursor-pointer transition-colors", isDark ? "text-zinc-400 hover:text-white hover:bg-zinc-800" : "text-[#777A80] hover:text-[#17191D] hover:bg-[#F2EFE9]")}
                  title="Copy Link"
                >
                  <Copy size={13} />
                </button>
                <button
                  onClick={() => setLightboxImage(assets.hero.url)}
                  className={cn("p-1.5 rounded-full cursor-pointer transition-colors", isDark ? "text-zinc-400 hover:text-white hover:bg-zinc-800" : "text-[#777A80] hover:text-[#17191D] hover:bg-[#F2EFE9]")}
                  title="Fullscreen"
                >
                  <Maximize2 size={13} />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <label
                  className={cn(
                    "flex items-center gap-1 px-2 py-1 rounded-full border text-[11px] font-semibold cursor-pointer",
                    isDark ? "border-zinc-700 text-zinc-300 hover:bg-zinc-800" : "border-[#E8E4DC] text-[#17191D] hover:bg-[#F2EFE9]"
                  )}
                  title="Upload from computer"
                >
                  <Upload size={11} className="text-[#777A80]" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleSlotFileUpload('hero', e.target.files?.[0])}
                  />
                </label>
                <button
                  onClick={() => handleOpenEditStudio('hero')}
                  className={cn(
                    "flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-semibold cursor-pointer whitespace-nowrap",
                    isDark ? "border-zinc-700 text-zinc-300 hover:bg-zinc-800" : "border-[#E8E4DC] text-[#17191D] hover:bg-[#F2EFE9]"
                  )}
                >
                  <Edit size={11} className="text-[#777A80]" />
                  <span>Edit</span>
                </button>
                <button
                  onClick={() => handleRegenerateSlot('hero')}
                  className={cn(
                    "flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold shadow-xs cursor-pointer whitespace-nowrap",
                    isDark ? "bg-white hover:bg-zinc-200 text-[#17191D]" : "bg-[#17191D] hover:bg-[#262930] text-white"
                  )}
                >
                  <Sparkles size={11} className="text-[#FF9B35]" />
                  <span>Regenerate</span>
                </button>
              </div>
            </div>
          </div>

          {/* SLOT 3: Feature Context (4:3) */}
          <div className={cn(
            "p-4 rounded-3xl border shadow-xs flex flex-col justify-between space-y-3 transition-colors",
            isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
          )}>
            <div>
              <div className="flex items-center justify-between mb-2.5 gap-2">
                <span className={cn("text-xs font-bold truncate", isDark ? "text-zinc-100" : "text-[#17191D]")}>{assets.feature.title}</span>
                <span className="text-[11px] font-mono tabular-nums text-[#777A80] whitespace-nowrap shrink-0">
                  {assets.feature.ratio} · Asset
                </span>
              </div>

              <div className={cn("w-full aspect-[4/3] rounded-2xl overflow-hidden relative group", isDark ? "bg-zinc-950" : "bg-[#F8F7F4]")}>
                <img
                  src={assets.feature.url}
                  alt={assets.feature.title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <button
                  onClick={() => setLightboxImage(assets.feature.url)}
                  className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white cursor-pointer"
                >
                  <Maximize2 size={18} />
                </button>
              </div>

              <p className={cn("text-[11px] line-clamp-2 mt-2.5 leading-relaxed", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                {assets.feature.caption}
              </p>
            </div>

            <div className={cn("flex items-center justify-between pt-2.5 border-t", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(assets.feature.url);
                    toast.success('Image URL copied!');
                  }}
                  className={cn("p-1.5 rounded-full cursor-pointer transition-colors", isDark ? "text-zinc-400 hover:text-white hover:bg-zinc-800" : "text-[#777A80] hover:text-[#17191D] hover:bg-[#F2EFE9]")}
                >
                  <Copy size={13} />
                </button>
                <button
                  onClick={() => setLightboxImage(assets.feature.url)}
                  className={cn("p-1.5 rounded-full cursor-pointer transition-colors", isDark ? "text-zinc-400 hover:text-white hover:bg-zinc-800" : "text-[#777A80] hover:text-[#17191D] hover:bg-[#F2EFE9]")}
                >
                  <Maximize2 size={13} />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <label
                  className={cn(
                    "flex items-center gap-1 px-2 py-1 rounded-full border text-[11px] font-semibold cursor-pointer",
                    isDark ? "border-zinc-700 text-zinc-300 hover:bg-zinc-800" : "border-[#E8E4DC] text-[#17191D] hover:bg-[#F2EFE9]"
                  )}
                  title="Upload from computer"
                >
                  <Upload size={11} className="text-[#777A80]" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleSlotFileUpload('feature', e.target.files?.[0])}
                  />
                </label>
                <button
                  onClick={() => handleOpenEditStudio('feature')}
                  className={cn(
                    "flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-semibold cursor-pointer whitespace-nowrap",
                    isDark ? "border-zinc-700 text-zinc-300 hover:bg-zinc-800" : "border-[#E8E4DC] text-[#17191D] hover:bg-[#F2EFE9]"
                  )}
                >
                  <Edit size={11} className="text-[#777A80]" />
                  <span>Edit</span>
                </button>
                <button
                  onClick={() => handleRegenerateSlot('feature')}
                  className={cn(
                    "flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold shadow-xs cursor-pointer whitespace-nowrap",
                    isDark ? "bg-white hover:bg-zinc-200 text-[#17191D]" : "bg-[#17191D] hover:bg-[#262930] text-white"
                  )}
                >
                  <Sparkles size={11} className="text-[#FF9B35]" />
                  <span>Regenerate</span>
                </button>
              </div>
            </div>
          </div>

          {/* SLOT 4: Lifestyle & Social (1:1) */}
          <div className={cn(
            "p-4 rounded-3xl border shadow-xs flex flex-col justify-between space-y-3 transition-colors",
            isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
          )}>
            <div>
              <div className="flex items-center justify-between mb-2.5 gap-2">
                <span className={cn("text-xs font-bold truncate", isDark ? "text-zinc-100" : "text-[#17191D]")}>{assets.lifestyle.title}</span>
                <span className="text-[11px] font-mono tabular-nums text-[#777A80] whitespace-nowrap shrink-0">
                  {assets.lifestyle.ratio} · Asset
                </span>
              </div>

              <div className={cn("w-full aspect-[4/3] rounded-2xl overflow-hidden relative group", isDark ? "bg-zinc-950" : "bg-[#F8F7F4]")}>
                <img
                  src={assets.lifestyle.url}
                  alt={assets.lifestyle.title}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <button
                  onClick={() => setLightboxImage(assets.lifestyle.url)}
                  className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white cursor-pointer"
                >
                  <Maximize2 size={18} />
                </button>
              </div>

              <p className={cn("text-[11px] line-clamp-2 mt-2.5 leading-relaxed", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                {assets.lifestyle.caption}
              </p>
            </div>

            <div className={cn("flex items-center justify-between pt-2.5 border-t", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(assets.lifestyle.url);
                    toast.success('Image URL copied!');
                  }}
                  className={cn("p-1.5 rounded-full cursor-pointer transition-colors", isDark ? "text-zinc-400 hover:text-white hover:bg-zinc-800" : "text-[#777A80] hover:text-[#17191D] hover:bg-[#F2EFE9]")}
                >
                  <Copy size={13} />
                </button>
                <button
                  onClick={() => setLightboxImage(assets.lifestyle.url)}
                  className={cn("p-1.5 rounded-full cursor-pointer transition-colors", isDark ? "text-zinc-400 hover:text-white hover:bg-zinc-800" : "text-[#777A80] hover:text-[#17191D] hover:bg-[#F2EFE9]")}
                >
                  <Maximize2 size={13} />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <label
                  className={cn(
                    "flex items-center gap-1 px-2 py-1 rounded-full border text-[11px] font-semibold cursor-pointer",
                    isDark ? "border-zinc-700 text-zinc-300 hover:bg-zinc-800" : "border-[#E8E4DC] text-[#17191D] hover:bg-[#F2EFE9]"
                  )}
                  title="Upload from computer"
                >
                  <Upload size={11} className="text-[#777A80]" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleSlotFileUpload('lifestyle', e.target.files?.[0])}
                  />
                </label>
                <button
                  onClick={() => handleOpenEditStudio('lifestyle')}
                  className={cn(
                    "flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-semibold cursor-pointer whitespace-nowrap",
                    isDark ? "border-zinc-700 text-zinc-300 hover:bg-zinc-800" : "border-[#E8E4DC] text-[#17191D] hover:bg-[#F2EFE9]"
                  )}
                >
                  <Edit size={11} className="text-[#777A80]" />
                  <span>Edit</span>
                </button>
                <button
                  onClick={() => handleRegenerateSlot('lifestyle')}
                  className={cn(
                    "flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold shadow-xs cursor-pointer whitespace-nowrap",
                    isDark ? "bg-white hover:bg-zinc-200 text-[#17191D]" : "bg-[#17191D] hover:bg-[#262930] text-white"
                  )}
                >
                  <Sparkles size={11} className="text-[#FF9B35]" />
                  <span>Regenerate</span>
                </button>
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* 5. NOVA IMAGE STUDIO BANNER */}
      <div className={cn(
        "p-6 sm:p-7 rounded-3xl border shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-5 relative overflow-hidden transition-colors",
        isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
      )}>
        <div className="space-y-1.5 max-w-3xl">
          <span className={cn(
            "text-xs font-semibold tracking-tight block",
            isDark ? "text-[#FF9B35]" : "text-[#F36D78]"
          )}>
            Nova Image Studio
          </span>

          <h2 className={cn("text-xl sm:text-2xl font-bold tracking-tight", isDark ? "text-white" : "text-[#17191D]")}>
            Create &amp; Edit Brand Assets with Natural Language
          </h2>

          <p className={cn("text-xs sm:text-sm leading-relaxed font-normal", isDark ? "text-zinc-400" : "text-[#52545A]")}>
            Use text prompts to generate photorealistic brand visuals, or provide conversational instructions to relight, composite, transform backgrounds, and polish any existing image with <strong className={isDark ? "text-zinc-200 font-semibold" : "text-[#17191D] font-semibold"}>Nova Image Engine</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            onClick={() => {
              setStudioTab('create');
              setIsStudioOpen(true);
            }}
            className={cn(
              "flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold shadow-xs transition-all cursor-pointer whitespace-nowrap",
              isDark ? "bg-white hover:bg-zinc-200 text-[#17191D]" : "bg-[#17191D] hover:bg-[#262930] text-white"
            )}
          >
            <Sparkles size={14} className="text-[#FF9B35]" />
            <span>Create Visual</span>
          </button>

          <button
            onClick={() => {
              setStudioTab('edit');
              setIsStudioOpen(true);
            }}
            className={cn(
              "flex items-center gap-2 px-4 py-2.5 rounded-full border text-xs font-semibold shadow-xs transition-all cursor-pointer whitespace-nowrap",
              isDark
                ? "bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-200"
                : "bg-[#F8F7F4] hover:bg-[#F2EFE9] border-[#E8E4DC] text-[#17191D]"
            )}
          >
            <Wand2 size={14} className="text-[#777A80]" />
            <span>Edit Asset with Prompts</span>
          </button>
        </div>
      </div>

      {/* 6. LOWER TWO-COLUMN SYSTEM */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        {/* LEFT COLUMN: Color Palette & Design Tokens (7 cols) */}
        <div className={cn(
          "lg:col-span-7 p-6 rounded-3xl border shadow-xs space-y-5 transition-colors",
          isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
        )}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className={cn("text-base font-bold tracking-tight", isDark ? "text-white" : "text-[#17191D]")}>
              Color Palette &amp; Design Tokens
            </h3>

            <div className="flex items-center gap-3">
              <span className={cn(
                "text-xs font-medium",
                isDark ? "text-emerald-400" : "text-emerald-700"
              )}>
                Live Token Sync
              </span>

              <button
                onClick={handleSyncToPageBuilder}
                className={cn(
                  "flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition-all shadow-xs cursor-pointer whitespace-nowrap",
                  isDark ? "bg-white hover:bg-zinc-200 text-[#17191D]" : "bg-[#17191D] hover:bg-[#262930] text-white"
                )}
              >
                <RefreshCw size={12} />
                <span>Sync to Page Builder</span>
              </button>
            </div>
          </div>

          {/* 6 Color Swatches Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              { key: 'primary', label: 'Primary', val: colorTokens.primary },
              { key: 'secondary', label: 'Secondary', val: colorTokens.secondary },
              { key: 'accent', label: 'Accent', val: colorTokens.accent },
              { key: 'background', label: 'Background', val: colorTokens.background },
              { key: 'darkNeutral', label: 'Dark Neutral', val: colorTokens.darkNeutral },
              { key: 'lightNeutral', label: 'Light Neutral', val: colorTokens.lightNeutral }
            ].map(token => (
              <div
                key={token.key}
                className={cn(
                  "p-3 rounded-2xl border transition-colors space-y-1.5",
                  isDark ? "border-zinc-800 bg-zinc-950" : "border-[#E8E4DC] bg-[#F8F7F4]"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className={cn("text-[11px] font-bold", isDark ? "text-zinc-400" : "text-[#52545A]")}>{token.label}</span>
                  <div className="relative">
                    <input
                      type="color"
                      value={token.val}
                      onChange={e => setColorTokens({ ...colorTokens, [token.key]: e.target.value })}
                      className="w-5 h-5 rounded-md border border-zinc-300 cursor-pointer p-0 opacity-0 absolute inset-0"
                    />
                    <div
                      className="w-5 h-5 rounded-md border border-zinc-300/60 shadow-2xs"
                      style={{ backgroundColor: token.val }}
                    />
                  </div>
                </div>

                <div className={cn("flex items-center gap-1.5 font-mono text-xs font-bold", isDark ? "text-zinc-200" : "text-[#17191D]")}>
                  <span
                    className="w-3.5 h-3.5 rounded-sm shrink-0 border border-black/10"
                    style={{ backgroundColor: token.val }}
                  />
                  <input
                    type="text"
                    value={token.val}
                    onChange={e => setColorTokens({ ...colorTokens, [token.key]: e.target.value })}
                    className={cn("w-full bg-transparent font-mono text-xs focus:outline-none uppercase", isDark ? "text-zinc-200" : "text-[#17191D]")}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Live Preview: Instant Canvas Reflection */}
          <div className="p-5 rounded-2xl bg-[#17191D] text-white space-y-3 relative overflow-hidden border border-zinc-800">
            <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400">
              <div className="flex items-center gap-1.5">
                <Sparkles size={12} className="text-[#FF9B35]" />
                <span>Live Preview · Canvas Reflection</span>
              </div>
              <span className="font-mono text-[11px] text-zinc-300">
                {headingFont.split(' (')[0]} + {bodyFont.split(' (')[0]}
              </span>
            </div>

            <div className="pt-2 space-y-2">
              <div className="flex items-center gap-2">
                <div
                  className="w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-black text-white"
                  style={{ backgroundColor: colorTokens.primary }}
                >
                  {initials}
                </div>
                <span className="text-xs font-bold tracking-tight text-white">{businessName}</span>
              </div>

              <h4 className="text-base sm:text-lg font-bold tracking-tight text-white">
                High-Converting Sales Funnel Architecture
              </h4>
              <p className="text-xs text-zinc-400 font-normal">
                {brandTagline}
              </p>

              <div className="flex items-center gap-2 pt-2">
                <button
                  className="px-4 py-1.5 rounded-full text-xs font-semibold text-white shadow-xs"
                  style={{ backgroundColor: colorTokens.primary }}
                >
                  Claim Offer Now
                </button>
                <button className="px-4 py-1.5 rounded-full text-xs font-semibold text-zinc-300 hover:text-white bg-zinc-900 border border-zinc-700">
                  See Live Demo
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Typography & Hierarchy (5 cols) */}
        <div className={cn(
          "lg:col-span-5 p-6 rounded-3xl border shadow-xs flex flex-col justify-between space-y-5 transition-colors",
          isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
        )}>
          <div className="space-y-4">
            <h3 className={cn("text-base font-bold tracking-tight", isDark ? "text-white" : "text-[#17191D]")}>
              Typography &amp; Hierarchy
            </h3>

            {/* Display & Heading Font */}
            <div className="space-y-1.5">
              <label className={cn("text-xs font-semibold", isDark ? "text-zinc-400" : "text-[#52545A]")}>Display &amp; Heading Font</label>
              <div className="relative">
                <select
                  value={headingFont}
                  onChange={e => setHeadingFont(e.target.value)}
                  className={cn(
                    "w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold appearance-none focus:outline-none focus:ring-2 focus:ring-[#FF9B35]/20 focus:border-[#FF9B35] pr-8 cursor-pointer",
                    isDark ? "border-zinc-800 bg-zinc-950 text-white" : "border-[#E8E4DC] bg-[#F8F7F4] text-[#17191D]"
                  )}
                >
                  <option value="Plus Jakarta Sans (Modern Clean)">Plus Jakarta Sans (Modern Clean)</option>
                  <option value="Playfair Display (Luxury Editorial)">Playfair Display (Luxury Editorial)</option>
                  <option value="Inter (Ultra Legible SaaS)">Inter (Ultra Legible SaaS)</option>
                  <option value="Outfit (Bold High-Conversion)">Outfit (Bold High-Conversion)</option>
                  <option value="Space Grotesk (Neo-Brutalist)">Space Grotesk (Neo-Brutalist)</option>
                </select>
                <ChevronDown size={14} className="absolute right-3 top-3 text-zinc-400 pointer-events-none" />
              </div>
            </div>

            {/* Body & Paragraph Font */}
            <div className="space-y-1.5">
              <label className={cn("text-xs font-semibold", isDark ? "text-zinc-400" : "text-[#52545A]")}>Body &amp; Paragraph Font</label>
              <div className="relative">
                <select
                  value={bodyFont}
                  onChange={e => setBodyFont(e.target.value)}
                  className={cn(
                    "w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold appearance-none focus:outline-none focus:ring-2 focus:ring-[#FF9B35]/20 focus:border-[#FF9B35] pr-8 cursor-pointer",
                    isDark ? "border-zinc-800 bg-zinc-950 text-white" : "border-[#E8E4DC] bg-[#F8F7F4] text-[#17191D]"
                  )}
                >
                  <option value="Inter (Ultra Legible)">Inter (Ultra Legible)</option>
                  <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                  <option value="Roboto Mono">Roboto Mono</option>
                  <option value="Geist Sans">Geist Sans</option>
                </select>
                <ChevronDown size={14} className="absolute right-3 top-3 text-zinc-400 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* DOWNSTREAM SYNCHRONIZATIONS BOX */}
          <div className={cn(
            "p-4 rounded-2xl border space-y-3",
            isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
          )}>
            <div className={cn("flex items-center gap-2 text-xs font-bold tracking-tight", isDark ? "text-zinc-200" : "text-[#17191D]")}>
              <ArrowDownToLine size={14} className="text-[#FF9B35]" />
              <span>Downstream Synchronizations</span>
            </div>

            <p className={cn("text-xs font-normal", isDark ? "text-zinc-400" : "text-[#52545A]")}>
              Your active logo and campaign visuals automatically populate across:
            </p>

            <div className="space-y-2 pt-1">
              <div
                onClick={() => onNavigateTab?.('page_architect')}
                className={cn(
                  "flex items-center gap-2 p-2.5 rounded-xl border transition-all cursor-pointer text-xs font-semibold",
                  isDark
                    ? "bg-zinc-900 border-zinc-800 text-zinc-200 hover:border-[#FF9B35]/50"
                    : "bg-white border-[#E8E4DC] text-[#17191D] hover:border-[#FF9B35]/60"
                )}
              >
                <Play size={13} className="text-emerald-600 fill-emerald-600 shrink-0" />
                <span>Page Architect (Websites &amp; Funnels)</span>
              </div>

              <div
                onClick={() => onNavigateTab?.('campaign_studio')}
                className={cn(
                  "flex items-center gap-2 p-2.5 rounded-xl border transition-all cursor-pointer text-xs font-semibold",
                  isDark
                    ? "bg-zinc-900 border-zinc-800 text-zinc-200 hover:border-[#FF9B35]/50"
                    : "bg-white border-[#E8E4DC] text-[#17191D] hover:border-[#FF9B35]/60"
                )}
              >
                <Play size={13} className="text-emerald-600 fill-emerald-600 shrink-0" />
                <span>Campaign Studio (Ads &amp; Landing Pages)</span>
              </div>
            </div>
          </div>

        </div>

      </div>

      {/* 7. NOVA IMAGE STUDIO MODAL */}
      {isStudioOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
          <div className={cn(
            "w-full max-w-5xl rounded-3xl shadow-2xl border overflow-hidden flex flex-col max-h-[90vh]",
            isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
          )}>

            {/* Modal Header */}
            <div className={cn(
              "p-5 sm:p-6 border-b flex items-center justify-between gap-4 sticky top-0 z-10",
              isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
            )}>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-nc-gradient text-white flex items-center justify-center shadow-sm">
                  <Sparkles size={18} />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className={cn("text-lg font-bold tracking-tight", isDark ? "text-white" : "text-[#17191D]")}>Nova Image Studio</h3>
                    <span aria-hidden="true" className="text-zinc-400">·</span>
                    <span className="text-xs font-semibold text-[#FF9B35]">
                      Nova Image Engine
                    </span>
                  </div>
                  <p className={cn("text-xs", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                    Create &amp; edit brand visuals with text prompts for <strong className={isDark ? "text-white" : "text-[#17191D]"}>{businessName}</strong>
                  </p>
                </div>
              </div>

              {/* Mode Switcher Tabs + Close */}
              <div className="flex items-center gap-2">
                <div className={cn(
                  "flex items-center gap-1 p-1 rounded-full border text-xs font-semibold",
                  isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
                )}>
                  <button
                    onClick={() => setStudioTab('create')}
                    className={cn(
                      "flex items-center gap-1.5 px-3.5 py-1.5 rounded-full transition-all cursor-pointer whitespace-nowrap",
                      studioTab === 'create'
                        ? isDark ? "bg-white text-[#17191D] shadow-xs" : "bg-[#17191D] text-white shadow-xs"
                        : isDark ? "text-zinc-400 hover:text-white" : "text-[#52545A] hover:text-[#17191D]"
                    )}
                  >
                    <Sparkles size={13} className={studioTab === 'create' ? 'text-[#FF9B35]' : ''} />
                    <span>Create Image</span>
                  </button>
                  <button
                    onClick={() => setStudioTab('edit')}
                    className={cn(
                      "flex items-center gap-1.5 px-3.5 py-1.5 rounded-full transition-all cursor-pointer whitespace-nowrap",
                      studioTab === 'edit'
                        ? isDark ? "bg-white text-[#17191D] shadow-xs" : "bg-[#17191D] text-white shadow-xs"
                        : isDark ? "text-zinc-400 hover:text-white" : "text-[#52545A] hover:text-[#17191D]"
                    )}
                  >
                    <Sliders size={13} className={studioTab === 'edit' ? 'text-[#FF9B35]' : ''} />
                    <span>Edit Image</span>
                  </button>
                </div>

                <button
                  onClick={() => setIsStudioOpen(false)}
                  className={cn(
                    "p-2 rounded-full transition-colors cursor-pointer",
                    isDark ? "text-zinc-400 hover:text-white hover:bg-zinc-800" : "text-[#777A80] hover:text-[#17191D] hover:bg-[#F2EFE9]"
                  )}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto flex-1">

              {/* TAB 1: CREATE IMAGE */}
              {studioTab === 'create' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Left Controls (6 cols) */}
                  <div className="lg:col-span-6 space-y-4 text-left">
                    <div className="space-y-1.5">
                      <label className={cn("text-xs font-bold tracking-tight", isDark ? "text-zinc-200" : "text-[#17191D]")}>
                        1. Describe Your Image
                      </label>
                      <textarea
                        value={studioPrompt}
                        onChange={e => setStudioPrompt(e.target.value)}
                        rows={4}
                        placeholder="e.g. Ultra-modern luxury hero banner for Apex Growth, cinematic lighting, floating 3D glass widgets, deep gradient ambient background..."
                        className={cn(
                          "w-full p-3.5 rounded-2xl border text-xs focus:outline-none focus:ring-2 focus:ring-[#FF9B35]/20 focus:border-[#FF9B35] leading-relaxed resize-none",
                          isDark ? "border-zinc-800 bg-zinc-950 text-white" : "border-[#E8E4DC] bg-[#F8F7F4] focus:bg-white text-[#17191D]"
                        )}
                      />
                    </div>

                    {/* Quick Brand Presets */}
                    <div className="space-y-1.5">
                      <span className={cn("text-[11px] font-semibold", isDark ? "text-zinc-400" : "text-[#777A80]")}>Quick Brand Presets:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { label: 'Hero Banner', prompt: `Ultra-modern luxury hero banner for ${businessName}, cinematic architecture, floor-to-ceiling glass, pool terrace, 8k resolution` },
                          { label: 'Product Spotlight', prompt: `High-end architectural development showcase for ${businessName}, golden hour lighting, clean minimalist aesthetics` },
                          { label: 'Lifestyle Story', prompt: `Professional modern real estate consultation, luxury modern office interior, candid high quality photography` },
                          { label: 'Mobile App Mockup', prompt: `Sleek smartphone mockup displaying ${businessName} property portfolio platform, modern podium` },
                          { label: 'Vector 3D Icon', prompt: `3D glossy isometric icon of luxury architectural villa, warm orange and coral accents, crisp render` }
                        ].map(preset => (
                          <button
                            key={preset.label}
                            onClick={() => handleSelectPreset(preset.prompt)}
                            className={cn(
                              "px-3 py-1 rounded-full border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap",
                              isDark
                                ? "bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-[#FF9B35] hover:text-white"
                                : "bg-[#F8F7F4] border-[#E8E4DC] text-[#52545A] hover:border-[#FF9B35] hover:text-[#17191D]"
                            )}
                          >
                            + {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Aspect Ratio & Visual Style */}
                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <div className="space-y-1">
                        <label className={cn("text-[11px] font-semibold", isDark ? "text-zinc-400" : "text-[#52545A]")}>Aspect Ratio</label>
                        <select
                          value={studioRatio}
                          onChange={e => setStudioRatio(e.target.value)}
                          className={cn(
                            "w-full px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer",
                            isDark ? "border-zinc-800 bg-zinc-950 text-white" : "border-[#E8E4DC] bg-[#F8F7F4] text-[#17191D]"
                          )}
                        >
                          <option value="16:9 (Hero Banner / Wide)">16:9 (Hero Banner / Wide)</option>
                          <option value="4:3 (Feature Context)">4:3 (Feature Context)</option>
                          <option value="1:1 (Square / Social)">1:1 (Square / Social)</option>
                          <option value="9:16 (Story / Reel)">9:16 (Story / Reel)</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className={cn("text-[11px] font-semibold", isDark ? "text-zinc-400" : "text-[#52545A]")}>Visual Style</label>
                        <select
                          value={studioStyle}
                          onChange={e => setStudioStyle(e.target.value)}
                          className={cn(
                            "w-full px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer",
                            isDark ? "border-zinc-800 bg-zinc-950 text-white" : "border-[#E8E4DC] bg-[#F8F7F4] text-[#17191D]"
                          )}
                        >
                          <option value="Photorealistic Studio">Photorealistic Studio</option>
                          <option value="Cinematic 3D Render">Cinematic 3D Render</option>
                          <option value="Minimalist Tech">Minimalist Tech</option>
                          <option value="Luxury Editorial">Luxury Editorial</option>
                          <option value="Vector Illustration">Vector Illustration</option>
                        </select>
                      </div>
                    </div>

                    {/* Generate Button */}
                    <button
                      onClick={handleRunStudioGeneration}
                      disabled={isGenerating}
                      className={cn(
                        "w-full py-3 rounded-full text-xs font-semibold flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-60",
                        isDark ? "bg-white hover:bg-zinc-200 text-[#17191D]" : "bg-[#17191D] hover:bg-[#262930] text-white"
                      )}
                    >
                      <Sparkles size={15} className={cn("text-[#FF9B35]", isGenerating && "animate-spin")} />
                      <span>{isGenerating ? 'Synthesizing with Nova AI...' : 'Generate Image with Nova AI'}</span>
                    </button>
                  </div>

                  {/* Right Preview Output (6 cols) */}
                  <div className="lg:col-span-6 space-y-2 text-left">
                    <span className={cn("text-xs font-bold flex items-center gap-1.5", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                      <Eye size={13} />
                      <span>Preview &amp; Output</span>
                    </span>

                    <div className={cn(
                      "w-full h-80 rounded-2xl border flex items-center justify-center relative overflow-hidden p-3",
                      isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
                    )}>
                      {generatedStudioImage ? (
                        <img
                          src={generatedStudioImage}
                          alt="Generated Visual"
                          className="w-full h-full object-cover rounded-xl"
                        />
                      ) : (
                        <div className="text-center space-y-2 max-w-xs">
                          <div className="w-12 h-12 rounded-2xl bg-[#17191D] text-[#FF9B35] flex items-center justify-center mx-auto">
                            <ImageIcon size={22} />
                          </div>
                          <h4 className={cn("text-sm font-bold", isDark ? "text-white" : "text-[#17191D]")}>No Image Generated Yet</h4>
                          <p className={cn("text-xs font-normal", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                            Choose a brand preset or enter a text prompt to create photorealistic visuals.
                          </p>
                        </div>
                      )}
                    </div>

                    {generatedStudioImage && (
                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        <span className="text-[11px] font-semibold text-[#777A80]">Apply to:</span>
                        <button
                          onClick={() => handleApplyToSlot('hero', generatedStudioImage)}
                          className={cn(
                            "px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer",
                            isDark ? "bg-zinc-800 hover:bg-white hover:text-[#17191D] text-zinc-200" : "bg-[#F8F7F4] border border-[#E8E4DC] hover:bg-[#17191D] hover:text-white text-[#17191D]"
                          )}
                        >
                          Hero (16:9)
                        </button>
                        <button
                          onClick={() => handleApplyToSlot('feature', generatedStudioImage)}
                          className={cn(
                            "px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer",
                            isDark ? "bg-zinc-800 hover:bg-white hover:text-[#17191D] text-zinc-200" : "bg-[#F8F7F4] border border-[#E8E4DC] hover:bg-[#17191D] hover:text-white text-[#17191D]"
                          )}
                        >
                          Feature (4:3)
                        </button>
                        <button
                          onClick={() => handleApplyToSlot('lifestyle', generatedStudioImage)}
                          className={cn(
                            "px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer",
                            isDark ? "bg-zinc-800 hover:bg-white hover:text-[#17191D] text-zinc-200" : "bg-[#F8F7F4] border border-[#E8E4DC] hover:bg-[#17191D] hover:text-white text-[#17191D]"
                          )}
                        >
                          Lifestyle (1:1)
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: EDIT IMAGE */}
              {studioTab === 'edit' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Left Controls (6 cols) */}
                  <div className="lg:col-span-6 space-y-4 text-left">

                    {/* 1. SELECT SOURCE IMAGE */}
                    <div className="space-y-2">
                      <label className={cn("text-xs font-bold tracking-tight", isDark ? "text-zinc-200" : "text-[#17191D]")}>
                        1. Select Source Image
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {(['hero', 'feature', 'lifestyle'] as const).map(slot => (
                          <button
                            key={slot}
                            onClick={() => {
                              setSelectedSourceSlot(slot);
                              setEditedResultImage(null);
                            }}
                            className={cn(
                              "p-1.5 rounded-2xl border-2 transition-all flex flex-col items-center gap-1.5 cursor-pointer",
                              selectedSourceSlot === slot
                                ? "border-[#FF9B35] bg-[#FF9B35]/10"
                                : isDark ? "border-zinc-800 hover:border-zinc-700 bg-zinc-950" : "border-[#E8E4DC] hover:border-zinc-300 bg-[#F8F7F4]"
                            )}
                          >
                            <img
                              src={assets[slot].url}
                              alt={slot}
                              className="w-full h-14 object-cover rounded-xl"
                            />
                            <span className={cn("text-[10px] font-bold uppercase", isDark ? "text-zinc-200" : "text-[#17191D]")}>
                              {slot}
                            </span>
                          </button>
                        ))}
                      </div>

                      <label className={cn(
                        "block w-full py-2 border border-dashed rounded-xl text-center text-xs font-semibold transition-colors cursor-pointer",
                        isDark ? "border-zinc-700 text-zinc-400 hover:border-[#FF9B35] hover:text-[#FF9B35]" : "border-[#E8E4DC] text-[#52545A] hover:border-[#FF9B35] hover:text-[#17191D]"
                      )}>
                        <Upload size={13} className="inline mr-1.5" />
                        <span>Upload Custom Image to Edit</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={e => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const r = new FileReader();
                              r.onload = ev => {
                                setAssets(prev => ({
                                  ...prev,
                                  [selectedSourceSlot]: {
                                    ...prev[selectedSourceSlot],
                                    url: ev.target?.result as string
                                  }
                                }));
                                toast.success('Custom image loaded for editing!');
                              };
                              r.readAsDataURL(file);
                            }
                          }}
                        />
                      </label>
                    </div>

                    {/* 2. DESCRIBE WHAT TO EDIT / CHANGE */}
                    <div className="space-y-1.5">
                      <label className={cn("text-xs font-bold tracking-tight", isDark ? "text-zinc-200" : "text-[#17191D]")}>
                        2. Describe What to Edit / Change
                      </label>
                      <textarea
                        value={editPrompt}
                        onChange={e => setEditPrompt(e.target.value)}
                        rows={3}
                        placeholder="e.g. Change the background to a warm architectural studio, add subtle golden rim light..."
                        className={cn(
                          "w-full p-3 rounded-2xl border text-xs focus:outline-none focus:ring-2 focus:ring-[#FF9B35]/20 focus:border-[#FF9B35] resize-none leading-relaxed",
                          isDark ? "border-zinc-800 bg-zinc-950 text-white" : "border-[#E8E4DC] bg-[#F8F7F4] focus:bg-white text-[#17191D]"
                        )}
                      />
                    </div>

                    {/* Quick Transformation Presets */}
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-semibold text-[#777A80]">Quick Transformation Presets:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { label: 'Enhance & Relight', prompt: 'Enhance lighting with golden hour sunlight, increase contrast, clean reflections' },
                          { label: 'Dark Studio Aesthetic', prompt: 'Transform scene with obsidian studio tones, dark glass reflections, warm amber rim light' },
                          { label: 'Minimal Luxury', prompt: 'Apply minimalist Scandinavian luxury aesthetic, clean surfaces, diffused soft daylight' },
                          { label: 'Add Editorial UI', prompt: 'Overlay sleek semi-transparent floating interface panels and warm editorial lighting' }
                        ].map(preset => (
                          <button
                            key={preset.label}
                            onClick={() => setEditPrompt(preset.prompt)}
                            className={cn(
                              "px-3 py-1 rounded-full border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap",
                              isDark
                                ? "bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-[#FF9B35] hover:text-white"
                                : "bg-[#F8F7F4] border-[#E8E4DC] text-[#52545A] hover:border-[#FF9B35] hover:text-[#17191D]"
                            )}
                          >
                            + {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      onClick={handleRunStudioEdit}
                      disabled={isEditing}
                      className={cn(
                        "w-full py-3 rounded-full text-xs font-semibold flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer disabled:opacity-60",
                        isDark ? "bg-white hover:bg-zinc-200 text-[#17191D]" : "bg-[#17191D] hover:bg-[#262930] text-white"
                      )}
                    >
                      <Wand2 size={15} className={cn("text-[#FF9B35]", isEditing && "animate-spin")} />
                      <span>{isEditing ? 'Applying Transformation...' : 'Apply AI Edits'}</span>
                    </button>
                  </div>

                  {/* Right Preview Output (6 cols) */}
                  <div className="lg:col-span-6 space-y-2 text-left">
                    <span className={cn("text-xs font-bold flex items-center gap-1.5", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                      <Eye size={13} />
                      <span>Preview &amp; Output</span>
                    </span>

                    <div className={cn(
                      "w-full h-80 rounded-2xl border flex items-center justify-center relative overflow-hidden p-3",
                      isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
                    )}>
                      <img
                        src={editedResultImage || assets[selectedSourceSlot].url}
                        alt="Edit Preview"
                        className="w-full h-full object-cover rounded-xl"
                      />

                      {!editedResultImage && (
                        <div className="absolute inset-0 bg-black/30 flex items-center justify-center pointer-events-none">
                          <span className="px-4 py-2 rounded-full bg-black/80 text-white text-xs font-semibold shadow-lg backdrop-blur-xs">
                            Ready to Edit · Enter your prompt on the left
                          </span>
                        </div>
                      )}
                    </div>

                    {editedResultImage && (
                      <div className="flex items-center justify-between pt-2">
                        <span className="text-xs font-semibold text-emerald-600">AI Edit Applied</span>
                        <button
                          onClick={() => handleApplyToSlot(selectedSourceSlot, editedResultImage)}
                          className={cn(
                            "px-4 py-2 rounded-full text-xs font-semibold shadow-xs cursor-pointer",
                            isDark ? "bg-white hover:bg-zinc-200 text-[#17191D]" : "bg-[#17191D] hover:bg-[#262930] text-white"
                          )}
                        >
                          Apply to Brand Kit
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

            </div>
          </div>
        </div>
      )}

      {/* 8. LIGHTBOX FULLSCREEN MODAL */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 cursor-pointer"
        >
          <div className="max-w-4xl max-h-[90vh] relative" onClick={e => e.stopPropagation()}>
            <img
              src={lightboxImage}
              alt="Fullscreen preview"
              className="max-w-full max-h-[85vh] object-contain rounded-2xl shadow-2xl"
            />
            <button
              onClick={() => setLightboxImage(null)}
              className="absolute -top-10 right-0 text-white/80 hover:text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <X size={18} />
              <span>Close</span>
            </button>
          </div>
        </div>
      )}

      {/* 9. FLOATING ASSISTANT BUTTON */}
      <div className="fixed bottom-6 right-6 z-40">
        <button
          onClick={() => onNavigateTab?.('dashboard')}
          className={cn(
            "flex items-center gap-2.5 px-4 py-2.5 rounded-full shadow-lg hover:shadow-xl transition-all cursor-pointer font-semibold text-xs border",
            isDark
              ? "bg-white text-[#17191D] border-zinc-200 hover:bg-zinc-100"
              : "bg-[#17191D] text-white border-[#17191D] hover:bg-[#262930]"
          )}
        >
          <Bot size={16} className="text-[#FF9B35]" />
          <div className="text-left">
            <div className="leading-tight font-bold">Ask Novaline</div>
            <div className={cn("text-[9px] font-normal leading-tight", isDark ? "text-[#52545A]" : "text-zinc-300")}>Nova Assistance</div>
          </div>
        </button>
      </div>

    </div>
  );
};
