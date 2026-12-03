import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  DollarSign,
  Building2,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  X,
  TrendingUp,
  Award,
  Trash2,
  Cloud,
  Search,
  RefreshCw,
  Download,
  Calendar,
  Phone,
  Mail,
  Tag,
  MessageSquare,
  SlidersHorizontal,
  ArrowUpRight,
  Clock,
  Target,
  AlertCircle
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAuth } from '../../contexts/AuthContext';
import {
  CrmDealActivity,
  CrmDealRecord,
  CrmDealStage,
  subscribeUserCrmDeals,
  saveCrmDealToCloud,
  deleteCrmDealFromCloud
} from '../../services/workspaceSyncService';
import { loadUserFunnels } from '../../services/funnelService';
import { loadUserWebinars } from '../../services/webinarService';
import { toast } from 'react-toastify';

interface CrmDealsViewProps {
  isDark?: boolean;
}

type Deal = CrmDealRecord;

const STAGES: { id: CrmDealStage; label: string; color: string; defaultProb: number }[] = [
  { id: 'lead', label: 'New Leads', color: 'border-t-[#A09B91]', defaultProb: 30 },
  { id: 'contacted', label: 'Contacted', color: 'border-t-[#17191D]', defaultProb: 45 },
  { id: 'meeting', label: 'Demo / Pitch', color: 'border-t-[#FF9B35]', defaultProb: 60 },
  { id: 'proposal', label: 'Proposal Sent', color: 'border-t-[#F36D78]', defaultProb: 80 },
  { id: 'won', label: 'Closed Won', color: 'border-t-emerald-600', defaultProb: 100 },
  { id: 'lost', label: 'Closed Lost', color: 'border-t-rose-500', defaultProb: 0 }
];

function getDefaultProbability(stage: CrmDealStage): number {
  return STAGES.find((s) => s.id === stage)?.defaultProb ?? 30;
}

function getStageLabel(stage: CrmDealStage): string {
  return STAGES.find((s) => s.id === stage)?.label ?? stage;
}

function formatActivityDate(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return iso;
  return new Date(ts).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}

