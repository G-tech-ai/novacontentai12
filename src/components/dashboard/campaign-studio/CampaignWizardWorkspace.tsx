import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Bot,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Columns2,
  Download,
  Film,
  Image as ImageIcon,
  Info,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Wand2,
  X
} from 'lucide-react';
import { toPng } from 'html-to-image';
import JSZip from 'jszip';
import { toast } from 'react-toastify';
import {
  AdCopyAngleId,
  AdPlatformId,
  AdStudioObjectiveId,
  Campaign,
  CampaignAdCreativeItem,
  CampaignAiStrategy10,
  CampaignAssistantMessage,
  CampaignAudienceTargeting,
  CampaignBudgetSchedule,
  CampaignBusinessInfo,
  PlatformAdCopyVariation
} from '../../../types/campaign';
import { BusinessBlueprint, BusinessProfile } from '../../../types/business';
import {
  AD_COPY_ANGLES,
  AD_PLATFORMS,
  AD_STUDIO_OBJECTIVES,
  CURRENCY_OPTIONS,
  formatCurrencyValue
} from '../../../data/campaignStudioTemplates';
import {
  AD_FORMAT_SPECS,
  AD_STYLE_TEMPLATES,
  AdStyleType,
  CreativeConcept,
  LOCAL_STOCK_GALLERY
} from '../../../services/adCreativeService';
import {
  buildInitialStudioDataFromBrand,
  buildPlatformAllocation,
  computeDurationDays,
  generateCampaignBackdropImage,
  studioGenerateAdCopy,
  studioGenerateLaunchGuide,
  studioGenerateStrategy,
  studioGenerateTargeting,
  studioRunQualityAudit
} from '../../../services/campaignStudioService';
import { resolveCreativeDirectorContext } from '../../../services/pageCreativeDirectorService';
import { AdCanvasCard } from '../ad-creatives/AdCanvasCard';
import { PlatformIcon, PlatformLabelChip } from './PlatformLogos';
import { AdPreviewMockups } from './AdPreviewMockups';
import { CampaignLaunchGuideView } from './CampaignLaunchGuideView';
import { CampaignAiAssistantDrawer } from './CampaignAiAssistantDrawer';
import { cn } from '../../../lib/utils';

interface CampaignWizardWorkspaceProps {
  campaign: Campaign;
  blueprint: BusinessBlueprint | null;
  profile: BusinessProfile | null;
  userEmail?: string | null;
  credits: number;
  isDark: boolean;
  onSyncCredits: (remaining: number) => void;
  onChangeCampaign: (updated: Campaign) => void;
  onPersistCampaign: (campaignToSave: Campaign, silent?: boolean) => Promise<void>;
  onSaveAsTemplate: (campaign: Campaign) => Promise<void>;
  onBackToDashboard: () => void;
}

const WIZARD_STEPS = [
  { id: 1, title: 'Platforms' },
  { id: 2, title: 'Objective' },
  { id: 3, title: 'Business Info' },
  { id: 4, title: 'AI Strategy' },
  { id: 5, title: 'Targeting' },
  { id: 6, title: 'Budget & Dates' },
  { id: 7, title: 'Ad Copy' },
  { id: 8, title: 'Creatives' },
  { id: 9, title: 'Ad Previews' },
  { id: 10, title: 'Launch Guide' }
];

const PLACEMENT_PRESETS: {
  platform: AdPlatformId;
  placement: string;
  aspectRatio: CampaignAdCreativeItem['aspectRatio'];
}[] = [
  { platform: 'facebook', placement: 'Facebook Feed (1:1)', aspectRatio: '1:1' },
  { platform: 'facebook', placement: 'Facebook Stories (9:16)', aspectRatio: '9:16' },
  { platform: 'instagram', placement: 'Instagram Feed (4:5)', aspectRatio: '4:5' },
  { platform: 'instagram', placement: 'Instagram Stories (9:16)', aspectRatio: '9:16' },
  { platform: 'instagram', placement: 'Instagram Reels Cover (9:16)', aspectRatio: '9:16' },
  { platform: 'x', placement: 'X Image Ad (16:9)', aspectRatio: '16:9' },
  { platform: 'x', placement: 'X Square Card (1:1)', aspectRatio: '1:1' }
];

function creativeItemToConcept(cr: CampaignAdCreativeItem, campaign: Campaign): CreativeConcept {
  const format = cr.aspectRatio === '4:5' || cr.aspectRatio === '9:16' || cr.aspectRatio === '16:9' || cr.aspectRatio === '1.91:1'
    ? cr.aspectRatio
    : '1:1';
  return {
    id: cr.id,
    title: cr.title,
    subtitle: `${campaign.name} · ${cr.placement}`,
    format,
    formatLabel: AD_FORMAT_SPECS[format]?.label || cr.placement,
    styleType: cr.styleType || 'split_editorial',
    eyebrow: cr.eyebrow,
    headline: cr.headline,
    subheadline: cr.subheadline,
    proofPoints: [],
    ctaText: cr.ctaText,
    badgeText: cr.badge,
    bgImageUrl: cr.bgImage,
    scrimDarkness: cr.scrimDarkness ?? 74,
    photoCategory: 'saas',
    primaryAdText: cr.subheadline,
    utmCampaignSlug: campaign.utmSlug || 'campaign',
    palette: cr.palette,
    createdAt: cr.createdAt
  };
}

