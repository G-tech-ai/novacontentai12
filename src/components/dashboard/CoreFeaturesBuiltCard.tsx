import React from 'react';
import { Palette, Globe, Megaphone, ArrowRight, Sparkles, CheckCircle2, Layers, Code, Zap } from 'lucide-react';
import { cn } from '../../lib/utils';

interface CoreFeaturesBuiltCardProps {
  businessName?: string;
  industry?: string;
  brandColors?: {
    primary?: string;
    secondary?: string;
    accent?: string;
    background?: string;
    text?: string;
  };
  onNavigateTab: (tabId: string) => void;
  isDark?: boolean;
}

export const CoreFeaturesBuiltCard: React.FC<CoreFeaturesBuiltCardProps> = ({
  businessName = 'Your Business',
  industry = 'Digital Business',
  brandColors,
  onNavigateTab,
  isDark = false
}) => {
  const primaryColor = brandColors?.primary || '#17191D';
  const accentColor = brandColors?.accent || '#FF9B35';

  return (
    <div className={cn(
      "w-full rounded-3xl border transition-all text-left shadow-xs my-4 overflow-hidden",
      isDark 
        ? "bg-zinc-900 border-zinc-800 text-zinc-100" 
        : "bg-white border-[#E8E4DC] text-[#17191D]"
    )}>
      {/* Top Banner Header */}
      <div className={cn(
        "p-5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3",
        isDark ? "border-zinc-800 bg-zinc-950/60" : "border-[#E8E4DC] bg-[#F8F7F4]"
      )}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-nc-gradient text-white flex items-center justify-center font-bold shrink-0 shadow-xs">
            <Sparkles size={20} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-bold uppercase tracking-wider text-[#FF9B35]">
                Autonomous Synthesis Engine
              </span>
              <span className={isDark ? "text-zinc-600" : "text-[#D4CFC4]"}>·</span>
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-600">
                <CheckCircle2 size={11} /> 3 Core Pillars Built
              </span>
            </div>
            <h3 className={cn("text-base sm:text-lg font-extrabold mt-0.5 tracking-tight", isDark ? "text-white" : "text-[#17191D]")}>
              Core Launch Features for {businessName}
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className={cn("text-[11px] font-medium hidden md:inline", isDark ? "text-zinc-400" : "text-[#777A80]")}>
            Tuned for {industry}
          </span>
          <div className={cn("flex items-center gap-1.5 px-2.5 py-1 rounded-full border shadow-2xs", isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]")}>
            <span className={cn("text-[10px] font-bold", isDark ? "text-zinc-400" : "text-[#777A80]")}>Palette:</span>
            <div className="w-3.5 h-3.5 rounded-full border border-black/10 shadow-2xs" style={{ backgroundColor: primaryColor }} title={`Primary: ${primaryColor}`} />
            <div className="w-3.5 h-3.5 rounded-full border border-black/10 shadow-2xs" style={{ backgroundColor: accentColor }} title={`Accent: ${accentColor}`} />
          </div>
        </div>
      </div>

      {/* 3 Core Features Interactive Grid */}
      <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-3 gap-4">
        
        {/* Core Feature 1: Brand Architect */}
        <div className={cn(
          "p-5 rounded-2xl border transition-all flex flex-col justify-between group relative overflow-hidden",
          isDark 
            ? "bg-zinc-950/50 border-zinc-800 hover:border-[#FF9B35]/50" 
            : "bg-[#FFFFFF] border-[#E8E4DC] hover:border-[#FF9B35]/60 hover:shadow-md"
        )}>
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className={cn("w-9 h-9 rounded-xl flex items-center justify-center font-bold shrink-0", isDark ? "bg-[#FF9B35]/15 text-[#FF9B35]" : "bg-[#FFF5EC] text-[#FF9B35]")}>
                <Palette size={18} />
              </div>
              <span className={cn("text-[10px] font-bold uppercase tracking-wider", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                Core Feature 1
              </span>
            </div>

            <h4 className={cn("text-sm font-bold transition-colors", isDark ? "text-white group-hover:text-[#FF9B35]" : "text-[#17191D] group-hover:text-[#FF9B35]")}>
              Brand Architect
            </h4>
            <p className={cn("text-xs mt-1 leading-relaxed", isDark ? "text-zinc-400" : "text-[#777A80]")}>
              Visual identity system, vector logo concepts, typography hierarchy, and direct-response color tokens.
            </p>

            <div className={cn("mt-3.5 space-y-1.5 pt-3 border-t text-[11px]", isDark ? "border-zinc-800 text-zinc-200" : "border-[#E8E4DC] text-[#17191D]")}>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#FF9B35]" />
                <span className="font-semibold">Logo Marks:</span>
                <span className={isDark ? "text-zinc-400" : "text-[#777A80]"}>Dynamic SVG Concepts</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#FF9B35]" />
                <span className="font-semibold">Typography:</span>
                <span className={isDark ? "text-zinc-400" : "text-[#777A80]"}>Plus Jakarta Sans & Inter</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#FF9B35]" />
                <span className="font-semibold">Design Tokens:</span>
                <span className={isDark ? "text-zinc-400" : "text-[#777A80]"}>Synced to all builders</span>
              </div>
            </div>
          </div>

          <div className={cn("mt-5 pt-3 border-t", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
            <button
              onClick={() => onNavigateTab('brandkit')}
              className={cn(
                "w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-bold transition-all shadow-xs cursor-pointer whitespace-nowrap",
                isDark ? "bg-white text-[#17191D] hover:bg-zinc-200" : "bg-[#17191D] hover:bg-[#262930] text-white"
              )}
            >
              <span>Launch Brand Architect</span>
              <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>

        {/* Core Feature 2: Page Architect */}
        <div className={cn(
          "p-5 rounded-2xl border transition-all flex flex-col justify-between group relative overflow-hidden",
          isDark 
            ? "bg-zinc-950/50 border-zinc-800 hover:border-emerald-500/50" 
            : "bg-[#FFFFFF] border-[#E8E4DC] hover:border-emerald-500/60 hover:shadow-md"
        )}>
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold shrink-0">
                <Globe size={18} />
              </div>
              <span className={cn("text-[10px] font-bold uppercase tracking-wider", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                Core Feature 2
              </span>
            </div>

            <h4 className={cn("text-sm font-bold transition-colors", isDark ? "text-white group-hover:text-emerald-400" : "text-[#17191D] group-hover:text-emerald-600")}>
              Page Architect
            </h4>
            <p className={cn("text-xs mt-1 leading-relaxed", isDark ? "text-zinc-400" : "text-[#777A80]")}>
              Direct-response landing pages and multi-page sales funnels with visual block editing & clean HTML5 export.
            </p>

            <div className={cn("mt-3.5 space-y-1.5 pt-3 border-t text-[11px]", isDark ? "border-zinc-800 text-zinc-200" : "border-[#E8E4DC] text-[#17191D]")}>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span className="font-semibold">Architecture:</span>
                <span className={isDark ? "text-zinc-400" : "text-[#777A80]"}>Hero, Proof, UVP & Pricing</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span className="font-semibold">Code Export:</span>
                <span className={isDark ? "text-zinc-400" : "text-[#777A80]"}>Pure standalone HTML5</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span className="font-semibold">Publishing:</span>
                <span className={isDark ? "text-zinc-400" : "text-[#777A80]"}>Custom domain or subdomain</span>
              </div>
            </div>
          </div>

          <div className={cn("mt-5 pt-3 border-t", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
            <button
              onClick={() => onNavigateTab('page_architect')}
              className={cn(
                "w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-bold transition-all shadow-xs cursor-pointer whitespace-nowrap",
                isDark ? "bg-white text-[#17191D] hover:bg-zinc-200" : "bg-[#17191D] hover:bg-[#262930] text-white"
              )}
            >
              <span>Open Page Architect</span>
              <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>

        {/* Core Feature 3: Campaign Builder */}
        <div className={cn(
          "p-5 rounded-2xl border transition-all flex flex-col justify-between group relative overflow-hidden",
          isDark 
            ? "bg-zinc-950/50 border-zinc-800 hover:border-[#F36D78]/50" 
            : "bg-[#FFFFFF] border-[#E8E4DC] hover:border-[#F36D78]/60 hover:shadow-md"
        )}>
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="w-9 h-9 rounded-xl bg-rose-50 text-[#F36D78] flex items-center justify-center font-bold shrink-0">
                <Megaphone size={18} />
              </div>
              <span className={cn("text-[10px] font-bold uppercase tracking-wider", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                Core Feature 3
              </span>
            </div>

            <h4 className={cn("text-sm font-bold transition-colors", isDark ? "text-white group-hover:text-[#F36D78]" : "text-[#17191D] group-hover:text-[#F36D78]")}>
              Campaign Builder
            </h4>
            <p className={cn("text-xs mt-1 leading-relaxed", isDark ? "text-zinc-400" : "text-[#777A80]")}>
              30-day multichannel acquisition sprint, AIDA conversion hooks, ad angles, and multi-ratio creative assets.
            </p>

            <div className={cn("mt-3.5 space-y-1.5 pt-3 border-t text-[11px]", isDark ? "border-zinc-800 text-zinc-200" : "border-[#E8E4DC] text-[#17191D]")}>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#F36D78]" />
                <span className="font-semibold">Launch Sprint:</span>
                <span className={isDark ? "text-zinc-400" : "text-[#777A80]"}>30-Day Multi-Channel Plan</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#F36D78]" />
                <span className="font-semibold">Ad Creatives:</span>
                <span className={isDark ? "text-zinc-400" : "text-[#777A80]"}>1:1, 9:16 & 16:9 Ratios</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#F36D78]" />
                <span className="font-semibold">Copy Angles:</span>
                <span className={isDark ? "text-zinc-400" : "text-[#777A80]"}>AIDA & PAS Frameworks</span>
              </div>
            </div>
          </div>

          <div className={cn("mt-5 pt-3 border-t", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
            <button
              onClick={() => onNavigateTab('campaign_studio')}
              className={cn(
                "w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full text-xs font-bold transition-all shadow-xs cursor-pointer whitespace-nowrap",
                isDark ? "bg-white text-[#17191D] hover:bg-zinc-200" : "bg-[#17191D] hover:bg-[#262930] text-white"
              )}
            >
              <span>Launch Campaign Builder</span>
              <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
