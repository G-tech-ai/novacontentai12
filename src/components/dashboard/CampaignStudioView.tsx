import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  FolderOpen,
  Globe,
  Laptop,
  Layers,
  Link2,
  Loader2,
  Mail,
  Megaphone,
  Monitor,
  Palette,
  Plus,
  RefreshCw,
  Rocket,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Tablet,
  Target,
  Trash2,
  TrendingUp,
  Users,
  X,
  Zap
} from 'lucide-react';
import { toPng } from 'html-to-image';
import JSZip from 'jszip';
import { toast } from 'react-toastify';
import { cn } from '../../lib/utils';
import { useAuth } from '../../contexts/AuthContext';
import { useBrandContext } from '../../contexts/BrandContext';
import { auth } from '../../firebase';
import {
  AdPlatformId,
  AdStudioObjectiveId,
  Campaign,
  CampaignBrief,
  CampaignCalendarEntry,
  CampaignCopySuite,
  CampaignObjective,
  CampaignStrategy,
  CampaignTemplateDefinition,
  ProductionCreative,
  VisualCreativeBrief
} from '../../types/campaign';
import {
  aiGenerateCampaignBriefs,
  aiGenerateCampaignCopy,
  aiGenerateCampaignStrategy,
  aiGenerateCampaignVisuals,
  createCampaignPipeline,
  deleteCampaignFromFirestore,
  escapeCsvCell,
  fetchLiveCampaignTelemetry,
  fetchUserCampaigns,
  LiveCampaignTelemetry,
  productionCreativeToAdConcept,
  saveCampaignToFirestore,
  slugifyCampaignUtm,
  slugifySubdomainHost,
  syncStage6CreativesToAdStudio
} from '../../services/campaignService';
import {
  buildInitialStudioDataFromBrand,
  createNewStudioCampaign,
  deleteCampaignCalendarEntry,
  fetchCampaignCalendarEntries,
  fetchUserCampaignTemplates,
  saveCampaignCalendarEntry,
  saveFullStudioCampaign,
  saveUserCampaignTemplate
} from '../../services/campaignStudioService';
import { AD_PLATFORMS, AD_STUDIO_OBJECTIVES } from '../../data/campaignStudioTemplates';
import {
  AD_FORMAT_SPECS,
  AD_STYLE_TEMPLATES,
  AdAspectRatio,
  AdStyleType,
  buildUtmLink,
  CuratedPhotoCategory,
  LOCAL_STOCK_GALLERY,
  sanitizeSafeImageUrl
} from '../../services/adCreativeService';
import {
  generatePageSectionsForStep,
  loadPageArchitectState,
  resolveCreativeDirectorContext,
  savePageArchitectState
} from '../../services/pageCreativeDirectorService';
import { compilePageArchitectPages, fetchMyDomainsAndSites, publishSubdomainSite } from '../../services/domainService';
import { generatePageHtml } from '../../utils/pageArchitectHtmlGenerator';
import { AdCanvasCard } from './ad-creatives/AdCanvasCard';
import { DomainDeploymentModal } from './DomainDeploymentModal';
import { LeadGenFunnelWorkspace } from './LeadGenFunnelWorkspace';
import { PageArchitectProjectState, ViewportMode } from '../../types/pageArchitect';
import { CampaignDashboardHub } from './campaign-studio/CampaignDashboardHub';
import { CampaignWizardWorkspace } from './campaign-studio/CampaignWizardWorkspace';
import { CampaignTemplatesView } from './campaign-studio/CampaignTemplatesView';
import { CampaignCalendarView } from './campaign-studio/CampaignCalendarView';

interface CampaignStudioViewProps {
  isDark?: boolean;
  onNavigateTab?: (tab: string) => void;
}

const STAGES = [
  { id: 1, label: '1. Brand & Identity' },
  { id: 2, label: '2. Brief & Funnel' },
  { id: 3, label: '3. Strategy' },
  { id: 4, label: '4. Copy & UTMs' },
  { id: 5, label: '5. Visual Briefs' },
  { id: 6, label: '6. Ad Visuals' },
  { id: 7, label: '7. Destination & Domain' },
  { id: 8, label: '8. Command Center' }
];

const FUNNEL_FRAMEWORKS = [
  {
    id: 'lead_generation',
    badge: 'CLASSIC & HIGH CVR',
    name: 'Lead Generation Funnel',
    desc: 'Capture verified email & phone leads with playbooks, checklists, and instant magnets.',
    metric: 'Form Opt-in CVR %'
  },
  {
    id: 'webinar',
    badge: 'HIGH-TICKET & VSL',
    name: 'Webinar Funnel',
    desc: 'Drive registrations for live or automated masterclasses with urgency & reminder drips.',
    metric: 'Registration & Show-Up %'
  },
  {
    id: 'product_sales',
    badge: 'DIRECT CHECKOUT',
    name: 'Product Sales Funnel',
    desc: 'Convert paid traffic directly into buyers with offer stacks, proof, and guarantees.',
    metric: 'Return on Ad Spend (ROAS)'
  },
  {
    id: 'service_booking',
    badge: 'CONSULTATIONS',
    name: 'Service Booking Funnel',
    desc: 'Qualify high-ticket buyers and route prospects straight to discovery calls.',
    metric: 'Cost Per Booked Call'
  },
  {
    id: 'waitlist',
    badge: 'PRE-LAUNCH VIP',
    name: 'Waitlist Funnel',
    desc: 'Build pre-launch momentum and segment early adopters before doors open.',
    metric: 'Waitlist Growth Rate'
  }
];

