import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  DollarSign,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Laptop,
  Layers,
  Link2,
  Loader2,
  Mail,
  Monitor,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Rocket,
  Save,
  Send,
  Settings2,
  ShieldCheck,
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
import { toast } from 'react-toastify';
import { cn } from '../../lib/utils';
import { useAuth } from '../../contexts/AuthContext';
import { useBrandContext } from '../../contexts/BrandContext';
import { auth } from '../../firebase';
import {
  buildFunnelBundleFromTemplate,
  FUNNEL_PAGE_LAYOUTS,
  FUNNEL_TEMPLATES,
  slugifyFunnelName
} from '../../data/funnelTemplates';
import {
  EmailDispatchLogItem,
  EmailProviderStatus,
  FunnelBundle,
  FunnelLead,
  FunnelLeadStage,
  FunnelPageLayoutVariant,
  LandingPageConfig,
  LeadFormField,
  ThankYouPageConfig
} from '../../types/funnel';
import {
  deleteFunnel,
  executeDueSequenceApi,
  generateFunnelStageAiApi,
  getEmailProviderStatusApi,
  loadUserFunnels,
  recordVisitorOrOwnerConversion,
  refreshFunnelState,
  sanitizeFirestoreId,
  saveFunnelBundle,
  saveSmtpProviderConfigApi,
  sendTestFunnelEmailApi,
  updateLeadCrmStage,
  verifySmtpConnectionApi
} from '../../services/funnelService';
import { FunnelPageTemplateView } from './FunnelPageTemplateView';
import { DomainDeploymentModal } from './DomainDeploymentModal';
import { compileFunnelDomainPages } from '../../utils/funnelHtmlGenerator';

interface LeadGenFunnelWorkspaceProps {
  isDark?: boolean;
  onNavigateTab?: (tab: string) => void;
}

const FUNNEL_STAGES = [
  { id: 1, label: '1. Traffic & UTM', short: 'Traffic', icon: Target },
  { id: 2, label: '2. Lead Magnet', short: 'Lead Magnet', icon: BookOpen },
  { id: 3, label: '3. Pages Studio', short: 'Pages', icon: Globe },
  { id: 4, label: '4. Capture Form', short: 'Form', icon: ClipboardList },
  { id: 5, label: '5. Email & Auto', short: 'Nurturing', icon: Mail },
  { id: 6, label: '6. Publish & ROI', short: 'Analytics', icon: BarChart3 }
];

