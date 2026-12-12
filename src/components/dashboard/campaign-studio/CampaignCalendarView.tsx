import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Info,
  Plus,
  Trash2,
  X
} from 'lucide-react';
import { AdPlatformId, Campaign, CampaignCalendarEntry } from '../../../types/campaign';
import { cn } from '../../../lib/utils';
import { PlatformIcon } from './PlatformLogos';

interface CampaignCalendarViewProps {
  campaigns: Campaign[];
  entries: CampaignCalendarEntry[];
  isDark: boolean;
  onBack: () => void;
  onSaveEntry: (
    entry: Omit<CampaignCalendarEntry, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<void>;
  onDeleteEntry: (entryId: string) => Promise<void>;
  onOpenCampaign: (campaign: Campaign) => void;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const CampaignCalendarView: React.FC<CampaignCalendarViewProps> = ({
  campaigns,
  entries,
  isDark,
  onBack,
  onSaveEntry,
  onDeleteEntry,
  onOpenCampaign
}) => {
  const [cursorDate, setCursorDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [newEntryType, setNewEntryType] = useState<CampaignCalendarEntry['entryType']>('prep_task');
  const [newCampaignId, setNewCampaignId] = useState('');
  const [newPlatforms, setNewPlatforms] = useState<AdPlatformId[]>(['facebook', 'instagram']);
  const [newNotes, setNewNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();
  const monthLabel = cursorDate.toLocaleString('en-US', { month: 'long', year: 'numeric' });

  const calendarDays = useMemo(() => {
    const firstDayIdx = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ iso: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < firstDayIdx; i += 1) {
      cells.push({ iso: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const mm = String(month + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push({ iso: `${year}-${mm}-${dd}`, dayNum: d });
    }
    return cells;
  }, [year, month]);

  const campaignScheduleItems = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      date: string;
      endDate?: string;
      campaign: Campaign;
      kind: 'start' | 'end';
    }> = [];
    for (const c of campaigns) {
      const start = c.studioData?.budget?.startDate || c.startDate;
      const end = c.studioData?.budget?.endDate || c.endDate;
      if (start) {
        items.push({ id: `cs_${c.id}`, title: `Launch: ${c.name}`, date: start, endDate: end, campaign: c, kind: 'start' });
      }
      if (end && end !== start) {
        items.push({ id: `ce_${c.id}`, title: `Wrap-up: ${c.name}`, date: end, campaign: c, kind: 'end' });
      }
    }
    return items;
  }, [campaigns]);

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDate) return;
    setSaving(true);
    try {
      const matched = campaigns.find((c) => c.id === newCampaignId);
      await onSaveEntry({
        title: newTitle.trim(),
        date: newDate,
        entryType: newEntryType,
        campaignId: matched?.id,
        campaignName: matched?.name,
        platforms: newPlatforms,
        completed: false,
        notes: newNotes.trim()
      });
      setNewTitle('');
      setNewNotes('');
      setShowAddModal(false);
    } finally {
      setSaving(false);
    }
  };

  const togglePlatform = (p: AdPlatformId) => {
    setNewPlatforms((prev) => (prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]));
  };

