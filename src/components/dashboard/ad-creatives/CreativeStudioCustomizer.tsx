import React, { useState, useRef } from 'react';
import { 
  Sparkles, 
  Download, 
  Copy, 
  Check, 
  Upload, 
  RefreshCw, 
  Layers, 
  Palette, 
  Type, 
  Image as ImageIcon, 
  Phone, 
  Globe, 
  Share2, 
  Sliders, 
  X,
  Maximize2,
  FileCheck,
  Zap,
  ArrowRight,
  Shield,
  Tag
} from 'lucide-react';
import { toast } from 'react-toastify';
import { toPng, toBlob, toJpeg } from 'html-to-image';
import { 
  CreativeDesignVariant, 
  CreativeAspectRatio, 
  CreativeArchetype, 
  CreativeColorPalette 
} from '../../../types/creativeEngine';
import { CreativeVariationRenderer } from './CreativeVariationRenderer';
import { cn } from '../../../lib/utils';
import { useBrandContext } from '../../../contexts/BrandContext';
import { LOCAL_STOCK_GALLERY, sanitizeSafeImageUrl } from '../../../services/adCreativeService';

// Curated Accent Presets
const ACCENT_COLOR_PRESETS = [
  { id: 'crimson', name: 'Crimson Red', primary: '#111111', secondary: '#DC2626', accent: '#DC2626', bg: '#09090b', text: '#FFFFFF' },
  { id: 'gold', name: 'Royal Gold', primary: '#0c0a09', secondary: '#F59E0B', accent: '#D97706', bg: '#1c1917', text: '#FFFFFF' },
  { id: 'indigo', name: 'Hyper Indigo', primary: '#0f172a', secondary: '#6366F1', accent: '#4F46E5', bg: '#020617', text: '#FFFFFF' },
  { id: 'emerald', name: 'Cyber Emerald', primary: '#022c22', secondary: '#10B981', accent: '#059669', bg: '#064e3b', text: '#FFFFFF' },
  { id: 'rose', name: 'Rose Ruby', primary: '#18181b', secondary: '#F43F5E', accent: '#E11D48', bg: '#09090b', text: '#FFFFFF' },
  { id: 'amber_cream', name: 'Editorial Cream', primary: '#FBF8F3', secondary: '#D97706', accent: '#B45309', bg: '#292524', text: '#FAF8F5' },
  { id: 'cyan', name: 'Electric Cyan', primary: '#082f49', secondary: '#06B6D4', accent: '#0891B2', bg: '#0c4a6e', text: '#FFFFFF' },
  { id: 'obsidian', name: 'Obsidian Minimal', primary: '#000000', secondary: '#A1A1AA', accent: '#E4E4E7', bg: '#18181B', text: '#FAFAFA' }
];

// Curated Local Studio Image Presets
const STOCK_IMAGE_PRESETS = LOCAL_STOCK_GALLERY.map(item => ({
  id: item.id,
  label: item.title,
  url: item.url
}));

// Direct-Response Copy Hooks
const COPY_HOOK_PRESETS = [
  {
    prefix: 'DIRECT-RESPONSE MARKETING',
    mainText: 'SCALE YOUR REVENUE WITH',
    focusScriptWord: 'High-Converting Ads',
    subhead: 'Engineered for maximum CTR, scroll-stopping engagement, and predictable customer acquisition.',
    bullets: [
      'Omnichannel Campaign Scaling',
      'Autonomous Dynamic Creative Suite',
      'Full-Funnel CRO & ROAS Optimization'
    ],
    cta: 'Claim Free Strategy Audit'
  },
  {
    prefix: 'AUTONOMOUS MARKETING PIPELINE',
    mainText: 'ELIMINATE AD FATIGUE WITH',
    focusScriptWord: 'AI Creative Power',
    subhead: 'Generate hundreds of on-brand, high-converting banner variations in seconds without agencies.',
    bullets: [
      '1-Click Multi-Format Export',
      'Automated Brand Kit Data Sync',
      'Real-Time CTR Analytics Engine'
    ],
    cta: 'Start Free Trial Today'
  },
  {
    prefix: 'HIGH-TICKET CLIENT ACQUISITION',
    mainText: 'FILL YOUR PIPELINE WITH',
    focusScriptWord: 'Qualified Buyers',
    subhead: 'Direct-response system designed to book high-value discovery calls on pure autopilot.',
    bullets: [
      'Hyper-Targeted B2B Messaging',
      'Automated Qualification Funnel',
      '100% Guaranteed Show-Up Rate'
    ],
    cta: 'Book Discovery Session'
  }
];

const ARCHETYPE_OPTIONS: { id: CreativeArchetype; label: string; desc: string }[] = [
  { id: 'dynamic_crimson_wave', label: 'Dynamic Crimson Wave', desc: '48/52 split, SVG double wave & red ribbon' },
  { id: 'corporate_split_swoop', label: 'Corporate Split Vector', desc: 'Organic curve swoop, circular cutout & checkmarks' },
  { id: 'hospitality_flyer_shield', label: 'Hospitality / Event Flyer', desc: 'Crimson shield container, dual circular cutouts & stamp' },
  { id: 'editorial_carousel_master', label: 'Editorial Magazine Master', desc: 'Full-bleed photography, hairline perimeter & serif fonts' },
  { id: 'minimal_gradient_quote', label: 'Minimal Pastel Quote', desc: 'Gradient mesh, oversized sans, search pill & social' },
  { id: 'tech_saas_bento', label: 'Tech SaaS Bento', desc: 'Dark glassmorphism, glowing accents & bento chips' }
];

