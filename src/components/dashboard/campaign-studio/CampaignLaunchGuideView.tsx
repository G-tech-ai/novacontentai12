import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  FileJson,
  FileText,
  Loader2,
  Rocket,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { Campaign, LaunchGuideStep } from '../../../types/campaign';
import { AD_STUDIO_OBJECTIVES, formatCurrencyValue } from '../../../data/campaignStudioTemplates';
import { buildLaunchGuideMarkdown } from '../../../services/campaignStudioService';
import { cn } from '../../../lib/utils';
import { PlatformIcon } from './PlatformLogos';
import { toast } from 'react-toastify';

interface CampaignLaunchGuideViewProps {
  campaign: Campaign;
  isDark: boolean;
  isRunningAudit: boolean;
  isGeneratingGuide: boolean;
  isExportingZip: boolean;
  onRunAudit: () => void;
  onPrepareLaunchGuide: () => void;
  onExportCreativesZip: () => void;
  onMarkReadyForLaunch: () => void;
  onMarkCompleted: () => void;
  onJumpToStep: (step: number) => void;
}

export const CampaignLaunchGuideView: React.FC<CampaignLaunchGuideViewProps> = ({
  campaign,
  isDark,
  isRunningAudit,
  isGeneratingGuide,
  isExportingZip,
  onRunAudit,
  onPrepareLaunchGuide,
  onExportCreativesZip,
  onMarkReadyForLaunch,
  onMarkCompleted,
  onJumpToStep
}) => {
  const sd = campaign.studioData;
  const [guideTab, setGuideTab] = useState<'meta' | 'x'>(
    sd?.platforms.includes('facebook') || sd?.platforms.includes('instagram') ? 'meta' : 'x'
  );
  const [checkedChecklist, setCheckedChecklist] = useState<Record<number, boolean>>({});

  if (!sd) return null;

  const objLabel =
    AD_STUDIO_OBJECTIVES.find((o) => o.id === sd.adObjective)?.label || sd.adObjective;

  const cardBg = isDark
    ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
    : 'bg-white border-[#E8E4DC] text-[#17191D] shadow-xs';
  const mutedText = isDark ? 'text-zinc-400' : 'text-[#6B6E75]';

  const handleDownloadGuideMarkdown = () => {
    const md = buildLaunchGuideMarkdown(campaign);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${campaign.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-launch-guide.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Downloaded Complete Launch Guide (.md)');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(campaign, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${campaign.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-campaign-spec.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Exported Campaign Brief & Settings JSON');
  };

  const handleCopyAllAdCopy = () => {
    const bundle = sd.adCopies
      .map(
        (c) =>
          `[${c.platform.toUpperCase()} — ${c.angleLabel}]\nHeadline: ${c.headline}\nPrimary Text: ${c.primaryText}\nCTA: ${c.cta}${c.hashtags.length ? `\nHashtags: ${c.hashtags.join(' ')}` : ''}`
      )
      .join('\n\n---\n\n');
    navigator.clipboard.writeText(bundle);
    toast.success('Copied all ad copy variations to clipboard!');
  };

  const renderStepsList = (steps: LaunchGuideStep[]) => {
    if (!steps.length) {
      return (
        <div className={cn('p-6 rounded-2xl border border-dashed text-xs text-center', isDark ? 'border-zinc-800' : 'border-[#E8E4DC]')}>
          <p className={mutedText}>This platform was not selected in Step 1, or guide steps have not been generated yet.</p>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        {steps.map((st) => (
          <div
            key={`${st.level}-${st.stepNumber}-${st.title}`}
            className={cn(
              'rounded-2xl border p-4 sm:p-5 space-y-3',
              isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#FCFBF9] border-[#E8E4DC]'
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-nc-gradient text-white text-xs font-extrabold flex items-center justify-center">
                  {st.stepNumber}
                </span>
                <h4 className="text-sm font-bold">{st.title}</h4>
              </div>
              <span
                className={cn(
                  'px-2.5 py-0.5 rounded-md text-[11px] font-semibold border',
                  isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-300' : 'bg-white border-[#E8E4DC] text-[#52545A]'
                )}
              >
                {st.level}
              </span>
            </div>

            <ul className="space-y-1.5 text-xs sm:text-sm leading-relaxed list-disc pl-5">
              {st.instructions.map((ins, i) => (
                <li key={i}>{ins}</li>
              ))}
            </ul>

            {st.fieldValues && st.fieldValues.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                {st.fieldValues.map((fv, i) => (
                  <div
                    key={i}
                    className={cn(
                      'p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2',
                      isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#E8E4DC]'
                    )}
                  >
                    <div className="min-w-0">
                      <div className={cn('text-[10px] font-bold uppercase tracking-wider', mutedText)}>
                        {fv.label}
                      </div>
                      <div className="font-medium truncate">{fv.value}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(fv.value);
                        toast.success(`Copied ${fv.label}`);
                      }}
                      className={cn('p-1.5 rounded-lg shrink-0 cursor-pointer', isDark ? 'hover:bg-zinc-800' : 'hover:bg-[#F2EFE9]')}
                      title="Copy value"
                    >
                      <ClipboardCopy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Summary Snapshot */}
      <div className={cn('rounded-3xl border p-6 space-y-5', cardBg)}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight">Campaign Review & Manual Launch Kit</h2>
            <p className={cn('text-xs sm:text-sm mt-1', mutedText)}>
              Verify every campaign component below, run the AI Quality & Policy Audit, and prepare your step-by-step manual setup guide.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={isRunningAudit}
              onClick={onRunAudit}
              className={cn(
                'px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 transition cursor-pointer disabled:opacity-60',
                isDark ? 'border-zinc-700 bg-zinc-950 hover:bg-zinc-800' : 'border-[#E8E4DC] bg-[#F8F7F4] hover:bg-[#EFECE5]'
              )}
            >
              {isRunningAudit ? <Loader2 className="w-4 h-4 animate-spin text-[#FF9B35]" /> : <ShieldCheck className="w-4 h-4 text-[#FF9B35]" />}
              Run AI Readiness Audit
            </button>

            <button
              type="button"
              disabled={isGeneratingGuide}
              onClick={onPrepareLaunchGuide}
              className="px-5 py-2.5 rounded-xl bg-nc-gradient hover:opacity-95 text-white text-xs font-bold flex items-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-60"
            >
              {isGeneratingGuide ? <Loader2 className="w-4 h-4 animate-spin" /> : <Rocket className="w-4 h-4" />}
              Prepare My Campaign Launch Guide
            </button>
          </div>
        </div>

        {/* Configuration Overview Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
          <div className={cn('p-4 rounded-2xl border space-y-2', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#FCFBF9] border-[#E8E4DC]')}>
            <div className="flex items-center justify-between">
              <span className={cn('font-bold uppercase tracking-wider text-[10px]', mutedText)}>Platforms & Objective</span>
              <button type="button" onClick={() => onJumpToStep(1)} className="text-[#FF9B35] font-semibold cursor-pointer">
                Edit
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              {sd.platforms.map((p) => (
                <PlatformIcon key={p} platform={p} className="w-4 h-4" />
              ))}
              <span className="font-bold ml-1">{objLabel}</span>
            </div>
          </div>

          <div className={cn('p-4 rounded-2xl border space-y-2', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#FCFBF9] border-[#E8E4DC]')}>
            <div className="flex items-center justify-between">
              <span className={cn('font-bold uppercase tracking-wider text-[10px]', mutedText)}>Audience Targeting</span>
              <button type="button" onClick={() => onJumpToStep(5)} className="text-[#FF9B35] font-semibold cursor-pointer">
                Edit
              </button>
            </div>
            <div className="font-bold truncate">
              {sd.targeting.countries.join(', ') || 'Broad'} · Ages {sd.targeting.ageMin}–{sd.targeting.ageMax}
            </div>
            <div className={cn('truncate', mutedText)}>
              {sd.targeting.interests.slice(0, 3).join(', ') || 'No interests specified'}
            </div>
          </div>

          <div className={cn('p-4 rounded-2xl border space-y-2', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#FCFBF9] border-[#E8E4DC]')}>
            <div className="flex items-center justify-between">
              <span className={cn('font-bold uppercase tracking-wider text-[10px]', mutedText)}>Budget & Schedule</span>
              <button type="button" onClick={() => onJumpToStep(6)} className="text-[#FF9B35] font-semibold cursor-pointer">
                Edit
              </button>
            </div>
            <div className="font-bold">
              {formatCurrencyValue(sd.budget.amount, sd.budget.currency)} ({sd.budget.budgetType})
            </div>
            <div className={mutedText}>
              {sd.budget.startDate} → {sd.budget.endDate} ({sd.budget.durationDays}d)
            </div>
          </div>

          <div className={cn('p-4 rounded-2xl border space-y-2', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#FCFBF9] border-[#E8E4DC]')}>
            <div className="flex items-center justify-between">
              <span className={cn('font-bold uppercase tracking-wider text-[10px]', mutedText)}>Copy & Creatives</span>
              <button type="button" onClick={() => onJumpToStep(7)} className="text-[#FF9B35] font-semibold cursor-pointer">
                Edit
              </button>
            </div>
            <div className="font-bold">
              {sd.adCopies.length} Copy Variations · {sd.adCreatives.length} Visuals
            </div>
            <div className={cn('truncate', mutedText)}>
              URL: {sd.businessInfo.websiteUrl || 'Not added yet'}
            </div>
          </div>
        </div>
      </div>

      {/* AI Readiness & Policy Review Panel */}
      {sd.audit && (
        <div className={cn('rounded-3xl border p-6 space-y-4', cardBg)}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-nc-gradient text-white flex items-center justify-center text-lg font-extrabold tabular-nums">
                {sd.audit.readinessScore}
              </div>
              <div>
                <h3 className="text-base font-bold">AI Quality & Policy Audit: {sd.audit.readinessLabel}</h3>
                <p className={cn('text-xs', mutedText)}>
                  Evaluated message match, platform text constraints, and Meta/X compliance policies.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className={cn('p-4 rounded-2xl border space-y-2', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-emerald-50/50 border-emerald-200')}>
              <div className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Strengths
              </div>
              <ul className="space-y-1 list-disc pl-4">
                {sd.audit.strengths.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>

            <div className={cn('p-4 rounded-2xl border space-y-2', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-amber-50/50 border-amber-200')}>
              <div className="font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" /> Policy & Compliance Notes
              </div>
              <ul className="space-y-1 list-disc pl-4">
                {[...sd.audit.warnings, ...sd.audit.policyComplianceFlags].slice(0, 5).map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>

            <div className={cn('p-4 rounded-2xl border space-y-2', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]')}>
              <div className="font-bold flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#FF9B35]" /> Recommended Actions
              </div>
              <ul className="space-y-1.5">
                {sd.audit.improvementActions.map((act, i) => (
                  <li key={i}>
                    <span className="font-bold">{act.section}:</span> {act.recommendation}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Manual Launch Guide Section */}
      {sd.launchGuide && (
        <div className={cn('rounded-3xl border p-6 space-y-5', cardBg)}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-extrabold">Step-by-Step Manual Launch Guide</h3>
              <p className={cn('text-xs mt-0.5', mutedText)}>{sd.launchGuide.overviewNote}</p>
            </div>

            <div className="flex gap-2">
              {(sd.platforms.includes('facebook') || sd.platforms.includes('instagram')) && (
                <button
                  type="button"
                  onClick={() => setGuideTab('meta')}
                  className={cn(
                    'px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer',
                    guideTab === 'meta'
                      ? 'bg-[#1877F2] text-white border-[#1877F2]'
                      : isDark
                      ? 'border-zinc-700 bg-zinc-950 text-zinc-300'
                      : 'border-[#E8E4DC] bg-[#F8F7F4] text-[#52545A]'
                  )}
                >
                  Meta Ads Manager (FB & IG)
                </button>
              )}
              {sd.platforms.includes('x') && (
                <button
                  type="button"
                  onClick={() => setGuideTab('x')}
                  className={cn(
                    'px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer',
                    guideTab === 'x'
                      ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-900'
                      : isDark
                      ? 'border-zinc-700 bg-zinc-950 text-zinc-300'
                      : 'border-[#E8E4DC] bg-[#F8F7F4] text-[#52545A]'
                  )}
                >
                  X Ads Manager
                </button>
              )}
            </div>
          </div>

          {guideTab === 'meta'
            ? renderStepsList(sd.launchGuide.metaAdsManagerSteps)
            : renderStepsList(sd.launchGuide.xAdsManagerSteps)}

          {sd.launchGuide.preLaunchChecklist.length > 0 && (
            <div className={cn('p-4 rounded-2xl border space-y-2.5', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#FFF5EC] border-[#FF9B35]/30')}>
              <div className="text-xs font-bold uppercase tracking-wider text-[#FF9B35]">
                Final Pre-Launch Verification Checklist
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {sd.launchGuide.preLaunchChecklist.map((item, idx) => (
                  <label key={idx} className="flex items-start gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(checkedChecklist[idx])}
                      onChange={() =>
                        setCheckedChecklist((prev) => ({ ...prev, [idx]: !prev[idx] }))
                      }
                      className="mt-0.5 accent-[#FF9B35]"
                    />
                    <span className={checkedChecklist[idx] ? 'line-through opacity-60' : ''}>{item}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Export & Save Actions */}
      <div className={cn('rounded-3xl border p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4', cardBg)}>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadGuideMarkdown}
            className={cn(
              'px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer',
              isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-[#E8E4DC] hover:bg-[#F8F7F4]'
            )}
          >
            <FileText className="w-4 h-4 text-[#FF9B35]" />
            Download Launch Guide (.MD)
          </button>

          <button
            type="button"
            disabled={isExportingZip}
            onClick={onExportCreativesZip}
            className={cn(
              'px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60',
              isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-[#E8E4DC] hover:bg-[#F8F7F4]'
            )}
          >
            {isExportingZip ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4 text-[#FF9B35]" />}
            Download Ad Creatives (.ZIP)
          </button>

          <button
            type="button"
            onClick={handleCopyAllAdCopy}
            className={cn(
              'px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer',
              isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-[#E8E4DC] hover:bg-[#F8F7F4]'
            )}
          >
            <ClipboardCopy className="w-4 h-4" />
            Copy All Ad Copy
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className={cn(
              'px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer',
              isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-[#E8E4DC] hover:bg-[#F8F7F4]'
            )}
          >
            <FileJson className="w-4 h-4" />
            Export JSON Brief
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onMarkReadyForLaunch}
            className={cn(
              'px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer',
              isDark ? 'border-emerald-800 bg-emerald-950/50 text-emerald-300' : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            )}
          >
            <Check className="w-4 h-4" />
            Save as Ready for Launch
          </button>

          <button
            type="button"
            onClick={onMarkCompleted}
            className="px-5 py-2.5 rounded-xl bg-nc-gradient text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            Save Completed Campaign
          </button>
        </div>
      </div>
    </div>
  );
};