  const cardBg = isDark
    ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
    : 'bg-white border-[#E8E4DC] text-[#17191D] shadow-xs';
  const mutedText = isDark ? 'text-zinc-400' : 'text-[#6B6E75]';
  const todayIso = new Date().toISOString().split('T')[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className={cn('rounded-3xl border p-6 flex flex-col md:flex-row md:items-center justify-between gap-4', cardBg)}>
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            className={cn(
              'p-2.5 rounded-xl border transition cursor-pointer shrink-0',
              isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-[#E8E4DC] hover:bg-[#F8F7F4]'
            )}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <CalendarIcon className="w-5 h-5 text-[#FF9B35]" />
              <h2 className="text-xl font-extrabold tracking-tight">Campaign Planning Calendar</h2>
            </div>
            <p className={cn('text-xs sm:text-sm mt-1', mutedText)}>
              Track campaign launch dates, creative prep deadlines, and review milestones. Planning only — does not auto-publish to ad platforms.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl border px-2 py-1 border-[#E8E4DC] dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setCursorDate(new Date(year, month - 1, 1))}
              className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-bold px-2 min-w-[130px] text-center">{monthLabel}</span>
            <button
              type="button"
              onClick={() => setCursorDate(new Date(year, month + 1, 1))}
              className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2.5 rounded-xl bg-nc-gradient text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            Add Task / Milestone
          </button>
        </div>
      </div>

      {/* Explicit Planning Disclaimer */}
      <div
        className={cn(
          'rounded-2xl border px-4 py-3 text-xs flex items-center gap-2.5',
          isDark ? 'bg-amber-950/30 border-amber-800/50 text-amber-200' : 'bg-[#FFF5EC] border-[#FF9B35]/30 text-[#17191D]'
        )}
      >
        <Info className="w-4 h-4 text-[#FF9B35] shrink-0" />
        <span>
          <strong>Manual Planning Calendar:</strong> Dates shown here organize your team’s ad preparation and remind you when to activate or review ads manually in Meta Ads Manager or X Ads Manager.
        </span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Month Grid */}
        <div className={cn('xl:col-span-2 rounded-3xl border p-5 space-y-3', cardBg)}>
          <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-bold uppercase tracking-wider">
            {WEEKDAYS.map((wd) => (
              <div key={wd} className={mutedText}>
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {calendarDays.map((cell, idx) => {
              if (!cell.iso) {
                return <div key={`blank-${idx}`} className="min-h-[88px] rounded-xl opacity-30" />;
              }
              const dayTasks = entries.filter((e) => e.date === cell.iso);
              const dayCampaigns = campaignScheduleItems.filter((ci) => ci.date === cell.iso);
              const isToday = cell.iso === todayIso;

              return (
                <div
                  key={cell.iso}
                  className={cn(
                    'min-h-[88px] rounded-xl border p-2 flex flex-col gap-1 transition',
                    isToday
                      ? 'border-[#FF9B35] ring-1 ring-[#FF9B35]/40'
                      : isDark
                      ? 'bg-zinc-950/60 border-zinc-800'
                      : 'bg-[#FCFBF9] border-[#E8E4DC]'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className={cn('text-xs font-bold tabular-nums', isToday ? 'text-[#FF9B35]' : '')}>
                      {cell.dayNum}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setNewDate(cell.iso!);
                        setShowAddModal(true);
                      }}
                      className={cn('p-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 opacity-60 hover:opacity-100')}
                      title="Add item on this date"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="space-y-1 overflow-hidden">
                    {dayCampaigns.map((ci) => (
                      <button
                        key={ci.id}
                        type="button"
                        onClick={() => onOpenCampaign(ci.campaign)}
                        className={cn(
                          'w-full text-left px-1.5 py-0.5 rounded text-[10px] font-semibold truncate cursor-pointer',
                          ci.kind === 'start'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                        )}
                        title={ci.title}
                      >
                        {ci.title}
                      </button>
                    ))}
                    {dayTasks.map((t) => (
                      <div
                        key={t.id}
                        className={cn(
                          'px-1.5 py-0.5 rounded text-[10px] font-medium truncate',
                          t.completed
                            ? 'line-through opacity-50 bg-zinc-500/10'
                            : 'bg-[#FF9B35]/15 text-[#B45309] dark:text-amber-300'
                        )}
                        title={t.title}
                      >
                        {t.title}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Upcoming Checklist & Scheduled Tasks */}
        <div className={cn('rounded-3xl border p-5 space-y-4', cardBg)}>
          <h3 className="text-sm font-bold">Preparation Tasks & Milestones</h3>
          {entries.length === 0 ? (
            <div className={cn('p-6 rounded-2xl border border-dashed text-center text-xs', isDark ? 'border-zinc-800' : 'border-[#E8E4DC]')}>
              <p className={mutedText}>No prep tasks added yet. Schedule creative deadlines, pixel checks, or launch reminders.</p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
              {[...entries]
                .sort((a, b) => a.date.localeCompare(b.date))
                .map((entry) => (
                  <div
                    key={entry.id}
                    className={cn(
                      'p-3.5 rounded-2xl border flex items-start justify-between gap-2.5',
                      isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        onSaveEntry({
                          ...entry,
                          completed: !entry.completed
                        })
                      }
                      className="mt-0.5 cursor-pointer shrink-0"
                    >
                      {entry.completed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      ) : (
                        <Circle className={cn('w-4 h-4', mutedText)} />
                      )}
                    </button>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className={cn('text-xs font-bold', entry.completed && 'line-through opacity-60')}>
                        {entry.title}
                      </div>
                      <div className={cn('text-[11px] flex flex-wrap items-center gap-2', mutedText)}>
                        <span className="tabular-nums">{entry.date}</span>
                        <span>·</span>
                        <span className="capitalize">{entry.entryType.replace(/_/g, ' ')}</span>
                      </div>
                      {entry.campaignName && (
                        <div className="text-[11px] font-medium text-[#FF9B35] truncate">{entry.campaignName}</div>
                      )}
                      {entry.platforms.length > 0 && (
                        <div className="flex items-center gap-1 pt-0.5">
                          {entry.platforms.map((p) => (
                            <PlatformIcon key={p} platform={p} className="w-3.5 h-3.5" />
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry.id)}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                      title="Delete calendar item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>

      {/* Add Calendar Task Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleAddSubmit} className={cn('w-full max-w-md rounded-2xl border p-6 space-y-4', cardBg)}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Add Calendar Task or Milestone</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className={cn('p-1.5 rounded-lg', isDark ? 'hover:bg-zinc-800' : 'hover:bg-[#F2EFE9]')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Task / Milestone Title</label>
              <input
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., Verify Meta Pixel & set up Ads Manager ad set"
                className={cn(
                  'w-full px-3.5 py-2.5 rounded-xl border text-sm',
                  isDark ? 'bg-zinc-950 border-zinc-800 text-zinc-100' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className={cn(
                    'w-full px-3 py-2 rounded-xl border text-sm',
                    isDark ? 'bg-zinc-950 border-zinc-800 text-zinc-100' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
                  )}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Type</label>
                <select
                  value={newEntryType}
                  onChange={(e) => setNewEntryType(e.target.value as any)}
                  className={cn(
                    'w-full px-3 py-2 rounded-xl border text-sm',
                    isDark ? 'bg-zinc-950 border-zinc-800 text-zinc-100' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
                  )}
                >
                  <option value="prep_task">Preparation Task</option>
                  <option value="creative_deadline">Creative Deadline</option>
                  <option value="launch_milestone">Launch Milestone</option>
                  <option value="campaign_run">Campaign Run Note</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Linked Campaign (Optional)</label>
              <select
                value={newCampaignId}
                onChange={(e) => setNewCampaignId(e.target.value)}
                className={cn(
                  'w-full px-3 py-2 rounded-xl border text-sm',
                  isDark ? 'bg-zinc-950 border-zinc-800 text-zinc-100' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
                )}
              >
                <option value="">None (General Planning)</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Platforms</label>
              <div className="flex gap-2">
                {(['facebook', 'instagram', 'x'] as AdPlatformId[]).map((p) => {
                  const active = newPlatforms.includes(p);
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => togglePlatform(p)}
                      className={cn(
                        'px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer',
                        active
                          ? 'border-[#FF9B35] bg-[#FF9B35]/15'
                          : isDark
                          ? 'border-zinc-800 bg-zinc-950 text-zinc-400'
                          : 'border-[#E8E4DC] bg-[#F8F7F4] text-[#52545A]'
                      )}
                    >
                      <PlatformIcon platform={p} className="w-3.5 h-3.5" />
                      <span className="capitalize">{p}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className={cn(
                  'px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer',
                  isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-[#E8E4DC] hover:bg-[#F2EFE9]'
                )}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-nc-gradient text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Calendar Item'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
