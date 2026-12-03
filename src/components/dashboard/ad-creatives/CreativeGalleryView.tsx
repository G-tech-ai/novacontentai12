import React, { useState, useRef } from 'react';
import { 
  Sparkles, 
  Download, 
  RefreshCw, 
  Layers, 
  Sliders, 
  Eye, 
  Edit3, 
  Copy, 
  Check, 
  FolderArchive,
  Image as ImageIcon,
  Palette,
  Maximize2,
  Share2,
  Plus
} from 'lucide-react';
import { toast } from 'react-toastify';
import { toPng, toJpeg, toBlob } from 'html-to-image';
import JSZip from 'jszip';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  CreativeDesignVariant, 
  CreativeAspectRatio, 
  CreativeArchetype 
} from '../../../types/creativeEngine';
import { CreativeVariationRenderer } from './CreativeVariationRenderer';
import { cn } from '../../../lib/utils';

interface CreativeGalleryViewProps {
  variants?: CreativeDesignVariant[];
  selectedVariantId?: string;
  onSelectVariant?: (variantId: string) => void;
  onCustomizeVariant?: (variant: CreativeDesignVariant) => void;
  onStartBlankCanvas?: () => void;
  onRegenerateAll?: () => void;
  brandLogoUrl?: string;
  isDark?: boolean;
}

