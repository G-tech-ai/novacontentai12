import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  Compass,
  CreditCard,
  Edit3,
  FileText,
  GripVertical,
  LayoutTemplate,
  Lock,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Unlock,
  Wand2,
} from 'lucide-react';
import {
  CreativeDirectorContext,
  FunnelBlueprintPresetId,
  FunnelDestinationConfig,
  FunnelStep,
  SectionData,
  SectionType,
} from '../../../types/pageArchitect';
import {
  FUNNEL_BLUEPRINT_PRESETS,
  SECTION_TYPE_CATALOG,
  getSectionLabel,
} from '../../../services/pageCreativeDirectorService';
import {
  PAGE_ARCHITECT_FUNNEL_TEMPLATES,
  PageArchitectFunnelTemplateMeta,
  TemplateFunnelCategory,
} from '../../../data/pageArchitectTemplates';
import { cn } from '../../../lib/utils';

interface FunnelMapBoardProps {
  context: CreativeDirectorContext;
  funnelPages: FunnelStep[];
  pageSectionsMap: Record<string, SectionData[]>;
  mapApproved: boolean;
  approvedAt?: string;
  activePresetId?: FunnelBlueprintPresetId;
  activeTemplateId?: FunnelBlueprintPresetId;
  destinationLinks?: FunnelDestinationConfig;
  isGeneratingAll?: boolean;
  onSyncContext: () => void;
  onSelectPreset?: (presetId: FunnelBlueprintPresetId) => void;
  onApplyTemplate?: (templateId: PageArchitectFunnelTemplateMeta['id']) => void;
  onOpenDestinationLinks?: () => void;
  onGenerateAllWithAi?: () => void;
  onApproveMap: () => void;
  onUnlockMap: () => void;
  onOpenOrGeneratePage: (pageId: string) => void;
  onOpenPromptStudio?: (pageId: string) => void;
  onRegeneratePage: (pageId: string) => void;
  onUpdateFunnelPages: (pages: FunnelStep[]) => void;
}