export const LeadGenFunnelWorkspace: React.FC<LeadGenFunnelWorkspaceProps> = ({
  isDark = false,
  onNavigateTab
}) => {
  const { user, deductCredits } = useAuth();
  const { blueprint, profile } = useBrandContext();

  const effectiveUserId = auth.currentUser?.uid || sanitizeFirestoreId(user?.uid || 'workspace_owner');

  const [funnels, setFunnels] = useState<FunnelBundle[]>([]);
  const [activeFunnelId, setActiveFunnelId] = useState<string>('');
  const [activeStage, setActiveStage] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [aiLoadingStage, setAiLoadingStage] = useState<string | null>(null);
  const [lastAiWarning, setLastAiWarning] = useState<string | null>(null);

  // Template selector modal
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [newFunnelName, setNewFunnelName] = useState('');

  // Stage 3 editor/preview state
  const [activePageTab, setActivePageTab] = useState<'landing' | 'thank_you'>('landing');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');

  // Subdomain & Custom Domain publishing modal state
  const [isDomainModalOpen, setIsDomainModalOpen] = useState(false);
  const [domainModalInitialTab, setDomainModalInitialTab] = useState<'subdomain' | 'custom'>('subdomain');

  // Stage 5 Email provider state
  const [emailStatus, setEmailStatus] = useState<EmailProviderStatus>({
    configured: false,
    provider: 'unconfigured',
    fromEmail: '',
    fromName: 'NovaContentAI Growth',
    missingRequirements: []
  });
  const [dispatchLogs, setDispatchLogs] = useState<EmailDispatchLogItem[]>([]);
  const [smtpForm, setSmtpForm] = useState({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    user: '',
    pass: '',
    fromEmail: '',
    fromName: blueprint?.businessName || 'NovaContentAI Growth'
  });
  const [testRecipient, setTestRecipient] = useState(user?.email || '');
  const [verifyingSmtp, setVerifyingSmtp] = useState(false);
  const [sendingTestEmail, setSendingTestEmail] = useState(false);
  const [executingSequence, setExecutingSequence] = useState(false);

  // Stage 6 Conversion modal state
  const [isConversionModalOpen, setIsConversionModalOpen] = useState(false);
  const [conversionModalLead, setConversionModalLead] = useState<FunnelLead | null>(null);
  const [convForm, setConvForm] = useState({
    offerName: blueprint?.coreOffer || 'VIP Client Package',
    amount: 497,
    eventType: 'sale' as 'sale' | 'booking' | 'upsell',
    leadEmail: ''
  });
  const [recordingConversion, setRecordingConversion] = useState(false);

  const activeBundle = useMemo(
    () => funnels.find((f) => f.funnel.id === activeFunnelId) || funnels[0] || null,
    [funnels, activeFunnelId]
  );

  // Initial load of persisted funnels + email provider status
  useEffect(() => {
    let mounted = true;
    setLoading(true);
    loadUserFunnels(effectiveUserId)
      .then(async (loaded) => {
        if (!mounted) return;
        if (loaded.length === 0) {
          const starter = buildFunnelBundleFromTemplate({
            templateId: 'tpl_b2b_playbook',
            userId: effectiveUserId,
            blueprint,
            profile
          });
          const persisted = await saveFunnelBundle(starter);
          if (!mounted) return;
          setFunnels([persisted]);
          setActiveFunnelId(persisted.funnel.id);
          setActiveStage(persisted.funnel.currentStage || 1);
        } else {
          setFunnels(loaded);
          setActiveFunnelId(loaded[0].funnel.id);
          setActiveStage(loaded[0].funnel.currentStage || 1);
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    getEmailProviderStatusApi(effectiveUserId)
      .then((res) => {
        if (!mounted) return;
        if (res.status) setEmailStatus(res.status);
        if (res.logs) setDispatchLogs(res.logs);
        if (res.smtpSummary) {
          setSmtpForm((prev) => ({
            ...prev,
            host: res.smtpSummary.host || prev.host,
            port: res.smtpSummary.port || prev.port,
            secure: Boolean(res.smtpSummary.secure),
            user: res.smtpSummary.user || prev.user,
            fromEmail: res.smtpSummary.fromEmail || prev.fromEmail,
            fromName: res.smtpSummary.fromName || prev.fromName
          }));
        }
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, [effectiveUserId]);

  const updateActiveBundleLocal = (updater: (bundle: FunnelBundle) => FunnelBundle) => {
    if (!activeBundle) return;
    const updated = updater(activeBundle);
    setFunnels((prev) => prev.map((b) => (b.funnel.id === updated.funnel.id ? updated : b)));
  };

  const persistActiveBundle = async (overrideBundle?: FunnelBundle, notify = true) => {
    const target = overrideBundle || activeBundle;
    if (!target) return;
    setSaving(true);
    try {
      const saved = await saveFunnelBundle(target);
      setFunnels((prev) => prev.map((b) => (b.funnel.id === saved.funnel.id ? saved : b)));
      if (notify) toast.success('Funnel saved to database');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save funnel');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateFromTemplate = async (templateId: string) => {
    const created = buildFunnelBundleFromTemplate({
      templateId,
      customName: newFunnelName.trim() || undefined,
      userId: effectiveUserId,
      blueprint,
      profile
    });
    setSaving(true);
    try {
      const saved = await saveFunnelBundle(created);
      setFunnels((prev) => [saved, ...prev]);
      setActiveFunnelId(saved.funnel.id);
      setActiveStage(1);
      setNewFunnelName('');
      setIsTemplateModalOpen(false);
      toast.success(`Created "${saved.funnel.name}"`);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteFunnel = async (funnelId: string) => {
    if (funnels.length <= 1) {
      toast.warning('Keep at least one Lead Generation funnel active.');
      return;
    }
    await deleteFunnel(funnelId);
    const remaining = funnels.filter((f) => f.funnel.id !== funnelId);
    setFunnels(remaining);
    if (activeFunnelId === funnelId && remaining[0]) {
      setActiveFunnelId(remaining[0].funnel.id);
    }
    toast.info('Funnel deleted.');
  };

  const handleTogglePublish = async () => {
    if (!activeBundle) return;
    const nextStatus = activeBundle.funnel.status === 'published' ? 'draft' : 'published';
    const nextBundle: FunnelBundle = {
      ...activeBundle,
      funnel: {
        ...activeBundle.funnel,
        status: nextStatus,
        publishedAt: nextStatus === 'published' ? new Date().toISOString() : activeBundle.funnel.publishedAt
      },
      landingPage: {
        ...activeBundle.landingPage,
        status: nextStatus === 'published' ? 'published' : 'draft'
      },
      thankYouPage: {
        ...activeBundle.thankYouPage,
        status: nextStatus === 'published' ? 'published' : 'draft'
      }
    };
    await persistActiveBundle(nextBundle, false);
    if (nextStatus === 'published') {
      toast.success(`Funnel published live at /f/${nextBundle.funnel.slug}`);
    } else {
      toast.info('Funnel switched back to Draft mode.');
    }
  };

  const handleRefreshLiveMetrics = async () => {
    if (!activeBundle) return;
    const refreshed = await refreshFunnelState(activeBundle.funnel.id);
    if (refreshed) {
      setFunnels((prev) => prev.map((b) => (b.funnel.id === refreshed.funnel.id ? refreshed : b)));
      if (refreshed.dispatchLogs) setDispatchLogs(refreshed.dispatchLogs);
      toast.success('Synced live leads, conversions, and analytics.');
    }
  };

  const handleAiGenerateStage = async (
    stage: 'traffic_strategy' | 'lead_magnet' | 'landing_page' | 'thank_you_page' | 'email_sequence'
  ) => {
    if (!activeBundle) return;
    const ok = await deductCredits(3, 'funnel_ai_stage');
    if (!ok) return;

    setAiLoadingStage(stage);
    setLastAiWarning(null);
    try {
      const res = await generateFunnelStageAiApi({
        stage,
        businessName: activeBundle.funnel.businessName,
        industry: activeBundle.funnel.industry || 'B2B Growth',
        targetAudience: activeBundle.funnel.targetAudience || 'Founders & Operators',
        coreOffer: activeBundle.funnel.coreOffer || 'Flagship Growth Package',
        painPoint: activeBundle.funnel.trafficStrategy.corePainPoint || 'Slow client acquisition',
        pricePoint: activeBundle.funnel.pricePoint
      });

      if (res.warning) {
        setLastAiWarning(res.warning);
        toast.info('Using structured Brand Foundation template (configure OPENAI_API_KEY in Settings > Secrets for live AI generation).');
        return;
      }

      if (!res.data) return;

      let updated: FunnelBundle = activeBundle;
      if (stage === 'traffic_strategy') {
        updated = {
          ...activeBundle,
          funnel: {
            ...activeBundle.funnel,
            trafficStrategy: { ...activeBundle.funnel.trafficStrategy, ...res.data }
          }
        };
      } else if (stage === 'lead_magnet') {
        updated = {
          ...activeBundle,
          leadMagnet: {
            ...activeBundle.leadMagnet,
            title: res.data.title || activeBundle.leadMagnet.title,
            subtitle: res.data.subtitle || activeBundle.leadMagnet.subtitle,
            format: res.data.format || activeBundle.leadMagnet.format,
            content: {
              overview: res.data.overview || activeBundle.leadMagnet.content.overview,
              keyTakeaways: res.data.keyTakeaways || activeBundle.leadMagnet.content.keyTakeaways,
              chapters: res.data.chapters || activeBundle.leadMagnet.content.chapters,
              checklistItems: res.data.checklistItems || activeBundle.leadMagnet.content.checklistItems
            }
          }
        };
      } else if (stage === 'landing_page') {
        updated = {
          ...activeBundle,
          landingPage: {
            ...activeBundle.landingPage,
            config: {
              ...(activeBundle.landingPage.config as LandingPageConfig),
              ...res.data
            }
          }
        };
      } else if (stage === 'thank_you_page') {
        updated = {
          ...activeBundle,
          thankYouPage: {
            ...activeBundle.thankYouPage,
            config: {
              ...(activeBundle.thankYouPage.config as ThankYouPageConfig),
              ...res.data
            }
          }
        };
      } else if (stage === 'email_sequence' && Array.isArray(res.data.steps)) {
        updated = {
          ...activeBundle,
          emailSequence: {
            ...activeBundle.emailSequence,
            steps: res.data.steps.map((s: any, i: number) => ({
              id: `step_${i}`,
              dayOffset: Number(s.dayOffset ?? i * 2),
              subject: s.subject,
              previewText: s.previewText || '',
              body: s.body,
              ctaText: s.ctaText || 'Open Resource',
              ctaUrl: i === 0 ? '{{lead_magnet_url}}' : '{{thank_you_url}}',
              enabled: true
            }))
          }
        };
      }

      await persistActiveBundle(updated, false);
      toast.success('Gemini AI generated stage copy & saved to funnel.');
    } catch (err: any) {
      toast.error(err?.message || 'AI generation failed.');
    } finally {
      setAiLoadingStage(null);
    }
  };

  // SMTP Handlers
  const handleSaveAndVerifySmtp = async () => {
    setVerifyingSmtp(true);
    try {
      const cfgRes = await saveSmtpProviderConfigApi({
        userId: effectiveUserId,
        ...smtpForm
      });
      if (cfgRes.status) setEmailStatus(cfgRes.status);
      const verRes = await verifySmtpConnectionApi({
        userId: effectiveUserId,
        ...smtpForm
      });
      if (verRes.success) {
        toast.success(verRes.message);
      } else {
        toast.error(verRes.message || 'SMTP verification failed');
      }
      const st = await getEmailProviderStatusApi(effectiveUserId);
      setEmailStatus(st.status);
      setDispatchLogs(st.logs);
    } finally {
      setVerifyingSmtp(false);
    }
  };

  const handleSendTestEmail = async () => {
    if (!testRecipient) {
      toast.error('Enter a recipient email address for the test.');
      return;
    }
    setSendingTestEmail(true);
    try {
      const res = await sendTestFunnelEmailApi({
        userId: effectiveUserId,
        to: testRecipient,
        businessName: activeBundle?.funnel.businessName || 'NovaContentAI'
      });
      if (res.success) {
        toast.success(`Real email delivered via ${res.provider}!`);
      } else {
        toast.error(res.error || 'Could not send email (provider unconfigured or rejected).');
      }
      const st = await getEmailProviderStatusApi(effectiveUserId);
      setEmailStatus(st.status);
      setDispatchLogs(st.logs);
    } finally {
      setSendingTestEmail(false);
    }
  };

  const handleExecuteDueSequences = async () => {
    if (!activeBundle) return;
    setExecutingSequence(true);
    try {
      const res = await executeDueSequenceApi(activeBundle.funnel.id);
      if (res.sent > 0) {
        toast.success(`Dispatched ${res.sent} real nurturing email(s)!`);
      } else if (res.unconfigured > 0) {
        toast.warning(`Email provider is unconfigured (${res.unconfigured} leads skipped). Configure SMTP or RESEND_API_KEY above to deliver real emails.`);
      } else if (res.failed > 0) {
        toast.error(`Delivery failed for ${res.failed} lead(s). Check dispatch logs.`);
      } else {
        toast.info('No pending leads due for follow-up right now.');
      }
      await handleRefreshLiveMetrics();
      const st = await getEmailProviderStatusApi(effectiveUserId);
      setDispatchLogs(st.logs);
    } finally {
      setExecutingSequence(false);
    }
  };

  const handleRecordOwnerConversion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBundle) return;
    setRecordingConversion(true);
    try {
      const res = await recordVisitorOrOwnerConversion({
        mode: 'owner',
        funnelId: activeBundle.funnel.id,
        userId: effectiveUserId,
        leadId: conversionModalLead?.id,
        leadEmail: conversionModalLead?.email || convForm.leadEmail || undefined,
        offerName: convForm.offerName,
        eventType: convForm.eventType,
        amount: Number(convForm.amount) || 0,
        funnelName: activeBundle.funnel.name
      });
      if (res.success) {
        toast.success(`Recorded $${convForm.amount} conversion & synced CRM!`);
        setConversionModalLead(null);
        setIsConversionModalOpen(false);
        await handleRefreshLiveMetrics();
      } else {
        toast.error(res.error || 'Failed recording conversion.');
      }
    } finally {
      setRecordingConversion(false);
    }
  };

  if (loading || !activeBundle) {
    return (
      <div className="p-12 flex items-center justify-center gap-3 text-sm text-[#777A80]">
        <Loader2 className="w-5 h-5 animate-spin text-[#FF9B35]" />
        <span>Loading Lead Generation Funnel Engine...</span>
      </div>
    );
  }

  const { funnel, landingPage, thankYouPage, leadMagnet, leadForm, emailSequence, automations, leads, analyticsSummary } = activeBundle;
  const lpConfig = landingPage.config as LandingPageConfig;
  const tyConfig = thankYouPage.config as ThankYouPageConfig;
  const trackedLandingUrl = `${window.location.origin}/f/${funnel.slug}?utm_source=${encodeURIComponent(
    funnel.trafficStrategy.utmSource || 'meta'
  )}&utm_medium=${encodeURIComponent(
    funnel.trafficStrategy.utmMedium || 'paid_social'
  )}&utm_campaign=${encodeURIComponent(funnel.trafficStrategy.utmCampaign || funnel.slug)}`;

  const cardBg = isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-100' : 'bg-white border-[#E8E4DC] text-[#17191D]';
  const subCardBg = isDark ? 'bg-zinc-950 border-zinc-800 text-zinc-100' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]';
  const inputBg = isDark
    ? 'bg-zinc-950 border-zinc-800 text-zinc-100 focus:border-[#FF9B35] outline-none'
    : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D] focus:border-[#FF9B35] focus:bg-white outline-none';
  const dividerClass = isDark ? 'border-zinc-800' : 'border-[#E8E4DC]';
  const mutedText = isDark ? 'text-zinc-400' : 'text-[#777A80]';
  const primaryNeutralBtn = isDark
    ? 'bg-white hover:bg-zinc-200 text-[#17191D]'
    : 'bg-[#17191D] hover:bg-[#2a2d35] text-white';
  const secondaryBtn = isDark
    ? 'border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700'
    : 'border-[#E8E4DC] bg-white text-[#17191D] hover:bg-[#F2EFE9]';

  return (
    <div className="space-y-6">
      {/* Top Funnel Selector & Actions Bar */}
      <div className={cn('p-5 sm:p-6 rounded-3xl border shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4', cardBg)}>
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
            <span className={cn('font-semibold tracking-tight', isDark ? 'text-zinc-300' : 'text-[#52545A]')}>
              Lead Generation Funnel Engine
            </span>
            <span aria-hidden="true" className={mutedText}>·</span>
            <span
              className={cn(
                'font-semibold',
                funnel.status === 'published' ? 'text-emerald-600' : 'text-[#FF9B35]'
              )}
            >
              {funnel.status === 'published' ? 'Live Public' : 'Draft'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
            <select
              value={funnel.id}
              onChange={(e) => setActiveFunnelId(e.target.value)}
              className={cn('px-3.5 py-2 rounded-xl border text-sm font-semibold', inputBg)}
            >
              {funnels.map((f) => (
                <option key={f.funnel.id} value={f.funnel.id}>
                  {f.funnel.name} ({f.leads.length} leads)
                </option>
              ))}
            </select>
            <button
              onClick={() => setIsTemplateModalOpen(true)}
              className={cn('px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0', primaryNeutralBtn)}
            >
              <Plus size={14} />
              <span>New Funnel / Templates</span>
            </button>
            {funnels.length > 1 && (
              <button
                onClick={() => handleDeleteFunnel(funnel.id)}
                title="Delete active funnel"
                className={cn('p-2 rounded-full border cursor-pointer transition-colors', isDark ? 'border-zinc-800 text-red-400 hover:bg-red-950/40' : 'border-red-200 text-red-600 hover:bg-red-50')}
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
          {(funnel.subdomainSlug || funnel.customDomain) && (
            <div className={cn('flex flex-wrap items-center gap-3 pt-1 text-xs font-mono', mutedText)}>
              {funnel.subdomainSlug && (
                <a
                  href={`/site/${funnel.subdomainSlug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-emerald-600 hover:underline font-medium"
                >
                  <Globe size={11} />
                  <span>{funnel.subdomainSlug}.novacontent.site</span>
                  <ExternalLink size={10} />
                </a>
              )}
              {funnel.customDomain && (
                <span className="inline-flex items-center gap-1 text-[#FF9B35] font-medium">
                  <span>Custom: {funnel.customDomain}</span>
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => persistActiveBundle()}
            disabled={saving}
            className={cn(
              'px-4 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0',
              secondaryBtn
            )}
          >
            {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            <span>Save Funnel</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDomainModalInitialTab('subdomain');
              setIsDomainModalOpen(true);
            }}
            className={cn(
              'px-4 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0',
              funnel.subdomainSlug || funnel.customDomain
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/15'
                : secondaryBtn
            )}
          >
            <Globe size={13} />
            <span>{funnel.subdomainSlug || funnel.customDomain ? 'Domain Connected' : 'Subdomain / Domain'}</span>
          </button>

          <Link
            to={`/f/${funnel.slug}${funnel.status !== 'published' ? '?preview=true' : ''}`}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              'px-4 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0',
              secondaryBtn
            )}
          >
            <Eye size={13} />
            <span>{funnel.status === 'published' ? 'Open Live Page' : 'Preview Draft'}</span>
            <ExternalLink size={11} />
          </Link>

          <button
            onClick={handleTogglePublish}
            className={cn(
              'px-4 py-2 rounded-full text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer shadow-xs transition-opacity whitespace-nowrap shrink-0',
              funnel.status === 'published'
                ? 'bg-amber-600 hover:bg-amber-700'
                : 'bg-nc-gradient hover:opacity-95'
            )}
          >
            <Rocket size={13} />
            <span>{funnel.status === 'published' ? 'Unpublish Funnel' : 'Publish Live'}</span>
          </button>
        </div>
      </div>

      {/* Connected End-to-End Pipeline Stepper */}
      <div className={cn('p-1.5 rounded-full border overflow-x-auto flex items-center gap-1', cardBg)}>
        {FUNNEL_STAGES.map((st) => {
          const Icon = st.icon;
          const active = activeStage === st.id;
          return (
            <button
              key={st.id}
              onClick={() => setActiveStage(st.id)}
              className={cn(
                'flex-1 min-w-[140px] px-4 py-2.5 rounded-full text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0',
                active
                  ? primaryNeutralBtn
                  : isDark
                  ? 'text-zinc-400 hover:bg-zinc-800 hover:text-white'
                  : 'text-[#52545A] hover:bg-[#F2EFE9] hover:text-[#17191D]'
              )}
            >
              <Icon size={14} />
              <span>{st.label}</span>
            </button>
          );
        })}
      </div>

      {lastAiWarning && (
        <div className={cn('p-4 rounded-2xl border text-xs flex items-start gap-2.5', isDark ? 'bg-amber-950/30 border-amber-800 text-amber-200' : 'bg-[#FFF5EC] border-[#FF9B35]/30 text-[#17191D]')}>
          <AlertTriangle size={16} className="shrink-0 mt-0.5 text-[#FF9B35]" />
          <div>
            <span className="font-semibold">AI Notice: </span>
            {lastAiWarning}
          </div>
        </div>
      )}

      {/* ==================== STAGE 1: TRAFFIC & UTM STRATEGY ==================== */}
      {activeStage === 1 && (
        <div className={cn('p-6 rounded-3xl border space-y-6', cardBg)}>
          <div className={cn('flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4', dividerClass)}>
            <div>
              <h2 className="text-lg font-bold tracking-tight">1. Traffic & Audience Strategy</h2>
              <p className={cn('text-xs mt-0.5', mutedText)}>Define who enters this funnel, the problem hook, and tracked campaign links.</p>
            </div>
            <button
              onClick={() => handleAiGenerateStage('traffic_strategy')}
              disabled={aiLoadingStage === 'traffic_strategy'}
              className="px-4 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              {aiLoadingStage === 'traffic_strategy' ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
              <span>AI Regenerate Traffic Strategy</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-zinc-500 block mb-1">Funnel Name</label>
              <input
                type="text"
                value={funnel.name}
                onChange={(e) =>
                  updateActiveBundleLocal((b) => ({
                    ...b,
                    funnel: { ...b.funnel, name: e.target.value }
                  }))
                }
                className={cn('w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold', inputBg)}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-zinc-500 block mb-1">Public Funnel URL Slug</label>
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-zinc-400">/f/</span>
                <input
                  type="text"
                  value={funnel.slug}
                  onChange={(e) =>
                    updateActiveBundleLocal((b) => ({
                      ...b,
                      funnel: { ...b.funnel, slug: slugifyFunnelName(e.target.value) }
                    }))
                  }
                  className={cn('w-full px-3.5 py-2.5 rounded-xl border text-xs font-mono', inputBg)}
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-zinc-500 block mb-1">Ideal Customer Profile (ICP)</label>
              <input
                type="text"
                value={funnel.trafficStrategy.idealCustomerProfile}
                onChange={(e) =>
                  updateActiveBundleLocal((b) => ({
                    ...b,
                    funnel: {
                      ...b.funnel,
                      targetAudience: e.target.value,
                      trafficStrategy: { ...b.funnel.trafficStrategy, idealCustomerProfile: e.target.value }
                    }
                  }))
                }
                className={cn('w-full px-3.5 py-2.5 rounded-xl border text-xs', inputBg)}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-zinc-500 block mb-1">Core Problem / Pain Point</label>
              <input
                type="text"
                value={funnel.trafficStrategy.corePainPoint}
                onChange={(e) =>
                  updateActiveBundleLocal((b) => ({
                    ...b,
                    funnel: {
                      ...b.funnel,
                      trafficStrategy: { ...b.funnel.trafficStrategy, corePainPoint: e.target.value }
                    }
                  }))
                }
                className={cn('w-full px-3.5 py-2.5 rounded-xl border text-xs', inputBg)}
              />
            </div>
          </div>

          {/* UTM Link Builder */}
          <div className={cn('p-5 rounded-2xl border space-y-3', subCardBg)}>
            <div className="flex items-center gap-2 text-xs font-bold text-[#FF9B35]">
              <Link2 size={14} />
              <span>UTM Tracking Link Builder</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={cn('text-[11px] font-semibold block mb-1', mutedText)}>utm_source</label>
                <input
                  type="text"
                  value={funnel.trafficStrategy.utmSource}
                  onChange={(e) =>
                    updateActiveBundleLocal((b) => ({
                      ...b,
                      funnel: {
                        ...b.funnel,
                        trafficStrategy: { ...b.funnel.trafficStrategy, utmSource: e.target.value }
                      }
                    }))
                  }
                  className={cn('w-full px-3 py-2 rounded-xl border text-xs font-mono', inputBg)}
                />
              </div>
              <div>
                <label className={cn('text-[11px] font-semibold block mb-1', mutedText)}>utm_medium</label>
                <input
                  type="text"
                  value={funnel.trafficStrategy.utmMedium}
                  onChange={(e) =>
                    updateActiveBundleLocal((b) => ({
                      ...b,
                      funnel: {
                        ...b.funnel,
                        trafficStrategy: { ...b.funnel.trafficStrategy, utmMedium: e.target.value }
                      }
                    }))
                  }
                  className={cn('w-full px-3 py-2 rounded-xl border text-xs font-mono', inputBg)}
                />
              </div>
              <div>
                <label className={cn('text-[11px] font-semibold block mb-1', mutedText)}>utm_campaign</label>
                <input
                  type="text"
                  value={funnel.trafficStrategy.utmCampaign}
                  onChange={(e) =>
                    updateActiveBundleLocal((b) => ({
                      ...b,
                      funnel: {
                        ...b.funnel,
                        trafficStrategy: { ...b.funnel.trafficStrategy, utmCampaign: e.target.value }
                      }
                    }))
                  }
                  className={cn('w-full px-3 py-2 rounded-xl border text-xs font-mono', inputBg)}
                />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
              <div className={cn('flex-1 px-3 py-2 rounded-xl border font-mono text-[11px] truncate', inputBg)}>
                {trackedLandingUrl}
              </div>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(trackedLandingUrl);
                  toast.success('Tracked URL copied!');
                }}
                className={cn('px-4 py-2 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0', primaryNeutralBtn)}
              >
                <Copy size={13} />
                <span>Copy UTM Link</span>
              </button>
            </div>
          </div>

          {/* Acquisition Channels */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {funnel.trafficStrategy.channels.map((ch, idx) => (
              <div key={idx} className={cn('p-4 rounded-2xl border space-y-2', subCardBg)}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#FF9B35]">{ch.channel}</span>
                  {ch.estimatedCpl && (
                    <span className="text-[11px] font-mono tabular-nums text-emerald-600 font-semibold">
                      {ch.estimatedCpl}
                    </span>
                  )}
                </div>
                <p className={cn('text-[11px]', mutedText)}>{ch.role}</p>
                <div className="text-xs font-medium pt-1">Hook: "{ch.adHook}"</div>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              onClick={async () => {
                await persistActiveBundle(undefined, false);
                setActiveStage(2);
              }}
              className={cn('px-5 py-2.5 rounded-full text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0', primaryNeutralBtn)}
            >
              <span>Save & Continue to Lead Magnet</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* ==================== STAGE 2: AI LEAD MAGNET GENERATOR ==================== */}
      {activeStage === 2 && (
        <div className={cn('p-6 rounded-3xl border space-y-6', cardBg)}>
          <div className={cn('flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4', dividerClass)}>
            <div>
              <h2 className="text-lg font-bold tracking-tight">2. Lead Magnet Studio & Delivery Asset</h2>
              <p className={cn('text-xs mt-0.5', mutedText)}>Generate a hosted interactive workbook (printable PDF/HTML) or link a custom asset URL.</p>
            </div>
            <div className="flex items-center gap-2">
              <a
                href={`/api/funnels/download/${funnel.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className={cn('px-4 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0', secondaryBtn)}
              >
                <Download size={13} />
                <span>Preview Workbook</span>
              </a>
              <button
                onClick={() => handleAiGenerateStage('lead_magnet')}
                disabled={aiLoadingStage === 'lead_magnet'}
                className="px-4 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {aiLoadingStage === 'lead_magnet' ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                <span>AI Generate Lead Magnet</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className={cn('text-xs font-semibold block mb-1', mutedText)}>Lead Magnet Title</label>
              <input
                type="text"
                value={leadMagnet.title}
                onChange={(e) =>
                  updateActiveBundleLocal((b) => ({
                    ...b,
                    leadMagnet: { ...b.leadMagnet, title: e.target.value }
                  }))
                }
                className={cn('w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold', inputBg)}
              />
            </div>
            <div>
              <label className={cn('text-xs font-semibold block mb-1', mutedText)}>Delivery Method</label>
              <select
                value={leadMagnet.deliveryMethod}
                onChange={(e) =>
                  updateActiveBundleLocal((b) => ({
                    ...b,
                    leadMagnet: {
                      ...b.leadMagnet,
                      deliveryMethod: e.target.value as 'hosted_workbook' | 'external_url'
                    }
                  }))
                }
                className={cn('w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold', inputBg)}
              >
                <option value="hosted_workbook">Hosted NovaContentAI Workbook (Instant Download & Print PDF)</option>
                <option value="external_url">External URL (Google Drive, PDF Link, Notion, Dropbox)</option>
              </select>
            </div>
            {leadMagnet.deliveryMethod === 'external_url' && (
              <div className="md:col-span-2">
                <label className={cn('text-xs font-semibold block mb-1', mutedText)}>External Download URL</label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={leadMagnet.externalUrl || ''}
                  onChange={(e) =>
                    updateActiveBundleLocal((b) => ({
                      ...b,
                      leadMagnet: { ...b.leadMagnet, externalUrl: e.target.value }
                    }))
                  }
                  className={cn('w-full px-3.5 py-2.5 rounded-xl border text-xs font-mono', inputBg)}
                />
              </div>
            )}
            <div className="md:col-span-2">
              <label className={cn('text-xs font-semibold block mb-1', mutedText)}>Executive Overview</label>
              <textarea
                rows={3}
                value={leadMagnet.content.overview}
                onChange={(e) =>
                  updateActiveBundleLocal((b) => ({
                    ...b,
                    leadMagnet: {
                      ...b.leadMagnet,
                      content: { ...b.leadMagnet.content, overview: e.target.value }
                    }
                  }))
                }
                className={cn('w-full px-3.5 py-2.5 rounded-xl border text-xs', inputBg)}
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className={cn('text-xs font-semibold', mutedText)}>Workbook Chapters</div>
            {leadMagnet.content.chapters.map((ch, idx) => (
              <div key={idx} className={cn('p-4 rounded-2xl border space-y-2', subCardBg)}>
                <input
                  type="text"
                  value={ch.title}
                  onChange={(e) =>
                    updateActiveBundleLocal((b) => {
                      const nextCh = [...b.leadMagnet.content.chapters];
                      nextCh[idx] = { ...nextCh[idx], title: e.target.value };
                      return {
                        ...b,
                        leadMagnet: {
                          ...b.leadMagnet,
                          content: { ...b.leadMagnet.content, chapters: nextCh }
                        }
                      };
                    })
                  }
                  className={cn('w-full px-3 py-2 rounded-xl border text-xs font-semibold', inputBg)}
                />
                <textarea
                  rows={2}
                  value={ch.summary}
                  onChange={(e) =>
                    updateActiveBundleLocal((b) => {
                      const nextCh = [...b.leadMagnet.content.chapters];
                      nextCh[idx] = { ...nextCh[idx], summary: e.target.value };
                      return {
                        ...b,
                        leadMagnet: {
                          ...b.leadMagnet,
                          content: { ...b.leadMagnet.content, chapters: nextCh }
                        }
                      };
                    })
                  }
                  className={cn('w-full px-3 py-2 rounded-xl border text-xs', inputBg)}
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              onClick={async () => {
                await persistActiveBundle(undefined, false);
                setActiveStage(3);
              }}
              className={cn('px-5 py-2.5 rounded-full text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0', primaryNeutralBtn)}
            >
              <span>Save & Open Pages Studio</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* ==================== STAGE 3: LANDING PAGE & THANK YOU PAGE STUDIO ==================== */}
      {activeStage === 3 && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left Editor Controls */}
          <div className={cn('xl:col-span-5 p-6 rounded-3xl border space-y-5', cardBg)}>
            <div className="flex items-center justify-between gap-2">
              <div className={cn('flex p-1 rounded-full border', subCardBg)}>
                <button
                  onClick={() => setActivePageTab('landing')}
                  className={cn(
                    'px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0',
                    activePageTab === 'landing' ? primaryNeutralBtn : mutedText
                  )}
                >
                  Landing Page
                </button>
                <button
                  onClick={() => setActivePageTab('thank_you')}
                  className={cn(
                    'px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0',
                    activePageTab === 'thank_you' ? primaryNeutralBtn : mutedText
                  )}
                >
                  Thank You Page
                </button>
              </div>
              <button
                onClick={() => handleAiGenerateStage(activePageTab === 'landing' ? 'landing_page' : 'thank_you_page')}
                disabled={Boolean(aiLoadingStage)}
                className="px-3.5 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                {aiLoadingStage ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                <span>AI Write Copy</span>
              </button>
            </div>

            {activePageTab === 'landing' ? (
              <div className="space-y-4">
                {/* 5 Visual Funnel Page Layout Selector */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-zinc-500">Page Layout Template (5 Designs)</label>
                    <span className="text-[10px] font-mono text-zinc-400">
                      {FUNNEL_PAGE_LAYOUTS.find((l) => l.id === (lpConfig.layoutVariant || 'split_hero_form'))?.archetype}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {FUNNEL_PAGE_LAYOUTS.map((layoutOpt, idx) => {
                      const isSelected = (lpConfig.layoutVariant || 'split_hero_form') === layoutOpt.id;
                      return (
                        <button
                          key={layoutOpt.id}
                          type="button"
                          onClick={() =>
                            updateActiveBundleLocal((b) => ({
                              ...b,
                              landingPage: {
                                ...b.landingPage,
                                config: {
                                  ...(b.landingPage.config as LandingPageConfig),
                                  layoutVariant: layoutOpt.id as FunnelPageLayoutVariant
                                }
                              }
                            }))
                          }
                          className={cn(
                            'p-3 rounded-2xl border text-left transition-all cursor-pointer',
                            isSelected
                              ? isDark
                                ? 'border-[#FF9B35] bg-[#FF9B35]/10 ring-1 ring-[#FF9B35]/30'
                                : 'border-[#FF9B35] bg-[#FFF5EC] ring-1 ring-[#FF9B35]/30'
                              : isDark
                              ? 'border-zinc-800 bg-zinc-950 hover:border-zinc-700'
                              : 'border-[#E8E4DC] bg-[#F8F7F4] hover:border-[#D6D0C4]'
                          )}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[11px] font-bold truncate">{layoutOpt.name}</span>
                            <span className="font-mono text-[10px] text-[#777A80] tabular-nums shrink-0">0{idx + 1}</span>
                          </div>
                          <div className={cn('text-[10px] mt-0.5 line-clamp-1', mutedText)}>{layoutOpt.bestFor}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className={cn('text-xs font-semibold block mb-1', mutedText)}>Eyebrow Badge</label>
                  <input
                    type="text"
                    value={lpConfig.badgeText}
                    onChange={(e) =>
                      updateActiveBundleLocal((b) => ({
                        ...b,
                        landingPage: {
                          ...b.landingPage,
                          config: { ...(b.landingPage.config as LandingPageConfig), badgeText: e.target.value }
                        }
                      }))
                    }
                    className={cn('w-full px-3 py-2 rounded-xl border text-xs font-semibold', inputBg)}
                  />
                </div>
                <div>
                  <label className={cn('text-xs font-semibold block mb-1', mutedText)}>Hero Headline</label>
                  <textarea
                    rows={2}
                    value={lpConfig.headline}
                    onChange={(e) =>
                      updateActiveBundleLocal((b) => ({
                        ...b,
                        landingPage: {
                          ...b.landingPage,
                          config: { ...(b.landingPage.config as LandingPageConfig), headline: e.target.value }
                        }
                      }))
                    }
                    className={cn('w-full px-3 py-2 rounded-xl border text-xs font-semibold', inputBg)}
                  />
                </div>
                <div>
                  <label className={cn('text-xs font-semibold block mb-1', mutedText)}>Hero Subheadline</label>
                  <textarea
                    rows={3}
                    value={lpConfig.subheadline}
                    onChange={(e) =>
                      updateActiveBundleLocal((b) => ({
                        ...b,
                        landingPage: {
                          ...b.landingPage,
                          config: { ...(b.landingPage.config as LandingPageConfig), subheadline: e.target.value }
                        }
                      }))
                    }
                    className={cn('w-full px-3 py-2 rounded-xl border text-xs', inputBg)}
                  />
                </div>
                <div>
                  <label className={cn('text-xs font-semibold block mb-1', mutedText)}>Brand Accent Color</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={funnel.brandColors.primary}
                      onChange={(e) =>
                        updateActiveBundleLocal((b) => ({
                          ...b,
                          funnel: {
                            ...b.funnel,
                            brandColors: { ...b.funnel.brandColors, primary: e.target.value }
                          }
                        }))
                      }
                      className="w-10 h-9 rounded-lg border cursor-pointer"
                    />
                    <span className="text-xs font-mono text-[#777A80]">{funnel.brandColors.primary}</span>
                  </div>
                </div>
                <div>
                  <label className={cn('text-xs font-semibold block mb-1', mutedText)}>Key Bullet Takeaways (1 per line)</label>
                  <textarea
                    rows={4}
                    value={(lpConfig.bulletBenefits || []).join('\n')}
                    onChange={(e) =>
                      updateActiveBundleLocal((b) => ({
                        ...b,
                        landingPage: {
                          ...b.landingPage,
                          config: {
                            ...(b.landingPage.config as LandingPageConfig),
                            bulletBenefits: e.target.value.split('\n').filter(Boolean)
                          }
                        }
                      }))
                    }
                    className={cn('w-full px-3 py-2 rounded-xl border text-xs', inputBg)}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className={cn('text-xs font-semibold block mb-1', mutedText)}>Thank You Headline</label>
                  <input
                    type="text"
                    value={tyConfig.headline}
                    onChange={(e) =>
                      updateActiveBundleLocal((b) => ({
                        ...b,
                        thankYouPage: {
                          ...b.thankYouPage,
                          config: { ...(b.thankYouPage.config as ThankYouPageConfig), headline: e.target.value }
                        }
                      }))
                    }
                    className={cn('w-full px-3 py-2 rounded-xl border text-xs font-semibold', inputBg)}
                  />
                </div>
                <div>
                  <label className={cn('text-xs font-semibold block mb-1', mutedText)}>Download Button Label</label>
                  <input
                    type="text"
                    value={tyConfig.downloadButtonText}
                    onChange={(e) =>
                      updateActiveBundleLocal((b) => ({
                        ...b,
                        thankYouPage: {
                          ...b.thankYouPage,
                          config: { ...(b.thankYouPage.config as ThankYouPageConfig), downloadButtonText: e.target.value }
                        }
                      }))
                    }
                    className={cn('w-full px-3 py-2 rounded-xl border text-xs font-semibold', inputBg)}
                  />
                </div>
                <div className={cn('pt-3 border-t space-y-3', dividerClass)}>
                  <div className="text-xs font-bold text-[#FF9B35]">Next-Step Conversion Offer</div>
                  <div>
                    <label className={cn('text-xs font-semibold block mb-1', mutedText)}>Offer Headline</label>
                    <input
                      type="text"
                      value={tyConfig.nextStepTitle}
                      onChange={(e) =>
                        updateActiveBundleLocal((b) => ({
                          ...b,
                          thankYouPage: {
                            ...b.thankYouPage,
                            config: { ...(b.thankYouPage.config as ThankYouPageConfig), nextStepTitle: e.target.value }
                          }
                        }))
                      }
                      className={cn('w-full px-3 py-2 rounded-xl border text-xs font-semibold', inputBg)}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={cn('text-xs font-semibold block mb-1', mutedText)}>Offer Name</label>
                      <input
                        type="text"
                        value={tyConfig.nextStepOfferName}
                        onChange={(e) =>
                          updateActiveBundleLocal((b) => ({
                            ...b,
                            thankYouPage: {
                              ...b.thankYouPage,
                              config: { ...(b.thankYouPage.config as ThankYouPageConfig), nextStepOfferName: e.target.value }
                            }
                          }))
                        }
                        className={cn('w-full px-3 py-2 rounded-xl border text-xs', inputBg)}
                      />
                    </div>
                    <div>
                      <label className={cn('text-xs font-semibold block mb-1', mutedText)}>Offer Value ($ USD)</label>
                      <input
                        type="number"
                        value={tyConfig.nextStepPrice}
                        onChange={(e) =>
                          updateActiveBundleLocal((b) => ({
                            ...b,
                            thankYouPage: {
                              ...b.thankYouPage,
                              config: { ...(b.thankYouPage.config as ThankYouPageConfig), nextStepPrice: Number(e.target.value) || 0 }
                            }
                          }))
                        }
                        className={cn('w-full px-3 py-2 rounded-xl border text-xs font-mono tabular-nums', inputBg)}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={cn('text-xs font-semibold block mb-1', mutedText)}>Conversion CTA Button</label>
                    <input
                      type="text"
                      value={tyConfig.nextStepCtaText}
                      onChange={(e) =>
                        updateActiveBundleLocal((b) => ({
                          ...b,
                          thankYouPage: {
                            ...b.thankYouPage,
                            config: { ...(b.thankYouPage.config as ThankYouPageConfig), nextStepCtaText: e.target.value }
                          }
                        }))
                      }
                      className={cn('w-full px-3 py-2 rounded-xl border text-xs font-semibold', inputBg)}
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                onClick={async () => {
                  await persistActiveBundle(undefined, false);
                  setActiveStage(4);
                }}
                className={cn('px-5 py-2.5 rounded-full text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0', primaryNeutralBtn)}
              >
                <span>Save & Customize Capture Form</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>

          {/* Right Live Responsive Preview */}
          <div className={cn('xl:col-span-7 p-6 rounded-3xl border flex flex-col gap-4', cardBg)}>
            <div className="flex items-center justify-between">
              <span className={cn('text-xs font-semibold', mutedText)}>
                Live {activePageTab === 'landing' ? 'Landing Page' : 'Thank You Page'} Preview
              </span>
              <div className={cn('flex items-center gap-1 p-1 rounded-full border', subCardBg)}>
                <button
                  onClick={() => setPreviewDevice('desktop')}
                  className={cn('p-1.5 rounded-full cursor-pointer transition-colors', previewDevice === 'desktop' ? (isDark ? 'bg-zinc-800 text-[#FF9B35]' : 'bg-white shadow-xs text-[#FF9B35]') : mutedText)}
                >
                  <Monitor size={14} />
                </button>
                <button
                  onClick={() => setPreviewDevice('tablet')}
                  className={cn('p-1.5 rounded-full cursor-pointer transition-colors', previewDevice === 'tablet' ? (isDark ? 'bg-zinc-800 text-[#FF9B35]' : 'bg-white shadow-xs text-[#FF9B35]') : mutedText)}
                >
                  <Tablet size={14} />
                </button>
                <button
                  onClick={() => setPreviewDevice('mobile')}
                  className={cn('p-1.5 rounded-full cursor-pointer transition-colors', previewDevice === 'mobile' ? (isDark ? 'bg-zinc-800 text-[#FF9B35]' : 'bg-white shadow-xs text-[#FF9B35]') : mutedText)}
                >
                  <Smartphone size={14} />
                </button>
              </div>
            </div>

            <div className={cn('flex-1 rounded-2xl p-4 flex justify-center overflow-auto max-h-[680px]', isDark ? 'bg-zinc-950' : 'bg-[#F2EFE9]')}>
              <div
                className={cn(
                  'transition-all h-fit shadow-lg rounded-2xl border',
                  isDark ? 'border-zinc-800' : 'border-[#E8E4DC]',
                  previewDevice === 'mobile' ? 'w-[375px]' : previewDevice === 'tablet' ? 'w-[600px]' : 'w-full'
                )}
              >
                <FunnelPageTemplateView
                  mode="preview"
                  businessName={funnel.businessName}
                  slug={funnel.slug}
                  funnelId={funnel.id}
                  brandPrimary={funnel.brandColors.primary}
                  landingPage={lpConfig}
                  thankYouPage={tyConfig}
                  leadForm={leadForm}
                  leadMagnetSummary={{
                    id: leadMagnet.id,
                    title: leadMagnet.title,
                    subtitle: leadMagnet.subtitle,
                    format: leadMagnet.format,
                    deliveryMethod: leadMagnet.deliveryMethod,
                    externalUrl: leadMagnet.externalUrl
                  }}
                  isThankYou={activePageTab === 'thank_you'}
                  previewDevice={previewDevice}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== STAGE 4: LEAD CAPTURE FORM BUILDER ==================== */}
      {activeStage === 4 && (
        <div className={cn('p-6 rounded-3xl border space-y-6', cardBg)}>
          <div className={cn('flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4', dividerClass)}>
            <div>
              <h2 className="text-lg font-bold tracking-tight">4. Lead Capture Form Builder</h2>
              <p className={cn('text-xs mt-0.5', mutedText)}>Customize fields collected from visitors. Submissions sync straight to Firestore & CRM.</p>
            </div>
            <button
              onClick={() => {
                const nextField: LeadFormField = {
                  id: `fld_${Date.now().toString(36)}`,
                  name: `custom_${leadForm.fields.length + 1}`,
                  label: 'Biggest Goal',
                  type: 'text',
                  placeholder: 'Tell us what you want to achieve...',
                  required: false
                };
                updateActiveBundleLocal((b) => ({
                  ...b,
                  leadForm: { ...b.leadForm, fields: [...b.leadForm.fields, nextField] }
                }));
              }}
              className={cn('px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0', primaryNeutralBtn)}
            >
              <Plus size={14} />
              <span>Add Custom Field</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-bold text-zinc-500 block mb-1">Form Header Title</label>
              <input
                type="text"
                value={leadForm.title}
                onChange={(e) =>
                  updateActiveBundleLocal((b) => ({
                    ...b,
                    leadForm: { ...b.leadForm, title: e.target.value }
                  }))
                }
                className={cn('w-full px-3.5 py-2.5 rounded-xl border text-xs font-bold', inputBg)}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-zinc-500 block mb-1">Submit CTA Button Text</label>
              <input
                type="text"
                value={leadForm.submitButtonText}
                onChange={(e) =>
                  updateActiveBundleLocal((b) => ({
                    ...b,
                    leadForm: { ...b.leadForm, submitButtonText: e.target.value }
                  }))
                }
                className={cn('w-full px-3.5 py-2.5 rounded-xl border text-xs font-bold', inputBg)}
              />
            </div>
          </div>

          <div className="space-y-3">
            {leadForm.fields.map((fld, idx) => (
              <div key={fld.id} className={cn('p-4 rounded-2xl border grid grid-cols-1 sm:grid-cols-12 gap-3 items-center', subCardBg)}>
                <div className="sm:col-span-4">
                  <label className={cn('text-[10px] font-semibold block mb-1', mutedText)}>Field Label</label>
                  <input
                    type="text"
                    value={fld.label}
                    onChange={(e) =>
                      updateActiveBundleLocal((b) => {
                        const next = [...b.leadForm.fields];
                        next[idx] = { ...next[idx], label: e.target.value };
                        return { ...b, leadForm: { ...b.leadForm, fields: next } };
                      })
                    }
                    className={cn('w-full px-3 py-1.5 rounded-lg border text-xs font-semibold', inputBg)}
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className={cn('text-[10px] font-semibold block mb-1', mutedText)}>Type</label>
                  <select
                    value={fld.type}
                    onChange={(e) =>
                      updateActiveBundleLocal((b) => {
                        const next = [...b.leadForm.fields];
                        next[idx] = { ...next[idx], type: e.target.value as LeadFormField['type'] };
                        return { ...b, leadForm: { ...b.leadForm, fields: next } };
                      })
                    }
                    className={cn('w-full px-3 py-1.5 rounded-lg border text-xs', inputBg)}
                  >
                    <option value="text">Text</option>
                    <option value="email">Email</option>
                    <option value="tel">Phone</option>
                    <option value="textarea">Long Text</option>
                    <option value="select">Dropdown</option>
                  </select>
                </div>
                <div className="sm:col-span-3">
                  <label className={cn('text-[10px] font-semibold block mb-1', mutedText)}>Placeholder</label>
                  <input
                    type="text"
                    value={fld.placeholder || ''}
                    onChange={(e) =>
                      updateActiveBundleLocal((b) => {
                        const next = [...b.leadForm.fields];
                        next[idx] = { ...next[idx], placeholder: e.target.value };
                        return { ...b, leadForm: { ...b.leadForm, fields: next } };
                      })
                    }
                    className={cn('w-full px-3 py-1.5 rounded-lg border text-xs', inputBg)}
                  />
                </div>
                <div className="sm:col-span-2 flex items-center justify-end gap-2 pt-3 sm:pt-0">
                  <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={fld.required}
                      onChange={(e) =>
                        updateActiveBundleLocal((b) => {
                          const next = [...b.leadForm.fields];
                          next[idx] = { ...next[idx], required: e.target.checked };
                          return { ...b, leadForm: { ...b.leadForm, fields: next } };
                        })
                      }
                    />
                    <span>Req</span>
                  </label>
                  {fld.name !== 'email' && fld.name !== 'firstName' && (
                    <button
                      onClick={() =>
                        updateActiveBundleLocal((b) => ({
                          ...b,
                          leadForm: {
                            ...b.leadForm,
                            fields: b.leadForm.fields.filter((_, i) => i !== idx)
                          }
                        }))
                      }
                      className={cn('p-1.5 rounded-full text-red-500 cursor-pointer', isDark ? 'hover:bg-red-950/40' : 'hover:bg-red-50')}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className={cn('flex flex-wrap items-center justify-between gap-4 pt-3 border-t', dividerClass)}>
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={leadForm.requireConsent}
                onChange={(e) =>
                  updateActiveBundleLocal((b) => ({
                    ...b,
                    leadForm: { ...b.leadForm, requireConsent: e.target.checked }
                  }))
                }
              />
              <span>Require Opt-in Consent Checkbox</span>
            </label>
            <button
              onClick={async () => {
                await persistActiveBundle(undefined, false);
                setActiveStage(5);
              }}
              className={cn('px-5 py-2.5 rounded-full text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0', primaryNeutralBtn)}
            >
              <span>Save & Configure Email Nurturing</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* ==================== STAGE 5: EMAIL NURTURING & AUTOMATION ==================== */}
      {activeStage === 5 && (
        <div className="space-y-6">
          {/* Honest Email Provider Connection Card */}
          <div className={cn('p-6 rounded-3xl border space-y-4', cardBg)}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-lg font-bold tracking-tight">5A. Real Email Delivery Provider</h2>
                  <span aria-hidden="true" className={mutedText}>·</span>
                  <span
                    className={cn(
                      'text-xs font-semibold',
                      emailStatus.configured ? 'text-emerald-600' : 'text-[#FF9B35]'
                    )}
                  >
                    {emailStatus.configured ? `Connected (${emailStatus.provider.toUpperCase()})` : 'Unconfigured'}
                  </span>
                </div>
                <p className={cn('text-xs mt-1', mutedText)}>
                  NovaContentAI never simulates fake email sends. Connect an SMTP relay below or set RESEND_API_KEY / SMTP_* in server environment variables.
                </p>
              </div>
            </div>

            {!emailStatus.configured && (
              <div className={cn('p-4 rounded-2xl border text-xs space-y-1', isDark ? 'bg-amber-950/30 border-amber-800 text-amber-200' : 'bg-[#FFF5EC] border-[#FF9B35]/30 text-[#17191D]')}>
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle size={14} className="text-[#FF9B35]" />
                  <span>External Email Configuration Required</span>
                </div>
                <p className={mutedText}>
                  Forms and lead magnet downloads work immediately. To dispatch real Welcome & Follow-Up emails automatically, configure your SMTP server below (Gmail App Password, Postmark, SendGrid, Mailgun, or custom SMTP) or add RESEND_API_KEY in server secrets.
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className={cn('text-[11px] font-semibold block mb-1', mutedText)}>SMTP Host</label>
                <input
                  type="text"
                  value={smtpForm.host}
                  onChange={(e) => setSmtpForm((p) => ({ ...p, host: e.target.value }))}
                  placeholder="smtp.gmail.com"
                  className={cn('w-full px-3 py-2 rounded-xl border text-xs', inputBg)}
                />
              </div>
              <div>
                <label className={cn('text-[11px] font-semibold block mb-1', mutedText)}>Port</label>
                <input
                  type="number"
                  value={smtpForm.port}
                  onChange={(e) => setSmtpForm((p) => ({ ...p, port: Number(e.target.value) || 587 }))}
                  className={cn('w-full px-3 py-2 rounded-xl border text-xs font-mono tabular-nums', inputBg)}
                />
              </div>
              <div>
                <label className={cn('text-[11px] font-semibold block mb-1', mutedText)}>SMTP Username / Email</label>
                <input
                  type="text"
                  value={smtpForm.user}
                  onChange={(e) => setSmtpForm((p) => ({ ...p, user: e.target.value }))}
                  placeholder="you@yourdomain.com"
                  className={cn('w-full px-3 py-2 rounded-xl border text-xs', inputBg)}
                />
              </div>
              <div>
                <label className={cn('text-[11px] font-semibold block mb-1', mutedText)}>SMTP Password / App Password</label>
                <input
                  type="password"
                  value={smtpForm.pass}
                  onChange={(e) => setSmtpForm((p) => ({ ...p, pass: e.target.value }))}
                  placeholder="Enter password or app key"
                  className={cn('w-full px-3 py-2 rounded-xl border text-xs', inputBg)}
                />
              </div>
              <div>
                <label className={cn('text-[11px] font-semibold block mb-1', mutedText)}>From Email</label>
                <input
                  type="email"
                  value={smtpForm.fromEmail}
                  onChange={(e) => setSmtpForm((p) => ({ ...p, fromEmail: e.target.value }))}
                  placeholder="hello@yourdomain.com"
                  className={cn('w-full px-3 py-2 rounded-xl border text-xs', inputBg)}
                />
              </div>
              <div className="flex items-end">
                <button
                  onClick={handleSaveAndVerifySmtp}
                  disabled={verifyingSmtp}
                  className={cn('w-full py-2 px-4 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors', primaryNeutralBtn)}
                >
                  {verifyingSmtp ? <Loader2 size={13} className="animate-spin" /> : <ShieldCheck size={13} />}
                  <span>Save & Verify SMTP</span>
                </button>
              </div>
            </div>

            <div className={cn('flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-3 border-t', dividerClass)}>
              <input
                type="email"
                value={testRecipient}
                onChange={(e) => setTestRecipient(e.target.value)}
                placeholder="Recipient email to send real test..."
                className={cn('flex-1 px-3 py-2 rounded-xl border text-xs', inputBg)}
              />
              <button
                onClick={handleSendTestEmail}
                disabled={sendingTestEmail}
                className={cn('px-4 py-2 rounded-full border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0', secondaryBtn)}
              >
                {sendingTestEmail ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                <span>Send Real Test Email</span>
              </button>
            </div>
          </div>

          {/* Email Nurturing Sequence Editor */}
          <div className={cn('p-6 rounded-3xl border space-y-5', cardBg)}>
            <div className={cn('flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4', dividerClass)}>
              <div>
                <h3 className="text-lg font-bold tracking-tight">5B. Welcome & Multi-Step Nurturing Sequence</h3>
                <p className={cn('text-xs mt-0.5', mutedText)}>Day 0 fires automatically on opt-in; click Execute Due Follow-Ups to send next queued step to leads.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handleAiGenerateStage('email_sequence')}
                  disabled={aiLoadingStage === 'email_sequence'}
                  className={cn('px-4 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0', secondaryBtn)}
                >
                  {aiLoadingStage === 'email_sequence' ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                  <span>AI Rewrite Drip</span>
                </button>
                <button
                  onClick={handleExecuteDueSequences}
                  disabled={executingSequence}
                  className="px-4 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {executingSequence ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} />}
                  <span>Execute Due Follow-Ups ({leads.filter((l) => l.stage !== 'converted').length} Leads)</span>
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {emailSequence.steps.map((step, idx) => (
                <div key={step.id} className={cn('p-4 rounded-2xl border space-y-3', subCardBg)}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#FF9B35]">
                      Email {idx + 1} · {step.dayOffset === 0 ? 'Day 0 (Immediate Welcome)' : `Day +${step.dayOffset} Follow-up`}
                    </span>
                    <label className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={step.enabled}
                        onChange={(e) =>
                          updateActiveBundleLocal((b) => {
                            const next = [...b.emailSequence.steps];
                            next[idx] = { ...next[idx], enabled: e.target.checked };
                            return { ...b, emailSequence: { ...b.emailSequence, steps: next } };
                          })
                        }
                      />
                      <span>Active</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    value={step.subject}
                    onChange={(e) =>
                      updateActiveBundleLocal((b) => {
                        const next = [...b.emailSequence.steps];
                        next[idx] = { ...next[idx], subject: e.target.value };
                        return { ...b, emailSequence: { ...b.emailSequence, steps: next } };
                      })
                    }
                    className={cn('w-full px-3 py-2 rounded-xl border text-xs font-semibold', inputBg)}
                  />
                  <textarea
                    rows={4}
                    value={step.body}
                    onChange={(e) =>
                      updateActiveBundleLocal((b) => {
                        const next = [...b.emailSequence.steps];
                        next[idx] = { ...next[idx], body: e.target.value };
                        return { ...b, emailSequence: { ...b.emailSequence, steps: next } };
                      })
                    }
                    className={cn('w-full px-3 py-2 rounded-xl border text-xs font-sans', inputBg)}
                  />
                </div>
              ))}
            </div>

            {/* Connected Automations Matrix */}
            <div className={cn('pt-4 border-t space-y-3', dividerClass)}>
              <div className="flex items-center justify-between">
                <div className={cn('text-xs font-semibold', mutedText)}>
                  Connected Funnel Automation Rules
                </div>
                {onNavigateTab && (
                  <button
                    onClick={() => onNavigateTab('automation')}
                    className="text-xs font-semibold text-[#FF9B35] hover:underline cursor-pointer flex items-center gap-1"
                  >
                    <span>Open Automation Orchestrator</span>
                    <ArrowRight size={12} />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {automations.map((auto, idx) => (
                  <div key={auto.id} className={cn('p-3.5 rounded-2xl border flex items-center justify-between gap-3', subCardBg)}>
                    <div>
                      <div className="text-xs font-semibold">{auto.name}</div>
                      <div className={cn('text-[11px]', mutedText)}>{auto.action}</div>
                      <div className="text-[11px] font-mono tabular-nums text-emerald-600 mt-1">{auto.executionsCount} executions</div>
                    </div>
                    <button
                      onClick={() =>
                        updateActiveBundleLocal((b) => {
                          const next = [...b.automations];
                          next[idx] = { ...next[idx], enabled: !next[idx].enabled };
                          return { ...b, automations: next };
                        })
                      }
                      className={cn(
                        'px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-colors',
                        auto.enabled
                          ? 'bg-emerald-500/15 text-emerald-600'
                          : isDark
                          ? 'bg-zinc-800 text-zinc-400'
                          : 'bg-[#EFECE4] text-[#777A80]'
                      )}
                    >
                      {auto.enabled ? 'ON' : 'OFF'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={async () => {
                  await persistActiveBundle(undefined, false);
                  setActiveStage(6);
                }}
                className={cn('px-5 py-2.5 rounded-full text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0', primaryNeutralBtn)}
              >
                <span>Save & View Live Funnel Analytics</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== STAGE 6: PUBLISH, LEADS, CRM, CONVERSIONS & ANALYTICS ==================== */}
      {activeStage === 6 && (
        <div className="space-y-6">
          {/* Publish, Subdomain & Custom Domain Hosting Card */}
          <div className={cn('p-6 rounded-3xl border space-y-5', cardBg)}>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-[#FF9B35]">
                  Public Funnel Endpoints & Domain Hosting
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <code className={cn('px-3 py-1.5 rounded-xl border text-xs font-mono', subCardBg)}>
                    {window.location.origin}/f/{funnel.slug}
                  </code>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(`${window.location.origin}/f/${funnel.slug}`);
                      toast.success('Public funnel URL copied!');
                    }}
                    className={cn('px-3 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors', secondaryBtn)}
                  >
                    <Copy size={12} />
                    <span>Copy</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={handleRefreshLiveMetrics}
                  className={cn('px-3.5 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0', secondaryBtn)}
                >
                  <RefreshCw size={13} />
                  <span>Refresh Live Data</span>
                </button>
                {onNavigateTab && (
                  <button
                    onClick={() => onNavigateTab('crm')}
                    className={cn('px-3.5 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0', secondaryBtn)}
                  >
                    <Users size={13} />
                    <span>Open CRM Deals Board</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setDomainModalInitialTab('subdomain');
                    setIsDomainModalOpen(true);
                  }}
                  className={cn('px-4 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0', secondaryBtn)}
                >
                  <Globe size={13} />
                  <span>Subdomain & Custom Domain</span>
                </button>
                <button
                  onClick={handleTogglePublish}
                  className={cn(
                    'px-4 py-2 rounded-full text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer transition-opacity whitespace-nowrap shrink-0',
                    funnel.status === 'published' ? 'bg-amber-600 hover:bg-amber-700' : 'bg-nc-gradient hover:opacity-95'
                  )}
                >
                  <Rocket size={13} />
                  <span>{funnel.status === 'published' ? 'Published Live' : 'Publish Funnel Now'}</span>
                </button>
              </div>
            </div>

            <div className={cn('pt-4 border-t grid grid-cols-1 md:grid-cols-2 gap-4', dividerClass)}>
              <div className={cn('p-4 rounded-2xl border flex items-center justify-between gap-3', subCardBg)}>
                <div className="min-w-0">
                  <div className={cn('text-[11px] font-semibold', mutedText)}>NovaContentAI Subdomain</div>
                  {funnel.subdomainSlug ? (
                    <a
                      href={`/site/${funnel.subdomainSlug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-mono font-semibold text-emerald-600 hover:underline flex items-center gap-1 mt-1 truncate"
                    >
                      <span>{funnel.subdomainSlug}.novacontent.site</span>
                      <ExternalLink size={11} />
                    </a>
                  ) : (
                    <div className={cn('text-xs mt-1', mutedText)}>Not published to a subdomain yet</div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDomainModalInitialTab('subdomain');
                    setIsDomainModalOpen(true);
                  }}
                  className={cn('px-3.5 py-1.5 rounded-full text-[11px] font-semibold shrink-0 cursor-pointer transition-colors', primaryNeutralBtn)}
                >
                  {funnel.subdomainSlug ? 'Republish' : 'Claim Subdomain'}
                </button>
              </div>

              <div className={cn('p-4 rounded-2xl border flex items-center justify-between gap-3', subCardBg)}>
                <div className="min-w-0">
                  <div className={cn('text-[11px] font-semibold', mutedText)}>Custom Domain + SSL</div>
                  {funnel.customDomain ? (
                    <div className="text-xs font-mono font-semibold text-[#FF9B35] mt-1 truncate">
                      {funnel.customDomain}
                    </div>
                  ) : (
                    <div className={cn('text-xs mt-1', mutedText)}>Connect your own CNAME domain (e.g. promo.yourbrand.com)</div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDomainModalInitialTab('custom');
                    setIsDomainModalOpen(true);
                  }}
                  className={cn('px-3.5 py-1.5 rounded-full border text-[11px] font-semibold shrink-0 cursor-pointer transition-colors', secondaryBtn)}
                >
                  {funnel.customDomain ? 'Manage DNS' : 'Connect Domain'}
                </button>
              </div>
            </div>
          </div>

          {/* Real Tracked Funnel KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
            {[
              { label: 'Landing Views', value: analyticsSummary.pageViews, sub: `${analyticsSummary.formStarts} started form` },
              { label: 'Captured Leads', value: analyticsSummary.formSubmissions, sub: `${analyticsSummary.optInRate}% opt-in rate` },
              { label: 'Magnet Downloads', value: analyticsSummary.leadMagnetDownloads, sub: `${analyticsSummary.thankYouViews} thank-you views` },
              { label: 'Emails Sent', value: analyticsSummary.emailsSent, sub: emailStatus.configured ? 'Real provider' : 'Provider unconfigured' },
              { label: 'Conversions', value: analyticsSummary.conversions, sub: `${analyticsSummary.conversionRate}% lead-to-sale` },
              { label: 'Tracked Revenue', value: `$${analyticsSummary.totalRevenue.toLocaleString()}`, sub: `$${analyticsSummary.revenuePerVisitor}/visitor` }
            ].map((kpi, idx) => (
              <div key={idx} className={cn('p-4 rounded-2xl border', cardBg)}>
                <div className={cn('text-[11px] font-medium', mutedText)}>{kpi.label}</div>
                <div className="text-2xl font-bold tracking-tight tabular-nums mt-1">{kpi.value}</div>
                <div className={cn('text-[11px] mt-0.5 tabular-nums', mutedText)}>{kpi.sub}</div>
              </div>
            ))}
          </div>

          {/* Captured Leads & CRM / Conversion Action Table */}
          <div className={cn('p-6 rounded-3xl border space-y-4', cardBg)}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold tracking-tight">Captured Funnel Leads & CRM Status ({leads.length})</h3>
                <p className={cn('text-xs mt-0.5', mutedText)}>Every form submission from /f/{funnel.slug} is saved persistently and synced to CRM Deals.</p>
              </div>
              <button
                onClick={() => {
                  setConversionModalLead(null);
                  setConvForm({
                    offerName: funnel.coreOffer || tyConfig.nextStepOfferName || 'VIP Offer',
                    amount: Number(tyConfig.nextStepPrice) || 497,
                    eventType: 'sale',
                    leadEmail: leads[0]?.email || ''
                  });
                  setIsConversionModalOpen(true);
                }}
                className="px-4 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <DollarSign size={13} />
                <span>Record Conversion Manually</span>
              </button>
            </div>

            {leads.length === 0 ? (
              <div className={cn('p-8 rounded-2xl border border-dashed text-center text-xs space-y-2', dividerClass, mutedText)}>
                <div>No real visitor submissions recorded for this funnel yet.</div>
                <div>
                  Publish the funnel and submit a test visitor entry on{' '}
                  <Link
                    to={`/f/${funnel.slug}${funnel.status !== 'published' ? '?preview=true' : ''}`}
                    target="_blank"
                    className="text-[#FF9B35] font-semibold underline"
                  >
                    /f/{funnel.slug}
                  </Link>
                  .
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className={cn('border-b', dividerClass, mutedText)}>
                      <th className="py-2.5 pr-4 font-semibold">Lead</th>
                      <th className="py-2.5 pr-4 font-semibold">UTM Source</th>
                      <th className="py-2.5 pr-4 font-semibold">Magnet</th>
                      <th className="py-2.5 pr-4 font-semibold">Welcome Email</th>
                      <th className="py-2.5 pr-4 font-semibold">CRM Stage</th>
                      <th className="py-2.5 pr-4 font-semibold">Revenue</th>
                      <th className="py-2.5 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className={cn('divide-y', isDark ? 'divide-zinc-800' : 'divide-[#E8E4DC]')}>
                    {leads.map((lead) => (
                      <tr key={lead.id}>
                        <td className="py-3 pr-4">
                          <div className="font-semibold">
                            {lead.firstName} {lead.lastName}
                          </div>
                          <div className={cn('text-[11px]', mutedText)}>{lead.email}</div>
                          {lead.company && <div className={cn('text-[10px]', mutedText)}>{lead.company}</div>}
                        </td>
                        <td className="py-3 pr-4 font-mono text-[11px]">{lead.utmSource || 'direct'}</td>
                        <td className="py-3 pr-4">
                          <span className={cn('text-[11px] font-semibold', lead.leadMagnetDelivered ? 'text-emerald-600' : mutedText)}>
                            {lead.leadMagnetDelivered ? 'Delivered' : 'Pending'}
                          </span>
                        </td>
                        <td className="py-3 pr-4">
                          <span
                            className={cn(
                              'text-[11px] font-semibold capitalize',
                              lead.welcomeEmailStatus === 'sent' ? 'text-emerald-600' : 'text-[#FF9B35]'
                            )}
                          >
                            {lead.welcomeEmailStatus}
                          </span>
                        </td>
                        <td className="py-3 pr-4">
                          <select
                            value={lead.stage}
                            onChange={async (e) => {
                              const nextStage = e.target.value as FunnelLeadStage;
                              await updateLeadCrmStage(funnel.id, lead, nextStage, funnel.name);
                              await handleRefreshLiveMetrics();
                              toast.success(`Lead moved to "${nextStage}" & CRM synced`);
                            }}
                            className={cn('px-2.5 py-1 rounded-lg border text-[11px] font-semibold', inputBg)}
                          >
                            <option value="new">New</option>
                            <option value="nurturing">Nurturing</option>
                            <option value="qualified">Qualified</option>
                            <option value="converted">Converted</option>
                            <option value="lost">Lost</option>
                          </select>
                        </td>
                        <td className="py-3 pr-4 font-mono tabular-nums font-semibold text-emerald-600">
                          ${Number(lead.conversionValue || 0).toLocaleString()}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            onClick={() => {
                              setConversionModalLead(lead);
                              setConvForm({
                                offerName: funnel.coreOffer || tyConfig.nextStepOfferName || 'VIP Offer',
                                amount: Number(tyConfig.nextStepPrice) || 497,
                                eventType: 'sale',
                                leadEmail: lead.email
                              });
                              setIsConversionModalOpen(true);
                            }}
                            className={cn('px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-colors', primaryNeutralBtn)}
                          >
                            + Sale
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Dispatch Logs & UTM Channel Performance */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className={cn('p-6 rounded-3xl border space-y-3', cardBg)}>
              <h3 className="text-sm font-bold tracking-tight">Traffic Source Attribution</h3>
              {analyticsSummary.sourceBreakdown.length === 0 ? (
                <p className={cn('text-xs', mutedText)}>Traffic attribution populates automatically as visitors hit your funnel URLs.</p>
              ) : (
                <div className="space-y-2">
                  {analyticsSummary.sourceBreakdown.map((src) => (
                    <div key={src.source} className={cn('p-3 rounded-xl border flex items-center justify-between text-xs', subCardBg)}>
                      <span className="font-mono font-semibold">{src.source}</span>
                      <div className="flex items-center gap-4 text-[11px] tabular-nums">
                        <span>{src.visits} views</span>
                        <span>{src.leads} leads</span>
                        <span className="font-semibold text-emerald-600">${src.revenue}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className={cn('p-6 rounded-3xl border space-y-3', cardBg)}>
              <h3 className="text-sm font-bold tracking-tight">Real Email Dispatch Log</h3>
              {dispatchLogs.length === 0 ? (
                <p className={cn('text-xs', mutedText)}>No email dispatch attempts logged yet.</p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {dispatchLogs.slice(0, 10).map((log) => (
                    <div key={log.id} className={cn('p-3 rounded-xl border text-xs flex items-center justify-between gap-2', subCardBg)}>
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{log.to} — {log.subject}</div>
                        {log.error && <div className="text-[10px] text-[#FF9B35] truncate">{log.error}</div>}
                      </div>
                      <span className={cn(
                        'text-[11px] font-semibold shrink-0 capitalize',
                        log.status === 'sent' ? 'text-emerald-600' : 'text-[#FF9B35]'
                      )}>
                        {log.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TEMPLATE LIBRARY MODAL ==================== */}
      {isTemplateModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className={cn('w-full max-w-3xl max-h-[85vh] overflow-y-auto rounded-3xl border p-6 sm:p-8 shadow-2xl space-y-5', cardBg)}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xl font-bold tracking-tight">Create Lead Generation Funnel from Template</h3>
                <p className={cn('text-xs mt-0.5', mutedText)}>All 5 templates pre-populate directly from your Business Foundation & Brand Identity.</p>
              </div>
              <button onClick={() => setIsTemplateModalOpen(false)} className={cn('p-2 rounded-full cursor-pointer transition-colors', isDark ? 'hover:bg-zinc-800' : 'hover:bg-[#F2EFE9]')}>
                <X size={18} />
              </button>
            </div>

            <div>
              <label className={cn('text-xs font-semibold block mb-1', mutedText)}>Optional Funnel Name</label>
              <input
                type="text"
                placeholder={`e.g. ${blueprint?.businessName || 'NovaContentAI'} Q4 Lead Funnel`}
                value={newFunnelName}
                onChange={(e) => setNewFunnelName(e.target.value)}
                className={cn('w-full px-3.5 py-2.5 rounded-xl border text-xs font-semibold', inputBg)}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {FUNNEL_TEMPLATES.map((tpl) => (
                <div key={tpl.id} className={cn('p-5 rounded-2xl border flex flex-col justify-between gap-4', subCardBg)}>
                  <div className="space-y-2">
                    <div className={cn('flex items-center gap-2 text-[11px] font-semibold', mutedText)}>
                      <span className="text-[#FF9B35]">{tpl.badge}</span>
                      <span aria-hidden="true">·</span>
                      <span>{tpl.category}</span>
                    </div>
                    <h4 className="text-sm font-bold">{tpl.name}</h4>
                    <p className={cn('text-xs leading-relaxed', mutedText)}>{tpl.description}</p>
                    <div className="text-[11px] font-semibold text-emerald-600">
                      Magnet: {tpl.leadMagnetFormat}
                    </div>
                  </div>
                  <button
                    onClick={() => handleCreateFromTemplate(tpl.id)}
                    className={cn('w-full py-2.5 rounded-full text-xs font-semibold cursor-pointer transition-colors', primaryNeutralBtn)}
                  >
                    Use This Funnel Template
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== RECORD CONVERSION MODAL ==================== */}
      {isConversionModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className={cn('w-full max-w-md rounded-3xl border p-6 shadow-2xl space-y-4', cardBg)}>
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold tracking-tight">Record Customer Conversion</h3>
              <button
                onClick={() => {
                  setIsConversionModalOpen(false);
                  setConversionModalLead(null);
                }}
                className={cn('p-1.5 rounded-full cursor-pointer transition-colors', isDark ? 'hover:bg-zinc-800' : 'hover:bg-[#F2EFE9]')}
              >
                <X size={16} />
              </button>
            </div>
            {conversionModalLead ? (
              <p className={cn('text-xs', mutedText)}>
                Recording sale for <span className={cn('font-semibold', isDark ? 'text-white' : 'text-[#17191D]')}>{conversionModalLead.firstName} ({conversionModalLead.email})</span>
              </p>
            ) : (
              <div>
                <label className={cn('text-xs font-semibold block mb-1', mutedText)}>Lead Email (Optional)</label>
                <input
                  type="email"
                  placeholder="buyer@company.com"
                  value={convForm.leadEmail}
                  onChange={(e) => setConvForm((p) => ({ ...p, leadEmail: e.target.value }))}
                  className={cn('w-full px-3 py-2 rounded-xl border text-xs', inputBg)}
                />
              </div>
            )}
            <form onSubmit={handleRecordOwnerConversion} className="space-y-4">
              <div>
                <label className={cn('text-xs font-semibold block mb-1', mutedText)}>Offer / Package Sold</label>
                <input
                  type="text"
                  required
                  value={convForm.offerName}
                  onChange={(e) => setConvForm((p) => ({ ...p, offerName: e.target.value }))}
                  className={cn('w-full px-3 py-2 rounded-xl border text-xs font-semibold', inputBg)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={cn('text-xs font-semibold block mb-1', mutedText)}>Revenue ($ USD)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={convForm.amount}
                    onChange={(e) => setConvForm((p) => ({ ...p, amount: Number(e.target.value) || 0 }))}
                    className={cn('w-full px-3 py-2 rounded-xl border text-xs font-mono tabular-nums', inputBg)}
                  />
                </div>
                <div>
                  <label className={cn('text-xs font-semibold block mb-1', mutedText)}>Conversion Type</label>
                  <select
                    value={convForm.eventType}
                    onChange={(e) => setConvForm((p) => ({ ...p, eventType: e.target.value as any }))}
                    className={cn('w-full px-3 py-2 rounded-xl border text-xs', inputBg)}
                  >
                    <option value="sale">Direct Sale</option>
                    <option value="booking">Paid Call / Deposit</option>
                    <option value="upsell">Thank-You Upsell</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsConversionModalOpen(false);
                    setConversionModalLead(null);
                  }}
                  className={cn('px-4 py-2 rounded-full border text-xs font-semibold cursor-pointer transition-colors', secondaryBtn)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={recordingConversion}
                  className="px-5 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold cursor-pointer"
                >
                  {recordingConversion ? 'Recording...' : 'Save Sale & Sync CRM'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ==================== SUBDOMAIN & CUSTOM DOMAIN MODAL ==================== */}
      <DomainDeploymentModal
        isOpen={isDomainModalOpen}
        onClose={() => setIsDomainModalOpen(false)}
        projectId={`funnel_${funnel.id}`}
        businessName={funnel.businessName}
        defaultSubdomainSlug={funnel.subdomainSlug || funnel.slug}
        targetType="funnel"
        funnelSlug={funnel.slug}
        initialTab={domainModalInitialTab}
        getPagesPayload={() => compileFunnelDomainPages(activeBundle)}
        onPublished={async (res) => {
          const updatedBundle: FunnelBundle = {
            ...activeBundle,
            funnel: {
              ...activeBundle.funnel,
              subdomainSlug: res.subdomainSlug,
              customDomain: res.customDomain || activeBundle.funnel.customDomain,
              status: 'published',
              publishedAt: activeBundle.funnel.publishedAt || new Date().toISOString()
            },
            landingPage: { ...activeBundle.landingPage, status: 'published' },
            thankYouPage: { ...activeBundle.thankYouPage, status: 'published' }
          };
          await persistActiveBundle(updatedBundle, false);
        }}
      />
    </div>
  );
};