const DEFAULT_FALLBACK_VARIANTS: CreativeDesignVariant[] = [
  {
    id: 'var-1',
    title: 'High-Converting Sales Engine',
    aspectRatio: '1:1',
    archetype: 'direct_response',
    palette: {
      id: 'violet_crimson',
      name: 'Violet Flame',
      primary: '#090d16',
      secondary: '#7c3aed',
      accent: '#6366f1',
      bg: '#05070d',
      text: '#ffffff'
    },
    headline: {
      prefix: 'HIGH-CONVERTING FUNNEL ARCHITECTURE',
      mainText: 'SCALE YOUR REVENUE WITH',
      focusScriptWord: 'Autonomous AI Growth'
    },
    subhead: 'Eliminate ad fatigue and launch high-converting multi-format creatives in 20 minutes.',
    bulletPoints: [
      'Omnichannel Multi-Format Export',
      'Unified Brand Token Sync',
      'Direct-Response CRO Hooks'
    ],
    ctaButton: { text: 'Claim Access Free →' },
    images: { overlayGradient: 'linear-gradient(135deg, #1e1035 0%, #090d16 100%)' },
    meta: { urgencyTag: '20-MIN LAUNCH' },
    badge: { text: 'Conversion Ready' }
  },
  {
    id: 'var-2',
    title: 'Executive Growth Suite',
    aspectRatio: '1:1',
    archetype: 'minimal_editorial',
    palette: {
      id: 'emerald_cyber',
      name: 'Cyber Emerald',
      primary: '#06201b',
      secondary: '#10b981',
      accent: '#059669',
      bg: '#020f0d',
      text: '#ffffff'
    },
    headline: {
      prefix: 'B2B CLIENT ACQUISITION',
      mainText: 'FILL YOUR PIPELINE WITH',
      focusScriptWord: 'High-Intent Buyers'
    },
    subhead: 'Pre-qualified leads and automated nurture drips that book discovery calls on autopilot.',
    bulletPoints: [
      '430+ Scored ICP Decision Makers',
      'Zero Bounce Email Verification',
      'Direct Push to Integrated CRM'
    ],
    ctaButton: { text: 'Explore Leads Now →' },
    images: { overlayGradient: 'linear-gradient(135deg, #092c24 0%, #04120f 100%)' },
    meta: { urgencyTag: '98% DELIVERABILITY' },
    badge: { text: 'Enterprise Grade' }
  },
  {
    id: 'var-3',
    title: 'Autonomous Page Architect',
    aspectRatio: '1:1',
    archetype: 'cyber_tech',
    palette: {
      id: 'indigo_tech',
      name: 'Hyper Indigo',
      primary: '#0f172a',
      secondary: '#6366f1',
      accent: '#4f46e5',
      bg: '#020617',
      text: '#ffffff'
    },
    headline: {
      prefix: 'STANDALONE CODE ENGINE',
      mainText: 'GENERATE SPEED-OPTIMIZED',
      focusScriptWord: 'HTML5 Landing Pages'
    },
    subhead: 'Zero vendor lock-in. Clean HTML5 and Tailwind CSS ready to deploy on any hosting.',
    bulletPoints: [
      'Sub-Second Page Load Speed',
      'Integrated Stripe & Lead Forms',
      'Responsive Desktop & Mobile Viewports'
    ],
    ctaButton: { text: 'Generate Website →' },
    images: { overlayGradient: 'linear-gradient(135deg, #141c38 0%, #080d1e 100%)' },
    meta: { urgencyTag: 'ZERO LOCK-IN' },
    badge: { text: 'Production Ready' }
  },
  {
    id: 'var-4',
    title: 'Direct-Response Mastery',
    aspectRatio: '1:1',
    archetype: 'luxury_bold',
    palette: {
      id: 'amber_royal',
      name: 'Royal Amber',
      primary: '#1c1408',
      secondary: '#f59e0b',
      accent: '#d97706',
      bg: '#0c0803',
      text: '#ffffff'
    },
    headline: {
      prefix: 'PSYCHOLOGICAL CONVERSION STACK',
      mainText: 'MASTERCLASS WEBINAR',
      focusScriptWord: 'Sales Architect'
    },
    subhead: 'Russell Brunson and direct-response formulas crafted to convert cold traffic.',
    bulletPoints: [
      'AIDA & PAS Headline Hooks',
      '5-Day Automated Email Swipes',
      'High-CTR Ad Copy Variations'
    ],
    ctaButton: { text: 'Access Copy Suite →' },
    images: { overlayGradient: 'linear-gradient(135deg, #2b1f0a 0%, #0d0a04 100%)' },
    meta: { urgencyTag: 'DIRECT RESPONSE' },
    badge: { text: 'Proven Framework' }
  },
  {
    id: 'var-5',
    title: 'Omnichannel Ad Machine',
    aspectRatio: '1:1',
    archetype: 'social_proof',
    palette: {
      id: 'rose_ruby',
      name: 'Rose Ruby',
      primary: '#240b12',
      secondary: '#f43f5e',
      accent: '#e11d48',
      bg: '#100508',
      text: '#ffffff'
    },
    headline: {
      prefix: 'PAID ADVERTISING ACCELERATOR',
      mainText: 'META & LINKEDIN ADS THAT',
      focusScriptWord: 'Stop The Scroll'
    },
    subhead: 'Instant format generation for Instagram feed, Stories, Reels, and LinkedIn banners.',
    bulletPoints: [
      '1:1, 9:16, and 16:9 Formats',
      'Batch ZIP Archive Export',
      'Custom Brand Kit Color Injection'
    ],
    ctaButton: { text: 'Download Creatives →' },
    images: { overlayGradient: 'linear-gradient(135deg, #35101a 0%, #120509 100%)' },
    meta: { urgencyTag: 'MULTI-RATIO READY' },
    badge: { text: 'Ad Ready' }
  },
  {
    id: 'var-6',
    title: 'Full-Funnel Orchestration',
    aspectRatio: '1:1',
    archetype: 'high_converting_sales',
    palette: {
      id: 'cyan_electric',
      name: 'Electric Cyan',
      primary: '#082538',
      secondary: '#06b6d4',
      accent: '#0891b2',
      bg: '#03121c',
      text: '#ffffff'
    },
    headline: {
      prefix: 'AUTONOMOUS GROWTH OPERATING SYSTEM',
      mainText: 'FROM IDEA TO REVENUE IN',
      focusScriptWord: '20-30 Minutes'
    },
    subhead: 'Unify brand, website, creatives, leads, and CRM in one connected platform.',
    bulletPoints: [
      'Idea → Brand → Website → Leads',
      'Direct Subdomain & Domain Publishing',
      'Autonomous Asset Synchronization'
    ],
    ctaButton: { text: 'Launch Business Now →' },
    images: { overlayGradient: 'linear-gradient(135deg, #0b344e 0%, #031521 100%)' },
    meta: { urgencyTag: 'ALL-IN-ONE' },
    badge: { text: 'Full Suite' }
  }
];

