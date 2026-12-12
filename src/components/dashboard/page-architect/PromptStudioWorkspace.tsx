import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Code,
  Layers,
  Loader2,
  Monitor,
  RefreshCw,
  Send,
  Smartphone,
  Sparkles,
  Tablet,
  Undo2,
  Wand2,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { cn } from '../../../lib/utils';
import { PAGE_DESIGN_STYLES, getPageDesignStyleById } from '../../../data/pageDesignStyles';
import {
  autoRecommendDesignStyle,
  buildMasterPagePrompt,
} from '../../../services/launchpadPromptBuilder';
import type {
  CreativeDirectorContext,
  FunnelDestinationConfig,
  FunnelStep,
  PageDesignStyleId,
  ViewportMode,
} from '../../../types/pageArchitect';

interface PromptStudioWorkspaceProps {
  activePage: FunnelStep;
  funnelPages: FunnelStep[];
  context: CreativeDirectorContext;
  destinationLinks?: FunnelDestinationConfig;
  userEmail?: string | null;
  viewport: ViewportMode;
  onChangeViewport: (vp: ViewportMode) => void;
  isSynthesizing: boolean;
  isRefining: boolean;
  canUndo: boolean;
  onUndo: () => void;
  onSyncLaunchpadContext: () => void;
  onSynthesizePage: (params: {
    pageId: string;
    styleId: PageDesignStyleId;
    masterPrompt: string;
  }) => Promise<boolean>;
  onRefinePage: (params: {
    pageId: string;
    styleId: PageDesignStyleId;
    instruction: string;
  }) => Promise<void>;
  onUpdatePageStudioMeta: (
    pageId: string,
    patch: Partial<Pick<FunnelStep, 'designStyleId' | 'customPrompt' | 'renderEngine'>>
  ) => void;
  onSwitchToBlocksMode: () => void;
  onOpenHtmlModal: () => void;
  onNavigateToPage: (pageId: string) => void;
  livePreviewPath?: string;
  subdomainSlug: string;
  customDomain?: string;
  isCustomDomainVerified?: boolean;
}

const QUICK_REFINEMENTS: Array<{ label: string; instruction: string }> = [
  {
    label: 'Add ROI Calculator Slider',
    instruction:
      'Add an interactive ROI / Outcome Calculator slider widget tailored to our offer metrics, allowing visitors to drag a slider and immediately see projected monthly time or revenue savings.',
  },
  {
    label: 'Add Tabbed Solution Showcase',
    instruction:
      'Replace static capability cards with an interactive 3-tab showcase where clicking each tab switches the visual spotlight, workflow breakdown, and headline outcome.',
  },
  {
    label: 'Add Pricing Billing Toggle',
    instruction:
      'Add a working Monthly vs Annual pricing toggle (with clear percentage savings) that updates tier prices and checkout links dynamically.',
  },
  {
    label: 'Sharpen Hero & Proof Rhythm',
    instruction:
      'Refine the above-the-fold hero typography and contrast, eliminate unnecessary clutter, and add a crisp editorial proof bar right beneath the primary CTA.',
  },
  {
    label: 'Restyle With Selected Archetype',
    instruction:
      'Completely restyle the visual aesthetic, typography pairing, surface colors, and layout geometry to strictly match the selected architectural style system while keeping all interactive features working.',
  },
];