export const FunnelMapBoard: React.FC<FunnelMapBoardProps> = ({
  context,
  funnelPages,
  pageSectionsMap,
  mapApproved,
  approvedAt,
  activePresetId = 'conversion_5step',
  activeTemplateId,
  destinationLinks,
  isGeneratingAll = false,
  onSyncContext,
  onSelectPreset,
  onApplyTemplate,
  onOpenDestinationLinks,
  onGenerateAllWithAi,
  onApproveMap,
  onUnlockMap,
  onOpenOrGeneratePage,
  onOpenPromptStudio,
  onRegeneratePage,
  onUpdateFunnelPages,
}) => {
  const [editingStepId, setEditingStepId] = useState<string | null>(null);
  const [addingSectionForStepId, setAddingSectionForStepId] = useState<string | null>(null);
  const [draggedStepIndex, setDraggedStepIndex] = useState<number | null>(null);
  const [dragOverStepIndex, setDragOverStepIndex] = useState<number | null>(null);
  const [isAddPageOpen, setIsAddPageOpen] = useState(false);
  const [newPageName, setNewPageName] = useState('');
  const [newPageType, setNewPageType] = useState<FunnelStep['type']>('webinar_registration');
  const [templateFilter, setTemplateFilter] = useState<'all' | TemplateFunnelCategory>('all');

  const handleMoveStep = (index: number, direction: -1 | 1) => {
    if (mapApproved) return;
    const target = index + direction;
    if (target < 0 || target >= funnelPages.length) return;
    const copy = [...funnelPages];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    onUpdateFunnelPages(copy);
  };

  const handleDropStep = (targetIndex: number) => {
    if (mapApproved || draggedStepIndex === null || draggedStepIndex === targetIndex) {
      setDraggedStepIndex(null);
      setDragOverStepIndex(null);
      return;
    }
    const copy = [...funnelPages];
    const [moved] = copy.splice(draggedStepIndex, 1);
    copy.splice(targetIndex, 0, moved);
    onUpdateFunnelPages(copy);
    setDraggedStepIndex(null);
    setDragOverStepIndex(null);
  };

  const handleRemoveStep = (pageId: string) => {
    if (mapApproved || funnelPages.length <= 1) return;
    onUpdateFunnelPages(funnelPages.filter((p) => p.id !== pageId));
  };

  const handleAddStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (mapApproved || !newPageName.trim()) return;
    const slugBase = newPageName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const id = `${slugBase || 'stage'}-${Date.now().toString(36).slice(-4)}`;
    const defaultPlannedByType: Record<FunnelStep['type'], SectionType[]> = {
      landing: ['navbar', 'hero', 'showcase', 'amenities', 'testimonials', 'faq', 'cta', 'footer'],
      optin: ['navbar', 'hero', 'optin_form', 'footer'],
      checkout: ['navbar', 'checkout_form', 'faq', 'footer'],
      upsell: ['navbar', 'upsell_offer', 'footer'],
      thank_you: ['navbar', 'hero', 'amenities', 'footer'],
      webinar_registration: ['navbar', 'webinar_registration', 'showcase', 'testimonials', 'faq', 'footer'],
      webinar_confirmation: ['navbar', 'webinar_confirmation', 'amenities', 'footer'],
      webinar_replay: ['navbar', 'webinar_replay', 'product_offer', 'testimonials', 'footer'],
      product_sales: ['navbar', 'hero', 'showcase', 'amenities', 'product_offer', 'testimonials', 'faq', 'footer'],
    };

    const nextStep: FunnelStep = {
      id,
      name: newPageName.trim(),
      slug: `/${slugBase || id}`,
      type: newPageType,
      goal: `Advance ${context.targetAudience} toward ${context.coreOffer}.`,
      summary: `Custom ${newPageType} funnel step aligned with ${context.businessName}.`,
      plannedSections: defaultPlannedByType[newPageType],
    };
    onUpdateFunnelPages([...funnelPages, nextStep]);
    setNewPageName('');
    setIsAddPageOpen(false);
  };

  const handleUpdateStepField = (pageId: string, field: keyof FunnelStep, value: string) => {
    onUpdateFunnelPages(
      funnelPages.map((p) => (p.id === pageId ? { ...p, [field]: value } : p))
    );
  };

  const handleMovePlannedSection = (pageId: string, secIdx: number, dir: -1 | 1) => {
    if (mapApproved) return;
    onUpdateFunnelPages(
      funnelPages.map((p) => {
        if (p.id !== pageId) return p;
        const target = secIdx + dir;
        if (target < 0 || target >= p.plannedSections.length) return p;
        const nextSecs = [...p.plannedSections];
        const [moved] = nextSecs.splice(secIdx, 1);
        nextSecs.splice(target, 0, moved);
        return { ...p, plannedSections: nextSecs };
      })
    );
  };

  const handleRemovePlannedSection = (pageId: string, secIdx: number) => {
    if (mapApproved) return;
    onUpdateFunnelPages(
      funnelPages.map((p) => {
        if (p.id !== pageId || p.plannedSections.length <= 1) return p;
        return {
          ...p,
          plannedSections: p.plannedSections.filter((_, idx) => idx !== secIdx),
        };
      })
    );
  };

  const handleAddPlannedSection = (pageId: string, secType: SectionType) => {
    if (mapApproved) return;
    onUpdateFunnelPages(
      funnelPages.map((p) => {
        if (p.id !== pageId) return p;
        return {
          ...p,
          plannedSections: [...p.plannedSections, secType],
        };
      })
    );
    setAddingSectionForStepId(null);
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto bg-[#F8F7F4] text-[#17191D]">
      <div className="max-w-[1440px] mx-auto px-6 py-6 space-y-6">
        {/* Creative Director Strategy Brief (Business Foundation + AI Cofounder Context) */}
        <section className="rounded-3xl border border-[#E8E4DC] bg-white p-6 space-y-5 shadow-2xs">
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4 border-b border-[#E8E4DC] pb-5">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#777A80] uppercase tracking-wider">
                <Compass className="w-4 h-4 text-[#FF9B35]" />
                <span>Page Creative Director · Funnel Blueprint</span>
                <span>·</span>
                <span className={mapApproved ? 'text-emerald-700 font-bold' : 'text-[#FF9B35] font-bold'}>
                  {mapApproved ? 'Approved & Ready to Generate' : 'Review & Approval Required'}
                </span>
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#17191D]">
                {context.businessName} Connected Conversion Funnel
              </h1>
              <p className="text-sm text-[#777A80] max-w-3xl">
                {mapApproved
                  ? 'Your funnel architecture is locked in. Click any page node below to generate or open its full vertical scroll layout tailored to your Business Foundation and AI Cofounder decisions.'
                  : 'Review the mapped funnel stages and planned vertical sections below. Add, remove, or reorder pages and blocks before clicking Approve Funnel Map.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {onOpenDestinationLinks && (
                <button
                  type="button"
                  onClick={onOpenDestinationLinks}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-xs font-bold text-[#17191D] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <CreditCard className="w-3.5 h-3.5 text-[#52545A]" />
                  <span>
                    {destinationLinks && destinationLinks.primaryProvider !== 'internal'
                      ? 'Paystack / PayPal Links Connected'
                      : 'Payment & Destination Links'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={onSyncContext}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-xs font-semibold text-[#17191D] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5 text-[#777A80]" />
                <span>Sync Foundation &amp; Cofounder</span>
              </button>

              {!mapApproved ? (
                <button
                  type="button"
                  onClick={onApproveMap}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#17191D] hover:bg-[#262930] text-white text-xs font-bold transition-all shadow-xs cursor-pointer whitespace-nowrap shrink-0"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#FF9B35]" />
                  <span>Approve Funnel Map</span>
                </button>
              ) : (
                <>
                  {onGenerateAllWithAi && (
                    <button
                      type="button"
                      onClick={onGenerateAllWithAi}
                      disabled={isGeneratingAll}
                      className="inline-flex items-center gap-2 px-5 py-2 rounded-full bg-nc-gradient hover:opacity-95 disabled:opacity-50 text-white text-xs font-bold transition-all shadow-xs cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{isGeneratingAll ? 'Generating AI Copy...' : 'AI Write All Pages'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onUnlockMap}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Unlock className="w-3.5 h-3.5 text-[#52545A]" />
                    <span>Edit Funnel Map</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Grounded Context Matrix from Business Foundation & AI Cofounder */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-left">
            <div className="p-4 rounded-2xl border border-[#E8E4DC] bg-[#F8F7F4] space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#777A80]">
                Core Offer &amp; Pricing
              </div>
              <div className="text-xs font-bold text-[#17191D] leading-snug line-clamp-2">
                {context.coreOffer}
              </div>
              <div className="text-[11px] font-mono text-[#52545A] tabular-nums">
                Price: {context.pricePoint} · Niche: {context.industryNiche}
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-[#E8E4DC] bg-[#F8F7F4] space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#777A80]">
                Target Audience &amp; Pain Point
              </div>
              <div className="text-xs font-bold text-[#17191D] leading-snug line-clamp-1">
                {context.targetAudience}
              </div>
              <div className="text-[11px] text-[#52545A] leading-snug line-clamp-2">
                {context.painPoints[0]}
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-[#E8E4DC] bg-[#F8F7F4] space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#777A80]">
                Positioning &amp; Brand Tone
              </div>
              <div className="text-xs font-semibold text-[#17191D] leading-snug line-clamp-2">
                {context.positioning}
              </div>
              <div className="flex items-center gap-2 pt-0.5">
                <span className="text-[11px] text-[#777A80] truncate">{context.brandTone}</span>
                <div className="flex items-center gap-1 shrink-0">
                  <span
                    className="w-3 h-3 rounded-full border border-[#E8E4DC]"
                    style={{ backgroundColor: context.colors.primary }}
                    title={`Primary: ${context.colors.primary}`}
                  />
                  <span
                    className="w-3 h-3 rounded-full border border-[#E8E4DC]"
                    style={{ backgroundColor: context.colors.secondary }}
                    title={`Secondary: ${context.colors.secondary}`}
                  />
                  <span
                    className="w-3 h-3 rounded-full border border-[#E8E4DC]"
                    style={{ backgroundColor: context.colors.accent }}
                    title={`Accent: ${context.colors.accent}`}
                  />
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-[#E8E4DC] bg-[#F8F7F4] space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#777A80]">
                AI Cofounder Decisions
              </div>
              {context.cofounderDecisions.length > 0 ? (
                <ul className="space-y-1">
                  {context.cofounderDecisions.slice(0, 2).map((decision, idx) => (
                    <li key={idx} className="text-[11px] text-[#52545A] leading-snug line-clamp-1">
                      • {decision}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[11px] text-[#52545A] leading-snug">
                  Synced with active Business Blueprint. Any AI Cofounder decisions automatically enrich generated copy.
                </p>
              )}
              {approvedAt && mapApproved && (
                <div className="text-[10px] font-mono text-emerald-700 pt-0.5">
                  Locked {new Date(approvedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Conversion Funnel Templates Gallery */}
        {onApplyTemplate && (
          <section className="rounded-3xl border border-[#E8E4DC] bg-white p-6 space-y-5 shadow-2xs">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-[#E8E4DC] pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-[11px] font-mono font-bold uppercase tracking-wider text-[#777A80]">
                  <LayoutTemplate className="w-3.5 h-3.5 text-[#FF9B35]" />
                  <span>Conversion-Ready Architectures</span>
                  <span>·</span>
                  <span className="text-[#17191D]">
                    {PAGE_ARCHITECT_FUNNEL_TEMPLATES.length} Conversion Funnel Templates
                  </span>
                </div>
                <h2 className="text-lg font-extrabold tracking-tight text-[#17191D]">
                  Select a Complete Funnel Template (Webinar, Product Sales, Diagnostic, Challenge &amp; Case Study Flows)
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-1 rounded-full border border-[#E8E4DC] bg-[#F8F7F4] p-1 text-xs shrink-0">
                {(
                  [
                    { id: 'all', label: `All (${PAGE_ARCHITECT_FUNNEL_TEMPLATES.length})` },
                    { id: 'webinar', label: 'Webinar' },
                    { id: 'product_sales', label: 'Product & Tripwire' },
                    { id: 'lead_gen', label: 'Diagnostic Audit' },
                    { id: 'challenge', label: 'Challenge' },
                    { id: 'hybrid', label: 'Demo & B2B' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTemplateFilter(tab.id)}
                    className={cn(
                      'px-3.5 py-1.5 rounded-full font-semibold transition-colors cursor-pointer whitespace-nowrap',
                      templateFilter === tab.id
                        ? 'bg-[#17191D] text-white'
                        : 'text-[#777A80] hover:text-[#17191D]'
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
              {PAGE_ARCHITECT_FUNNEL_TEMPLATES.filter(
                (tpl) => templateFilter === 'all' || tpl.category === templateFilter
              ).map((tpl) => {
                const isActive = activeTemplateId === tpl.id || activePresetId === tpl.id;
                return (
                  <article
                    key={tpl.id}
                    className={cn(
                      'rounded-3xl border bg-white flex flex-col justify-between overflow-hidden transition-all',
                      isActive
                        ? 'border-[#17191D] ring-2 ring-[#17191D]/15 shadow-md'
                        : 'border-[#E8E4DC] hover:border-[#17191D]/40'
                    )}
                  >
                    <div>
                      <div className="aspect-video bg-[#F2EFE9] relative overflow-hidden border-b border-[#E8E4DC]">
                        <img
                          src={tpl.previewImage}
                          alt={tpl.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/85 via-black/35 to-transparent flex items-center justify-between">
                          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-white">
                            {tpl.categoryLabel}
                          </span>
                          <div className="flex items-center gap-1">
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-white/40"
                              style={{ backgroundColor: tpl.palette.bgColor }}
                            />
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-white/40"
                              style={{ backgroundColor: tpl.palette.accentColor }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="p-4 space-y-2 text-left">
                        <h3 className="text-xs font-extrabold text-[#17191D] leading-snug">
                          {tpl.name}
                        </h3>
                        <p className="text-[11px] text-[#777A80] leading-relaxed line-clamp-3">
                          {tpl.description}
                        </p>
                        <div className="pt-1 text-[10px] font-mono text-[#777A80] leading-relaxed">
                          {tpl.pageFlow.map((s) => s.label).join(' → ')}
                        </div>
                      </div>
                    </div>

                    <div className="p-3 pt-0">
                      <button
                        type="button"
                        onClick={() => onApplyTemplate(tpl.id)}
                        className={cn(
                          'w-full py-2 px-3 rounded-full text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5',
                          isActive
                            ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                            : 'bg-[#17191D] text-white hover:bg-[#262930]'
                        )}
                      >
                        {isActive ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Active Template · Re-Apply</span>
                          </>
                        ) : (
                          <span>Apply Template</span>
                        )}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Funnel Flow Controls Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs text-[#777A80]">
            <span className="font-bold text-[#17191D]">
              Visual Funnel Architecture ({funnelPages.length} {funnelPages.length === 1 ? 'Page' : 'Pages'})
            </span>
            <span className="text-[#E8E4DC]">·</span>
            <span>
              {mapApproved
                ? 'Click any page node to generate & inspect its vertical layout'
                : 'Drag cards or use arrows to reorder pages and planned vertical sections'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!mapApproved && onSelectPreset && (
              <div className="flex items-center gap-1.5 rounded-full border border-[#E8E4DC] bg-white px-3.5 py-1.5 text-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#777A80]">
                  Blueprint:
                </span>
                <select
                  value={activePresetId}
                  onChange={(e) => onSelectPreset(e.target.value as FunnelBlueprintPresetId)}
                  className="bg-transparent font-bold text-[#17191D] text-xs focus:outline-none cursor-pointer"
                >
                  {FUNNEL_BLUEPRINT_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.label} ({preset.stepCount} pages)
                    </option>
                  ))}
                </select>
              </div>
            )}

            {!mapApproved && (
              <button
                type="button"
                onClick={() => setIsAddPageOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-xs font-bold text-[#17191D] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Funnel Page</span>
              </button>
            )}
          </div>
        </div>

        {/* Inline Add Funnel Page Drawer */}
        {isAddPageOpen && !mapApproved && (
          <form
            onSubmit={handleAddStep}
            className="p-4 rounded-3xl border border-[#E8E4DC] bg-white flex flex-col sm:flex-row items-stretch sm:items-end gap-3 shadow-2xs"
          >
            <div className="flex-1">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#777A80] mb-1">
                New Stage Title
              </label>
              <input
                type="text"
                value={newPageName}
                onChange={(e) => setNewPageName(e.target.value)}
                placeholder="e.g. Case Study Bridge or Booking Confirmation"
                className="w-full px-3 py-2 rounded-2xl border border-[#E8E4DC] bg-[#F8F7F4] text-xs text-[#17191D] focus:outline-none focus:border-[#FF9B35]"
                required
              />
            </div>
            <div className="w-full sm:w-52">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-[#777A80] mb-1">
                Page Archetype
              </label>
              <select
                value={newPageType}
                onChange={(e) => setNewPageType(e.target.value as FunnelStep['type'])}
                className="w-full px-3 py-2 rounded-2xl border border-[#E8E4DC] bg-[#F8F7F4] text-xs text-[#17191D] focus:outline-none focus:border-[#FF9B35]"
              >
                <option value="landing">Landing / Bridge Page</option>
                <option value="webinar_registration">Webinar Registration</option>
                <option value="webinar_confirmation">Webinar Confirmation</option>
                <option value="webinar_replay">Webinar Replay Theater</option>
                <option value="product_sales">Product Sales Page</option>
                <option value="optin">Lead Squeeze / Opt-In</option>
                <option value="checkout">Checkout / Order</option>
                <option value="upsell">One-Click Upsell</option>
                <option value="thank_you">Resource Delivery</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsAddPageOpen(false)}
                className="px-4 py-2 rounded-full border border-[#E8E4DC] bg-white text-xs font-semibold text-[#777A80] hover:text-[#17191D] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[#17191D] hover:bg-[#262930] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Add Page to Map
              </button>
            </div>
          </form>
        )}

        {/* Connected Visual Funnel Map Canvas */}
        <div className="rounded-3xl border border-[#E8E4DC] bg-white p-6 overflow-x-auto shadow-2xs">
          <div className="flex items-stretch gap-2 min-w-max pb-2">
            {funnelPages.map((page, index) => {
              const generatedSections = pageSectionsMap[page.id];
              const isPromptStudioBuilt = Boolean(
                page.renderEngine === 'prompt_studio' && page.customHtml?.trim()
              );
              const isGenerated =
                isPromptStudioBuilt ||
                Boolean(generatedSections && generatedSections.length > 0);
              const isEditingThisStep = editingStepId === page.id && !mapApproved;
              const isDropTarget = dragOverStepIndex === index && draggedStepIndex !== index;

              return (
                <React.Fragment key={page.id}>
                  <div
                    draggable={!mapApproved}
                    onDragStart={() => !mapApproved && setDraggedStepIndex(index)}
                    onDragOver={(e) => {
                      if (!mapApproved) {
                        e.preventDefault();
                        setDragOverStepIndex(index);
                      }
                    }}
                    onDragLeave={() => setDragOverStepIndex(null)}
                    onDrop={() => handleDropStep(index)}
                    onDragEnd={() => {
                      setDraggedStepIndex(null);
                      setDragOverStepIndex(null);
                    }}
                    onClick={() => {
                      if (mapApproved) {
                        onOpenOrGeneratePage(page.id);
                      }
                    }}
                    className={cn(
                      'w-[320px] shrink-0 rounded-3xl border bg-[#F8F7F4] flex flex-col justify-between transition-all',
                      mapApproved
                        ? 'border-[#E8E4DC] hover:border-[#17191D] hover:shadow-md cursor-pointer'
                        : 'border-[#E8E4DC] shadow-xs',
                      isDropTarget && 'ring-2 ring-[#17191D] border-[#17191D]',
                      draggedStepIndex === index && 'opacity-50'
                    )}
                  >
                    <div>
                      {/* Card Header */}
                      <div className="p-4 border-b border-[#E8E4DC] space-y-2 bg-white rounded-t-3xl">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold text-[#777A80] tabular-nums">
                            {!mapApproved && (
                              <GripVertical className="w-3.5 h-3.5 text-[#777A80] cursor-grab shrink-0" />
                            )}
                            <span>STEP {String(index + 1).padStart(2, '0')}</span>
                            <span className="text-[#E8E4DC]">·</span>
                            <span className="text-[#52545A]">{page.slug}</span>
                          </div>

                          {!mapApproved ? (
                            <div
                              className="flex items-center gap-0.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => handleMoveStep(index, -1)}
                                disabled={index === 0}
                                title="Move Step Left"
                                className="p-1 rounded-full hover:bg-[#F2EFE9] text-[#777A80] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowLeft className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveStep(index, 1)}
                                disabled={index === funnelPages.length - 1}
                                title="Move Step Right"
                                className="p-1 rounded-full hover:bg-[#F2EFE9] text-[#777A80] disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingStepId(isEditingThisStep ? null : page.id)
                                }
                                title="Edit Step Details"
                                className="p-1 rounded-full hover:bg-[#F2EFE9] text-[#777A80] cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {funnelPages.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveStep(page.id)}
                                  title="Remove Page"
                                  className="p-1 rounded-full hover:bg-red-50 text-[#777A80] hover:text-red-600 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          ) : (
                            <span
                              className={cn(
                                'text-[11px] font-semibold',
                                isPromptStudioBuilt
                                  ? 'text-[#B45309]'
                                  : isGenerated
                                  ? 'text-emerald-700'
                                  : 'text-[#777A80]'
                              )}
                            >
                              {isPromptStudioBuilt
                                ? 'Prompt Studio'
                                : isGenerated
                                ? 'Generated'
                                : 'Ready'}
                            </span>
                          )}
                        </div>

                        {isEditingThisStep ? (
                          <div className="space-y-2 pt-1" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="text"
                              value={page.name}
                              onChange={(e) => handleUpdateStepField(page.id, 'name', e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-xl border border-[#E8E4DC] text-xs font-bold text-[#17191D] focus:outline-none focus:border-[#FF9B35]"
                            />
                            <input
                              type="text"
                              value={page.slug}
                              onChange={(e) => handleUpdateStepField(page.id, 'slug', e.target.value)}
                              className="w-full px-2.5 py-1 rounded-xl border border-[#E8E4DC] text-[11px] font-mono text-[#52545A] focus:outline-none focus:border-[#FF9B35]"
                            />
                            <textarea
                              rows={2}
                              value={page.goal}
                              onChange={(e) => handleUpdateStepField(page.id, 'goal', e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-xl border border-[#E8E4DC] text-[11px] text-[#52545A] resize-none focus:outline-none focus:border-[#FF9B35]"
                            />
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-2">
                              <FileText className="w-4 h-4 text-[#FF9B35] shrink-0" />
                              <h3 className="text-sm font-extrabold text-[#17191D] truncate">
                                {page.name}
                              </h3>
                            </div>
                            <p className="text-xs text-[#777A80] leading-relaxed line-clamp-2">
                              {page.goal}
                            </p>
                          </>
                        )}
                      </div>

                      {/* Planned Vertical Sections Summary */}
                      <div
                        className="p-4 space-y-2"
                        onClick={(e) => {
                          if (!mapApproved) e.stopPropagation();
                        }}
                      >
                        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#777A80]">
                          <span>Planned Vertical Sections ({page.plannedSections.length})</span>
                          {!mapApproved && (
                            <button
                              type="button"
                              onClick={() =>
                                setAddingSectionForStepId(
                                  addingSectionForStepId === page.id ? null : page.id
                                )
                              }
                              className="text-[#17191D] hover:underline flex items-center gap-0.5 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>Add</span>
                            </button>
                          )}
                        </div>

                        {addingSectionForStepId === page.id && !mapApproved && (
                          <div className="p-2 rounded-2xl border border-[#E8E4DC] bg-white grid grid-cols-2 gap-1">
                            {SECTION_TYPE_CATALOG.map((cat) => (
                              <button
                                key={cat.type}
                                type="button"
                                onClick={() => handleAddPlannedSection(page.id, cat.type)}
                                className="px-2 py-1 rounded-xl text-left text-[11px] font-medium text-[#52545A] hover:bg-[#F8F7F4] hover:text-[#17191D] border border-transparent hover:border-[#E8E4DC] cursor-pointer truncate"
                              >
                                + {cat.shortLabel}
                              </button>
                            ))}
                          </div>
                        )}

                        <ol className="space-y-1">
                          {page.plannedSections.map((secType, secIdx) => (
                            <li
                              key={`${page.id}-${secType}-${secIdx}`}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border border-[#E8E4DC] bg-white text-xs text-[#17191D]"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono text-[10px] text-[#777A80] tabular-nums w-4">
                                  {secIdx + 1}.
                                </span>
                                <span className="font-medium truncate">
                                  {getSectionLabel(secType)}
                                </span>
                              </div>

                              {!mapApproved && (
                                <div className="flex items-center gap-0.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleMovePlannedSection(page.id, secIdx, -1)}
                                    disabled={secIdx === 0}
                                    title="Move section up"
                                    className="p-0.5 rounded hover:bg-[#F2EFE9] text-[#777A80] disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleMovePlannedSection(page.id, secIdx, 1)}
                                    disabled={secIdx === page.plannedSections.length - 1}
                                    title="Move section down"
                                    className="p-0.5 rounded hover:bg-[#F2EFE9] text-[#777A80] disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                  {page.plannedSections.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemovePlannedSection(page.id, secIdx)}
                                      title="Remove planned section"
                                      className="p-0.5 rounded hover:bg-red-50 text-[#777A80] hover:text-red-600 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              )}
                            </li>
                          ))}
                        </ol>
                      </div>
                    </div>

                    {/* Card Footer CTA */}
                    <div className="p-4 pt-2 border-t border-[#E8E4DC] bg-white rounded-b-3xl">
                      {!mapApproved ? (
                        <div className="flex items-center justify-between text-[11px] text-[#777A80] py-1.5">
                          <span className="flex items-center gap-1.5">
                            <Lock className="w-3.5 h-3.5 text-[#777A80]" />
                            <span>Approve map to generate</span>
                          </span>
                          <span className="font-mono text-[#777A80]">Draft</span>
                        </div>
                      ) : (
                        <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenOrGeneratePage(page.id)}
                              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full bg-[#17191D] hover:bg-[#262930] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-[#FF9B35]" />
                              <span>{isGenerated ? 'Open Page View' : 'Generate Page'}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>

                            {isGenerated && (
                              <button
                                type="button"
                                onClick={() => onRegeneratePage(page.id)}
                                title="Regenerate Page from Foundation & Cofounder"
                                className="p-2 rounded-full border border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D] transition-colors cursor-pointer shrink-0"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          {onOpenPromptStudio && (
                            <button
                              type="button"
                              onClick={() => onOpenPromptStudio(page.id)}
                              className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-full border border-[#E8E4DC] bg-[#F8F7F4] hover:border-[#17191D] hover:bg-white text-[#17191D] text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Wand2 className="w-3.5 h-3.5 text-[#FF9B35]" />
                              <span>
                                {isPromptStudioBuilt
                                  ? 'Edit in AI Prompt Studio'
                                  : 'Build Interactive Style (Prompt Studio)'}
                              </span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Flow Arrow Connector between Funnel Steps */}
                  {index < funnelPages.length - 1 && (
                    <div className="flex flex-col items-center justify-center px-2 shrink-0 select-none">
                      <svg
                        width="44"
                        height="24"
                        viewBox="0 0 44 24"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        aria-hidden="true"
                      >
                        <line
                          x1="2"
                          y1="12"
                          x2="34"
                          y2="12"
                          stroke="#0F172A"
                          strokeWidth="1.75"
                          strokeDasharray="3 3"
                        />
                        <path
                          d="M31 6L39 12L31 18"
                          stroke="#0F172A"
                          strokeWidth="1.75"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <span className="text-[10px] font-mono text-slate-400 uppercase mt-1">
                        Next
                      </span>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