export const CampaignWizardWorkspace: React.FC<CampaignWizardWorkspaceProps> = ({
  campaign,
  blueprint,
  profile,
  userEmail,
  credits,
  isDark,
  onSyncCredits,
  onChangeCampaign,
  onPersistCampaign,
  onSaveAsTemplate,
  onBackToDashboard
}) => {
  const directorContext = useMemo(
    () => resolveCreativeDirectorContext(blueprint, profile, userEmail),
    [blueprint, profile, userEmail]
  );

  // Ensure studioData exists (seamless hydration for legacy campaigns too)
  useEffect(() => {
    if (!campaign.studioData) {
      const hydrated = buildInitialStudioDataFromBrand({
        blueprint,
        profile,
        userEmail
      });
      onChangeCampaign({
        ...campaign,
        wizardStep: campaign.wizardStep || 1,
        platforms: hydrated!.platforms,
        studioStatus: campaign.studioStatus || 'draft',
        studioData: hydrated
      });
    }
  }, [campaign.id]);

  const sd = campaign.studioData;
  const [step, setStep] = useState<number>(Math.max(1, Math.min(10, campaign.wizardStep || 1)));
  const [isSaving, setIsSaving] = useState(false);
  const [autosaveStatus, setAutosaveStatus] = useState<string>('');
  const [busyAction, setBusyAction] = useState<
    null | 'strategy' | 'targeting' | 'ad_copy' | 'ai_image' | 'audit' | 'launch_guide' | 'export_zip'
  >(null);

  const [assistantOpen, setAssistantOpen] = useState(false);
  const [copyPlatformTab, setCopyPlatformTab] = useState<'all' | AdPlatformId>('all');
  const [selectedAngles, setSelectedAngles] = useState<AdCopyAngleId[]>([
    'problem_solution',
    'benefit_driven',
    'social_proof',
    'promotional_offer'
  ]);
  const [compareCopyMode, setCompareCopyMode] = useState(false);
  const [interestInput, setInterestInput] = useState('');
  const [creativeSubTab, setCreativeSubTab] = useState<'images' | 'videos'>('images');
  const [selectedCreativeId, setSelectedCreativeId] = useState<string>('');
  const [customAiPrompt, setCustomAiPrompt] = useState('');

  const exportCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const autosaveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setStep(Math.max(1, Math.min(10, campaign.wizardStep || 1)));
  }, [campaign.id]);

  // Debounced background autosave
  const scheduleAutosave = (nextCampaign: Campaign) => {
    if (autosaveTimerRef.current) {
      window.clearTimeout(autosaveTimerRef.current);
    }
    setAutosaveStatus('Unsaved edits...');
    autosaveTimerRef.current = window.setTimeout(async () => {
      try {
        await onPersistCampaign(nextCampaign, true);
        setAutosaveStatus(`Autosaved ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
      } catch {
        setAutosaveStatus('Saved locally');
      }
    }, 1800);
  };

  useEffect(() => {
    return () => {
      if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    };
  }, []);

  if (!sd) {
    return (
      <div className="min-h-[40vh] flex items-center justify-center gap-2 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-[#FF9B35]" />
        Initializing Campaign Wizard...
      </div>
    );
  }

  const updateStudio = (
    updater: (prev: NonNullable<Campaign['studioData']>) => NonNullable<Campaign['studioData']>,
    extraCampaignUpdates: Partial<Campaign> = {}
  ) => {
    const nextSd = {
      ...updater(sd),
      lastAutosavedAt: new Date().toISOString()
    };
    const nextCampaign: Campaign = {
      ...campaign,
      ...extraCampaignUpdates,
      platforms: nextSd.platforms,
      startDate: nextSd.budget.startDate,
      endDate: nextSd.budget.endDate,
      studioData: nextSd,
      updatedAt: new Date().toISOString()
    };
    onChangeCampaign(nextCampaign);
    scheduleAutosave(nextCampaign);
  };

  const goToStep = (nextStep: number) => {
    const clamped = Math.max(1, Math.min(10, nextStep));
    setStep(clamped);
    const nextCompleted = Array.from(new Set([...(campaign.completedStages || [1]), step])).sort(
      (a, b) => a - b
    );
    const updated: Campaign = {
      ...campaign,
      currentStage: clamped,
      wizardStep: clamped,
      completedStages: nextCompleted,
      updatedAt: new Date().toISOString()
    };
    onChangeCampaign(updated);
    scheduleAutosave(updated);
  };

  const handleManualSave = async () => {
    setIsSaving(true);
    try {
      await onPersistCampaign({ ...campaign, wizardStep: step, currentStage: step }, false);
      setAutosaveStatus(`Saved ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);
    } finally {
      setIsSaving(false);
    }
  };

  // =========================================================================
  // STEP 1..10 ACTION HANDLERS
  // =========================================================================

  const handleTogglePlatform = (pid: AdPlatformId) => {
    const current = sd.platforms;
    if (current.includes(pid) && current.length === 1) {
      toast.info('Select at least one advertising platform.');
      return;
    }
    const nextPlatforms = current.includes(pid) ? current.filter((x) => x !== pid) : [...current, pid];
    const nextAllocation = buildPlatformAllocation(
      nextPlatforms,
      sd.budget.budgetType,
      sd.budget.amount,
      sd.budget.durationDays
    );
    updateStudio((prev) => ({
      ...prev,
      platforms: nextPlatforms,
      budget: { ...prev.budget, platformAllocation: nextAllocation }
    }));
  };

  const handleSelectObjective = (objId: AdStudioObjectiveId) => {
    const meta = AD_STUDIO_OBJECTIVES.find((o) => o.id === objId);
    updateStudio(
      (prev) => ({ ...prev, adObjective: objId }),
      meta ? { objective: meta.legacyObjective } : {}
    );
  };

  const handleResetBusinessFromBrandDna = () => {
    const fresh = buildInitialStudioDataFromBrand({
      blueprint,
      profile,
      userEmail,
      platforms: sd.platforms,
      adObjective: sd.adObjective
    });
    if (fresh) {
      updateStudio((prev) => ({
        ...prev,
        businessInfo: fresh.businessInfo
      }));
      toast.success('Refilled Business Info from Brand DNA (original Blueprint untouched).');
    }
  };

  const handleGenerateStrategy = async (focusSection?: string) => {
    setBusyAction('strategy');
    try {
      const res = await studioGenerateStrategy({
        platforms: sd.platforms,
        objective: sd.adObjective,
        businessInfo: sd.businessInfo,
        focusSection
      });
      if (typeof res.remainingCredits === 'number') onSyncCredits(res.remainingCredits);
      const updatedSd = { ...sd, aiStrategy: res.strategy };
      const updatedCamp: Campaign = {
        ...campaign,
        studioData: updatedSd,
        studioStatus: campaign.studioStatus === 'completed' ? 'completed' : 'ready_for_review'
      };
      onChangeCampaign(updatedCamp);
      await onPersistCampaign(updatedCamp, true);
      toast.success('10-Section AI Campaign Strategy generated!');
    } catch (err: any) {
      toast.error(err?.message || 'Could not generate AI strategy.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateTargeting = async () => {
    setBusyAction('targeting');
    try {
      const res = await studioGenerateTargeting({
        platforms: sd.platforms,
        objective: sd.adObjective,
        businessInfo: sd.businessInfo,
        geographyHint: sd.businessInfo.targetGeography
      });
      if (typeof res.remainingCredits === 'number') onSyncCredits(res.remainingCredits);
      const updatedSd = { ...sd, targeting: res.targeting };
      const updatedCamp: Campaign = { ...campaign, studioData: updatedSd };
      onChangeCampaign(updatedCamp);
      await onPersistCampaign(updatedCamp, true);
      toast.success('AI Audience Targeting & compliance notes generated!');
    } catch (err: any) {
      toast.error(err?.message || 'Could not generate audience targeting.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateAdCopy = async (anglesOverride?: AdCopyAngleId[]) => {
    setBusyAction('ad_copy');
    try {
      const res = await studioGenerateAdCopy({
        platforms: sd.platforms,
        objective: sd.adObjective,
        businessInfo: sd.businessInfo,
        strategySummary: `${sd.aiStrategy.recommendedApproach} | ${sd.aiStrategy.adCopyStrategy}`.slice(0, 1100),
        targetingSummary: `${sd.targeting.countries.join(', ')} · Ages ${sd.targeting.ageMin}-${sd.targeting.ageMax} · ${sd.targeting.interests.slice(0, 6).join(', ')}`,
        angles: anglesOverride || (selectedAngles.length ? selectedAngles : ['problem_solution', 'benefit_driven']),
        includeVideoScripts: true
      });
      if (typeof res.remainingCredits === 'number') onSyncCredits(res.remainingCredits);

      // Keep saved favorites when refreshing
      const favorites = sd.adCopies.filter((c) => c.isFavorite);
      const mergedCopies = [...favorites, ...res.adCopies].slice(0, 25);

      const updatedSd = {
        ...sd,
        adCopies: mergedCopies,
        videoScripts: res.videoScripts.length > 0 ? res.videoScripts : sd.videoScripts
      };
      const updatedCamp: Campaign = { ...campaign, studioData: updatedSd };
      onChangeCampaign(updatedCamp);
      await onPersistCampaign(updatedCamp, true);
      toast.success(`Generated ${res.adCopies.length} platform-adapted ad copy variations + video scripts!`);
    } catch (err: any) {
      toast.error(err?.message || 'Could not generate ad copy.');
    } finally {
      setBusyAction(null);
    }
  };

  const activeCreative =
    sd.adCreatives.find((c) => c.id === selectedCreativeId) || sd.adCreatives[0] || null;

  const handleAddPlacementCreative = (preset: (typeof PLACEMENT_PRESETS)[number]) => {
    const firstStock = LOCAL_STOCK_GALLERY[0]?.url || '';
    const newItem: CampaignAdCreativeItem = {
      id: `cr_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      platform: preset.platform,
      placement: preset.placement,
      aspectRatio: preset.aspectRatio,
      styleType: 'split_editorial',
      title: `${sd.businessInfo.businessName} — ${preset.placement}`,
      eyebrow: sd.businessInfo.industry.toUpperCase().slice(0, 26),
      badge: 'FEATURED',
      headline: sd.businessInfo.productService.slice(0, 60),
      subheadline: sd.businessInfo.offerValueProp.slice(0, 120),
      ctaText: sd.businessInfo.primaryCta || 'Learn More',
      bgImage: activeCreative?.bgImage || firstStock,
      scrimDarkness: 74,
      includeBrandLogo: Boolean(sd.businessInfo.brandLogoUrl),
      palette: {
        primary: sd.businessInfo.brandColors.primary,
        accent: sd.businessInfo.brandColors.accent || '#FF9B35',
        bg: '#090D16',
        text: '#FFFFFF'
      },
      createdAt: new Date().toISOString()
    };
    updateStudio((prev) => ({
      ...prev,
      adCreatives: [...prev.adCreatives, newItem]
    }));
    setSelectedCreativeId(newItem.id);
    toast.success(`Added ${preset.placement} creative!`);
  };

  const handleGenerateAiBackdrop = async () => {
    if (!activeCreative) return;
    setBusyAction('ai_image');
    try {
      const promptText =
        customAiPrompt.trim() ||
        `Commercial advertising photography for ${sd.businessInfo.businessName} (${sd.businessInfo.industry}) promoting ${sd.businessInfo.productService}, clean editorial studio lighting, no embedded text or logos`;
      const res = await generateCampaignBackdropImage({
        prompt: promptText,
        aspectRatio: activeCreative.aspectRatio
      });
      if (typeof res.remainingCredits === 'number') onSyncCredits(res.remainingCredits);
      updateStudio((prev) => ({
        ...prev,
        adCreatives: prev.adCreatives.map((c) =>
          c.id === activeCreative.id ? { ...c, bgImage: res.imageUrl, aiGeneratedImage: true, customUploaded: false } : c
        )
      }));
      toast.success('Generated custom AI ad backdrop image!');
    } catch (err: any) {
      toast.error(err?.message || 'AI image generation failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleUploadCustomImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeCreative) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Resize safely to max 1080px so Firestore doc stays lightweight
        const maxDim = 1080;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          updateStudio((prev) => ({
            ...prev,
            adCreatives: prev.adCreatives.map((c) =>
              c.id === activeCreative.id
                ? { ...c, bgImage: dataUrl, customUploaded: true, aiGeneratedImage: false }
                : c
            )
          }));
          toast.success('Uploaded custom image to creative canvas!');
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleDownloadSingleCreativePng = async (cr: CampaignAdCreativeItem) => {
    const node = exportCardRefs.current[cr.id];
    if (!node) {
      toast.error('Preview node is still mounting — please retry in a second.');
      return;
    }
    try {
      const dataUrl = await toPng(node, { pixelRatio: 2, cacheBust: true });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `${campaign.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${cr.platform}-${cr.aspectRatio.replace(/[:.]/g, 'x')}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      toast.success('Downloaded high-resolution PNG creative!');
    } catch {
      toast.error('Could not render PNG cleanly. Try swapping to a local curated backdrop.');
    }
  };

  const handleExportCreativesZip = async () => {
    setBusyAction('export_zip');
    try {
      const zip = new JSZip();
      for (const cr of sd.adCreatives) {
        const node = exportCardRefs.current[cr.id];
        if (node) {
          try {
            const dataUrl = await toPng(node, { pixelRatio: 2, cacheBust: true });
            const base64 = dataUrl.split(',')[1];
            if (base64) {
              zip.file(`${cr.platform}-${cr.aspectRatio.replace(/[:.]/g, 'x')}-${cr.id}.png`, base64, {
                base64: true
              });
            }
          } catch {}
        }
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${campaign.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-creatives.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Downloaded ready ad creatives (.ZIP)!');
    } catch (err: any) {
      toast.error(err?.message || 'Could not package creatives ZIP.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunAudit = async () => {
    setBusyAction('audit');
    try {
      const res = await studioRunQualityAudit({
        campaignName: campaign.name,
        platforms: sd.platforms,
        objective: sd.adObjective,
        businessInfo: sd.businessInfo,
        hasStrategy: Boolean(sd.aiStrategy.generatedAt),
        targetingSummary: `${sd.targeting.countries.join(', ')} | Ages ${sd.targeting.ageMin}-${sd.targeting.ageMax} | Category: ${sd.targeting.specialAdCategory} | Interests: ${sd.targeting.interests.join(', ')}`,
        budgetSummary: `${sd.budget.budgetType} ${formatCurrencyValue(sd.budget.amount, sd.budget.currency)}, ${sd.budget.startDate} to ${sd.budget.endDate} (${sd.budget.durationDays}d)`,
        adCopies: sd.adCopies.map((c) => ({
          platform: c.platform,
          angle: c.angle,
          headline: c.headline,
          primaryText: c.primaryText,
          cta: c.cta
        })),
        creativesCount: sd.adCreatives.length
      });
      if (typeof res.remainingCredits === 'number') onSyncCredits(res.remainingCredits);
      const updatedCamp: Campaign = {
        ...campaign,
        studioData: { ...sd, audit: res.audit },
        studioStatus: 'ready_for_review',
        status: 'ready_for_review'
      };
      onChangeCampaign(updatedCamp);
      await onPersistCampaign(updatedCamp, true);
      toast.success(`Readiness Audit complete: ${res.audit.readinessScore}/100`);
    } catch (err: any) {
      toast.error(err?.message || 'Quality audit failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handlePrepareLaunchGuide = async () => {
    setBusyAction('launch_guide');
    try {
      const res = await studioGenerateLaunchGuide({
        campaignName: campaign.name,
        platforms: sd.platforms,
        objective: sd.adObjective,
        businessInfo: sd.businessInfo,
        targeting: sd.targeting,
        budget: sd.budget,
        sampleCopy: sd.adCopies.slice(0, 6).map((c) => ({
          platform: c.platform,
          headline: c.headline,
          primaryText: c.primaryText,
          cta: c.cta
        })),
        creativesSummary: sd.adCreatives.map((cr) => `${cr.platform}: ${cr.placement} (${cr.aspectRatio})`)
      });
      if (typeof res.remainingCredits === 'number') onSyncCredits(res.remainingCredits);
      const updatedCamp: Campaign = {
        ...campaign,
        studioData: { ...sd, launchGuide: res.launchGuide },
        studioStatus: 'ready_for_launch',
        status: 'ready_for_launch'
      };
      onChangeCampaign(updatedCamp);
      await onPersistCampaign(updatedCamp, true);
      toast.success('Manual Launch Guide prepared for your selected ad platforms!');
    } catch (err: any) {
      toast.error(err?.message || 'Could not generate launch guide.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleApplyAssistantPatch = (
    patch: NonNullable<CampaignAssistantMessage['suggestedPatch']>
  ) => {
    if (patch.section === 'businessInfo') {
      updateStudio((prev) => ({
        ...prev,
        businessInfo: { ...prev.businessInfo, ...patch.updates }
      }));
    } else if (patch.section === 'aiStrategy') {
      updateStudio((prev) => ({
        ...prev,
        aiStrategy: { ...prev.aiStrategy, ...patch.updates }
      }));
    } else if (patch.section === 'targeting') {
      updateStudio((prev) => ({
        ...prev,
        targeting: { ...prev.targeting, ...patch.updates }
      }));
    } else if (patch.section === 'budget') {
      updateStudio((prev) => ({
        ...prev,
        budget: { ...prev.budget, ...patch.updates }
      }));
    } else if (patch.section === 'adCopy') {
      const u = patch.updates;
      const newVariation: PlatformAdCopyVariation = {
        id: `cp_ai_${Date.now()}`,
        platform: sd.platforms.includes(u.platform) ? u.platform : sd.platforms[0],
        angle: 'benefit_driven',
        angleLabel: String(u.angleLabel || 'AI Assistant Suggestion'),
        headline: String(u.headline || sd.businessInfo.productService),
        primaryText: String(u.primaryText || sd.businessInfo.offerValueProp),
        linkDescription: String(u.linkDescription || ''),
        cta: String(u.cta || sd.businessInfo.primaryCta),
        hashtags: Array.isArray(u.hashtags) ? u.hashtags : [],
        policyCheckNote: 'Suggested by AI Campaign Assistant',
        updatedAt: new Date().toISOString()
      };
      updateStudio((prev) => ({
        ...prev,
        adCopies: [newVariation, ...prev.adCopies]
      }));
    }
    toast.success(`Applied AI suggestion to ${patch.section}!`);
  };

  const cardBg = isDark
    ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
    : 'bg-white border-[#E8E4DC] text-[#17191D] shadow-xs';
  const mutedText = isDark ? 'text-zinc-400' : 'text-[#6B6E75]';
  const inputCls = cn(
    'w-full px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm transition focus:outline-none focus:ring-2 focus:ring-[#FF9B35]/30',
    isDark
      ? 'bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-500'
      : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
  );

  return (
    <div className="space-y-6">
      {/* Hidden High-Res Offscreen AdCanvasCard Nodes for PNG / ZIP Export */}
      <div
        aria-hidden="true"
        style={{ position: 'fixed', left: '-10000px', top: 0, pointerEvents: 'none', opacity: 0 }}
      >
        {sd.adCreatives.map((cr) => (
          <div key={`wizard-export-${cr.id}`}>
            <AdCanvasCard
              concept={creativeItemToConcept(cr, campaign)}
              businessName={sd.businessInfo.businessName}
              logoUrl={cr.includeBrandLogo ? sd.businessInfo.brandLogoUrl : undefined}
              forwardRef={(el) => {
                exportCardRefs.current[cr.id] = el;
              }}
            />
          </div>
        ))}
      </div>

      {/* Wizard Top Bar */}
      <div className={cn('rounded-3xl border p-4 sm:p-5 space-y-4 sticky top-0 z-20 backdrop-blur-md', cardBg)}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={onBackToDashboard}
              className={cn(
                'px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0',
                isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-[#E8E4DC] hover:bg-[#F8F7F4]'
              )}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Dashboard
            </button>

            <input
              type="text"
              value={campaign.name}
              onChange={(e) => {
                const updated = { ...campaign, name: e.target.value, updatedAt: new Date().toISOString() };
                onChangeCampaign(updated);
                scheduleAutosave(updated);
              }}
              className="text-base sm:text-lg font-extrabold bg-transparent border-b border-transparent focus:border-[#FF9B35] focus:outline-none truncate min-w-[180px] flex-1"
              aria-label="Campaign Name"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {autosaveStatus && (
              <span className={cn('text-[11px] font-medium hidden sm:inline', mutedText)}>
                {autosaveStatus}
              </span>
            )}

            <button
              type="button"
              onClick={() => setAssistantOpen(true)}
              className={cn(
                'px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer',
                isDark
                  ? 'border-[#FF9B35]/50 bg-[#FF9B35]/10 text-[#FF9B35] hover:bg-[#FF9B35]/20'
                  : 'border-[#FF9B35]/40 bg-[#FFF5EC] text-[#B45309] hover:bg-[#FFEAD5]'
              )}
            >
              <Bot className="w-4 h-4" />
              AI Assistant
            </button>

            <button
              type="button"
              onClick={() => onSaveAsTemplate(campaign)}
              className={cn(
                'px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer',
                isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-[#E8E4DC] hover:bg-[#F8F7F4]'
              )}
              title="Save this setup to your reusable Campaign Templates library"
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Save Template</span>
            </button>

            <button
              type="button"
              disabled={isSaving}
              onClick={handleManualSave}
              className={cn(
                'px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60',
                isDark ? 'bg-white text-[#17191D] hover:bg-zinc-200' : 'bg-[#17191D] text-white hover:bg-[#2A2E35]'
              )}
            >
              {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save
            </button>
          </div>
        </div>

        {/* 10-Step Progress Bar */}
        <div className="overflow-x-auto pb-1">
          <div className="flex items-center gap-1.5 min-w-max">
            {WIZARD_STEPS.map((st) => {
              const isCurrent = step === st.id;
              const isDone = (campaign.completedStages || []).includes(st.id) && !isCurrent;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => goToStep(st.id)}
                  className={cn(
                    'px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap',
                    isCurrent
                      ? 'bg-nc-gradient text-white border-transparent shadow-xs'
                      : isDone
                      ? isDark
                        ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : isDark
                      ? 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                      : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#52545A] hover:bg-[#EFECE5]'
                  )}
                >
                  {isDone ? <Check className="w-3 h-3" /> : <span className="tabular-nums">{st.id}.</span>}
                  <span>{st.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* STEP 1: ADVERTISING PLATFORM SELECTION */}
      {/* =================================================================== */}
      {step === 1 && (
        <div className={cn('rounded-3xl border p-6 sm:p-8 space-y-6', cardBg)}>
          <div>
            <h2 className="text-xl font-extrabold">Step 1: Choose Advertising Platforms</h2>
            <p className={cn('text-xs sm:text-sm mt-1', mutedText)}>
              Select one or multiple channels for this campaign. Meta Ads Manager covers Facebook and Instagram together, while X Ads are configured inside X Ads Manager.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {AD_PLATFORMS.map((p) => {
              const selected = sd.platforms.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleTogglePlatform(p.id)}
                  className={cn(
                    'rounded-2xl border p-5 text-left flex flex-col justify-between gap-4 transition cursor-pointer',
                    selected
                      ? isDark
                        ? 'border-[#FF9B35] bg-[#FF9B35]/10 ring-1 ring-[#FF9B35]'
                        : 'border-[#FF9B35] bg-[#FFF5EC] ring-1 ring-[#FF9B35]'
                      : isDark
                      ? 'border-zinc-800 bg-zinc-950 hover:border-zinc-700'
                      : 'border-[#E8E4DC] bg-[#FCFBF9] hover:border-[#D0C9BC]'
                  )}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <PlatformIcon platform={p.id} className="w-7 h-7" />
                        <div>
                          <div className="text-base font-bold">{p.name}</div>
                          <div className={cn('text-[11px] font-medium', mutedText)}>{p.managerName}</div>
                        </div>
                      </div>
                      <div
                        className={cn(
                          'w-5 h-5 rounded-md border flex items-center justify-center',
                          selected ? 'bg-[#FF9B35] border-[#FF9B35] text-white' : 'border-zinc-400/50'
                        )}
                      >
                        {selected && <Check className="w-3.5 h-3.5" />}
                      </div>
                    </div>

                    <p className={cn('text-xs leading-relaxed', mutedText)}>{p.tagline}</p>

                    <div className="space-y-1 text-[11px]">
                      <div className="font-bold">Supported Placements:</div>
                      <ul className={cn('space-y-0.5 list-disc pl-4', mutedText)}>
                        {p.placements.map((pl) => (
                          <li key={pl}>{pl}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className={cn('pt-3 border-t text-[11px]', isDark ? 'border-zinc-800' : 'border-[#E8E4DC]', mutedText)}>
                    {p.conceptsNote}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STEP 2: CAMPAIGN OBJECTIVE */}
      {/* =================================================================== */}
      {step === 2 && (
        <div className={cn('rounded-3xl border p-6 sm:p-8 space-y-6', cardBg)}>
          <div>
            <h2 className="text-xl font-extrabold">Step 2: Select Campaign Objective</h2>
            <p className={cn('text-xs sm:text-sm mt-1', mutedText)}>
              Choose what outcome you want to achieve. Notice how each goal maps to Meta ODAX (Facebook & Instagram) and X Ads Manager equivalents.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {AD_STUDIO_OBJECTIVES.map((obj) => {
              const selected = sd.adObjective === obj.id;
              return (
                <button
                  key={obj.id}
                  type="button"
                  onClick={() => handleSelectObjective(obj.id)}
                  className={cn(
                    'rounded-2xl border p-5 text-left space-y-2.5 transition cursor-pointer',
                    selected
                      ? isDark
                        ? 'border-[#FF9B35] bg-[#FF9B35]/10 ring-1 ring-[#FF9B35]'
                        : 'border-[#FF9B35] bg-[#FFF5EC] ring-1 ring-[#FF9B35]'
                      : isDark
                      ? 'border-zinc-800 bg-zinc-950 hover:border-zinc-700'
                      : 'border-[#E8E4DC] bg-[#FCFBF9] hover:border-[#D0C9BC]'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-bold">{obj.label}</span>
                    {selected && <CheckCircle2 className="w-5 h-5 text-[#FF9B35] shrink-0" />}
                  </div>
                  <p className={cn('text-xs leading-relaxed', mutedText)}>{obj.shortDesc}</p>
                  <div className={cn('pt-2 border-t text-[11px] space-y-1', isDark ? 'border-zinc-800' : 'border-[#E8E4DC]')}>
                    <div><strong>Meta:</strong> <span className={mutedText}>{obj.metaEquivalent}</span></div>
                    <div><strong>X:</strong> <span className={mutedText}>{obj.xEquivalent}</span></div>
                    <div className="text-[#FF9B35] font-medium">{obj.availabilityNote}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STEP 3: BUSINESS & CAMPAIGN INFORMATION */}
      {/* =================================================================== */}
      {step === 3 && (
        <div className={cn('rounded-3xl border p-6 sm:p-8 space-y-6', cardBg)}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold">Step 3: Business & Campaign Information</h2>
              <p className={cn('text-xs sm:text-sm mt-1', mutedText)}>
                Auto-populated from your Business Blueprint & Brand DNA. Edits made here customize this campaign only — your saved Brand Blueprint stays intact.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetBusinessFromBrandDna}
              className={cn(
                'px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0',
                isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-[#E8E4DC] hover:bg-[#F8F7F4]'
              )}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reload Brand DNA
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Business / Brand Name</label>
              <input
                className={inputCls}
                value={sd.businessInfo.businessName}
                onChange={(e) =>
                  updateStudio((prev) => ({
                    ...prev,
                    businessInfo: { ...prev.businessInfo, businessName: e.target.value }
                  }))
                }
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Industry / Category</label>
              <input
                className={inputCls}
                value={sd.businessInfo.industry}
                onChange={(e) =>
                  updateStudio((prev) => ({
                    ...prev,
                    businessInfo: { ...prev.businessInfo, industry: e.target.value }
                  }))
                }
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Product or Service Featured</label>
              <input
                className={inputCls}
                value={sd.businessInfo.productService}
                onChange={(e) =>
                  updateStudio((prev) => ({
                    ...prev,
                    businessInfo: { ...prev.businessInfo, productService: e.target.value }
                  }))
                }
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Target Geography / Region</label>
              <input
                className={inputCls}
                placeholder="e.g., United States, Nigeria, United Kingdom"
                value={sd.businessInfo.targetGeography}
                onChange={(e) =>
                  updateStudio((prev) => ({
                    ...prev,
                    businessInfo: { ...prev.businessInfo, targetGeography: e.target.value }
                  }))
                }
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold mb-1">Offer / Core Value Proposition</label>
              <textarea
                rows={2}
                className={inputCls}
                value={sd.businessInfo.offerValueProp}
                onChange={(e) =>
                  updateStudio((prev) => ({
                    ...prev,
                    businessInfo: { ...prev.businessInfo, offerValueProp: e.target.value }
                  }))
                }
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold mb-1">Campaign Angle / Main Message</label>
              <textarea
                rows={2}
                className={inputCls}
                value={sd.businessInfo.campaignAngle}
                onChange={(e) =>
                  updateStudio((prev) => ({
                    ...prev,
                    businessInfo: { ...prev.businessInfo, campaignAngle: e.target.value }
                  }))
                }
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Website / Destination Landing Page URL</label>
              <input
                type="url"
                placeholder="https://yourdomain.com/offer"
                className={inputCls}
                value={sd.businessInfo.websiteUrl}
                onChange={(e) =>
                  updateStudio((prev) => ({
                    ...prev,
                    businessInfo: { ...prev.businessInfo, websiteUrl: e.target.value }
                  }))
                }
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Primary Call-To-Action (CTA)</label>
              <input
                className={inputCls}
                placeholder="Learn More, Shop Now, Sign Up, Book Now..."
                value={sd.businessInfo.primaryCta}
                onChange={(e) =>
                  updateStudio((prev) => ({
                    ...prev,
                    businessInfo: { ...prev.businessInfo, primaryCta: e.target.value }
                  }))
                }
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Special Offer / Promo Code (Optional)</label>
              <input
                className={inputCls}
                placeholder="e.g., 20% off first order with LAUNCH20"
                value={sd.businessInfo.promoCodeOrOffer}
                onChange={(e) =>
                  updateStudio((prev) => ({
                    ...prev,
                    businessInfo: { ...prev.businessInfo, promoCodeOrOffer: e.target.value }
                  }))
                }
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Brand Tone & Voice</label>
              <input
                className={inputCls}
                value={sd.businessInfo.brandTone}
                onChange={(e) =>
                  updateStudio((prev) => ({
                    ...prev,
                    businessInfo: { ...prev.businessInfo, brandTone: e.target.value }
                  }))
                }
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold mb-1">Additional Campaign Notes</label>
              <textarea
                rows={2}
                className={inputCls}
                placeholder="Constraints, compliance requirements, seasonal context, or key selling points..."
                value={sd.businessInfo.additionalNotes}
                onChange={(e) =>
                  updateStudio((prev) => ({
                    ...prev,
                    businessInfo: { ...prev.businessInfo, additionalNotes: e.target.value }
                  }))
                }
              />
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STEP 4: AI CAMPAIGN STRATEGY GENERATOR */}
      {/* =================================================================== */}
      {step === 4 && (
        <div className={cn('rounded-3xl border p-6 sm:p-8 space-y-6', cardBg)}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-extrabold">Step 4: AI Campaign Strategy Generator</h2>
              <p className={cn('text-xs sm:text-sm mt-1', mutedText)}>
                Synthesize a tailored 10-part advertising plan using your platforms, objective, and offer. Edit any card directly or regenerate.
              </p>
            </div>
            <button
              type="button"
              disabled={busyAction === 'strategy'}
              onClick={() => handleGenerateStrategy()}
              className="px-5 py-2.5 rounded-xl bg-nc-gradient text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-60 shrink-0"
            >
              {busyAction === 'strategy' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {sd.aiStrategy.generatedAt ? 'Regenerate Full Strategy (4 Cr)' : 'Generate AI Strategy (4 Cr)'}
            </button>
          </div>

          {sd.aiStrategy.beginnerNotes && (
            <div className={cn('p-4 rounded-2xl border text-xs flex items-start gap-2.5', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#FFF5EC] border-[#FF9B35]/30')}>
              <Info className="w-4 h-4 text-[#FF9B35] shrink-0 mt-0.5" />
              <span>{sd.aiStrategy.beginnerNotes}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(
              [
                ['recommendedApproach', '1. Recommended Campaign Approach'],
                ['objectiveExplanation', '2. Objective Explanation'],
                ['recommendedPlatformsAndPlacements', '3. Recommended Platforms & Placements'],
                ['funnelAndMessagingDirection', '4. Funnel / Messaging Direction'],
                ['targetAudienceStrategy', '5. Target Audience Strategy'],
                ['creativeStrategy', '6. Creative Strategy'],
                ['adCopyStrategy', '7. Ad Copy Strategy'],
                ['budgetAndTestingStrategy', '8. Budget & Testing Strategy'],
                ['optimizationAndLaunchTips', '9. Optimization & Launch Tips']
              ] as Array<[keyof CampaignAiStrategy10, string]>
            ).map(([fieldKey, label]) => (
              <div
                key={fieldKey}
                className={cn(
                  'rounded-2xl border p-4 space-y-2',
                  isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#FCFBF9] border-[#E8E4DC]'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold">{label}</label>
                  <button
                    type="button"
                    disabled={busyAction === 'strategy'}
                    onClick={() => handleGenerateStrategy(label)}
                    className={cn('text-[11px] font-semibold text-[#FF9B35] hover:underline cursor-pointer')}
                  >
                    Refresh
                  </button>
                </div>
                <textarea
                  rows={3}
                  className={inputCls}
                  value={String(sd.aiStrategy[fieldKey] || '')}
                  onChange={(e) =>
                    updateStudio((prev) => ({
                      ...prev,
                      aiStrategy: { ...prev.aiStrategy, [fieldKey]: e.target.value }
                    }))
                  }
                />
              </div>
            ))}

            <div className={cn('rounded-2xl border p-4 space-y-2', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#FCFBF9] border-[#E8E4DC]')}>
              <label className="text-xs font-bold block">10. Recommended Key Metrics to Monitor (one per line)</label>
              <textarea
                rows={4}
                className={inputCls}
                value={(sd.aiStrategy.recommendedKeyMetrics || []).join('\n')}
                onChange={(e) =>
                  updateStudio((prev) => ({
                    ...prev,
                    aiStrategy: {
                      ...prev.aiStrategy,
                      recommendedKeyMetrics: e.target.value.split('\n').filter((x) => x.trim() !== '')
                    }
                  }))
                }
              />
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STEP 5: AUDIENCE TARGETING */}
      {/* =================================================================== */}
      {step === 5 && (
        <div className={cn('rounded-3xl border p-6 sm:p-8 space-y-6', cardBg)}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-extrabold">Step 5: Audience Targeting</h2>
              <p className={cn('text-xs sm:text-sm mt-1', mutedText)}>
                Use AI Recommended Targeting or configure Manual Custom Targeting with built-in Meta & X policy safeguards.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border p-1 border-[#E8E4DC] dark:border-zinc-800">
                {(['ai', 'manual'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() =>
                      updateStudio((prev) => ({
                        ...prev,
                        targeting: { ...prev.targeting, mode: m }
                      }))
                    }
                    className={cn(
                      'px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer',
                      sd.targeting.mode === m
                        ? 'bg-nc-gradient text-white'
                        : mutedText
                    )}
                  >
                    {m === 'ai' ? 'AI Recommended' : 'Manual Custom'}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={busyAction === 'targeting'}
                onClick={handleGenerateTargeting}
                className="px-4 py-2.5 rounded-xl bg-nc-gradient text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {busyAction === 'targeting' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                Generate AI Targeting (3 Cr)
              </button>
            </div>
          </div>

          {/* Special Ad Category & Policy Compliance Banner */}
          <div className={cn('p-4 rounded-2xl border space-y-2', isDark ? 'bg-amber-950/25 border-amber-800/60' : 'bg-amber-50 border-amber-200')}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Meta Special Ad Category & Restricted Targeting Check</span>
              </div>
              <select
                value={sd.targeting.specialAdCategory}
                onChange={(e) =>
                  updateStudio((prev) => ({
                    ...prev,
                    targeting: {
                      ...prev.targeting,
                      specialAdCategory: e.target.value as CampaignAudienceTargeting['specialAdCategory']
                    }
                  }))
                }
                className={cn(
                  'px-3 py-1.5 rounded-lg border text-xs font-semibold',
                  isDark ? 'bg-zinc-950 border-zinc-800 text-zinc-100' : 'bg-white border-amber-300 text-[#17191D]'
                )}
              >
                <option value="none">None (Standard Commercial Offer)</option>
                <option value="housing">Housing</option>
                <option value="employment">Employment / Jobs</option>
                <option value="credit">Credit / Loans / Financial Cards</option>
                <option value="social_political">Social Issues, Elections or Politics</option>
              </select>
            </div>
            {sd.targeting.specialAdCategory !== 'none' && (
              <p className="text-xs text-amber-800 dark:text-amber-200">
                <strong>Policy Notice:</strong> Special Ad Categories restrict age selection, gender targeting, ZIP codes, and detailed interest options inside Meta Ads Manager. Keep age/gender broad (`18–65+`, `All`).
              </p>
            )}
            <ul className={cn('text-[11px] space-y-0.5 list-disc pl-5', isDark ? 'text-amber-200/80' : 'text-amber-900/80')}>
              {sd.targeting.policyComplianceNotes.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Countries (comma separated)</label>
              <input
                className={inputCls}
                value={sd.targeting.countries.join(', ')}
                onChange={(e) =>
                  updateStudio((prev) => ({
                    ...prev,
                    targeting: {
                      ...prev.targeting,
                      countries: e.target.value.split(',').map((s) => s.trim()).filter(Boolean)
                    }
                  }))
                }
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">States / Regions (comma separated)</label>
              <input
                className={inputCls}
                placeholder="e.g., Lagos, Texas, California, London"
                value={sd.targeting.statesOrRegions.join(', ')}
                onChange={(e) =>
                  updateStudio((prev) => ({
                    ...prev,
                    targeting: {
                      ...prev.targeting,
                      statesOrRegions: e.target.value.split(',').map((s) => s.trim()).filter(Boolean)
                    }
                  }))
                }
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Cities / Local Areas</label>
              <input
                className={inputCls}
                placeholder="Optional local city radius"
                value={sd.targeting.citiesOrLocalAreas.join(', ')}
                onChange={(e) =>
                  updateStudio((prev) => ({
                    ...prev,
                    targeting: {
                      ...prev.targeting,
                      citiesOrLocalAreas: e.target.value.split(',').map((s) => s.trim()).filter(Boolean)
                    }
                  }))
                }
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Min Age</label>
              <input
                type="number"
                min={18}
                max={64}
                className={inputCls}
                value={sd.targeting.ageMin}
                onChange={(e) =>
                  updateStudio((prev) => ({
                    ...prev,
                    targeting: { ...prev.targeting, ageMin: Math.max(18, Number(e.target.value) || 18) }
                  }))
                }
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Max Age</label>
              <input
                type="number"
                min={18}
                max={65}
                className={inputCls}
                value={sd.targeting.ageMax}
                onChange={(e) =>
                  updateStudio((prev) => ({
                    ...prev,
                    targeting: { ...prev.targeting, ageMax: Math.min(65, Number(e.target.value) || 65) }
                  }))
                }
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Gender (where policy permits)</label>
              <select
                className={inputCls}
                value={sd.targeting.gender}
                onChange={(e) =>
                  updateStudio((prev) => ({
                    ...prev,
                    targeting: { ...prev.targeting, gender: e.target.value as any }
                  }))
                }
              >
                <option value="all">All Genders (Recommended)</option>
                <option value="female">Women</option>
                <option value="male">Men</option>
                <option value="not_restricted">Do Not Restrict (Policy Safe)</option>
              </select>
            </div>
          </div>

          {/* Interests Tag Editor */}
          <div className="space-y-2.5">
            <label className="block text-xs font-semibold">Interests & Topic Signals</label>
            <div className="flex flex-wrap gap-2">
              {sd.targeting.interests.map((tag, idx) => (
                <span
                  key={`${tag}-${idx}`}
                  className={cn(
                    'inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border text-xs font-medium',
                    isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]'
                  )}
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() =>
                      updateStudio((prev) => ({
                        ...prev,
                        targeting: {
                          ...prev.targeting,
                          interests: prev.targeting.interests.filter((_, i) => i !== idx)
                        }
                      }))
                    }
                    className="opacity-60 hover:opacity-100 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2 max-w-md">
              <input
                className={inputCls}
                value={interestInput}
                onChange={(e) => setInterestInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && interestInput.trim()) {
                    e.preventDefault();
                    updateStudio((prev) => ({
                      ...prev,
                      targeting: {
                        ...prev.targeting,
                        interests: [...prev.targeting.interests, interestInput.trim()]
                      }
                    }));
                    setInterestInput('');
                  }
                }}
                placeholder="Add an interest tag and press Enter..."
              />
              <button
                type="button"
                onClick={() => {
                  if (!interestInput.trim()) return;
                  updateStudio((prev) => ({
                    ...prev,
                    targeting: {
                      ...prev.targeting,
                      interests: [...prev.targeting.interests, interestInput.trim()]
                    }
                  }));
                  setInterestInput('');
                }}
                className={cn('px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer', isDark ? 'border-zinc-700' : 'border-[#E8E4DC] bg-white')}
              >
                Add
              </button>
            </div>
          </div>

          {/* Retargeting & Platform Tips */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className={cn('p-4 rounded-2xl border space-y-2', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#FCFBF9] border-[#E8E4DC]')}>
              <div className="font-bold">Retargeting & Custom Audience Ideas</div>
              <ul className={cn('space-y-1 list-disc pl-4', mutedText)}>
                {sd.targeting.retargetingSuggestions.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
            <div className={cn('p-4 rounded-2xl border space-y-2', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#FCFBF9] border-[#E8E4DC]')}>
              <div className="font-bold">Platform Audience Tips</div>
              {sd.targeting.platformAudienceTips.meta && (
                <p className={mutedText}><strong>Meta:</strong> {sd.targeting.platformAudienceTips.meta}</p>
              )}
              {sd.targeting.platformAudienceTips.x && (
                <p className={mutedText}><strong>X Ads:</strong> {sd.targeting.platformAudienceTips.x}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STEP 6: BUDGET & CAMPAIGN DURATION */}
      {/* =================================================================== */}
      {step === 6 && (
        <div className={cn('rounded-3xl border p-6 sm:p-8 space-y-6', cardBg)}>
          <div>
            <h2 className="text-xl font-extrabold">Step 6: Budget & Campaign Duration</h2>
            <p className={cn('text-xs sm:text-sm mt-1', mutedText)}>
              Plan your daily or total campaign budget, dates, currency, and recommended split across selected platforms.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Budget Type</label>
              <select
                className={inputCls}
                value={sd.budget.budgetType}
                onChange={(e) => {
                  const nextType = e.target.value as 'daily' | 'lifetime';
                  updateStudio((prev) => ({
                    ...prev,
                    budget: {
                      ...prev.budget,
                      budgetType: nextType,
                      platformAllocation: buildPlatformAllocation(
                        prev.platforms,
                        nextType,
                        prev.budget.amount,
                        prev.budget.durationDays
                      )
                    }
                  }));
                }}
              >
                <option value="daily">Daily Budget</option>
                <option value="lifetime">Total Campaign Budget</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Currency</label>
              <select
                className={inputCls}
                value={sd.budget.currency}
                onChange={(e) =>
                  updateStudio((prev) => ({
                    ...prev,
                    budget: { ...prev.budget, currency: e.target.value as CampaignBudgetSchedule['currency'] }
                  }))
                }
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {sd.budget.budgetType === 'daily' ? 'Daily Spend Amount' : 'Total Budget Amount'}
              </label>
              <input
                type="number"
                min={1}
                className={inputCls}
                value={sd.budget.amount}
                onChange={(e) => {
                  const val = Math.max(1, Number(e.target.value) || 1);
                  updateStudio((prev) => ({
                    ...prev,
                    budget: {
                      ...prev.budget,
                      amount: val,
                      platformAllocation: buildPlatformAllocation(
                        prev.platforms,
                        prev.budget.budgetType,
                        val,
                        prev.budget.durationDays
                      )
                    }
                  }));
                }}
              />
            </div>

            <div className={cn('p-3 rounded-xl border flex flex-col justify-center', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#FFF5EC] border-[#FF9B35]/30')}>
              <span className={cn('text-[10px] font-bold uppercase tracking-wider', mutedText)}>
                Estimated Campaign Total
              </span>
              <span className="text-lg font-extrabold tabular-nums">
                {formatCurrencyValue(
                  sd.budget.budgetType === 'daily'
                    ? sd.budget.amount * sd.budget.durationDays
                    : sd.budget.amount,
                  sd.budget.currency
                )}{' '}
                <span className={cn('text-xs font-medium', mutedText)}>({sd.budget.durationDays} days)</span>
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Start Date</label>
              <input
                type="date"
                className={inputCls}
                value={sd.budget.startDate}
                onChange={(e) => {
                  const start = e.target.value;
                  const days = computeDurationDays(start, sd.budget.endDate);
                  updateStudio((prev) => ({
                    ...prev,
                    budget: {
                      ...prev.budget,
                      startDate: start,
                      durationDays: days,
                      platformAllocation: buildPlatformAllocation(
                        prev.platforms,
                        prev.budget.budgetType,
                        prev.budget.amount,
                        days
                      )
                    }
                  }));
                }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">End Date</label>
              <input
                type="date"
                className={inputCls}
                value={sd.budget.endDate}
                onChange={(e) => {
                  const end = e.target.value;
                  const days = computeDurationDays(sd.budget.startDate, end);
                  updateStudio((prev) => ({
                    ...prev,
                    budget: {
                      ...prev.budget,
                      endDate: end,
                      durationDays: days,
                      platformAllocation: buildPlatformAllocation(
                        prev.platforms,
                        prev.budget.budgetType,
                        prev.budget.amount,
                        days
                      )
                    }
                  }));
                }}
              />
            </div>
          </div>

          {/* Platform Allocation */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {sd.budget.platformAllocation.map((alloc) => (
              <div
                key={alloc.platform}
                className={cn('p-4 rounded-2xl border space-y-2', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#FCFBF9] border-[#E8E4DC]')}
              >
                <div className="flex items-center justify-between">
                  <PlatformLabelChip platform={alloc.platform} isDark={isDark} compact />
                  <span className="text-sm font-extrabold tabular-nums text-[#FF9B35]">{alloc.percentage}%</span>
                </div>
                <div className="text-xs font-bold tabular-nums">
                  ≈ {formatCurrencyValue(alloc.dailyEquivalent, sd.budget.currency)} / day
                </div>
                <p className={cn('text-[11px]', mutedText)}>{alloc.rationale}</p>
              </div>
            ))}
          </div>

          {/* Testing Guidance & Minimum Spend Disclaimer */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className={cn('p-4 rounded-2xl border space-y-2', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#FCFBF9] border-[#E8E4DC]')}>
              <div className="font-bold">Recommended Testing & Pacing Phases</div>
              <p className={mutedText}>{sd.budget.testingBudgetRecommendation}</p>
              <ul className="space-y-1.5 pt-1">
                {sd.budget.recommendedPhases.map((ph, i) => (
                  <li key={i}>
                    <strong>{ph.phase} ({ph.days}):</strong> <span className={mutedText}>{ph.objective}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className={cn('p-4 rounded-2xl border space-y-2', isDark ? 'bg-amber-950/20 border-amber-800/50' : 'bg-[#FFF5EC] border-[#FF9B35]/30')}>
              <div className="font-bold flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0" /> Platform Minimum Spend Disclaimer
              </div>
              <p className={mutedText}>
                {CURRENCY_OPTIONS.find((c) => c.code === sd.budget.currency)?.platformMinNote}{' '}
                {sd.budget.minimumSpendDisclaimer}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STEP 7: AD COPY GENERATOR */}
      {/* =================================================================== */}
      {step === 7 && (
        <div className={cn('rounded-3xl border p-6 sm:p-8 space-y-6', cardBg)}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-extrabold">Step 7: Platform-Adapted Ad Copy Generator</h2>
              <p className={cn('text-xs sm:text-sm mt-1', mutedText)}>
                Generate, edit, compare, favorite, and copy compliant ads tailored for Facebook, Instagram, and X (280-char safe).
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setCompareCopyMode((v) => !v)}
                className={cn(
                  'px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer',
                  compareCopyMode
                    ? 'border-[#FF9B35] bg-[#FF9B35]/15 text-[#FF9B35]'
                    : isDark
                    ? 'border-zinc-700 hover:bg-zinc-800'
                    : 'border-[#E8E4DC] bg-[#F8F7F4]'
                )}
              >
                <Columns2 className="w-4 h-4" />
                {compareCopyMode ? 'Grid View' : 'Compare Side-by-Side'}
              </button>

              <button
                type="button"
                disabled={busyAction === 'ad_copy'}
                onClick={() => handleGenerateAdCopy()}
                className="px-5 py-2.5 rounded-xl bg-nc-gradient text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
              >
                {busyAction === 'ad_copy' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                Generate Ad Copy & Scripts (4 Cr)
              </button>
            </div>
          </div>

          {/* 7 Angles Multi-Selector */}
          <div className="space-y-2">
            <div className="text-xs font-bold">Select Messaging Angles to Generate:</div>
            <div className="flex flex-wrap gap-2">
              {AD_COPY_ANGLES.map((ang) => {
                const active = selectedAngles.includes(ang.id);
                return (
                  <button
                    key={ang.id}
                    type="button"
                    onClick={() =>
                      setSelectedAngles((prev) =>
                        prev.includes(ang.id) && prev.length > 1
                          ? prev.filter((x) => x !== ang.id)
                          : prev.includes(ang.id)
                          ? prev
                          : [...prev, ang.id]
                      )
                    }
                    className={cn(
                      'px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition',
                      active
                        ? 'border-[#FF9B35] bg-[#FF9B35]/15 text-[#B45309] dark:text-[#FF9B35]'
                        : isDark
                        ? 'bg-zinc-950 border-zinc-800 text-zinc-400'
                        : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#52545A]'
                    )}
                    title={ang.summary}
                  >
                    {ang.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Platform Filter Tabs */}
          <div className="flex flex-wrap gap-2">
            {(['all', ...sd.platforms] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setCopyPlatformTab(tab)}
                className={cn(
                  'px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer',
                  copyPlatformTab === tab
                    ? isDark
                      ? 'bg-white text-[#17191D] border-white'
                      : 'bg-[#17191D] text-white border-[#17191D]'
                    : isDark
                    ? 'bg-zinc-950 border-zinc-800 text-zinc-300'
                    : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#52545A]'
                )}
              >
                {tab !== 'all' && <PlatformIcon platform={tab} className="w-3.5 h-3.5" />}
                <span>{tab === 'all' ? `All (${sd.adCopies.length})` : tab === 'x' ? 'X (Twitter)' : tab}</span>
              </button>
            ))}
          </div>

          {/* Copy Variations */}
          <div className={cn('grid gap-4', compareCopyMode ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1')}>
            {sd.adCopies
              .filter((c) => copyPlatformTab === 'all' || c.platform === copyPlatformTab)
              .map((cp) => (
                <div
                  key={cp.id}
                  className={cn(
                    'rounded-2xl border p-4 sm:p-5 space-y-3',
                    isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#FCFBF9] border-[#E8E4DC]'
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <PlatformLabelChip platform={cp.platform} isDark={isDark} compact />
                      <span className="text-xs font-bold text-[#FF9B35]">{cp.angleLabel}</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {cp.platform === 'x' && (
                        <span
                          className={cn(
                            'text-[11px] font-mono px-2 py-0.5 rounded',
                            cp.primaryText.length > 260 ? 'bg-rose-500/15 text-rose-500 font-bold' : mutedText
                          )}
                        >
                          {cp.primaryText.length}/280
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          updateStudio((prev) => ({
                            ...prev,
                            adCopies: prev.adCopies.map((x) =>
                              x.id === cp.id ? { ...x, isFavorite: !x.isFavorite } : x
                            )
                          }))
                        }
                        className={cn(
                          'p-1.5 rounded-lg cursor-pointer',
                          cp.isFavorite ? 'text-[#FF9B35]' : mutedText
                        )}
                        title="Save favorite variation"
                      >
                        <Star className={cn('w-4 h-4', cp.isFavorite && 'fill-[#FF9B35]')} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(
                            `${cp.headline}\n\n${cp.primaryText}\n\nCTA: ${cp.cta}`
                          );
                          toast.success('Copied ad variation!');
                        }}
                        className={cn('p-1.5 rounded-lg cursor-pointer', isDark ? 'hover:bg-zinc-800' : 'hover:bg-[#F2EFE9]')}
                        title="Copy ad variation"
                      >
                        <ClipboardCopy className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="md:col-span-2">
                      <label className="block text-[11px] font-semibold mb-1">Headline</label>
                      <input
                        className={inputCls}
                        value={cp.headline}
                        onChange={(e) =>
                          updateStudio((prev) => ({
                            ...prev,
                            adCopies: prev.adCopies.map((x) =>
                              x.id === cp.id ? { ...x, headline: e.target.value } : x
                            )
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">CTA</label>
                      <input
                        className={inputCls}
                        value={cp.cta}
                        onChange={(e) =>
                          updateStudio((prev) => ({
                            ...prev,
                            adCopies: prev.adCopies.map((x) =>
                              x.id === cp.id ? { ...x, cta: e.target.value } : x
                            )
                          }))
                        }
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold mb-1">Primary Ad Text</label>
                    <textarea
                      rows={3}
                      className={inputCls}
                      value={cp.primaryText}
                      onChange={(e) =>
                        updateStudio((prev) => ({
                          ...prev,
                          adCopies: prev.adCopies.map((x) =>
                            x.id === cp.id ? { ...x, primaryText: e.target.value } : x
                          )
                        }))
                      }
                    />
                  </div>

                  {cp.policyCheckNote && (
                    <div className={cn('text-[11px] flex items-center gap-1.5', mutedText)}>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>{cp.policyCheckNote}</span>
                    </div>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STEP 8: AD CREATIVE GENERATOR & VIDEO SCRIPTS */}
      {/* =================================================================== */}
      {step === 8 && (
        <div className={cn('rounded-3xl border p-6 sm:p-8 space-y-6', cardBg)}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-extrabold">Step 8: Ad Creative & Video Script Studio</h2>
              <p className={cn('text-xs sm:text-sm mt-1', mutedText)}>
                Customize placement-ready static ads with Brand DNA, generate custom AI images, upload product photos, or review video ad scripts & storyboards.
              </p>
            </div>

            <div className="inline-flex rounded-xl border p-1 border-[#E8E4DC] dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setCreativeSubTab('images')}
                className={cn(
                  'px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer',
                  creativeSubTab === 'images' ? 'bg-nc-gradient text-white' : mutedText
                )}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Image Creatives ({sd.adCreatives.length})
              </button>
              <button
                type="button"
                onClick={() => setCreativeSubTab('videos')}
                className={cn(
                  'px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer',
                  creativeSubTab === 'videos' ? 'bg-nc-gradient text-white' : mutedText
                )}
              >
                <Film className="w-3.5 h-3.5" />
                Video Ad Scripts ({sd.videoScripts.length})
              </button>
            </div>
          </div>

          {creativeSubTab === 'images' ? (
            <div className="space-y-5">
              {/* Placement Preset Adder */}
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn('text-xs font-bold mr-1', mutedText)}>Add Placement:</span>
                {PLACEMENT_PRESETS.filter((p) => sd.platforms.includes(p.platform)).map((preset) => (
                  <button
                    key={preset.placement}
                    type="button"
                    onClick={() => handleAddPlacementCreative(preset)}
                    className={cn(
                      'px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer',
                      isDark ? 'bg-zinc-950 border-zinc-800 hover:bg-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC] hover:bg-[#EFECE5]'
                    )}
                  >
                    <Plus className="w-3 h-3 text-[#FF9B35]" />
                    <PlatformIcon platform={preset.platform} className="w-3.5 h-3.5" />
                    <span>{preset.placement}</span>
                  </button>
                ))}
              </div>

              {/* Creative Selector Tabs */}
              <div className="flex flex-wrap gap-2">
                {sd.adCreatives.map((cr) => {
                  const selected = activeCreative?.id === cr.id;
                  return (
                    <button
                      key={cr.id}
                      type="button"
                      onClick={() => setSelectedCreativeId(cr.id)}
                      className={cn(
                        'px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer',
                        selected
                          ? 'border-[#FF9B35] bg-[#FF9B35]/15 text-[#B45309] dark:text-[#FF9B35]'
                          : isDark
                          ? 'bg-zinc-950 border-zinc-800 text-zinc-400'
                          : 'bg-[#FCFBF9] border-[#E8E4DC] text-[#52545A]'
                      )}
                    >
                      <PlatformIcon platform={cr.platform} className="w-3.5 h-3.5" />
                      <span>{cr.placement}</span>
                    </button>
                  );
                })}
              </div>

              {activeCreative && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Editor Controls */}
                  <div className={cn('lg:col-span-6 rounded-2xl border p-5 space-y-4', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#FCFBF9] border-[#E8E4DC]')}>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold">{activeCreative.placement}</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleDownloadSingleCreativePng(activeCreative)}
                          className={cn('px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1.5 cursor-pointer', isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9]')}
                        >
                          <Download className="w-3.5 h-3.5" /> Download PNG
                        </button>
                        {sd.adCreatives.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateStudio((prev) => ({
                                ...prev,
                                adCreatives: prev.adCreatives.filter((x) => x.id !== activeCreative.id)
                              }))
                            }
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold mb-1">Layout Style</label>
                        <select
                          className={inputCls}
                          value={activeCreative.styleType}
                          onChange={(e) =>
                            updateStudio((prev) => ({
                              ...prev,
                              adCreatives: prev.adCreatives.map((c) =>
                                c.id === activeCreative.id ? { ...c, styleType: e.target.value as AdStyleType } : c
                              )
                            }))
                          }
                        >
                          {AD_STYLE_TEMPLATES.map((tpl) => (
                            <option key={tpl.id} value={tpl.id}>
                              {tpl.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold mb-1">Badge Tag</label>
                        <input
                          className={inputCls}
                          value={activeCreative.badge}
                          onChange={(e) =>
                            updateStudio((prev) => ({
                              ...prev,
                              adCreatives: prev.adCreatives.map((c) =>
                                c.id === activeCreative.id ? { ...c, badge: e.target.value } : c
                              )
                            }))
                          }
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Creative Headline</label>
                      <input
                        className={inputCls}
                        value={activeCreative.headline}
                        onChange={(e) =>
                          updateStudio((prev) => ({
                            ...prev,
                            adCreatives: prev.adCreatives.map((c) =>
                              c.id === activeCreative.id ? { ...c, headline: e.target.value } : c
                            )
                          }))
                        }
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold mb-1">Creative Subheadline</label>
                      <textarea
                        rows={2}
                        className={inputCls}
                        value={activeCreative.subheadline}
                        onChange={(e) =>
                          updateStudio((prev) => ({
                            ...prev,
                            adCreatives: prev.adCreatives.map((c) =>
                              c.id === activeCreative.id ? { ...c, subheadline: e.target.value } : c
                            )
                          }))
                        }
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3 items-center">
                      <div>
                        <label className="block text-[11px] font-semibold mb-1">CTA Label</label>
                        <input
                          className={inputCls}
                          value={activeCreative.ctaText}
                          onChange={(e) =>
                            updateStudio((prev) => ({
                              ...prev,
                              adCreatives: prev.adCreatives.map((c) =>
                                c.id === activeCreative.id ? { ...c, ctaText: e.target.value } : c
                              )
                            }))
                          }
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold mb-1">
                          Scrim Contrast ({activeCreative.scrimDarkness}%)
                        </label>
                        <input
                          type="range"
                          min={35}
                          max={92}
                          value={activeCreative.scrimDarkness}
                          onChange={(e) =>
                            updateStudio((prev) => ({
                              ...prev,
                              adCreatives: prev.adCreatives.map((c) =>
                                c.id === activeCreative.id
                                  ? { ...c, scrimDarkness: Number(e.target.value) }
                                  : c
                              )
                            }))
                          }
                          className="w-full accent-[#FF9B35]"
                        />
                      </div>
                    </div>

                    {/* AI Image Gen + Custom Upload + Stock Gallery */}
                    <div className="space-y-2.5 pt-2 border-t border-[#E8E4DC] dark:border-zinc-800">
                      <label className="block text-[11px] font-bold uppercase tracking-wider">
                        Visual Background (AI Generate, Upload, or Curated Stock)
                      </label>
                      <div className="flex gap-2">
                        <input
                          className={inputCls}
                          value={customAiPrompt}
                          onChange={(e) => setCustomAiPrompt(e.target.value)}
                          placeholder={`Describe custom ad photo for ${sd.businessInfo.businessName}...`}
                        />
                        <button
                          type="button"
                          disabled={busyAction === 'ai_image'}
                          onClick={handleGenerateAiBackdrop}
                          className="px-3.5 py-2 rounded-xl bg-nc-gradient text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60"
                        >
                          {busyAction === 'ai_image' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Wand2 className="w-3.5 h-3.5" />
                          )}
                          AI Image (5 Cr)
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <label
                          className={cn(
                            'px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer',
                            isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-[#E8E4DC] bg-white hover:bg-[#F2EFE9]'
                          )}
                        >
                          <Upload className="w-3.5 h-3.5" />
                          Upload Custom Photo
                          <input type="file" accept="image/*" onChange={handleUploadCustomImage} className="hidden" />
                        </label>

                        {sd.businessInfo.brandLogoUrl && (
                          <label className="flex items-center gap-1.5 text-xs font-medium cursor-pointer">
                            <input
                              type="checkbox"
                              checked={activeCreative.includeBrandLogo}
                              onChange={(e) =>
                                updateStudio((prev) => ({
                                  ...prev,
                                  adCreatives: prev.adCreatives.map((c) =>
                                    c.id === activeCreative.id
                                      ? { ...c, includeBrandLogo: e.target.checked }
                                      : c
                                  )
                                }))
                              }
                              className="accent-[#FF9B35]"
                            />
                            Show Brand Logo
                          </label>
                        )}
                      </div>

                      <div className="grid grid-cols-4 gap-2">
                        {[
                          ...(directorContext.brandAssets?.gallery || []).map((g) => ({
                            id: g.id,
                            title: g.label,
                            url: g.url
                          })),
                          ...LOCAL_STOCK_GALLERY
                        ]
                          .slice(0, 8)
                          .map((img) => (
                            <button
                              key={img.id}
                              type="button"
                              onClick={() =>
                                updateStudio((prev) => ({
                                  ...prev,
                                  adCreatives: prev.adCreatives.map((c) =>
                                    c.id === activeCreative.id ? { ...c, bgImage: img.url } : c
                                  )
                                }))
                              }
                              className={cn(
                                'h-12 rounded-xl overflow-hidden border cursor-pointer',
                                activeCreative.bgImage === img.url
                                  ? 'border-[#FF9B35] ring-2 ring-[#FF9B35]'
                                  : isDark
                                  ? 'border-zinc-800'
                                  : 'border-[#E8E4DC]'
                              )}
                            >
                              <img src={img.url} alt={img.title} className="w-full h-full object-cover" />
                            </button>
                          ))}
                      </div>
                    </div>
                  </div>

                  {/* Live Scaled AdCanvasCard Render */}
                  <div className="lg:col-span-6 rounded-2xl bg-zinc-950 p-6 flex items-center justify-center min-h-[460px] overflow-hidden">
                    {(() => {
                      const concept = creativeItemToConcept(activeCreative, campaign);
                      const spec = AD_FORMAT_SPECS[concept.format] || AD_FORMAT_SPECS['1:1'];
                      const scale = Math.min(1, 370 / spec.previewWidth);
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
                              concept={concept}
                              businessName={sd.businessInfo.businessName}
                              logoUrl={
                                activeCreative.includeBrandLogo ? sd.businessInfo.brandLogoUrl : undefined
                              }
                            />
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* VIDEO AD SCRIPTS & STORYBOARDS */
            <div className="space-y-4">
              <div className={cn('p-4 rounded-2xl border text-xs flex items-center gap-2.5', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#FFF5EC] border-[#FF9B35]/30')}>
                <Info className="w-4 h-4 text-[#FF9B35] shrink-0" />
                <span>
                  <strong>Video Ad Script & Storyboard Guide:</strong> Use these shot-by-shot scripts to film UGC, Reels, or product demos cleanly. (Video rendering is not fabricated here.)
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {sd.videoScripts.map((vs) => (
                  <div
                    key={vs.id}
                    className={cn('p-5 rounded-2xl border space-y-3', isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-[#FCFBF9] border-[#E8E4DC]')}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <PlatformLabelChip platform={vs.platform} isDark={isDark} compact />
                        <span className="text-xs font-bold">{vs.durationSeconds}s Script</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(
                            `${vs.title}\n\n0-3s Hook: ${vs.hook0to3s}\n3-15s Body: ${vs.body3to15s}\n15-30s Offer/CTA: ${vs.offerCta15to30s}\nShots: ${vs.visualShots.join(' | ')}`
                          );
                          toast.success('Copied video script!');
                        }}
                        className="text-xs font-semibold text-[#FF9B35] flex items-center gap-1 cursor-pointer"
                      >
                        <ClipboardCopy className="w-3.5 h-3.5" /> Copy
                      </button>
                    </div>

                    <div className="text-sm font-bold">{vs.title}</div>

                    <div className="space-y-2 text-xs">
                      <div>
                        <strong className="text-[#FF9B35]">0–3s Opening Hook:</strong>
                        <textarea
                          rows={2}
                          className={cn(inputCls, 'mt-1')}
                          value={vs.hook0to3s}
                          onChange={(e) =>
                            updateStudio((prev) => ({
                              ...prev,
                              videoScripts: prev.videoScripts.map((x) =>
                                x.id === vs.id ? { ...x, hook0to3s: e.target.value } : x
                              )
                            }))
                          }
                        />
                      </div>
                      <div>
                        <strong>3–15s Value & Proof Body:</strong>
                        <textarea
                          rows={2}
                          className={cn(inputCls, 'mt-1')}
                          value={vs.body3to15s}
                          onChange={(e) =>
                            updateStudio((prev) => ({
                              ...prev,
                              videoScripts: prev.videoScripts.map((x) =>
                                x.id === vs.id ? { ...x, body3to15s: e.target.value } : x
                              )
                            }))
                          }
                        />
                      </div>
                      <div>
                        <strong>15–30s Offer & Call-To-Action:</strong>
                        <textarea
                          rows={2}
                          className={cn(inputCls, 'mt-1')}
                          value={vs.offerCta15to30s}
                          onChange={(e) =>
                            updateStudio((prev) => ({
                              ...prev,
                              videoScripts: prev.videoScripts.map((x) =>
                                x.id === vs.id ? { ...x, offerCta15to30s: e.target.value } : x
                              )
                            }))
                          }
                        />
                      </div>
                      <div>
                        <strong>Recommended Shot List:</strong>
                        <ul className={cn('list-disc pl-4 mt-1 space-y-0.5', mutedText)}>
                          {vs.visualShots.map((s, idx) => (
                            <li key={idx}>{s}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* STEP 9: AD PREVIEW WORKSPACE */}
      {/* =================================================================== */}
      {step === 9 && (
        <div className={cn('rounded-3xl border p-6 sm:p-8 space-y-5', cardBg)}>
          <div>
            <h2 className="text-xl font-extrabold">Step 9: Ad Preview Workspace</h2>
            <p className={cn('text-xs sm:text-sm mt-1', mutedText)}>
              Inspect illustrative mockups across Facebook Feed, Instagram Feed, Stories, Reels, and X Promoted Posts before launching.
            </p>
          </div>

          <AdPreviewMockups
            businessInfo={sd.businessInfo}
            adCopies={sd.adCopies}
            adCreatives={sd.adCreatives}
            platforms={sd.platforms}
            isDark={isDark}
            onUpdateCopy={(copyId, updates) =>
              updateStudio((prev) => ({
                ...prev,
                adCopies: prev.adCopies.map((x) => (x.id === copyId ? { ...x, ...updates } : x))
              }))
            }
            onUpdateCreative={(creativeId, updates) =>
              updateStudio((prev) => ({
                ...prev,
                adCreatives: prev.adCreatives.map((x) =>
                  x.id === creativeId ? { ...x, ...updates } : x
                )
              }))
            }
          />
        </div>
      )}

      {/* =================================================================== */}
      {/* STEP 10: CAMPAIGN REVIEW, AUDIT & MANUAL LAUNCH GUIDE */}
      {/* =================================================================== */}
      {step === 10 && (
        <CampaignLaunchGuideView
          campaign={campaign}
          isDark={isDark}
          isRunningAudit={busyAction === 'audit'}
          isGeneratingGuide={busyAction === 'launch_guide'}
          isExportingZip={busyAction === 'export_zip'}
          onRunAudit={handleRunAudit}
          onPrepareLaunchGuide={handlePrepareLaunchGuide}
          onExportCreativesZip={handleExportCreativesZip}
          onMarkReadyForLaunch={async () => {
            const updated: Campaign = {
              ...campaign,
              studioStatus: 'ready_for_launch',
              status: 'ready_for_launch',
              wizardStep: 10,
              currentStage: 10
            };
            onChangeCampaign(updated);
            await onPersistCampaign(updated, false);
          }}
          onMarkCompleted={async () => {
            const updated: Campaign = {
              ...campaign,
              studioStatus: 'completed',
              status: 'completed',
              wizardStep: 10,
              currentStage: 10
            };
            onChangeCampaign(updated);
            await onPersistCampaign(updated, false);
          }}
          onJumpToStep={goToStep}
        />
      )}

      {/* Bottom Step Navigation Bar */}
      <div className={cn('rounded-2xl border p-4 flex items-center justify-between gap-3', cardBg)}>
        <button
          type="button"
          disabled={step <= 1}
          onClick={() => goToStep(step - 1)}
          className={cn(
            'px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40',
            isDark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-[#E8E4DC] hover:bg-[#F8F7F4]'
          )}
        >
          <ArrowLeft className="w-4 h-4" />
          Previous Step
        </button>

        <div className={cn('text-xs font-semibold tabular-nums', mutedText)}>
          Step {step} of 10 · {WIZARD_STEPS[step - 1]?.title}
        </div>

        {step < 10 ? (
          <button
            type="button"
            onClick={() => goToStep(step + 1)}
            className="px-5 py-2.5 rounded-xl bg-nc-gradient hover:opacity-95 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            Next Step
            <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onBackToDashboard}
            className={cn(
              'px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer',
              isDark ? 'bg-white text-[#17191D]' : 'bg-[#17191D] text-white'
            )}
          >
            Back to Dashboard
          </button>
        )}
      </div>

      {/* Interactive AI Campaign Assistant Drawer */}
      <CampaignAiAssistantDrawer
        isOpen={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        campaign={campaign}
        brandContext={{
          businessName: directorContext.businessName,
          industry: directorContext.industryNiche,
          targetAudience: directorContext.targetAudience,
          coreOffer: directorContext.coreOffer,
          brandTone: directorContext.brandTone,
          colors: directorContext.colors
        }}
        isDark={isDark}
        onApplyPatch={handleApplyAssistantPatch}
        onCreditsUpdated={onSyncCredits}
      />
    </div>
  );
};
