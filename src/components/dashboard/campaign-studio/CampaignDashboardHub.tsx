import React, { useMemo, useState } from 'react';
import {
  Archive,
  Calendar,
  CheckCircle2,
  Copy,
  Edit3,
  FilePlus2,
  Filter,
  FolderKanban,
  LayoutTemplate,
  Megaphone,
  PlayCircle,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  X
} from 'lucide-react';
import { Campaign, CampaignStudioStatus } from '../../../types/campaign';
import { AD_STUDIO_OBJECTIVES, formatCurrencyValue } from '../../../data/campaignStudioTemplates';
import { cn } from '../../../lib/utils';
import { PlatformIcon } from './PlatformLogos';

interface CampaignDashboardHubProps {
  campaigns: Campaign[];
  isDark: boolean;
  onCreateNew: () => void;
  onContinueCampaign: (campaign: Campaign) => void;
  onOpenTemplates: () => void;
  onOpenCalendar: () => void;
  onDuplicateCampaign: (campaign: Campaign) => void;
  onArchiveToggleCampaign: (campaign: Campaign) => void;
  onDeleteCampaign: (campaignId: string) => void;
  onOpenFunnelMode: (campaign: Campaign) => void;
}

const STATUS_DISPLAY: Record<string, { label: string; colorLight: string; colorDark: string }> = {
  draft: {
    label: 'Draft',
    colorLight: 'bg-zinc-100 text-zinc-700 border-zinc-200',
    colorDark: 'bg-zinc-800 text-zinc-300 border-zinc-700'
  },
  in_progress: {
    label: 'Draft',
    colorLight: 'bg-zinc-100 text-zinc-700 border-zinc-200',
    colorDark: 'bg-zinc-800 text-zinc-300 border-zinc-700'
  },
  generating: {
    label: 'Generating',
    colorLight: 'bg-amber-50 text-amber-800 border-amber-200',
    colorDark: 'bg-amber-950/50 text-amber-300 border-amber-800/60'
  },
  ready_for_review: {
    label: 'Ready for Review',
    colorLight: 'bg-sky-50 text-sky-800 border-sky-200',
    colorDark: 'bg-sky-950/50 text-sky-300 border-sky-800/60'
  },
  ready: {
    label: 'Ready for Launch',
    colorLight: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    colorDark: 'bg-emerald-950/50 text-emerald-300 border-emerald-800/60'
  },
  ready_for_launch: {
    label: 'Ready for Launch',
    colorLight: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    colorDark: 'bg-emerald-950/50 text-emerald-300 border-emerald-800/60'
  },
  active: {
    label: 'Ready for Launch',
    colorLight: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    colorDark: 'bg-emerald-950/50 text-emerald-300 border-emerald-800/60'
  },
  completed: {
    label: 'Completed',
    colorLight: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    colorDark: 'bg-indigo-950/50 text-indigo-300 border-indigo-800/60'
  },
  archived: {
    label: 'Archived',
    colorLight: 'bg-stone-100 text-stone-600 border-stone-200',
    colorDark: 'bg-zinc-900 text-zinc-500 border-zinc-800'
  }
};

export function resolveCampaignDisplayStatus(c: Campaign): CampaignStudioStatus {
  if (c.status === 'archived' || c.studioStatus === 'archived') return 'archived';
  if (c.studioStatus) return c.studioStatus;
  if (c.status === 'completed') return 'completed';
  if (c.status === 'ready_for_launch' || c.status === 'ready' || c.status === 'active') return 'ready_for_launch';
  if (c.status === 'ready_for_review') return 'ready_for_review';
  if (c.status === 'generating') return 'generating';
  return 'draft';
}