interface CreativeStudioCustomizerProps {
  variant?: CreativeDesignVariant | null;
  onUpdateVariant: (updated: CreativeDesignVariant) => void;
  onClose: () => void;
  brandImages?: { id: string; url: string; label: string }[];
  brandLogoUrl?: string;
  isDark?: boolean;
}

export const CreativeStudioCustomizer: React.FC<CreativeStudioCustomizerProps> = ({
  variant,
  onUpdateVariant,
  onClose,
  brandImages = [],
  brandLogoUrl,
  isDark = true
}) => {
  const { blueprint } = useBrandContext();

  const defaultBrand = blueprint?.businessName || 'NovaContent Pro';
  const defaultWebsite = blueprint?.contactInfo?.websiteUrl || 'www.novacontent.ai';
  const defaultPhone = blueprint?.contactInfo?.phone || '+1 (800) 555-0199';
  const defaultPrimaryColor = blueprint?.brandTokens?.colors?.primary || '#111111';
  const defaultAccentColor = blueprint?.brandTokens?.colors?.accent || '#DC2626';

  // Build initial variant data or fallback blank template
  const initialVariantData: CreativeDesignVariant = variant ? { ...variant } : {
    id: `custom_${Date.now()}`,
    title: 'Custom Brand Creative',
    archetype: 'dynamic_crimson_wave',
    aspectRatio: '1:1',
    headline: {
      prefix: 'DIRECT-RESPONSE MARKETING',
      mainText: `SCALE ${defaultBrand.toUpperCase()} WITH`,
      focusScriptWord: 'High-Converting Ads',
      suffix: ''
    },
    subhead: `Engineered for maximum CTR, scroll-stopping engagement, and predictable revenue growth for ${defaultBrand}.`,
    badge: {
      text: 'Verified Strategy',
      type: 'pill',
      discountValue: '20% OFF FIRST LAUNCH'
    },
    bulletPoints: [
      'Omnichannel Campaign Scaling',
      'AI Automated Dynamic Creative',
      'High-CTR Conversion Strategy'
    ],
    ctaButton: {
      text: 'Claim Free Strategy Audit',
      icon: 'arrow'
    },
    contactInfo: {
      phone: defaultPhone,
      website: defaultWebsite
    },
    meta: {
      authorOrBrand: defaultBrand,
      categoryTag: 'Ad Creative Pro',
      slideCounter: 'Slide 01'
    },
    decorative: {
      showVectorLoop: true,
      showDoodleArrow: true,
      doodleArrowLabel: 'Guaranteed 3x Higher ROAS',
      showPerimeterFrame: true,
      showDotGrid: true
    },
    images: {
      primaryUrl: brandImages[0]?.url || STOCK_IMAGE_PRESETS[0].url,
      primarySlot: 'hero',
      secondaryUrl: STOCK_IMAGE_PRESETS[4].url,
      secondarySlot: 'feature'
    },
    palette: {
      id: 'custom_palette',
      name: 'Custom',
      primary: defaultPrimaryColor,
      secondary: defaultAccentColor,
      accent: defaultAccentColor,
      background: '#111111',
      surface: '#1c1917',
      textPrimary: '#FFFFFF',
      textSecondary: '#D4D4D8',
      border: '#27272A',
      badgeBg: defaultAccentColor,
      badgeText: '#FFFFFF'
    },
    typography: {
      headingFont: 'sans_heavy',
      accentFont: 'script_italic'
    }
  };

  const [currentVariant, setCurrentVariant] = useState<CreativeDesignVariant>(initialVariantData);
  const [aspectRatio, setAspectRatio] = useState<CreativeAspectRatio>(currentVariant.aspectRatio || '1:1');
  const [activeTab, setActiveTab] = useState<'copy' | 'style' | 'media' | 'tokens' | 'layout'>('copy');
  const [customImageUrl, setCustomImageUrl] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [copiedSuccess, setCopiedSuccess] = useState(false);

  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync aspect ratio change
  const handleRatioChange = (ratio: CreativeAspectRatio) => {
    setAspectRatio(ratio);
    setCurrentVariant(prev => {
      const updated = { ...prev, aspectRatio: ratio };
      onUpdateVariant(updated);
      return updated;
    });
  };

  // Helper to update root level or nested variant fields
  const handleUpdate = (updater: (prev: CreativeDesignVariant) => CreativeDesignVariant) => {
    setCurrentVariant(prev => {
      const updated = updater(prev);
      onUpdateVariant(updated);
      return updated;
    });
  };

  // AI 1-Click Hook Remix
  const handleAiHookRemix = () => {
    const randomPreset = COPY_HOOK_PRESETS[Math.floor(Math.random() * COPY_HOOK_PRESETS.length)];
    handleUpdate(prev => ({
      ...prev,
      headline: {
        ...prev.headline,
        prefix: randomPreset.prefix,
        mainText: randomPreset.mainText,
        focusScriptWord: randomPreset.focusScriptWord
      },
      subhead: randomPreset.subhead,
      bulletPoints: [...randomPreset.bullets],
      ctaButton: {
        ...prev.ctaButton,
        text: randomPreset.cta
      }
    }));
    toast.success('Applied direct-response hook remix!');
  };

  // Apply Color Preset
  const handleApplyPalettePreset = (preset: typeof ACCENT_COLOR_PRESETS[0]) => {
    handleUpdate(prev => ({
      ...prev,
      palette: {
        ...prev.palette,
        primary: preset.primary,
        secondary: preset.secondary,
        accent: preset.accent,
        background: preset.bg,
        textPrimary: preset.text,
        badgeBg: preset.secondary
      }
    }));
    toast.success(`Applied ${preset.name} palette!`);
  };

  // Upload Local Image
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please upload a valid image file (PNG, JPG, WebP).');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) {
        handleUpdate(prev => ({
          ...prev,
          images: {
            ...prev.images,
            primaryUrl: result
          }
        }));
        toast.success('Custom image uploaded & applied!');
      }
    };
    reader.readAsDataURL(file);
  };

  // Export PNG (2x Native Resolution)
  const handleExportPng = async () => {
    if (!canvasContainerRef.current) return;
    setIsExporting(true);

    try {
      const dataUrl = await toPng(canvasContainerRef.current, {
        quality: 1,
        pixelRatio: 2,
        cacheBust: true,
        skipFonts: true
      });

      const filename = `${currentVariant.title.toLowerCase().replace(/\s+/g, '_')}_${aspectRatio.replace(':', '_')}.png`;
      const link = document.createElement('a');
      link.download = filename;
      link.href = dataUrl;
      link.click();
      toast.success(`Exported ${filename} (High-Res 2x)!`);
    } catch (err) {
      console.error('Export error:', err);
      toast.error('Failed to render export image.');
    } finally {
      setIsExporting(false);
    }
  };

  // Export JPEG
  const handleExportJpeg = async () => {
    if (!canvasContainerRef.current) return;
    setIsExporting(true);

    try {
      const dataUrl = await toJpeg(canvasContainerRef.current, {
        quality: 0.95,
        pixelRatio: 2,
        cacheBust: true,
        skipFonts: true
      });

      const filename = `${currentVariant.title.toLowerCase().replace(/\s+/g, '_')}_${aspectRatio.replace(':', '_')}.jpg`;
      const link = document.createElement('a');
      link.download = filename;
      link.href = dataUrl;
      link.click();
      toast.success('Exported JPEG!');
    } catch (err) {
      toast.error('Export failed.');
    } finally {
      setIsExporting(false);
    }
  };

  // Copy to Clipboard
  const handleCopyClipboard = async () => {
    if (!canvasContainerRef.current) return;

    try {
      const blob = await toBlob(canvasContainerRef.current, {
        pixelRatio: 2,
        cacheBust: true,
        skipFonts: true
      });

      if (blob && navigator.clipboard) {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blob })
        ]);
        setCopiedSuccess(true);
        setTimeout(() => setCopiedSuccess(false), 2500);
        toast.success('Creative image copied to clipboard!');
      }
    } catch (err) {
      toast.error('Could not copy directly to clipboard. Use Export PNG instead.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-md animate-fade-in overflow-y-auto">
      
      <div className={cn(
        "w-full max-w-6xl rounded-3xl border flex flex-col shadow-2xl overflow-hidden my-auto max-h-[95vh]",
        isDark ? "bg-zinc-950 border-zinc-800 text-zinc-100" : "bg-white border-[#E8E4DC] text-[#17191D]"
      )}>
        
        {/* 1. TOP STUDIO HEADER */}
        <div className={cn(
          "px-6 py-4 border-b flex flex-wrap items-center justify-between gap-4",
          isDark ? "border-zinc-800 bg-zinc-900" : "border-[#E8E4DC] bg-[#F8F7F4]"
        )}>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-bold text-sm bg-nc-gradient shadow-sm">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="font-bold text-base tracking-tight">
                  Creative Customizer Studio
                </h2>
                <span className={cn(
                  "px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border",
                  isDark ? "bg-zinc-950 text-[#FF9B35] border-zinc-800" : "bg-[#FFF5EC] text-[#C8640A] border-[#FAD8B8]"
                )}>
                  {currentVariant.archetype.replace(/_/g, ' ')}
                </span>
              </div>
              <p className={cn("text-xs", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                Direct-response copy, color palettes, brand assets, and multi-format export.
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleAiHookRemix}
              className={cn(
                "flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer",
                isDark ? "bg-zinc-950 hover:bg-zinc-800 text-zinc-200 border-zinc-700" : "bg-white hover:bg-[#F8F7F4] text-[#17191D] border-[#E8E4DC]"
              )}
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#FF9B35]" />
              <span>AI Hook Remix</span>
            </button>

            <button
              onClick={handleCopyClipboard}
              className={cn(
                "flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer",
                isDark ? "bg-zinc-950 hover:bg-zinc-800 text-zinc-200 border-zinc-700" : "bg-white hover:bg-[#F8F7F4] text-[#17191D] border-[#E8E4DC]"
              )}
            >
              {copiedSuccess ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-[#FF9B35]" />}
              <span>{copiedSuccess ? 'Copied!' : 'Copy'}</span>
            </button>

            <button
              onClick={handleExportPng}
              disabled={isExporting}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold text-white bg-nc-gradient shadow-sm transition-all cursor-pointer hover:opacity-95 disabled:opacity-50 tabular-nums"
            >
              <Download className={cn("w-3.5 h-3.5", isExporting && "animate-spin")} />
              <span>{isExporting ? 'Exporting...' : 'Export PNG (2x)'}</span>
            </button>

            <button
              onClick={onClose}
              className={cn(
                "p-1.5 rounded-full border transition-colors cursor-pointer ml-1",
                isDark ? "border-zinc-800 hover:bg-zinc-800 text-zinc-400 hover:text-white" : "border-[#E8E4DC] hover:bg-[#F2EFE9] text-[#777A80] hover:text-[#17191D]"
              )}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 2. MAIN SPLIT STUDIO WORKSPACE */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 overflow-y-auto flex-1 items-start">
          
          {/* LEFT: Live Interactive Preview */}
          <div className="lg:col-span-5 space-y-4 flex flex-col items-center sticky top-0">
            
            {/* Aspect Ratio Selector */}
            <div className={cn(
              "flex items-center p-1 rounded-2xl border w-full justify-between gap-1",
              isDark ? "bg-zinc-900 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
            )}>
              {[
                { id: '1:1', label: '1:1 Square', sub: '1080x1080' },
                { id: '4:5', label: '4:5 Portrait', sub: '1080x1350' },
                { id: '9:16', label: '9:16 Story', sub: '1080x1920' },
                { id: '16:9', label: '16:9 Landscape', sub: '1200x628' },
              ].map(ratio => (
                <button
                  key={ratio.id}
                  onClick={() => handleRatioChange(ratio.id as CreativeAspectRatio)}
                  className={cn(
                    "flex-1 py-1.5 px-2 rounded-xl text-xs font-semibold transition-all cursor-pointer text-center",
                    aspectRatio === ratio.id
                      ? (isDark ? "bg-zinc-800 text-white shadow-xs font-bold" : "bg-white text-[#17191D] shadow-xs font-bold")
                      : (isDark ? "text-zinc-400 hover:text-zinc-200" : "text-[#777A80] hover:text-[#17191D]")
                  )}
                >
                  <div>{ratio.label}</div>
                  <div className="text-[9px] font-mono opacity-60 tabular-nums">{ratio.sub}</div>
                </button>
              ))}
            </div>

            {/* Live Canvas Render Target */}
            <div
              ref={canvasContainerRef}
              className="w-full max-w-[440px] rounded-2xl overflow-hidden shadow-2xl border border-zinc-800 relative transition-all"
            >
              <CreativeVariationRenderer
                variant={currentVariant}
                aspectRatio={aspectRatio}
                brandLogoUrl={brandLogoUrl}
              />
            </div>

            {/* Canvas Footnote */}
            <div className={cn("flex items-center justify-between w-full max-w-[440px] text-[11px] font-mono px-2", isDark ? "text-zinc-400" : "text-[#777A80]")}>
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>Live Rendering Active</span>
              </span>
              <span>Target: Native High-Res</span>
            </div>

          </div>

          {/* RIGHT: Structured Control Panel */}
          <div className="lg:col-span-7 space-y-4">
            
            {/* Tabs */}
            <div className={cn(
              "flex items-center gap-1 p-1 rounded-2xl border",
              isDark ? "bg-zinc-900 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
            )}>
              {[
                { id: 'copy', label: 'Copy & Hooks', icon: Type },
                { id: 'style', label: 'Colors & Style', icon: Palette },
                { id: 'media', label: 'Assets & Media', icon: ImageIcon },
                { id: 'tokens', label: 'Tokens & Badges', icon: Tag },
                { id: 'layout', label: 'Archetype', icon: Layers }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={cn(
                    "flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer",
                    activeTab === tab.id
                      ? (isDark ? "bg-zinc-800 text-white shadow-xs" : "bg-white text-[#17191D] shadow-xs")
                      : (isDark ? "text-zinc-400 hover:text-zinc-200" : "text-[#777A80] hover:text-[#17191D]")
                  )}
                >
                  <tab.icon className="w-3.5 h-3.5 text-[#FF9B35]" />
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            {/* TAB 1: COPY & HOOKS */}
            {activeTab === 'copy' && (
              <div className="space-y-4">
                
                {/* Headline Architecture */}
                <div className={cn(
                  "p-4 rounded-2xl border space-y-3",
                  isDark ? "bg-zinc-900/50 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
                )}>
                  <h4 className={cn("text-xs font-bold uppercase tracking-wider flex items-center justify-between", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                    <span>Headline Architecture</span>
                    <span className="text-[10px] font-semibold text-[#FF9B35]">AIDA Framework</span>
                  </h4>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={cn("text-[11px] font-medium block mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Eyebrow / Prefix</label>
                      <input
                        type="text"
                        value={currentVariant.headline.prefix || ''}
                        onChange={(e) => handleUpdate(prev => ({
                          ...prev,
                          headline: { ...prev.headline, prefix: e.target.value }
                        }))}
                        className={cn(
                          "w-full px-3 py-1.5 rounded-xl text-xs border font-medium focus:outline-hidden focus:border-[#FF9B35]",
                          isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
                        )}
                        placeholder="e.g. DIRECT-RESPONSE MARKETING"
                      />
                    </div>

                    <div>
                      <label className={cn("text-[11px] font-medium block mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Main Heading</label>
                      <input
                        type="text"
                        value={currentVariant.headline.mainText}
                        onChange={(e) => handleUpdate(prev => ({
                          ...prev,
                          headline: { ...prev.headline, mainText: e.target.value }
                        }))}
                        className={cn(
                          "w-full px-3 py-1.5 rounded-xl text-xs border font-bold focus:outline-hidden focus:border-[#FF9B35]",
                          isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
                        )}
                        placeholder="SCALE YOUR BRAND WITH"
                      />
                    </div>
                  </div>

                  <div>
                    <label className={cn("text-[11px] font-medium block mb-1 flex items-center justify-between", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                      <span>Focus Script Keyword (Accented / Circled)</span>
                      <span className="text-[10px] font-semibold text-[#FF9B35]">Thumb-Stopper</span>
                    </label>
                    <input
                      type="text"
                      value={currentVariant.headline.focusScriptWord || ''}
                      onChange={(e) => handleUpdate(prev => ({
                        ...prev,
                        headline: { ...prev.headline, focusScriptWord: e.target.value }
                      }))}
                      className={cn(
                        "w-full px-3 py-1.5 rounded-xl text-xs border font-bold focus:outline-hidden focus:border-[#FF9B35]",
                        isDark ? "bg-zinc-950 border-zinc-800 text-[#FF9B35]" : "bg-white border-[#E8E4DC] text-[#C8640A]"
                      )}
                      placeholder="High-Converting Ads"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-medium text-zinc-400 block mb-1">Sub-Headline / Core Guarantee</label>
                    <textarea
                      rows={2}
                      value={currentVariant.subhead}
                      onChange={(e) => handleUpdate(prev => ({
                        ...prev,
                        subhead: e.target.value
                      }))}
                      className={cn(
                        "w-full px-3 py-1.5 rounded-xl text-xs border font-medium resize-none focus:outline-hidden focus:border-[#FF9B35]",
                        isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
                      )}
                      placeholder="Engineered for maximum CTR..."
                    />
                  </div>
                </div>

                {/* Bullet Points */}
                <div className={cn(
                  "p-4 rounded-2xl border space-y-3",
                  isDark ? "bg-zinc-900/50 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
                )}>
                  <h4 className={cn("text-xs font-bold uppercase tracking-wider flex items-center justify-between", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                    <span>Value Benefit Checklist</span>
                    <span className="text-[10px] font-semibold text-emerald-500">3-4 Bullet Stack</span>
                  </h4>

                  {currentVariant.bulletPoints.map((bullet, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <div 
                        className="w-5 h-5 rounded-full flex items-center justify-center text-white font-bold text-[10px] shrink-0 tabular-nums"
                        style={{ backgroundColor: currentVariant.palette.secondary }}
                      >
                        {idx + 1}
                      </div>
                      <input
                        type="text"
                        value={bullet}
                        onChange={(e) => {
                          const updated = [...currentVariant.bulletPoints];
                          updated[idx] = e.target.value;
                          handleUpdate(prev => ({ ...prev, bulletPoints: updated }));
                        }}
                        className={cn(
                          "w-full px-3 py-1.5 rounded-xl text-xs border font-medium focus:outline-hidden focus:border-[#FF9B35]",
                          isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
                        )}
                        placeholder={`Benefit #${idx + 1}`}
                      />
                    </div>
                  ))}
                </div>

                {/* CTA Button */}
                <div className={cn(
                  "p-4 rounded-2xl border space-y-2",
                  isDark ? "bg-zinc-900/50 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
                )}>
                  <label className={cn("text-[11px] font-medium block", isDark ? "text-zinc-400" : "text-[#52545A]")}>CTA Button Text</label>
                  <input
                    type="text"
                    value={currentVariant.ctaButton.text}
                    onChange={(e) => handleUpdate(prev => ({
                      ...prev,
                      ctaButton: { ...prev.ctaButton, text: e.target.value }
                    }))}
                    className={cn(
                      "w-full px-3 py-1.5 rounded-xl text-xs border font-bold focus:outline-hidden focus:border-[#FF9B35]",
                      isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
                    )}
                    placeholder="Claim Free Strategy Audit"
                  />
                </div>

              </div>
            )}

            {/* TAB 2: COLORS & STYLE */}
            {activeTab === 'style' && (
              <div className="space-y-4">
                
                {/* Palette Presets */}
                <div className={cn(
                  "p-4 rounded-2xl border space-y-3",
                  isDark ? "bg-zinc-900/50 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
                )}>
                  <h4 className={cn("text-xs font-bold uppercase tracking-wider", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                    Curated Color Palette Themes
                  </h4>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {ACCENT_COLOR_PRESETS.map(preset => (
                      <button
                        key={preset.id}
                        onClick={() => handleApplyPalettePreset(preset)}
                        className={cn(
                          "p-2.5 rounded-2xl border flex items-center gap-2.5 transition-all cursor-pointer text-left",
                          currentVariant.palette.secondary === preset.secondary
                            ? isDark
                              ? "border-[#FF9B35] ring-1 ring-[#FF9B35]/30 bg-zinc-800 font-bold"
                              : "border-[#FF9B35] ring-1 ring-[#FF9B35]/30 bg-[#FFF5EC] font-bold"
                            : isDark ? "border-zinc-800 bg-zinc-950 hover:border-zinc-700" : "border-[#E8E4DC] bg-white hover:border-[#D5CFC4]"
                        )}
                      >
                        <span 
                          className="w-4 h-4 rounded-full shrink-0 shadow-xs border border-white/20"
                          style={{ backgroundColor: preset.secondary }}
                        />
                        <span className="text-xs truncate">{preset.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom Color Overrides */}
                <div className={cn(
                  "p-4 rounded-2xl border space-y-3",
                  isDark ? "bg-zinc-900/50 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
                )}>
                  <h4 className={cn("text-xs font-bold uppercase tracking-wider", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                    Custom Color Overrides
                  </h4>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-[11px] font-medium text-zinc-400 block mb-1">Accent / Wave</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={currentVariant.palette.secondary || '#DC2626'}
                          onChange={(e) => handleUpdate(prev => ({
                            ...prev,
                            palette: { ...prev.palette, secondary: e.target.value, accent: e.target.value }
                          }))}
                          className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                        />
                        <input
                          type="text"
                          value={currentVariant.palette.secondary || '#DC2626'}
                          onChange={(e) => handleUpdate(prev => ({
                            ...prev,
                            palette: { ...prev.palette, secondary: e.target.value, accent: e.target.value }
                          }))}
                          className={cn(
                            "w-full px-2 py-1 rounded text-xs font-mono border",
                            isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-white border-zinc-300 text-zinc-900"
                          )}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-medium text-zinc-400 block mb-1">Background Base</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={currentVariant.palette.background || '#111111'}
                          onChange={(e) => handleUpdate(prev => ({
                            ...prev,
                            palette: { ...prev.palette, background: e.target.value }
                          }))}
                          className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                        />
                        <input
                          type="text"
                          value={currentVariant.palette.background || '#111111'}
                          onChange={(e) => handleUpdate(prev => ({
                            ...prev,
                            palette: { ...prev.palette, background: e.target.value }
                          }))}
                          className={cn(
                            "w-full px-2 py-1 rounded text-xs font-mono border",
                            isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-white border-zinc-300 text-zinc-900"
                          )}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-medium text-zinc-400 block mb-1">Primary Surface</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={currentVariant.palette.primary || '#111111'}
                          onChange={(e) => handleUpdate(prev => ({
                            ...prev,
                            palette: { ...prev.palette, primary: e.target.value }
                          }))}
                          className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                        />
                        <input
                          type="text"
                          value={currentVariant.palette.primary || '#111111'}
                          onChange={(e) => handleUpdate(prev => ({
                            ...prev,
                            palette: { ...prev.palette, primary: e.target.value }
                          }))}
                          className={cn(
                            "w-full px-2 py-1 rounded text-xs font-mono border",
                            isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-white border-zinc-300 text-zinc-900"
                          )}
                        />
                      </div>
                    </div>
                  </div>
                </div>

              </div>
            )}

            {/* TAB 3: MEDIA & ASSETS */}
            {activeTab === 'media' && (
              <div className="space-y-4">
                
                {/* Brand Kit Linked Assets */}
                {brandImages.length > 0 && (
                  <div className={cn(
                    "p-4 rounded-2xl border space-y-2.5",
                    isDark ? "bg-zinc-900/50 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
                  )}>
                    <h4 className={cn("text-xs font-bold uppercase tracking-wider", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                      Linked Brand Kit Assets
                    </h4>

                    <div className="grid grid-cols-3 gap-3">
                      {brandImages.map(img => (
                        <div
                          key={img.id}
                          onClick={() => handleUpdate(prev => ({
                            ...prev,
                            images: { ...prev.images, primaryUrl: img.url }
                          }))}
                          className={cn(
                            "p-2 rounded-2xl border text-center space-y-1.5 transition-all cursor-pointer group",
                            currentVariant.images.primaryUrl === img.url
                              ? isDark
                                ? "border-[#FF9B35] ring-1 ring-[#FF9B35]/30 bg-zinc-800 font-bold"
                                : "border-[#FF9B35] ring-1 ring-[#FF9B35]/30 bg-[#FFF5EC] font-bold"
                              : isDark ? "border-zinc-800 bg-zinc-950 hover:border-zinc-700" : "border-[#E8E4DC] bg-white hover:border-[#D5CFC4]"
                          )}
                        >
                          <div className="h-16 rounded-xl overflow-hidden border border-zinc-800/30 bg-zinc-900">
                            <img src={img.url} alt={img.label} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                          </div>
                          <span className="text-[11px] block truncate">{img.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Curated Stock Library */}
                <div className={cn(
                  "p-4 rounded-2xl border space-y-2.5",
                  isDark ? "bg-zinc-900/50 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
                )}>
                  <h4 className={cn("text-xs font-bold uppercase tracking-wider", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                    Curated Direct-Response Photography
                  </h4>

                  <div className="grid grid-cols-3 gap-3">
                    {STOCK_IMAGE_PRESETS.map(stock => (
                      <div
                        key={stock.id}
                        onClick={() => handleUpdate(prev => ({
                          ...prev,
                          images: { ...prev.images, primaryUrl: stock.url }
                        }))}
                        className={cn(
                          "p-2 rounded-2xl border text-center space-y-1.5 transition-all cursor-pointer group",
                          currentVariant.images.primaryUrl === stock.url
                            ? isDark
                              ? "border-[#FF9B35] ring-1 ring-[#FF9B35]/30 bg-zinc-800 font-bold"
                              : "border-[#FF9B35] ring-1 ring-[#FF9B35]/30 bg-[#FFF5EC] font-bold"
                            : isDark ? "border-zinc-800 bg-zinc-950 hover:border-zinc-700" : "border-[#E8E4DC] bg-white hover:border-[#D5CFC4]"
                        )}
                      >
                      <div className="h-16 rounded-xl overflow-hidden border border-zinc-800/30 bg-zinc-900">
                          <img src={stock.url} alt={stock.label} referrerPolicy="no-referrer" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                        </div>
                        <span className="text-[11px] block truncate">{stock.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Upload or Custom URL */}
                <div className={cn(
                  "p-4 rounded-2xl border space-y-3",
                  isDark ? "bg-zinc-900/50 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
                )}>
                  <h4 className={cn("text-xs font-bold uppercase tracking-wider", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                    Upload Custom Image or Paste URL
                  </h4>

                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={customImageUrl}
                      onChange={(e) => setCustomImageUrl(e.target.value)}
                      placeholder="https://your-domain.com/creative-photo.jpg"
                      className={cn(
                        "flex-1 px-3 py-2 rounded-xl text-xs border font-mono focus:outline-hidden focus:border-[#FF9B35]",
                        isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
                      )}
                    />
                    <button
                      onClick={() => {
                        const safe = sanitizeSafeImageUrl(customImageUrl);
                        if (!safe) {
                          toast.error('Please enter a valid https://, http://, or image data URL.');
                          return;
                        }
                        handleUpdate(prev => ({
                          ...prev,
                          images: { ...prev.images, primaryUrl: safe }
                        }));
                        toast.success('Custom image applied!');
                      }}
                      className={cn(
                        "px-4 py-2 rounded-full text-xs font-bold cursor-pointer transition-colors",
                        isDark ? "bg-white text-[#17191D] hover:bg-zinc-200" : "bg-[#17191D] text-white hover:bg-[#2a2d35]"
                      )}
                    >
                      Apply URL
                    </button>
                  </div>

                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className={cn(
                        "w-full py-3 px-4 border border-dashed rounded-2xl flex items-center justify-center gap-2 text-xs font-semibold cursor-pointer transition-colors",
                        isDark ? "border-zinc-700 hover:border-[#FF9B35] bg-zinc-950" : "border-[#D5CFC4] hover:border-[#FF9B35] bg-white"
                      )}
                    >
                      <Upload className="w-4 h-4 text-[#FF9B35]" />
                      <span>Upload Image File from Computer</span>
                    </button>
                  </div>
                </div>

              </div>
            )}

            {/* TAB 4: TOKENS & BADGES */}
            {activeTab === 'tokens' && (
              <div className="space-y-4">
                
                {/* Brand Header */}
                <div className={cn(
                  "p-4 rounded-2xl border space-y-3",
                  isDark ? "bg-zinc-900/50 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
                )}>
                  <h4 className={cn("text-xs font-bold uppercase tracking-wider", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                    Brand Header Tokens
                  </h4>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={cn("text-[11px] font-medium block mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Brand / Author</label>
                      <input
                        type="text"
                        value={currentVariant.meta.authorOrBrand || ''}
                        onChange={(e) => handleUpdate(prev => ({
                          ...prev,
                          meta: { ...prev.meta, authorOrBrand: e.target.value }
                        }))}
                        className={cn(
                          "w-full px-3 py-1.5 rounded-xl text-xs border font-bold focus:outline-hidden focus:border-[#FF9B35]",
                          isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
                        )}
                      />
                    </div>

                    <div>
                      <label className={cn("text-[11px] font-medium block mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Category / Tagline</label>
                      <input
                        type="text"
                        value={currentVariant.meta.categoryTag || ''}
                        onChange={(e) => handleUpdate(prev => ({
                          ...prev,
                          meta: { ...prev.meta, categoryTag: e.target.value }
                        }))}
                        className={cn(
                          "w-full px-3 py-1.5 rounded-xl text-xs border font-medium focus:outline-hidden focus:border-[#FF9B35]",
                          isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
                        )}
                      />
                    </div>
                  </div>
                </div>

                {/* Badge & Stamp */}
                <div className={cn(
                  "p-4 rounded-2xl border space-y-3",
                  isDark ? "bg-zinc-900/50 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
                )}>
                  <h4 className={cn("text-xs font-bold uppercase tracking-wider", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                    High-CTR Trust Badge & Offer Stamp
                  </h4>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={cn("text-[11px] font-medium block mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Trust Pill Badge Text</label>
                      <input
                        type="text"
                        value={currentVariant.badge.text || ''}
                        onChange={(e) => handleUpdate(prev => ({
                          ...prev,
                          badge: { ...prev.badge, text: e.target.value }
                        }))}
                        className={cn(
                          "w-full px-3 py-1.5 rounded-xl text-xs border font-medium focus:outline-hidden focus:border-[#FF9B35]",
                          isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
                        )}
                        placeholder="e.g. Verified Architecture"
                      />
                    </div>

                    <div>
                      <label className={cn("text-[11px] font-medium block mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Discount Stamp Badge</label>
                      <input
                        type="text"
                        value={currentVariant.badge.discountValue || ''}
                        onChange={(e) => handleUpdate(prev => ({
                          ...prev,
                          badge: { ...prev.badge, discountValue: e.target.value }
                        }))}
                        className={cn(
                          "w-full px-3 py-1.5 rounded-xl text-xs border font-medium focus:outline-hidden focus:border-[#FF9B35]",
                          isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
                        )}
                        placeholder="e.g. 50% OFF TODAY"
                      />
                    </div>
                  </div>
                </div>

                {/* Contact Tokens */}
                <div className={cn(
                  "p-4 rounded-2xl border space-y-3",
                  isDark ? "bg-zinc-900/50 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
                )}>
                  <h4 className={cn("text-xs font-bold uppercase tracking-wider", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                    Footer Contact Information
                  </h4>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={cn("text-[11px] font-medium block mb-1 flex items-center gap-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                        <Phone className="w-3 h-3 text-[#FF9B35]" />
                        <span>Phone Number</span>
                      </label>
                      <input
                        type="text"
                        value={currentVariant.contactInfo.phone || ''}
                        onChange={(e) => handleUpdate(prev => ({
                          ...prev,
                          contactInfo: { ...prev.contactInfo, phone: e.target.value }
                        }))}
                        className={cn(
                          "w-full px-3 py-1.5 rounded-xl text-xs border font-mono focus:outline-hidden focus:border-[#FF9B35]",
                          isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
                        )}
                      />
                    </div>

                    <div>
                      <label className={cn("text-[11px] font-medium block mb-1 flex items-center gap-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                        <Globe className="w-3 h-3 text-[#FF9B35]" />
                        <span>Website URL</span>
                      </label>
                      <input
                        type="text"
                        value={currentVariant.contactInfo.website || ''}
                        onChange={(e) => handleUpdate(prev => ({
                          ...prev,
                          contactInfo: { ...prev.contactInfo, website: e.target.value }
                        }))}
                        className={cn(
                          "w-full px-3 py-1.5 rounded-xl text-xs border font-mono focus:outline-hidden focus:border-[#FF9B35]",
                          isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
                        )}
                      />
                    </div>
                  </div>
                </div>

              </div>
            )}

            {/* TAB 5: ARCHETYPE SWITCHER */}
            {activeTab === 'layout' && (
              <div className="space-y-4">
                <div className={cn(
                  "p-4 rounded-2xl border space-y-3",
                  isDark ? "bg-zinc-900/50 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
                )}>
                  <h4 className={cn("text-xs font-bold uppercase tracking-wider", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                    Switch Archetype Layout Engine
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {ARCHETYPE_OPTIONS.map(opt => (
                      <div
                        key={opt.id}
                        onClick={() => handleUpdate(prev => ({ ...prev, archetype: opt.id }))}
                        className={cn(
                          "p-3.5 rounded-2xl border text-left space-y-1 transition-all cursor-pointer",
                          currentVariant.archetype === opt.id
                            ? isDark
                              ? "border-[#FF9B35] ring-1 ring-[#FF9B35]/30 bg-zinc-800 font-bold"
                              : "border-[#FF9B35] ring-1 ring-[#FF9B35]/30 bg-[#FFF5EC] font-bold"
                            : isDark ? "border-zinc-800 bg-zinc-950 hover:border-zinc-700" : "border-[#E8E4DC] bg-white hover:border-[#D5CFC4]"
                        )}
                      >
                        <span className="text-xs font-bold block">{opt.label}</span>
                        <span className={cn("text-[11px] block leading-tight", isDark ? "text-zinc-400" : "text-[#777A80]")}>{opt.desc}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

          </div>

        </div>

        {/* 3. STUDIO FOOTER BAR */}
        <div className={cn(
          "px-6 py-3.5 border-t flex flex-wrap items-center justify-between gap-4",
          isDark ? "border-zinc-800 bg-zinc-900" : "border-[#E8E4DC] bg-[#F8F7F4]"
        )}>
          <div className={cn("flex items-center gap-2 text-xs", isDark ? "text-zinc-400" : "text-[#52545A]")}>
            <span className={cn("font-bold", isDark ? "text-white" : "text-[#17191D]")}>Ad Creative Studio Pro:</span>
            <span>Edit copy, assets, colors, and tokens with real-time responsive rendering.</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExportJpeg}
              disabled={isExporting}
              className={cn(
                "px-4 py-2 rounded-full text-xs font-bold border transition-colors cursor-pointer",
                isDark ? "bg-zinc-950 hover:bg-zinc-800 text-zinc-200 border-zinc-700" : "bg-white hover:bg-[#F2EFE9] text-[#17191D] border-[#E8E4DC]"
              )}
            >
              Export JPEG
            </button>

            <button
              onClick={handleExportPng}
              disabled={isExporting}
              className="flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-bold text-white bg-nc-gradient shadow-sm transition-all cursor-pointer hover:opacity-95 active:scale-95 disabled:opacity-50 tabular-nums"
            >
              <Download className={cn("w-3.5 h-3.5", isExporting && "animate-spin")} />
              <span>{isExporting ? 'Packaging...' : 'Export High-Res PNG (2x)'}</span>
            </button>
          </div>
        </div>

      </div>

    </div>
  );
};
