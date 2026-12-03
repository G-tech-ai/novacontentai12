import React, { useState } from 'react';
import { 
  CheckCircle2, 
  Sparkles, 
  Edit3, 
  MessageSquare, 
  ChevronDown, 
  ChevronUp, 
  ShieldCheck, 
  ExternalLink,
  Target,
  Palette,
  DollarSign,
  Rocket,
  Users,
  Compass
} from 'lucide-react';
import { FoundationCardData } from '../../types/coFounder';
import { cn } from '../../lib/utils';

interface FoundationReviewCardProps {
  data: FoundationCardData;
  onApprove: (data: FoundationCardData) => void;
  onEdit: (data: FoundationCardData) => void;
  onContinueChat: () => void;
  isDark?: boolean;
}

export const FoundationReviewCard: React.FC<FoundationReviewCardProps> = ({
  data,
  onApprove,
  onEdit,
  onContinueChat,
  isDark = false
}) => {
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    overview: true,
    market: true,
    value: true,
    personality: false,
    revenue: true,
    strategy: false
  });

  const toggleSection = (key: string) => {
    setExpandedSections(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const isApproved = data.approved;

  return (
    <div className={cn(
      "w-full rounded-3xl border transition-all text-left shadow-xs my-4 overflow-hidden",
      isDark 
        ? "bg-zinc-900 border-zinc-800 text-zinc-100" 
        : "bg-white border-[#E8E4DC] text-[#17191D]"
    )}>
      {/* Header Banner */}
      <div className={cn(
        "p-5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3",
        isDark ? "border-zinc-800 bg-zinc-950/50" : "border-[#E8E4DC] bg-[#F8F7F4]"
      )}>
        <div className="flex items-center gap-3">
          <div className={cn(
            "w-10 h-10 rounded-xl flex items-center justify-center font-bold shrink-0",
            isDark ? "bg-[#FF9B35]/15 text-[#FF9B35]" : "bg-[#17191D] text-[#FF9B35]"
          )}>
            <Target size={20} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-bold uppercase tracking-wider text-[#FF9B35]">
                Business Foundation Review
              </span>
              <span className={isDark ? "text-zinc-600" : "text-[#D4CFC4]"}>·</span>
              <span className="font-semibold text-emerald-600 tabular-nums">
                {data.confidenceScore || 96}% Validated
              </span>
              {isApproved && (
                <>
                  <span className={isDark ? "text-zinc-600" : "text-[#D4CFC4]"}>·</span>
                  <span className="font-semibold text-emerald-600 flex items-center gap-1">
                    <CheckCircle2 size={11} /> Approved
                  </span>
                </>
              )}
            </div>
            <h3 className={cn("text-base sm:text-lg font-bold mt-0.5", isDark ? "text-white" : "text-[#17191D]")}>
              {data.businessOverview?.name || 'Your Business Architecture'}
            </h3>
          </div>
        </div>

        {/* Quick Action Top Bar */}
        <div className="flex items-center gap-2 shrink-0">
          {!isApproved ? (
            <button
              onClick={() => onApprove(data)}
              className={cn(
                "px-4 py-2 rounded-full text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap",
                isDark ? "bg-white text-[#17191D] hover:bg-zinc-200" : "bg-[#17191D] hover:bg-[#262930] text-white"
              )}
            >
              <CheckCircle2 size={14} />
              <span>Approve Business Foundation</span>
            </button>
          ) : (
            <span className="px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap">
              <CheckCircle2 size={14} />
              <span>Foundation Locked & Approved</span>
            </span>
          )}
          <button
            onClick={() => onEdit(data)}
            className={cn(
              "p-2 rounded-full border text-xs font-medium transition-colors cursor-pointer",
              isDark
                ? "border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white"
                : "border-[#E8E4DC] bg-white hover:bg-[#F8F7F4] text-[#777A80] hover:text-[#17191D]"
            )}
            title="Edit Foundation Information"
          >
            <Edit3 size={14} />
          </button>
        </div>
      </div>

      {/* Accordion Sections */}
      <div className={cn("divide-y", isDark ? "divide-zinc-800" : "divide-[#E8E4DC]")}>
        
        {/* Section 1: Business Overview */}
        <div className="p-4 sm:p-5">
          <button 
            onClick={() => toggleSection('overview')}
            className="w-full flex items-center justify-between text-left cursor-pointer group"
          >
            <div className="flex items-center gap-2">
              <Compass size={16} className="text-[#FF9B35]" />
              <span className={cn("text-xs font-bold uppercase tracking-wide", isDark ? "text-zinc-100" : "text-[#17191D]")}>
                1. Business Overview & Concept
              </span>
            </div>
            {expandedSections.overview ? <ChevronUp size={16} className="text-[#777A80]" /> : <ChevronDown size={16} className="text-[#777A80]" />}
          </button>

          {expandedSections.overview && (
            <div className="mt-3.5 space-y-2 text-xs">
              <div className={cn("p-3.5 rounded-2xl border", isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]")}>
                <span className={cn("text-[10px] font-bold uppercase tracking-wider block", isDark ? "text-zinc-500" : "text-[#777A80]")}>
                  Tagline
                </span>
                <p className={cn("font-semibold mt-0.5", isDark ? "text-zinc-100" : "text-[#17191D]")}>
                  {data.businessOverview?.tagline}
                </p>
              </div>
              <div className={cn("p-3.5 rounded-2xl border", isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]")}>
                <span className={cn("text-[10px] font-bold uppercase tracking-wider block", isDark ? "text-zinc-500" : "text-[#777A80]")}>
                  Elevator Pitch & Industry
                </span>
                <p className={cn("mt-0.5 leading-relaxed", isDark ? "text-zinc-300" : "text-[#17191D]")}>
                  {data.businessOverview?.elevatorPitch}
                </p>
                <div className={cn("mt-2 flex flex-wrap items-center gap-2 text-[11px]", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                  <span className="font-semibold text-[#FF9B35]">Industry: {data.businessOverview?.industry}</span>
                  <span>·</span>
                  <span>Model: {data.businessOverview?.model}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Section 2: Target Market & ICP */}
        <div className="p-4 sm:p-5">
          <button 
            onClick={() => toggleSection('market')}
            className="w-full flex items-center justify-between text-left cursor-pointer group"
          >
            <div className="flex items-center gap-2">
              <Users size={16} className="text-[#FF9B35]" />
              <span className={cn("text-xs font-bold uppercase tracking-wide", isDark ? "text-zinc-100" : "text-[#17191D]")}>
                2. Target Market & Ideal Customer Profile (ICP)
              </span>
            </div>
            {expandedSections.market ? <ChevronUp size={16} className="text-[#777A80]" /> : <ChevronDown size={16} className="text-[#777A80]" />}
          </button>

          {expandedSections.market && (
            <div className="mt-3.5 space-y-2.5 text-xs">
              <div className={cn("p-3.5 rounded-2xl border", isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]")}>
                <span className={cn("text-[10px] font-bold uppercase tracking-wider block", isDark ? "text-zinc-500" : "text-[#777A80]")}>
                  Target Persona & Demographics
                </span>
                <p className={cn("font-bold mt-0.5", isDark ? "text-white" : "text-[#17191D]")}>
                  {data.targetMarket?.personaName}
                </p>
                <p className={cn("mt-0.5", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                  {data.targetMarket?.demographics}
                </p>
              </div>

              <div className={cn("p-3.5 rounded-2xl border", isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]")}>
                <span className={cn("text-[10px] font-bold uppercase tracking-wider block mb-1", isDark ? "text-zinc-500" : "text-[#777A80]")}>
                  Burning Pain Points Solved
                </span>
                <ul className={cn("space-y-1", isDark ? "text-zinc-300" : "text-[#17191D]")}>
                  {data.targetMarket?.painPoints?.map((p, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <span className="text-[#F36D78] font-bold shrink-0">•</span>
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Section 3: Value Proposition & Moat */}
        <div className="p-4 sm:p-5">
          <button 
            onClick={() => toggleSection('value')}
            className="w-full flex items-center justify-between text-left cursor-pointer group"
          >
            <div className="flex items-center gap-2">
              <ShieldCheck size={16} className="text-[#FF9B35]" />
              <span className={cn("text-xs font-bold uppercase tracking-wide", isDark ? "text-zinc-100" : "text-[#17191D]")}>
                3. Value Proposition & Competitive Moat
              </span>
            </div>
            {expandedSections.value ? <ChevronUp size={16} className="text-[#777A80]" /> : <ChevronDown size={16} className="text-[#777A80]" />}
          </button>

          {expandedSections.value && (
            <div className="mt-3.5 space-y-2 text-xs">
              <div className={cn("p-3.5 rounded-2xl border", isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]")}>
                <span className={cn("text-[10px] font-bold uppercase tracking-wider block", isDark ? "text-zinc-500" : "text-[#777A80]")}>
                  Core Unique Value Proposition (UVP)
                </span>
                <p className={cn("font-semibold mt-0.5 leading-relaxed", isDark ? "text-zinc-100" : "text-[#17191D]")}>
                  {data.valueProposition?.coreUvp}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className={cn("p-3.5 rounded-2xl border", isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]")}>
                  <span className={cn("text-[10px] font-bold uppercase tracking-wider block mb-1", isDark ? "text-zinc-500" : "text-[#777A80]")}>
                    Key Differentiators
                  </span>
                  <ul className={cn("space-y-1", isDark ? "text-zinc-300" : "text-[#17191D]")}>
                    {data.valueProposition?.primaryDifferentiators?.map((d, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="text-[#FF9B35] font-bold shrink-0">✓</span>
                        <span>{d}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className={cn("p-3.5 rounded-2xl border", isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]")}>
                  <span className={cn("text-[10px] font-bold uppercase tracking-wider block mb-1", isDark ? "text-zinc-500" : "text-[#777A80]")}>
                    Risk-Reversal Guarantee
                  </span>
                  <p className={cn("font-medium leading-relaxed", isDark ? "text-zinc-200" : "text-[#17191D]")}>
                    {data.valueProposition?.guarantee}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Section 4: Brand Personality & Visual Direction */}
        <div className="p-4 sm:p-5">
          <button 
            onClick={() => toggleSection('personality')}
            className="w-full flex items-center justify-between text-left cursor-pointer group"
          >
            <div className="flex items-center gap-2">
              <Palette size={16} className="text-[#FF9B35]" />
              <span className={cn("text-xs font-bold uppercase tracking-wide", isDark ? "text-zinc-100" : "text-[#17191D]")}>
                4. Brand Personality & Color Tokens
              </span>
            </div>
            {expandedSections.personality ? <ChevronUp size={16} className="text-[#777A80]" /> : <ChevronDown size={16} className="text-[#777A80]" />}
          </button>

          {expandedSections.personality && (
            <div className="mt-3.5 space-y-3 text-xs">
              <div className={cn("p-3.5 rounded-2xl border flex flex-wrap items-center justify-between gap-2", isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]")}>
                <div>
                  <span className={cn("text-[10px] font-bold uppercase tracking-wider block", isDark ? "text-zinc-500" : "text-[#777A80]")}>
                    Tone of Voice
                  </span>
                  <p className={cn("font-bold mt-0.5", isDark ? "text-white" : "text-[#17191D]")}>
                    {data.brandPersonality?.tone}
                  </p>
                </div>
                <div>
                  <span className={cn("text-[10px] font-bold uppercase tracking-wider block", isDark ? "text-zinc-500" : "text-[#777A80]")}>
                    Typography Pair
                  </span>
                  <p className={cn("font-mono text-[11px] mt-0.5", isDark ? "text-zinc-200" : "text-[#17191D]")}>
                    {data.brandPersonality?.typography?.headingFont || 'Plus Jakarta Sans'} / {data.brandPersonality?.typography?.bodyFont || 'Inter'}
                  </p>
                </div>
              </div>

              {/* Color Swatches */}
              <div className={cn("p-3.5 rounded-2xl border", isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]")}>
                <span className={cn("text-[10px] font-bold uppercase tracking-wider block mb-2", isDark ? "text-zinc-500" : "text-[#777A80]")}>
                  Recommended Brand Color Tokens
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { label: 'Primary', val: data.brandPersonality?.colors?.primary || '#17191D' },
                    { label: 'Secondary', val: data.brandPersonality?.colors?.secondary || '#FF9B35' },
                    { label: 'Accent', val: data.brandPersonality?.colors?.accent || '#F36D78' },
                    { label: 'Background', val: data.brandPersonality?.colors?.background || '#F8F7F4' },
                  ].map((sw) => (
                    <div key={sw.label} className={cn("flex items-center gap-2 p-2 rounded-xl border", isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]")}>
                      <div 
                        className="w-6 h-6 rounded-md shrink-0 shadow-2xs border border-black/10" 
                        style={{ backgroundColor: sw.val }} 
                      />
                      <div>
                        <span className={cn("text-[9px] block uppercase font-bold", isDark ? "text-zinc-400" : "text-[#777A80]")}>{sw.label}</span>
                        <span className={cn("font-mono text-[10px]", isDark ? "text-zinc-200" : "text-[#17191D]")}>{sw.val}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Section 5: Revenue Model & Pricing Strategy */}
        <div className="p-4 sm:p-5">
          <button 
            onClick={() => toggleSection('revenue')}
            className="w-full flex items-center justify-between text-left cursor-pointer group"
          >
            <div className="flex items-center gap-2">
              <DollarSign size={16} className="text-[#FF9B35]" />
              <span className={cn("text-xs font-bold uppercase tracking-wide", isDark ? "text-zinc-100" : "text-[#17191D]")}>
                5. Revenue Model & Pricing Strategy
              </span>
            </div>
            {expandedSections.revenue ? <ChevronUp size={16} className="text-[#777A80]" /> : <ChevronDown size={16} className="text-[#777A80]" />}
          </button>

          {expandedSections.revenue && (
            <div className="mt-3.5 space-y-2.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {data.revenueModel?.pricingTiers?.map((tier, i) => (
                  <div key={i} className={cn("p-3.5 rounded-2xl border space-y-1", isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]")}>
                    <span className={cn("text-[10px] font-bold uppercase tracking-wider", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                      {tier.name}
                    </span>
                    <div className="text-base font-black text-[#FF9B35] tabular-nums">
                      {tier.price}
                    </div>
                    <ul className={cn("text-[10px] space-y-0.5 pt-1 border-t", isDark ? "border-zinc-800 text-zinc-400" : "border-[#E8E4DC] text-[#777A80]")}>
                      {tier.features?.map((f, fi) => (
                        <li key={fi} className="truncate">• {f}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Section 6: Launch Strategy & Roadmap */}
        <div className="p-4 sm:p-5">
          <button 
            onClick={() => toggleSection('strategy')}
            className="w-full flex items-center justify-between text-left cursor-pointer group"
          >
            <div className="flex items-center gap-2">
              <Rocket size={16} className="text-[#FF9B35]" />
              <span className={cn("text-xs font-bold uppercase tracking-wide", isDark ? "text-zinc-100" : "text-[#17191D]")}>
                6. Launch Strategy & Channels
              </span>
            </div>
            {expandedSections.strategy ? <ChevronUp size={16} className="text-[#777A80]" /> : <ChevronDown size={16} className="text-[#777A80]" />}
          </button>

          {expandedSections.strategy && (
            <div className="mt-3.5 space-y-2 text-xs">
              <div className={cn("p-3.5 rounded-2xl border", isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]")}>
                <span className={cn("text-[10px] font-bold uppercase tracking-wider block mb-1", isDark ? "text-zinc-500" : "text-[#777A80]")}>
                  Primary Customer Acquisition Channels
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {data.launchStrategy?.primaryChannels?.map((ch, i) => (
                    <span key={i} className={cn("px-2.5 py-1 rounded-lg border text-[11px] font-semibold", isDark ? "bg-zinc-900 border-zinc-800 text-zinc-200" : "bg-white border-[#E8E4DC] text-[#17191D]")}>
                      {ch}
                    </span>
                  ))}
                </div>
              </div>

              <div className={cn("p-3.5 rounded-2xl border", isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]")}>
                <span className={cn("text-[10px] font-bold uppercase tracking-wider block mb-1", isDark ? "text-zinc-500" : "text-[#777A80]")}>
                  30-Day Launch Tactics
                </span>
                <ul className={cn("space-y-1", isDark ? "text-zinc-300" : "text-[#17191D]")}>
                  {data.launchStrategy?.tactics?.map((t, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <span className="text-[#FF9B35] font-bold shrink-0">→</span>
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

      </div>

      {/* Card Footer Actions */}
      <div className={cn(
        "p-4 border-t flex flex-wrap items-center justify-between gap-3",
        isDark ? "border-zinc-800 bg-zinc-950/60" : "border-[#E8E4DC] bg-[#FFFFFF]"
      )}>
        <div className="flex flex-wrap items-center gap-2">
          {!isApproved ? (
            <button
              onClick={() => onApprove(data)}
              className={cn(
                "px-5 py-2.5 rounded-full text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer whitespace-nowrap",
                isDark ? "bg-white text-[#17191D] hover:bg-zinc-200" : "bg-[#17191D] hover:bg-[#262930] text-white"
              )}
            >
              <CheckCircle2 size={15} />
              <span>Approve Business Foundation</span>
            </button>
          ) : (
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 bg-emerald-50 px-3.5 py-2 rounded-full border border-emerald-200">
              <CheckCircle2 size={15} />
              <span>Foundation Approved & Saved</span>
            </div>
          )}

          <button
            onClick={() => onEdit(data)}
            className={cn(
              "px-4 py-2.5 rounded-full border text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap",
              isDark
                ? "border-zinc-700 bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                : "border-[#E8E4DC] bg-white hover:bg-[#F8F7F4] text-[#17191D]"
            )}
          >
            <Edit3 size={14} />
            <span>Edit Business Information</span>
          </button>
        </div>

        <button
          onClick={onContinueChat}
          className="text-xs font-semibold text-[#FF9B35] hover:text-[#F36D78] transition-colors flex items-center gap-1 cursor-pointer py-1"
        >
          <MessageSquare size={13} />
          <span>Continue Conversation</span>
        </button>
      </div>
    </div>
  );
};