export const CampaignDashboardHub: React.FC<CampaignDashboardHubProps> = ({
  campaigns,
  isDark,
  onCreateNew,
  onContinueCampaign,
  onOpenTemplates,
  onOpenCalendar,
  onDuplicateCampaign,
  onArchiveToggleCampaign,
  onDeleteCampaign,
  onOpenFunnelMode
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CampaignStudioStatus>('all');
  const [showAllRows, setShowAllRows] = useState(false);
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<Campaign | null>(null);

  const metrics = useMemo(() => {
    const nonArchived = campaigns.filter((c) => resolveCampaignDisplayStatus(c) !== 'archived');
    const drafts = campaigns.filter((c) => resolveCampaignDisplayStatus(c) === 'draft');
    const completed = campaigns.filter((c) => resolveCampaignDisplayStatus(c) === 'completed');
    const readyForLaunch = campaigns.filter((c) => resolveCampaignDisplayStatus(c) === 'ready_for_launch');
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const recent = nonArchived.filter((c) => new Date(c.updatedAt).getTime() >= sevenDaysAgo);

    return {
      total: nonArchived.length,
      drafts: drafts.length,
      completed: completed.length,
      readyForLaunch: readyForLaunch.length,
      recent: recent.length,
      latestDraft: drafts[0] || nonArchived[0] || null
    };
  }, [campaigns]);

  const filteredCampaigns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return campaigns.filter((c) => {
      const st = resolveCampaignDisplayStatus(c);
      if (statusFilter === 'all' && st === 'archived') return false;
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        String(c.studioData?.businessInfo?.businessName || c.brief?.businessName || '')
          .toLowerCase()
          .includes(q) ||
        String(c.objective || '').toLowerCase().includes(q)
      );
    });
  }, [campaigns, searchQuery, statusFilter]);

  const displayedCampaigns = showAllRows ? filteredCampaigns : filteredCampaigns.slice(0, 8);

  const cardBg = isDark
    ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
    : 'bg-white border-[#E8E4DC] text-[#17191D] shadow-xs';
  const mutedText = isDark ? 'text-zinc-400' : 'text-[#6B6E75]';

  return (
    <div className="space-y-6">
      {/* Hero Control Banner */}
      <div className={cn('rounded-3xl border p-6 sm:p-8', cardBg)}>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-nc-gradient text-white flex items-center justify-center shadow-xs shrink-0">
                <Megaphone className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Campaign Studio</h1>
                <p className={cn('text-xs sm:text-sm', mutedText)}>
                  Plan, write, design, preview, and prepare Facebook, Instagram & X (Twitter) ad campaigns with manual launch guides.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onCreateNew}
              className="px-5 py-2.5 rounded-xl bg-nc-gradient hover:opacity-95 text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-sm transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create New Campaign
            </button>

            {metrics.latestDraft && (
              <button
                type="button"
                onClick={() => onContinueCampaign(metrics.latestDraft!)}
                className={cn(
                  'px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-2 transition cursor-pointer',
                  isDark
                    ? 'border-zinc-700 bg-zinc-950 hover:bg-zinc-800 text-zinc-100'
                    : 'border-[#E8E4DC] bg-[#F8F7F4] hover:bg-[#EFECE5] text-[#17191D]'
                )}
              >
                <PlayCircle className="w-4 h-4 text-[#FF9B35]" />
                Continue Draft
              </button>
            )}

            <button
              type="button"
              onClick={onOpenTemplates}
              className={cn(
                'px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-2 transition cursor-pointer',
                isDark
                  ? 'border-zinc-700 bg-zinc-950 hover:bg-zinc-800 text-zinc-100'
                  : 'border-[#E8E4DC] bg-white hover:bg-[#F8F7F4] text-[#17191D]'
              )}
            >
              <LayoutTemplate className="w-4 h-4 text-[#FF9B35]" />
              Campaign Templates
            </button>

            <button
              type="button"
              onClick={onOpenCalendar}
              className={cn(
                'px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold flex items-center gap-2 transition cursor-pointer',
                isDark
                  ? 'border-zinc-700 bg-zinc-950 hover:bg-zinc-800 text-zinc-100'
                  : 'border-[#E8E4DC] bg-white hover:bg-[#F8F7F4] text-[#17191D]'
              )}
            >
              <Calendar className="w-4 h-4 text-[#FF9B35]" />
              Campaign Calendar
            </button>
          </div>
        </div>
      </div>

      {/* Real Saved Campaign KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {[
          { label: 'Total Campaigns', value: metrics.total, note: 'Active workspace records' },
          { label: 'Draft Campaigns', value: metrics.drafts, note: 'In preparation wizard' },
          { label: 'Ready for Launch', value: metrics.readyForLaunch, note: 'Launch guide prepared' },
          { label: 'Completed', value: metrics.completed, note: 'Saved finished builds' },
          { label: 'Recent (7 Days)', value: metrics.recent, note: 'Updated this week' }
        ].map((kpi) => (
          <div key={kpi.label} className={cn('rounded-2xl border p-4 space-y-1', cardBg)}>
            <div className={cn('text-[11px] font-semibold uppercase tracking-wider', mutedText)}>
              {kpi.label}
            </div>
            <div className="text-2xl sm:text-3xl font-extrabold tabular-nums tracking-tight">{kpi.value}</div>
            <div className={cn('text-xs truncate', mutedText)}>{kpi.note}</div>
          </div>
        ))}
      </div>

      {/* Saved Campaigns List & Filters */}
      <div className={cn('rounded-3xl border p-5 sm:p-6 space-y-5', cardBg)}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <FolderKanban className="w-5 h-5 text-[#FF9B35]" />
            <div>
              <h2 className="text-lg font-bold">Your Ad Campaigns</h2>
              <p className={cn('text-xs', mutedText)}>
                All campaigns autosave to Cloud Firestore and preserve Brand DNA safely.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className={cn('w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2', mutedText)} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search campaigns..."
                className={cn(
                  'pl-9 pr-3 py-2 rounded-xl border text-xs w-48 sm:w-60 focus:outline-none focus:ring-2 focus:ring-[#FF9B35]/30',
                  isDark
                    ? 'bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-500'
                    : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
                )}
              />
            </div>

            <div className="flex items-center gap-1.5">
              <Filter className={cn('w-3.5 h-3.5', mutedText)} />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className={cn(
                  'px-3 py-2 rounded-xl border text-xs font-medium focus:outline-none',
                  isDark ? 'bg-zinc-950 border-zinc-800 text-zinc-200' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
                )}
              >
                <option value="all">All Active ({metrics.total})</option>
                <option value="draft">Draft</option>
                <option value="ready_for_review">Ready for Review</option>
                <option value="ready_for_launch">Ready for Launch</option>
                <option value="completed">Completed</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            {filteredCampaigns.length > 8 && (
              <button
                type="button"
                onClick={() => setShowAllRows((v) => !v)}
                className={cn(
                  'px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer',
                  isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-[#E8E4DC] hover:bg-[#F8F7F4]'
                )}
              >
                {showAllRows ? 'Show Recent 8' : `View All Campaigns (${filteredCampaigns.length})`}
              </button>
            )}
          </div>
        </div>

        {displayedCampaigns.length === 0 ? (
          <div
            className={cn(
              'rounded-2xl border border-dashed p-10 text-center space-y-3',
              isDark ? 'border-zinc-800 bg-zinc-950/40' : 'border-[#E8E4DC] bg-[#F8F7F4]'
            )}
          >
            <Sparkles className="w-8 h-8 mx-auto text-[#FF9B35]" />
            <h3 className="text-base font-bold">
              {campaigns.length === 0 ? 'Create your first ad campaign' : 'No campaigns match this filter'}
            </h3>
            <p className={cn('text-xs max-w-md mx-auto', mutedText)}>
              Launch the 10-step Campaign Studio wizard or pick one of the 10 ready-to-use Campaign Templates.
            </p>
            <div className="flex justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={onCreateNew}
                className="px-4 py-2 rounded-xl bg-nc-gradient text-white text-xs font-bold cursor-pointer"
              >
                Create New Campaign
              </button>
              <button
                type="button"
                onClick={onOpenTemplates}
                className={cn(
                  'px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer',
                  isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-[#E8E4DC] bg-white hover:bg-[#EFECE5]'
                )}
              >
                Browse 10 Templates
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {displayedCampaigns.map((camp) => {
              const displayStatus = resolveCampaignDisplayStatus(camp);
              const badgeMeta = STATUS_DISPLAY[displayStatus] || STATUS_DISPLAY.draft;
              const platforms = camp.studioData?.platforms || camp.platforms || ['facebook', 'instagram'];
              const objId = camp.studioData?.adObjective || camp.objective;
              const objLabel =
                AD_STUDIO_OBJECTIVES.find((o) => o.id === objId)?.label ||
                String(objId || 'Lead Generation').replace(/_/g, ' ');
              const stepNum = camp.wizardStep || Math.min(10, Math.max(1, camp.currentStage || 1));
              const budget = camp.studioData?.budget;

              return (
                <div
                  key={camp.id}
                  className={cn(
                    'rounded-2xl border p-5 flex flex-col justify-between gap-4 transition',
                    isDark
                      ? 'bg-zinc-950/70 border-zinc-800 hover:border-zinc-700'
                      : 'bg-[#FCFBF9] border-[#E8E4DC] hover:border-[#D5CFC3]'
                  )}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-base font-bold truncate">{camp.name}</h3>
                        <p className={cn('text-xs truncate mt-0.5', mutedText)}>
                          {camp.studioData?.businessInfo?.businessName || camp.brief?.businessName || 'Brand'} · {objLabel}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'px-2.5 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0',
                          isDark ? badgeMeta.colorDark : badgeMeta.colorLight
                        )}
                      >
                        {badgeMeta.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5">
                        {platforms.map((p) => (
                          <span
                            key={p}
                            title={p}
                            className={cn(
                              'inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium',
                              isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#E8E4DC]'
                            )}
                          >
                            <PlatformIcon platform={p} className="w-3.5 h-3.5" />
                            <span className="capitalize">{p === 'x' ? 'X' : p}</span>
                          </span>
                        ))}
                      </div>

                      <div className={cn('text-xs font-medium tabular-nums', mutedText)}>
                        Step {stepNum}/10
                        {budget
                          ? ` · ${formatCurrencyValue(budget.amount, budget.currency)}/${budget.budgetType === 'daily' ? 'day' : 'total'}`
                          : ''}
                      </div>
                    </div>

                    {budget?.startDate && budget?.endDate && (
                      <div className={cn('text-[11px] flex items-center gap-1.5', mutedText)}>
                        <Calendar className="w-3.5 h-3.5" />
                        <span>
                          Planned: {budget.startDate} → {budget.endDate} ({budget.durationDays} days)
                        </span>
                      </div>
                    )}
                  </div>

                  <div
                    className={cn(
                      'pt-3 border-t flex flex-wrap items-center justify-between gap-2',
                      isDark ? 'border-zinc-800' : 'border-[#E8E4DC]'
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onContinueCampaign(camp)}
                        className={cn(
                          'px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer',
                          isDark
                            ? 'bg-white text-[#17191D] hover:bg-zinc-200'
                            : 'bg-[#17191D] text-white hover:bg-[#2A2E35]'
                        )}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        {displayStatus === 'completed' || displayStatus === 'ready_for_launch'
                          ? 'Open Campaign'
                          : 'Continue Setup'}
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenFunnelMode(camp)}
                        className={cn(
                          'px-3 py-1.5 rounded-xl border text-xs font-medium transition cursor-pointer',
                          isDark
                            ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-300'
                            : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#52545A]'
                        )}
                        title="Open full-funnel landing page, domain hosting, and CRM telemetry workspace"
                      >
                        Funnel & CRM
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onDuplicateCampaign(camp)}
                        className={cn(
                          'p-2 rounded-lg transition cursor-pointer',
                          isDark ? 'hover:bg-zinc-800 text-zinc-400' : 'hover:bg-[#F2EFE9] text-[#6B6E75]'
                        )}
                        title="Duplicate campaign"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onArchiveToggleCampaign(camp)}
                        className={cn(
                          'p-2 rounded-lg transition cursor-pointer',
                          isDark ? 'hover:bg-zinc-800 text-zinc-400' : 'hover:bg-[#F2EFE9] text-[#6B6E75]'
                        )}
                        title={displayStatus === 'archived' ? 'Restore campaign' : 'Archive campaign'}
                      >
                        {displayStatus === 'archived' ? (
                          <RotateCcw className="w-4 h-4" />
                        ) : (
                          <Archive className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteTarget(camp)}
                        className="p-2 rounded-lg text-rose-500 hover:bg-rose-500/10 transition cursor-pointer"
                        title="Delete campaign"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Confirmation Modal for Delete (Zero window.confirm) */}
      {confirmDeleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className={cn('w-full max-w-md rounded-2xl border p-6 space-y-4', cardBg)}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Delete Campaign?</h3>
              <button
                type="button"
                onClick={() => setConfirmDeleteTarget(null)}
                className={cn('p-1.5 rounded-lg', isDark ? 'hover:bg-zinc-800' : 'hover:bg-[#F2EFE9]')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className={cn('text-sm', mutedText)}>
              This permanently removes <strong className={isDark ? 'text-white' : 'text-[#17191D]'}>{confirmDeleteTarget.name}</strong> from your Campaign Studio workspace. This cannot be undone.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteTarget(null)}
                className={cn(
                  'px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer',
                  isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-[#E8E4DC] hover:bg-[#F2EFE9]'
                )}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = confirmDeleteTarget.id;
                  setConfirmDeleteTarget(null);
                  onDeleteCampaign(id);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Delete Campaign
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
