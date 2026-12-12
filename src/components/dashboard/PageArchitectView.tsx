import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  Code,
  Copy,
  CreditCard,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  GitBranch,
  Globe,
  LayoutGrid,
  LayoutTemplate,
  Loader2,
  Lock,
  Monitor,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  Redo2,
  Send,
  Settings2,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Undo2,
  Unlock,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { useBrandContext } from '../../contexts/BrandContext';
import { useAuth } from '../../contexts/AuthContext';
import { auth } from '../../firebase';
import { toast } from 'react-toastify';
import { cn } from '../../lib/utils';
import { safeStorage } from '../../utils/safeStorage';
import { generatePageHtml } from '../../utils/pageArchitectHtmlGenerator';
import {
  FunnelBlueprintPresetId,
  FunnelDestinationConfig,
  FunnelStep,
  PageDesignStyleId,
  PaymentProviderMode,
  SectionData,
  SectionType,
  ViewportMode,
} from '../../types/pageArchitect';
import {
  PAGE_THEME_PRESETS,
  SECTION_TYPE_CATALOG,
  aiChatWithCreativeDirector,
  aiGeneratePageSections,
  aiRegenerateSingleSection,
  applyDestinationLinksToSectionsMap,
  applyThemePaletteToSections,
  buildFunnelPlanFromPreset,
  buildSectionFromType,
  generatePageSectionsForStep,
  loadPageArchitectState,
  resolveCreativeDirectorContext,
  sanitizeExternalUrl,
  savePageArchitectState,
} from '../../services/pageCreativeDirectorService';
import {
  aiRefineInteractivePage,
  aiSynthesizeInteractivePage,
} from '../../services/launchpadPromptBuilder';
import {
  PAGE_ARCHITECT_FUNNEL_TEMPLATES,
  PageArchitectFunnelTemplateMeta,
  buildTemplateFunnelBundle,
} from '../../data/pageArchitectTemplates';
import {
  SiteLeadRecord,
  compilePageArchitectPages,
  deleteSiteLead,
  fetchMyDomainsAndSites,
  fetchMySiteLeads,
} from '../../services/domainService';
import { DomainDeploymentModal } from './DomainDeploymentModal';
import { FunnelMapBoard } from './page-architect/FunnelMapBoard';
import { CanvasSectionRenderer } from './page-architect/CanvasSectionRenderer';
import { BlockInspectorPanel } from './page-architect/BlockInspectorPanel';
import { PromptStudioWorkspace } from './page-architect/PromptStudioWorkspace';

export type { ViewportMode, FunnelStep, SectionData, SectionType };

interface HistorySnapshot {
  pageSectionsMap: Record<string, SectionData[]>;
  funnelPages: FunnelStep[];
}