export const CreativeGalleryView: React.FC<CreativeGalleryViewProps> = ({
  variants = DEFAULT_FALLBACK_VARIANTS,
  selectedVariantId = 'var-1',
  onSelectVariant = () => {},
  onCustomizeVariant = () => {},
  onStartBlankCanvas,
  onRegenerateAll = () => {},
  brandLogoUrl,
  isDark = true
}) => {
  const [activeArchetypeFilter, setActiveArchetypeFilter] = useState<string>('all');
  const [globalRatio, setGlobalRatio] = useState<CreativeAspectRatio>('1:1');
  const [isExportingAll, setIsExportingAll] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Hidden references for rendering exports
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const safeVariants = (variants && Array.isArray(variants) && variants.length > 0)
    ? variants
    : DEFAULT_FALLBACK_VARIANTS;

  const filteredVariants = safeVariants.filter(v => {
    if (activeArchetypeFilter === 'all') return true;
    return v.archetype === activeArchetypeFilter;
  });

  // Export single card to PNG
  const handleExportSinglePng = async (variant: CreativeDesignVariant, e: React.MouseEvent) => {
    e.stopPropagation();
    const node = cardRefs.current[variant.id];
    if (!node) {
      toast.error("Creative node not ready for export");
      return;
    }

    try {
      const dataUrl = await toPng(node, {
        quality: 1,
        pixelRatio: 2,
        cacheBust: true,
        skipFonts: true
      });

      const link = document.createElement('a');
      link.download = `${variant.title.toLowerCase().replace(/\s+/g, '_')}_${globalRatio.replace(':', '_')}.png`;
      link.href = dataUrl;
      link.click();
      toast.success(`Exported ${variant.title} (PNG 2x)!`);
    } catch (err: any) {
      console.error("Export error:", err);
      toast.error("Failed to generate export file.");
    }
  };

  // Copy Image to Clipboard
  const handleCopyImage = async (variant: CreativeDesignVariant, e: React.MouseEvent) => {
    e.stopPropagation();
    const node = cardRefs.current[variant.id];
    if (!node) return;

    try {
      const blob = await toBlob(node, {
        pixelRatio: 2,
        cacheBust: true,
        skipFonts: true
      });
      if (blob && navigator.clipboard) {
        await navigator.clipboard.write([
          new ClipboardItem({ 'image/png': blob })
        ]);
        setCopiedId(variant.id);
        setTimeout(() => setCopiedId(null), 2500);
        toast.success("Image copied to clipboard!");
      }
    } catch (err) {
      toast.error("Could not copy directly. Use Export PNG instead.");
    }
  };

  // Batch Export all variants as a ZIP archive
  const handleExportAllZip = async () => {
    setIsExportingAll(true);
    const zip = new JSZip();
    const folder = zip.folder(`ad_creatives_${globalRatio.replace(':', '_')}`);

    try {
      for (const variant of safeVariants) {
        const node = cardRefs.current[variant.id];
        if (node) {
          const dataUrl = await toPng(node, {
            quality: 0.95,
            pixelRatio: 2,
            cacheBust: true,
            skipFonts: true
          });
          const base64Data = dataUrl.split(',')[1];
          folder?.file(`${variant.id}_${variant.archetype}.png`, base64Data, { base64: true });
        }
      }

      const content = await zip.generateAsync({ type: 'blob' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(content);
      link.download = `creative_campaign_suite_${globalRatio.replace(':', '_')}.zip`;
      link.click();
      toast.success("All creative variants exported as ZIP!");
    } catch (err: any) {
      console.error("ZIP export error:", err);
      toast.error("Error creating ZIP archive.");
    } finally {
      setIsExportingAll(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* 1. Global Controls & Aspect Ratio Bar */}
      <div className={cn(
        "p-4 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors",
        isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC] shadow-sm"
      )}>
        {/* Aspect Ratio Switcher */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className={cn("text-xs font-semibold uppercase tracking-wider font-mono mr-1", isDark ? "text-zinc-400" : "text-[#777A80]")}>
            Canvas Format:
          </span>
          <div className={cn("flex items-center p-1 rounded-full border", isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]")}>
            {[
              { id: '1:1', label: '1:1 Square', sub: '1080x1080' },
              { id: '4:5', label: '4:5 Portrait', sub: '1080x1350' },
              { id: '9:16', label: '9:16 Story', sub: '1080x1920' },
              { id: '16:9', label: '16:9 Landscape', sub: '1200x628' },
            ].map(r => (
              <button
                key={r.id}
                onClick={() => setGlobalRatio(r.id as CreativeAspectRatio)}
                className={cn(
                  "px-3 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap",
                  globalRatio === r.id
                    ? (isDark ? "bg-white text-[#17191D] font-semibold shadow-xs" : "bg-[#17191D] text-white font-semibold shadow-xs")
                    : (isDark ? "text-zinc-400 hover:text-zinc-200" : "text-[#52545A] hover:text-[#17191D]")
                )}
              >
                <span>{r.label}</span>
                <span className="text-[9px] font-mono opacity-60">({r.id})</span>
              </button>
            ))}
          </div>
        </div>

        {/* Global Batch Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {onStartBlankCanvas && (
            <button
              onClick={onStartBlankCanvas}
              className={cn(
                "flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer border whitespace-nowrap",
                isDark 
                  ? "bg-zinc-950 hover:bg-zinc-800 text-zinc-200 border-zinc-700" 
                  : "bg-[#FFF5EC] hover:bg-[#FFEAD6] text-[#17191D] border-[#FF9B35]/40"
              )}
            >
              <Plus className="w-3.5 h-3.5 text-[#FF9B35]" />
              <span>Blank Canvas</span>
            </button>
          )}

          <button
            onClick={onRegenerateAll}
            className={cn(
              "flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap",
              isDark ? "bg-zinc-950 hover:bg-zinc-800 text-zinc-300 hover:text-white border-zinc-800" : "bg-white hover:bg-[#F2EFE9] text-[#17191D] border-[#E8E4DC]"
            )}
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#FF9B35]" />
            <span>AI Remix Variants</span>
          </button>

          <button
            onClick={handleExportAllZip}
            disabled={isExportingAll}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-nc-gradient hover:opacity-95 text-white rounded-full text-xs font-semibold transition-all cursor-pointer shadow-sm disabled:opacity-50 whitespace-nowrap"
          >
            <FolderArchive className={cn("w-3.5 h-3.5", isExportingAll && "animate-spin")} />
            <span>{isExportingAll ? 'Packaging...' : 'Export All (ZIP)'}</span>
          </button>
        </div>
      </div>

      {/* 2. Archetype Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        <span className={cn("text-[11px] font-mono mr-2 shrink-0", isDark ? "text-zinc-500" : "text-[#777A80]")}>
          Archetype:
        </span>
        {[
          { id: 'all', label: 'All Archetypes' },
          { id: 'dynamic_crimson_wave', label: 'Dynamic Crimson Wave' },
          { id: 'corporate_split_swoop', label: 'Corporate Split Vector' },
          { id: 'hospitality_flyer_shield', label: 'Hospitality / Event Flyer' },
          { id: 'editorial_carousel_master', label: 'Editorial Magazine Master' },
          { id: 'minimal_gradient_quote', label: 'Minimal Pastel Quote' },
          { id: 'tech_saas_bento', label: 'Tech SaaS Bento' }
        ].map(arch => (
          <button
            key={arch.id}
            onClick={() => setActiveArchetypeFilter(arch.id)}
            className={cn(
              "px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer border",
              activeArchetypeFilter === arch.id
                ? (isDark ? "bg-white text-[#17191D] border-white" : "bg-[#17191D] text-white border-[#17191D]")
                : (isDark ? "bg-zinc-900 text-zinc-400 border-zinc-800 hover:border-zinc-700" : "bg-white text-[#52545A] border-[#E8E4DC] hover:border-[#D4CFC4]")
            )}
          >
            {arch.label}
          </button>
        ))}
      </div>

      {/* 3. Multi-Design Variations Responsive Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredVariants.map((variant) => {
          const isSelected = selectedVariantId === variant.id;

          return (
            <div
              key={variant.id}
              onClick={() => onSelectVariant(variant.id)}
              className={cn(
                "rounded-3xl border p-4 space-y-3 transition-all cursor-pointer group relative flex flex-col justify-between",
                isSelected
                  ? (isDark ? "bg-zinc-900 border-[#FF9B35] ring-2 ring-[#FF9B35]/30 shadow-xl" : "bg-white border-[#FF9B35] ring-2 ring-[#FF9B35]/20 shadow-md")
                  : (isDark ? "bg-zinc-900 border-zinc-800 hover:border-zinc-700 shadow-md" : "bg-white border-[#E8E4DC] hover:border-[#D4CFC4] shadow-sm")
              )}
            >
              {/* Card Header Info */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: variant.palette.secondary }} />
                  <h4 className={cn("text-xs font-bold truncate", isDark ? "text-white" : "text-[#17191D]")}>
                    {variant.title}
                  </h4>
                </div>

                <span className={cn(
                  "text-[10px] font-mono shrink-0 uppercase",
                  isDark ? "text-zinc-400" : "text-[#777A80]"
                )}>
                  {variant.archetype.replace(/_/g, ' ')}
                </span>
              </div>

              {/* Rendered Creative Canvas Target */}
              <div
                ref={el => { cardRefs.current[variant.id] = el; }}
                className="w-full rounded-2xl overflow-hidden shadow-sm group-hover:scale-[1.01] transition-transform relative"
              >
                <CreativeVariationRenderer
                  variant={variant}
                  aspectRatio={globalRatio}
                  brandLogoUrl={brandLogoUrl}
                />
              </div>

              {/* Card Footer Actions */}
              <div className={cn(
                "flex items-center justify-between gap-2 pt-2.5 border-t",
                isDark ? "border-zinc-800" : "border-[#E8E4DC]"
              )}>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onCustomizeVariant(variant);
                  }}
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer",
                    isDark ? "bg-zinc-950 hover:bg-zinc-800 text-zinc-200 border-zinc-800" : "bg-[#F8F7F4] hover:bg-[#F2EFE9] text-[#17191D] border-[#E8E4DC]"
                  )}
                >
                  <Edit3 className="w-3 h-3 text-[#FF9B35]" />
                  <span>Customize</span>
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={(e) => handleCopyImage(variant, e)}
                    className={cn(
                      "p-1.5 rounded-full border transition-colors cursor-pointer",
                      isDark ? "bg-zinc-950 hover:bg-zinc-800 text-zinc-400 hover:text-white border-zinc-800" : "bg-[#F8F7F4] hover:bg-[#F2EFE9] text-[#52545A] hover:text-[#17191D] border-[#E8E4DC]"
                    )}
                    title="Copy image to clipboard"
                  >
                    {copiedId === variant.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    onClick={(e) => handleExportSinglePng(variant, e)}
                    className={cn(
                      "flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors cursor-pointer",
                      isDark ? "bg-white hover:bg-zinc-200 text-[#17191D]" : "bg-[#17191D] hover:bg-[#2a2d35] text-white"
                    )}
                  >
                    <Download className="w-3 h-3" />
                    <span>PNG</span>
                  </button>
                </div>
              </div>

            </div>
          );
        })}
      </div>

    </div>
  );
};