export const PromptStudioWorkspace: React.FC<PromptStudioWorkspaceProps> = ({
  activePage,
  funnelPages,
  context,
  destinationLinks,
  userEmail,
  viewport,
  onChangeViewport,
  isSynthesizing,
  isRefining,
  canUndo,
  onUndo,
  onSyncLaunchpadContext,
  onSynthesizePage,
  onRefinePage,
  onUpdatePageStudioMeta,
  onSwitchToBlocksMode,
  onOpenHtmlModal,
  onNavigateToPage,
  livePreviewPath,
  subdomainSlug,
  customDomain,
  isCustomDomainVerified,
}) => {
  const recommendedStyle = useMemo(
    () => autoRecommendDesignStyle(context, activePage),
    [context, activePage]
  );

  const [selectedStyleId, setSelectedStyleId] = useState<PageDesignStyleId>(
    activePage.designStyleId || recommendedStyle
  );
  const [masterPrompt, setMasterPrompt] = useState<string>(() =>
    activePage.customPrompt?.trim()
      ? activePage.customPrompt
      : buildMasterPagePrompt({
          context,
          page: activePage,
          allPages: funnelPages,
          destinationLinks,
          styleId: activePage.designStyleId || recommendedStyle,
          userEmail,
        })
  );
  const [isPromptDrawerOpen, setIsPromptDrawerOpen] = useState<boolean>(
    !activePage.customHtml
  );
  const [refineInput, setRefineInput] = useState<string>('');
  const [previewKey, setPreviewKey] = useState<number>(0);

  // Sync local editor controls when switching funnel pages
  useEffect(() => {
    const nextStyle = activePage.designStyleId || autoRecommendDesignStyle(context, activePage);
    setSelectedStyleId(nextStyle);
    if (activePage.customPrompt?.trim()) {
      setMasterPrompt(activePage.customPrompt);
    } else {
      setMasterPrompt(
        buildMasterPagePrompt({
          context,
          page: activePage,
          allPages: funnelPages,
          destinationLinks,
          styleId: nextStyle,
          userEmail,
        })
      );
    }
    setIsPromptDrawerOpen(!activePage.customHtml);
  }, [activePage.id]);

  // Listen to interactive link navigation & form confirmations from inside the srcDoc preview
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const payload = event.data;
      if (!payload || typeof payload !== 'object') return;
      if (payload.type === 'nova-preview-navigate') {
        const matched =
          funnelPages.find((p) => p.id === payload.pageId) ||
          funnelPages.find((p) => p.slug === payload.slug);
        if (matched && matched.id !== activePage.id) {
          onNavigateToPage(matched.id);
          toast.info(`Navigated preview to "${matched.name}"`);
        }
      } else if (payload.type === 'nova-preview-lead-submitted') {
        toast.success(`Preview form validated (${payload.email || 'visitor'})`);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [funnelPages, activePage.id, onNavigateToPage]);

  const activeStyle = useMemo(
    () => getPageDesignStyleById(selectedStyleId),
    [selectedStyleId]
  );

  const handleSelectStyle = (styleId: PageDesignStyleId) => {
    setSelectedStyleId(styleId);
    onUpdatePageStudioMeta(activePage.id, { designStyleId: styleId });
    const rebuilt = buildMasterPagePrompt({
      context,
      page: activePage,
      allPages: funnelPages,
      destinationLinks,
      styleId,
      userEmail,
    });
    setMasterPrompt(rebuilt);
    onUpdatePageStudioMeta(activePage.id, {
      designStyleId: styleId,
      customPrompt: rebuilt,
    });
  };

  const handleRefreshPromptFromLaunchpad = () => {
    onSyncLaunchpadContext();
    const rebuilt = buildMasterPagePrompt({
      context,
      page: activePage,
      allPages: funnelPages,
      destinationLinks,
      styleId: selectedStyleId,
      userEmail,
    });
    setMasterPrompt(rebuilt);
    onUpdatePageStudioMeta(activePage.id, {
      designStyleId: selectedStyleId,
      customPrompt: rebuilt,
    });
    toast.success('Master prompt rebuilt from Launchpad, Foundation & Brand Kit.');
  };

  const handleGenerateClick = async () => {
    const ok = await onSynthesizePage({
      pageId: activePage.id,
      styleId: selectedStyleId,
      masterPrompt,
    });
    if (ok) {
      setIsPromptDrawerOpen(false);
      setPreviewKey((k) => k + 1);
    }
  };

  const handleSendRefinement = async (instructionText?: string) => {
    const query = (instructionText ?? refineInput).trim();
    if (!query || isRefining || isSynthesizing) return;
    if (!activePage.customHtml) {
      toast.info('Generate the interactive page first before refining sections.');
      return;
    }
    if (!instructionText) {
      setRefineInput('');
    }
    await onRefinePage({
      pageId: activePage.id,
      styleId: selectedStyleId,
      instruction: query,
    });
    setPreviewKey((k) => k + 1);
  };

  const hasCustomHtml = Boolean(activePage.customHtml?.trim());
  const busy = isSynthesizing || isRefining;

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#F8F7F4] overflow-hidden">
      {/* SUB-TOOLBAR: Viewport, Mode Toggle, Prompt Drawer Toggle & Quick Actions */}
      <div className="h-12 border-b border-[#E8E4DC] bg-white px-4 flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
        <div className="flex items-center gap-2 shrink-0">
          {/* Desktop / Tablet / Mobile Switcher */}
          <div className="flex items-center rounded-full border border-[#E8E4DC] bg-[#F8F7F4] p-0.5">
            <button
              type="button"
              onClick={() => onChangeViewport('desktop')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-full transition-colors cursor-pointer whitespace-nowrap',
                viewport === 'desktop'
                  ? 'bg-[#17191D] text-white font-bold shadow-2xs'
                  : 'text-[#777A80] hover:text-[#17191D]'
              )}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewport('tablet')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-full transition-colors cursor-pointer whitespace-nowrap',
                viewport === 'tablet'
                  ? 'bg-[#17191D] text-white font-bold shadow-2xs'
                  : 'text-[#777A80] hover:text-[#17191D]'
              )}
            >
              <Tablet className="w-3.5 h-3.5" />
              <span>Tablet</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeViewport('mobile')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-full transition-colors cursor-pointer whitespace-nowrap',
                viewport === 'mobile'
                  ? 'bg-[#17191D] text-white font-bold shadow-2xs'
                  : 'text-[#777A80] hover:text-[#17191D]'
              )}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Mobile</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo || busy}
            title="Undo Last Page Revision"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] disabled:opacity-35 text-xs font-semibold text-[#17191D] cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Undo</span>
          </button>

          <button
            type="button"
            onClick={() => setIsPromptDrawerOpen((v) => !v)}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
              isPromptDrawerOpen
                ? 'border-[#17191D] bg-[#17191D] text-white'
                : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]'
            )}
          >
            <Wand2 className="w-3.5 h-3.5 text-[#FF9B35]" />
            <span>Prompt & Style ({activeStyle.name})</span>
            {isPromptDrawerOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasCustomHtml && (
            <button
              type="button"
              onClick={() => setPreviewKey((k) => k + 1)}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-xs font-semibold text-[#17191D] cursor-pointer"
              title="Replay Interactive Animations"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Replay Preview</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenHtmlModal}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-xs font-semibold text-[#17191D] cursor-pointer whitespace-nowrap"
          >
            <Code className="w-3.5 h-3.5" />
            <span>Inspect HTML</span>
          </button>

          <button
            type="button"
            onClick={onSwitchToBlocksMode}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-xs font-semibold text-[#17191D] cursor-pointer whitespace-nowrap"
            title="Switch to Structured Block Editor"
          >
            <Layers className="w-3.5 h-3.5 text-[#777A80]" />
            <span>Block Editor</span>
          </button>
        </div>
      </div>

      {/* MAIN BODY: COLLAPSIBLE PROMPT/STYLE BAR + SPLIT LIVE PREVIEW & REFINEMENT SIDEBAR */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* LEFT + CENTER AREA */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          {/* COLLAPSIBLE LAUNCHPAD PROMPT & 6-STYLE ARCHITECTURAL PANEL */}
          {isPromptDrawerOpen && (
            <div className="border-b border-[#E8E4DC] bg-white p-4 sm:p-5 space-y-4 shrink-0 max-h-[54vh] overflow-y-auto shadow-xs z-10">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#777A80]">
                    Step 1 · Architectural Style System
                  </div>
                  <p className="text-xs text-[#52545A]">
                    Select one of 6 distinct visual & interactive systems for{' '}
                    <span className="font-bold text-[#17191D]">{activePage.name}</span> ({activePage.slug}).
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRefreshPromptFromLaunchpad}
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#E8E4DC] bg-[#F8F7F4] hover:bg-[#F2EFE9] text-xs font-semibold text-[#17191D] cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Sync Launchpad & Brand Kit</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleGenerateClick}
                    disabled={busy || masterPrompt.trim().length < 20}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#17191D] hover:bg-[#262930] disabled:opacity-50 text-white text-xs font-bold cursor-pointer shadow-xs"
                  >
                    {isSynthesizing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FF9B35]" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-[#FF9B35]" />
                    )}
                    <span>
                      {isSynthesizing
                        ? 'Synthesizing Interactive Page...'
                        : hasCustomHtml
                        ? 'Regenerate Fresh Page · 5 Credits'
                        : 'Generate Interactive Page · 5 Credits'}
                    </span>
                  </button>
                </div>
              </div>

              {/* 6 STYLE ARCHETYPE CARDS */}
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-2.5">
                {PAGE_DESIGN_STYLES.map((style) => {
                  const isSelected = selectedStyleId === style.id;
                  const isRecommended = recommendedStyle === style.id;
                  return (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => handleSelectStyle(style.id)}
                      className={cn(
                        'p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2',
                        isSelected
                          ? 'border-[#17191D] bg-[#F8F7F4] ring-1 ring-[#17191D] shadow-xs'
                          : 'border-[#E8E4DC] bg-white hover:border-[#777A80]'
                      )}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1">
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-black/15"
                              style={{ backgroundColor: style.palettePreview.bg }}
                            />
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-black/15"
                              style={{ backgroundColor: style.palettePreview.surface }}
                            />
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-black/15"
                              style={{ backgroundColor: style.palettePreview.accent }}
                            />
                          </div>
                          {isSelected ? (
                            <Check className="w-3.5 h-3.5 text-[#17191D] shrink-0" />
                          ) : isRecommended ? (
                            <span className="text-[10px] font-bold text-[#B45309]">
                              Best Fit
                            </span>
                          ) : null}
                        </div>

                        <div className="text-xs font-extrabold text-[#17191D] leading-tight">
                          {style.name}
                        </div>
                        <div className="text-[10px] text-[#777A80] leading-snug line-clamp-2">
                          {style.bestFor}
                        </div>
                      </div>

                      <div className="text-[10px] font-mono text-[#52545A] truncate pt-1 border-t border-[#E8E4DC]/70">
                        {style.displayFont} · {style.mode === 'dark' ? 'Dark' : 'Light'}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* MASTER LAUNCHPAD PROMPT EDITOR */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#777A80]">
                    Step 2 · Launchpad Master Prompt (Editable)
                  </label>
                  <span className="text-[11px] text-[#777A80]">
                    Auto-compiled from Business Foundation · Launchpad · Brand Kit · {activePage.name}
                  </span>
                </div>
                <textarea
                  rows={5}
                  value={masterPrompt}
                  onChange={(e) => {
                    setMasterPrompt(e.target.value);
                    onUpdatePageStudioMeta(activePage.id, { customPrompt: e.target.value });
                  }}
                  className="w-full p-3 rounded-2xl border border-[#E8E4DC] bg-[#F8F7F4] text-xs font-mono text-[#17191D] leading-relaxed focus:outline-none focus:border-[#FF9B35] resize-y"
                />
              </div>
            </div>
          )}

          {/* CENTER LIVE INTERACTIVE PREVIEW CANVAS */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 flex flex-col items-center bg-[#F8F7F4] bg-[radial-gradient(#E8E4DC_1px,transparent_1px)] [background-size:20px_20px]">
            <div
              style={{
                width:
                  viewport === 'desktop'
                    ? '100%'
                    : viewport === 'tablet'
                    ? '810px'
                    : '390px',
                maxWidth: '1280px',
              }}
              className="flex-1 min-h-[580px] w-full flex flex-col rounded-2xl border border-[#E8E4DC] bg-white shadow-2xl overflow-hidden transition-[width] duration-200"
            >
              {/* Browser Frame Bar */}
              <div className="h-9 bg-[#0B0F1A] border-b border-slate-800 px-3.5 flex items-center justify-between text-[11px] text-slate-400 shrink-0 select-none">
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-slate-700" />
                  <div className="w-2.5 h-2.5 rounded-full bg-slate-700" />
                  <div className="w-2.5 h-2.5 rounded-full bg-slate-700" />
                </div>

                <div className="font-mono text-[10px] text-slate-300 truncate px-2">
                  {livePreviewPath ? (
                    <a
                      href={`${livePreviewPath}${activePage.slug && activePage.slug !== '/' ? activePage.slug : ''}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-400 hover:underline"
                    >
                      {isCustomDomainVerified && customDomain
                        ? `https://${customDomain}${activePage.slug || '/'}`
                        : `/site/${subdomainSlug}${activePage.slug && activePage.slug !== '/' ? activePage.slug : ''}`}
                    </a>
                  ) : (
                    <span>
                      https://{subdomainSlug}.novacontent.site{activePage.slug || '/'}
                    </span>
                  )}
                </div>

                <div className="font-mono text-[10px] text-slate-400 shrink-0">
                  {activeStyle.name} · {viewport === 'desktop' ? '1280px' : viewport === 'tablet' ? '810px' : '390px'}
                </div>
              </div>

              {/* Preview Body */}
              {busy ? (
                <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-4 bg-[#0B0F17] text-white">
                  <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 animate-spin text-[#FF9B35]" />
                  </div>
                  <div className="space-y-1.5 max-w-md">
                    <h3 className="text-base font-extrabold tracking-tight">
                      {isSynthesizing
                        ? `Architecting "${activePage.name}" in ${activeStyle.name}`
                        : `Refining "${activePage.name}"`}
                    </h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Synthesizing bespoke Tailwind layout, {activeStyle.displayFont} typography,
                      interactive Vanilla JS widgets, and funnel conversion wiring...
                    </p>
                  </div>
                </div>
              ) : hasCustomHtml ? (
                <iframe
                  key={`${activePage.id}-${previewKey}`}
                  title={`${activePage.name} Interactive Preview`}
                  srcDoc={activePage.customHtml}
                  sandbox="allow-scripts allow-forms allow-popups"
                  className="w-full flex-1 min-h-[640px] border-0 bg-white"
                />
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-8 sm:p-12 text-center space-y-5 bg-white">
                  <div className="w-12 h-12 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] flex items-center justify-center">
                    <Sparkles className="w-6 h-6 text-[#FF9B35]" />
                  </div>
                  <div className="max-w-lg space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#777A80]">
                      Prompt Studio Ready · {activeStyle.name}
                    </div>
                    <h3 className="text-xl font-extrabold tracking-tight text-[#17191D]">
                      Generate a Bespoke Interactive Page for {activePage.name}
                    </h3>
                    <p className="text-xs text-[#52545A] leading-relaxed">
                      Your Business Launchpad brief, Brand Kit assets, and {funnelPages.length}-step
                      funnel routes are loaded into the master prompt above. Choose any of the 6
                      design styles and generate a custom HTML5 + interactive JS page in seconds.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleGenerateClick}
                    disabled={busy}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#17191D] hover:bg-[#262930] text-white text-xs font-bold cursor-pointer shadow-md"
                  >
                    <Sparkles className="w-4 h-4 text-[#FF9B35]" />
                    <span>Generate {activeStyle.name} Page · 5 Credits</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT CONVERSATIONAL REFINEMENT SIDEBAR (LOVABLE-STYLE ITERATION) */}
        <aside className="w-80 border-l border-[#E8E4DC] bg-white hidden lg:flex flex-col shrink-0">
          <div className="h-12 border-b border-[#E8E4DC] px-4 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#FF9B35]" />
              <span className="text-xs font-extrabold text-[#17191D]">
                Page Refinement Studio
              </span>
            </div>
            <span className="text-[10px] font-mono text-[#777A80]">2 Credits / Edit</span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
            {activePage.studioSummary && (
              <div className="p-3 rounded-2xl border border-[#E8E4DC] bg-[#F8F7F4] space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#777A80]">
                  Active Design Build
                </div>
                <p className="text-xs text-[#17191D] leading-relaxed">
                  {activePage.studioSummary}
                </p>
              </div>
            )}

            <div className="space-y-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#777A80]">
                1-Click Interactive Upgrades
              </div>
              <div className="space-y-1.5">
                {QUICK_REFINEMENTS.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    disabled={busy || !hasCustomHtml}
                    onClick={() => handleSendRefinement(chip.instruction)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E8E4DC] bg-white hover:bg-[#F8F7F4] hover:border-[#17191D] disabled:opacity-45 text-left text-xs font-semibold text-[#17191D] transition-colors cursor-pointer"
                  >
                    + {chip.label}
                  </button>
                ))}
              </div>
            </div>

            {activePage.studioHistory && activePage.studioHistory.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[#E8E4DC]">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#777A80]">
                  Iteration Log
                </div>
                <div className="space-y-1.5">
                  {activePage.studioHistory.slice(-5).map((entry, idx) => (
                    <div
                      key={`${entry.timestamp}-${idx}`}
                      className="p-2.5 rounded-xl bg-[#F8F7F4] border border-[#E8E4DC] text-[11px] text-[#52545A]"
                    >
                      {entry.instruction}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="p-3 border-t border-[#E8E4DC] bg-white space-y-2 shrink-0">
            <div className="relative">
              <textarea
                rows={3}
                value={refineInput}
                onChange={(e) => setRefineInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendRefinement();
                  }
                }}
                disabled={busy || !hasCustomHtml}
                placeholder={
                  hasCustomHtml
                    ? `Describe any layout, copy, or interactive widget change for "${activePage.name}"...`
                    : 'Generate the initial page first to start conversational refinements.'
                }
                className="w-full p-2.5 pr-10 rounded-2xl border border-[#E8E4DC] bg-[#F8F7F4] text-xs text-[#17191D] focus:outline-none focus:border-[#FF9B35] resize-none disabled:opacity-50"
              />
              <button
                type="button"
                disabled={busy || !hasCustomHtml || !refineInput.trim()}
                onClick={() => handleSendRefinement()}
                className="absolute right-2.5 bottom-2.5 p-1.5 rounded-full bg-[#17191D] hover:bg-[#262930] disabled:opacity-40 text-white transition-colors cursor-pointer"
                title="Apply Refinement (2 Credits)"
              >
                {isRefining ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
