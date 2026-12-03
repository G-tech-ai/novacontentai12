import React from 'react';
import { 
  CheckCircle2, 
  RotateCw, 
  ExternalLink, 
  Sparkles, 
  Palette, 
  Globe, 
  Megaphone, 
  FileText, 
  Wand2, 
  Users, 
  Kanban, 
  Zap,
  ArrowRight,
  Download
} from 'lucide-react';
import { AutonomousDeliverable } from '../../types/coFounder';
import { cn } from '../../lib/utils';

interface AutonomousDeliverablesCardProps {
  deliverables: AutonomousDeliverable[];
  onOpenModule: (tab: string) => void;
  onRegenerateDeliverable?: (deliverableId: string) => void;
  isDark?: boolean;
}

export const AutonomousDeliverablesCard: React.FC<AutonomousDeliverablesCardProps> = ({
  deliverables,
  onOpenModule,
  onRegenerateDeliverable,
  isDark = false
}) => {
  const getIconForDeliverable = (key: string) => {
    switch (key) {
      case 'brand_identity': return Palette;
      case 'website_structure': return Globe;
      case 'funnel_strategy': return Megaphone;
      case 'copywriting_assets': return FileText;
      case 'nova_design_creatives': return Wand2;
      case 'campaign_strategy': return Megaphone;
      case 'lead_magnet': return Users;
      case 'crm_pipeline': return Kanban;
      case 'business_automation': return Zap;
      default: return Sparkles;
    }
  };

  const getStatusBadge = (status: AutonomousDeliverable['status']) => {
    switch (status) {
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600">
            <CheckCircle2 size={11} /> Ready
          </span>
        );
      case 'generating':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#FF9B35]">
            <RotateCw size={11} className="animate-spin" /> Generating
          </span>
        );
      case 'awaiting_approval':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#FF9B35]">
            Awaiting Approval
          </span>
        );
      case 'failed':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600">
            Failed
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#777A80]">
            Pending
          </span>
        );
    }
  };

  return (
    <div className={cn(
      "w-full rounded-3xl border transition-all text-left shadow-xs my-4 overflow-hidden",
      isDark 
        ? "bg-zinc-900 border-zinc-800 text-zinc-100" 
        : "bg-white border-[#E8E4DC] text-[#17191D]"
    )}>
      {/* Header */}
      <div className={cn(
        "p-5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3",
        isDark ? "border-zinc-800 bg-zinc-950/40" : "border-[#E8E4DC] bg-[#F8F7F4]"
      )}>
        <div className="flex items-center gap-3">
          <div className={cn(
            "w-10 h-10 rounded-xl flex items-center justify-center font-bold shrink-0",
            isDark ? "bg-[#FF9B35]/15 text-[#FF9B35]" : "bg-[#17191D] text-[#FF9B35]"
          )}>
            <Sparkles size={20} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="font-bold uppercase tracking-wider text-[#FF9B35]">
                Autonomous Business Launchpad
              </span>
              <span className={isDark ? "text-zinc-600" : "text-[#D4CFC4]"}>·</span>
              <span className="font-semibold text-emerald-600 tabular-nums">
                9 Deliverables Generated
              </span>
            </div>
            <h3 className={cn("text-base sm:text-lg font-bold mt-0.5", isDark ? "text-white" : "text-[#17191D]")}>
              Your Complete Business Launch Stack
            </h3>
          </div>
        </div>

        <p className={cn("text-xs", isDark ? "text-zinc-400" : "text-[#777A80]")}>
          Directly connected to your NovaContentAI modules
        </p>
      </div>

      {/* 9 Deliverables Grid */}
      <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {deliverables.map((item) => {
          const Icon = getIconForDeliverable(item.key);
          return (
            <div
              key={item.id}
              className={cn(
                "p-4 rounded-2xl border transition-all flex flex-col justify-between group",
                isDark
                  ? "border-zinc-800 bg-zinc-950/60 hover:border-[#FF9B35]/40"
                  : "border-[#E8E4DC] bg-[#FFFFFF] hover:border-[#FF9B35]/50 hover:shadow-xs"
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className={cn(
                    "w-7 h-7 rounded-lg border flex items-center justify-center transition-colors",
                    isDark
                      ? "bg-zinc-900 border-zinc-800 text-[#FF9B35]"
                      : "bg-[#F8F7F4] border-[#E8E4DC] text-[#FF9B35]"
                  )}>
                    <Icon size={15} />
                  </div>
                  {getStatusBadge(item.status)}
                </div>

                <h4 className={cn("text-xs font-bold transition-colors", isDark ? "text-white group-hover:text-[#FF9B35]" : "text-[#17191D] group-hover:text-[#FF9B35]")}>
                  {item.title}
                </h4>

                <p className={cn("text-[11px] mt-1 leading-snug line-clamp-2", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                  {item.description}
                </p>

                {item.generatedPreview && (
                  <div className={cn(
                    "mt-2.5 p-2 rounded-xl border text-[10px] italic font-mono leading-tight",
                    isDark ? "bg-zinc-900 border-zinc-800 text-zinc-300" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
                  )}>
                    {item.generatedPreview}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className={cn("mt-4 pt-3 border-t flex items-center justify-between gap-2", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
                <button
                  onClick={() => onOpenModule(item.moduleTab)}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer shadow-2xs whitespace-nowrap",
                    isDark
                      ? "bg-white text-[#17191D] hover:bg-zinc-200"
                      : "bg-[#17191D] hover:bg-[#FF9B35] text-white"
                  )}
                >
                  <span>Open {item.moduleLabel}</span>
                  <ArrowRight size={12} />
                </button>

                {onRegenerateDeliverable && (
                  <button
                    onClick={() => onRegenerateDeliverable(item.id)}
                    className={cn(
                      "p-1.5 rounded-full transition-colors cursor-pointer",
                      isDark ? "text-zinc-400 hover:text-white hover:bg-zinc-800" : "text-[#777A80] hover:text-[#17191D] hover:bg-[#F8F7F4]"
                    )}
                    title="Regenerate this deliverable"
                  >
                    <RotateCw size={13} />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