export const PageArchitectView: React.FC<{ isDark?: boolean }> = () => {
  const { blueprint, profile } = useBrandContext();
  const { user, openAuthModal, syncCreditsBalance } = useAuth();

  // Force refresh counter for syncing Business Foundation / AI Cofounder changes manually
  const [contextVersion, setContextVersion] = useState(0);

  const directorContext = useMemo(
    () => resolveCreativeDirectorContext(blueprint, profile, user?.email),
    [blueprint, profile, user?.email, contextVersion]
  );

  // Project-scoped Page Architect State
  const initialLoaded = useMemo(
    () => loadPageArchitectState(directorContext),
    [directorContext.projectId]
  );

  const [activePresetId, setActivePresetId] = useState<FunnelBlueprintPresetId>(
    initialLoaded.presetId || 'conversion_5step'
  );
  const [activeTemplateId, setActiveTemplateId] = useState<FunnelBlueprintPresetId | undefined>(
    initialLoaded.templateId
  );
  const [destinationLinks, setDestinationLinks] = useState<FunnelDestinationConfig>(
    initialLoaded.destinationLinks || {
      primaryProvider: 'internal',
      destinationUrl: '',
      paystackUrl: '',
      paypalUrl: '',
      openInNewTab: true,
    }
  );
  const [funnelPages, setFunnelPages] = useState<FunnelStep[]>(initialLoaded.funnelPages);
  const [pageSectionsMap, setPageSectionsMap] = useState<Record<string, SectionData[]>>(
    initialLoaded.pageSectionsMap
  );
  const [mapApproved, setMapApproved] = useState<boolean>(initialLoaded.mapApproved);
  const [approvedAt, setApprovedAt] = useState<string | undefined>(initialLoaded.approvedAt);
  const [webhookUrl, setWebhookUrl] = useState<string>(initialLoaded.webhookUrl || '');
  const [activePageId, setActivePageId] = useState<string>(initialLoaded.activePageId);

  // Undo / Redo history stack
  const [historyPast, setHistoryPast] = useState<HistorySnapshot[]>([]);
  const [historyFuture, setHistoryFuture] = useState<HistorySnapshot[]>([]);

  // Workspace view: Funnel Map vs Single Page (View Mode default when opening a page, or Edit Mode)
  const [workspaceScreen, setWorkspaceScreen] = useState<'map' | 'page'>('map');
  const [canvasMode, setCanvasMode] = useState<'view' | 'edit'>('view');

  // Sidebars (used in Edit Mode)
  const [leftTab, setLeftTab] = useState<'pages' | 'layers'>('layers');
  const [rightTab, setRightTab] = useState<'style' | 'agent'>('style');
  const [isLeftCollapsed, setIsLeftCollapsed] = useState(false);
  const [isRightCollapsed, setIsRightCollapsed] = useState(false);

  // Responsive Viewport & Active Theme Preset label
  const [viewport, setViewport] = useState<ViewportMode>('desktop');
  const [selectedThemeId, setSelectedThemeId] = useState<string>('');

  // Active Section Selection, Animation Replay & Vertical Drag-and-Drop State
  const [selectedSectionId, setSelectedSectionId] = useState<string>('');
  const [animationReplayKey, setAnimationReplayKey] = useState<number>(0);
  const [draggedSectionIdx, setDraggedSectionIdx] = useState<number | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    index: number;
    position: 'before' | 'after';
  } | null>(null);

  // Modals & Async AI / Data states
  const [isFullscreenPreview, setIsFullscreenPreview] = useState(false);
  const [previewViewMode, setPreviewViewMode] = useState<'single' | 'grid'>('single');
  const [isHtmlModalOpen, setIsHtmlModalOpen] = useState(false);
  const [selectedHtmlPageId, setSelectedHtmlPageId] = useState<string>('home');
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
  const [isAddSectionModalOpen, setIsAddSectionModalOpen] = useState(false);
  const [isTemplatesModalOpen, setIsTemplatesModalOpen] = useState(false);
  const [isDestinationLinksModalOpen, setIsDestinationLinksModalOpen] = useState(false);
  const [draftDestinationConfig, setDraftDestinationConfig] = useState<FunnelDestinationConfig>({
    primaryProvider: 'internal',
    destinationUrl: '',
    paystackUrl: '',
    paypalUrl: '',
    openInNewTab: true,
  });
  const [isAiCopilotOpen, setIsAiCopilotOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [isGeneratingPageAi, setIsGeneratingPageAi] = useState(false);
  const [isRegeneratingBlock, setIsRegeneratingBlock] = useState(false);
  const [isGeneratingAll, setIsGeneratingAll] = useState(false);
  const [isChatSending, setIsChatSending] = useState(false);
  const [studioMode, setStudioMode] = useState<'blocks' | 'prompt_studio'>('blocks');
  const [isSynthesizingStudio, setIsSynthesizingStudio] = useState(false);
  const [isRefiningStudio, setIsRefiningStudio] = useState(false);

  // Per-Page SEO, Pixels & Webhook Modal + Captured Leads Modal
  const [isSeoModalOpen, setIsSeoModalOpen] = useState(false);
  const [isLeadsModalOpen, setIsLeadsModalOpen] = useState(false);
  const [siteLeads, setSiteLeads] = useState<SiteLeadRecord[]>([]);
  const [isLoadingLeads, setIsLoadingLeads] = useState(false);
  const [deletingLeadId, setDeletingLeadId] = useState<string | null>(null);

  // AI Copilot Sidebar Chat
  const [aiChatMessages, setAiChatMessages] = useState<
    Array<{ role: 'user' | 'assistant'; content: string }>
  >([]);
  const [chatInput, setChatInput] = useState('');

  // Scroll ref for full vertical scroll reset
  const canvasScrollRef = useRef<HTMLDivElement>(null);

  // Sync state when active project changes
  useEffect(() => {
    const loaded = loadPageArchitectState(directorContext);
    setActivePresetId(loaded.presetId || 'conversion_5step');
    setActiveTemplateId(loaded.templateId);
    setDestinationLinks(
      loaded.destinationLinks || {
        primaryProvider: 'internal',
        destinationUrl: '',
        paystackUrl: '',
        paypalUrl: '',
        openInNewTab: true,
      }
    );
    setFunnelPages(loaded.funnelPages);
    setPageSectionsMap(loaded.pageSectionsMap);
    setMapApproved(loaded.mapApproved);
    setApprovedAt(loaded.approvedAt);
    setWebhookUrl(loaded.webhookUrl || '');
    setActivePageId(loaded.activePageId);
    setHistoryPast([]);
    setHistoryFuture([]);
    setWorkspaceScreen('map');
    setCanvasMode('view');
    setSelectedSectionId('');
  }, [directorContext.projectId]);

  // Seed contextual AI Copilot greeting once
  useEffect(() => {
    setAiChatMessages([
      {
        role: 'assistant',
        content: `Connected as Page Creative Director for ${directorContext.businessName}. All sections align with your core offer ("${directorContext.coreOffer}") for ${directorContext.targetAudience}. Select any block to regenerate or refine its copy.`,
      },
    ]);
  }, [directorContext.projectId, directorContext.businessName, directorContext.coreOffer, directorContext.targetAudience]);

  // Auto-persist Page Architect state to safeStorage
  useEffect(() => {
    savePageArchitectState({
      projectId: directorContext.projectId,
      presetId: activePresetId,
      templateId: activeTemplateId,
      destinationLinks,
      mapApproved,
      approvedAt,
      webhookUrl,
      funnelPages,
      pageSectionsMap,
      activePageId,
    });
  }, [
    directorContext.projectId,
    activePresetId,
    activeTemplateId,
    destinationLinks,
    mapApproved,
    approvedAt,
    webhookUrl,
    funnelPages,
    pageSectionsMap,
    activePageId,
  ]);

  // Domain & Subdomain Configuration
  const brandTitle = directorContext.businessName || 'NovaContentAI';
  const defaultSubdomain =
    brandTitle
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'novacontent-site';

  const [subdomainSlug, setSubdomainSlug] = useState<string>(defaultSubdomain);
  const [customDomain, setCustomDomain] = useState<string>('');
  const [isCustomDomainVerified, setIsCustomDomainVerified] = useState<boolean>(false);
  const [livePreviewPath, setLivePreviewPath] = useState<string>('');

  useEffect(() => {
    const cachedDomains = safeStorage.getItem(`novacontent_domains_${user?.uid || 'default'}`);
    if (cachedDomains) {
      try {
        const parsed = JSON.parse(cachedDomains);
        if (parsed.subdomainSlug) setSubdomainSlug(parsed.subdomainSlug);
        if (parsed.customDomain) setCustomDomain(parsed.customDomain);
        if (parsed.livePreviewPath) setLivePreviewPath(parsed.livePreviewPath);
        if (parsed.isCustomDomainVerified !== undefined) {
          setIsCustomDomainVerified(parsed.isCustomDomainVerified);
        }
      } catch {}
    }

    if (user?.uid) {
      fetchMyDomainsAndSites()
        .then(({ sites, bindings }) => {
          const matchingSite =
            sites.find((s) => s.projectId === directorContext.projectId) || sites[0];
          if (matchingSite) {
            setSubdomainSlug(matchingSite.subdomainSlug);
            setLivePreviewPath(`/site/${matchingSite.subdomainSlug}`);
            if (matchingSite.customDomain) {
              setCustomDomain(matchingSite.customDomain);
            }
          }
          const verifiedCustom = bindings.find(
            (b) =>
              b.type === 'custom' &&
              b.txtVerified &&
              b.routingVerified &&
              (!matchingSite || b.siteId === matchingSite.id)
          );
          if (verifiedCustom) {
            setCustomDomain(verifiedCustom.hostname);
            setIsCustomDomainVerified(true);
          }
        })
        .catch(() => {});
    }
  }, [user?.uid, directorContext.projectId]);

  // Active page & sections helpers
  const activePage = useMemo(
    () => funnelPages.find((p) => p.id === activePageId) || funnelPages[0],
    [funnelPages, activePageId]
  );

  const currentSections: SectionData[] = useMemo(() => {
    if (!activePage) return [];
    const existing = pageSectionsMap[activePage.id];
    if (existing && existing.length > 0) return existing;
    const base = generatePageSectionsForStep(activePage, funnelPages, directorContext);
    return applyDestinationLinksToSectionsMap({ [activePage.id]: base }, destinationLinks)[
      activePage.id
    ];
  }, [activePage, pageSectionsMap, funnelPages, directorContext, destinationLinks]);

  const activeSection = useMemo(
    () => currentSections.find((s) => s.id === selectedSectionId) || currentSections[0] || null,
    [currentSections, selectedSectionId]
  );

  const ensureSignedInForAi = useCallback((): boolean => {
    if (!user?.uid || !auth.currentUser) {
      toast.info('Please sign in to generate conversion copy with AI.');
      openAuthModal('signin');
      return false;
    }
    return true;
  }, [user?.uid, openAuthModal]);

  const pushHistorySnapshot = useCallback(
    (snapshotMap = pageSectionsMap, snapshotPages = funnelPages) => {
      setHistoryPast((prev) => [
        ...prev.slice(-24),
        { pageSectionsMap: snapshotMap, funnelPages: snapshotPages },
      ]);
      setHistoryFuture([]);
    },
    [pageSectionsMap, funnelPages]
  );

  const handleUndo = useCallback(() => {
    setHistoryPast((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setHistoryFuture((f) => [
        ...f.slice(-24),
        { pageSectionsMap, funnelPages },
      ]);
      setPageSectionsMap(last.pageSectionsMap);
      setFunnelPages(last.funnelPages);
      toast.info('Reverted last change.');
      return prev.slice(0, -1);
    });
  }, [pageSectionsMap, funnelPages]);

  const handleRedo = useCallback(() => {
    setHistoryFuture((prev) => {
      if (prev.length === 0) return prev;
      const next = prev[prev.length - 1];
      setHistoryPast((p) => [
        ...p.slice(-24),
        { pageSectionsMap, funnelPages },
      ]);
      setPageSectionsMap(next.pageSectionsMap);
      setFunnelPages(next.funnelPages);
      toast.info('Restored change.');
      return prev.slice(0, -1);
    });
  }, [pageSectionsMap, funnelPages]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (workspaceScreen !== 'page') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [workspaceScreen, handleUndo, handleRedo]);

  // Sync Business Foundation + AI Cofounder context manually
  const handleSyncContext = () => {
    setContextVersion((v) => v + 1);
    const freshCtx = resolveCreativeDirectorContext(blueprint, profile, user?.email);
    if (!mapApproved) {
      const refreshedPlan = buildFunnelPlanFromPreset(activePresetId, freshCtx);
      setFunnelPages((prev) =>
        prev.map((step) => {
          const match = refreshedPlan.find((r) => r.id === step.id);
          return match ? { ...step, goal: match.goal, summary: match.summary } : step;
        })
      );
    }
    toast.success(
      `Synced Business Foundation & AI Cofounder context for ${freshCtx.businessName}.`
    );
  };

  // Switch funnel architecture preset before locking map
  const handleSelectPreset = (presetId: FunnelBlueprintPresetId) => {
    if (mapApproved) {
      toast.info('Unlock the Funnel Map first to switch funnel blueprints.');
      return;
    }
    pushHistorySnapshot();
    const freshPlan = buildFunnelPlanFromPreset(presetId, directorContext);
    setActivePresetId(presetId);
    setActiveTemplateId(undefined);
    setFunnelPages(freshPlan);
    setPageSectionsMap({});
    setActivePageId(freshPlan[0]?.id || 'home');
    toast.success('Updated funnel blueprint structure.');
  };

  // Apply one of the 5 curated Webinar & Product Sales Funnel Templates
  const handleApplyTemplate = (templateId: PageArchitectFunnelTemplateMeta['id']) => {
    const freshCtx = resolveCreativeDirectorContext(blueprint, profile, user?.email);
    const bundle = buildTemplateFunnelBundle(templateId, freshCtx, destinationLinks);
    const meta = PAGE_ARCHITECT_FUNNEL_TEMPLATES.find((t) => t.id === templateId);
    pushHistorySnapshot();
    setActivePresetId(templateId);
    setActiveTemplateId(templateId);
    setFunnelPages(bundle.funnelPages);
    setPageSectionsMap(bundle.pageSectionsMap);
    const firstPageId = bundle.funnelPages[0]?.id || 'home';
    setActivePageId(firstPageId);
    setSelectedHtmlPageId(firstPageId);
    setSelectedSectionId(bundle.pageSectionsMap[firstPageId]?.[0]?.id || '');
    setMapApproved(true);
    setApprovedAt(new Date().toISOString());
    setIsTemplatesModalOpen(false);
    toast.success(
      `Applied "${meta?.name || templateId}" across ${bundle.funnelPages.length} conversion pages.`
    );
  };

  // Destination Link / Paystack / PayPal Configurator
  const openDestinationLinksModal = () => {
    setDraftDestinationConfig({
      primaryProvider: destinationLinks.primaryProvider || 'internal',
      destinationUrl: destinationLinks.destinationUrl || '',
      paystackUrl: destinationLinks.paystackUrl || '',
      paypalUrl: destinationLinks.paypalUrl || '',
      openInNewTab: destinationLinks.openInNewTab !== false,
    });
    setIsDestinationLinksModalOpen(true);
  };

  const handleSaveDestinationLinks = () => {
    const mode = draftDestinationConfig.primaryProvider || 'internal';
    const cleanDest = sanitizeExternalUrl(draftDestinationConfig.destinationUrl);
    const cleanPaystack = sanitizeExternalUrl(draftDestinationConfig.paystackUrl);
    const cleanPaypal = sanitizeExternalUrl(draftDestinationConfig.paypalUrl);

    if (mode === 'paystack' && !cleanPaystack) {
      toast.error('Enter your Paystack payment URL (e.g. https://paystack.com/pay/your-offer).');
      return;
    }
    if (mode === 'paypal' && !cleanPaypal) {
      toast.error('Enter your PayPal link (e.g. https://www.paypal.com/ncp/payment/...).');
      return;
    }
    if (mode === 'custom_url' && !cleanDest) {
      toast.error('Enter a valid destination URL (e.g. https://cal.com/... or checkout URL).');
      return;
    }
    if (mode === 'paystack_and_paypal' && !cleanPaystack && !cleanPaypal) {
      toast.error('Enter your Paystack URL and/or PayPal URL for dual checkout buttons.');
      return;
    }

    const nextConfig: FunnelDestinationConfig = {
      primaryProvider: mode,
      destinationUrl: cleanDest,
      paystackUrl: cleanPaystack,
      paypalUrl: cleanPaypal,
      openInNewTab: draftDestinationConfig.openInNewTab !== false,
    };

    pushHistorySnapshot();
    const freshCtx = resolveCreativeDirectorContext(blueprint, profile, user?.email);
    const baseMap: Record<string, SectionData[]> = { ...pageSectionsMap };
    funnelPages.forEach((step) => {
      if (!baseMap[step.id] || baseMap[step.id].length === 0) {
        baseMap[step.id] = generatePageSectionsForStep(step, funnelPages, freshCtx);
      }
    });
    const updatedMap = applyDestinationLinksToSectionsMap(baseMap, nextConfig);

    setDestinationLinks(nextConfig);
    setPageSectionsMap(updatedMap);
    setIsDestinationLinksModalOpen(false);
    toast.success('Saved payment & destination links across your entire funnel.');
  };

  // Approve Funnel Map Gate
  const handleApproveMap = () => {
    setMapApproved(true);
    setApprovedAt(new Date().toISOString());
    toast.success('Funnel Map approved! Click any page node to open or generate AI copy.');
  };

  const handleUnlockMap = () => {
    setMapApproved(false);
    toast.info('Funnel Map unlocked for structural editing.');
  };

  // Generate or Open Page from Visual Funnel Map -> ALWAYS defaults to clean View Mode or Prompt Studio if previously built with AI Studio
  const handleOpenOrGeneratePage = (
    pageId: string,
    forceViewMode = true,
    preferredEngine?: 'blocks' | 'prompt_studio'
  ) => {
    if (!mapApproved) {
      toast.info('Please approve the Funnel Map first to lock in your blueprint.');
      return;
    }
    const targetPage = funnelPages.find((p) => p.id === pageId);
    if (!targetPage) return;

    const existing = pageSectionsMap[pageId];
    let sectionsToUse = existing;

    if (!existing || existing.length === 0) {
      const generated = generatePageSectionsForStep(targetPage, funnelPages, directorContext);
      sectionsToUse = applyDestinationLinksToSectionsMap(
        { [pageId]: generated },
        destinationLinks
      )[pageId];
      setPageSectionsMap((prev) => ({
        ...prev,
        [pageId]: sectionsToUse!,
      }));
      setFunnelPages((prev) =>
        prev.map((p) =>
          p.id === pageId ? { ...p, generatedAt: new Date().toISOString() } : p
        )
      );
      if (!preferredEngine && targetPage.renderEngine !== 'prompt_studio') {
        toast.success(`Initialized ${targetPage.name}. Click "AI Generate Page" or switch to Prompt Studio.`);
      }
    }

    const nextStudioMode: 'blocks' | 'prompt_studio' =
      preferredEngine ||
      (targetPage.renderEngine === 'prompt_studio' && targetPage.customHtml?.trim()
        ? 'prompt_studio'
        : 'blocks');

    setStudioMode(nextStudioMode);
    setActivePageId(pageId);
    setSelectedHtmlPageId(pageId);
    setSelectedSectionId(sectionsToUse?.[0]?.id || '');
    setWorkspaceScreen('page');
    if (forceViewMode) {
      setCanvasMode('view');
    }
    requestAnimationFrame(() => {
      canvasScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const handleUpdatePageStudioMeta = (
    pageId: string,
    patch: Partial<Pick<FunnelStep, 'designStyleId' | 'customPrompt' | 'renderEngine'>>
  ) => {
    setFunnelPages((prev) =>
      prev.map((p) => (p.id === pageId ? { ...p, ...patch } : p))
    );
  };

  const handleSynthesizeStudioPage = async (params: {
    pageId: string;
    styleId: PageDesignStyleId;
    masterPrompt: string;
  }): Promise<boolean> => {
    const targetPage = funnelPages.find((p) => p.id === params.pageId);
    if (!targetPage) return false;
    if (!ensureSignedInForAi()) return false;

    const freshCtx = resolveCreativeDirectorContext(blueprint, profile, user?.email);
    setIsSynthesizingStudio(true);
    try {
      const res = await aiSynthesizeInteractivePage({
        masterPrompt: params.masterPrompt,
        styleId: params.styleId,
        context: freshCtx,
        page: targetPage,
        allPages: funnelPages,
        destinationLinks,
      });

      pushHistorySnapshot();
      const nowIso = new Date().toISOString();
      setFunnelPages((prev) =>
        prev.map((p) =>
          p.id === params.pageId
            ? {
                ...p,
                renderEngine: 'prompt_studio',
                designStyleId: res.styleId,
                customPrompt: params.masterPrompt,
                customHtml: res.html,
                seoTitle: res.seoTitle,
                seoDescription: res.seoDescription,
                studioSummary: res.designHighlights,
                generatedAt: nowIso,
                studioHistory: [
                  ...(p.studioHistory || []),
                  {
                    instruction: `Synthesized interactive page (${res.styleId})`,
                    timestamp: nowIso,
                  },
                ],
              }
            : p
        )
      );
      if (res.remainingCredits !== undefined) {
        syncCreditsBalance(res.remainingCredits);
      }
      setStudioMode('prompt_studio');
      toast.success(`Interactive page crafted for ${targetPage.name}!`);
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Interactive page synthesis failed.');
      return false;
    } finally {
      setIsSynthesizingStudio(false);
    }
  };

  const handleRefineStudioPage = async (params: {
    pageId: string;
    styleId: PageDesignStyleId;
    instruction: string;
  }) => {
    const targetPage = funnelPages.find((p) => p.id === params.pageId);
    if (!targetPage || !targetPage.customHtml?.trim()) return;
    if (!ensureSignedInForAi()) return;

    const freshCtx = resolveCreativeDirectorContext(blueprint, profile, user?.email);
    setIsRefiningStudio(true);
    try {
      const res = await aiRefineInteractivePage({
        currentHtml: targetPage.customHtml,
        instruction: params.instruction,
        styleId: params.styleId,
        context: freshCtx,
        page: targetPage,
        allPages: funnelPages,
        destinationLinks,
        history: targetPage.studioHistory,
      });

      pushHistorySnapshot();
      const nowIso = new Date().toISOString();
      setFunnelPages((prev) =>
        prev.map((p) =>
          p.id === params.pageId
            ? {
                ...p,
                renderEngine: 'prompt_studio',
                designStyleId: res.styleId,
                customHtml: res.html,
                seoTitle: res.seoTitle,
                seoDescription: res.seoDescription,
                studioSummary: res.designHighlights,
                generatedAt: nowIso,
                studioHistory: [
                  ...(p.studioHistory || []),
                  { instruction: params.instruction, timestamp: nowIso },
                ],
              }
            : p
        )
      );
      if (res.remainingCredits !== undefined) {
        syncCreditsBalance(res.remainingCredits);
      }
      toast.success('Applied interactive refinement!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Page refinement failed.');
    } finally {
      setIsRefiningStudio(false);
    }
  };

  // Real Gemini AI Page Generation (replaces whole unlocked page with bespoke conversion copy + SEO metadata)
  const handleRegeneratePageWithAi = async (pageId: string, openAfter = true) => {
    const targetPage = funnelPages.find((p) => p.id === pageId);
    if (!targetPage) return;
    if (!ensureSignedInForAi()) return;

    const freshCtx = resolveCreativeDirectorContext(blueprint, profile, user?.email);
    setIsGeneratingPageAi(true);
    try {
      const result = await aiGeneratePageSections({
        page: targetPage,
        allPages: funnelPages,
        context: freshCtx,
        existingSections: pageSectionsMap[pageId],
      });
      pushHistorySnapshot();
      setPageSectionsMap((prev) => ({
        ...prev,
        [pageId]: result.sections,
      }));
      setFunnelPages((prev) =>
        prev.map((p) =>
          p.id === pageId
            ? {
                ...p,
                seoTitle: result.seoTitle,
                seoDescription: result.seoDescription,
                generatedAt: new Date().toISOString(),
              }
            : p
        )
      );
      if (result.remainingCredits !== undefined) {
        syncCreditsBalance(result.remainingCredits);
      }
      setActivePageId(pageId);
      setSelectedSectionId(result.sections[0]?.id || '');
      if (openAfter) {
        setWorkspaceScreen('page');
        setCanvasMode('view');
        requestAnimationFrame(() => {
          canvasScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
        });
      }
      toast.success(`AI generated conversion copy & SEO metadata for ${targetPage.name}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI page generation failed.';
      toast.error(msg);
    } finally {
      setIsGeneratingPageAi(false);
    }
  };

  // Batch AI generate all funnel steps sequentially
  const handleGenerateAllPagesWithAi = async () => {
    if (!mapApproved) {
      toast.info('Approve the Funnel Map first.');
      return;
    }
    if (!ensureSignedInForAi()) return;

    const freshCtx = resolveCreativeDirectorContext(blueprint, profile, user?.email);
    setIsGeneratingAll(true);
    pushHistorySnapshot();

    const nextMap: Record<string, SectionData[]> = { ...pageSectionsMap };
    const nextPages: FunnelStep[] = [...funnelPages];
    let completed = 0;

    try {
      for (let i = 0; i < nextPages.length; i += 1) {
        const step = nextPages[i];
        const res = await aiGeneratePageSections({
          page: step,
          allPages: nextPages,
          context: freshCtx,
          existingSections: nextMap[step.id],
        });
        nextMap[step.id] = res.sections;
        nextPages[i] = {
          ...step,
          seoTitle: res.seoTitle,
          seoDescription: res.seoDescription,
          generatedAt: new Date().toISOString(),
        };
        if (res.remainingCredits !== undefined) {
          syncCreditsBalance(res.remainingCredits);
        }
        completed += 1;
        setPageSectionsMap({ ...nextMap });
        setFunnelPages([...nextPages]);
      }
      toast.success(`Generated custom AI copy across all ${completed} funnel pages.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Batch AI generation stopped.';
      toast.error(
        completed > 0
          ? `Completed ${completed}/${nextPages.length} pages before stopping: ${msg}`
          : msg
      );
    } finally {
      setIsGeneratingAll(false);
    }
  };

  // Apply 1-click Page Theme & Font Preset to current page sections
  const handleApplyThemePreset = (themeId: string) => {
    const theme = PAGE_THEME_PRESETS.find((t) => t.id === themeId);
    if (!theme || !activePageId) return;
    pushHistorySnapshot();
    const themed = applyThemePaletteToSections(currentSections, theme);
    setPageSectionsMap((prev) => ({
      ...prev,
      [activePageId]: themed,
    }));
    setSelectedThemeId(themeId);
    toast.success(`Applied "${theme.label}" theme to ${activePage?.name || 'page'}.`);
  };

  // Vertical Section Reordering (Drag-and-Drop + Accessible Up/Down Arrows)
  const commitPageSections = (
    pageId: string,
    nextSections: SectionData[],
    recordHistory = true
  ) => {
    if (recordHistory) {
      pushHistorySnapshot();
    }
    setPageSectionsMap((prev) => ({
      ...prev,
      [pageId]: nextSections,
    }));
    // Keep FunnelMap's plannedSections list aligned cleanly with actual section order
    setFunnelPages((prev) =>
      prev.map((p) =>
        p.id === pageId
          ? { ...p, plannedSections: nextSections.map((s) => s.type) }
          : p
      )
    );
  };

  const handleMoveSection = (index: number, direction: -1 | 1) => {
    const visibleList = currentSections.filter((s) => s.visible !== false);
    const targetVisibleIdx = index + direction;
    if (targetVisibleIdx < 0 || targetVisibleIdx >= visibleList.length) return;

    const sourceId = visibleList[index].id;
    const destId = visibleList[targetVisibleIdx].id;

    const fullCopy = [...currentSections];
    const fromIdx = fullCopy.findIndex((s) => s.id === sourceId);
    const toIdx = fullCopy.findIndex((s) => s.id === destId);
    if (fromIdx < 0 || toIdx < 0) return;

    const [moved] = fullCopy.splice(fromIdx, 1);
    fullCopy.splice(toIdx, 0, moved);
    commitPageSections(activePageId, fullCopy);
  };

  const handleDragStartSection = (visibleIndex: number) => {
    setDraggedSectionIdx(visibleIndex);
  };

  const handleDragOverSection = (e: React.DragEvent<HTMLDivElement>, visibleIndex: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const rect = e.currentTarget.getBoundingClientRect();
    const midpoint = rect.top + rect.height / 2;
    const position: 'before' | 'after' = e.clientY < midpoint ? 'before' : 'after';
    setDropTarget({ index: visibleIndex, position });
  };

  const handleDropOnSection = (e: React.DragEvent<HTMLDivElement>, targetVisibleIdx: number) => {
    e.preventDefault();
    if (draggedSectionIdx === null) {
      setDropTarget(null);
      return;
    }

    const visibleList = currentSections.filter((s) => s.visible !== false);
    const draggedItem = visibleList[draggedSectionIdx];
    const targetItem = visibleList[targetVisibleIdx];

    if (!draggedItem || !targetItem || draggedItem.id === targetItem.id) {
      setDraggedSectionIdx(null);
      setDropTarget(null);
      return;
    }

    const fullCopy = [...currentSections];
    const fromIdx = fullCopy.findIndex((s) => s.id === draggedItem.id);
    const [removed] = fullCopy.splice(fromIdx, 1);

    const newTargetIdx = fullCopy.findIndex((s) => s.id === targetItem.id);
    const insertIdx = dropTarget?.position === 'after' ? newTargetIdx + 1 : newTargetIdx;
    fullCopy.splice(insertIdx, 0, removed);

    commitPageSections(activePageId, fullCopy);
    setSelectedSectionId(draggedItem.id);
    setDraggedSectionIdx(null);
    setDropTarget(null);
    toast.success(`Moved "${draggedItem.name}" cleanly.`);
  };

  const handleDragEndSection = () => {
    setDraggedSectionIdx(null);
    setDropTarget(null);
  };

  // Layer / Section Mutations in Edit Mode
  const updateSectionProp = (id: string, field: keyof SectionData, value: any) => {
    const updated = currentSections.map((sec) =>
      sec.id === id ? { ...sec, [field]: value } : sec
    );
    commitPageSections(activePageId, updated);
  };

  const updateSectionProps = (id: string, patch: Partial<SectionData>) => {
    const updated = currentSections.map((sec) =>
      sec.id === id ? { ...sec, ...patch } : sec
    );
    commitPageSections(activePageId, updated);
  };

  const handleApplyStyleToAllSections = (patch: Partial<SectionData>) => {
    const updated = currentSections.map((sec) => ({
      ...sec,
      ...patch,
    }));
    commitPageSections(activePageId, updated);
    toast.success('Applied style settings to all sections on this page.');
  };

  const toggleSectionVisibility = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = currentSections.map((sec) =>
      sec.id === id ? { ...sec, visible: sec.visible === false ? true : false } : sec
    );
    commitPageSections(activePageId, updated);
  };

  const toggleSectionLock = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = currentSections.map((sec) =>
      sec.id === id ? { ...sec, locked: !sec.locked } : sec
    );
    commitPageSections(activePageId, updated);
  };

  const handleDuplicateSection = (id: string) => {
    const idx = currentSections.findIndex((s) => s.id === id);
    if (idx < 0) return;
    const target = currentSections[idx];
    const clone: SectionData = {
      ...target,
      id: `${target.type}-${Date.now().toString(36)}`,
      name: `${target.name} (Copy)`,
    };
    const next = [...currentSections];
    next.splice(idx + 1, 0, clone);
    commitPageSections(activePageId, next);
    setSelectedSectionId(clone.id);
    toast.success('Block duplicated');
  };

  const handleDeleteSection = (id: string) => {
    if (currentSections.length <= 1) {
      toast.info('A page requires at least one section.');
      return;
    }
    const next = currentSections.filter((s) => s.id !== id);
    commitPageSections(activePageId, next);
    if (selectedSectionId === id && next[0]) {
      setSelectedSectionId(next[0].id);
    }
    toast.info('Block removed');
  };

  const handleAddSection = (type: SectionType) => {
    if (!activePage) return;
    const idx = funnelPages.findIndex((p) => p.id === activePageId);
    const nextPage = funnelPages[idx + 1] || funnelPages[funnelPages.length - 1];
    const created = buildSectionFromType(
      type,
      activePage,
      directorContext,
      nextPage?.slug || '/thank-you',
      Date.now().toString(36).slice(-4)
    );
    const next = [...currentSections, created];
    commitPageSections(activePageId, next);
    setSelectedSectionId(created.id);
    setIsAddSectionModalOpen(false);
    toast.success(`Added ${created.name} block`);
  };

  const handleAddItemToActiveSection = () => {
    if (!activeSection) return;
    const existing = activeSection.items || [];
    const newItem = {
      title: `${directorContext.businessName} Deliverable #${existing.length + 1}`,
      description: `Built for ${directorContext.targetAudience} to solve ${directorContext.painPoints[0] || 'execution bottlenecks'}.`,
      badge: 'NEW',
    };
    updateSectionProp(activeSection.id, 'items', [...existing, newItem]);
  };

  const handleDeleteItemFromActiveSection = (itemIdx: number) => {
    if (!activeSection?.items) return;
    updateSectionProp(
      activeSection.id,
      'items',
      activeSection.items.filter((_, idx) => idx !== itemIdx)
    );
  };

  // Real Gemini AI Regeneration synced with active block & Business Foundation + AI Cofounder
  const handleRegenerateSingleBlockWithAi = async (
    targetSection: SectionData,
    customPrompt?: string
  ): Promise<boolean> => {
    if (!activePage) return false;
    if (targetSection.locked) {
      toast.info(`"${targetSection.name}" is locked. Unlock it first to rewrite with AI.`);
      return false;
    }
    if (!ensureSignedInForAi()) return false;

    const instruction =
      customPrompt?.trim() ||
      `Rewrite "${targetSection.name}" for ${directorContext.businessName} with stronger direct-response clarity and proof.`;

    setIsRegeneratingBlock(true);
    try {
      const freshCtx = resolveCreativeDirectorContext(blueprint, profile, user?.email);
      const res = await aiRegenerateSingleSection({
        section: targetSection,
        page: activePage,
        context: freshCtx,
        prompt: instruction,
      });
      commitPageSections(
        activePageId,
        currentSections.map((s) => (s.id === targetSection.id ? res.section : s))
      );
      if (res.remainingCredits !== undefined) {
        syncCreditsBalance(res.remainingCredits);
      }
      toast.success(res.rationale || `AI rewrote "${targetSection.name}" block.`);
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI block rewrite failed.';
      toast.error(msg);
      return false;
    } finally {
      setIsRegeneratingBlock(false);
    }
  };

  const handleSendChat = async () => {
    if (!chatInput.trim() || !activePage || isChatSending) return;
    if (!ensureSignedInForAi()) return;

    const query = chatInput.trim();
    setChatInput('');
    const nextHistory = [...aiChatMessages, { role: 'user' as const, content: query }];
    setAiChatMessages(nextHistory);
    setIsChatSending(true);

    try {
      const freshCtx = resolveCreativeDirectorContext(blueprint, profile, user?.email);
      const res = await aiChatWithCreativeDirector({
        page: activePage,
        section: activeSection,
        context: freshCtx,
        message: query,
        history: aiChatMessages.slice(-8),
      });

      if (res.updatedSection && activeSection) {
        if (activeSection.locked) {
          toast.info(`"${activeSection.name}" is locked — unlock it to apply block edits.`);
        } else {
          commitPageSections(
            activePageId,
            currentSections.map((s) =>
              s.id === activeSection.id ? res.updatedSection! : s
            )
          );
          toast.success(`Updated "${activeSection.name}" via AI Director.`);
        }
      }

      if (res.remainingCredits !== undefined) {
        syncCreditsBalance(res.remainingCredits);
      }

      setAiChatMessages((prev) => [
        ...prev,
        { role: 'assistant', content: res.assistantReply },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI Creative Director chat failed.';
      toast.error(msg);
      setAiChatMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `Request failed: ${msg}` },
      ]);
    } finally {
      setIsChatSending(false);
    }
  };

  const handleApplyAiCopilot = async () => {
    if (!aiPrompt.trim() || !activeSection || !activePage) return;
    const succeeded = await handleRegenerateSingleBlockWithAi(activeSection, aiPrompt.trim());
    if (succeeded) {
      setIsAiCopilotOpen(false);
      setAiPrompt('');
    }
  };

  // Per-Page SEO, Pixels & Webhook Updates
  const handleUpdateActivePageSeo = (
    field: 'seoTitle' | 'seoDescription' | 'ga4Id' | 'metaPixelId',
    value: string
  ) => {
    if (!activePage) return;
    setFunnelPages((prev) =>
      prev.map((p) => (p.id === activePage.id ? { ...p, [field]: value } : p))
    );
  };

  // Captured Leads Loader & Delete
  const handleOpenLeadsModal = async () => {
    if (!user?.uid || !auth.currentUser) {
      toast.info('Please sign in to inspect leads captured by your hosted pages.');
      openAuthModal('signin');
      return;
    }
    setIsLeadsModalOpen(true);
    setIsLoadingLeads(true);
    try {
      const leads = await fetchMySiteLeads(directorContext.projectId);
      setSiteLeads(leads);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed loading captured leads.');
    } finally {
      setIsLoadingLeads(false);
    }
  };

  const handleDeleteCapturedLead = async (leadId: string) => {
    setDeletingLeadId(leadId);
    try {
      await deleteSiteLead(leadId);
      setSiteLeads((prev) => prev.filter((l) => l.id !== leadId));
      toast.info('Lead removed.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed deleting lead.');
    } finally {
      setDeletingLeadId(null);
    }
  };

  // Export HTML helpers (respects Prompt Studio customHtml when active)
  const getSectionsForExport = (pageId: string) => {
    const existing = pageSectionsMap[pageId];
    if (existing && existing.length > 0) return existing;
    const pageObj = funnelPages.find((p) => p.id === pageId) || funnelPages[0];
    const generated = generatePageSectionsForStep(pageObj, funnelPages, directorContext);
    return applyDestinationLinksToSectionsMap({ [pageObj.id]: generated }, destinationLinks)[
      pageObj.id
    ];
  };

  const getPageExportHtml = (pageObj: FunnelStep): string => {
    if (pageObj.renderEngine === 'prompt_studio' && pageObj.customHtml?.trim()) {
      return pageObj.customHtml;
    }
    return generatePageHtml(
      pageObj,
      getSectionsForExport(pageObj.id),
      brandTitle,
      funnelPages
    );
  };

  const handleDownloadHtmlFile = (pageId: string) => {
    const pageObj = funnelPages.find((p) => p.id === pageId) || funnelPages[0];
    const html = getPageExportHtml(pageObj);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = pageObj.slug === '/' ? 'index.html' : `${pageObj.id}.html`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Downloaded ${a.download}`);
  };

  const handleDownloadAllPagesBundle = () => {
    funnelPages.forEach((p) => {
      const html = getPageExportHtml(p);
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = p.slug === '/' ? 'index.html' : `${p.id}.html`;
      a.click();
      URL.revokeObjectURL(url);
    });
    toast.success(`Downloaded all ${funnelPages.length} HTML5 files`);
  };

  const visibleSections = currentSections.filter((s) => s.visible !== false);

  return (
    <div className="flex-1 min-h-0 h-full w-full flex flex-col bg-[#F8F7F4] text-[#17191D] overflow-hidden font-sans">
      {/* 1. TOP MAIN WORKSPACE HEADER */}
      <header className="h-16 border-b border-[#E8E4DC] bg-white px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0 z-30">
        {/* Left: Branding + Mode Navigation */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-8 h-8 rounded-2xl bg-nc-gradient flex items-center justify-center font-black text-white text-[11px] tracking-tight shadow-xs">
              PA
            </div>
            <span className="font-extrabold text-xs tracking-wider text-[#17191D] hidden sm:inline">
              PAGE ARCHITECT
            </span>
          </div>

          <div className="h-4 w-px bg-[#E8E4DC] shrink-0" />

          {/* Two Primary Views: Visual Funnel Map vs Active Page */}
          <div className="flex items-center rounded-full border border-[#E8E4DC] bg-[#F8F7F4] p-1 text-xs shrink-0">
            <button
              type="button"
              onClick={() => setWorkspaceScreen('map')}
              className={cn(
                'inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full font-semibold transition-colors cursor-pointer whitespace-nowrap',
                workspaceScreen === 'map'
                  ? 'bg-[#17191D] text-white'
                  : 'text-[#777A80] hover:text-[#17191D]'
              )}
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>Funnel Map</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!mapApproved) {
                  toast.info('Approve the Funnel Map first to generate and view pages.');
                  return;
                }
                handleOpenOrGeneratePage(activePageId, true);
              }}
              className={cn(
                'inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full font-semibold transition-colors cursor-pointer whitespace-nowrap',
                workspaceScreen === 'page'
                  ? 'bg-[#17191D] text-white'
                  : 'text-[#777A80] hover:text-[#17191D]'
              )}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Page Canvas</span>
            </button>
          </div>

          {workspaceScreen === 'page' && activePage && (
            <>
              <div className="h-4 w-px bg-[#E8E4DC] hidden md:block shrink-0" />
              <div className="hidden md:flex items-center gap-1.5 rounded-full border border-[#E8E4DC] bg-[#F8F7F4] px-3 py-1 text-xs">
                <span className="text-[#777A80] font-mono text-[10px] uppercase">Page</span>
                <select
                  value={activePageId}
                  onChange={(e) => handleOpenOrGeneratePage(e.target.value, true)}
                  className="bg-transparent font-bold text-[#17191D] text-xs focus:outline-none cursor-pointer"
                >
                  {funnelPages.map((p, idx) => (
                    <option key={p.id} value={p.id}>
                      {idx + 1}. {p.name} ({p.slug})
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
        </div>

        {/* Right: Mode-Aware Primary Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {workspaceScreen === 'page' && activePage && (
            <>
              <button
                type="button"
                onClick={() => setWorkspaceScreen('map')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-xs font-semibold text-[#17191D] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Back to Funnel Map</span>
                <span className="lg:hidden">Map</span>
              </button>

              {/* Prompt Studio (AI) vs Block Editor Switcher */}
              <div className="hidden xl:flex items-center rounded-full border border-[#E8E4DC] bg-[#F8F7F4] p-0.5 text-xs shrink-0">
                <button
                  type="button"
                  onClick={() => setStudioMode('prompt_studio')}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-semibold transition-colors cursor-pointer whitespace-nowrap',
                    studioMode === 'prompt_studio'
                      ? 'bg-[#17191D] text-white'
                      : 'text-[#777A80] hover:text-[#17191D]'
                  )}
                >
                  <Wand2 className="w-3.5 h-3.5 text-[#FF9B35]" />
                  <span>Prompt Studio</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStudioMode('blocks');
                    if (activePage.renderEngine === 'prompt_studio') {
                      handleUpdatePageStudioMeta(activePage.id, { renderEngine: 'blocks' });
                    }
                  }}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-semibold transition-colors cursor-pointer whitespace-nowrap',
                    studioMode === 'blocks'
                      ? 'bg-[#17191D] text-white'
                      : 'text-[#777A80] hover:text-[#17191D]'
                  )}
                >
                  <span>Block Editor</span>
                </button>
              </div>

              {studioMode === 'blocks' && (
                <>
                  <button
                    type="button"
                    onClick={() => handleRegeneratePageWithAi(activePage.id, false)}
                    disabled={isGeneratingPageAi}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] disabled:opacity-50 text-xs font-semibold text-[#17191D] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    title="Generate custom page copy & SEO metadata with AI (5 Credits)"
                  >
                    {isGeneratingPageAi ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#17191D]" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-[#FF9B35]" />
                    )}
                    <span>{isGeneratingPageAi ? 'Generating...' : 'AI Generate Page'}</span>
                  </button>

                  {canvasMode === 'view' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCanvasMode('edit');
                        if (!selectedSectionId && currentSections[0]) {
                          setSelectedSectionId(currentSections[0].id);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#17191D] hover:bg-[#262930] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setCanvasMode('view');
                        toast.success('Changes saved — viewing full vertical page.');
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#17191D] hover:bg-[#262930] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#FF9B35]" />
                      <span>Done Editing / View Page</span>
                    </button>
                  )}
                </>
              )}
            </>
          )}

          <button
            type="button"
            onClick={() => setIsTemplatesModalOpen(true)}
            className="hidden md:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-xs font-semibold text-[#17191D] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            title={`Switch between ${PAGE_ARCHITECT_FUNNEL_TEMPLATES.length} Conversion Funnel Templates`}
          >
            <LayoutTemplate className="w-3.5 h-3.5" />
            <span>Templates ({PAGE_ARCHITECT_FUNNEL_TEMPLATES.length})</span>
          </button>

          <button
            type="button"
            onClick={openDestinationLinksModal}
            className={cn(
              'hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0',
              destinationLinks.primaryProvider !== 'internal'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]'
            )}
            title="Configure Destination URL, Paystack or PayPal Checkout Links"
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>
              {destinationLinks.primaryProvider === 'paystack'
                ? 'Paystack Linked'
                : destinationLinks.primaryProvider === 'paypal'
                ? 'PayPal Linked'
                : destinationLinks.primaryProvider === 'paystack_and_paypal'
                ? 'Paystack + PayPal'
                : destinationLinks.primaryProvider === 'custom_url'
                ? 'Destination Linked'
                : 'Paystack / PayPal'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setIsHtmlModalOpen(true)}
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-xs font-semibold text-[#17191D] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Code className="w-3.5 h-3.5" />
            <span>Export HTML</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!user?.uid) {
                toast.info('Please sign in to publish live subdomains or connect custom domains.');
                openAuthModal('signin');
                return;
              }
              setIsPublishModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold transition-opacity cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{livePreviewPath ? 'Live / Domain' : 'Publish / Domain'}</span>
          </button>
        </div>
      </header>

      {/* 2. MAIN WORKSPACE CONTENT */}
      {workspaceScreen === 'map' ? (
        <FunnelMapBoard
          context={directorContext}
          funnelPages={funnelPages}
          pageSectionsMap={pageSectionsMap}
          mapApproved={mapApproved}
          approvedAt={approvedAt}
          activePresetId={activePresetId}
          activeTemplateId={activeTemplateId}
          destinationLinks={destinationLinks}
          isGeneratingAll={isGeneratingAll}
          onSyncContext={handleSyncContext}
          onSelectPreset={handleSelectPreset}
          onApplyTemplate={handleApplyTemplate}
          onOpenDestinationLinks={openDestinationLinksModal}
          onGenerateAllWithAi={handleGenerateAllPagesWithAi}
          onApproveMap={handleApproveMap}
          onUnlockMap={handleUnlockMap}
          onOpenOrGeneratePage={(id) => handleOpenOrGeneratePage(id, true)}
          onOpenPromptStudio={(id) => handleOpenOrGeneratePage(id, true, 'prompt_studio')}
          onRegeneratePage={(id) => handleRegeneratePageWithAi(id, true)}
          onUpdateFunnelPages={(nextPages) => setFunnelPages(nextPages)}
        />
      ) : studioMode === 'prompt_studio' && activePage ? (
        <PromptStudioWorkspace
          activePage={activePage}
          funnelPages={funnelPages}
          context={directorContext}
          destinationLinks={destinationLinks}
          userEmail={user?.email}
          viewport={viewport}
          onChangeViewport={setViewport}
          isSynthesizing={isSynthesizingStudio}
          isRefining={isRefiningStudio}
          canUndo={historyPast.length > 0}
          onUndo={handleUndo}
          onSyncLaunchpadContext={() => setContextVersion((v) => v + 1)}
          onSynthesizePage={handleSynthesizeStudioPage}
          onRefinePage={handleRefineStudioPage}
          onUpdatePageStudioMeta={handleUpdatePageStudioMeta}
          onSwitchToBlocksMode={() => {
            setStudioMode('blocks');
            if (activePage.renderEngine === 'prompt_studio') {
              handleUpdatePageStudioMeta(activePage.id, { renderEngine: 'blocks' });
            }
          }}
          onOpenHtmlModal={() => setIsHtmlModalOpen(true)}
          onNavigateToPage={(id) => handleOpenOrGeneratePage(id, true, 'prompt_studio')}
          livePreviewPath={livePreviewPath}
          subdomainSlug={subdomainSlug}
          customDomain={customDomain}
          isCustomDomainVerified={isCustomDomainVerified}
        />
      ) : (
        <div className="flex-1 min-h-0 flex overflow-hidden bg-[#F8F7F4]">
          {/* LEFT SIDEBAR: Visible in Edit Mode */}
          {canvasMode === 'edit' && (
            <aside
              className={cn(
                'border-r border-[#E8E4DC] bg-white flex flex-col shrink-0 transition-all duration-200',
                isLeftCollapsed ? 'w-11' : 'w-64'
              )}
            >
              <div className="h-11 border-b border-[#E8E4DC] px-3 flex items-center justify-between text-xs shrink-0">
                {!isLeftCollapsed && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setLeftTab('layers')}
                      className={cn(
                        'px-2.5 py-1 rounded-full font-semibold transition-colors cursor-pointer whitespace-nowrap',
                        leftTab === 'layers'
                          ? 'bg-[#17191D] text-white'
                          : 'text-[#777A80] hover:text-[#17191D]'
                      )}
                    >
                      Blocks ({currentSections.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setLeftTab('pages')}
                      className={cn(
                        'px-2.5 py-1 rounded-full font-semibold transition-colors cursor-pointer whitespace-nowrap',
                        leftTab === 'pages'
                          ? 'bg-[#17191D] text-white'
                          : 'text-[#777A80] hover:text-[#17191D]'
                      )}
                    >
                      Pages ({funnelPages.length})
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setIsLeftCollapsed((v) => !v)}
                  className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer"
                  title="Toggle Left Panel"
                >
                  {isLeftCollapsed ? (
                    <PanelLeftOpen className="w-4 h-4" />
                  ) : (
                    <PanelLeftClose className="w-4 h-4" />
                  )}
                </button>
              </div>

              {!isLeftCollapsed && (
                <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
                  {leftTab === 'layers' && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <span>Vertical Section Stack</span>
                        <button
                          type="button"
                          onClick={() => setIsAddSectionModalOpen(true)}
                          className="p-1 rounded hover:bg-slate-100 text-slate-700 cursor-pointer"
                          title="Add Section Block"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="space-y-1">
                        {currentSections.map((sec, idx) => {
                          const visibleIdx = visibleSections.findIndex((v) => v.id === sec.id);
                          return (
                            <div
                              key={sec.id}
                              onClick={() => setSelectedSectionId(sec.id)}
                                className={cn(
                                'flex items-center justify-between gap-1 px-2.5 py-2 rounded-2xl border text-xs cursor-pointer transition-colors',
                                selectedSectionId === sec.id
                                  ? 'border-[#17191D] bg-[#F8F7F4] text-[#17191D] font-bold'
                                  : 'border-[#E8E4DC] bg-white text-[#52545A] hover:bg-[#F8F7F4]'
                              )}
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-mono text-[10px] text-[#777A80] tabular-nums">
                                  {String(idx + 1).padStart(2, '0')}
                                </span>
                                <span className="truncate">{sec.name}</span>
                              </div>
                              <div
                                className="flex items-center gap-0.5 shrink-0"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {visibleIdx >= 0 && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleMoveSection(visibleIdx, -1)}
                                      disabled={visibleIdx === 0}
                                      title="Move Up"
                                      className="p-0.5 rounded hover:bg-[#E8E4DC] text-[#777A80] disabled:opacity-25 cursor-pointer"
                                    >
                                      <ArrowUp className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleMoveSection(visibleIdx, 1)}
                                      disabled={visibleIdx === visibleSections.length - 1}
                                      title="Move Down"
                                      className="p-0.5 rounded hover:bg-[#E8E4DC] text-[#777A80] disabled:opacity-25 cursor-pointer"
                                    >
                                      <ArrowDown className="w-3 h-3" />
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => toggleSectionVisibility(sec.id, e)}
                                  title="Toggle Visibility"
                                  className="p-0.5 rounded hover:bg-[#E8E4DC] text-[#777A80] cursor-pointer"
                                >
                                  <Eye
                                    className={cn(
                                      'w-3 h-3',
                                      sec.visible === false && 'text-slate-300'
                                    )}
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => toggleSectionLock(sec.id, e)}
                                  title="Toggle Lock"
                                  className="p-0.5 rounded hover:bg-[#E8E4DC] text-[#777A80] cursor-pointer"
                                >
                                  {sec.locked ? (
                                    <Lock className="w-3 h-3 text-[#FF9B35]" />
                                  ) : (
                                    <Unlock className="w-3 h-3" />
                                  )}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => setIsAddSectionModalOpen(true)}
                        className="w-full mt-2 py-2 rounded-full border border-dashed border-[#E8E4DC] hover:border-[#17191D] text-xs font-semibold text-[#17191D] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Section Block</span>
                      </button>
                    </div>
                  )}

                  {leftTab === 'pages' && (
                    <div className="space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#777A80]">
                        Approved Funnel Pages
                      </div>
                      <div className="space-y-1.5">
                        {funnelPages.map((page, idx) => (
                          <button
                            key={page.id}
                            type="button"
                            onClick={() => handleOpenOrGeneratePage(page.id, false)}
                            className={cn(
                              'w-full flex items-center justify-between p-2.5 rounded-2xl border text-left text-xs cursor-pointer transition-colors',
                              activePageId === page.id
                                ? 'border-[#17191D] bg-[#F8F7F4] text-[#17191D] font-bold'
                                : 'border-[#E8E4DC] bg-white text-[#52545A] hover:bg-[#F8F7F4]'
                            )}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <FileText className="w-3.5 h-3.5 text-[#777A80] shrink-0" />
                              <span className="truncate">
                                {idx + 1}. {page.name}
                              </span>
                            </div>
                            <span className="text-[10px] font-mono text-[#777A80] shrink-0">
                              {page.slug}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </aside>
          )}

          {/* CENTER VERTICAL SCROLL CANVAS */}
          <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#F8F7F4] overflow-hidden">
            {/* Responsive Viewport, History, Theme, SEO & Leads Sub-Toolbar */}
            <div className="h-12 border-b border-[#E8E4DC] bg-white px-4 flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
              <div className="flex items-center gap-2 shrink-0">
                {/* Desktop / Tablet / Mobile Switcher */}
                <div className="flex items-center rounded-full border border-[#E8E4DC] bg-[#F8F7F4] p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewport('desktop')}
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
                    onClick={() => setViewport('tablet')}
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
                    onClick={() => setViewport('mobile')}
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

                {/* Undo / Redo */}
                <div className="flex items-center rounded-full border border-[#E8E4DC] bg-[#F8F7F4] p-0.5">
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={historyPast.length === 0}
                    title="Undo (Ctrl/Cmd + Z)"
                    className="p-1.5 rounded-full text-[#17191D] hover:bg-white disabled:opacity-30 cursor-pointer"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleRedo}
                    disabled={historyFuture.length === 0}
                    title="Redo (Ctrl/Cmd + Shift + Z)"
                    className="p-1.5 rounded-full text-[#17191D] hover:bg-white disabled:opacity-30 cursor-pointer"
                  >
                    <Redo2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* 1-Click Theme & Font Switcher */}
                <div className="hidden lg:flex items-center gap-1.5 rounded-full border border-[#E8E4DC] bg-[#F8F7F4] px-3 py-1 text-xs">
                  <Palette className="w-3.5 h-3.5 text-[#FF9B35] shrink-0" />
                  <select
                    value={selectedThemeId}
                    onChange={(e) => {
                      if (e.target.value) handleApplyThemePreset(e.target.value);
                    }}
                    className="bg-transparent font-semibold text-[#17191D] text-xs focus:outline-none cursor-pointer"
                    title="Switch Page Theme & Typography"
                  >
                    <option value="">Theme Preset...</option>
                    {PAGE_THEME_PRESETS.map((theme) => (
                      <option key={theme.id} value={theme.id}>
                        {theme.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsSeoModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-xs font-semibold text-[#17191D] cursor-pointer whitespace-nowrap"
                  title="Page SEO, GA4 / Meta Pixel & Lead Webhook"
                >
                  <Settings2 className="w-3.5 h-3.5" />
                  <span>SEO & Webhook</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenLeadsModal}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-xs font-semibold text-[#17191D] cursor-pointer whitespace-nowrap"
                  title="Inspect Leads Captured From Hosted Pages"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Leads</span>
                </button>

                {canvasMode === 'edit' && (
                  <button
                    type="button"
                    onClick={() => setIsAddSectionModalOpen(true)}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-xs font-semibold text-[#17191D] cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Block</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setStudioMode('prompt_studio')}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#FF9B35]/60 bg-[#FFF7ED] hover:bg-[#FFEDD5] text-xs font-bold text-[#17191D] cursor-pointer whitespace-nowrap"
                  title="Open Lovable-Style AI Prompt Studio & 6 Design Archetypes"
                >
                  <Wand2 className="w-3.5 h-3.5 text-[#FF9B35]" />
                  <span>Prompt Studio</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPreviewViewMode('single');
                    setIsFullscreenPreview(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-xs font-semibold text-[#17191D] cursor-pointer whitespace-nowrap"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>All Pages</span>
                </button>
              </div>
            </div>

            {/* Unconstrained Smooth Vertical Scroll Container */}
            <div
              ref={canvasScrollRef}
              className="flex-1 min-h-0 overflow-y-auto scroll-smooth p-6 sm:p-8 flex flex-col items-center bg-[#F8F7F4] bg-[radial-gradient(#E8E4DC_1px,transparent_1px)] [background-size:20px_20px]"
            >
              <div
                style={{
                  width:
                    viewport === 'desktop'
                      ? '100%'
                      : viewport === 'tablet'
                      ? '810px'
                      : '390px',
                  maxWidth: '1200px',
                  backgroundColor: visibleSections[0]?.bgColor || '#06080F',
                }}
                className="shrink-0 rounded-2xl border border-[#E8E4DC] shadow-2xl overflow-x-hidden transition-[width] duration-200"
              >
                {/* Browser Frame Address Bar */}
                <div className="h-8 bg-[#0B0F1A] border-b border-slate-800 px-3.5 flex items-center justify-between text-[11px] text-slate-400 select-none">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-full bg-slate-700" />
                    <div className="w-2.5 h-2.5 rounded-full bg-slate-700" />
                    <div className="w-2.5 h-2.5 rounded-full bg-slate-700" />
                  </div>
                  <div className="font-mono text-[10px] text-slate-300 truncate px-2 flex items-center gap-2">
                    {livePreviewPath ? (
                      <a
                        href={`${livePreviewPath}${activePage?.slug && activePage.slug !== '/' ? activePage.slug : ''}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-400 hover:underline truncate"
                        title="Open hosted live site"
                      >
                        {isCustomDomainVerified && customDomain
                          ? `https://${customDomain}${activePage?.slug || '/'}`
                          : `/site/${subdomainSlug}${activePage?.slug && activePage.slug !== '/' ? activePage.slug : ''}`}
                      </a>
                    ) : (
                      <span className="truncate">
                        https://{subdomainSlug}.novacontent.site{activePage?.slug || '/'}
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-[10px] text-slate-500 tabular-nums shrink-0">
                    {viewport === 'desktop' ? '1200px' : viewport === 'tablet' ? '810px' : '390px'}
                  </div>
                </div>

                {/* Vertical Stack of All Visible Sections (Header -> Footer) */}
                <div className="w-full">
                  {visibleSections.map((sec, visibleIdx) => (
                    <CanvasSectionRenderer
                      key={sec.id}
                      section={sec}
                      index={visibleIdx}
                      totalCount={visibleSections.length}
                      context={directorContext}
                      funnelPages={funnelPages}
                      activePageId={activePageId}
                      animationReplayKey={animationReplayKey}
                      isEditMode={canvasMode === 'edit'}
                      isSelected={selectedSectionId === sec.id}
                      isDraggingThis={draggedSectionIdx === visibleIdx}
                      dropIndicator={
                        dropTarget?.index === visibleIdx ? dropTarget.position : null
                      }
                      onSelectSection={(id) => {
                        setSelectedSectionId(id);
                        setRightTab('style');
                      }}
                      onUpdateSectionField={updateSectionProp}
                      onMoveSection={handleMoveSection}
                      onDragStartSection={handleDragStartSection}
                      onDragOverSection={handleDragOverSection}
                      onDropOnSection={handleDropOnSection}
                      onDragEndSection={handleDragEndSection}
                      onDuplicateSection={handleDuplicateSection}
                      onDeleteSection={handleDeleteSection}
                      onAskNovaSection={(id) => {
                        setSelectedSectionId(id);
                        setIsAiCopilotOpen(true);
                      }}
                      onNavigateToPage={(targetPageId) =>
                        handleOpenOrGeneratePage(targetPageId, canvasMode === 'view')
                      }
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT SIDEBAR: Block Inspector & AI Regeneration (Visible in Edit Mode) */}
          {canvasMode === 'edit' && (
            <aside
              className={cn(
                'border-l border-[#E8E4DC] bg-white flex flex-col shrink-0 transition-all duration-200',
                isRightCollapsed ? 'w-11' : 'w-80'
              )}
            >
              <div className="h-11 border-b border-[#E8E4DC] px-3 flex items-center justify-between text-xs shrink-0">
                {!isRightCollapsed && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setRightTab('style')}
                      className={cn(
                        'px-2.5 py-1 rounded-full font-semibold transition-colors cursor-pointer whitespace-nowrap',
                        rightTab === 'style'
                          ? 'bg-[#17191D] text-white'
                          : 'text-[#777A80] hover:text-[#17191D]'
                      )}
                    >
                      Block Inspector
                    </button>
                    <button
                      type="button"
                      onClick={() => setRightTab('agent')}
                      className={cn(
                        'px-2.5 py-1 rounded-full font-semibold transition-colors cursor-pointer whitespace-nowrap',
                        rightTab === 'agent'
                          ? 'bg-[#17191D] text-white'
                          : 'text-[#777A80] hover:text-[#17191D]'
                      )}
                    >
                      AI Regeneration
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setIsRightCollapsed((v) => !v)}
                  className="p-1 rounded-full hover:bg-[#F2EFE9] text-[#777A80] hover:text-[#17191D] cursor-pointer"
                  title="Toggle Right Inspector"
                >
                  {isRightCollapsed ? (
                    <PanelRightOpen className="w-4 h-4" />
                  ) : (
                    <PanelRightClose className="w-4 h-4" />
                  )}
                </button>
              </div>

              {!isRightCollapsed && (
                <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
                  {rightTab === 'style' && activeSection && (
                    <BlockInspectorPanel
                      section={activeSection}
                      context={directorContext}
                      funnelPages={funnelPages}
                      onUpdateField={updateSectionProp}
                      onUpdateFields={updateSectionProps}
                      onApplyStyleToAllSections={handleApplyStyleToAllSections}
                      onReplayAnimation={() => setAnimationReplayKey((k) => k + 1)}
                      isRegeneratingBlock={isRegeneratingBlock}
                      onRegenerateBlock={(customPrompt) => {
                        handleRegenerateSingleBlockWithAi(activeSection, customPrompt);
                      }}
                      onAddItem={handleAddItemToActiveSection}
                      onDeleteItem={handleDeleteItemFromActiveSection}
                    />
                  )}

                  {rightTab === 'agent' && (
                    <div className="flex flex-col h-full space-y-3">
                      <div className="p-3 rounded-2xl border border-[#E8E4DC] bg-[#F8F7F4] text-[11px] text-[#777A80]">
                        Active Block:{' '}
                        <span className="font-bold text-[#17191D]">
                          {activeSection?.name || 'None'}
                        </span>
                      </div>

                      <div className="flex-1 space-y-2 overflow-y-auto pr-1">
                        {aiChatMessages.map((msg, idx) => (
                          <div
                            key={idx}
                            className={cn(
                              'p-3 rounded-2xl text-xs leading-relaxed max-w-[92%]',
                              msg.role === 'user'
                                ? 'ml-auto bg-[#17191D] text-white'
                                : 'mr-auto bg-[#F8F7F4] text-[#17191D] border border-[#E8E4DC]'
                            )}
                          >
                            {msg.content}
                          </div>
                        ))}
                        {isChatSending && (
                          <div className="mr-auto p-2.5 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] text-xs text-[#777A80] flex items-center gap-2">
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FF9B35]" />
                            <span>Drafting block update...</span>
                          </div>
                        )}
                      </div>

                      <div className="relative pt-2 border-t border-[#E8E4DC]">
                        <textarea
                          rows={2}
                          placeholder={`Instruct AI to refine "${activeSection?.name || 'this block'}" (1 Credit)...`}
                          value={chatInput}
                          onChange={(e) => setChatInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              handleSendChat();
                            }
                          }}
                          disabled={isChatSending}
                          className="w-full p-2.5 pr-10 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] text-[#17191D] text-xs focus:outline-none focus:border-[#FF9B35] resize-none disabled:opacity-60"
                        />
                        <button
                          type="button"
                          onClick={handleSendChat}
                          disabled={!chatInput.trim() || isChatSending}
                          className="absolute right-2.5 bottom-3.5 p-1.5 rounded-full bg-[#17191D] hover:bg-[#262930] disabled:opacity-40 text-white transition-colors cursor-pointer"
                        >
                          {isChatSending ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </aside>
          )}
        </div>
      )}

      {/* FULL MULTI-PAGE PREVIEW / GRID MODAL */}
      {isFullscreenPreview && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[#F8F7F4]">
          <div className="h-16 border-b border-[#E8E4DC] bg-white px-6 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <span className="font-extrabold text-xs tracking-wider text-[#17191D]">
                FUNNEL PREVIEW
              </span>
              <span className="text-[#E8E4DC]">·</span>
              {livePreviewPath ? (
                <a
                  href={livePreviewPath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-xs text-emerald-700 hover:underline"
                >
                  {isCustomDomainVerified && customDomain
                    ? `https://${customDomain}`
                    : `${livePreviewPath} (${subdomainSlug}.novacontent.site)`}
                </a>
              ) : (
                <span className="font-mono text-xs text-[#777A80]">
                  https://{subdomainSlug}.novacontent.site
                </span>
              )}
            </div>

            <div className="flex items-center gap-1 rounded-full border border-[#E8E4DC] bg-[#F8F7F4] p-1">
              {funnelPages.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    handleOpenOrGeneratePage(p.id, true);
                    setPreviewViewMode('single');
                  }}
                  className={cn(
                    'px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap',
                    activePageId === p.id && previewViewMode === 'single'
                      ? 'bg-[#17191D] text-white'
                      : 'text-[#777A80] hover:text-[#17191D]'
                  )}
                >
                  {p.name}
                </button>
              ))}
              <button
                type="button"
                onClick={() =>
                  setPreviewViewMode(previewViewMode === 'grid' ? 'single' : 'grid')
                }
                className={cn(
                  'px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap',
                  previewViewMode === 'grid'
                    ? 'bg-[#17191D] text-white'
                    : 'text-[#777A80] hover:text-[#17191D]'
                )}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>All Pages Grid</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsFullscreenPreview(false)}
              className="p-2 rounded-full text-[#777A80] hover:text-[#17191D] hover:bg-[#F2EFE9] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-6 sm:p-8 flex flex-col items-center bg-[#F8F7F4]">
            {previewViewMode === 'single' ? (
              activePage?.renderEngine === 'prompt_studio' && activePage?.customHtml?.trim() ? (
                <div
                  style={{
                    width:
                      viewport === 'desktop'
                        ? '100%'
                        : viewport === 'tablet'
                        ? '810px'
                        : '390px',
                    maxWidth: '1200px',
                  }}
                  className="shrink-0 flex-1 min-h-[720px] rounded-2xl border border-slate-200 shadow-2xl overflow-hidden bg-white"
                >
                  <iframe
                    title={`${activePage.name} Fullscreen Preview`}
                    srcDoc={activePage.customHtml}
                    sandbox="allow-scripts allow-forms allow-popups"
                    className="w-full h-full min-h-[720px] border-0"
                  />
                </div>
              ) : (
                <div
                  style={{
                    width:
                      viewport === 'desktop'
                        ? '100%'
                        : viewport === 'tablet'
                        ? '810px'
                        : '390px',
                    maxWidth: '1200px',
                    backgroundColor: visibleSections[0]?.bgColor || '#06080F',
                  }}
                  className="shrink-0 rounded-2xl border border-slate-200 shadow-2xl overflow-x-hidden"
                >
                  {visibleSections.map((sec, idx) => (
                    <CanvasSectionRenderer
                      key={sec.id}
                      section={sec}
                      index={idx}
                      totalCount={visibleSections.length}
                      context={directorContext}
                      funnelPages={funnelPages}
                      activePageId={activePageId}
                      isEditMode={false}
                      isSelected={false}
                      isDraggingThis={false}
                      dropIndicator={null}
                      onSelectSection={() => {}}
                      onUpdateSectionField={() => {}}
                      onMoveSection={() => {}}
                      onDragStartSection={() => {}}
                      onDragOverSection={() => {}}
                      onDropOnSection={() => {}}
                      onDragEndSection={() => {}}
                      onDuplicateSection={() => {}}
                      onDeleteSection={() => {}}
                      onAskNovaSection={() => {}}
                      onNavigateToPage={(targetPageId) =>
                        handleOpenOrGeneratePage(targetPageId, true)
                      }
                    />
                  ))}
                </div>
              )
            ) : (
              <div className="w-full max-w-6xl space-y-6">
                <div className="text-center space-y-1">
                  <h3 className="text-xl font-black text-[#17191D]">
                    All Mapped Funnel Pages
                  </h3>
                  <p className="text-xs text-[#777A80]">
                    Inspect planned or generated sections across every step.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {funnelPages.map((p, idx) => {
                    const secs = getSectionsForExport(p.id);
                    return (
                      <div
                        key={p.id}
                        className="bg-white border border-[#E8E4DC] rounded-3xl overflow-hidden flex flex-col justify-between shadow-xs"
                      >
                        <div className="p-4 border-b border-[#E8E4DC] flex items-center justify-between">
                          <div>
                            <div className="font-bold text-xs text-[#17191D]">
                              {idx + 1}. {p.name}
                            </div>
                            <div className="text-[11px] font-mono text-[#777A80]">{p.slug}</div>
                          </div>
                          <span className="text-[11px] font-mono text-[#777A80]">
                            {secs.length} blocks
                          </span>
                        </div>
                        <div className="p-4 space-y-1.5 max-h-52 overflow-y-auto">
                          {secs.map((s) => (
                            <div
                              key={s.id}
                              className="p-2.5 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] text-[11px] text-[#52545A] truncate"
                            >
                              <span className="font-bold text-[#17191D]">{s.name}: </span>
                              <span>{s.headline}</span>
                            </div>
                          ))}
                        </div>
                        <div className="p-3 border-t border-[#E8E4DC] bg-[#F8F7F4] flex justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              handleOpenOrGeneratePage(p.id, true);
                              setIsFullscreenPreview(false);
                            }}
                            className="px-4 py-1.5 rounded-full bg-[#17191D] hover:bg-[#262930] text-white text-xs font-bold cursor-pointer"
                          >
                            Open Page View
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* STANDALONE HTML5 EXPORT MODAL */}
      {isHtmlModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-4xl max-h-[90vh] rounded-3xl bg-white border border-[#E8E4DC] shadow-2xl flex flex-col overflow-hidden">
            <div className="h-14 border-b border-[#E8E4DC] px-6 flex items-center justify-between bg-white">
              <div className="flex items-center gap-2">
                <Code className="w-5 h-5 text-[#FF9B35]" />
                <h3 className="font-bold text-sm text-[#17191D]">
                  Standalone HTML5 Code Export
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsHtmlModalOpen(false)}
                className="p-1.5 rounded-full text-[#777A80] hover:text-[#17191D] hover:bg-[#F2EFE9] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-3 border-b border-[#E8E4DC] bg-[#F8F7F4] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-1.5 overflow-x-auto">
                {funnelPages.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedHtmlPageId(p.id)}
                    className={cn(
                      'px-3.5 py-1.5 rounded-full text-xs font-mono transition-colors cursor-pointer whitespace-nowrap',
                      selectedHtmlPageId === p.id
                        ? 'bg-[#17191D] text-white font-bold'
                        : 'bg-white border border-[#E8E4DC] text-[#52545A] hover:text-[#17191D]'
                    )}
                  >
                    {p.slug === '/' ? 'index.html' : `${p.id}.html`}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const p =
                      funnelPages.find((page) => page.id === selectedHtmlPageId) ||
                      funnelPages[0];
                    const html = getPageExportHtml(p);
                    navigator.clipboard.writeText(html);
                    toast.success('HTML code copied to clipboard');
                  }}
                  className="px-3.5 py-1.5 rounded-full border border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D] font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy HTML</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadHtmlFile(selectedHtmlPageId)}
                  className="px-4 py-1.5 rounded-full bg-[#17191D] hover:bg-[#262930] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download .html</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadAllPagesBundle}
                  className="px-4 py-1.5 rounded-full border border-[#17191D] bg-white hover:bg-[#F2EFE9] text-[#17191D] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download All ({funnelPages.length})</span>
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-auto p-4 bg-[#17191D] font-mono text-[11px] text-emerald-400 leading-relaxed">
              <pre className="whitespace-pre">
                {getPageExportHtml(
                  funnelPages.find((p) => p.id === selectedHtmlPageId) || funnelPages[0]
                )}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* DOMAIN & PUBLISHING MODAL */}
      <DomainDeploymentModal
        isOpen={isPublishModalOpen}
        onClose={() => setIsPublishModalOpen(false)}
        projectId={directorContext.projectId}
        businessName={brandTitle}
        defaultSubdomainSlug={subdomainSlug || defaultSubdomain}
        targetType="page_architect"
        webhookUrl={webhookUrl}
        getPagesPayload={() =>
          compilePageArchitectPages({
            funnelPages,
            pageSectionsMap,
            fallbackSectionsResolver: (step) =>
              applyDestinationLinksToSectionsMap(
                { [step.id]: generatePageSectionsForStep(step, funnelPages, directorContext) },
                destinationLinks
              )[step.id],
            brandTitle,
          })
        }
        onPublished={(res) => {
          setSubdomainSlug(res.subdomainSlug);
          setLivePreviewPath(res.livePreviewPath);
          if (res.customDomain) setCustomDomain(res.customDomain);
          if (res.isCustomVerified !== undefined) {
            setIsCustomDomainVerified(res.isCustomVerified);
          }
          safeStorage.setItem(
            `novacontent_domains_${user?.uid || 'default'}`,
            JSON.stringify({
              subdomainSlug: res.subdomainSlug,
              customDomain: res.customDomain || customDomain,
              isCustomDomainVerified:
                res.isCustomVerified ?? isCustomDomainVerified,
              livePreviewPath: res.livePreviewPath,
              updatedAt: new Date().toISOString(),
            })
          );
        }}
      />

      {/* ADD SECTION BLOCK MODAL */}
      {isAddSectionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl bg-white border border-[#E8E4DC] shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8E4DC] pb-3">
              <div className="flex items-center gap-2">
                <Plus className="w-5 h-5 text-[#FF9B35]" />
                <h3 className="font-bold text-sm text-[#17191D]">
                  Add Section to {activePage?.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddSectionModalOpen(false)}
                className="p-1.5 rounded-full text-[#777A80] hover:text-[#17191D] hover:bg-[#F2EFE9] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {SECTION_TYPE_CATALOG.map((item) => (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => handleAddSection(item.type)}
                  className="p-3.5 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] hover:border-[#17191D] text-left space-y-1 transition-colors cursor-pointer"
                >
                  <div className="font-bold text-[#17191D]">{item.label}</div>
                  <div className="text-[11px] text-[#777A80] leading-snug">{item.description}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* AI BLOCK REGENERATION MODAL */}
      {isAiCopilotOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl bg-white border border-[#E8E4DC] shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8E4DC] pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#FF9B35]" />
                <h3 className="font-bold text-sm text-[#17191D]">
                  AI Rewrite "{activeSection?.name}" Block
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAiCopilotOpen(false)}
                className="p-1.5 rounded-full text-[#777A80] hover:text-[#17191D] hover:bg-[#F2EFE9] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#777A80]">
              Grounded in {directorContext.businessName} · {directorContext.coreOffer}
            </p>
            <textarea
              rows={3}
              placeholder="E.g. Emphasize the 30-day guarantee, focus on the primary pain point, or sharpen the urgency..."
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              className="w-full p-3 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] text-[#17191D] text-xs focus:outline-none focus:border-[#FF9B35] resize-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsAiCopilotOpen(false)}
                className="px-4 py-2 rounded-full text-xs font-semibold text-[#777A80] hover:text-[#17191D] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyAiCopilot}
                disabled={isRegeneratingBlock || !aiPrompt.trim()}
                className="px-5 py-2 rounded-full text-xs font-bold text-white bg-nc-gradient hover:opacity-95 disabled:opacity-50 cursor-pointer inline-flex items-center gap-1.5 shadow-xs"
              >
                {isRegeneratingBlock && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isRegeneratingBlock ? 'Rewriting...' : 'Rewrite with AI (2 Credits)'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SEO, PIXELS & LEAD WEBHOOK MODAL */}
      {isSeoModalOpen && activePage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl bg-white border border-[#E8E4DC] shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8E4DC] pb-3">
              <div className="flex items-center gap-2">
                <Settings2 className="w-5 h-5 text-[#FF9B35]" />
                <div>
                  <h3 className="font-bold text-sm text-[#17191D]">
                    SEO, Tracking &amp; Lead Webhook
                  </h3>
                  <p className="text-[11px] text-[#777A80]">
                    Active Page: {activePage.name} ({activePage.slug})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsSeoModalOpen(false)}
                className="p-1.5 rounded-full text-[#777A80] hover:text-[#17191D] hover:bg-[#F2EFE9] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-[#17191D] mb-1">
                  SEO Title Tag
                </label>
                <input
                  type="text"
                  maxLength={140}
                  value={activePage.seoTitle || ''}
                  onChange={(e) => handleUpdateActivePageSeo('seoTitle', e.target.value)}
                  placeholder={`${activePage.name} — ${brandTitle}`}
                  className="w-full px-3 py-2 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] text-[#17191D] focus:outline-none focus:border-[#FF9B35]"
                />
              </div>

              <div>
                <label className="block font-bold text-[#17191D] mb-1">
                  Meta Description
                </label>
                <textarea
                  rows={2}
                  maxLength={240}
                  value={activePage.seoDescription || ''}
                  onChange={(e) => handleUpdateActivePageSeo('seoDescription', e.target.value)}
                  placeholder={activePage.goal}
                  className="w-full px-3 py-2 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] text-[#17191D] focus:outline-none focus:border-[#FF9B35] resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#17191D] mb-1">
                    Google Analytics 4 ID
                  </label>
                  <input
                    type="text"
                    value={activePage.ga4Id || ''}
                    onChange={(e) => handleUpdateActivePageSeo('ga4Id', e.target.value.trim())}
                    placeholder="G-XXXXXXXXXX"
                    className="w-full px-3 py-2 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] font-mono text-[#17191D] focus:outline-none focus:border-[#FF9B35]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#17191D] mb-1">
                    Meta Pixel ID
                  </label>
                  <input
                    type="text"
                    value={activePage.metaPixelId || ''}
                    onChange={(e) =>
                      handleUpdateActivePageSeo('metaPixelId', e.target.value.replace(/\D/g, ''))
                    }
                    placeholder="123456789012345"
                    className="w-full px-3 py-2 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] font-mono text-[#17191D] focus:outline-none focus:border-[#FF9B35]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-[#17191D] mb-1">
                  CRM / Zapier HTTPS Webhook URL (Funnel-wide)
                </label>
                <input
                  type="url"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value.trim())}
                  placeholder="https://hooks.zapier.com/hooks/catch/..."
                  className="w-full px-3 py-2 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] font-mono text-[#17191D] focus:outline-none focus:border-[#FF9B35]"
                />
                <p className="text-[11px] text-[#777A80] mt-1">
                  Public HTTPS endpoint notified automatically whenever a visitor submits an opt-in or checkout form on your published subdomain or custom domain. Re-publish to apply webhook updates live.
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-[#E8E4DC]">
              <button
                type="button"
                onClick={() => {
                  if (webhookUrl && !webhookUrl.startsWith('https://')) {
                    toast.error('Webhook URL must use HTTPS (e.g. https://hooks.zapier.com/...).');
                    return;
                  }
                  setIsSeoModalOpen(false);
                  toast.success('Updated SEO, tracking & webhook configuration.');
                }}
                className="px-5 py-2 rounded-full text-xs font-bold text-white bg-[#17191D] hover:bg-[#262930] cursor-pointer"
              >
                Save Settings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CAPTURED LEADS MODAL */}
      {isLeadsModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-3xl max-h-[85vh] rounded-3xl bg-white border border-[#E8E4DC] shadow-2xl flex flex-col overflow-hidden">
            <div className="h-14 border-b border-[#E8E4DC] px-6 flex items-center justify-between bg-white shrink-0">
              <div className="flex items-center gap-2.5">
                <Users className="w-5 h-5 text-[#FF9B35]" />
                <div>
                  <h3 className="font-bold text-sm text-[#17191D]">
                    Captured Funnel Leads
                  </h3>
                  <p className="text-[11px] text-[#777A80] font-mono tabular-nums">
                    {siteLeads.length} submission{siteLeads.length === 1 ? '' : 's'} stored for {brandTitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsLeadsModalOpen(false)}
                className="p-1.5 rounded-full text-[#777A80] hover:text-[#17191D] hover:bg-[#F2EFE9] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-6">
              {isLoadingLeads ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs text-[#777A80]">
                  <Loader2 className="w-4 h-4 animate-spin text-[#FF9B35]" />
                  <span>Loading captured leads...</span>
                </div>
              ) : siteLeads.length === 0 ? (
                <div className="py-12 text-center space-y-2 border border-dashed border-[#E8E4DC] rounded-3xl bg-[#F8F7F4]">
                  <p className="text-sm font-bold text-[#17191D]">No leads captured yet</p>
                  <p className="text-xs text-[#777A80] max-w-md mx-auto">
                    Publish your funnel via "Publish / Domain". Submissions from any live opt-in or checkout form automatically appear here and forward to your HTTPS webhook if configured.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {siteLeads.map((lead) => (
                    <div
                      key={lead.id}
                      className="p-4 rounded-2xl border border-[#E8E4DC] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-xs text-[#17191D]">
                            {lead.name || 'Unnamed Visitor'}
                          </span>
                          <span className="text-xs font-mono text-[#52545A]">
                            {lead.email}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#777A80] font-mono flex items-center gap-2 flex-wrap tabular-nums">
                          <span>Page: {lead.pagePath || '/'}</span>
                          <span>·</span>
                          <span>Host: {lead.sourceHost || lead.subdomainSlug}</span>
                          <span>·</span>
                          <span>{new Date(lead.createdAt).toLocaleString()}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteCapturedLead(lead.id)}
                        disabled={deletingLeadId === lead.id}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#E8E4DC] hover:border-red-300 hover:bg-red-50 text-xs font-semibold text-[#52545A] hover:text-red-700 disabled:opacity-50 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* 5 WEBINAR & PRODUCT SALES TEMPLATES QUICK SWITCHER MODAL */}
      {isTemplatesModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-5xl max-h-[90vh] rounded-3xl bg-white border border-[#E8E4DC] shadow-2xl flex flex-col overflow-hidden">
            <div className="h-14 border-b border-[#E8E4DC] px-6 flex items-center justify-between bg-white shrink-0">
              <div className="flex items-center gap-2.5">
                <LayoutTemplate className="w-5 h-5 text-[#FF9B35]" />
                <div>
                  <h3 className="font-bold text-sm text-[#17191D]">
                    Funnel Templates Gallery ({PAGE_ARCHITECT_FUNNEL_TEMPLATES.length} Conversion Architectures)
                  </h3>
                  <p className="text-[11px] text-[#777A80]">
                    Select any multi-page architecture with pre-wired registration, diagnostic audit, tripwire, challenge, replay, or offer checkout flows
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsTemplatesModalOpen(false)}
                className="p-1.5 rounded-full text-[#777A80] hover:text-[#17191D] hover:bg-[#F2EFE9] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-6 bg-[#F8F7F4]">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {PAGE_ARCHITECT_FUNNEL_TEMPLATES.map((tpl) => {
                  const isCurrent = activeTemplateId === tpl.id;
                  return (
                    <div
                      key={tpl.id}
                      className={cn(
                        'rounded-3xl border bg-white overflow-hidden flex flex-col justify-between transition-all',
                        isCurrent
                          ? 'border-[#17191D] ring-2 ring-[#17191D]/10 shadow-md'
                          : 'border-[#E8E4DC] hover:border-[#17191D]/40 shadow-xs'
                      )}
                    >
                      <div>
                        <div className="aspect-video w-full overflow-hidden bg-[#17191D] relative">
                          <img
                            src={tpl.previewImage}
                            alt={tpl.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
                          <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 text-white">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-200">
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

                        <div className="p-4 space-y-2">
                          <h4 className="font-extrabold text-sm text-[#17191D]">{tpl.name}</h4>
                          <p className="text-[11px] text-[#777A80] leading-relaxed">
                            {tpl.description}
                          </p>
                          <div className="pt-1 text-[10px] font-mono text-[#777A80] leading-relaxed">
                            {tpl.pageFlow.map((step) => step.label).join(' → ')}
                          </div>
                        </div>
                      </div>

                      <div className="p-4 pt-2 border-t border-[#E8E4DC] flex items-center justify-between gap-2 bg-white">
                        <span className="text-[11px] font-mono text-[#777A80]">
                          {tpl.pageFlow.length} pages
                        </span>
                        <button
                          type="button"
                          onClick={() => handleApplyTemplate(tpl.id)}
                          className={cn(
                            'px-4 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer whitespace-nowrap',
                            isCurrent
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'bg-[#17191D] text-white hover:bg-[#262930]'
                          )}
                        >
                          {isCurrent ? 'Re-Apply Template' : 'Use Template'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DESTINATION LINK, PAYSTACK & PAYPAL ROUTING MODAL */}
      {isDestinationLinksModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-3xl bg-white border border-[#E8E4DC] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <div className="h-14 border-b border-[#E8E4DC] px-6 flex items-center justify-between bg-white shrink-0">
              <div className="flex items-center gap-2.5">
                <CreditCard className="w-5 h-5 text-[#FF9B35]" />
                <div>
                  <h3 className="font-bold text-sm text-[#17191D]">
                    Checkout &amp; Destination Links (Paystack · PayPal · Custom URL)
                  </h3>
                  <p className="text-[11px] text-[#777A80]">
                    Connect your external payment gateway or booking link across product offers, replay CTAs, and checkout forms
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsDestinationLinksModalOpen(false)}
                className="p-1.5 rounded-full text-[#777A80] hover:text-[#17191D] hover:bg-[#F2EFE9] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5 text-xs">
              {/* Primary Routing Mode Selector */}
              <div className="space-y-2">
                <label className="block font-bold text-[#17191D]">
                  Primary Conversion Action Mode
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(
                    [
                      {
                        value: 'internal',
                        title: 'Internal Funnel Step',
                        desc: 'Route CTAs to the next page in your funnel (/checkout or /thank-you)',
                      },
                      {
                        value: 'paystack',
                        title: 'Paystack Payment Link',
                        desc: 'Direct buyers straight to your Paystack hosted checkout URL',
                      },
                      {
                        value: 'paypal',
                        title: 'PayPal Checkout / Me Link',
                        desc: 'Route checkout & replay buttons straight to PayPal',
                      },
                      {
                        value: 'paystack_and_paypal',
                        title: 'Dual Paystack + PayPal Buttons',
                        desc: 'Show both Paystack and PayPal side-by-side for regional & global buyers',
                      },
                      {
                        value: 'custom_url',
                        title: 'Custom Destination URL',
                        desc: 'Send visitors to Calendly, Stripe, WhatsApp, Shopify, or a live webinar room',
                      },
                    ] as Array<{ value: PaymentProviderMode; title: string; desc: string }>
                  ).map((opt) => {
                    const selected = draftDestinationConfig.primaryProvider === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          setDraftDestinationConfig((prev) => ({
                            ...prev,
                            primaryProvider: opt.value,
                          }))
                        }
                        className={cn(
                          'p-3.5 rounded-2xl border text-left transition-all cursor-pointer space-y-0.5',
                          selected
                            ? 'border-[#17191D] bg-[#F8F7F4] ring-1 ring-[#17191D]'
                            : 'border-[#E8E4DC] bg-white hover:border-[#17191D]/40',
                          opt.value === 'custom_url' && 'sm:col-span-2'
                        )}
                      >
                        <div className="font-bold text-[#17191D] flex items-center justify-between">
                          <span>{opt.title}</span>
                          {selected && <CheckCircle2 className="w-3.5 h-3.5 text-[#FF9B35]" />}
                        </div>
                        <p className="text-[11px] text-[#777A80] leading-snug">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Payment & Destination Inputs */}
              <div className="space-y-3 pt-2 border-t border-[#E8E4DC]">
                <div>
                  <label className="block font-bold text-[#17191D] mb-1">
                    Paystack Payment Page Link
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="url"
                      value={draftDestinationConfig.paystackUrl || ''}
                      onChange={(e) =>
                        setDraftDestinationConfig((prev) => ({
                          ...prev,
                          paystackUrl: e.target.value,
                        }))
                      }
                      placeholder="https://paystack.com/pay/your-offer"
                      className="flex-1 px-3 py-2 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] font-mono text-[#17191D] focus:outline-none focus:border-[#FF9B35]"
                    />
                    {draftDestinationConfig.paystackUrl?.trim() && (
                      <a
                        href={sanitizeExternalUrl(draftDestinationConfig.paystackUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-full border border-[#E8E4DC] hover:bg-[#F2EFE9] text-[#52545A]"
                        title="Test link in new tab"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[#17191D] mb-1">
                    PayPal Payment Link
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="url"
                      value={draftDestinationConfig.paypalUrl || ''}
                      onChange={(e) =>
                        setDraftDestinationConfig((prev) => ({
                          ...prev,
                          paypalUrl: e.target.value,
                        }))
                      }
                      placeholder="https://www.paypal.com/ncp/payment/..."
                      className="flex-1 px-3 py-2 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] font-mono text-[#17191D] focus:outline-none focus:border-[#FF9B35]"
                    />
                    {draftDestinationConfig.paypalUrl?.trim() && (
                      <a
                        href={sanitizeExternalUrl(draftDestinationConfig.paypalUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-full border border-[#E8E4DC] hover:bg-[#F2EFE9] text-[#52545A]"
                        title="Test link in new tab"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[#17191D] mb-1">
                    Custom Destination / Webinar Room / Booking URL
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="url"
                      value={draftDestinationConfig.destinationUrl || ''}
                      onChange={(e) =>
                        setDraftDestinationConfig((prev) => ({
                          ...prev,
                          destinationUrl: e.target.value,
                        }))
                      }
                      placeholder="https://zoom.us/j/... or https://cal.com/your-team"
                      className="flex-1 px-3 py-2 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] font-mono text-[#17191D] focus:outline-none focus:border-[#FF9B35]"
                    />
                    {draftDestinationConfig.destinationUrl?.trim() && (
                      <a
                        href={sanitizeExternalUrl(draftDestinationConfig.destinationUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-full border border-[#E8E4DC] hover:bg-[#F2EFE9] text-[#52545A]"
                        title="Test link in new tab"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                  <p className="text-[11px] text-[#777A80] mt-1">
                    Also pre-fills the broadcast / access link on webinar confirmation pages when set.
                  </p>
                </div>

                <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={draftDestinationConfig.openInNewTab !== false}
                    onChange={(e) =>
                      setDraftDestinationConfig((prev) => ({
                        ...prev,
                        openInNewTab: e.target.checked,
                      }))
                    }
                    className="rounded border-[#E8E4DC] accent-[#17191D]"
                  />
                  <span className="font-semibold text-[#52545A]">
                    Open external payment and destination links in a new browser tab
                  </span>
                </label>
              </div>
            </div>

            <div className="h-14 border-t border-[#E8E4DC] px-6 bg-[#F8F7F4] flex items-center justify-between shrink-0">
              <span className="text-[11px] text-[#777A80]">
                Applies across product offers, replay conversion bars, and checkout forms
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsDestinationLinksModalOpen(false)}
                  className="px-4 py-2 rounded-full text-xs font-semibold text-[#777A80] hover:text-[#17191D] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveDestinationLinks}
                  className="px-5 py-2 rounded-full text-xs font-bold text-white bg-[#17191D] hover:bg-[#262930] cursor-pointer"
                >
                  Save &amp; Apply Across Funnel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