function csvEscape(val: unknown): string {
  const str = String(val ?? '').replace(/"/g, '""');
  return `"${str}"`;
}

export const CrmDealsView: React.FC<CrmDealsViewProps> = ({
  isDark = false
}) => {
  const { user } = useAuth();
  const [cloudSynced, setCloudSynced] = useState(false);

  const [deals, setDeals] = useState<Deal[]>(() => {
    try {
      const saved = localStorage.getItem('novacontent_crm_deals');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  // Toolbar & Drag state
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [showLostColumn, setShowLostColumn] = useState(true);
  const [draggedDealId, setDraggedDealId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<CrmDealStage | null>(null);
  const [isSyncingLeads, setIsSyncingLeads] = useState(false);

  // Add Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newDeal, setNewDeal] = useState({
    name: '',
    company: '',
    email: '',
    phone: '',
    source: 'Manual Entry',
    value: 0,
    stage: 'lead' as CrmDealStage,
    nextFollowUpAt: '',
    notes: ''
  });

  // Slide-Over Deal Detail Drawer State
  const [activeDeal, setActiveDeal] = useState<Deal | null>(null);
  const [tagInput, setTagInput] = useState('');
  const [activityNote, setActivityNote] = useState('');
  const [isSavingDrawer, setIsSavingDrawer] = useState(false);

  // Live Firestore subscription scoped strictly to authenticated user
  useEffect(() => {
    if (!user?.uid) {
      setCloudSynced(false);
      return;
    }

    const unsubscribe = subscribeUserCrmDeals(
      user.uid,
      (cloudDeals) => {
        setDeals(cloudDeals);
        setCloudSynced(true);
      },
      () => {
        setCloudSynced(false);
      }
    );

    return () => unsubscribe();
  }, [user?.uid]);

  useEffect(() => {
    try {
      localStorage.setItem('novacontent_crm_deals', JSON.stringify(deals));
    } catch {}
  }, [deals]);

  useEffect(() => {
    const handler = (e: any) => {
      if (e.detail && Array.isArray(e.detail)) {
        setDeals(e.detail);
      }
    };
    window.addEventListener('novacontent_deals_updated', handler);
    return () => window.removeEventListener('novacontent_deals_updated', handler);
  }, []);

  // Unique sources for filter dropdown
  const uniqueSources = useMemo(() => {
    const set = new Set<string>();
    deals.forEach((d) => {
      if (d.source && d.source.trim()) set.add(d.source.trim());
    });
    return Array.from(set).sort();
  }, [deals]);

  // Filtered deals
  const filteredDeals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deals.filter((d) => {
      if (sourceFilter !== 'all' && (d.source || '') !== sourceFilter) return false;
      if (!q) return true;
      return (
        d.name.toLowerCase().includes(q) ||
        d.company.toLowerCase().includes(q) ||
        (d.email || '').toLowerCase().includes(q) ||
        (d.source || '').toLowerCase().includes(q) ||
        (d.notes || '').toLowerCase().includes(q) ||
        (d.utmSource || '').toLowerCase().includes(q) ||
        (d.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [deals, searchQuery, sourceFilter]);

  // Accurate Pipeline Metrics
  const metrics = useMemo(() => {
    const openDeals = deals.filter((d) => d.stage !== 'won' && d.stage !== 'lost');
    const wonDeals = deals.filter((d) => d.stage === 'won');
    const lostDeals = deals.filter((d) => d.stage === 'lost');

    const activePipeline = openDeals.reduce((sum, d) => sum + (Number(d.value) || 0), 0);
    const wonRevenue = wonDeals.reduce((sum, d) => sum + (Number(d.value) || 0), 0);
    const weightedForecast =
      wonRevenue +
      openDeals.reduce(
        (sum, d) => sum + ((Number(d.value) || 0) * (Number(d.probability) || 0)) / 100,
        0
      );

    const closedCount = wonDeals.length + lostDeals.length;
    const winRate = closedCount > 0 ? Math.round((wonDeals.length / closedCount) * 100) : 0;

    return {
      openCount: openDeals.length,
      wonCount: wonDeals.length,
      lostCount: lostDeals.length,
      activePipeline,
      wonRevenue,
      weightedForecast: Math.round(weightedForecast),
      winRate
    };
  }, [deals]);

  const persistDealUpdate = async (updated: Deal) => {
    setDeals((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
    if (activeDeal?.id === updated.id) {
      setActiveDeal(updated);
    }
    if (user?.uid) {
      await saveCrmDealToCloud(user.uid, updated);
    }
  };

  const transitionDealStage = (dealId: string, nextStage: CrmDealStage) => {
    const target = deals.find((d) => d.id === dealId);
    if (!target || target.stage === nextStage) return;

    const nowIso = new Date().toISOString();
    const activity: CrmDealActivity = {
      id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'stage_changed',
      summary: `Moved from ${getStageLabel(target.stage)} to ${getStageLabel(nextStage)}`,
      timestamp: nowIso
    };

    const updated: Deal = {
      ...target,
      stage: nextStage,
      probability: getDefaultProbability(nextStage),
      activities: [activity, ...(target.activities || [])].slice(0, 25)
    };

    persistDealUpdate(updated).catch(() => {});
    toast.success(`Moved to ${getStageLabel(nextStage)}`);
  };

  const moveDealStep = (dealId: string, direction: 'forward' | 'backward') => {
    const stepOrder: CrmDealStage[] = ['lead', 'contacted', 'meeting', 'proposal', 'won'];
    const target = deals.find((d) => d.id === dealId);
    if (!target) return;
    const currentIndex = stepOrder.indexOf(target.stage);
    const safeIdx = currentIndex === -1 ? 0 : currentIndex;
    const nextIdx =
      direction === 'forward'
        ? Math.min(stepOrder.length - 1, safeIdx + 1)
        : Math.max(0, safeIdx - 1);
    transitionDealStage(dealId, stepOrder[nextIdx]);
  };

  const handleDeleteDeal = (dealId: string) => {
    setDeals((prev) => prev.filter((d) => d.id !== dealId));
    if (activeDeal?.id === dealId) {
      setActiveDeal(null);
    }
    if (user?.uid) {
      deleteCrmDealFromCloud(user.uid, dealId).catch(() => {});
    }
    toast.info('Deal removed from pipeline');
  };

  const handleAddDeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeal.name.trim() || !newDeal.company.trim()) {
      toast.error('Please enter contact name and company.');
      return;
    }

    const nowIso = new Date().toISOString();
    const created: Deal = {
      id: `deal_${Date.now()}`,
      name: newDeal.name.trim(),
      company: newDeal.company.trim(),
      ...(newDeal.email.trim() ? { email: newDeal.email.trim() } : {}),
      ...(newDeal.phone.trim() ? { phone: newDeal.phone.trim() } : {}),
      source: newDeal.source.trim() || 'Manual Entry',
      value: Math.max(0, Number(newDeal.value) || 0),
      stage: newDeal.stage,
      date: 'Today',
      probability: getDefaultProbability(newDeal.stage),
      ...(newDeal.nextFollowUpAt ? { nextFollowUpAt: newDeal.nextFollowUpAt } : {}),
      ...(newDeal.notes.trim() ? { notes: newDeal.notes.trim() } : {}),
      activities: [
        {
          id: `act_create_${Date.now()}`,
          type: 'created',
          summary: `Deal created in ${getStageLabel(newDeal.stage)}`,
          timestamp: nowIso
        }
      ]
    };

    setDeals((prev) => [created, ...prev]);
    if (user?.uid) {
      saveCrmDealToCloud(user.uid, created).catch(() => {});
    }
    setIsAddModalOpen(false);
    setNewDeal({
      name: '',
      company: '',
      email: '',
      phone: '',
      source: 'Manual Entry',
      value: 0,
      stage: 'lead',
      nextFollowUpAt: '',
      notes: ''
    });
    toast.success('Deal saved to pipeline');
  };

  // Sync leads from Lead Gen Funnels & Webinar Registrations directly into CRM Deals
  const handleSyncFunnelAndWebinarLeads = async () => {
    if (!user?.uid) {
      toast.error('Please sign in to sync funnel and webinar leads.');
      return;
    }
    setIsSyncingLeads(true);
    try {
      const [funnelBundles, webinarBundles] = await Promise.all([
        loadUserFunnels(user.uid).catch(() => []),
        loadUserWebinars(user.uid).catch(() => [])
      ]);

      const existingIds = new Set(deals.map((d) => d.id));
      const existingEmails = new Set(
        deals.map((d) => (d.email || '').trim().toLowerCase()).filter(Boolean)
      );

      const imported: Deal[] = [];
      const nowIso = new Date().toISOString();

      for (const bundle of funnelBundles) {
        for (const lead of bundle.leads || []) {
          const dealId = `funnel_${lead.id}`;
          const normEmail = (lead.email || '').trim().toLowerCase();
          if (existingIds.has(dealId) || (normEmail && existingEmails.has(normEmail))) {
            continue;
          }
          const stage: CrmDealStage =
            lead.stage === 'converted'
              ? 'won'
              : lead.stage === 'lost'
              ? 'lost'
              : lead.stage === 'qualified'
              ? 'proposal'
              : lead.stage === 'nurturing'
              ? 'contacted'
              : 'lead';

          const deal: Deal = {
            id: dealId,
            name: `${lead.firstName || ''} ${lead.lastName || ''}`.trim() || lead.email,
            company: lead.company || bundle.funnel.name,
            email: lead.email,
            ...(lead.phone ? { phone: lead.phone } : {}),
            source: `Funnel: ${bundle.funnel.name}`,
            funnelId: bundle.funnel.id,
            ...(lead.utmSource ? { utmSource: lead.utmSource } : {}),
            ...(lead.utmCampaign ? { utmCampaign: lead.utmCampaign } : {}),
            tags: ['Lead Funnel', ...(lead.utmSource ? [lead.utmSource] : [])].slice(0, 10),
            value: Math.max(0, Number(lead.conversionValue) || 0),
            stage,
            date: new Date(lead.createdAt || nowIso).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric'
            }),
            probability: getDefaultProbability(stage),
            activities: [
              {
                id: `act_imp_f_${lead.id}`,
                type: 'synced',
                summary: `Imported from Lead Funnel "${bundle.funnel.name}"`,
                timestamp: lead.createdAt || nowIso
              }
            ]
          };
          imported.push(deal);
          existingIds.add(dealId);
          if (normEmail) existingEmails.add(normEmail);
        }
      }

      for (const bundle of webinarBundles) {
        for (const reg of bundle.registrations || []) {
          const dealId = `webinar_${reg.id}`;
          const normEmail = (reg.email || '').trim().toLowerCase();
          if (existingIds.has(dealId) || (normEmail && existingEmails.has(normEmail))) {
            continue;
          }
          const stage: CrmDealStage =
            reg.attendanceStatus === 'converted' || reg.leadStatus === 'converted'
              ? 'won'
              : reg.leadStatus === 'qualified' ||
                reg.attendanceStatus === 'attended' ||
                reg.attendanceStatus === 'watched_recording'
              ? 'meeting'
              : reg.remindersSent?.length > 0 || reg.attendanceStatus === 'did_not_attend'
              ? 'contacted'
              : 'lead';

          const deal: Deal = {
            id: dealId,
            name: `${reg.firstName || ''} ${reg.lastName || ''}`.trim() || reg.email,
            company: reg.company || bundle.webinar.title,
            email: reg.email,
            ...(reg.phone ? { phone: reg.phone } : {}),
            source: `Webinar: ${bundle.webinar.title}`,
            webinarId: bundle.webinar.id,
            ...(reg.utmSource ? { utmSource: reg.utmSource } : {}),
            ...(reg.utmCampaign ? { utmCampaign: reg.utmCampaign } : {}),
            tags: (reg.leadTags && reg.leadTags.length > 0 ? reg.leadTags : ['Webinar']).slice(0, 10),
            value: Math.max(0, Number(reg.conversionValue) || 0),
            stage,
            date: new Date(reg.createdAt || nowIso).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric'
            }),
            probability: getDefaultProbability(stage),
            activities: [
              {
                id: `act_imp_w_${reg.id}`,
                type: 'synced',
                summary: `Imported from Webinar "${bundle.webinar.title}" (${reg.attendanceStatus})`,
                timestamp: reg.createdAt || nowIso
              }
            ]
          };
          imported.push(deal);
          existingIds.add(dealId);
          if (normEmail) existingEmails.add(normEmail);
        }
      }

      if (imported.length === 0) {
        toast.info('All funnel and webinar leads are already synced to CRM.');
      } else {
        setDeals((prev) => [...imported, ...prev]);
        await Promise.all(imported.map((d) => saveCrmDealToCloud(user.uid, d)));
        toast.success(`Synced ${imported.length} new ${imported.length === 1 ? 'lead' : 'leads'} into CRM.`);
      }
    } catch (err) {
      console.error('[CRM Sync Error]:', err);
      toast.error('Failed to sync funnel and webinar leads.');
    } finally {
      setIsSyncingLeads(false);
    }
  };

  const handleExportCsv = () => {
    if (filteredDeals.length === 0) {
      toast.info('No deals to export.');
      return;
    }
    const headers = [
      'Name',
      'Company',
      'Email',
      'Phone',
      'Stage',
      'Value (USD)',
      'Probability (%)',
      'Source',
      'UTM Source',
      'UTM Campaign',
      'Next Follow-Up',
      'Next Action',
      'Tags',
      'Notes'
    ];
    const rows = filteredDeals.map((d) => [
      csvEscape(d.name),
      csvEscape(d.company),
      csvEscape(d.email || ''),
      csvEscape(d.phone || ''),
      csvEscape(getStageLabel(d.stage)),
      csvEscape(d.value),
      csvEscape(d.probability),
      csvEscape(d.source || ''),
      csvEscape(d.utmSource || ''),
      csvEscape(d.utmCampaign || ''),
      csvEscape(d.nextFollowUpAt || ''),
      csvEscape(d.nextAction || ''),
      csvEscape((d.tags || []).join('; ')),
      csvEscape(d.notes || '')
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `crm_pipeline_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filteredDeals.length} deals to CSV.`);
  };

  const handleSaveDrawer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDeal) return;
    if (!activeDeal.name.trim() || !activeDeal.company.trim()) {
      toast.error('Contact name and company are required.');
      return;
    }
    setIsSavingDrawer(true);
    try {
      await persistDealUpdate(activeDeal);
      toast.success('Deal updated');
    } finally {
      setIsSavingDrawer(false);
    }
  };

  const handleAddTag = () => {
    if (!activeDeal) return;
    const cleaned = tagInput.trim().slice(0, 40);
    if (!cleaned) return;
    const current = activeDeal.tags || [];
    if (current.includes(cleaned)) {
      setTagInput('');
      return;
    }
    if (current.length >= 10) {
      toast.warning('Maximum 10 tags per deal.');
      return;
    }
    setActiveDeal({ ...activeDeal, tags: [...current, cleaned] });
    setTagInput('');
  };

  const handleRemoveTag = (tag: string) => {
    if (!activeDeal) return;
    setActiveDeal({
      ...activeDeal,
      tags: (activeDeal.tags || []).filter((t) => t !== tag)
    });
  };

  const handleAddActivity = (type: CrmDealActivity['type']) => {
    if (!activeDeal || !activityNote.trim()) return;
    const entry: CrmDealActivity = {
      id: `act_${Date.now()}`,
      type,
      summary: activityNote.trim().slice(0, 300),
      timestamp: new Date().toISOString()
    };
    const updated: Deal = {
      ...activeDeal,
      activities: [entry, ...(activeDeal.activities || [])].slice(0, 25)
    };
    setActiveDeal(updated);
    setActivityNote('');
    persistDealUpdate(updated).catch(() => {});
  };

  const visibleStages = showLostColumn ? STAGES : STAGES.filter((s) => s.id !== 'lost');
  const todayIsoDate = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 text-left">
      {/* Top Header */}
      <div className={cn(
        "p-6 sm:p-7 rounded-3xl border transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-5",
        isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D] shadow-xs"
      )}>
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap text-xs">
            <span className="font-semibold uppercase tracking-wider text-[#FF9B35]">
              Sales Pipeline
            </span>
            <span className={isDark ? "text-zinc-600" : "text-[#D4CEC2]"}>·</span>
            <span className="font-semibold text-emerald-600 flex items-center gap-1 tabular-nums">
              <CheckCircle2 size={13} />
              {metrics.openCount} Open · {metrics.wonCount} Won
            </span>
            {cloudSynced && (
              <>
                <span className={isDark ? "text-zinc-600" : "text-[#D4CEC2]"}>·</span>
                <span className={cn("font-medium flex items-center gap-1", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                  <Cloud size={12} className="text-[#FF9B35]" />
                  Cloud Synced
                </span>
              </>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            CRM &amp; Deal Pipeline
          </h1>
          <p className={cn("text-xs mt-1 max-w-2xl", isDark ? "text-zinc-400" : "text-[#777A80]")}>
            Track leads, follow-ups, attribution, and weighted revenue forecast across your pipeline. Click any card to edit notes and activities, or drag between stages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSyncFunnelAndWebinarLeads}
            disabled={isSyncingLeads}
            className={cn(
              "flex items-center gap-1.5 px-4 py-2.5 rounded-full border text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0",
              isDark ? "bg-zinc-800 border-zinc-700 text-zinc-200 hover:bg-zinc-700" : "bg-white border-[#E8E4DC] text-[#17191D] hover:bg-[#F2EFE9]"
            )}
          >
            <RefreshCw size={13} className={isSyncingLeads ? 'animate-spin' : ''} />
            <span>{isSyncingLeads ? 'Syncing...' : 'Sync Funnel & Webinar Leads'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className={cn(
              "flex items-center gap-1.5 px-4 py-2.5 rounded-full border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0",
              isDark ? "bg-zinc-800 border-zinc-700 text-zinc-200 hover:bg-zinc-700" : "bg-white border-[#E8E4DC] text-[#17191D] hover:bg-[#F2EFE9]"
            )}
          >
            <Download size={13} />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className={cn(
              "flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold transition-all shadow-xs cursor-pointer whitespace-nowrap shrink-0",
              isDark ? "bg-white hover:bg-zinc-200 text-[#17191D]" : "bg-[#17191D] hover:bg-[#2a2d35] text-white"
            )}
          >
            <Plus size={15} />
            <span>Add New Deal</span>
          </button>
        </div>
      </div>

      {/* Revenue Summary Stats (4 KPI Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className={cn(
          "p-5 rounded-3xl border transition-all",
          isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC] shadow-xs"
        )}>
          <div className="flex items-center justify-between mb-2">
            <span className={cn("text-xs font-semibold", isDark ? "text-zinc-400" : "text-[#777A80]")}>Active Pipeline</span>
            <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center font-bold", isDark ? "bg-[#FF9B35]/15 text-[#FF9B35]" : "bg-[#FFF5EC] text-[#FF9B35]")}>
              <DollarSign size={16} />
            </div>
          </div>
          <div className={cn("text-2xl font-extrabold tracking-tight tabular-nums", isDark ? "text-white" : "text-[#17191D]")}>
            ${metrics.activePipeline.toLocaleString()}
          </div>
          <div className={cn("text-[11px] mt-1 tabular-nums", isDark ? "text-zinc-500" : "text-[#777A80]")}>
            {metrics.openCount} open {metrics.openCount === 1 ? 'opportunity' : 'opportunities'}
          </div>
        </div>

        <div className={cn(
          "p-5 rounded-3xl border transition-all",
          isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC] shadow-xs"
        )}>
          <div className="flex items-center justify-between mb-2">
            <span className={cn("text-xs font-semibold", isDark ? "text-zinc-400" : "text-[#777A80]")}>Weighted Forecast</span>
            <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center font-bold", isDark ? "bg-[#F36D78]/15 text-[#F36D78]" : "bg-[#FFF1F2] text-[#F36D78]")}>
              <Target size={16} />
            </div>
          </div>
          <div className={cn("text-2xl font-extrabold tracking-tight tabular-nums", isDark ? "text-white" : "text-[#17191D]")}>
            ${metrics.weightedForecast.toLocaleString()}
          </div>
          <div className={cn("text-[11px] mt-1", isDark ? "text-zinc-500" : "text-[#777A80]")}>Won + probability-adjusted open</div>
        </div>

        <div className={cn(
          "p-5 rounded-3xl border transition-all",
          isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC] shadow-xs"
        )}>
          <div className="flex items-center justify-between mb-2">
            <span className={cn("text-xs font-semibold", isDark ? "text-zinc-400" : "text-[#777A80]")}>Won Revenue</span>
            <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center font-bold", isDark ? "bg-emerald-500/15 text-emerald-400" : "bg-emerald-50 text-emerald-600")}>
              <Award size={16} />
            </div>
          </div>
          <div className="text-2xl font-extrabold tracking-tight text-emerald-600 tabular-nums">
            ${metrics.wonRevenue.toLocaleString()}
          </div>
          <div className={cn("text-[11px] mt-1 tabular-nums", isDark ? "text-zinc-500" : "text-[#777A80]")}>
            {metrics.wonCount} closed {metrics.wonCount === 1 ? 'deal' : 'deals'}
          </div>
        </div>

        <div className={cn(
          "p-5 rounded-3xl border transition-all",
          isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC] shadow-xs"
        )}>
          <div className="flex items-center justify-between mb-2">
            <span className={cn("text-xs font-semibold", isDark ? "text-zinc-400" : "text-[#777A80]")}>Win Rate</span>
            <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center font-bold", isDark ? "bg-zinc-800 text-zinc-200" : "bg-[#F2EFE9] text-[#17191D]")}>
              <TrendingUp size={16} />
            </div>
          </div>
          <div className={cn("text-2xl font-extrabold tracking-tight tabular-nums", isDark ? "text-white" : "text-[#17191D]")}>
            {metrics.winRate}%
          </div>
          <div className={cn("text-[11px] mt-1 tabular-nums", isDark ? "text-zinc-500" : "text-[#777A80]")}>
            {metrics.wonCount} won · {metrics.lostCount} lost
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className={cn(
        "p-3.5 rounded-2xl border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3",
        isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC] shadow-xs"
      )}>
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search deals by contact, company, email, tag, UTM, or notes..."
            className={cn(
              "w-full pl-9 pr-4 py-2 text-xs rounded-xl border outline-none font-medium focus:border-[#FF9B35]",
              isDark ? "bg-zinc-950 border-zinc-800 text-white placeholder-zinc-500" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D] placeholder-[#777A80]/60"
            )}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <SlidersHorizontal size={13} className="text-[#777A80]" />
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className={cn(
                "px-3 py-2 rounded-xl border text-xs font-medium outline-none cursor-pointer focus:border-[#FF9B35]",
                isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
              )}
            >
              <option value="all">All Sources ({deals.length})</option>
              {uniqueSources.map((src) => (
                <option key={src} value={src}>{src}</option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setShowLostColumn((v) => !v)}
            className={cn(
              "px-4 py-2 rounded-full border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap",
              showLostColumn
                ? isDark
                  ? "bg-rose-500/15 border-rose-500/30 text-rose-300"
                  : "bg-rose-50 border-rose-200 text-rose-700"
                : isDark
                ? "bg-zinc-800 border-zinc-700 text-zinc-400"
                : "bg-[#F8F7F4] border-[#E8E4DC] text-[#777A80]"
            )}
          >
            {showLostColumn ? `Showing Closed Lost (${metrics.lostCount})` : `Show Closed Lost (${metrics.lostCount})`}
          </button>
        </div>
      </div>

      {deals.length === 0 && (
        <div className={cn(
          "p-8 rounded-3xl border border-dashed text-center space-y-3",
          isDark ? "bg-zinc-900/50 border-zinc-800" : "bg-white border-[#E8E4DC]"
        )}>
          <h3 className={cn("text-base font-bold", isDark ? "text-white" : "text-[#17191D]")}>
            Your CRM pipeline is ready
          </h3>
          <p className={cn("text-xs max-w-md mx-auto", isDark ? "text-zinc-400" : "text-[#777A80]")}>
            Add your first deal manually, sync captured leads from your Lead Funnels and Webinars, or push prospects from Lead Discovery.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleSyncFunnelAndWebinarLeads}
              disabled={isSyncingLeads}
              className={cn(
                "inline-flex items-center gap-2 px-4 py-2.5 rounded-full border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap",
                isDark ? "bg-zinc-800 border-zinc-700 text-white hover:bg-zinc-700" : "bg-white border-[#E8E4DC] text-[#17191D] hover:bg-[#F2EFE9]"
              )}
            >
              <RefreshCw size={13} className={isSyncingLeads ? 'animate-spin' : ''} />
              <span>Sync Funnel &amp; Webinar Leads</span>
            </button>
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className={cn(
                "inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap",
                isDark ? "bg-white hover:bg-zinc-200 text-[#17191D]" : "bg-[#17191D] hover:bg-[#2a2d35] text-white"
              )}
            >
              <Plus size={14} />
              <span>Add First Deal</span>
            </button>
          </div>
        </div>
      )}

      {/* Kanban Board Columns (Horizontal Track with Drag & Drop) */}
      <div className="flex gap-3.5 overflow-x-auto pb-4">
        {visibleStages.map((stage) => {
          const stageDeals = filteredDeals.filter((d) => d.stage === stage.id);
          const stageTotal = stageDeals.reduce((sum, d) => sum + (Number(d.value) || 0), 0);
          const isDropTarget = dragOverStage === stage.id;

          return (
            <div
              key={stage.id}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragOverStage !== stage.id) setDragOverStage(stage.id);
              }}
              onDragLeave={() => {
                if (dragOverStage === stage.id) setDragOverStage(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverStage(null);
                const droppedId = e.dataTransfer.getData('text/plain') || draggedDealId;
                if (droppedId) {
                  transitionDealStage(droppedId, stage.id);
                }
                setDraggedDealId(null);
              }}
              className={cn(
                "rounded-3xl border p-3.5 flex flex-col w-[262px] shrink-0 transition-all border-t-4 min-h-[340px]",
                stage.color,
                isDropTarget
                  ? isDark
                    ? "bg-[#FF9B35]/10 border-[#FF9B35]/60 ring-2 ring-[#FF9B35]/30"
                    : "bg-[#FFF5EC] border-[#FF9B35] ring-2 ring-[#FF9B35]/20"
                  : isDark
                  ? "bg-zinc-900/70 border-zinc-800"
                  : "bg-[#F2EFE9]/70 border-[#E8E4DC]"
              )}
            >
              {/* Column Header */}
              <div className={cn(
                "flex items-center justify-between pb-3 mb-3 border-b",
                isDark ? "border-zinc-800" : "border-[#E8E4DC]"
              )}>
                <div>
                  <span className={cn("text-xs font-bold block", isDark ? "text-zinc-200" : "text-[#17191D]")}>
                    {stage.label}
                  </span>
                  <span className={cn("text-[11px] font-mono tabular-nums", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                    ${stageTotal.toLocaleString()}
                  </span>
                </div>
                <span className={cn(
                  "w-6 h-6 rounded-full text-[10px] font-bold flex items-center justify-center font-mono tabular-nums",
                  isDark ? "bg-zinc-800 text-zinc-300" : "bg-white border border-[#E8E4DC] text-[#17191D]"
                )}>
                  {stageDeals.length}
                </span>
              </div>

              {/* Cards in Column */}
              <div className="space-y-2.5 flex-1">
                {stageDeals.map((deal) => {
                  const isOverdue = Boolean(deal.nextFollowUpAt && deal.nextFollowUpAt <= todayIsoDate && deal.stage !== 'won' && deal.stage !== 'lost');
                  return (
                    <div
                      key={deal.id}
                      draggable
                      onDragStart={(e) => {
                        setDraggedDealId(deal.id);
                        e.dataTransfer.setData('text/plain', deal.id);
                      }}
                      onDragEnd={() => {
                        setDraggedDealId(null);
                        setDragOverStage(null);
                      }}
                      onClick={() => setActiveDeal(deal)}
                      className={cn(
                        "p-3.5 rounded-2xl border transition-all shadow-xs group cursor-pointer",
                        draggedDealId === deal.id && "opacity-50",
                        isDark
                          ? "bg-zinc-950 border-zinc-800 hover:border-zinc-600 text-white"
                          : "bg-white border-[#E8E4DC] hover:border-[#FF9B35]/60 text-[#17191D]"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate flex items-center gap-1">
                            <span className="truncate">{deal.name}</span>
                            <ArrowUpRight size={11} className="opacity-0 group-hover:opacity-70 shrink-0 transition-opacity" />
                          </div>
                          <div className={cn("text-[11px] flex items-center gap-1 mt-0.5 truncate", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                            <Building2 size={11} className="shrink-0" />
                            <span className="truncate">{deal.company}</span>
                          </div>
                          {deal.email && (
                            <div className={cn("text-[10px] truncate max-w-[155px] mt-0.5", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                              {deal.email}
                            </div>
                          )}
                        </div>
                        <div className={cn(
                          "font-mono text-xs font-bold tabular-nums shrink-0",
                          deal.stage === 'won'
                            ? "text-emerald-600"
                            : deal.stage === 'lost'
                            ? "text-zinc-400 line-through"
                            : isDark
                            ? "text-[#FF9B35]"
                            : "text-[#17191D]"
                        )}>
                          ${(Number(deal.value) || 0).toLocaleString()}
                        </div>
                      </div>

                      {(deal.source || deal.nextFollowUpAt) && (
                        <div className={cn(
                          "flex flex-wrap items-center gap-1.5 mt-2 text-[10px] font-medium",
                          isDark ? "text-zinc-400" : "text-[#777A80]"
                        )}>
                          {deal.source && (
                            <span className={cn("font-semibold truncate max-w-[140px]", isDark ? "text-[#FF9B35]" : "text-[#FF9B35]")}>
                              {deal.source}
                            </span>
                          )}
                          {deal.source && deal.nextFollowUpAt && <span>·</span>}
                          {deal.nextFollowUpAt && (
                            <span className={cn(
                              "inline-flex items-center gap-1 font-mono",
                              isOverdue
                                ? "text-amber-600 dark:text-amber-300 font-semibold"
                                : ""
                            )}>
                              <Calendar size={9} />
                              {deal.nextFollowUpAt}
                            </span>
                          )}
                        </div>
                      )}

                      {Array.isArray(deal.tags) && deal.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {deal.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className={cn(
                                "inline-block px-1.5 py-0.5 rounded-md text-[9px] font-semibold",
                                isDark ? "bg-zinc-800 text-zinc-300" : "bg-[#F2EFE9] text-[#52545A]"
                              )}
                            >
                              {tag}
                            </span>
                          ))}
                          {deal.tags.length > 3 && (
                            <span className="text-[9px] text-zinc-400 font-mono self-center">
                              +{deal.tags.length - 3}
                            </span>
                          )}
                        </div>
                      )}

                      <div className={cn(
                        "flex items-center justify-between pt-2.5 mt-2.5 border-t",
                        isDark ? "border-zinc-800" : "border-[#EFECE4]"
                      )}>
                        <span className={cn("text-[10px] font-mono tabular-nums", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                          {deal.probability}% prob
                        </span>

                        {/* Stage & Delete Controls */}
                        <div
                          className="flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {stage.id !== 'lead' && stage.id !== 'lost' && (
                            <button
                              type="button"
                              onClick={() => moveDealStep(deal.id, 'backward')}
                              title="Move back"
                              className={cn(
                                "p-1 rounded-full transition-colors cursor-pointer",
                                isDark ? "hover:bg-zinc-800 text-zinc-400" : "hover:bg-[#F2EFE9] text-[#52545A]"
                              )}
                            >
                              <ChevronLeft size={13} />
                            </button>
                          )}
                          {stage.id !== 'won' && stage.id !== 'lost' && (
                            <button
                              type="button"
                              onClick={() => moveDealStep(deal.id, 'forward')}
                              title="Move to next stage"
                              className={cn(
                                "p-1 rounded-full transition-colors cursor-pointer",
                                isDark ? "hover:bg-zinc-800 text-[#FF9B35]" : "hover:bg-[#FFF5EC] text-[#FF9B35]"
                              )}
                            >
                              <ChevronRight size={13} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteDeal(deal.id)}
                            title="Delete deal"
                            className={cn(
                              "p-1 rounded-full transition-colors cursor-pointer",
                              isDark ? "hover:bg-red-500/15 text-zinc-500 hover:text-red-400" : "hover:bg-red-50 text-zinc-400 hover:text-red-600"
                            )}
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {stageDeals.length === 0 && (
                  <div className={cn(
                    "py-8 text-center text-xs border border-dashed rounded-2xl",
                    isDark ? "border-zinc-800 text-zinc-500" : "border-[#E8E4DC] text-[#777A80]"
                  )}>
                    Drop deal here
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Deal Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className={cn(
            "w-full max-w-lg p-6 rounded-3xl border shadow-2xl text-left relative max-h-[92vh] overflow-y-auto",
            isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
          )}>
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className={cn("absolute top-5 right-5 p-1.5 rounded-full transition-colors cursor-pointer", isDark ? "text-zinc-400 hover:bg-zinc-800" : "text-[#777A80] hover:bg-[#F2EFE9]")}
            >
              <X size={18} />
            </button>

            <h3 className="text-lg font-bold tracking-tight mb-1">Add Deal to Pipeline</h3>
            <p className={cn("text-xs mb-4", isDark ? "text-zinc-400" : "text-[#777A80]")}>Record a new prospective customer opportunity.</p>

            <form onSubmit={handleAddDeal} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={cn("text-xs font-semibold block mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Contact Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Alex Morgan"
                    value={newDeal.name}
                    onChange={(e) => setNewDeal({ ...newDeal, name: e.target.value })}
                    className={cn(
                      "w-full px-3.5 py-2 rounded-xl text-xs border outline-none font-medium focus:border-[#FF9B35]",
                      isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
                    )}
                  />
                </div>
                <div>
                  <label className={cn("text-xs font-semibold block mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Company *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Northstar Labs"
                    value={newDeal.company}
                    onChange={(e) => setNewDeal({ ...newDeal, company: e.target.value })}
                    className={cn(
                      "w-full px-3.5 py-2 rounded-xl text-xs border outline-none font-medium focus:border-[#FF9B35]",
                      isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
                    )}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={cn("text-xs font-semibold block mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Email (optional)</label>
                  <input
                    type="email"
                    placeholder="e.g. alex@northstar.co"
                    value={newDeal.email}
                    onChange={(e) => setNewDeal({ ...newDeal, email: e.target.value })}
                    className={cn(
                      "w-full px-3.5 py-2 rounded-xl text-xs border outline-none font-medium focus:border-[#FF9B35]",
                      isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
                    )}
                  />
                </div>
                <div>
                  <label className={cn("text-xs font-semibold block mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Phone (optional)</label>
                  <input
                    type="tel"
                    placeholder="e.g. +1 555 234 5678"
                    value={newDeal.phone}
                    onChange={(e) => setNewDeal({ ...newDeal, phone: e.target.value })}
                    className={cn(
                      "w-full px-3.5 py-2 rounded-xl text-xs border outline-none font-medium focus:border-[#FF9B35]",
                      isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
                    )}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className={cn("text-xs font-semibold block mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Deal Value ($)</label>
                  <input
                    type="number"
                    min={0}
                    step={50}
                    value={newDeal.value}
                    onChange={(e) => setNewDeal({ ...newDeal, value: Number(e.target.value) })}
                    className={cn(
                      "w-full px-3.5 py-2 rounded-xl text-xs border outline-none font-mono tabular-nums focus:border-[#FF9B35]",
                      isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
                    )}
                  />
                </div>
                <div>
                  <label className={cn("text-xs font-semibold block mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Stage</label>
                  <select
                    value={newDeal.stage}
                    onChange={(e) => setNewDeal({ ...newDeal, stage: e.target.value as CrmDealStage })}
                    className={cn(
                      "w-full px-3.5 py-2 rounded-xl text-xs border outline-none focus:border-[#FF9B35]",
                      isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
                    )}
                  >
                    {STAGES.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={cn("text-xs font-semibold block mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Follow-Up Date</label>
                  <input
                    type="date"
                    value={newDeal.nextFollowUpAt}
                    onChange={(e) => setNewDeal({ ...newDeal, nextFollowUpAt: e.target.value })}
                    className={cn(
                      "w-full px-3.5 py-2 rounded-xl text-xs border outline-none focus:border-[#FF9B35]",
                      isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
                    )}
                  />
                </div>
              </div>

              <div>
                <label className={cn("text-xs font-semibold block mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Source</label>
                <input
                  type="text"
                  value={newDeal.source}
                  onChange={(e) => setNewDeal({ ...newDeal, source: e.target.value })}
                  placeholder="Manual Entry, Inbound, Referral..."
                  className={cn(
                    "w-full px-3.5 py-2 rounded-xl text-xs border outline-none font-medium focus:border-[#FF9B35]",
                    isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
                  )}
                />
              </div>

              <div>
                <label className={cn("text-xs font-semibold block mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Notes (optional)</label>
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={newDeal.notes}
                  onChange={(e) => setNewDeal({ ...newDeal, notes: e.target.value })}
                  placeholder="Context, budget, timeline..."
                  className={cn(
                    "w-full px-3.5 py-2 rounded-xl text-xs border outline-none focus:border-[#FF9B35]",
                    isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
                  )}
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className={cn("px-4 py-2 rounded-full border text-xs font-semibold cursor-pointer transition-colors", isDark ? "border-zinc-700 text-zinc-300 hover:bg-zinc-800" : "border-[#E8E4DC] text-[#52545A] hover:bg-[#F2EFE9]")}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={cn("px-5 py-2 rounded-full text-xs font-semibold transition-all shadow-sm cursor-pointer", isDark ? "bg-white hover:bg-zinc-200 text-[#17191D]" : "bg-[#17191D] hover:bg-[#2a2d35] text-white")}
                >
                  Add to Pipeline
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Slide-Over Deal Detail Drawer */}
      {activeDeal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end"
          onClick={() => setActiveDeal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={cn(
              "w-full max-w-xl h-full border-l shadow-2xl flex flex-col text-left",
              isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
            )}
          >
            {/* Drawer Header */}
            <div className={cn(
              "px-6 py-4 border-b flex items-center justify-between gap-3",
              isDark ? "border-zinc-800" : "border-[#E8E4DC]"
            )}>
              <div className="min-w-0">
                <span className={cn("text-[10px] font-mono uppercase tracking-wider", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                  Deal Record · {activeDeal.source || 'Direct'}
                </span>
                <h2 className="text-lg font-bold truncate">{activeDeal.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveDeal(null)}
                className={cn("p-2 rounded-full transition-colors cursor-pointer", isDark ? "text-zinc-400 hover:bg-zinc-800" : "text-[#777A80] hover:bg-[#F2EFE9]")}
              >
                <X size={18} />
              </button>
            </div>

            {/* Drawer Body */}
            <form id="deal-drawer-form" onSubmit={handleSaveDrawer} className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Contact & Company */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={cn("text-[11px] font-semibold block mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Contact Name</label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={activeDeal.name}
                    onChange={(e) => setActiveDeal({ ...activeDeal, name: e.target.value })}
                    className={cn(
                      "w-full px-3.5 py-2 rounded-xl text-xs border outline-none font-medium focus:border-[#FF9B35]",
                      isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
                    )}
                  />
                </div>
                <div>
                  <label className={cn("text-[11px] font-semibold block mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Company</label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={activeDeal.company}
                    onChange={(e) => setActiveDeal({ ...activeDeal, company: e.target.value })}
                    className={cn(
                      "w-full px-3.5 py-2 rounded-xl text-xs border outline-none font-medium focus:border-[#FF9B35]",
                      isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
                    )}
                  />
                </div>
                <div>
                  <label className={cn("text-[11px] font-semibold flex items-center gap-1 mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                    <Mail size={11} /> Email
                  </label>
                  <input
                    type="email"
                    maxLength={254}
                    value={activeDeal.email || ''}
                    onChange={(e) => setActiveDeal({ ...activeDeal, email: e.target.value })}
                    placeholder="Not provided"
                    className={cn(
                      "w-full px-3.5 py-2 rounded-xl text-xs border outline-none font-mono focus:border-[#FF9B35]",
                      isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
                    )}
                  />
                </div>
                <div>
                  <label className={cn("text-[11px] font-semibold flex items-center gap-1 mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                    <Phone size={11} /> Phone
                  </label>
                  <input
                    type="tel"
                    maxLength={40}
                    value={activeDeal.phone || ''}
                    onChange={(e) => setActiveDeal({ ...activeDeal, phone: e.target.value })}
                    placeholder="Not provided"
                    className={cn(
                      "w-full px-3.5 py-2 rounded-xl text-xs border outline-none font-mono focus:border-[#FF9B35]",
                      isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
                    )}
                  />
                </div>
              </div>

              {/* Pipeline Stage, Value, Probability */}
              <div className={cn(
                "p-4 rounded-2xl border space-y-3.5",
                isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
              )}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={cn("text-[11px] font-semibold block mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Pipeline Stage</label>
                    <select
                      value={activeDeal.stage}
                      onChange={(e) => {
                        const nextStage = e.target.value as CrmDealStage;
                        setActiveDeal({
                          ...activeDeal,
                          stage: nextStage,
                          probability: getDefaultProbability(nextStage)
                        });
                      }}
                      className={cn(
                        "w-full px-3.5 py-2 rounded-xl text-xs border outline-none font-semibold focus:border-[#FF9B35]",
                        isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
                      )}
                    >
                      {STAGES.map((s) => (
                        <option key={s.id} value={s.id}>{s.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={cn("text-[11px] font-semibold block mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Deal Value ($ USD)</label>
                    <input
                      type="number"
                      min={0}
                      step={50}
                      value={activeDeal.value}
                      onChange={(e) => setActiveDeal({ ...activeDeal, value: Math.max(0, Number(e.target.value) || 0) })}
                      className={cn(
                        "w-full px-3.5 py-2 rounded-xl text-xs border outline-none font-mono tabular-nums font-bold focus:border-[#FF9B35]",
                        isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
                      )}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] font-semibold mb-1">
                    <span className={isDark ? "text-zinc-400" : "text-[#52545A]"}>Close Probability</span>
                    <span className="font-mono text-[#FF9B35]">{activeDeal.probability}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={activeDeal.probability}
                    onChange={(e) => setActiveDeal({ ...activeDeal, probability: Number(e.target.value) })}
                    className="w-full accent-[#FF9B35]"
                  />
                </div>

                {activeDeal.stage === 'lost' && (
                  <div>
                    <label className="text-[11px] font-semibold text-rose-500 flex items-center gap-1 mb-1">
                      <AlertCircle size={11} /> Closed Lost Reason
                    </label>
                    <input
                      type="text"
                      maxLength={300}
                      value={activeDeal.lostReason || ''}
                      onChange={(e) => setActiveDeal({ ...activeDeal, lostReason: e.target.value })}
                      placeholder="e.g. Budget freeze, chose competitor, timing..."
                      className={cn(
                        "w-full px-3.5 py-2 rounded-xl text-xs border outline-none",
                        isDark ? "bg-zinc-900 border-rose-500/30 text-white" : "bg-white border-rose-200 text-[#17191D]"
                      )}
                    />
                  </div>
                )}
              </div>

              {/* Follow-Up & Next Action */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={cn("text-[11px] font-semibold flex items-center gap-1 mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                    <Calendar size={11} /> Next Follow-Up Date
                  </label>
                  <input
                    type="date"
                    value={activeDeal.nextFollowUpAt || ''}
                    onChange={(e) => setActiveDeal({ ...activeDeal, nextFollowUpAt: e.target.value })}
                    className={cn(
                      "w-full px-3.5 py-2 rounded-xl text-xs border outline-none focus:border-[#FF9B35]",
                      isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
                    )}
                  />
                </div>
                <div>
                  <label className={cn("text-[11px] font-semibold block mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Next Action / Task</label>
                  <input
                    type="text"
                    maxLength={240}
                    value={activeDeal.nextAction || ''}
                    onChange={(e) => setActiveDeal({ ...activeDeal, nextAction: e.target.value })}
                    placeholder="e.g. Send tailored pricing deck"
                    className={cn(
                      "w-full px-3.5 py-2 rounded-xl text-xs border outline-none focus:border-[#FF9B35]",
                      isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
                    )}
                  />
                </div>
              </div>

              {/* Attribution Metadata */}
              {(activeDeal.source || activeDeal.utmSource || activeDeal.utmCampaign) && (
                <div className={cn(
                  "p-3.5 rounded-xl border text-[11px] flex flex-wrap items-center gap-2",
                  isDark ? "bg-zinc-950 border-zinc-800 text-zinc-300" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#52545A]"
                )}>
                  <span className={cn("font-bold uppercase tracking-wider text-[10px]", isDark ? "text-zinc-400" : "text-[#777A80]")}>Attribution:</span>
                  {activeDeal.source && <span className="text-[#FF9B35] font-semibold">{activeDeal.source}</span>}
                  {activeDeal.utmSource && <span className="font-mono">· utm_source={activeDeal.utmSource}</span>}
                  {activeDeal.utmCampaign && <span className="font-mono">· utm_campaign={activeDeal.utmCampaign}</span>}
                </div>
              )}

              {/* Tags */}
              <div>
                <label className={cn("text-[11px] font-semibold flex items-center gap-1 mb-1.5", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                  <Tag size={11} /> Tags
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {(activeDeal.tags || []).map((tag) => (
                    <span
                      key={tag}
                      className={cn(
                        "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold",
                        isDark ? "bg-zinc-800 text-zinc-200" : "bg-[#F2EFE9] text-[#17191D]"
                      )}
                    >
                      <span>{tag}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        className="text-zinc-400 hover:text-rose-500 cursor-pointer"
                      >
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddTag();
                      }
                    }}
                    placeholder="Add tag (e.g. High Intent, Enterprise)..."
                    className={cn(
                      "flex-1 px-3.5 py-1.5 rounded-xl text-xs border outline-none focus:border-[#FF9B35]",
                      isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
                    )}
                  />
                  <button
                    type="button"
                    onClick={handleAddTag}
                    className={cn(
                      "px-4 py-1.5 rounded-full border text-xs font-semibold cursor-pointer",
                      isDark ? "bg-zinc-800 border-zinc-700 text-white hover:bg-zinc-700" : "bg-white border-[#E8E4DC] text-[#17191D] hover:bg-[#F2EFE9]"
                    )}
                  >
                    Add
                  </button>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className={cn("text-[11px] font-semibold flex items-center gap-1 mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                  <MessageSquare size={11} /> Deal Notes
                </label>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={activeDeal.notes || ''}
                  onChange={(e) => setActiveDeal({ ...activeDeal, notes: e.target.value })}
                  placeholder="Decision makers, objections, proposal scope..."
                  className={cn(
                    "w-full px-3.5 py-2 rounded-xl text-xs border outline-none focus:border-[#FF9B35]",
                    isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
                  )}
                />
              </div>

              {/* Activity Log */}
              <div className={cn("space-y-2.5 pt-2 border-t", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
                <label className={cn("text-[11px] font-semibold flex items-center gap-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                  <Clock size={11} /> Activity Timeline
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={300}
                    value={activityNote}
                    onChange={(e) => setActivityNote(e.target.value)}
                    placeholder="Log a call, meeting summary, or update..."
                    className={cn(
                      "flex-1 px-3.5 py-1.5 rounded-xl text-xs border outline-none focus:border-[#FF9B35]",
                      isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => handleAddActivity('note')}
                    className={cn(
                      "px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer",
                      isDark ? "bg-white hover:bg-zinc-200 text-[#17191D]" : "bg-[#17191D] hover:bg-[#2a2d35] text-white"
                    )}
                  >
                    Log Activity
                  </button>
                </div>

                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {(activeDeal.activities || []).length === 0 ? (
                    <p className="text-[11px] text-zinc-400 italic">No activity entries recorded yet.</p>
                  ) : (
                    (activeDeal.activities || []).map((act) => (
                      <div
                        key={act.id}
                        className={cn(
                          "p-2.5 rounded-xl border text-[11px] flex items-start justify-between gap-2",
                          isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
                        )}
                      >
                        <span className="font-medium leading-snug">{act.summary}</span>
                        <span className={cn("text-[10px] font-mono shrink-0", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                          {formatActivityDate(act.timestamp)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </form>

            {/* Drawer Footer */}
            <div className={cn(
              "px-6 py-4 border-t flex items-center justify-between gap-3",
              isDark ? "border-zinc-800 bg-zinc-900" : "border-[#E8E4DC] bg-[#F8F7F4]"
            )}>
              <button
                type="button"
                onClick={() => handleDeleteDeal(activeDeal.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
              >
                <Trash2 size={13} />
                <span>Delete</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveDeal(null)}
                  className={cn("px-4 py-2 rounded-full border text-xs font-semibold cursor-pointer transition-colors", isDark ? "border-zinc-700 text-zinc-300 hover:bg-zinc-800" : "border-[#E8E4DC] text-[#52545A] hover:bg-[#F2EFE9]")}
                >
                  Close
                </button>
                <button
                  type="submit"
                  form="deal-drawer-form"
                  disabled={isSavingDrawer}
                  className={cn("px-5 py-2 rounded-full text-xs font-semibold transition-all shadow-sm cursor-pointer disabled:opacity-50", isDark ? "bg-white hover:bg-zinc-200 text-[#17191D]" : "bg-[#17191D] hover:bg-[#2a2d35] text-white")}
                >
                  {isSavingDrawer ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