export const CampaignStudioView: React.FC<CampaignStudioViewProps> = ({
  isDark = false,
  onNavigateTab
}) => {
  const { user, credits, syncCreditsBalance, openAuthModal } = useAuth();
  const { blueprint, profile } = useBrandContext();

  const directorContext = useMemo(
    () => resolveCreativeDirectorContext(blueprint, profile, user?.email),
    [blueprint, profile, user?.email]
  );

  // Campaign Collection State
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [activeCampaign, setActiveCampaign] = useState<Campaign | null>(null);
  const [isLoadingCampaigns, setIsLoadingCampaigns] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [lastSavedLabel, setLastSavedLabel] = useState<string>('');

  // Campaign Studio Top-Level Navigation Mode
  const [studioViewMode, setStudioViewMode] = useState<'hub' | 'wizard' | 'templates' | 'calendar' | 'funnel'>('hub');
  const [calendarEntries, setCalendarEntries] = useState<CampaignCalendarEntry[]>([]);
  const [customTemplates, setCustomTemplates] = useState<CampaignTemplateDefinition[]>([]);

  // UI Navigation & Modals
  const [currentStage, setCurrentStage] = useState<number>(1);
  const [isVaultOpen, setIsVaultOpen] = useState<boolean>(false);
  const [isNewCampaignModalOpen, setIsNewCampaignModalOpen] = useState<boolean>(false);
  const [newCampTitle, setNewCampTitle] = useState<string>('');
  const [newCampObjective, setNewCampObjective] = useState<CampaignObjective>('lead_generation');
  const [newWizardPlatforms, setNewWizardPlatforms] = useState<AdPlatformId[]>(['facebook', 'instagram']);
  const [newWizardObjective, setNewWizardObjective] = useState<AdStudioObjectiveId>('lead_generation');

  // AI Loading States (per stage)
  const [aiBusyAction, setAiBusyAction] = useState<
    null | 'strategy' | 'copy' | 'briefs' | 'visuals' | 'export_kit'
  >(null);

  // Stage 6 Visual Editor Modal
  const [editingCreative, setEditingCreative] = useState<ProductionCreative | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const exportCardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Stage 7 Unified Destination + Domain Hosting
  const [destinationMode, setDestinationMode] = useState<'page_architect' | 'lead_gen_funnel'>('page_architect');
  const [pageArchitectState, setPageArchitectState] = useState<PageArchitectProjectState | null>(null);
  const [previewViewport, setPreviewViewport] = useState<ViewportMode>('desktop');
  const [isDomainModalOpen, setIsDomainModalOpen] = useState<boolean>(false);
  const [domainModalInitialTab, setDomainModalInitialTab] = useState<'subdomain' | 'custom'>('subdomain');
  const [isQuickPublishing, setIsQuickPublishing] = useState<boolean>(false);

  // Stage 8 Live Telemetry
  const [telemetry, setTelemetry] = useState<LiveCampaignTelemetry | null>(null);
  const [isLoadingTelemetry, setIsLoadingTelemetry] = useState<boolean>(false);

  // Load persisted campaigns, calendar entries, and custom templates on mount or user change
  useEffect(() => {
    let mounted = true;
    setIsLoadingCampaigns(true);
    const uid = auth.currentUser?.uid || user?.uid || '';

    Promise.all([
      fetchUserCampaigns(uid, blueprint, profile),
      fetchCampaignCalendarEntries().catch(() => [] as CampaignCalendarEntry[]),
      fetchUserCampaignTemplates().catch(() => [] as CampaignTemplateDefinition[])
    ])
      .then(async ([list, calList, tplList]) => {
        if (!mounted) return;
        setCalendarEntries(calList);
        setCustomTemplates(tplList);

        if (list.length > 0) {
          setCampaigns(list);
          setActiveCampaign(list[0]);
          setCurrentStage(Math.min(8, Math.max(1, list[0].currentStage || 1)));
          setDestinationMode(list[0].destinationConfig?.mode || 'page_architect');
        } else {
          const starter = createNewStudioCampaign({
            name: `${directorContext.businessName} — Launch Ad Campaign`,
            userId: uid,
            projectId: directorContext.projectId,
            blueprint,
            profile,
            userEmail: user?.email,
            platforms: ['facebook', 'instagram'],
            adObjective: 'lead_generation'
          });
          const persisted = await saveFullStudioCampaign(starter);
          if (!mounted) return;
          setCampaigns([persisted]);
          setActiveCampaign(persisted);
          setCurrentStage(1);
          setDestinationMode('page_architect');
        }
      })
      .finally(() => {
        if (mounted) setIsLoadingCampaigns(false);
      });

    return () => {
      mounted = false;
    };
  }, [user?.uid, blueprint?.businessName, directorContext.projectId]);

  // Sync Page Architect project state + published domains when entering Stage 4/7/8
  useEffect(() => {
    const loadedPa = loadPageArchitectState(directorContext);
    setPageArchitectState(loadedPa);
  }, [directorContext.projectId, directorContext.contextFingerprint]);

  useEffect(() => {
    if (!auth.currentUser || !activeCampaign) return;
    fetchMyDomainsAndSites()
      .then(({ sites }) => {
        const match =
          sites.find(
            (s) =>
              s.id === activeCampaign.publishedSiteId ||
              (activeCampaign.subdomainSlug && s.subdomainSlug === activeCampaign.subdomainSlug) ||
              s.projectId === (activeCampaign.projectId || directorContext.projectId)
          ) || sites[0];
        if (match && (!activeCampaign.publishedSiteId || activeCampaign.customDomain !== match.customDomain)) {
          patchActiveCampaign({
            publishedSiteId: match.id,
            subdomainSlug: match.subdomainSlug,
            customDomain: match.customDomain || activeCampaign.customDomain || ''
          });
        }
      })
      .catch(() => {});
  }, [activeCampaign?.id]);

  // Load live Stage 8 Firestore telemetry whenever visiting Stage 8
  useEffect(() => {
    if (currentStage === 8 && activeCampaign) {
      refreshTelemetry(activeCampaign);
    }
  }, [currentStage, activeCampaign?.id]);

  const copyWithFeedback = (value: string, key: string, label: string) => {
    navigator.clipboard.writeText(value);
    setCopiedId(key);
    toast.success(`Copied ${label}`);
    setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 1800);
  };

  // Helper to update activeCampaign immutably & sync into campaigns list
  const patchActiveCampaign = (updates: Partial<Campaign>) => {
    setActiveCampaign((prev) => {
      if (!prev) return prev;
      const merged: Campaign = {
        ...prev,
        ...updates,
        updatedAt: new Date().toISOString()
      };
      setCampaigns((list) => [merged, ...list.filter((c) => c.id !== merged.id)]);
      return merged;
    });
  };

  const patchBrief = (briefUpdates: Partial<CampaignBrief>) => {
    if (!activeCampaign) return;
    const nextBrief: CampaignBrief = { ...activeCampaign.brief, ...briefUpdates };
    const nextName = briefUpdates.campaignName !== undefined ? briefUpdates.campaignName : activeCampaign.name;
    patchActiveCampaign({
      name: nextName,
      funnelFramework: briefUpdates.funnelFramework || activeCampaign.funnelFramework,
      brief: nextBrief
    });
  };

  const markStageCompleted = (stageNum: number, extra: Partial<Campaign> = {}) => {
    if (!activeCampaign) return;
    const set = new Set(activeCampaign.completedStages || [1]);
    set.add(stageNum);
    return Array.from(set).sort((a, b) => a - b);
  };

  const handlePersistCampaign = async (overrideCampaign?: Campaign, silent = false) => {
    const target = overrideCampaign || activeCampaign;
    if (!target) return;
    setIsSaving(true);
    try {
      const saved = await saveCampaignToFirestore(target);
      setActiveCampaign(saved);
      setCampaigns((list) => [saved, ...list.filter((c) => c.id !== saved.id)]);
      setLastSavedLabel(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      if (!silent) {
        toast.success('Campaign persisted to Cloud Workspace.');
      }
    } catch (err: any) {
      if (!silent) {
        toast.error(err?.message || 'Could not persist campaign.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Destination live base URL used across UTMs (Stages 4, 6, 7, 8)
  const liveDestinationUrl = useMemo(() => {
    if (activeCampaign?.customDomain) {
      return `https://${activeCampaign.customDomain.replace(/^https?:\/\//i, '')}`;
    }
    const slug =
      activeCampaign?.subdomainSlug ||
      slugifySubdomainHost(activeCampaign?.brief?.businessName || activeCampaign?.name || 'campaign');
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://novacontent.site';
    return `${origin}/site/${slug}`;
  }, [activeCampaign?.customDomain, activeCampaign?.subdomainSlug, activeCampaign?.name, activeCampaign?.brief?.businessName]);

  const activeUtmCampaign = useMemo(
    () => activeCampaign?.utmSlug || slugifyCampaignUtm(activeCampaign?.name || 'campaign'),
    [activeCampaign?.utmSlug, activeCampaign?.name]
  );

  // =========================================================================
  // REAL CHAINED AI STAGE GENERATIONS (3 -> 4 -> 5 -> 6)
  // =========================================================================

  const requireSignedInForAi = (): boolean => {
    if (!auth.currentUser) {
      toast.info('Please sign in to run AI campaign generation.');
      openAuthModal?.();
      return false;
    }
    return true;
  };

  const getBrandPayload = (c: Campaign) => ({
    businessName: c.brief.businessName || directorContext.businessName,
    industry: c.brief.industry || directorContext.industryNiche,
    targetAudience: c.brief.targetAudience || directorContext.targetAudience,
    coreValueProp: c.brief.coreValueProp || directorContext.valueProposition,
    brandVoice: c.brief.brandVoice || directorContext.brandTone,
    brandColors: c.brief.brandColors || {
      primary: directorContext.colors.primary,
      secondary: directorContext.colors.secondary
    }
  });

  const handleRunStage3Strategy = async (advanceToStage3 = true) => {
    if (!activeCampaign || !requireSignedInForAi()) return;
    setAiBusyAction('strategy');
    try {
      const res = await aiGenerateCampaignStrategy({
        brand: getBrandPayload(activeCampaign),
        brief: {
          campaignName: activeCampaign.brief.campaignName || activeCampaign.name,
          funnelFramework: activeCampaign.funnelFramework || activeCampaign.brief.funnelFramework || 'lead_generation',
          productService: activeCampaign.brief.productService,
          coreOffer: activeCampaign.brief.offer || activeCampaign.brief.productService,
          desiredCta: activeCampaign.brief.desiredAction || 'Get Instant Access',
          mainProblem: activeCampaign.brief.mainProblem,
          webinarTitle: activeCampaign.brief.webinarSettings?.webinarTitle,
          outcomes: activeCampaign.brief.webinarSettings?.outcomes
        }
      });

      if (typeof res.remainingCredits === 'number') {
        syncCreditsBalance(res.remainingCredits);
      }

      const completedStages = Array.from(new Set([...(activeCampaign.completedStages || [1]), 1, 2, 3])).sort();
      const updated: Campaign = {
        ...activeCampaign,
        strategy: res.strategy,
        currentStage: advanceToStage3 ? 3 : activeCampaign.currentStage,
        completedStages,
        updatedAt: new Date().toISOString()
      };
      await handlePersistCampaign(updated, true);
      if (advanceToStage3) setCurrentStage(3);
      toast.success('Stage 3 Strategy Architecture synthesized from your Campaign Brief!');
    } catch (err: any) {
      toast.error(err?.message || 'Strategy synthesis failed.');
    } finally {
      setAiBusyAction(null);
    }
  };

  const handleRunStage4Copy = async (advanceToStage4 = true) => {
    if (!activeCampaign || !requireSignedInForAi()) return;
    setAiBusyAction('copy');
    try {
      const res = await aiGenerateCampaignCopy({
        brand: getBrandPayload(activeCampaign),
        brief: {
          campaignName: activeCampaign.brief.campaignName || activeCampaign.name,
          funnelFramework: activeCampaign.funnelFramework || activeCampaign.brief.funnelFramework || 'lead_generation',
          productService: activeCampaign.brief.productService,
          coreOffer: activeCampaign.brief.offer || activeCampaign.brief.productService,
          desiredCta: activeCampaign.brief.desiredAction || 'Get Instant Access',
          mainProblem: activeCampaign.brief.mainProblem
        },
        strategy: activeCampaign.strategy
      });

      if (typeof res.remainingCredits === 'number') {
        syncCreditsBalance(res.remainingCredits);
      }

      const completedStages = Array.from(new Set([...(activeCampaign.completedStages || [1]), 3, 4])).sort();
      const updated: Campaign = {
        ...activeCampaign,
        copySuite: res.copySuite,
        currentStage: advanceToStage4 ? 4 : activeCampaign.currentStage,
        completedStages,
        updatedAt: new Date().toISOString()
      };
      await handlePersistCampaign(updated, true);
      if (advanceToStage4) setCurrentStage(4);
      toast.success('Stage 4 Multi-Framework Copy Suite (PAS, AIDA, Benefit, Story, Google RSA) generated!');
    } catch (err: any) {
      toast.error(err?.message || 'Copy generation failed.');
    } finally {
      setAiBusyAction(null);
    }
  };

  const handleRunStage5Briefs = async (advanceToStage5 = true) => {
    if (!activeCampaign || !requireSignedInForAi()) return;
    setAiBusyAction('briefs');
    try {
      const approvedHeadlines = activeCampaign.copySuite.adHeadlines
        .filter((h) => h.approved !== false)
        .map((h) => h.text);

      const res = await aiGenerateCampaignBriefs({
        brand: getBrandPayload(activeCampaign),
        brief: {
          campaignName: activeCampaign.brief.campaignName || activeCampaign.name,
          funnelFramework: activeCampaign.funnelFramework || activeCampaign.brief.funnelFramework || 'lead_generation',
          productService: activeCampaign.brief.productService,
          coreOffer: activeCampaign.brief.offer || activeCampaign.brief.productService,
          desiredCta: activeCampaign.brief.desiredAction || 'Get Instant Access'
        },
        strategyCoreMessage: activeCampaign.strategy.coreMessage,
        approvedHeadlines: approvedHeadlines.length
          ? approvedHeadlines
          : activeCampaign.copySuite.adHeadlines.map((h) => h.text),
        primaryAdTexts: activeCampaign.copySuite.primaryAdTexts.map((p) => ({
          title: p.title,
          category: p.category,
          text: p.text,
          utmContent: p.utmContent
        }))
      });

      if (typeof res.remainingCredits === 'number') {
        syncCreditsBalance(res.remainingCredits);
      }

      const completedStages = Array.from(new Set([...(activeCampaign.completedStages || [1]), 4, 5])).sort();
      const updated: Campaign = {
        ...activeCampaign,
        creativeBriefs: res.creativeBriefs,
        currentStage: advanceToStage5 ? 5 : activeCampaign.currentStage,
        completedStages,
        updatedAt: new Date().toISOString()
      };
      await handlePersistCampaign(updated, true);
      if (advanceToStage5) setCurrentStage(5);
      toast.success('Stage 5 Visual Creative Briefs adapted from approved ad copy!');
    } catch (err: any) {
      toast.error(err?.message || 'Creative briefs generation failed.');
    } finally {
      setAiBusyAction(null);
    }
  };

  const handleRunStage6Visuals = async (advanceToStage6 = true) => {
    if (!activeCampaign || !requireSignedInForAi()) return;
    setAiBusyAction('visuals');
    try {
      const primaryCopy = activeCampaign.copySuite.primaryAdTexts[0]?.text || activeCampaign.brief.campaignMessage;
      const res = await aiGenerateCampaignVisuals({
        brand: getBrandPayload(activeCampaign),
        brief: {
          campaignName: activeCampaign.brief.campaignName || activeCampaign.name,
          funnelFramework: activeCampaign.funnelFramework || activeCampaign.brief.funnelFramework || 'lead_generation',
          productService: activeCampaign.brief.productService,
          coreOffer: activeCampaign.brief.offer || activeCampaign.brief.productService,
          desiredCta: activeCampaign.brief.desiredAction || 'Get Instant Access'
        },
        creativeBriefs: activeCampaign.creativeBriefs,
        primaryBodyCopy: primaryCopy,
        blueprint,
        profile
      });

      if (typeof res.remainingCredits === 'number') {
        syncCreditsBalance(res.remainingCredits);
      }

      const completedStages = Array.from(new Set([...(activeCampaign.completedStages || [1]), 5, 6])).sort();
      const updated: Campaign = {
        ...activeCampaign,
        creatives: res.creatives,
        currentStage: advanceToStage6 ? 6 : activeCampaign.currentStage,
        completedStages,
        updatedAt: new Date().toISOString()
      };
      await handlePersistCampaign(updated, true);
      // Sync Stage 6 visuals directly into Ads Creative Studio library
      syncStage6CreativesToAdStudio(updated, directorContext.projectId);
      if (advanceToStage6) setCurrentStage(6);
      toast.success('Stage 6 Advertising Visuals generated & synced to Ads Creative Studio!');
    } catch (err: any) {
      toast.error(err?.message || 'Visual creative generation failed.');
    } finally {
      setAiBusyAction(null);
    }
  };

  // =========================================================================
  // STAGE 6 CREATIVE PNG DOWNLOAD & SHARED SYNC
  // =========================================================================

  const handleDownloadCreativePng = async (creative: ProductionCreative) => {
    const node = exportCardRefs.current[creative.id];
    if (!node) {
      toast.error('Preview node is still mounting — please retry in a second.');
      return;
    }
    try {
      const dataUrl = await toPng(node, { pixelRatio: 2, cacheBust: true });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${slugifyCampaignUtm(activeCampaign?.name || 'ad')}-${creative.aspectRatio.replace(/[:.]/g, 'x')}-${creative.utmContent || creative.id}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      toast.success('Exported high-res creative PNG!');
    } catch {
      toast.error('Could not render creative PNG cleanly. Try swapping local photography.');
    }
  };

  const handleSyncToAdStudio = () => {
    if (!activeCampaign) return;
    const synced = syncStage6CreativesToAdStudio(activeCampaign, directorContext.projectId);
    if (synced.length === 0) {
      toast.info('Generate Stage 6 advertising visuals first.');
      return;
    }
    toast.success(`Synced ${synced.length} campaign creatives to Ads Creative Studio!`);
  };

  // =========================================================================
  // STAGE 7 UNIFIED DESTINATION PAGE (Page Architect + Message Match + Domain)
  // =========================================================================

  const getActiveHeroHeadline = () =>
    activeCampaign?.copySuite?.landingPageHeadlines?.[0]?.text ||
    activeCampaign?.copySuite?.adHeadlines?.[0]?.text ||
    activeCampaign?.brief?.productService ||
    'Grow Faster';

  const getActiveHeroSubheadline = () =>
    activeCampaign?.copySuite?.landingPageHeadlines?.[0]?.subtext ||
    activeCampaign?.brief?.offer ||
    activeCampaign?.strategy?.coreMessage ||
    '';

  const getActivePrimaryCta = () =>
    activeCampaign?.copySuite?.callsToAction?.[0]?.text ||
    activeCampaign?.brief?.desiredAction ||
    'Get Instant Access';

  const handleApplyMessageMatchToPageArchitect = async () => {
    if (!activeCampaign || !pageArchitectState) return;
    const primaryStep = pageArchitectState.funnelPages[0];
    if (!primaryStep) return;

    const existingSections =
      pageArchitectState.pageSectionsMap[primaryStep.id] &&
      pageArchitectState.pageSectionsMap[primaryStep.id].length > 0
        ? pageArchitectState.pageSectionsMap[primaryStep.id]
        : generatePageSectionsForStep(primaryStep, pageArchitectState.funnelPages, directorContext);

    const matchedHeadline = getActiveHeroHeadline();
    const matchedSub = getActiveHeroSubheadline();
    const matchedCta = getActivePrimaryCta();
    const brandColor = activeCampaign.brief.brandColors?.primary || directorContext.colors.primary;

    const updatedSections = existingSections.map((sec) => {
      if (sec.type === 'hero') {
        return {
          ...sec,
          badge: activeCampaign.copySuite.promotionalMessages?.[0]?.text || sec.badge || 'LIMITED OFFER',
          headline: matchedHeadline,
          subheadline: matchedSub || sec.subheadline,
          primaryCtaText: matchedCta,
          accentColor: brandColor
        };
      }
      if (sec.type === 'cta') {
        return {
          ...sec,
          headline: matchedHeadline,
          primaryCtaText: matchedCta,
          accentColor: brandColor
        };
      }
      if (sec.type === 'navbar') {
        return {
          ...sec,
          primaryCtaText: matchedCta,
          accentColor: brandColor
        };
      }
      return sec;
    });

    const nextPaState: PageArchitectProjectState = {
      ...pageArchitectState,
      activePageId: primaryStep.id,
      pageSectionsMap: {
        ...pageArchitectState.pageSectionsMap,
        [primaryStep.id]: updatedSections
      }
    };

    savePageArchitectState(nextPaState);
    setPageArchitectState(nextPaState);

    const completedStages = Array.from(new Set([...(activeCampaign.completedStages || [1]), 7])).sort();
    await handlePersistCampaign(
      {
        ...activeCampaign,
        completedStages,
        destinationConfig: {
          mode: 'page_architect',
          selectedPageStepId: primaryStep.id,
          messageMatchSyncedAt: new Date().toISOString(),
          matchedHeadline,
          matchedCta,
          publishedUrl: liveDestinationUrl
        }
      },
      true
    );

    toast.success('Applied Stage 4 Ad Hook -> Page Architect Hero for 1:1 Message Match!');
  };

  const getCompiledPageArchitectPayload = () => {
    const state = pageArchitectState || loadPageArchitectState(directorContext);
    return compilePageArchitectPages({
      funnelPages: state.funnelPages,
      pageSectionsMap: state.pageSectionsMap,
      fallbackSectionsResolver: (step) => generatePageSectionsForStep(step, state.funnelPages, directorContext),
      brandTitle: activeCampaign?.brief?.businessName || directorContext.businessName
    });
  };

  const compiledActivePageHtml = useMemo(() => {
    const state = pageArchitectState;
    if (!state || state.funnelPages.length === 0) return '';
    const activeStep =
      state.funnelPages.find((p) => p.id === state.activePageId) || state.funnelPages[0];
    const secs =
      state.pageSectionsMap[activeStep.id] && state.pageSectionsMap[activeStep.id].length > 0
        ? state.pageSectionsMap[activeStep.id]
        : generatePageSectionsForStep(activeStep, state.funnelPages, directorContext);
    return generatePageHtml(
      activeStep,
      secs,
      activeCampaign?.brief?.businessName || directorContext.businessName,
      state.funnelPages
    );
  }, [pageArchitectState, activeCampaign?.brief?.businessName, directorContext]);

  const handleQuickPublishSubdomain = async () => {
    if (!activeCampaign) return;
    if (!auth.currentUser) {
      toast.info('Please sign in to publish live subdomains.');
      openAuthModal?.();
      return;
    }

    const cleanSlug = slugifySubdomainHost(
      activeCampaign.subdomainSlug || activeCampaign.brief.businessName || activeCampaign.name,
      'campaign-site'
    );
    setIsQuickPublishing(true);
    try {
      const pages = getCompiledPageArchitectPayload();
      const result = await publishSubdomainSite({
        projectId: activeCampaign.projectId || directorContext.projectId,
        siteId: activeCampaign.publishedSiteId,
        businessName: activeCampaign.brief.businessName || directorContext.businessName,
        subdomainSlug: cleanSlug,
        targetType: destinationMode === 'lead_gen_funnel' ? 'funnel' : 'page_architect',
        webhookUrl: pageArchitectState?.webhookUrl,
        pages
      });

      const completedStages = Array.from(new Set([...(activeCampaign.completedStages || [1]), 7])).sort();
      await handlePersistCampaign(
        {
          ...activeCampaign,
          publishedSiteId: result.site.id,
          subdomainSlug: result.site.subdomainSlug,
          customDomain: result.site.customDomain || activeCampaign.customDomain,
          completedStages,
          status: 'active',
          destinationConfig: {
            ...(activeCampaign.destinationConfig || { mode: destinationMode }),
            mode: destinationMode,
            publishedUrl: result.livePreviewUrl
          }
        },
        true
      );
      toast.success(`Live site published to ${result.livePreviewPath}!`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed publishing campaign subdomain.');
    } finally {
      setIsQuickPublishing(false);
    }
  };

  // =========================================================================
  // STAGE 8 TELEMETRY & EXPORT LAUNCH KIT (.ZIP)
  // =========================================================================

  const refreshTelemetry = async (target: Campaign = activeCampaign!) => {
    if (!target) return;
    setIsLoadingTelemetry(true);
    try {
      const data = await fetchLiveCampaignTelemetry({
        campaignId: target.id,
        campaignName: target.name,
        utmSlug: target.utmSlug || slugifyCampaignUtm(target.name),
        funnelId: target.funnelId,
        subdomainSlug: target.subdomainSlug,
        projectId: target.projectId || directorContext.projectId
      });
      setTelemetry(data);
    } catch (err: any) {
      toast.error(err?.message || 'Could not load live telemetry.');
    } finally {
      setIsLoadingTelemetry(false);
    }
  };

  const handleExportLeadsCsv = () => {
    if (!telemetry || telemetry.matchedLeads.length === 0) {
      toast.info('No live leads captured yet.');
      return;
    }
    const headers = ['ID', 'Name', 'Email', 'Phone', 'Company', 'Source', 'UTM Campaign', 'Stage', 'Value', 'Captured At'];
    const rows = telemetry.matchedLeads.map((l) => [
      escapeCsvCell(l.id),
      escapeCsvCell(l.name),
      escapeCsvCell(l.email),
      escapeCsvCell(l.phone || ''),
      escapeCsvCell(l.company || ''),
      escapeCsvCell(l.source),
      escapeCsvCell(l.utmCampaign || ''),
      escapeCsvCell(l.stage),
      escapeCsvCell(l.value),
      escapeCsvCell(l.createdAt)
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slugifyCampaignUtm(activeCampaign?.name || 'campaign')}-leads.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Exported live CRM leads CSV.');
  };

  const handleExportLaunchKit = async () => {
    if (!activeCampaign) return;
    setAiBusyAction('export_kit');
    try {
      const zip = new JSZip();
      const creativeFolder = zip.folder('creatives');
      const copyFolder = zip.folder('copy');

      // 1. Capture high-res PNGs from all Stage 6 AdCanvasCard nodes
      for (const creative of activeCampaign.creatives) {
        const node = exportCardRefs.current[creative.id];
        if (node && creativeFolder) {
          try {
            const dataUrl = await toPng(node, { pixelRatio: 2, cacheBust: true });
            const base64Data = dataUrl.split(',')[1];
            if (base64Data) {
              creativeFolder.file(
                `${creative.aspectRatio.replace(/[:.]/g, 'x')}-${creative.utmContent || creative.id}.png`,
                base64Data,
                { base64: true }
              );
            }
          } catch {
            // Skip any external cross-origin image failure gracefully
          }
        }
      }

      // 2. Ad Copy & UTM CSV (formula-safe escaping)
      const csvRows: string[] = [
        ['Type', 'Angle / Channel', 'Title / Slot', 'Copy Text', 'Tagged UTM URL'].join(',')
      ];
      for (const item of activeCampaign.copySuite.primaryAdTexts) {
        const utm = buildUtmLink(
          liveDestinationUrl,
          activeUtmCampaign,
          'paid_social',
          item.utmContent || item.category || 'ad_angle'
        );
        csvRows.push(
          [
            escapeCsvCell('Primary Ad Copy'),
            escapeCsvCell(item.category || 'Direct-Response'),
            escapeCsvCell(item.title || ''),
            escapeCsvCell(item.text),
            escapeCsvCell(utm)
          ].join(',')
        );
      }
      for (const hl of activeCampaign.copySuite.adHeadlines) {
        const utm = buildUtmLink(
          liveDestinationUrl,
          activeUtmCampaign,
          'paid_social',
          hl.utmContent || 'headline'
        );
        csvRows.push(
          [
            escapeCsvCell('Ad Headline'),
            escapeCsvCell(hl.category || ''),
            escapeCsvCell(hl.title || ''),
            escapeCsvCell(hl.text),
            escapeCsvCell(utm)
          ].join(',')
        );
      }
      (activeCampaign.copySuite.googleSearchAds?.headlines || []).forEach((h, i) => {
        csvRows.push(
          [
            escapeCsvCell('Google Search RSA Headline'),
            escapeCsvCell('Google CPC'),
            escapeCsvCell(`RSA Headline ${i + 1}`),
            escapeCsvCell(h),
            escapeCsvCell(buildUtmLink(liveDestinationUrl, activeUtmCampaign, 'cpc', `google_rsa_h${i + 1}`))
          ].join(',')
        );
      });
      (activeCampaign.copySuite.googleSearchAds?.descriptions || []).forEach((d, i) => {
        csvRows.push(
          [
            escapeCsvCell('Google Search RSA Description'),
            escapeCsvCell('Google CPC'),
            escapeCsvCell(`RSA Description ${i + 1}`),
            escapeCsvCell(d),
            escapeCsvCell(buildUtmLink(liveDestinationUrl, activeUtmCampaign, 'cpc', `google_rsa_d${i + 1}`))
          ].join(',')
        );
      });
      copyFolder?.file('ad-copy-and-utms.csv', csvRows.join('\n'));

      // 3. Automated Email Sequence Markdown
      const emailMd = [
        `# ${activeCampaign.name} — Email Follow-Up Sequence`,
        '',
        ...activeCampaign.copySuite.emailMarketingCopy.map(
          (em) => `## ${em.step}\n**Subject:** ${em.subject}\n\n${em.body}\n\n---\n`
        )
      ].join('\n');
      copyFolder?.file('email-sequence.md', emailMd);

      // 4. Compiled Destination Page HTML snapshot (when Page Architect is ready)
      if (compiledActivePageHtml) {
        zip.file('destination-page.html', compiledActivePageHtml);
      }

      // 5. Master Launch Blueprint Spec
      const specMd = [
        `# ${activeCampaign.name} — Campaign Launch Kit`,
        ``,
        `- **Status:** ${activeCampaign.status}`,
        `- **Funnel Framework:** ${activeCampaign.funnelFramework}`,
        `- **Primary Destination URL:** ${liveDestinationUrl}`,
        `- **Subdomain Slug:** ${activeCampaign.subdomainSlug || 'Not set'}`,
        `- **Custom Domain:** ${activeCampaign.customDomain || 'None connected'}`,
        `- **UTM Campaign Key:** ${activeUtmCampaign}`,
        ``,
        `## Strategy Summary`,
        `**Positioning:** ${activeCampaign.strategy.positioning}`,
        `**Core Message:** ${activeCampaign.strategy.coreMessage}`,
        `**Distribution Strategy:** ${activeCampaign.strategy.distributionStrategy}`,
        ``,
        `## Creative Briefs`,
        ...activeCampaign.creativeBriefs.map(
          (b) =>
            `### ${b.conceptName} (${b.aspectRatio} · ${b.platform})\n- **Headline:** ${b.headline}\n- **CTA:** ${b.cta}\n- **Direction:** ${b.visualDirection}\n- **UTM Content:** ${b.utmContent || 'creative'}\n`
        )
      ].join('\n');
      zip.file('LAUNCH_BLUEPRINT.md', specMd);

      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${slugifyCampaignUtm(activeCampaign.name)}-launch-kit.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Complete Launch Kit (.zip) exported with creatives, CSV UTMs, emails & specs!');
    } catch (err: any) {
      toast.error(err?.message || 'Failed exporting Launch Kit.');
    } finally {
      setAiBusyAction(null);
    }
  };

  // =========================================================================
  // CAMPAIGN VAULT ACTIONS (CREATE / LOAD / DELETE)
  // =========================================================================

  const ensureStudioDataHydrated = (camp: Campaign): Campaign => {
    if (camp.studioData) return camp;
    const sd = buildInitialStudioDataFromBrand({
      blueprint,
      profile,
      userEmail: user?.email,
      platforms: camp.platforms && camp.platforms.length > 0 ? camp.platforms : ['facebook', 'instagram']
    });
    return {
      ...camp,
      platforms: sd!.platforms,
      wizardStep: camp.wizardStep || 1,
      studioStatus: camp.studioStatus || 'draft',
      startDate: camp.startDate || sd!.budget.startDate,
      endDate: camp.endDate || sd!.budget.endDate,
      studioData: sd
    };
  };

  const handlePersistStudioCampaign = async (overrideCampaign: Campaign, silent = false) => {
    setIsSaving(true);
    try {
      const saved = await saveFullStudioCampaign(overrideCampaign);
      setActiveCampaign(saved);
      setCampaigns((list) => [saved, ...list.filter((c) => c.id !== saved.id)]);
      setLastSavedLabel(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      if (!silent) {
        toast.success('Campaign saved to Cloud Workspace.');
      }
    } catch (err: any) {
      if (!silent) {
        toast.error(err?.message || 'Could not save campaign.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateNewCampaign = async (options?: { template?: CampaignTemplateDefinition }) => {
    const uid = auth.currentUser?.uid || user?.uid || '';
    const tpl = options?.template;
    const objMeta = AD_STUDIO_OBJECTIVES.find((o) => o.id === (tpl?.objective || newWizardObjective));
    const defaultTitle = tpl
      ? `${directorContext.businessName} — ${tpl.name}`
      : `${directorContext.businessName} — New Ad Campaign`;
    const title = tpl ? defaultTitle : newCampTitle.trim() || defaultTitle;

    const fresh = createNewStudioCampaign({
      name: title,
      userId: uid,
      projectId: directorContext.projectId,
      blueprint,
      profile,
      userEmail: user?.email,
      platforms: tpl?.recommendedPlatforms || newWizardPlatforms,
      adObjective: tpl?.objective || newWizardObjective,
      template: tpl
    });

    const persisted = await saveFullStudioCampaign(fresh);
    setCampaigns((prev) => [persisted, ...prev]);
    setActiveCampaign(persisted);
    setCurrentStage(1);
    setNewCampObjective(objMeta?.legacyObjective || newCampObjective);
    setNewCampTitle('');
    setIsNewCampaignModalOpen(false);
    setStudioViewMode('wizard');
    toast.success(`Created "${persisted.name}"`);
  };

  const handleContinueCampaignInWizard = (camp: Campaign) => {
    const hydrated = ensureStudioDataHydrated(camp);
    setActiveCampaign(hydrated);
    setStudioViewMode('wizard');
  };

  const handleOpenFunnelPipeline = (camp: Campaign) => {
    setActiveCampaign(camp);
    setCurrentStage(Math.min(8, Math.max(1, camp.currentStage || 1)));
    setDestinationMode(camp.destinationConfig?.mode || 'page_architect');
    setStudioViewMode('funnel');
  };

  const handleDuplicateCampaign = async (camp: Campaign) => {
    const hydrated = ensureStudioDataHydrated(camp);
    const cloned: Campaign = {
      ...hydrated,
      id: `camp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: `${hydrated.name} (Copy)`,
      status: 'draft',
      studioStatus: 'draft',
      brief: {
        ...hydrated.brief,
        campaignName: `${hydrated.brief.campaignName || hydrated.name} (Copy)`
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    const saved = await saveFullStudioCampaign(cloned);
    setCampaigns((prev) => [saved, ...prev]);
    toast.success(`Duplicated "${camp.name}"`);
  };

  const handleArchiveToggleCampaign = async (camp: Campaign) => {
    const isCurrentlyArchived = camp.status === 'archived' || camp.studioStatus === 'archived';
    const nextStatus = isCurrentlyArchived ? 'draft' : 'archived';
    const updated: Campaign = {
      ...camp,
      status: nextStatus,
      studioStatus: nextStatus,
      updatedAt: new Date().toISOString()
    };
    const saved = await saveFullStudioCampaign(updated);
    setCampaigns((prev) => [saved, ...prev.filter((c) => c.id !== saved.id)]);
    if (activeCampaign?.id === saved.id) setActiveCampaign(saved);
    toast.success(isCurrentlyArchived ? `Restored "${camp.name}"` : `Archived "${camp.name}"`);
  };

  const handleDeleteCampaign = async (id: string) => {
    await deleteCampaignFromFirestore(id);
    const remaining = campaigns.filter((c) => c.id !== id);
    setCampaigns(remaining);
    if (activeCampaign?.id === id) {
      setActiveCampaign(remaining[0] || null);
      if (remaining[0]) {
        setCurrentStage(Math.min(8, Math.max(1, remaining[0].currentStage || 1)));
      } else {
        setStudioViewMode('hub');
      }
    }
    toast.success('Campaign deleted.');
  };

  const handleSaveAsTemplate = async (camp: Campaign) => {
    const sd = camp.studioData;
    if (!sd) {
      toast.info('Add campaign strategy details before saving as a template.');
      return;
    }
    const objMeta = AD_STUDIO_OBJECTIVES.find((o) => o.id === sd.adObjective);
    const tpl: CampaignTemplateDefinition = {
      id: `utpl_${Date.now().toString(36)}`,
      name: camp.name,
      category: 'My Templates',
      objective: sd.adObjective,
      description: sd.businessInfo.offerValueProp || `Reusable campaign setup for ${sd.businessInfo.businessName}`,
      recommendedPlatforms: sd.platforms,
      defaultAngle: sd.businessInfo.campaignAngle || 'Direct customer outcome angle',
      copyAngles: ['benefit_driven', 'problem_solution'],
      defaultDurationDays: sd.budget.durationDays || objMeta?.recommendedDurationDays || 14,
      audienceHints: sd.targeting.interests.slice(0, 6),
      creativeTip: sd.aiStrategy.creativeStrategy || 'Keep creative headline legible on mobile.',
      isCustom: true
    };
    const saved = await saveUserCampaignTemplate(tpl);
    setCustomTemplates((prev) => [saved, ...prev.filter((t) => t.id !== saved.id)]);
    toast.success(`Saved "${saved.name}" to My Campaign Templates!`);
  };

  const handleSaveCalendarItem = async (
    entry: Omit<CampaignCalendarEntry, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => {
    const saved = await saveCampaignCalendarEntry(entry);
    setCalendarEntries((prev) => [saved, ...prev.filter((e) => e.id !== saved.id)]);
    toast.success('Calendar plan updated.');
  };

  const handleDeleteCalendarItem = async (entryId: string) => {
    await deleteCampaignCalendarEntry(entryId);
    setCalendarEntries((prev) => prev.filter((e) => e.id !== entryId));
    toast.success('Removed calendar entry.');
  };

  if (isLoadingCampaigns) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 p-8">
        <Loader2 className="w-7 h-7 animate-spin text-[#FF9B35]" />
        <p className={cn('text-sm font-medium', isDark ? 'text-zinc-300' : 'text-[#52545A]')}>
          Loading your Campaign Studio Workspace...
        </p>
      </div>
    );
  }

  const cardBg = isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-100' : 'bg-white border-[#E8E4DC] text-[#17191D] shadow-xs';
  const mutedText = isDark ? 'text-zinc-400' : 'text-[#777A80]';
  const inputCls = cn(
    'w-full px-3.5 py-2.5 rounded-xl border text-sm transition focus:outline-none focus:ring-2 focus:ring-[#FF9B35]/25 focus:border-[#FF9B35]',
    isDark
      ? 'bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-500'
      : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D] placeholder:text-[#777A80]/60'
  );

  const primaryHook = activeCampaign ? getActiveHeroHeadline() : '';
  const pageArchitectHeroHeadline =
    pageArchitectState?.pageSectionsMap?.[pageArchitectState.funnelPages[0]?.id]?.find((s) => s.type === 'hero')
      ?.headline || '';
  const isMessageMatched =
    Boolean(pageArchitectHeroHeadline) &&
    pageArchitectHeroHeadline.trim().toLowerCase() === primaryHook.trim().toLowerCase();

  // Render New Campaign Modal + Hub / Wizard / Templates / Calendar when not in Funnel Pipeline mode
  const renderNewCampaignModal = () =>
    isNewCampaignModalOpen ? (
      <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
        <div className={cn('w-full max-w-lg rounded-3xl border p-6 space-y-4', cardBg)}>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold">Create Ad Campaign</h3>
              <p className={cn('text-xs mt-0.5', mutedText)}>
                Launch the guided 10-step wizard pre-filled with your Brand DNA.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsNewCampaignModalOpen(false)}
              className={cn('p-1.5 rounded-full transition-colors cursor-pointer', isDark ? 'hover:bg-zinc-800' : 'hover:bg-[#F2EFE9]')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Campaign Name</label>
            <input
              className={inputCls}
              value={newCampTitle}
              onChange={(e) => setNewCampTitle(e.target.value)}
              placeholder={`${directorContext.businessName} — Launch Ad Campaign`}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Target Platforms</label>
            <div className="grid grid-cols-3 gap-2">
              {AD_PLATFORMS.map((plat) => {
                const selected = newWizardPlatforms.includes(plat.id);
                return (
                  <button
                    key={plat.id}
                    type="button"
                    onClick={() =>
                      setNewWizardPlatforms((prev) =>
                        prev.includes(plat.id)
                          ? prev.length > 1
                            ? prev.filter((p) => p !== plat.id)
                            : prev
                          : [...prev, plat.id]
                      )
                    }
                    className={cn(
                      'px-3 py-2 rounded-xl border text-xs font-semibold transition cursor-pointer',
                      selected
                        ? isDark
                          ? 'bg-[#FF9B35]/15 border-[#FF9B35] text-white'
                          : 'bg-[#FFF5EC] border-[#FF9B35] text-[#17191D]'
                        : isDark
                        ? 'bg-zinc-950 border-zinc-800 text-zinc-400'
                        : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#52545A]'
                    )}
                  >
                    {plat.name}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Campaign Objective</label>
            <select
              className={inputCls}
              value={newWizardObjective}
              onChange={(e) => setNewWizardObjective(e.target.value as AdStudioObjectiveId)}
            >
              {AD_STUDIO_OBJECTIVES.map((obj) => (
                <option key={obj.id} value={obj.id}>
                  {obj.label} ({obj.metaEquivalent})
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setIsNewCampaignModalOpen(false);
                setStudioViewMode('templates');
              }}
              className={cn('text-xs font-semibold underline cursor-pointer', mutedText)}
            >
              Or pick from 10 Campaign Templates →
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsNewCampaignModalOpen(false)}
                className={cn('px-4 py-2 rounded-full border text-xs font-semibold cursor-pointer', isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-[#E8E4DC] hover:bg-[#F2EFE9]')}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleCreateNewCampaign()}
                className="px-5 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold shadow-sm cursor-pointer"
              >
                Start Guided Wizard
              </button>
            </div>
          </div>
        </div>
      </div>
    ) : null;

  if (studioViewMode !== 'funnel' || !activeCampaign) {
    return (
      <div className={cn('min-h-screen pb-16', isDark ? 'bg-[#09090b] text-zinc-100' : 'bg-[#F8F7F4] text-[#17191D]')}>
        {studioViewMode !== 'wizard' && (
          <div className={cn('border-b sticky top-0 z-30 backdrop-blur-md', isDark ? 'bg-[#09090b]/95 border-zinc-800' : 'bg-white/95 border-[#E8E4DC]')}>
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {(['hub', 'templates', 'calendar'] as const).map((tab) => {
                  const label =
                    tab === 'hub' ? 'Campaign Hub' : tab === 'templates' ? 'Templates Library' : 'Planning Calendar';
                  const active = studioViewMode === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setStudioViewMode(tab)}
                      className={cn(
                        'px-4 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer whitespace-nowrap',
                        active
                          ? isDark
                            ? 'bg-white text-[#17191D] border-white shadow-xs'
                            : 'bg-[#17191D] text-white border-[#17191D] shadow-xs'
                          : isDark
                          ? 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                          : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#52545A] hover:bg-[#F2EFE9]'
                      )}
                    >
                      {label}
                    </button>
                  );
                })}
                {activeCampaign && (
                  <button
                    type="button"
                    onClick={() => handleOpenFunnelPipeline(activeCampaign)}
                    className={cn(
                      'px-4 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer whitespace-nowrap',
                      isDark ? 'border-zinc-800 text-zinc-300 hover:bg-zinc-800' : 'border-[#E8E4DC] bg-white text-[#52545A] hover:bg-[#F2EFE9]'
                    )}
                  >
                    Funnel & Domain Pipeline
                  </button>
                )}
              </div>

              <div
                className={cn(
                  'px-3.5 py-1.5 rounded-full border text-xs font-semibold tabular-nums flex items-center gap-1.5 whitespace-nowrap shrink-0',
                  isDark ? 'bg-zinc-900 border-zinc-800 text-[#FF9B35]' : 'bg-[#FFF5EC] border-[#FF9B35]/30 text-[#17191D]'
                )}
              >
                <Zap className="w-3.5 h-3.5 text-[#FF9B35]" />
                {credits ?? 0} Credits
              </div>
            </div>
          </div>
        )}

        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
          {studioViewMode === 'hub' && (
            <CampaignDashboardHub
              campaigns={campaigns}
              isDark={isDark}
              onCreateNew={() => setIsNewCampaignModalOpen(true)}
              onContinueCampaign={handleContinueCampaignInWizard}
              onOpenTemplates={() => setStudioViewMode('templates')}
              onOpenCalendar={() => setStudioViewMode('calendar')}
              onDuplicateCampaign={handleDuplicateCampaign}
              onArchiveToggleCampaign={handleArchiveToggleCampaign}
              onDeleteCampaign={handleDeleteCampaign}
              onOpenFunnelMode={handleOpenFunnelPipeline}
            />
          )}

          {studioViewMode === 'templates' && (
            <CampaignTemplatesView
              customTemplates={customTemplates}
              isDark={isDark}
              onSelectTemplate={(template) => handleCreateNewCampaign({ template })}
              onBack={() => setStudioViewMode('hub')}
            />
          )}

          {studioViewMode === 'calendar' && (
            <CampaignCalendarView
              campaigns={campaigns}
              entries={calendarEntries}
              isDark={isDark}
              onBack={() => setStudioViewMode('hub')}
              onSaveEntry={handleSaveCalendarItem}
              onDeleteEntry={handleDeleteCalendarItem}
              onOpenCampaign={handleContinueCampaignInWizard}
            />
          )}

          {studioViewMode === 'wizard' && activeCampaign && (
            <CampaignWizardWorkspace
              campaign={ensureStudioDataHydrated(activeCampaign)}
              blueprint={blueprint}
              profile={profile}
              userEmail={user?.email}
              credits={credits ?? 0}
              isDark={isDark}
              onSyncCredits={syncCreditsBalance}
              onChangeCampaign={(updated) => {
                setActiveCampaign(updated);
                setCampaigns((list) => [updated, ...list.filter((c) => c.id !== updated.id)]);
              }}
              onPersistCampaign={handlePersistStudioCampaign}
              onSaveAsTemplate={handleSaveAsTemplate}
              onBackToDashboard={() => setStudioViewMode('hub')}
            />
          )}
        </div>

        {renderNewCampaignModal()}
      </div>
    );
  }

  return (
    <div className={cn('min-h-screen pb-16', isDark ? 'bg-[#09090b] text-zinc-100' : 'bg-[#F8F7F4] text-[#17191D]')}>
      {/* =================================================================== */}
      {/* TOP WORKSPACE CONTROL BAR (FUNNEL & DOMAIN PIPELINE MODE) */}
      {/* =================================================================== */}
      <div className={cn('border-b sticky top-0 z-30 backdrop-blur-md', isDark ? 'bg-[#09090b]/95 border-zinc-800' : 'bg-white/95 border-[#E8E4DC]')}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setStudioViewMode('hub')}
              className={cn(
                'px-3 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition',
                isDark ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-200' : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]'
              )}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Studio Hub
            </button>
            <div className="w-9 h-9 rounded-full bg-nc-gradient text-white flex items-center justify-center shrink-0 shadow-xs">
              <Megaphone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-extrabold tracking-tight truncate">
                  {activeCampaign.name}
                </h1>
                <span
                  className={cn(
                    'text-[11px] font-semibold uppercase tracking-wider shrink-0',
                    activeCampaign.status === 'active'
                      ? isDark
                        ? 'text-emerald-400'
                        : 'text-emerald-700'
                      : mutedText
                  )}
                >
                  · {activeCampaign.status === 'active' ? 'Live' : 'Draft'}
                </span>
              </div>
              <p className={cn('text-xs truncate', mutedText)}>
                {liveDestinationUrl} · <span className="tabular-nums">{campaigns.length}</span> saved campaign{campaigns.length === 1 ? '' : 's'}
                {lastSavedLabel ? ` · Saved ${lastSavedLabel}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            <div
              className={cn(
                'px-3.5 py-1.5 rounded-full border text-xs font-semibold tabular-nums flex items-center gap-1.5 whitespace-nowrap shrink-0',
                isDark ? 'bg-zinc-900 border-zinc-800 text-[#FF9B35]' : 'bg-[#FFF5EC] border-[#FF9B35]/30 text-[#17191D]'
              )}
            >
              <Zap className="w-3.5 h-3.5 text-[#FF9B35]" />
              {credits ?? 0} Credits
            </div>

            <button
              type="button"
              onClick={() => setIsVaultOpen(true)}
              className={cn(
                'px-3.5 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0',
                isDark ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-200' : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]'
              )}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              Campaign Vault ({campaigns.length})
            </button>

            <button
              type="button"
              onClick={() => setIsNewCampaignModalOpen(true)}
              className={cn(
                'px-3.5 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0',
                isDark ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-200' : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]'
              )}
            >
              <Plus className="w-3.5 h-3.5" />
              New Campaign
            </button>

            <button
              type="button"
              disabled={isSaving}
              onClick={() => handlePersistCampaign()}
              className={cn(
                'px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0',
                isDark ? 'bg-white hover:bg-zinc-200 text-[#17191D]' : 'bg-[#17191D] hover:bg-[#2a2d35] text-white'
              )}
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save to Cloud
            </button>
          </div>
        </div>

        {/* 8-Stage Pipeline Stepper */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-3 overflow-x-auto">
          <div className="flex items-center gap-1.5 min-w-max">
            {STAGES.map((st) => {
              const isActive = currentStage === st.id;
              const isDone = (activeCampaign.completedStages || []).includes(st.id);
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setCurrentStage(st.id)}
                  className={cn(
                    'px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0 border cursor-pointer',
                    isActive
                      ? isDark
                        ? 'bg-white text-[#17191D] border-white shadow-sm'
                        : 'bg-[#17191D] text-white border-[#17191D] shadow-sm'
                      : isDone
                      ? isDark
                        ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300 hover:bg-emerald-950/60'
                        : 'bg-emerald-50/80 border-emerald-200 text-emerald-800 hover:bg-emerald-100/70'
                      : isDark
                      ? 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#52545A] hover:bg-[#F2EFE9] hover:text-[#17191D]'
                  )}
                >
                  {isDone && !isActive && <Check className="w-3 h-3 shrink-0" />}
                  {st.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* HIDDEN HIGH-RES EXPORT CANVAS REFS FOR STAGE 6 PNGs & LAUNCH KIT */}
      {/* =================================================================== */}
      <div
        aria-hidden="true"
        style={{ position: 'fixed', left: '-10000px', top: 0, pointerEvents: 'none', opacity: 0 }}
      >
        {(activeCampaign.creatives || []).map((cr) => (
          <div key={`export-${cr.id}`}>
            <AdCanvasCard
              concept={productionCreativeToAdConcept(cr, activeCampaign)}
              businessName={activeCampaign.brief.businessName || directorContext.businessName}
              logoUrl={directorContext.brandAssets?.logoUrl}
              forwardRef={(el) => {
                exportCardRefs.current[cr.id] = el;
              }}
            />
          </div>
        ))}
      </div>

      {/* =================================================================== */}
      {/* STAGE BODIES */}
      {/* =================================================================== */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* STAGE 1: BUSINESS & BRAND FOUNDATION */}
        {currentStage === 1 && (
          <div className={cn('rounded-3xl border p-6 sm:p-7 space-y-6', cardBg)}>
            <div className={cn('flex flex-wrap items-start justify-between gap-4 border-b pb-4', isDark ? 'border-zinc-800' : 'border-[#E8E4DC]')}>
              <div>
                <h2 className="text-xl font-extrabold tracking-tight">Stage 1 · Brand & Positioning Foundation</h2>
                <p className={cn('text-sm mt-1', mutedText)}>
                  Confirm brand identity and tokens feeding into AI Strategy, Copy, Creative Briefs, and Visual Ads.
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const completedStages = Array.from(new Set([...(activeCampaign.completedStages || []), 1])).sort();
                  await handlePersistCampaign({ ...activeCampaign, completedStages, currentStage: 2 }, true);
                  setCurrentStage(2);
                }}
                className={cn(
                  'px-5 py-2.5 rounded-full text-sm font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 transition-colors',
                  isDark ? 'bg-white hover:bg-zinc-200 text-[#17191D]' : 'bg-[#17191D] hover:bg-[#2a2d35] text-white'
                )}
              >
                Continue to Campaign Brief
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5">Business / Brand Name</label>
                <input
                  className={inputCls}
                  value={activeCampaign.brief.businessName || ''}
                  onChange={(e) => patchBrief({ businessName: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5">Industry & Niche</label>
                <input
                  className={inputCls}
                  value={activeCampaign.brief.industry || ''}
                  onChange={(e) => patchBrief({ industry: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5">Ideal Customer Profile (ICP)</label>
                <input
                  className={inputCls}
                  value={activeCampaign.brief.targetAudience}
                  onChange={(e) => patchBrief({ targetAudience: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5">Brand Voice & Copy Tone</label>
                <input
                  className={inputCls}
                  value={activeCampaign.brief.brandVoice || ''}
                  onChange={(e) => patchBrief({ brandVoice: e.target.value })}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5">Core Value Proposition</label>
                <textarea
                  rows={2}
                  className={inputCls}
                  value={activeCampaign.brief.coreValueProp || ''}
                  onChange={(e) => patchBrief({ coreValueProp: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5">Primary Brand Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={activeCampaign.brief.brandColors?.primary || '#1D4ED8'}
                    onChange={(e) =>
                      patchBrief({
                        brandColors: {
                          primary: e.target.value,
                          secondary: activeCampaign.brief.brandColors?.secondary || '#141413'
                        }
                      })
                    }
                    className="w-10 h-10 rounded cursor-pointer border-0 bg-transparent"
                  />
                  <input
                    className={inputCls}
                    value={activeCampaign.brief.brandColors?.primary || '#1D4ED8'}
                    onChange={(e) =>
                      patchBrief({
                        brandColors: {
                          primary: e.target.value,
                          secondary: activeCampaign.brief.brandColors?.secondary || '#141413'
                        }
                      })
                    }
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5">Secondary / Ink Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={activeCampaign.brief.brandColors?.secondary || '#141413'}
                    onChange={(e) =>
                      patchBrief({
                        brandColors: {
                          primary: activeCampaign.brief.brandColors?.primary || '#1D4ED8',
                          secondary: e.target.value
                        }
                      })
                    }
                    className="w-10 h-10 rounded cursor-pointer border-0 bg-transparent"
                  />
                  <input
                    className={inputCls}
                    value={activeCampaign.brief.brandColors?.secondary || '#141413'}
                    onChange={(e) =>
                      patchBrief({
                        brandColors: {
                          primary: activeCampaign.brief.brandColors?.primary || '#1D4ED8',
                          secondary: e.target.value
                        }
                      })
                    }
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STAGE 2: CAMPAIGN BRIEF & FUNNEL ARCHITECTURE */}
        {currentStage === 2 && (
          <div className={cn('rounded-3xl border p-6 sm:p-7 space-y-6', cardBg)}>
            <div className={cn('flex flex-wrap items-start justify-between gap-4 border-b pb-4', isDark ? 'border-zinc-800' : 'border-[#E8E4DC]')}>
              <div>
                <h2 className="text-xl font-extrabold tracking-tight">Stage 2 · Campaign Brief & Funnel Framework</h2>
                <p className={cn('text-sm mt-1', mutedText)}>
                  Configure the core offer, UTM campaign key, subdomain host, and funnel blueprint before synthesizing Strategy with AI.
                </p>
              </div>
              <button
                type="button"
                disabled={aiBusyAction === 'strategy'}
                onClick={() => handleRunStage3Strategy(true)}
                className="px-5 py-2.5 rounded-full bg-nc-gradient hover:opacity-95 text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-60 shadow-sm cursor-pointer whitespace-nowrap shrink-0 transition-opacity"
              >
                {aiBusyAction === 'strategy' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                Synthesize Strategy with AI (5 Credits)
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5">Campaign Name</label>
                <input
                  className={inputCls}
                  value={activeCampaign.brief.campaignName}
                  onChange={(e) => {
                    const val = e.target.value;
                    patchBrief({ campaignName: val });
                    patchActiveCampaign({ utmSlug: slugifyCampaignUtm(val, 'campaign') });
                  }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5">Primary Action / CTA</label>
                <input
                  className={inputCls}
                  value={activeCampaign.brief.desiredAction}
                  onChange={(e) => patchBrief({ desiredAction: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5">Product / Service Focus</label>
                <input
                  className={inputCls}
                  value={activeCampaign.brief.productService}
                  onChange={(e) => patchBrief({ productService: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5">Subdomain Slug (`/site/...`)</label>
                <input
                  className={inputCls}
                  value={activeCampaign.subdomainSlug || ''}
                  onChange={(e) =>
                    patchActiveCampaign({ subdomainSlug: slugifySubdomainHost(e.target.value) })
                  }
                  placeholder="my-campaign"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5">UTM Campaign Key (`utm_campaign`)</label>
                <input
                  className={inputCls}
                  value={activeCampaign.utmSlug || ''}
                  onChange={(e) => patchActiveCampaign({ utmSlug: slugifyCampaignUtm(e.target.value) })}
                  placeholder="q4_launch"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5">Offer Hook & Risk Reversal</label>
                <input
                  className={inputCls}
                  value={activeCampaign.brief.offer}
                  onChange={(e) => patchBrief({ offer: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5">Primary Buyer Friction</label>
                <input
                  className={inputCls}
                  value={activeCampaign.brief.mainProblem}
                  onChange={(e) => patchBrief({ mainProblem: e.target.value })}
                />
              </div>
            </div>

            {/* 5 Funnel Architecture Frameworks */}
            <div className="space-y-3">
              <label className="block text-xs font-semibold uppercase tracking-wider">Select Funnel Architecture</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {FUNNEL_FRAMEWORKS.map((fw) => {
                  const selected = (activeCampaign.funnelFramework || activeCampaign.brief.funnelFramework) === fw.id;
                  return (
                    <button
                      key={fw.id}
                      type="button"
                      onClick={() => patchBrief({ funnelFramework: fw.id })}
                      className={cn(
                        'text-left p-4 rounded-2xl border transition flex flex-col justify-between gap-2 cursor-pointer',
                        selected
                          ? isDark
                            ? 'bg-[#FF9B35]/10 border-[#FF9B35] ring-1 ring-[#FF9B35]'
                            : 'bg-[#FFF5EC] border-[#FF9B35] ring-1 ring-[#FF9B35]'
                          : isDark
                          ? 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                          : 'bg-[#F8F7F4] border-[#E8E4DC] hover:border-[#17191D]/40'
                      )}
                    >
                      <div className="space-y-1.5">
                        <span className={cn('text-[10px] font-bold uppercase tracking-wider', selected ? 'text-[#FF9B35]' : mutedText)}>
                          {fw.badge}
                        </span>
                        <h3 className="text-sm font-bold">{fw.name}</h3>
                        <p className={cn('text-xs leading-relaxed', mutedText)}>{fw.desc}</p>
                      </div>
                      <div className={cn('text-[11px] font-semibold pt-2 border-t', isDark ? 'border-zinc-800 text-zinc-300' : 'border-[#E8E4DC] text-[#52545A]')}>
                        KPI: {fw.metric}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* STAGE 3: STRATEGY ARCHITECTURE */}
        {currentStage === 3 && (
          <div className={cn('rounded-3xl border p-6 sm:p-7 space-y-6', cardBg)}>
            <div className={cn('flex flex-wrap items-start justify-between gap-4 border-b pb-4', isDark ? 'border-zinc-800' : 'border-[#E8E4DC]')}>
              <div>
                <h2 className="text-xl font-extrabold tracking-tight">Stage 3 · Strategy Architecture</h2>
                <p className={cn('text-sm mt-1', mutedText)}>
                  Edit positioning, segments, or conversion angle—Stage 4 copy generation pulls directly from these approved fields.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={aiBusyAction !== null}
                  onClick={() => handleRunStage3Strategy(false)}
                  className={cn(
                    'px-4 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0',
                    isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9]'
                  )}
                >
                  {aiBusyAction === 'strategy' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  Regenerate Strategy (5 Credits)
                </button>
                <button
                  type="button"
                  disabled={aiBusyAction !== null}
                  onClick={() => handleRunStage4Copy(true)}
                  className="px-5 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {aiBusyAction === 'copy' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  Approve Strategy & Generate Copy (5 Credits)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5">Strategic Positioning</label>
                <textarea
                  rows={3}
                  className={inputCls}
                  value={activeCampaign.strategy.positioning}
                  onChange={(e) =>
                    patchActiveCampaign({
                      strategy: { ...activeCampaign.strategy, positioning: e.target.value }
                    })
                  }
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5">Core Umbrella Message</label>
                <textarea
                  rows={3}
                  className={inputCls}
                  value={activeCampaign.strategy.coreMessage}
                  onChange={(e) =>
                    patchActiveCampaign({
                      strategy: { ...activeCampaign.strategy, coreMessage: e.target.value }
                    })
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(['cold', 'warm', 'hot'] as const).map((temp) => (
                <div key={temp} className={cn('p-4 rounded-2xl border', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]')}>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-2">
                    {temp === 'cold' ? 'Cold Audience Hook' : temp === 'warm' ? 'Warm Consideration Angle' : 'Hot Buyer Trigger'}
                  </label>
                  <textarea
                    rows={3}
                    className={inputCls}
                    value={activeCampaign.strategy.audienceSegmentation[temp]}
                    onChange={(e) =>
                      patchActiveCampaign({
                        strategy: {
                          ...activeCampaign.strategy,
                          audienceSegmentation: {
                            ...activeCampaign.strategy.audienceSegmentation,
                            [temp]: e.target.value
                          }
                        }
                      })
                    }
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className={cn('p-4 rounded-2xl border space-y-3', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]')}>
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[#FF9B35]" /> Channel Mix & Allocation
                </h3>
                <div className="space-y-2.5">
                  {activeCampaign.strategy.marketingChannels.map((ch, idx) => (
                    <div key={idx} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span>{ch.channel}</span>
                        <span className="tabular-nums text-[#FF9B35]">{ch.budgetPercent}%</span>
                      </div>
                      <div className={cn('w-full h-1.5 rounded-full overflow-hidden', isDark ? 'bg-zinc-800' : 'bg-[#E8E4DC]')}>
                        <div className="h-full bg-nc-gradient" style={{ width: `${Math.min(100, ch.budgetPercent)}%` }} />
                      </div>
                      <p className={cn('text-xs', mutedText)}>{ch.role}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className={cn('p-4 rounded-2xl border space-y-3', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]')}>
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Target className="w-4 h-4 text-emerald-500" /> Target KPIs & Measurement
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeCampaign.strategy.measurementRecommendations.map((m, idx) => (
                    <div key={idx} className={cn('p-3 rounded-xl border', isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#E8E4DC]')}>
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[#FF9B35]">{m.target}</div>
                      <div className="text-xs font-bold mt-0.5">{m.kpi}</div>
                      <p className={cn('text-[11px] mt-1', mutedText)}>{m.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STAGE 4: CAMPAIGN COPY SUITE + AUTO UTM BUILDER + GOOGLE RSA + EMAIL DRIP */}
        {currentStage === 4 && (
          <div className={cn('rounded-3xl border p-6 sm:p-7 space-y-6', cardBg)}>
            <div className={cn('flex flex-wrap items-start justify-between gap-4 border-b pb-4', isDark ? 'border-zinc-800' : 'border-[#E8E4DC]')}>
              <div>
                <h2 className="text-xl font-extrabold tracking-tight">Stage 4 · Copy Suite & Automatic UTM Link Builder</h2>
                <p className={cn('text-sm mt-1', mutedText)}>
                  All angles (PAS, AIDA, Benefit-Led, Story, Google RSA, Email Sequence) are editable and auto-tagged with destination UTMs.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={aiBusyAction !== null}
                  onClick={() => handleRunStage4Copy(false)}
                  className={cn(
                    'px-4 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0',
                    isDark ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-200' : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]'
                  )}
                >
                  {aiBusyAction === 'copy' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  Regenerate Copy (5 Credits)
                </button>
                <button
                  type="button"
                  disabled={aiBusyAction !== null}
                  onClick={() => handleRunStage5Briefs(true)}
                  className="px-5 py-2.5 rounded-full bg-nc-gradient hover:opacity-95 text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-60 shadow-sm transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  {aiBusyAction === 'briefs' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  Approve Copy & Build Creative Briefs (2 Credits)
                </button>
              </div>
            </div>

            {/* Ad Headlines (with Message-Match Hook Selection) */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold flex flex-wrap items-center justify-between gap-2">
                <span>Ad Headlines & Hooks</span>
                <span className={cn('text-xs font-normal', mutedText)}>Primary hook #1 auto-syncs to Stage 7 Hero for Message Match</span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {activeCampaign.copySuite.adHeadlines.map((hl, idx) => {
                  const utmUrl = buildUtmLink(
                    liveDestinationUrl,
                    activeUtmCampaign,
                    'paid_social',
                    hl.utmContent || `hook_${idx + 1}`
                  );
                  return (
                    <div key={hl.id} className={cn('p-4 rounded-2xl border space-y-2.5', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]')}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[#FF9B35]">
                          {hl.category || hl.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyWithFeedback(hl.text, `hl-${hl.id}`, 'Headline')}
                          className="text-xs font-semibold text-[#FF9B35] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          {copiedId === `hl-${hl.id}` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          Copy
                        </button>
                      </div>
                      <input
                        className={inputCls}
                        value={hl.text}
                        onChange={(e) => {
                          const next = [...activeCampaign.copySuite.adHeadlines];
                          next[idx] = { ...next[idx], text: e.target.value };
                          patchActiveCampaign({ copySuite: { ...activeCampaign.copySuite, adHeadlines: next } });
                        }}
                      />
                      <div className={cn('flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl text-[11px] border', isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-300' : 'bg-white border-[#E8E4DC] text-[#52545A]')}>
                        <span className="truncate font-mono">{utmUrl}</span>
                        <button
                          type="button"
                          onClick={() => copyWithFeedback(utmUrl, `utm-hl-${hl.id}`, 'UTM Link')}
                          className="shrink-0 font-semibold text-[#FF9B35] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Link2 className="w-3 h-3" /> Copy UTM
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Primary Ad Body Copy Cards (PAS, AIDA, Benefit-Led, Story) */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold">Primary Ad Texts (PAS · AIDA · Benefit-Led · Story)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeCampaign.copySuite.primaryAdTexts.map((pat, idx) => {
                  const utmUrl = buildUtmLink(
                    liveDestinationUrl,
                    activeUtmCampaign,
                    'paid_social',
                    pat.utmContent || pat.category || `angle_${idx + 1}`
                  );
                  return (
                    <div key={pat.id} className={cn('p-4 rounded-2xl border space-y-2.5', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]')}>
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#FF9B35]">{pat.category}</span>
                          <h4 className="text-xs font-bold">{pat.title}</h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyWithFeedback(pat.text, `pat-${pat.id}`, 'Ad Body')}
                          className="text-xs font-semibold text-[#FF9B35] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          {copiedId === `pat-${pat.id}` ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          Copy
                        </button>
                      </div>
                      <textarea
                        rows={5}
                        className={inputCls}
                        value={pat.text}
                        onChange={(e) => {
                          const next = [...activeCampaign.copySuite.primaryAdTexts];
                          next[idx] = { ...next[idx], text: e.target.value };
                          patchActiveCampaign({ copySuite: { ...activeCampaign.copySuite, primaryAdTexts: next } });
                        }}
                      />
                      <div className={cn('flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl text-[11px] border', isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-300' : 'bg-white border-[#E8E4DC] text-[#52545A]')}>
                        <span className="truncate font-mono">{utmUrl}</span>
                        <button
                          type="button"
                          onClick={() => copyWithFeedback(utmUrl, `utm-pat-${pat.id}`, 'Tagged UTM URL')}
                          className="shrink-0 font-semibold text-[#FF9B35] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Link2 className="w-3 h-3" /> Copy UTM
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Google Search Responsive Ads (RSA) + Email Launch Drip */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className={cn('p-4 rounded-2xl border space-y-3', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]')}>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold">Google Search Responsive Ads (RSA)</h3>
                  <button
                    type="button"
                    onClick={() =>
                      copyWithFeedback(
                        buildUtmLink(liveDestinationUrl, activeUtmCampaign, 'cpc', 'google_rsa'),
                        'utm-rsa',
                        'Google Search UTM'
                      )
                    }
                    className="text-xs font-semibold text-[#FF9B35] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Link2 className="w-3 h-3" /> Copy Search UTM
                  </button>
                </div>
                <div className="space-y-2">
                  <div className={cn('text-[11px] font-semibold uppercase tracking-wider', mutedText)}>Headlines (Max 30 chars)</div>
                  {(activeCampaign.copySuite.googleSearchAds?.headlines || []).map((h, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        className={inputCls}
                        maxLength={30}
                        value={h}
                        onChange={(e) => {
                          const next = [...(activeCampaign.copySuite.googleSearchAds?.headlines || [])];
                          next[i] = e.target.value;
                          patchActiveCampaign({
                            copySuite: {
                              ...activeCampaign.copySuite,
                              googleSearchAds: {
                                headlines: next,
                                descriptions: activeCampaign.copySuite.googleSearchAds?.descriptions || []
                              }
                            }
                          });
                        }}
                      />
                      <span className={cn('text-[11px] font-mono tabular-nums w-12 text-right', h.length > 30 ? 'text-rose-500' : mutedText)}>
                        {h.length}/30
                      </span>
                    </div>
                  ))}
                  <div className={cn('text-[11px] font-semibold uppercase tracking-wider pt-2', mutedText)}>Descriptions (Max 90 chars)</div>
                  {(activeCampaign.copySuite.googleSearchAds?.descriptions || []).map((d, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        className={inputCls}
                        maxLength={90}
                        value={d}
                        onChange={(e) => {
                          const next = [...(activeCampaign.copySuite.googleSearchAds?.descriptions || [])];
                          next[i] = e.target.value;
                          patchActiveCampaign({
                            copySuite: {
                              ...activeCampaign.copySuite,
                              googleSearchAds: {
                                headlines: activeCampaign.copySuite.googleSearchAds?.headlines || [],
                                descriptions: next
                              }
                            }
                          });
                        }}
                      />
                      <span className={cn('text-[11px] font-mono tabular-nums w-12 text-right', d.length > 90 ? 'text-rose-500' : mutedText)}>
                        {d.length}/90
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className={cn('p-4 rounded-2xl border space-y-3', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]')}>
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#FF9B35]" /> 3-Email Automated Follow-Up Sequence
                </h3>
                <div className="space-y-3">
                  {activeCampaign.copySuite.emailMarketingCopy.map((em, idx) => (
                    <div key={em.id} className={cn('p-3.5 rounded-xl border space-y-2', isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#E8E4DC]')}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-[#FF9B35]">{em.step}</span>
                        <button
                          type="button"
                          onClick={() => copyWithFeedback(`Subject: ${em.subject}\n\n${em.body}`, `em-${em.id}`, 'Email')}
                          className="text-xs font-semibold text-[#FF9B35] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" /> Copy
                        </button>
                      </div>
                      <input
                        className={inputCls}
                        value={em.subject}
                        onChange={(e) => {
                          const next = [...activeCampaign.copySuite.emailMarketingCopy];
                          next[idx] = { ...next[idx], subject: e.target.value };
                          patchActiveCampaign({ copySuite: { ...activeCampaign.copySuite, emailMarketingCopy: next } });
                        }}
                      />
                      <textarea
                        rows={3}
                        className={inputCls}
                        value={em.body}
                        onChange={(e) => {
                          const next = [...activeCampaign.copySuite.emailMarketingCopy];
                          next[idx] = { ...next[idx], body: e.target.value };
                          patchActiveCampaign({ copySuite: { ...activeCampaign.copySuite, emailMarketingCopy: next } });
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STAGE 5: VISUAL CREATIVE BRIEFS */}
        {currentStage === 5 && (
          <div className={cn('rounded-3xl border p-6 sm:p-7 space-y-6', cardBg)}>
            <div className={cn('flex flex-wrap items-start justify-between gap-4 border-b pb-4', isDark ? 'border-zinc-800' : 'border-[#E8E4DC]')}>
              <div>
                <h2 className="text-xl font-extrabold tracking-tight">Stage 5 · Visual Creative Briefs</h2>
                <p className={cn('text-sm mt-1', mutedText)}>
                  Art direction briefs derived from Stage 4 Copy Angles. Edit any brief before producing Stage 6 ad visuals.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={aiBusyAction !== null}
                  onClick={() => handleRunStage5Briefs(false)}
                  className={cn(
                    'px-4 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0',
                    isDark ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-200' : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]'
                  )}
                >
                  {aiBusyAction === 'briefs' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  Regenerate Briefs (2 Credits)
                </button>
                <button
                  type="button"
                  disabled={aiBusyAction !== null}
                  onClick={() => handleRunStage6Visuals(true)}
                  className="px-5 py-2.5 rounded-full bg-nc-gradient hover:opacity-95 text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-60 shadow-sm transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  {aiBusyAction === 'visuals' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  Generate Advertising Visuals (5 Credits)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {activeCampaign.creativeBriefs.map((briefItem, idx) => (
                <div key={briefItem.id} className={cn('p-5 rounded-2xl border space-y-3', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]')}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#FF9B35]">{briefItem.aspectRatio} · {briefItem.platform}</span>
                    <span className={cn('text-[11px] font-mono', mutedText)}>{briefItem.utmContent || `brief_${idx + 1}`}</span>
                  </div>
                  <div>
                    <label className={cn('block text-[11px] font-semibold uppercase tracking-wider mb-1', mutedText)}>Concept Title</label>
                    <input
                      className={inputCls}
                      value={briefItem.conceptName}
                      onChange={(e) => {
                        const next = [...activeCampaign.creativeBriefs];
                        next[idx] = { ...next[idx], conceptName: e.target.value };
                        patchActiveCampaign({ creativeBriefs: next });
                      }}
                    />
                  </div>
                  <div>
                    <label className={cn('block text-[11px] font-semibold uppercase tracking-wider mb-1', mutedText)}>Canvas Headline</label>
                    <input
                      className={inputCls}
                      value={briefItem.headline}
                      onChange={(e) => {
                        const next = [...activeCampaign.creativeBriefs];
                        next[idx] = { ...next[idx], headline: e.target.value };
                        patchActiveCampaign({ creativeBriefs: next });
                      }}
                    />
                  </div>
                  <div>
                    <label className={cn('block text-[11px] font-semibold uppercase tracking-wider mb-1', mutedText)}>Supporting Copy</label>
                    <textarea
                      rows={2}
                      className={inputCls}
                      value={briefItem.supportingCopy}
                      onChange={(e) => {
                        const next = [...activeCampaign.creativeBriefs];
                        next[idx] = { ...next[idx], supportingCopy: e.target.value };
                        patchActiveCampaign({ creativeBriefs: next });
                      }}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className={cn('block text-[11px] font-semibold uppercase tracking-wider mb-1', mutedText)}>CTA Text</label>
                      <input
                        className={inputCls}
                        value={briefItem.cta}
                        onChange={(e) => {
                          const next = [...activeCampaign.creativeBriefs];
                          next[idx] = { ...next[idx], cta: e.target.value };
                          patchActiveCampaign({ creativeBriefs: next });
                        }}
                      />
                    </div>
                    <div>
                      <label className={cn('block text-[11px] font-semibold uppercase tracking-wider mb-1', mutedText)}>Ratio</label>
                      <select
                        className={inputCls}
                        value={briefItem.aspectRatio}
                        onChange={(e) => {
                          const next = [...activeCampaign.creativeBriefs];
                          next[idx] = { ...next[idx], aspectRatio: e.target.value as any };
                          patchActiveCampaign({ creativeBriefs: next });
                        }}
                      >
                        <option value="1:1">1:1 Square</option>
                        <option value="9:16">9:16 Stories</option>
                        <option value="1.91:1">1.91:1 Link Ad</option>
                        <option value="16:9">16:9 Landscape</option>
                        <option value="4:5">4:5 Portrait</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className={cn('block text-[11px] font-semibold uppercase tracking-wider mb-1', mutedText)}>Art Direction</label>
                    <textarea
                      rows={2}
                      className={inputCls}
                      value={briefItem.visualDirection}
                      onChange={(e) => {
                        const next = [...activeCampaign.creativeBriefs];
                        next[idx] = { ...next[idx], visualDirection: e.target.value };
                        patchActiveCampaign({ creativeBriefs: next });
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* STAGE 6: ADVERTISING VISUALS (SHARED AD CREATIVE STUDIO ENGINE) */}
        {currentStage === 6 && (
          <div className={cn('rounded-3xl border p-6 sm:p-7 space-y-6', cardBg)}>
            <div className={cn('flex flex-wrap items-start justify-between gap-4 border-b pb-4', isDark ? 'border-zinc-800' : 'border-[#E8E4DC]')}>
              <div>
                <h2 className="text-xl font-extrabold tracking-tight">Stage 6 · Production Advertising Visuals</h2>
                <p className={cn('text-sm mt-1', mutedText)}>
                  Powered by the shared Ads Creative Studio canvas engine. Edit, download high-res PNGs, or sync straight into Ads Studio.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={aiBusyAction !== null}
                  onClick={() => handleRunStage6Visuals(false)}
                  className={cn(
                    'px-4 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0',
                    isDark ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-200' : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]'
                  )}
                >
                  {aiBusyAction === 'visuals' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  Regenerate Visuals (5 Credits)
                </button>
                <button
                  type="button"
                  onClick={handleSyncToAdStudio}
                  className={cn(
                    'px-4 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0',
                    isDark ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-200' : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]'
                  )}
                >
                  <Layers className="w-3.5 h-3.5 text-[#FF9B35]" />
                  Sync to Ads Studio
                </button>
                {onNavigateTab && (
                  <button
                    type="button"
                    onClick={() => {
                      handleSyncToAdStudio();
                      onNavigateTab('nova_design');
                    }}
                    className={cn(
                      'px-4 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0',
                      isDark ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-200' : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]'
                    )}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open Ads Studio
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCurrentStage(7)}
                  className={cn(
                    'px-5 py-2.5 rounded-full text-sm font-semibold flex items-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0',
                    isDark ? 'bg-white hover:bg-zinc-200 text-[#17191D]' : 'bg-[#17191D] hover:bg-[#2a2d35] text-white'
                  )}
                >
                  Continue to Destination Page
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
              {activeCampaign.creatives.map((creative) => {
                const concept = productionCreativeToAdConcept(creative, activeCampaign);
                const spec = AD_FORMAT_SPECS[concept.format] || AD_FORMAT_SPECS['1:1'];
                const scaleFactor = Math.min(1, 340 / spec.previewWidth);
                const utmLink = buildUtmLink(
                  liveDestinationUrl,
                  activeUtmCampaign,
                  'paid_social',
                  creative.utmContent || creative.id
                );

                return (
                  <div
                    key={creative.id}
                    className={cn(
                      'rounded-2xl border overflow-hidden flex flex-col justify-between',
                      isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]'
                    )}
                  >
                    <div className={cn('p-4 border-b flex items-center justify-between gap-2', isDark ? 'border-zinc-800' : 'border-[#E8E4DC]')}>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{creative.title}</div>
                        <div className={cn('text-[11px] tabular-nums', mutedText)}>{spec.label} · {spec.pixelDims}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setEditingCreative(creative)}
                        className={cn(
                          'px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1 shrink-0 transition cursor-pointer',
                          isDark ? 'bg-[#FF9B35]/15 text-[#FF9B35] hover:bg-[#FF9B35]/25' : 'bg-[#FFF5EC] text-[#17191D] border border-[#FF9B35]/30 hover:bg-[#FF9B35]/15'
                        )}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5 text-[#FF9B35]" /> Edit
                      </button>
                    </div>

                    {/* Crisp scaled live preview using shared AdCanvasCard */}
                    <div className="p-4 flex items-center justify-center bg-zinc-950 min-h-[290px] overflow-hidden">
                      <div
                        style={{
                          width: `${Math.round(spec.previewWidth * scaleFactor)}px`,
                          height: `${Math.round(spec.previewHeight * scaleFactor)}px`,
                          position: 'relative',
                          overflow: 'hidden'
                        }}
                      >
                        <div
                          style={{
                            transform: `scale(${scaleFactor})`,
                            transformOrigin: 'top left',
                            width: `${spec.previewWidth}px`,
                            height: `${spec.previewHeight}px`
                          }}
                        >
                          <AdCanvasCard
                            concept={concept}
                            businessName={activeCampaign.brief.businessName || directorContext.businessName}
                            logoUrl={directorContext.brandAssets?.logoUrl}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor={`stage6-tpl-${creative.id}`}
                          className={cn('text-[11px] font-semibold uppercase tracking-wider shrink-0', mutedText)}
                        >
                          Template
                        </label>
                        <select
                          id={`stage6-tpl-${creative.id}`}
                          value={creative.styleType || 'split_editorial'}
                          onChange={async (e) => {
                            const nextStyle = e.target.value as AdStyleType;
                            const nextCreatives = activeCampaign.creatives.map((c) =>
                              c.id === creative.id ? { ...c, styleType: nextStyle } : c
                            );
                            const updated = { ...activeCampaign, creatives: nextCreatives };
                            await handlePersistCampaign(updated, true);
                            syncStage6CreativesToAdStudio(updated, directorContext.projectId);
                          }}
                          className={cn(
                            'rounded-xl border px-2.5 py-1 text-xs font-semibold focus:outline-none focus:border-[#FF9B35]',
                            isDark
                              ? 'bg-zinc-900 border-zinc-700 text-zinc-100'
                              : 'bg-white border-[#E8E4DC] text-[#17191D]'
                          )}
                        >
                          {AD_STYLE_TEMPLATES.map((tpl) => (
                            <option key={tpl.id} value={tpl.id}>
                              {tpl.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className={cn('flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl border text-[11px]', isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-300' : 'bg-white border-[#E8E4DC] text-[#52545A]')}>
                        <span className="truncate font-mono">{utmLink}</span>
                        <button
                          type="button"
                          onClick={() => copyWithFeedback(utmLink, `utm-vis-${creative.id}`, 'Creative UTM URL')}
                          className="shrink-0 font-semibold text-[#FF9B35] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Link2 className="w-3 h-3" /> Copy UTM
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleDownloadCreativePng(creative)}
                          className={cn(
                            'flex-1 py-2 px-3.5 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer',
                            isDark ? 'bg-white hover:bg-zinc-200 text-[#17191D]' : 'bg-[#17191D] hover:bg-[#2a2d35] text-white'
                          )}
                        >
                          <Download className="w-3.5 h-3.5" /> Download PNG
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCreative(creative)}
                          className={cn(
                            'py-2 px-3.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer',
                            isDark ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-200' : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]'
                          )}
                        >
                          <Palette className="w-3.5 h-3.5" /> Customize
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* STAGE 7: UNIFIED DESTINATION PAGE (PAGE ARCHITECT / LEAD GEN FUNNEL + SUBDOMAIN & CUSTOM DOMAIN) */}
        {currentStage === 7 && (
          <div className="space-y-6">
            {/* Domain & Mode Unified Header Card */}
            <div className={cn('rounded-3xl border p-6 sm:p-7 space-y-5', cardBg)}>
              <div className={cn('flex flex-wrap items-start justify-between gap-4 border-b pb-4', isDark ? 'border-zinc-800' : 'border-[#E8E4DC]')}>
                <div>
                  <h2 className="text-xl font-extrabold tracking-tight">Stage 7 · Destination Page, Message Match & Live Domain</h2>
                  <p className={cn('text-sm mt-1', mutedText)}>
                    Connect your campaign directly to Page Architect or a full Lead Gen Funnel and publish live to a novacontentAI subdomain or custom domain.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDomainModalInitialTab('subdomain');
                      setIsDomainModalOpen(true);
                    }}
                    className={cn(
                      'px-4 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0',
                      isDark ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-200' : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]'
                    )}
                  >
                    <Globe className="w-3.5 h-3.5 text-[#FF9B35]" />
                    Subdomain Settings
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDomainModalInitialTab('custom');
                      setIsDomainModalOpen(true);
                    }}
                    className={cn(
                      'px-4 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0',
                      isDark ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-200' : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]'
                    )}
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                    Connect Custom Domain
                  </button>
                  <button
                    type="button"
                    disabled={isQuickPublishing}
                    onClick={handleQuickPublishSubdomain}
                    className="px-4 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-60 shadow-sm transition cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {isQuickPublishing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Rocket className="w-3.5 h-3.5" />}
                    Publish Live Subdomain
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentStage(8)}
                    className={cn(
                      'px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0',
                      isDark ? 'bg-white hover:bg-zinc-200 text-[#17191D]' : 'bg-[#17191D] hover:bg-[#2a2d35] text-white'
                    )}
                  >
                    Go to Stage 8 Command Center
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Live Subdomain / Custom Domain Status & Mode Switcher */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-center">
                <div className={cn('lg:col-span-2 p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]')}>
                  <div className="space-y-1 min-w-0">
                    <div className="text-xs font-bold uppercase tracking-wider text-[#FF9B35] flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5" />
                      {activeCampaign.customDomain ? 'Custom Domain Connected' : 'NovacontentAI Subdomain Host'}
                    </div>
                    <div className="text-sm font-mono font-semibold truncate">{liveDestinationUrl}</div>
                    {activeCampaign.subdomainSlug && (
                      <div className={cn('text-xs', mutedText)}>
                        Edge Hostname: {activeCampaign.subdomainSlug}.novacontent.site · UTM Key: {activeUtmCampaign}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => copyWithFeedback(liveDestinationUrl, 'dest-url', 'Destination URL')}
                      className={cn(
                        'px-3.5 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1 transition cursor-pointer',
                        isDark ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-200' : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]'
                      )}
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy
                    </button>
                    <a
                      href={`/site/${activeCampaign.subdomainSlug || 'demo'}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        'px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1 transition',
                        isDark ? 'bg-white hover:bg-zinc-200 text-[#17191D]' : 'bg-[#17191D] hover:bg-[#2a2d35] text-white'
                      )}
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Visit Live Page
                    </a>
                  </div>
                </div>

                {/* Builder Engine Toggle */}
                <div className={cn('p-1.5 rounded-full border grid grid-cols-2 gap-1', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]')}>
                  <button
                    type="button"
                    onClick={() => {
                      setDestinationMode('page_architect');
                      patchActiveCampaign({
                        destinationConfig: { ...(activeCampaign.destinationConfig || {}), mode: 'page_architect' }
                      });
                    }}
                    className={cn(
                      'py-2 px-3 rounded-full text-xs font-semibold transition cursor-pointer whitespace-nowrap',
                      destinationMode === 'page_architect'
                        ? isDark
                          ? 'bg-white text-[#17191D] shadow-sm'
                          : 'bg-[#17191D] text-white shadow-sm'
                        : mutedText
                    )}
                  >
                    Page Architect
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDestinationMode('lead_gen_funnel');
                      patchActiveCampaign({
                        destinationConfig: { ...(activeCampaign.destinationConfig || {}), mode: 'lead_gen_funnel' }
                      });
                    }}
                    className={cn(
                      'py-2 px-3 rounded-full text-xs font-semibold transition cursor-pointer whitespace-nowrap',
                      destinationMode === 'lead_gen_funnel'
                        ? isDark
                          ? 'bg-white text-[#17191D] shadow-sm'
                          : 'bg-[#17191D] text-white shadow-sm'
                        : mutedText
                    )}
                  >
                    Lead Gen Funnel
                  </button>
                </div>
              </div>
            </div>

            {/* MODE A: PAGE ARCHITECT MULTI-PAGE + AUTOMATIC MESSAGE MATCH */}
            {destinationMode === 'page_architect' && pageArchitectState && (
              <div className={cn('rounded-3xl border p-6 space-y-5', cardBg)}>
                {/* Message Match Auditor Bar */}
                <div
                  className={cn(
                    'p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-4',
                    isMessageMatched
                      ? isDark
                        ? 'bg-emerald-950/30 border-emerald-800/60'
                        : 'bg-emerald-50 border-emerald-200'
                      : isDark
                      ? 'bg-amber-950/30 border-amber-800/60'
                      : 'bg-[#FFF5EC] border-[#FF9B35]/35'
                  )}
                >
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                      <CheckCircle2 className={cn('w-4 h-4', isMessageMatched ? 'text-emerald-500' : 'text-[#FF9B35]')} />
                      <span>
                        {isMessageMatched
                          ? '1:1 Ad-to-Page Message Match Verified'
                          : 'Message Match Pending Sync'}
                      </span>
                    </div>
                    <p className="text-xs">
                      <strong className="font-semibold">Stage 4 Ad Hook:</strong> "{primaryHook}"
                    </p>
                    <p className={cn('text-xs', mutedText)}>
                      <strong className="font-semibold">Current Page Hero:</strong> "{pageArchitectHeroHeadline || 'Default template hero'}"
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleApplyMessageMatchToPageArchitect}
                      className="px-4 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      Sync Stage 4 Hook to Page Hero
                    </button>
                    {onNavigateTab && (
                      <button
                        type="button"
                        onClick={() => onNavigateTab('page_architect')}
                        className={cn(
                          'px-4 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0',
                          isDark ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-200' : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]'
                        )}
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Open Full Page Architect
                      </button>
                    )}
                  </div>
                </div>

                {/* Page Architect Step Switcher + Viewport Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center flex-wrap gap-1.5">
                    {pageArchitectState.funnelPages.map((step) => {
                      const active = step.id === pageArchitectState.activePageId;
                      return (
                        <button
                          key={step.id}
                          type="button"
                          onClick={() =>
                            setPageArchitectState((prev) =>
                              prev ? { ...prev, activePageId: step.id } : prev
                            )
                          }
                          className={cn(
                            'px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer whitespace-nowrap',
                            active
                              ? isDark
                                ? 'bg-white text-[#17191D] border-white'
                                : 'bg-[#17191D] text-white border-[#17191D]'
                              : isDark
                              ? 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700'
                              : 'border-[#E8E4DC] bg-[#F8F7F4] text-[#52545A] hover:bg-[#F2EFE9]'
                          )}
                        >
                          {step.name}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {(['desktop', 'tablet', 'mobile'] as ViewportMode[]).map((vp) => (
                      <button
                        key={vp}
                        type="button"
                        onClick={() => setPreviewViewport(vp)}
                        className={cn(
                          'p-2 rounded-full border transition cursor-pointer',
                          previewViewport === vp
                            ? isDark
                              ? 'bg-white text-[#17191D] border-white'
                              : 'bg-[#17191D] text-white border-[#17191D]'
                            : isDark
                            ? 'border-zinc-800 text-zinc-400 hover:text-white'
                            : 'border-[#E8E4DC] text-[#777A80] hover:text-[#17191D]'
                        )}
                        title={`${vp} preview`}
                      >
                        {vp === 'desktop' ? (
                          <Monitor className="w-4 h-4" />
                        ) : vp === 'tablet' ? (
                          <Tablet className="w-4 h-4" />
                        ) : (
                          <Smartphone className="w-4 h-4" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Compiled Page Architect Preview */}
                <div className={cn('rounded-2xl border bg-zinc-950 p-3 flex justify-center overflow-auto', isDark ? 'border-zinc-800' : 'border-[#E8E4DC]')}>
                  <iframe
                    title="Campaign Destination Preview"
                    srcDoc={compiledActivePageHtml}
                    sandbox="allow-scripts allow-forms allow-same-origin"
                    style={{
                      width:
                        previewViewport === 'mobile'
                          ? '390px'
                          : previewViewport === 'tablet'
                          ? '768px'
                          : '100%',
                      height: '620px'
                    }}
                    className="rounded-xl bg-white border border-zinc-800 transition-all duration-200"
                  />
                </div>
              </div>
            )}

            {/* MODE B: FULL LEAD GEN FUNNEL WORKSPACE EMBEDDED */}
            {destinationMode === 'lead_gen_funnel' && (
              <div className="space-y-4">
                <div className={cn('rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3', cardBg)}>
                  <div className="text-xs space-y-0.5">
                    <div className="font-bold text-[#FF9B35] uppercase tracking-wider">Stage 4 Quick Copy For Funnel Hero</div>
                    <p>
                      <strong>Hook:</strong> {primaryHook} · <strong>CTA:</strong> {getActivePrimaryCta()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      copyWithFeedback(`${primaryHook}\n\n${getActiveHeroSubheadline()}\n\nCTA: ${getActivePrimaryCta()}`, 'funnel-hook', 'Stage 4 Hero Copy')
                    }
                    className={cn(
                      'px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap',
                      isDark ? 'bg-white hover:bg-zinc-200 text-[#17191D]' : 'bg-[#17191D] hover:bg-[#2a2d35] text-white'
                    )}
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy Ad Hook + CTA
                  </button>
                </div>
                <LeadGenFunnelWorkspace isDark={isDark} onNavigateTab={onNavigateTab} />
              </div>
            )}
          </div>
        )}

        {/* STAGE 8: LIVE CAMPAIGN COMMAND CENTER & EXPORT LAUNCH KIT */}
        {currentStage === 8 && (
          <div className="space-y-6">
            {/* Command Center Top Action Banner */}
            <div className={cn('rounded-3xl border p-6 sm:p-7 flex flex-wrap items-center justify-between gap-4', cardBg)}>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-extrabold tracking-tight">Stage 8 · Live Campaign Command Center</h2>
                  <span className={cn('text-xs font-semibold', isDark ? 'text-emerald-400' : 'text-emerald-700')}>
                    · Firestore Live Read
                  </span>
                </div>
                <p className={cn('text-sm mt-1', mutedText)}>
                  Real conversion metrics queried directly from Firestore (`analytics_events`, `leads`, `crm_deals`) & hosted site submissions.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isLoadingTelemetry}
                  onClick={() => refreshTelemetry()}
                  className={cn(
                    'px-4 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0',
                    isDark ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-200' : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]'
                  )}
                >
                  {isLoadingTelemetry ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  Refresh Live Data
                </button>
                <a
                  href={`/site/${activeCampaign.subdomainSlug || 'demo'}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(
                    'px-4 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0',
                    isDark ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-200' : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]'
                  )}
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open Live Site
                </a>
                {onNavigateTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('crm')}
                    className={cn(
                      'px-4 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0',
                      isDark ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-200' : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]'
                    )}
                  >
                    <Users className="w-3.5 h-3.5" /> Open CRM Deals
                  </button>
                )}
                <button
                  type="button"
                  disabled={aiBusyAction === 'export_kit'}
                  onClick={handleExportLaunchKit}
                  className="px-5 py-2.5 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold flex items-center gap-2 disabled:opacity-60 shadow-sm transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  {aiBusyAction === 'export_kit' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  Export Launch Kit (.ZIP)
                </button>
              </div>
            </div>

            {/* Live KPI Telemetry Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              {[
                { label: 'Destination Views', value: telemetry?.views ?? 0, sub: `UTM: ${activeUtmCampaign}` },
                { label: 'Form Interactions', value: telemetry?.formStarts ?? 0, sub: 'Tracked starts' },
                { label: 'Verified Opt-Ins', value: telemetry?.optIns ?? 0, sub: `${telemetry?.workspaceLeadTotal ?? 0} total workspace leads` },
                { label: 'Conversion Rate', value: `${telemetry?.conversionRate ?? 0}%`, sub: 'Views -> Opt-ins' },
                {
                  label: 'CRM Pipeline / Won',
                  value: `$${(telemetry?.pipelineValue ?? 0).toLocaleString()}`,
                  sub: `$${(telemetry?.wonRevenue ?? 0).toLocaleString()} closed won (${telemetry?.activeDealsCount ?? 0} deals)`
                }
              ].map((stat, idx) => (
                <div key={idx} className={cn('rounded-2xl border p-4 space-y-1', cardBg)}>
                  <div className={cn('text-xs font-semibold uppercase tracking-wider', mutedText)}>{stat.label}</div>
                  <div className="text-2xl font-extrabold tracking-tight tabular-nums">{stat.value}</div>
                  <div className={cn('text-[11px] truncate', mutedText)}>{stat.sub}</div>
                </div>
              ))}
            </div>

            {/* Live Leads Table + Readiness Summary */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className={cn('lg:col-span-2 rounded-3xl border p-6 space-y-4', cardBg)}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold">Live Captured Leads & Site Submissions</h3>
                    <p className={cn('text-xs', mutedText)}>
                      Synced directly from Firestore `leads` and `/site/{activeCampaign.subdomainSlug}` form submissions.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportLeadsCsv}
                    className={cn(
                      'px-3.5 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap shrink-0',
                      isDark ? 'border-zinc-700 hover:bg-zinc-800 text-zinc-200' : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]'
                    )}
                  >
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </button>
                </div>

                {!telemetry || telemetry.matchedLeads.length === 0 ? (
                  <div className={cn('p-8 rounded-2xl border border-dashed text-center space-y-2', isDark ? 'border-zinc-800' : 'border-[#E8E4DC]')}>
                    <Users className={cn('w-7 h-7 mx-auto opacity-40', mutedText)} />
                    <div className="text-sm font-semibold">No live leads recorded yet</div>
                    <p className={cn('text-xs max-w-md mx-auto', mutedText)}>
                      Publish your Stage 7 page to a subdomain or custom domain and share your tagged UTM URLs from Stage 4 & 6. Every real submission appears here automatically.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className={cn('border-b text-[11px] uppercase tracking-wider', isDark ? 'border-zinc-800 text-zinc-400' : 'border-[#E8E4DC] text-[#777A80]')}>
                          <th className="py-2.5 pr-3">Contact</th>
                          <th className="py-2.5 px-3">Source / UTM</th>
                          <th className="py-2.5 px-3">Stage</th>
                          <th className="py-2.5 pl-3 text-right">Captured</th>
                        </tr>
                      </thead>
                      <tbody className={cn('divide-y', isDark ? 'divide-zinc-800/70' : 'divide-[#E8E4DC]')}>
                        {telemetry.matchedLeads.slice(0, 25).map((lead) => (
                          <tr key={lead.id}>
                            <td className="py-2.5 pr-3">
                              <div className="font-semibold">{lead.name}</div>
                              <div className={mutedText}>{lead.email}</div>
                            </td>
                            <td className="py-2.5 px-3">
                              <div>{lead.source}</div>
                              {lead.utmCampaign && <div className={cn('text-[10px] font-mono', mutedText)}>utm={lead.utmCampaign}</div>}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className={cn('text-[11px] font-semibold uppercase tracking-wide', lead.attributionMatch === 'campaign' ? 'text-emerald-600 dark:text-emerald-400' : mutedText)}>
                                {lead.stage}
                              </span>
                            </td>
                            <td className={cn('py-2.5 pl-3 text-right tabular-nums', mutedText)}>
                              {new Date(lead.createdAt).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Campaign Readiness & Launch Kit Manifest */}
              <div className={cn('rounded-3xl border p-6 space-y-4', cardBg)}>
                <h3 className="text-sm font-bold">Launch Readiness & Hosting</h3>
                <div className="space-y-2.5 text-xs">
                  {[
                    { label: 'Chained Strategy & Copy (Stages 3-4)', ok: activeCampaign.copySuite.primaryAdTexts.length > 0 },
                    { label: 'Creative Briefs & Visual PNGs (Stages 5-6)', ok: activeCampaign.creatives.length > 0 },
                    { label: '1:1 Page Architect Message Match', ok: isMessageMatched },
                    { label: `Subdomain Live (${activeCampaign.subdomainSlug || 'unset'})`, ok: Boolean(activeCampaign.publishedSiteId) },
                    { label: `Custom Domain (${activeCampaign.customDomain || 'optional'})`, ok: Boolean(activeCampaign.customDomain) }
                  ].map((item, idx) => (
                    <div key={idx} className={cn('p-2.5 rounded-xl border flex items-center justify-between gap-2', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]')}>
                      <span className="font-medium truncate">{item.label}</span>
                      <CheckCircle2 className={cn('w-4 h-4 shrink-0', item.ok ? 'text-emerald-500' : isDark ? 'text-zinc-600' : 'text-[#A09B91]')} />
                    </div>
                  ))}
                </div>
                <div className={cn('p-4 rounded-2xl border text-xs space-y-1.5', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#FFF5EC] border-[#FF9B35]/30')}>
                  <div className="font-bold text-[#FF9B35]">Included inside Export Launch Kit (.ZIP):</div>
                  <ul className={cn('space-y-1 text-[11px]', mutedText)}>
                    <li>• Rendered high-res PNGs ({activeCampaign.creatives.length} formats)</li>
                    <li>• Ad copy CSV with tagged UTM URLs + Google RSA</li>
                    <li>• 3-Email automated launch follow-up Markdown</li>
                    <li>• Compiled HTML5 destination snapshot & strategy spec</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* =================================================================== */}
      {/* STAGE 6 CREATIVE CUSTOMIZATION MODAL */}
      {/* =================================================================== */}
      {editingCreative && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={cn('w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl border p-6 space-y-5', cardBg)}>
            <div className={cn('flex items-center justify-between border-b pb-3', isDark ? 'border-zinc-800' : 'border-[#E8E4DC]')}>
              <h3 className="text-lg font-bold">Customize Ad Creative — {editingCreative.title}</h3>
              <button
                type="button"
                onClick={() => setEditingCreative(null)}
                className={cn('p-1.5 rounded-full transition-colors', isDark ? 'hover:bg-zinc-800' : 'hover:bg-[#F2EFE9]')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Layout Template</label>
                  <select
                    className={inputCls}
                    value={editingCreative.styleType || 'split_editorial'}
                    onChange={(e) =>
                      setEditingCreative({ ...editingCreative, styleType: e.target.value as AdStyleType })
                    }
                  >
                    {AD_STYLE_TEMPLATES.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.label} — {tpl.shortDesc}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Eyebrow Tag</label>
                    <input
                      className={inputCls}
                      value={editingCreative.eyebrow || ''}
                      onChange={(e) => setEditingCreative({ ...editingCreative, eyebrow: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Badge</label>
                    <input
                      className={inputCls}
                      value={editingCreative.badge}
                      onChange={(e) => setEditingCreative({ ...editingCreative, badge: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Headline</label>
                  <input
                    className={inputCls}
                    value={editingCreative.headline}
                    onChange={(e) => setEditingCreative({ ...editingCreative, headline: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Subheadline</label>
                  <textarea
                    rows={2}
                    className={inputCls}
                    value={editingCreative.subheadline}
                    onChange={(e) => setEditingCreative({ ...editingCreative, subheadline: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold mb-1">CTA Button</label>
                    <input
                      className={inputCls}
                      value={editingCreative.ctaText}
                      onChange={(e) => setEditingCreative({ ...editingCreative, ctaText: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Scrim Opacity ({editingCreative.scrimDarkness ?? 76}%)</label>
                    <input
                      type="range"
                      min={30}
                      max={92}
                      value={editingCreative.scrimDarkness ?? 76}
                      onChange={(e) =>
                        setEditingCreative({ ...editingCreative, scrimDarkness: Number(e.target.value) })
                      }
                      className="w-full accent-[#FF9B35] mt-2"
                    />
                  </div>
                </div>

                {/* Curated Studio Photo Picker (Zero Unsplash) */}
                <div>
                  <label className="block text-xs font-semibold mb-1.5">Brand & Curated Studio Backdrop</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      ...(directorContext.brandAssets?.gallery || []).map((g) => ({ id: g.id, title: g.label, url: g.url })),
                      ...LOCAL_STOCK_GALLERY
                    ]
                      .slice(0, 6)
                      .map((img) => (
                        <button
                          key={img.id}
                          type="button"
                          onClick={() => setEditingCreative({ ...editingCreative, bgImage: img.url })}
                          className={cn(
                            'rounded-xl overflow-hidden border h-14 relative',
                            editingCreative.bgImage === img.url
                              ? 'border-[#FF9B35] ring-2 ring-[#FF9B35]'
                              : isDark ? 'border-zinc-700' : 'border-[#E8E4DC]'
                          )}
                        >
                          <img src={img.url} alt={img.title} className="w-full h-full object-cover" />
                        </button>
                      ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center bg-zinc-950 rounded-2xl p-4 overflow-hidden">
                {(() => {
                  const previewConcept = productionCreativeToAdConcept(editingCreative, activeCampaign);
                  const spec = AD_FORMAT_SPECS[previewConcept.format] || AD_FORMAT_SPECS['1:1'];
                  const scale = Math.min(1, 350 / spec.previewWidth);
                  return (
                    <div
                      style={{
                        width: `${Math.round(spec.previewWidth * scale)}px`,
                        height: `${Math.round(spec.previewHeight * scale)}px`,
                        position: 'relative'
                      }}
                    >
                      <div
                        style={{
                          transform: `scale(${scale})`,
                          transformOrigin: 'top left',
                          width: `${spec.previewWidth}px`,
                          height: `${spec.previewHeight}px`
                        }}
                      >
                        <AdCanvasCard
                          concept={previewConcept}
                          businessName={activeCampaign.brief.businessName || directorContext.businessName}
                          logoUrl={directorContext.brandAssets?.logoUrl}
                        />
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>

            <div className={cn('flex justify-end gap-2 pt-3 border-t', isDark ? 'border-zinc-800' : 'border-[#E8E4DC]')}>
              <button
                type="button"
                onClick={() => setEditingCreative(null)}
                className={cn('px-4 py-2 rounded-full border text-xs font-semibold', isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-[#E8E4DC] hover:bg-[#F2EFE9]')}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const next = activeCampaign.creatives.map((c) =>
                    c.id === editingCreative.id ? editingCreative : c
                  );
                  const updated = { ...activeCampaign, creatives: next };
                  await handlePersistCampaign(updated, true);
                  syncStage6CreativesToAdStudio(updated, directorContext.projectId);
                  setEditingCreative(null);
                  toast.success('Updated creative & synced with Ads Studio!');
                }}
                className={cn('px-5 py-2 rounded-full text-xs font-semibold', isDark ? 'bg-white text-[#17191D] hover:bg-zinc-200' : 'bg-[#17191D] text-white hover:bg-[#2a2d35]')}
              >
                Save & Sync Creative
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* CAMPAIGN VAULT MODAL (LIVE FIRESTORE CAMPAIGNS) */}
      {/* =================================================================== */}
      {isVaultOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={cn('w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-3xl border p-6 space-y-4', cardBg)}>
            <div className={cn('flex items-center justify-between border-b pb-3', isDark ? 'border-zinc-800' : 'border-[#E8E4DC]')}>
              <div>
                <h3 className="text-lg font-bold">Campaign Vault (Firestore Workspace)</h3>
                <p className={cn('text-xs', mutedText)}>Switch between saved campaigns or delete obsolete drafts.</p>
              </div>
              <button type="button" onClick={() => setIsVaultOpen(false)} className={cn('p-1.5 rounded-full transition-colors', isDark ? 'hover:bg-zinc-800' : 'hover:bg-[#F2EFE9]')}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              {campaigns.map((camp) => {
                const isSelected = camp.id === activeCampaign.id;
                return (
                  <div
                    key={camp.id}
                    className={cn(
                      'p-4 rounded-2xl border flex items-center justify-between gap-3',
                      isSelected
                        ? isDark
                          ? 'bg-zinc-800/80 border-[#FF9B35]/60'
                          : 'bg-[#FFF5EC] border-[#FF9B35]/60'
                        : isDark
                        ? 'bg-zinc-950 border-zinc-800'
                        : 'bg-[#F8F7F4] border-[#E8E4DC]'
                    )}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold truncate">{camp.name}</div>
                      <div className={cn('text-xs truncate', mutedText)}>
                        {camp.funnelFramework || camp.objective} · Stage {camp.currentStage}/8 ·{' '}
                        {new Date(camp.updatedAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {!isSelected && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveCampaign(camp);
                            setCurrentStage(camp.currentStage || 1);
                            setDestinationMode(camp.destinationConfig?.mode || 'page_architect');
                            setIsVaultOpen(false);
                            toast.success(`Loaded "${camp.name}"`);
                          }}
                          className={cn('px-3.5 py-1.5 rounded-full text-xs font-semibold', isDark ? 'bg-white text-[#17191D] hover:bg-zinc-200' : 'bg-[#17191D] text-white hover:bg-[#2a2d35]')}
                        >
                          Load
                        </button>
                      )}
                      {campaigns.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCampaign(camp.id)}
                          className="p-1.5 rounded-full text-rose-500 hover:bg-rose-500/10"
                          title="Delete campaign"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* NEW CAMPAIGN MODAL */}
      {/* =================================================================== */}
      {isNewCampaignModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={cn('w-full max-w-md rounded-3xl border p-6 space-y-4', cardBg)}>
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">Create New Campaign</h3>
              <button type="button" onClick={() => setIsNewCampaignModalOpen(false)} className={cn('p-1.5 rounded-full transition-colors', isDark ? 'hover:bg-zinc-800' : 'hover:bg-[#F2EFE9]')}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Campaign Name</label>
              <input
                className={inputCls}
                value={newCampTitle}
                onChange={(e) => setNewCampTitle(e.target.value)}
                placeholder={`${directorContext.businessName} — Launch Sprint`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Primary Objective</label>
              <select
                className={inputCls}
                value={newCampObjective}
                onChange={(e) => setNewCampObjective(e.target.value as CampaignObjective)}
              >
                <option value="lead_generation">Lead Generation</option>
                <option value="product_sales">Product Sales</option>
                <option value="service_bookings">Service Bookings</option>
                <option value="webinar_registration">Webinar Registration</option>
                <option value="waitlist_acquisition">Waitlist Acquisition</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsNewCampaignModalOpen(false)}
                className={cn('px-4 py-2 rounded-full border text-xs font-semibold', isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-[#E8E4DC] hover:bg-[#F2EFE9]')}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleCreateNewCampaign()}
                className="px-5 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold shadow-sm"
              >
                Create Campaign
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* SUBDOMAIN & CUSTOM DOMAIN HOSTING MODAL */}
      {/* =================================================================== */}
      <DomainDeploymentModal
        isOpen={isDomainModalOpen}
        onClose={() => setIsDomainModalOpen(false)}
        projectId={activeCampaign.projectId || directorContext.projectId}
        businessName={activeCampaign.brief.businessName || directorContext.businessName}
        defaultSubdomainSlug={
          activeCampaign.subdomainSlug ||
          slugifySubdomainHost(activeCampaign.brief.businessName || activeCampaign.name)
        }
        targetType={destinationMode === 'lead_gen_funnel' ? 'funnel' : 'page_architect'}
        webhookUrl={pageArchitectState?.webhookUrl}
        getPagesPayload={getCompiledPageArchitectPayload}
        initialTab={domainModalInitialTab}
        onPublished={async (res) => {
          const completedStages = Array.from(new Set([...(activeCampaign.completedStages || [1]), 7])).sort();
          await handlePersistCampaign(
            {
              ...activeCampaign,
              subdomainSlug: res.subdomainSlug,
              customDomain: res.customDomain || activeCampaign.customDomain,
              completedStages,
              status: 'active',
              destinationConfig: {
                ...(activeCampaign.destinationConfig || { mode: destinationMode }),
                mode: destinationMode,
                publishedUrl: res.customDomain ? `https://${res.customDomain}` : res.subdomainUrl
              }
            },
            true
          );
        }}
      />
    </div>
  );
};
