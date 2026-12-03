import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  DollarSign,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  Globe,
  Layers,
  Loader2,
  Mail,
  Monitor,
  Pause,
  Play,
  Plus,
  Presentation,
  RefreshCw,
  Save,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Video,
  X,
  Zap
} from 'lucide-react';
import { toast } from 'react-toastify';
import { cn } from '../../lib/utils';
import { useAuth } from '../../contexts/AuthContext';
import { useBrandContext } from '../../contexts/BrandContext';
import { auth } from '../../firebase';
import {
  buildWebinarBundleFromTemplate,
  slugifyWebinarTitle,
  WEBINAR_TEMPLATES
} from '../../data/webinarTemplates';
import {
  FollowUpGroupKey,
  WebinarAttendanceStatus,
  WebinarAutomationAction,
  WebinarAutomationTrigger,
  WebinarBundle,
  WebinarFormat,
  WebinarFormField,
  WebinarOfferDestinationType,
  WebinarPlatform,
  WebinarRegistration,
  WebinarStatus,
  WebinarTemplate
} from '../../types/webinar';
import {
  deleteWebinarApi,
  dispatchFollowUpGroupApi,
  dispatchWebinarRemindersApi,
  duplicateWebinarApi,
  generateWebinarAiApi,
  getWebinarPlatformsStatusApi,
  importAttendanceCsvApi,
  loadUserWebinars,
  recordWebinarConversionApi,
  refreshWebinarState,
  sanitizeWebinarUserId,
  saveWebinarBundle,
  sendTestWebinarEmailApi,
  updateRegistrantAttendanceApi
} from '../../services/webinarService';
import {
  getEmailProviderStatusApi,
  saveSmtpProviderConfigApi,
  verifySmtpConnectionApi
} from '../../services/funnelService';

interface WebinarFunnelWorkspaceProps {
  isDark?: boolean;
  onNavigateTab?: (tab: string) => void;
}

type BuilderTab =
  | 'strategy'
  | 'hosting'
  | 'pages'
  | 'presentation'
  | 'emails'
  | 'automations'
  | 'registrations'
  | 'analytics';

const BUILDER_TABS: { id: BuilderTab; label: string; icon: any }[] = [
  { id: 'strategy', label: '1. AI Strategy', icon: Sparkles },
  { id: 'hosting', label: '2. Hosting & Time', icon: Video },
  { id: 'pages', label: '3. Pages & Form', icon: Globe },
  { id: 'presentation', label: '4. Presentation', icon: Presentation },
  { id: 'emails', label: '5. Emails & Auto', icon: Mail },
  { id: 'automations', label: '6. CRM & Flows', icon: Zap },
  { id: 'registrations', label: '7. Regs & Sales', icon: Users },
  { id: 'analytics', label: '8. Analytics', icon: BarChart3 }
];

const AUTOMATION_TRIGGERS: { value: WebinarAutomationTrigger; label: string }[] = [
  { value: 'new_registration', label: 'New Registration Submitted' },
  { value: 'registration_confirmed', label: 'Registration Confirmed' },
  { value: 'reminder_due', label: 'Webinar Reminder Due' },
  { value: 'webinar_started', label: 'Webinar Started' },
  { value: 'attendance_recorded', label: 'Attendance Recorded' },
  { value: 'webinar_completed', label: 'Webinar Completed' },
  { value: 'recording_available', label: 'Recording Available' },
  { value: 'followup_due', label: 'Post-Webinar Follow-Up Due' },
  { value: 'lead_converted', label: 'Lead Converted (Verified Sale)' }
];

const AUTOMATION_ACTIONS: { value: WebinarAutomationAction; label: string }[] = [
  { value: 'send_confirmation_email', label: 'Send Confirmation Email' },
  { value: 'send_reminder_email', label: 'Send Reminder Email' },
  { value: 'add_crm_contact', label: 'Add / Sync Contact to CRM' },
  { value: 'add_contact_tag', label: 'Add Contact Tag' },
  { value: 'update_lead_status', label: 'Update Lead Status' },
  { value: 'send_followup_email', label: 'Send Post-Webinar Follow-Up Email' },
  { value: 'wait_delay', label: 'Wait / Delay Step' },
  { value: 'send_notification', label: 'Send Team Notification' },
  { value: 'trigger_workflow', label: 'Trigger Another Workflow' },
  { value: 'send_webhook', label: 'Send Webhook Payload' },
  { value: 'update_contact_info', label: 'Update Contact Info' }
];

const OFFER_DESTINATIONS: { value: WebinarOfferDestinationType; label: string }[] = [
  { value: 'product_sales', label: 'Product Sales Page' },
  { value: 'pricing', label: 'Pricing Page' },
  { value: 'subscription', label: 'Subscription Page' },
  { value: 'checkout', label: 'Direct Checkout Link' },
  { value: 'consultation_booking', label: 'Consultation / Discovery Call Booking' },
  { value: 'service_enquiry', label: 'Service Enquiry' },
  { value: 'external_link', label: 'External Website Offer Link' },
  { value: 'custom_cta', label: 'Custom Sales CTA' }
];

export const WebinarFunnelWorkspace: React.FC<WebinarFunnelWorkspaceProps> = ({
  isDark = false,
  onNavigateTab
}) => {
  const { user, deductCredits } = useAuth();
  const { blueprint, profile } = useBrandContext();
  const effectiveUserId = auth.currentUser?.uid || sanitizeWebinarUserId(user?.uid || 'workspace_owner');

  const [bundles, setBundles] = useState<WebinarBundle[]>([]);
  const [activeWebinarId, setActiveWebinarId] = useState<string>('');
  const [viewMode, setViewMode] = useState<'dashboard' | 'editor'>('dashboard');
  const [dashboardFilter, setDashboardFilter] = useState<'all' | 'upcoming' | 'completed' | 'drafts' | 'templates'>('all');
  const [activeTab, setActiveTab] = useState<BuilderTab>('strategy');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Modals
  const [isAiGeneratorOpen, setIsAiGeneratorOpen] = useState(false);
  const [aiBusinessPrompt, setAiBusinessPrompt] = useState('');
  const [aiTemplateId, setAiTemplateId] = useState<string>(WEBINAR_TEMPLATES[0].id);
  const [aiGenerating, setAiGenerating] = useState<string | null>(null);
  const [aiWarning, setAiWarning] = useState<string | null>(null);

  // Pages & Form preview state
  const [pageSubTab, setPageSubTab] = useState<'registration' | 'form' | 'confirmation' | 'replay'>('registration');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');

  // Platform status & email provider status
  const [platformStatus, setPlatformStatus] = useState<any>(null);
  const [emailStatus, setEmailStatus] = useState<any>(null);
  const [emailLogs, setEmailLogs] = useState<any[]>([]);
  const [smtpForm, setSmtpForm] = useState({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    user: '',
    pass: '',
    fromEmail: '',
    fromName: ''
  });
  const [testEmailTo, setTestEmailTo] = useState('');
  const [dispatchingEmail, setDispatchingEmail] = useState<string | null>(null);

  // Registrations & Sales filters
  const [regSearch, setRegSearch] = useState('');
  const [regStatusFilter, setRegStatusFilter] = useState<string>('all');
  const [regTagFilter, setRegTagFilter] = useState<string>('all');
  const [regSort, setRegSort] = useState<'newest' | 'oldest' | 'name'>('newest');
  const [selectedReg, setSelectedReg] = useState<WebinarRegistration | null>(null);
  const [csvImportOpen, setCsvImportOpen] = useState(false);
  const [csvImportText, setCsvImportText] = useState('');
  const [convForm, setConvForm] = useState({
    registrantEmail: '',
    eventType: 'sale' as 'sale' | 'booking' | 'enquiry',
    verifiedPurchase: true,
    amount: 497
  });

  // Analytics date filter
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const brandBusinessName = blueprint?.businessName || profile?.businessName || 'NovaContentAI';
  const brandIndustry = blueprint?.niche || profile?.industry || 'Digital Growth & Services';
  const brandAudience = blueprint?.targetAudience || 'Small Business Owners & Founders';
  const brandOffer = blueprint?.coreOffer || `${brandBusinessName} Flagship Program`;
  const brandPain = blueprint?.painPoints?.[0] || 'Disconnected lead capture and inconsistent webinar conversion rates';
  const brandPrimary = (blueprint as any)?.primaryColor || (profile as any)?.primaryColor || '#5555E8';
  const brandSecondary = (blueprint as any)?.secondaryColor || (profile as any)?.secondaryColor || '#1E293B';

  const activeBundle = useMemo(
    () => bundles.find((b) => b.webinar.id === activeWebinarId) || bundles[0] || null,
    [bundles, activeWebinarId]
  );

  // Initial load
  useEffect(() => {
    let mounted = true;
    setLoading(true);
    Promise.all([
      loadUserWebinars(effectiveUserId),
      getWebinarPlatformsStatusApi().catch(() => null),
      getEmailProviderStatusApi(effectiveUserId).catch(() => null)
    ])
      .then(async ([loaded, pStat, eStat]) => {
        if (!mounted) return;
        if (loaded.length === 0) {
          const initial = buildWebinarBundleFromTemplate({
            template: WEBINAR_TEMPLATES[0],
            userId: effectiveUserId,
            businessName: brandBusinessName,
            industry: brandIndustry,
            targetAudience: brandAudience,
            coreOffer: brandOffer,
            painPoint: brandPain,
            primaryColor: brandPrimary,
            secondaryColor: brandSecondary
          });
          const saved = await saveWebinarBundle(initial);
          if (mounted) {
            setBundles([saved]);
            setActiveWebinarId(saved.webinar.id);
          }
        } else {
          setBundles(loaded);
          setActiveWebinarId(loaded[0].webinar.id);
        }
        if (pStat) setPlatformStatus(pStat);
        if (eStat) {
          setEmailStatus(eStat.status);
          setEmailLogs(eStat.logs || []);
          if (eStat.smtpSummary) {
            setSmtpForm((prev) => ({
              ...prev,
              host: eStat.smtpSummary.host || prev.host,
              port: eStat.smtpSummary.port || prev.port,
              secure: Boolean(eStat.smtpSummary.secure),
              user: eStat.smtpSummary.user || '',
              fromEmail: eStat.smtpSummary.fromEmail || '',
              fromName: eStat.smtpSummary.fromName || brandBusinessName
            }));
          }
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [effectiveUserId]);

  const updateActiveBundle = (updater: (prev: WebinarBundle) => WebinarBundle) => {
    if (!activeBundle) return;
    const next = updater(activeBundle);
    setBundles((prev) => prev.map((b) => (b.webinar.id === next.webinar.id ? next : b)));
  };

  const handleSaveActive = async (overrideBundle?: WebinarBundle) => {
    const target = overrideBundle || activeBundle;
    if (!target) return;
    setSaving(true);
    try {
      const saved = await saveWebinarBundle(target);
      setBundles((prev) => {
        const exists = prev.some((b) => b.webinar.id === saved.webinar.id);
        return exists ? prev.map((b) => (b.webinar.id === saved.webinar.id ? saved : b)) : [saved, ...prev];
      });
      toast.success('Webinar funnel saved to backend & Firestore!');
    } finally {
      setSaving(false);
    }
  };

  const handleRefreshState = async (from?: string, to?: string) => {
    if (!activeBundle) return;
    const refreshed = await refreshWebinarState(activeBundle.webinar.id, from, to);
    if (refreshed?.bundle) {
      setBundles((prev) => prev.map((b) => (b.webinar.id === refreshed.bundle.webinar.id ? refreshed.bundle : b)));
      if (refreshed.dispatchLogs) setEmailLogs(refreshed.dispatchLogs);
      if (refreshed.providerStatus) setEmailStatus(refreshed.providerStatus);
    }
  };

  const handleCreateFromTemplate = async (tpl: WebinarTemplate, customTitle?: string) => {
    const created = buildWebinarBundleFromTemplate({
      template: tpl,
      userId: effectiveUserId,
      businessName: brandBusinessName,
      industry: brandIndustry,
      targetAudience: brandAudience,
      coreOffer: brandOffer,
      painPoint: brandPain,
      primaryColor: brandPrimary,
      secondaryColor: brandSecondary,
      customTitle
    });
    const saved = await saveWebinarBundle(created);
    setBundles((prev) => [saved, ...prev]);
    setActiveWebinarId(saved.webinar.id);
    setViewMode('editor');
    setActiveTab('strategy');
    toast.success(`Created "${tpl.name}" funnel!`);
  };

  const handleDuplicate = async (webinarId: string) => {
    const dup = await duplicateWebinarApi(webinarId);
    if (dup) {
      setBundles((prev) => [dup, ...prev]);
      setActiveWebinarId(dup.webinar.id);
      toast.success('Webinar duplicated cleanly.');
    }
  };

  const handleDelete = async (webinarId: string) => {
    await deleteWebinarApi(webinarId);
    setBundles((prev) => {
      const next = prev.filter((b) => b.webinar.id !== webinarId);
      if (activeWebinarId === webinarId && next.length > 0) setActiveWebinarId(next[0].webinar.id);
      return next;
    });
    toast.info('Webinar funnel deleted.');
  };

  const handleTogglePublish = async (bundle: WebinarBundle) => {
    const nextStatus: WebinarStatus = bundle.webinar.status === 'published' ? 'draft' : 'published';
    const updated: WebinarBundle = {
      ...bundle,
      webinar: {
        ...bundle.webinar,
        status: nextStatus,
        publishedAt: nextStatus === 'published' ? new Date().toISOString() : bundle.webinar.publishedAt
      }
    };
    await handleSaveActive(updated);
    toast.success(nextStatus === 'published' ? 'Webinar registration page published!' : 'Webinar paused to draft.');
  };

  // ---------------- AI GENERATORS ----------------
  const runAiStrategyOrFull = async (mode: 'strategy' | 'full_funnel', promptText?: string) => {
    if (!activeBundle && mode === 'strategy') return;
    const ok = await deductCredits(5, 'webinar_ai_strategy');
    if (!ok) return;

    setAiGenerating(mode);
    setAiWarning(null);
    try {
      const res = await generateWebinarAiApi({
        mode,
        businessName: activeBundle?.webinar.businessName || brandBusinessName,
        industry: brandIndustry,
        targetAudience: activeBundle?.webinar.targetAudience || brandAudience,
        coreOffer: activeBundle?.webinar.salesOffer.productOrServiceName || brandOffer,
        painPoint: brandPain,
        presenterName: activeBundle?.webinar.presenterName || `${brandBusinessName} Strategist`,
        pricePoint: activeBundle?.webinar.salesOffer.priceDisplay || '$497',
        businessPrompt: promptText || activeBundle?.webinar.strategy.businessPrompt
      });

      if ((res.aiMode !== 'openai' && res.aiMode !== 'gemini') || !res.data) {
        setAiWarning(res.warning || 'OpenAI written content generation is currently unconfigured.');
        toast.warning(res.warning || 'Configure OPENAI_API_KEY in Settings > Secrets.');
        return;
      }

      const d = res.data;
      let target = activeBundle;
      if (mode === 'full_funnel') {
        const tpl = WEBINAR_TEMPLATES.find((t) => t.id === aiTemplateId) || WEBINAR_TEMPLATES[0];
        target = buildWebinarBundleFromTemplate({
          template: tpl,
          userId: effectiveUserId,
          businessName: brandBusinessName,
          industry: brandIndustry,
          targetAudience: d.idealAudience || brandAudience,
          coreOffer: d.recommendedSalesOffer || brandOffer,
          painPoint: d.painPoints?.[0] || brandPain,
          primaryColor: brandPrimary,
          secondaryColor: brandSecondary,
          customTitle: d.webinarTitle
        });
      }
      if (!target) return;

      const updated: WebinarBundle = {
        ...target,
        webinar: {
          ...target.webinar,
          title: d.webinarTitle || target.webinar.title,
          slug: slugifyWebinarTitle(d.webinarTitle || target.webinar.title) + '-' + target.webinar.id.slice(-4),
          targetAudience: d.idealAudience || target.webinar.targetAudience,
          durationMinutes: Number(d.recommendedDurationMinutes) || target.webinar.durationMinutes,
          strategy: {
            ...target.webinar.strategy,
            businessPrompt: promptText || target.webinar.strategy.businessPrompt,
            webinarTitle: d.webinarTitle || target.webinar.strategy.webinarTitle,
            webinarSubtitle: d.webinarSubtitle || target.webinar.strategy.webinarSubtitle,
            webinarObjective: d.webinarObjective || target.webinar.strategy.webinarObjective,
            idealAudience: d.idealAudience || target.webinar.strategy.idealAudience,
            painPoints: d.painPoints?.length ? d.painPoints : target.webinar.strategy.painPoints,
            mainPromise: d.mainPromise || target.webinar.strategy.mainPromise,
            learningOutcomes: d.learningOutcomes?.length ? d.learningOutcomes : target.webinar.strategy.learningOutcomes,
            agenda: d.agenda?.length ? d.webinar.strategy.agenda : target.webinar.strategy.agenda,
            presentationOutline: d.presentationOutline?.length ? d.presentationOutline : target.webinar.strategy.presentationOutline,
            recommendedDurationMinutes: Number(d.recommendedDurationMinutes) || target.webinar.durationMinutes,
            marketingStrategy: d.marketingStrategy || target.webinar.strategy.marketingStrategy,
            registrationPageCopy: d.registrationPageCopy || target.webinar.strategy.registrationPageCopy,
            promotionalHeadlines: d.promotionalHeadlines?.length ? d.promotionalHeadlines : target.webinar.strategy.promotionalHeadlines,
            socialPromoPosts: d.socialPromoPosts?.length ? d.socialPromoPosts : target.webinar.strategy.socialPromoPosts,
            emailInvitationCopy: d.emailInvitationCopy || target.webinar.strategy.emailInvitationCopy,
            recommendedSalesOffer: d.recommendedSalesOffer || target.webinar.strategy.recommendedSalesOffer,
            approved: false
          },
          registrationPage: {
            ...target.webinar.registrationPage,
            heroTitle: d.webinarTitle || target.webinar.registrationPage.heroTitle,
            heroHeadline: d.promotionalHeadlines?.[0] || d.webinarTitle || target.webinar.registrationPage.heroHeadline,
            heroDescription: d.registrationPageCopy || target.webinar.registrationPage.heroDescription,
            learningOutcomes: d.learningOutcomes?.length ? d.learningOutcomes : target.webinar.registrationPage.learningOutcomes,
            problemsAddressed: d.painPoints?.length ? d.painPoints : target.webinar.registrationPage.problemsAddressed,
            faqItems: d.faqItems?.length ? d.faqItems : target.webinar.registrationPage.faqItems
          }
        }
      };

      await handleSaveActive(updated);
      setActiveWebinarId(updated.webinar.id);
      if (mode === 'full_funnel') {
        setIsAiGeneratorOpen(false);
        setViewMode('editor');
        setActiveTab('strategy');
      }
      toast.success('AI webinar strategy generated! Review and click Approve Strategy to lock it in.');
    } finally {
      setAiGenerating(null);
    }
  };

  const runAiSectionGenerator = async (mode: 'registration_page' | 'presentation' | 'emails') => {
    if (!activeBundle) return;
    const ok = await deductCredits(3, 'webinar_ai_section');
    if (!ok) return;

    setAiGenerating(mode);
    setAiWarning(null);
    try {
      const res = await generateWebinarAiApi({
        mode,
        businessName: activeBundle.webinar.businessName,
        industry: brandIndustry,
        targetAudience: activeBundle.webinar.targetAudience,
        coreOffer: activeBundle.webinar.salesOffer.productOrServiceName,
        painPoint: activeBundle.webinar.strategy.painPoints?.[0] || brandPain,
        presenterName: activeBundle.webinar.presenterName,
        pricePoint: activeBundle.webinar.salesOffer.priceDisplay,
        businessPrompt: activeBundle.webinar.strategy.businessPrompt
      });
      if ((res.aiMode !== 'openai' && res.aiMode !== 'gemini') || !res.data) {
        setAiWarning(res.warning || 'OpenAI written content generation is unconfigured.');
        toast.warning(res.warning || 'Configure OPENAI_API_KEY in Settings > Secrets.');
        return;
      }

      const d = res.data;
      if (mode === 'registration_page') {
        updateActiveBundle((b) => ({
          ...b,
          webinar: {
            ...b.webinar,
            registrationPage: {
              ...b.webinar.registrationPage,
              badgeText: d.badgeText || b.webinar.registrationPage.badgeText,
              heroTitle: d.heroTitle || b.webinar.registrationPage.heroTitle,
              heroHeadline: d.heroHeadline || b.webinar.registrationPage.heroHeadline,
              heroDescription: d.heroDescription || b.webinar.registrationPage.heroDescription,
              heroCtaText: d.heroCtaText || b.webinar.registrationPage.heroCtaText,
              learningOutcomes: d.learningOutcomes || b.webinar.registrationPage.learningOutcomes,
              problemsAddressed: d.problemsAddressed || b.webinar.registrationPage.problemsAddressed,
              presenterBio: d.presenterBio || b.webinar.registrationPage.presenterBio,
              faqItems: d.faqItems || b.webinar.registrationPage.faqItems,
              finalCtaHeadline: d.finalCtaHeadline || b.webinar.registrationPage.finalCtaHeadline
            }
          }
        }));
      } else if (mode === 'presentation' && Array.isArray(d.sections)) {
        updateActiveBundle((b) => ({
          ...b,
          presentation: {
            ...b.presentation,
            sections: d.sections.map((sec: any, idx: number) => ({
              id: `sec_ai_${idx + 1}`,
              sectionType: sec.sectionType || 'main_content',
              label: sec.label || `${idx + 1}. Slide Section`,
              title: sec.title || `Section ${idx + 1}`,
              slideHeadline: sec.slideHeadline || sec.title,
              bulletPoints: Array.isArray(sec.bulletPoints) ? sec.bulletPoints : [],
              teachingScript: sec.teachingScript || '',
              presenterNotes: sec.presenterNotes || '',
              durationMin: Number(sec.durationMin) || 4
            }))
          }
        }));
      } else if (mode === 'emails') {
        updateActiveBundle((b) => ({
          ...b,
          webinar: {
            ...b.webinar,
            reminderEmails: b.webinar.reminderEmails.map((step) => {
              const match = (d.reminderEmails || []).find((m: any) => m.key === step.key);
              return match
                ? { ...step, subject: match.subject || step.subject, body: match.body || step.body, ctaText: match.ctaText || step.ctaText }
                : step;
            }),
            followUpGroups: b.webinar.followUpGroups.map((grp) => {
              const match = (d.followUpGroups || []).find((m: any) => m.groupKey === grp.groupKey);
              return match
                ? { ...grp, subject: match.subject || grp.subject, body: match.body || grp.body, ctaText: match.ctaText || grp.ctaText }
                : grp;
            })
          }
        }));
      }
      toast.success('AI content updated! Save when ready.');
    } finally {
      setAiGenerating(null);
    }
  };

  const handleRegenerateSingleSlide = async (idx: number) => {
    if (!activeBundle) return;
    const ok = await deductCredits(1, 'webinar_ai_slide');
    if (!ok) return;

    const sec = activeBundle.presentation.sections[idx];
    setAiGenerating(`slide_${idx}`);
    try {
      const res = await generateWebinarAiApi({
        mode: 'presentation_section',
        businessName: activeBundle.webinar.businessName,
        industry: brandIndustry,
        targetAudience: activeBundle.webinar.targetAudience,
        coreOffer: activeBundle.webinar.salesOffer.productOrServiceName,
        painPoint: activeBundle.webinar.strategy.painPoints?.[0] || brandPain,
        presenterName: activeBundle.webinar.presenterName,
        sectionLabel: sec.label,
        sectionType: sec.sectionType
      });
      if ((res.aiMode !== 'openai' && res.aiMode !== 'gemini') || !res.data) {
        setAiWarning(res.warning || 'OpenAI written content generation unavailable.');
        toast.warning(res.warning || 'Configure OPENAI_API_KEY in Settings > Secrets to regenerate.');
        return;
      }
      updateActiveBundle((b) => {
        const nextSecs = [...b.presentation.sections];
        nextSecs[idx] = { ...nextSecs[idx], ...res.data };
        return { ...b, presentation: { ...b.presentation, sections: nextSecs } };
      });
      toast.success(`Regenerated ${sec.label}`);
    } finally {
      setAiGenerating(null);
    }
  };

  // ---------------- AGGREGATE DASHBOARD STATS ----------------
  const aggregateKpis = useMemo(() => {
    const totalWebinars = bundles.length;
    const totalRegistrations = bundles.reduce((a, b) => a + (b.analyticsSummary?.totalRegistrations || 0), 0);
    const confirmedRegistrations = bundles.reduce((a, b) => a + (b.analyticsSummary?.confirmedRegistrations || 0), 0);
    const anyAttendance = bundles.some((b) => b.analyticsSummary?.attendanceDataRecorded);
    const totalAttendees = anyAttendance
      ? bundles.reduce((a, b) => a + (b.analyticsSummary?.verifiedAttendees || 0), 0)
      : null;
    const totalNoShow = anyAttendance
      ? bundles.reduce((a, b) => a + (b.analyticsSummary?.noShowCount || 0), 0)
      : null;
    const attendanceRate =
      anyAttendance && confirmedRegistrations > 0 && totalAttendees !== null
        ? Number(((totalAttendees / confirmedRegistrations) * 100).toFixed(1))
        : null;
    const noShowRate =
      anyAttendance && confirmedRegistrations > 0 && totalNoShow !== null
        ? Number(((totalNoShow / confirmedRegistrations) * 100).toFixed(1))
        : null;
    const leadsGenerated = totalRegistrations;
    const confirmedSales = bundles.reduce((a, b) => a + (b.analyticsSummary?.confirmedSales || 0), 0);
    const revenueGenerated = bundles.reduce((a, b) => a + (b.analyticsSummary?.revenueGenerated || 0), 0);
    const ctaClicks = bundles.reduce((a, b) => a + (b.analyticsSummary?.ctaClicks || 0), 0);

    return {
      totalWebinars,
      totalRegistrations,
      confirmedRegistrations,
      totalAttendees,
      attendanceRate,
      noShowRate,
      leadsGenerated,
      confirmedSales,
      revenueGenerated,
      ctaClicks
    };
  }, [bundles]);

  const filteredDashboardBundles = useMemo(() => {
    const nowMs = Date.now();
    return bundles.filter((b) => {
      if (dashboardFilter === 'drafts') return b.webinar.status === 'draft';
      if (dashboardFilter === 'completed') return b.webinar.status === 'completed';
      if (dashboardFilter === 'upcoming') {
        const ms = new Date(b.webinar.scheduledAt).getTime();
        return ['published', 'scheduled', 'live'].includes(b.webinar.status) && (Number.isNaN(ms) || ms >= nowMs - 86400000);
      }
      return true;
    });
  }, [bundles, dashboardFilter]);

  const filteredRegistrations = useMemo(() => {
    if (!activeBundle) return [];
    const list = (activeBundle.registrations || []).filter((r) => {
      const q = regSearch.trim().toLowerCase();
      if (
        q &&
        !r.firstName.toLowerCase().includes(q) &&
        !r.email.toLowerCase().includes(q) &&
        !(r.company || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      if (regStatusFilter !== 'all' && r.attendanceStatus !== regStatusFilter) return false;
      if (regTagFilter !== 'all' && !(r.leadTags || []).includes(regTagFilter as any)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (regSort === 'oldest') return a.createdAt.localeCompare(b.createdAt);
      if (regSort === 'name') return a.firstName.localeCompare(b.firstName);
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [activeBundle, regSearch, regStatusFilter, regTagFilter, regSort]);

  const exportRegistrationsCsv = () => {
    if (!activeBundle) return;
    const headers = ['Name', 'Email', 'Phone', 'Company', 'Timezone', 'Source', 'Attendance', 'Duration(min)', 'Tags', 'Registered At'];
    const rows = filteredRegistrations.map((r) =>
      [
        `"${(r.firstName + (r.lastName ? ' ' + r.lastName : '')).replace(/"/g, '""')}"`,
        `"${r.email}"`,
        `"${r.phone || ''}"`,
        `"${(r.company || '').replace(/"/g, '""')}"`,
        `"${r.timezone}"`,
        `"${r.utmSource || 'direct'}"`,
        `"${r.attendanceStatus}"`,
        r.attendanceDurationMin ?? '',
        `"${(r.leadTags || []).join('; ')}"`,
        `"${r.createdAt}"`
      ].join(',')
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeBundle.webinar.slug}-registrations.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const cardBg = isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-100' : 'bg-white border-[#E8E4DC] text-[#17191D] shadow-xs';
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

  if (loading) {
    return (
      <div className={cn('p-12 flex items-center justify-center gap-3', mutedText)}>
        <Loader2 className="w-6 h-6 animate-spin text-[#FF9B35]" />
        <span className="text-sm font-semibold">Loading Webinar Funnel System...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* TOP BAR */}
      <div className={cn('p-5 sm:p-6 rounded-3xl border flex flex-col lg:flex-row lg:items-center justify-between gap-4', cardBg)}>
        <div className="space-y-1">
          <div className={cn('flex flex-wrap items-center gap-2 text-xs font-medium', mutedText)}>
            <span className={cn('font-semibold', isDark ? 'text-zinc-300' : 'text-[#52545A]')}>
              Webinar Funnel System
            </span>
            <span aria-hidden="true">·</span>
            <span>
              AI Strategy → Registration → Confirmation & Calendar → Reminders → Attendance → Follow-Up → CRM → Sales Analytics
            </span>
          </div>
          <h2 className="text-xl font-bold tracking-tight">
            {viewMode === 'dashboard'
              ? 'Webinar Funnel Management Dashboard'
              : activeBundle?.webinar.title || 'Webinar Funnel Studio'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setViewMode(viewMode === 'dashboard' ? 'editor' : 'dashboard')}
            className={cn('px-4 py-2 rounded-full border text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0', secondaryBtn)}
          >
            <Layers size={14} />
            <span>{viewMode === 'dashboard' ? 'Open Funnel Studio' : 'All Webinars Dashboard'}</span>
          </button>

          <button
            onClick={() => {
              setAiWarning(null);
              setIsAiGeneratorOpen(true);
            }}
            className="px-4 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold cursor-pointer flex items-center gap-1.5 shadow-xs transition-opacity whitespace-nowrap shrink-0"
          >
            <Sparkles size={14} />
            <span>AI Webinar Generator</span>
          </button>

          {viewMode === 'editor' && activeBundle && (
            <>
              <a
                href={`/w/${activeBundle.webinar.slug}${activeBundle.webinar.status !== 'published' ? '?preview=true' : ''}`}
                target="_blank"
                rel="noopener noreferrer"
                className={cn('px-4 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0', secondaryBtn)}
              >
                <Eye size={14} />
                <span>{activeBundle.webinar.status === 'published' ? 'Open Live Page' : 'Preview Draft'}</span>
              </a>
              <button
                onClick={() => handleTogglePublish(activeBundle)}
                className={cn(
                  'px-4 py-2 rounded-full text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0',
                  activeBundle.webinar.status === 'published'
                    ? isDark
                      ? 'bg-amber-950/50 text-amber-300 border border-amber-700/50'
                      : 'bg-[#FFF5EC] text-[#FF9B35] border border-[#FF9B35]/40'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                )}
              >
                {activeBundle.webinar.status === 'published' ? <Pause size={14} /> : <Play size={14} />}
                <span>{activeBundle.webinar.status === 'published' ? 'Pause' : 'Publish'}</span>
              </button>
              <button
                onClick={() => handleSaveActive()}
                disabled={saving}
                className={cn('px-4 py-2 rounded-full text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0', primaryNeutralBtn)}
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                <span>Save Funnel</span>
              </button>
            </>
          )}
        </div>
      </div>

      {aiWarning && (
        <div className={cn('p-4 rounded-2xl border text-xs flex items-start justify-between gap-3', isDark ? 'bg-amber-950/30 border-amber-800 text-amber-200' : 'bg-[#FFF5EC] border-[#FF9B35]/30 text-[#17191D]')}>
          <div className="flex items-start gap-2.5">
            <AlertTriangle size={16} className="shrink-0 mt-0.5 text-[#FF9B35]" />
            <div>
              <div className="font-semibold">AI Notice</div>
              <div className={mutedText}>{aiWarning}</div>
            </div>
          </div>
          <button onClick={() => setAiWarning(null)} className="text-[#FF9B35] hover:opacity-80 cursor-pointer">
            <X size={15} />
          </button>
        </div>
      )}

      {/* ==================== DASHBOARD OVERVIEW MODE ==================== */}
      {viewMode === 'dashboard' && (
        <div className="space-y-6">
          {/* Real KPI Row — Zero Fabricated Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              { label: 'Total Webinars', value: aggregateKpis.totalWebinars.toString(), sub: 'Persistent campaigns' },
              { label: 'Total Registrations', value: aggregateKpis.totalRegistrations.toString(), sub: `${aggregateKpis.confirmedRegistrations} confirmed` },
              {
                label: 'Verified Attendees',
                value: aggregateKpis.totalAttendees !== null ? aggregateKpis.totalAttendees.toString() : 'Not recorded',
                sub: aggregateKpis.attendanceRate !== null ? `${aggregateKpis.attendanceRate}% show rate (${aggregateKpis.noShowRate}% no-show)` : 'Import CSV or mark attendance'
              },
              { label: 'Leads / Offer Clicks', value: `${aggregateKpis.leadsGenerated} / ${aggregateKpis.ctaClicks}`, sub: 'CRM contacts & CTA engagement' },
              { label: 'Confirmed Sales / Rev', value: `${aggregateKpis.confirmedSales} ($${aggregateKpis.revenueGenerated.toLocaleString()})`, sub: 'Verified purchases only' }
            ].map((kpi) => (
              <div key={kpi.label} className={cn('p-4 rounded-2xl border space-y-1', cardBg)}>
                <div className={cn('text-[11px] font-medium', mutedText)}>{kpi.label}</div>
                <div className="text-xl font-bold tracking-tight tabular-nums">{kpi.value}</div>
                <div className={cn('text-[11px]', mutedText)}>{kpi.sub}</div>
              </div>
            ))}
          </div>

          {/* Dashboard Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all', label: `My Webinars (${bundles.length})` },
                { id: 'upcoming', label: 'Upcoming & Live' },
                { id: 'completed', label: 'Completed' },
                { id: 'drafts', label: 'Drafts' },
                { id: 'templates', label: `Webinar Templates (${WEBINAR_TEMPLATES.length})` }
              ].map((f) => (
                <button
                  key={f.id}
                  onClick={() => setDashboardFilter(f.id as any)}
                  className={cn(
                    'px-4 py-2 rounded-full text-xs font-semibold cursor-pointer transition-all whitespace-nowrap shrink-0',
                    dashboardFilter === f.id
                      ? primaryNeutralBtn
                      : cn('border', secondaryBtn)
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => setDashboardFilter('templates')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold cursor-pointer transition-opacity whitespace-nowrap shrink-0"
            >
              <Plus size={14} />
              <span>Create New Webinar Funnel</span>
            </button>
          </div>

          {/* Templates Grid vs My Webinars List */}
          {dashboardFilter === 'templates' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {WEBINAR_TEMPLATES.map((tpl) => (
                <div key={tpl.id} className={cn('p-5 rounded-3xl border flex flex-col justify-between gap-4', cardBg)}>
                  <div className="space-y-2">
                    <div className={cn('flex items-center justify-between gap-2 text-[11px] font-semibold', mutedText)}>
                      <span className="text-[#FF9B35]">{tpl.badge}</span>
                      <span className="tabular-nums">
                        {tpl.durationMinutes}m · {tpl.format.replace('_', ' ')}
                      </span>
                    </div>
                    <h3 className="text-base font-bold tracking-tight">{tpl.name}</h3>
                    <p className={cn('text-xs leading-relaxed', mutedText)}>{tpl.description}</p>
                    <div className={cn('text-[11px] font-medium', mutedText)}>Category: {tpl.category}</div>
                  </div>
                  <button
                    onClick={() => handleCreateFromTemplate(tpl)}
                    className={cn('w-full py-2.5 rounded-full text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5 transition-colors', primaryNeutralBtn)}
                  >
                    <Plus size={14} />
                    <span>Use This Webinar Template</span>
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredDashboardBundles.length === 0 ? (
                <div className={cn('p-10 rounded-3xl border border-dashed text-center space-y-3', cardBg)}>
                  <p className="text-sm font-semibold">No webinars match this filter yet.</p>
                  <button
                    onClick={() => setDashboardFilter('templates')}
                    className={cn('px-5 py-2 rounded-full text-xs font-semibold cursor-pointer', primaryNeutralBtn)}
                  >
                    Browse 10 Webinar Templates
                  </button>
                </div>
              ) : (
                filteredDashboardBundles.map((b) => {
                  const w = b.webinar;
                  const s = b.analyticsSummary;
                  return (
                    <div key={w.id} className={cn('p-5 rounded-3xl border flex flex-col lg:flex-row lg:items-center justify-between gap-4', cardBg)}>
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span
                            className={cn(
                              'font-semibold capitalize',
                              w.status === 'published' || w.status === 'live'
                                ? 'text-emerald-600'
                                : w.status === 'completed'
                                ? 'text-[#FF9B35]'
                                : w.status === 'cancelled'
                                ? 'text-red-500'
                                : mutedText
                            )}
                          >
                            {w.status}
                          </span>
                          <span aria-hidden="true" className={mutedText}>·</span>
                          <span className="font-semibold text-[#FF9B35]">{w.category}</span>
                          <span aria-hidden="true" className={mutedText}>·</span>
                          <span className={cn('tabular-nums', mutedText)}>{w.format.replace('_', ' ')} · {w.durationMinutes}m</span>
                        </div>
                        <h3 className="text-base font-bold tracking-tight">{w.title}</h3>
                        <div className={cn('flex flex-wrap items-center gap-4 text-xs tabular-nums', mutedText)}>
                          <span>Host: <strong className={isDark ? 'text-zinc-200' : 'text-[#17191D]'}>{w.presenterName}</strong></span>
                          <span>Date: <strong className={isDark ? 'text-zinc-200' : 'text-[#17191D]'}>{new Date(w.scheduledAt).toLocaleString()}</strong></span>
                          <span>Registrations: <strong className={isDark ? 'text-zinc-200' : 'text-[#17191D]'}>{s.totalRegistrations}</strong></span>
                          <span>
                            Attendees:{' '}
                            <strong className={isDark ? 'text-zinc-200' : 'text-[#17191D]'}>
                              {s.verifiedAttendees !== null ? s.verifiedAttendees : 'Not recorded'}
                            </strong>
                          </span>
                          <span>Sales: <strong className="text-emerald-600">{s.confirmedSales} (${s.revenueGenerated})</strong></span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          onClick={() => {
                            setActiveWebinarId(w.id);
                            setViewMode('editor');
                          }}
                          className={cn('px-4 py-2 rounded-full text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0', primaryNeutralBtn)}
                        >
                          <Edit3 size={13} />
                          <span>Open Builder</span>
                        </button>
                        <a
                          href={`/w/${w.slug}${w.status !== 'published' ? '?preview=true' : ''}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={cn('px-3.5 py-2 rounded-full border text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0', secondaryBtn)}
                        >
                          <ExternalLink size={13} />
                          <span>{w.status === 'published' ? 'Live' : 'Preview'}</span>
                        </a>
                        <button
                          onClick={() => handleTogglePublish(b)}
                          className={cn('px-3.5 py-2 rounded-full border text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0', secondaryBtn)}
                        >
                          {w.status === 'published' ? 'Pause' : 'Publish'}
                        </button>
                        <button
                          onClick={() => handleDuplicate(w.id)}
                          title="Duplicate"
                          className={cn('p-2 rounded-full border cursor-pointer transition-colors', secondaryBtn)}
                        >
                          <Copy size={14} />
                        </button>
                        <button
                          onClick={() => handleDelete(w.id)}
                          title="Delete"
                          className={cn('p-2 rounded-full border cursor-pointer transition-colors', isDark ? 'border-zinc-800 text-red-400 hover:bg-red-950/40' : 'border-[#E8E4DC] text-red-600 hover:bg-red-50')}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== 8-TAB WEBINAR FUNNEL STUDIO ==================== */}
      {viewMode === 'editor' && activeBundle && (
        <div className="space-y-5">
          {/* Webinar Selector + Tab Ribbon */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className={cn('flex items-center gap-1 overflow-x-auto p-1.5 rounded-full border', cardBg)}>
              {BUILDER_TABS.map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id)}
                    className={cn(
                      'px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer transition-all',
                      active
                        ? primaryNeutralBtn
                        : isDark
                        ? 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                        : 'text-[#52545A] hover:text-[#17191D] hover:bg-[#F2EFE9]'
                    )}
                  >
                    <Icon size={13} />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            <select
              value={activeBundle.webinar.status}
              onChange={(e) =>
                updateActiveBundle((b) => ({
                  ...b,
                  webinar: { ...b.webinar, status: e.target.value as WebinarStatus }
                }))
              }
              className={cn('px-3.5 py-2 rounded-full border text-xs font-semibold', inputBg)}
            >
              <option value="draft">Status: Draft</option>
              <option value="published">Status: Published</option>
              <option value="scheduled">Status: Scheduled</option>
              <option value="live">Status: Live</option>
              <option value="completed">Status: Completed</option>
              <option value="cancelled">Status: Cancelled</option>
            </select>
          </div>

          {/* ---------- TAB 1: AI STRATEGY ---------- */}
          {activeTab === 'strategy' && (
            <div className={cn('rounded-3xl border p-6 space-y-6', cardBg)}>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold tracking-tight">AI Webinar Strategy & Positioning</h3>
                  <p className={cn('text-xs mt-0.5', mutedText)}>
                    Describe your business, audience, and webinar goal. Edit every generated block and approve before launching.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => runAiStrategyOrFull('strategy')}
                    disabled={aiGenerating === 'strategy'}
                    className="px-4 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {aiGenerating === 'strategy' ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                    <span>Generate Strategy with AI</span>
                  </button>
                  <button
                    onClick={() => {
                      updateActiveBundle((b) => ({
                        ...b,
                        webinar: {
                          ...b.webinar,
                          title: b.webinar.strategy.webinarTitle || b.webinar.title,
                          targetAudience: b.webinar.strategy.idealAudience || b.webinar.targetAudience,
                          durationMinutes: b.webinar.strategy.recommendedDurationMinutes || b.webinar.durationMinutes,
                          strategy: { ...b.webinar.strategy, approved: true },
                          registrationPage: {
                            ...b.webinar.registrationPage,
                            heroTitle: b.webinar.strategy.webinarTitle || b.webinar.registrationPage.heroTitle,
                            heroDescription: b.webinar.strategy.registrationPageCopy || b.webinar.registrationPage.heroDescription,
                            learningOutcomes: b.webinar.strategy.learningOutcomes,
                            problemsAddressed: b.webinar.strategy.painPoints
                          }
                        }
                      }));
                      toast.success('Strategy approved and synced to your registration page!');
                    }}
                    className={cn(
                      'px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors',
                      activeBundle.webinar.strategy.approved
                        ? isDark
                          ? 'bg-emerald-950/50 text-emerald-300 border border-emerald-700/50'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    )}
                  >
                    <CheckCircle2 size={14} />
                    <span>{activeBundle.webinar.strategy.approved ? 'Strategy Approved' : 'Approve & Apply Strategy'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className={cn('block text-xs font-semibold mb-1', mutedText)}>Business & Webinar Goal Prompt</label>
                  <textarea
                    rows={3}
                    value={activeBundle.webinar.strategy.businessPrompt}
                    onChange={(e) =>
                      updateActiveBundle((b) => ({
                        ...b,
                        webinar: { ...b.webinar, strategy: { ...b.webinar.strategy, businessPrompt: e.target.value } }
                      }))
                    }
                    className={cn('w-full px-3.5 py-2.5 rounded-xl border text-xs', inputBg)}
                  />
                </div>

                <div>
                  <label className={cn('block text-xs font-semibold mb-1', mutedText)}>Webinar Title</label>
                  <input
                    type="text"
                    value={activeBundle.webinar.strategy.webinarTitle}
                    onChange={(e) =>
                      updateActiveBundle((b) => ({
                        ...b,
                        webinar: {
                          ...b.webinar,
                          title: e.target.value,
                          strategy: { ...b.webinar.strategy, webinarTitle: e.target.value }
                        }
                      }))
                    }
                    className={cn('w-full px-3.5 py-2 rounded-xl border text-xs font-semibold', inputBg)}
                  />
                </div>

                <div>
                  <label className={cn('block text-xs font-semibold mb-1', mutedText)}>Webinar Subtitle</label>
                  <input
                    type="text"
                    value={activeBundle.webinar.strategy.webinarSubtitle}
                    onChange={(e) =>
                      updateActiveBundle((b) => ({
                        ...b,
                        webinar: { ...b.webinar, strategy: { ...b.webinar.strategy, webinarSubtitle: e.target.value } }
                      }))
                    }
                    className={cn('w-full px-3.5 py-2 rounded-xl border text-xs', inputBg)}
                  />
                </div>

                <div>
                  <label className={cn('block text-xs font-semibold mb-1', mutedText)}>Ideal Audience</label>
                  <input
                    type="text"
                    value={activeBundle.webinar.strategy.idealAudience}
                    onChange={(e) =>
                      updateActiveBundle((b) => ({
                        ...b,
                        webinar: {
                          ...b.webinar,
                          targetAudience: e.target.value,
                          strategy: { ...b.webinar.strategy, idealAudience: e.target.value }
                        }
                      }))
                    }
                    className={cn('w-full px-3.5 py-2 rounded-xl border text-xs', inputBg)}
                  />
                </div>

                <div>
                  <label className={cn('block text-xs font-semibold mb-1', mutedText)}>Main Webinar Promise</label>
                  <input
                    type="text"
                    value={activeBundle.webinar.strategy.mainPromise}
                    onChange={(e) =>
                      updateActiveBundle((b) => ({
                        ...b,
                        webinar: { ...b.webinar, strategy: { ...b.webinar.strategy, mainPromise: e.target.value } }
                      }))
                    }
                    className={cn('w-full px-3.5 py-2 rounded-xl border text-xs', inputBg)}
                  />
                </div>

                <div>
                  <label className={cn('block text-xs font-semibold mb-1', mutedText)}>Key Learning Outcomes (one per line)</label>
                  <textarea
                    rows={4}
                    value={(activeBundle.webinar.strategy.learningOutcomes || []).join('\n')}
                    onChange={(e) =>
                      updateActiveBundle((b) => ({
                        ...b,
                        webinar: {
                          ...b.webinar,
                          strategy: {
                            ...b.webinar.strategy,
                            learningOutcomes: e.target.value.split('\n').filter(Boolean)
                          }
                        }
                      }))
                    }
                    className={cn('w-full px-3.5 py-2 rounded-xl border text-xs', inputBg)}
                  />
                </div>

                <div>
                  <label className={cn('block text-xs font-semibold mb-1', mutedText)}>Audience Pain Points (one per line)</label>
                  <textarea
                    rows={4}
                    value={(activeBundle.webinar.strategy.painPoints || []).join('\n')}
                    onChange={(e) =>
                      updateActiveBundle((b) => ({
                        ...b,
                        webinar: {
                          ...b.webinar,
                          strategy: {
                            ...b.webinar.strategy,
                            painPoints: e.target.value.split('\n').filter(Boolean)
                          }
                        }
                      }))
                    }
                    className={cn('w-full px-3.5 py-2 rounded-xl border text-xs', inputBg)}
                  />
                </div>

                <div>
                  <label className={cn('block text-xs font-semibold mb-1', mutedText)}>Marketing & Promo Strategy</label>
                  <textarea
                    rows={3}
                    value={activeBundle.webinar.strategy.marketingStrategy}
                    onChange={(e) =>
                      updateActiveBundle((b) => ({
                        ...b,
                        webinar: { ...b.webinar, strategy: { ...b.webinar.strategy, marketingStrategy: e.target.value } }
                      }))
                    }
                    className={cn('w-full px-3.5 py-2 rounded-xl border text-xs', inputBg)}
                  />
                </div>

                <div>
                  <label className={cn('block text-xs font-semibold mb-1', mutedText)}>Email Invitation Copy</label>
                  <textarea
                    rows={3}
                    value={activeBundle.webinar.strategy.emailInvitationCopy}
                    onChange={(e) =>
                      updateActiveBundle((b) => ({
                        ...b,
                        webinar: { ...b.webinar, strategy: { ...b.webinar.strategy, emailInvitationCopy: e.target.value } }
                      }))
                    }
                    className={cn('w-full px-3.5 py-2 rounded-xl border text-xs', inputBg)}
                  />
                </div>
              </div>
            </div>
          )}

          {/* ---------- TAB 2: HOSTING & SCHEDULE ---------- */}
          {activeTab === 'hosting' && (
            <div className={cn('rounded-3xl border p-6 space-y-6', cardBg)}>
              <div className={cn('p-4 rounded-2xl border text-xs space-y-1', isDark ? 'bg-[#FF9B35]/10 border-[#FF9B35]/30 text-zinc-200' : 'bg-[#FFF5EC] border-[#FF9B35]/30 text-[#17191D]')}>
                <div className="font-semibold flex items-center gap-1.5">
                  <Video size={14} className="text-[#FF9B35]" />
                  <span>External Webinar Platform Architecture Notice</span>
                </div>
                <p className={mutedText}>
                  {platformStatus?.hostingNotice ||
                    'NovaContentAI manages registration pages, calendar invites, email reminders, attendance CSV imports, CRM sync, and revenue tracking. Live video broadcasts use your connected Zoom, Google Meet, Microsoft Teams, or custom streaming URL.'}
                </p>
                <div className="text-[11px] font-semibold text-[#FF9B35] pt-1">
                  Zoom S2S OAuth Status:{' '}
                  {platformStatus?.platforms?.zoom?.apiConnected
                    ? 'Connected via server env vars'
                    : 'Manual Meeting Link Mode (optional ZOOM_ACCOUNT_ID / ZOOM_CLIENT_ID / ZOOM_CLIENT_SECRET not set)'}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className={cn('block text-xs font-semibold mb-1', mutedText)}>Webinar Format</label>
                  <select
                    value={activeBundle.webinar.format}
                    onChange={(e) =>
                      updateActiveBundle((b) => ({
                        ...b,
                        webinar: { ...b.webinar, format: e.target.value as WebinarFormat }
                      }))
                    }
                    className={cn('w-full px-3 py-2 rounded-xl border text-xs font-semibold', inputBg)}
                  >
                    <option value="live">Live Scheduled Webinar</option>
                    <option value="automated">Automated Webinar</option>
                    <option value="evergreen">Evergreen Recurring (Pre-Recorded)</option>
                    <option value="on_demand">On-Demand Instant Watch (Pre-Recorded)</option>
                  </select>
                </div>

                <div>
                  <label className={cn('block text-xs font-semibold mb-1', mutedText)}>Scheduled Date & Time</label>
                  <input
                    type="datetime-local"
                    value={activeBundle.webinar.scheduledAt.slice(0, 16)}
                    onChange={(e) =>
                      updateActiveBundle((b) => ({
                        ...b,
                        webinar: { ...b.webinar, scheduledAt: new Date(e.target.value).toISOString() }
                      }))
                    }
                    className={cn('w-full px-3 py-2 rounded-xl border text-xs font-semibold', inputBg)}
                  />
                </div>

                <div>
                  <label className={cn('block text-xs font-semibold mb-1', mutedText)}>Host Timezone & Duration (min)</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={activeBundle.webinar.timezone}
                      onChange={(e) =>
                        updateActiveBundle((b) => ({ ...b, webinar: { ...b.webinar, timezone: e.target.value } }))
                      }
                      className={cn('flex-1 px-3 py-2 rounded-xl border text-xs', inputBg)}
                    />
                    <input
                      type="number"
                      min={10}
                      max={300}
                      value={activeBundle.webinar.durationMinutes}
                      onChange={(e) =>
                        updateActiveBundle((b) => ({
                          ...b,
                          webinar: { ...b.webinar, durationMinutes: Number(e.target.value) || 60 }
                        }))
                      }
                      className={cn('w-20 px-3 py-2 rounded-xl border text-xs font-semibold tabular-nums', inputBg)}
                    />
                  </div>
                </div>

                <div>
                  <label className={cn('block text-xs font-semibold mb-1', mutedText)}>Hosting Platform</label>
                  <select
                    value={activeBundle.webinar.platformConfig.platform}
                    onChange={(e) =>
                      updateActiveBundle((b) => ({
                        ...b,
                        webinar: {
                          ...b.webinar,
                          platformConfig: { ...b.webinar.platformConfig, platform: e.target.value as WebinarPlatform }
                        }
                      }))
                    }
                    className={cn('w-full px-3 py-2 rounded-xl border text-xs font-semibold', inputBg)}
                  >
                    <option value="zoom">Zoom Meeting / Webinar</option>
                    <option value="google_meet">Google Meet</option>
                    <option value="microsoft_teams">Microsoft Teams</option>
                    <option value="custom">Custom Webinar / Stream Link</option>
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className={cn('block text-xs font-semibold mb-1', mutedText)}>
                    External Webinar Join / Access URL (shown on confirmation page & reminder emails)
                  </label>
                  <input
                    type="url"
                    placeholder="https://us06web.zoom.us/j/..."
                    value={activeBundle.webinar.platformConfig.accessUrl}
                    onChange={(e) =>
                      updateActiveBundle((b) => ({
                        ...b,
                        webinar: {
                          ...b.webinar,
                          platformConfig: { ...b.webinar.platformConfig, accessUrl: e.target.value }
                        }
                      }))
                    }
                    className={cn('w-full px-3.5 py-2 rounded-xl border text-xs', inputBg)}
                  />
                </div>

                <div>
                  <label className={cn('block text-xs font-semibold mb-1', mutedText)}>Meeting ID</label>
                  <input
                    type="text"
                    placeholder="849 2010 3910"
                    value={activeBundle.webinar.platformConfig.meetingId}
                    onChange={(e) =>
                      updateActiveBundle((b) => ({
                        ...b,
                        webinar: {
                          ...b.webinar,
                          platformConfig: { ...b.webinar.platformConfig, meetingId: e.target.value }
                        }
                      }))
                    }
                    className={cn('w-full px-3.5 py-2 rounded-xl border text-xs', inputBg)}
                  />
                </div>

                <div>
                  <label className={cn('block text-xs font-semibold mb-1', mutedText)}>Passcode (Optional)</label>
                  <input
                    type="text"
                    value={activeBundle.webinar.platformConfig.passcode || ''}
                    onChange={(e) =>
                      updateActiveBundle((b) => ({
                        ...b,
                        webinar: {
                          ...b.webinar,
                          platformConfig: { ...b.webinar.platformConfig, passcode: e.target.value }
                        }
                      }))
                    }
                    className={cn('w-full px-3.5 py-2 rounded-xl border text-xs', inputBg)}
                  />
                </div>

                <div>
                  <label className={cn('block text-xs font-semibold mb-1', mutedText)}>Presenter / Host Name</label>
                  <input
                    type="text"
                    value={activeBundle.webinar.presenterName}
                    onChange={(e) =>
                      updateActiveBundle((b) => ({
                        ...b,
                        webinar: {
                          ...b.webinar,
                          presenterName: e.target.value,
                          platformConfig: { ...b.webinar.platformConfig, hostName: e.target.value },
                          registrationPage: { ...b.webinar.registrationPage, presenterName: e.target.value }
                        }
                      }))
                    }
                    className={cn('w-full px-3.5 py-2 rounded-xl border text-xs', inputBg)}
                  />
                </div>

                <div className="md:col-span-3">
                  <label className={cn('block text-xs font-semibold mb-1', mutedText)}>Joining Instructions</label>
                  <textarea
                    rows={2}
                    value={activeBundle.webinar.platformConfig.joinInstructions}
                    onChange={(e) =>
                      updateActiveBundle((b) => ({
                        ...b,
                        webinar: {
                          ...b.webinar,
                          platformConfig: { ...b.webinar.platformConfig, joinInstructions: e.target.value }
                        }
                      }))
                    }
                    className={cn('w-full px-3.5 py-2 rounded-xl border text-xs', inputBg)}
                  />
                </div>

                <div className={cn('md:col-span-3 p-4 rounded-2xl border space-y-2', subCardBg)}>
                  <div className="text-xs font-semibold">Inbound Attendance Webhook Endpoint</div>
                  <code className="block text-[11px] font-mono text-[#FF9B35] break-all">
                    {`${window.location.origin}/api/webinars/${activeBundle.webinar.id}/webhooks/attendance`}
                  </code>
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      placeholder="Optional webhook secret (x-webinar-secret header)"
                      value={activeBundle.webinar.platformConfig.webhookSecret || ''}
                      onChange={(e) =>
                        updateActiveBundle((b) => ({
                          ...b,
                          webinar: {
                            ...b.webinar,
                            platformConfig: { ...b.webinar.platformConfig, webhookSecret: e.target.value }
                          }
                        }))
                      }
                      className={cn('flex-1 px-3 py-1.5 rounded-lg border text-xs', inputBg)}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ---------- TAB 3: PAGES & FORM ---------- */}
          {activeTab === 'pages' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className={cn('lg:col-span-6 rounded-3xl border p-5 space-y-4', cardBg)}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { id: 'registration', label: 'Registration Page' },
                      { id: 'form', label: 'Form Builder' },
                      { id: 'confirmation', label: 'Confirmation' },
                      { id: 'replay', label: 'Replay / Evergreen' }
                    ].map((st) => (
                      <button
                        key={st.id}
                        onClick={() => setPageSubTab(st.id as any)}
                        className={cn(
                          'px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0',
                          pageSubTab === st.id ? primaryNeutralBtn : cn('border', secondaryBtn)
                        )}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => runAiSectionGenerator('registration_page')}
                    disabled={aiGenerating === 'registration_page'}
                    className="px-3.5 py-1.5 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {aiGenerating === 'registration_page' ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                    <span>AI Copy</span>
                  </button>
                </div>

                {pageSubTab === 'registration' && (
                  <div className="space-y-3 text-xs">
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className={cn('font-semibold block mb-1', mutedText)}>Primary Color</label>
                        <input
                          type="color"
                          value={activeBundle.webinar.brandColors.primary}
                          onChange={(e) =>
                            updateActiveBundle((b) => ({
                              ...b,
                              webinar: { ...b.webinar, brandColors: { ...b.webinar.brandColors, primary: e.target.value } }
                            }))
                          }
                          className={cn('w-full h-9 rounded-lg border cursor-pointer', dividerClass)}
                        />
                      </div>
                      <div>
                        <label className={cn('font-semibold block mb-1', mutedText)}>Secondary</label>
                        <input
                          type="color"
                          value={activeBundle.webinar.brandColors.secondary}
                          onChange={(e) =>
                            updateActiveBundle((b) => ({
                              ...b,
                              webinar: { ...b.webinar, brandColors: { ...b.webinar.brandColors, secondary: e.target.value } }
                            }))
                          }
                          className={cn('w-full h-9 rounded-lg border cursor-pointer', dividerClass)}
                        />
                      </div>
                      <div>
                        <label className={cn('font-semibold block mb-1', mutedText)}>Accent</label>
                        <input
                          type="color"
                          value={activeBundle.webinar.brandColors.accent}
                          onChange={(e) =>
                            updateActiveBundle((b) => ({
                              ...b,
                              webinar: { ...b.webinar, brandColors: { ...b.webinar.brandColors, accent: e.target.value } }
                            }))
                          }
                          className={cn('w-full h-9 rounded-lg border cursor-pointer', dividerClass)}
                        />
                      </div>
                    </div>

                    <div>
                      <label className={cn('font-semibold block mb-1', mutedText)}>Hero Headline</label>
                      <input
                        type="text"
                        value={activeBundle.webinar.registrationPage.heroHeadline}
                        onChange={(e) =>
                          updateActiveBundle((b) => ({
                            ...b,
                            webinar: {
                              ...b.webinar,
                              registrationPage: { ...b.webinar.registrationPage, heroHeadline: e.target.value }
                            }
                          }))
                        }
                        className={cn('w-full px-3 py-2 rounded-xl border font-semibold', inputBg)}
                      />
                    </div>

                    <div>
                      <label className={cn('font-semibold block mb-1', mutedText)}>Hero Description</label>
                      <textarea
                        rows={2}
                        value={activeBundle.webinar.registrationPage.heroDescription}
                        onChange={(e) =>
                          updateActiveBundle((b) => ({
                            ...b,
                            webinar: {
                              ...b.webinar,
                              registrationPage: { ...b.webinar.registrationPage, heroDescription: e.target.value }
                            }
                          }))
                        }
                        className={cn('w-full px-3 py-2 rounded-xl border', inputBg)}
                      />
                    </div>

                    <div>
                      <label className={cn('font-semibold block mb-1', mutedText)}>Presenter Profile Image URL (Optional)</label>
                      <input
                        type="url"
                        placeholder="https://..."
                        value={activeBundle.webinar.registrationPage.presenterImageUrl || ''}
                        onChange={(e) =>
                          updateActiveBundle((b) => ({
                            ...b,
                            webinar: {
                              ...b.webinar,
                              registrationPage: { ...b.webinar.registrationPage, presenterImageUrl: e.target.value }
                            }
                          }))
                        }
                        className={cn('w-full px-3 py-2 rounded-xl border', inputBg)}
                      />
                    </div>

                    <div>
                      <label className={cn('font-semibold block mb-1', mutedText)}>Presenter Bio (Factual)</label>
                      <textarea
                        rows={2}
                        value={activeBundle.webinar.registrationPage.presenterBio}
                        onChange={(e) =>
                          updateActiveBundle((b) => ({
                            ...b,
                            webinar: {
                              ...b.webinar,
                              registrationPage: { ...b.webinar.registrationPage, presenterBio: e.target.value }
                            }
                          }))
                        }
                        className={cn('w-full px-3 py-2 rounded-xl border', inputBg)}
                      />
                    </div>

                    <div>
                      <label className={cn('font-semibold block mb-1', mutedText)}>Section Visibility</label>
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(activeBundle.webinar.registrationPage.visibleSections).map(([k, val]) => (
                          <label key={k} className={cn('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer', subCardBg)}>
                            <input
                              type="checkbox"
                              checked={val}
                              onChange={(e) =>
                                updateActiveBundle((b) => ({
                                  ...b,
                                  webinar: {
                                    ...b.webinar,
                                    registrationPage: {
                                      ...b.webinar.registrationPage,
                                      visibleSections: {
                                        ...b.webinar.registrationPage.visibleSections,
                                        [k]: e.target.checked
                                      }
                                    }
                                  }
                                }))
                              }
                            />
                            <span className="capitalize">{k.replace(/([A-Z])/g, ' $1')}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <div className={cn('p-3 rounded-2xl border space-y-2', subCardBg)}>
                      <div className="flex items-center justify-between">
                        <label className="font-semibold">User-Supplied Social Proof (Off by default)</label>
                        <input
                          type="checkbox"
                          checked={activeBundle.webinar.registrationPage.socialProofEnabled}
                          onChange={(e) =>
                            updateActiveBundle((b) => ({
                              ...b,
                              webinar: {
                                ...b.webinar,
                                registrationPage: {
                                  ...b.webinar.registrationPage,
                                  socialProofEnabled: e.target.checked,
                                  visibleSections: {
                                    ...b.webinar.registrationPage.visibleSections,
                                    socialProof: e.target.checked
                                  }
                                }
                              }
                            }))
                          }
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateActiveBundle((b) => ({
                            ...b,
                            webinar: {
                              ...b.webinar,
                              registrationPage: {
                                ...b.webinar.registrationPage,
                                socialProofEnabled: true,
                                socialProofItems: [
                                  ...(b.webinar.registrationPage.socialProofItems || []),
                                  { quote: '', author: '', role: '' }
                                ]
                              }
                            }
                          }))
                        }
                        className={cn('px-3 py-1 rounded-full border text-[11px] font-semibold cursor-pointer', secondaryBtn)}
                      >
                        + Add Verified Testimonial
                      </button>
                      {(activeBundle.webinar.registrationPage.socialProofItems || []).map((sp, i) => (
                        <div key={i} className={cn('grid grid-cols-2 gap-1.5 p-2 rounded-xl border', cardBg)}>
                          <input
                            placeholder="Verified client quote..."
                            value={sp.quote}
                            onChange={(e) =>
                              updateActiveBundle((b) => {
                                const next = [...b.webinar.registrationPage.socialProofItems];
                                next[i] = { ...next[i], quote: e.target.value };
                                return { ...b, webinar: { ...b.webinar, registrationPage: { ...b.webinar.registrationPage, socialProofItems: next } } };
                              })
                            }
                            className={cn('col-span-2 px-2 py-1 border rounded', inputBg)}
                          />
                          <input
                            placeholder="Client Name"
                            value={sp.author}
                            onChange={(e) =>
                              updateActiveBundle((b) => {
                                const next = [...b.webinar.registrationPage.socialProofItems];
                                next[i] = { ...next[i], author: e.target.value };
                                return { ...b, webinar: { ...b.webinar, registrationPage: { ...b.webinar.registrationPage, socialProofItems: next } } };
                              })
                            }
                            className={cn('px-2 py-1 border rounded', inputBg)}
                          />
                          <input
                            placeholder="Role / Company"
                            value={sp.role || ''}
                            onChange={(e) =>
                              updateActiveBundle((b) => {
                                const next = [...b.webinar.registrationPage.socialProofItems];
                                next[i] = { ...next[i], role: e.target.value };
                                return { ...b, webinar: { ...b.webinar, registrationPage: { ...b.webinar.registrationPage, socialProofItems: next } } };
                              })
                            }
                            className={cn('px-2 py-1 border rounded', inputBg)}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {pageSubTab === 'form' && (
                  <div className="space-y-3 text-xs">
                    <div>
                      <label className={cn('font-semibold block mb-1', mutedText)}>Form Title</label>
                      <input
                        type="text"
                        value={activeBundle.webinar.registrationForm.title}
                        onChange={(e) =>
                          updateActiveBundle((b) => ({
                            ...b,
                            webinar: { ...b.webinar, registrationForm: { ...b.webinar.registrationForm, title: e.target.value } }
                          }))
                        }
                        className={cn('w-full px-3 py-2 rounded-xl border font-semibold', inputBg)}
                      />
                    </div>
                    <div>
                      <label className={cn('font-semibold block mb-1', mutedText)}>Submit CTA Button Text</label>
                      <input
                        type="text"
                        value={activeBundle.webinar.registrationForm.submitButtonText}
                        onChange={(e) =>
                          updateActiveBundle((b) => ({
                            ...b,
                            webinar: { ...b.webinar, registrationForm: { ...b.webinar.registrationForm, submitButtonText: e.target.value } }
                          }))
                        }
                        className={cn('w-full px-3 py-2 rounded-xl border font-semibold', inputBg)}
                      />
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">Registration Fields</span>
                        <button
                          onClick={() =>
                            updateActiveBundle((b) => {
                              const nextField: WebinarFormField = {
                                id: `wf_custom_${Date.now().toString(36)}`,
                                name: `custom_${b.webinar.registrationForm.fields.length + 1}`,
                                label: 'Primary Challenge / Goal',
                                type: 'text',
                                placeholder: 'Share briefly...',
                                required: false
                              };
                              return {
                                ...b,
                                webinar: {
                                  ...b.webinar,
                                  registrationForm: {
                                    ...b.webinar.registrationForm,
                                    fields: [...b.webinar.registrationForm.fields, nextField]
                                  }
                                }
                              };
                            })
                          }
                          className={cn('px-3 py-1 rounded-full font-semibold cursor-pointer', primaryNeutralBtn)}
                        >
                          + Add Custom Question
                        </button>
                      </div>
                      {activeBundle.webinar.registrationForm.fields.map((f, idx) => (
                        <div key={f.id} className={cn('p-2.5 rounded-xl border flex items-center gap-2', subCardBg)}>
                          <input
                            value={f.label}
                            onChange={(e) =>
                              updateActiveBundle((b) => {
                                const fields = [...b.webinar.registrationForm.fields];
                                fields[idx] = { ...fields[idx], label: e.target.value };
                                return { ...b, webinar: { ...b.webinar, registrationForm: { ...b.webinar.registrationForm, fields } } };
                              })
                            }
                            className={cn('flex-1 px-2 py-1 rounded border', inputBg)}
                          />
                          <select
                            value={f.type}
                            onChange={(e) =>
                              updateActiveBundle((b) => {
                                const fields = [...b.webinar.registrationForm.fields];
                                fields[idx] = { ...fields[idx], type: e.target.value as any };
                                return { ...b, webinar: { ...b.webinar, registrationForm: { ...b.webinar.registrationForm, fields } } };
                              })
                            }
                            className={cn('px-2 py-1 rounded border', inputBg)}
                          >
                            <option value="text">Text</option>
                            <option value="email">Email</option>
                            <option value="tel">Phone</option>
                            <option value="textarea">Long Text</option>
                            <option value="select">Select</option>
                          </select>
                          <label className="flex items-center gap-1">
                            <input
                              type="checkbox"
                              checked={f.required}
                              onChange={(e) =>
                                updateActiveBundle((b) => {
                                  const fields = [...b.webinar.registrationForm.fields];
                                  fields[idx] = { ...fields[idx], required: e.target.checked };
                                  return { ...b, webinar: { ...b.webinar, registrationForm: { ...b.webinar.registrationForm, fields } } };
                                })
                              }
                            />
                            <span>Req</span>
                          </label>
                          {idx >= 2 && (
                            <button
                              onClick={() =>
                                updateActiveBundle((b) => ({
                                  ...b,
                                  webinar: {
                                    ...b.webinar,
                                    registrationForm: {
                                      ...b.webinar.registrationForm,
                                      fields: b.webinar.registrationForm.fields.filter((_, i) => i !== idx)
                                    }
                                  }
                                }))
                              }
                              className="text-red-500 cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {pageSubTab === 'confirmation' && (
                  <div className="space-y-3 text-xs">
                    <div>
                      <label className={cn('font-semibold block mb-1', mutedText)}>Confirmation Headline</label>
                      <input
                        value={activeBundle.webinar.confirmationPage.successHeadline}
                        onChange={(e) =>
                          updateActiveBundle((b) => ({
                            ...b,
                            webinar: {
                              ...b.webinar,
                              confirmationPage: { ...b.webinar.confirmationPage, successHeadline: e.target.value }
                            }
                          }))
                        }
                        className={cn('w-full px-3 py-2 rounded-xl border font-semibold', inputBg)}
                      />
                    </div>
                    <div>
                      <label className={cn('font-semibold block mb-1', mutedText)}>Subheadline & Calendar Note</label>
                      <textarea
                        rows={2}
                        value={activeBundle.webinar.confirmationPage.successSubheadline}
                        onChange={(e) =>
                          updateActiveBundle((b) => ({
                            ...b,
                            webinar: {
                              ...b.webinar,
                              confirmationPage: { ...b.webinar.confirmationPage, successSubheadline: e.target.value }
                            }
                          }))
                        }
                        className={cn('w-full px-3 py-2 rounded-xl border', inputBg)}
                      />
                    </div>
                    <div className="flex gap-4">
                      <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={activeBundle.webinar.confirmationPage.showCountdown}
                          onChange={(e) =>
                            updateActiveBundle((b) => ({
                              ...b,
                              webinar: {
                                ...b.webinar,
                                confirmationPage: { ...b.webinar.confirmationPage, showCountdown: e.target.checked }
                              }
                            }))
                          }
                        />
                        <span>Show Live Countdown</span>
                      </label>
                      <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={activeBundle.webinar.confirmationPage.showSocialShare}
                          onChange={(e) =>
                            updateActiveBundle((b) => ({
                              ...b,
                              webinar: {
                                ...b.webinar,
                                confirmationPage: { ...b.webinar.confirmationPage, showSocialShare: e.target.checked }
                              }
                            }))
                          }
                        />
                        <span>Show Social Share</span>
                      </label>
                    </div>
                  </div>
                )}

                {pageSubTab === 'replay' && (
                  <div className="space-y-3 text-xs">
                    <div className="flex flex-wrap gap-4">
                      <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={activeBundle.webinar.replayPage.enabled}
                          onChange={(e) =>
                            updateActiveBundle((b) => ({
                              ...b,
                              webinar: { ...b.webinar, replayPage: { ...b.webinar.replayPage, enabled: e.target.checked } }
                            }))
                          }
                        />
                        <span>Enable Replay Page</span>
                      </label>
                      <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={activeBundle.webinar.replayPage.requireRegistrationForReplay}
                          onChange={(e) =>
                            updateActiveBundle((b) => ({
                              ...b,
                              webinar: {
                                ...b.webinar,
                                replayPage: { ...b.webinar.replayPage, requireRegistrationForReplay: e.target.checked }
                              }
                            }))
                          }
                        />
                        <span>Gate Replay Behind Registration</span>
                      </label>
                    </div>
                    <div>
                      <label className={cn('font-semibold block mb-1', mutedText)}>Recording Video URL (YouTube, Vimeo, MP4)</label>
                      <input
                        type="url"
                        placeholder="https://vimeo.com/..."
                        value={activeBundle.webinar.replayPage.recordingUrl}
                        onChange={(e) =>
                          updateActiveBundle((b) => ({
                            ...b,
                            webinar: { ...b.webinar, replayPage: { ...b.webinar.replayPage, recordingUrl: e.target.value } }
                          }))
                        }
                        className={cn('w-full px-3 py-2 rounded-xl border', inputBg)}
                      />
                    </div>
                    <div>
                      <label className={cn('font-semibold block mb-1', mutedText)}>Honest Pre-Recorded Disclosure Label</label>
                      <input
                        value={activeBundle.webinar.replayPage.isPreRecordedNotice}
                        onChange={(e) =>
                          updateActiveBundle((b) => ({
                            ...b,
                            webinar: {
                              ...b.webinar,
                              replayPage: { ...b.webinar.replayPage, isPreRecordedNotice: e.target.value }
                            }
                          }))
                        }
                        className={cn('w-full px-3 py-2 rounded-xl border', inputBg)}
                      />
                    </div>
                    <div className={cn('p-3 rounded-xl border flex items-center justify-between', subCardBg)}>
                      <span className="font-mono text-[11px] truncate">/w/{activeBundle.webinar.slug}/replay</span>
                      <a
                        href={`/w/${activeBundle.webinar.slug}/replay?preview=true`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#FF9B35] font-semibold flex items-center gap-1 shrink-0"
                      >
                        <ExternalLink size={12} />
                        <span>Open Replay</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Column: Live Desktop / Mobile Preview */}
              <div className={cn('lg:col-span-6 rounded-3xl border p-5 space-y-4', cardBg)}>
                <div className="flex items-center justify-between">
                  <div className="text-xs font-semibold">Live Responsive Preview</div>
                  <div className={cn('flex items-center gap-1 p-1 rounded-full border', subCardBg)}>
                    <button
                      onClick={() => setPreviewDevice('desktop')}
                      className={cn(
                        'p-1.5 rounded-full cursor-pointer transition-colors',
                        previewDevice === 'desktop' ? primaryNeutralBtn : mutedText
                      )}
                    >
                      <Monitor size={14} />
                    </button>
                    <button
                      onClick={() => setPreviewDevice('mobile')}
                      className={cn(
                        'p-1.5 rounded-full cursor-pointer transition-colors',
                        previewDevice === 'mobile' ? primaryNeutralBtn : mutedText
                      )}
                    >
                      <Smartphone size={14} />
                    </button>
                  </div>
                </div>

                <div
                  className={cn(
                    'mx-auto rounded-2xl border overflow-hidden transition-all',
                    isDark ? 'border-zinc-800 bg-zinc-950' : 'border-[#E8E4DC] bg-[#F2EFE9]',
                    previewDevice === 'mobile' ? 'max-w-[360px]' : 'w-full'
                  )}
                >
                  <div className="p-5 bg-white text-[#17191D] space-y-4">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-black" style={{ color: activeBundle.webinar.brandColors.secondary }}>
                        {activeBundle.webinar.businessName}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-full font-bold"
                        style={{
                          backgroundColor: `${activeBundle.webinar.brandColors.primary}15`,
                          color: activeBundle.webinar.brandColors.primary
                        }}
                      >
                        {activeBundle.webinar.registrationPage.badgeText}
                      </span>
                    </div>

                    {pageSubTab === 'confirmation' ? (
                      <div className="space-y-3 p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200">
                        <div className="text-sm font-black text-emerald-900">
                          {activeBundle.webinar.confirmationPage.successHeadline}
                        </div>
                        <p className="text-xs text-emerald-800">
                          {activeBundle.webinar.confirmationPage.successSubheadline}
                        </p>
                        <div className="flex gap-2">
                          <span className="px-2.5 py-1 rounded bg-zinc-900 text-white text-[10px] font-bold">Download .ICS</span>
                          <span className="px-2.5 py-1 rounded bg-white border border-zinc-200 text-[10px] font-bold">Google Calendar</span>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <h4 className="text-lg font-black text-zinc-900 leading-snug">
                          {activeBundle.webinar.registrationPage.heroHeadline}
                        </h4>
                        <p className="text-xs text-zinc-600">{activeBundle.webinar.registrationPage.heroDescription}</p>
                        <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2">
                          <div className="text-[11px] font-black text-zinc-800">{activeBundle.webinar.registrationForm.title}</div>
                          {activeBundle.webinar.registrationForm.fields.slice(0, 3).map((f) => (
                            <div key={f.id} className="px-2.5 py-1.5 rounded-lg bg-white border border-zinc-200 text-[11px] text-zinc-400">
                              {f.label}
                            </div>
                          ))}
                          <div
                            className="py-2 rounded-lg text-center text-white text-xs font-black"
                            style={{ backgroundColor: activeBundle.webinar.brandColors.primary }}
                          >
                            {activeBundle.webinar.registrationForm.submitButtonText}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ---------- TAB 4: AI PRESENTATION & CONTENT GENERATOR ---------- */}
          {activeTab === 'presentation' && (
            <div className={cn('rounded-3xl border p-6 space-y-5', cardBg)}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold tracking-tight">13-Section Webinar Presentation Deck</h3>
                  <p className={cn('text-xs mt-0.5', mutedText)}>
                    Structured teaching script, slide bullets, presenter notes, section reordering, and Markdown/HTML slide export.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => runAiSectionGenerator('presentation')}
                    disabled={aiGenerating === 'presentation'}
                    className="px-4 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {aiGenerating === 'presentation' ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                    <span>Generate Full Deck with AI</span>
                  </button>
                  <a
                    href={`/api/webinars/${activeBundle.webinar.id}/presentation/export?format=md`}
                    className={cn('px-3.5 py-2 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0', secondaryBtn)}
                  >
                    <Download size={13} />
                    <span>Export Markdown</span>
                  </a>
                  <a
                    href={`/api/webinars/${activeBundle.webinar.id}/presentation/export?format=html`}
                    className={cn('px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0', primaryNeutralBtn)}
                  >
                    <Download size={13} />
                    <span>Export Slide Deck HTML</span>
                  </a>
                </div>
              </div>

              <div className="space-y-3">
                {activeBundle.presentation.sections.map((sec, idx) => (
                  <div key={sec.id} className={cn('p-4 rounded-2xl border space-y-3', subCardBg)}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-bold text-[#FF9B35]">
                          {sec.label}
                        </span>
                        <span aria-hidden="true" className={mutedText}>·</span>
                        <span className={cn('font-medium tabular-nums', mutedText)}>{sec.durationMin} min</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          disabled={idx === 0}
                          onClick={() =>
                            updateActiveBundle((b) => {
                              const arr = [...b.presentation.sections];
                              [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
                              return { ...b, presentation: { ...b.presentation, sections: arr } };
                            })
                          }
                          className={cn('p-1.5 rounded-full border disabled:opacity-30 cursor-pointer', secondaryBtn)}
                        >
                          <ArrowUp size={12} />
                        </button>
                        <button
                          disabled={idx === activeBundle.presentation.sections.length - 1}
                          onClick={() =>
                            updateActiveBundle((b) => {
                              const arr = [...b.presentation.sections];
                              [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
                              return { ...b, presentation: { ...b.presentation, sections: arr } };
                            })
                          }
                          className={cn('p-1.5 rounded-full border disabled:opacity-30 cursor-pointer', secondaryBtn)}
                        >
                          <ArrowDown size={12} />
                        </button>
                        <button
                          onClick={() => handleRegenerateSingleSlide(idx)}
                          disabled={aiGenerating === `slide_${idx}`}
                          className={cn('px-3 py-1 rounded-full border text-[11px] font-semibold flex items-center gap-1 cursor-pointer', secondaryBtn)}
                        >
                          {aiGenerating === `slide_${idx}` ? <Loader2 size={11} className="animate-spin" /> : <RefreshCw size={11} />}
                          <span>Regenerate</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <input
                        value={sec.slideHeadline}
                        onChange={(e) =>
                          updateActiveBundle((b) => {
                            const arr = [...b.presentation.sections];
                            arr[idx] = { ...arr[idx], slideHeadline: e.target.value };
                            return { ...b, presentation: { ...b.presentation, sections: arr } };
                          })
                        }
                        className={cn('px-3 py-2 rounded-xl border font-semibold', inputBg)}
                      />
                      <textarea
                        rows={2}
                        value={sec.teachingScript}
                        onChange={(e) =>
                          updateActiveBundle((b) => {
                            const arr = [...b.presentation.sections];
                            arr[idx] = { ...arr[idx], teachingScript: e.target.value };
                            return { ...b, presentation: { ...b.presentation, sections: arr } };
                          })
                        }
                        className={cn('px-3 py-2 rounded-xl border', inputBg)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ---------- TAB 5: EMAIL REMINDERS & POST-WEBINAR FOLLOW-UP ---------- */}
          {activeTab === 'emails' && (
            <div className="space-y-5">
              {/* Real Email Provider Config Box */}
              <div className={cn('rounded-3xl border p-6 space-y-4', cardBg)}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold tracking-tight">Real Email Provider Connection</h3>
                    <p className={cn('text-xs mt-0.5', mutedText)}>
                      Status:{' '}
                      <strong className={emailStatus?.configured ? 'text-emerald-600' : 'text-[#FF9B35]'}>
                        {emailStatus?.configured
                          ? `Connected (${emailStatus.provider}: ${emailStatus.fromEmail})`
                          : 'Not Configured — Emails will NOT be faked until SMTP or RESEND_API_KEY is connected'}
                      </strong>
                    </p>
                  </div>
                  <button
                    onClick={() => runAiSectionGenerator('emails')}
                    disabled={aiGenerating === 'emails'}
                    className="px-4 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {aiGenerating === 'emails' ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                    <span>Generate All Emails with AI</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-6 gap-2 text-xs">
                  <input
                    placeholder="SMTP Host"
                    value={smtpForm.host}
                    onChange={(e) => setSmtpForm({ ...smtpForm, host: e.target.value })}
                    className={cn('px-3 py-2 rounded-xl border', inputBg)}
                  />
                  <input
                    type="number"
                    placeholder="Port"
                    value={smtpForm.port}
                    onChange={(e) => setSmtpForm({ ...smtpForm, port: Number(e.target.value) })}
                    className={cn('px-3 py-2 rounded-xl border tabular-nums', inputBg)}
                  />
                  <input
                    placeholder="SMTP User / Email"
                    value={smtpForm.user}
                    onChange={(e) => setSmtpForm({ ...smtpForm, user: e.target.value })}
                    className={cn('px-3 py-2 rounded-xl border', inputBg)}
                  />
                  <input
                    type="password"
                    placeholder="App Password"
                    value={smtpForm.pass}
                    onChange={(e) => setSmtpForm({ ...smtpForm, pass: e.target.value })}
                    className={cn('px-3 py-2 rounded-xl border', inputBg)}
                  />
                  <button
                    onClick={async () => {
                      const saved = await saveSmtpProviderConfigApi({ userId: effectiveUserId, ...smtpForm });
                      setEmailStatus(saved.status);
                      toast.success('SMTP settings saved.');
                    }}
                    className={cn('px-3 py-2 rounded-full font-semibold cursor-pointer transition-colors', primaryNeutralBtn)}
                  >
                    Save SMTP
                  </button>
                  <button
                    onClick={async () => {
                      const ver = await verifySmtpConnectionApi({ userId: effectiveUserId, ...smtpForm });
                      if (ver.success) toast.success(ver.message);
                      else toast.error(ver.message);
                    }}
                    className={cn('px-3 py-2 rounded-full border font-semibold cursor-pointer transition-colors', secondaryBtn)}
                  >
                    Verify SMTP
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    type="email"
                    placeholder="Recipient for live test email..."
                    value={testEmailTo}
                    onChange={(e) => setTestEmailTo(e.target.value)}
                    className={cn('px-3 py-2 rounded-xl border text-xs w-64', inputBg)}
                  />
                  <button
                    onClick={async () => {
                      const r = await sendTestWebinarEmailApi({
                        webinarId: activeBundle.webinar.id,
                        to: testEmailTo,
                        subject: `[Test] ${activeBundle.webinar.title}`,
                        body: activeBundle.webinar.reminderEmails[0]?.body || 'Test email'
                      });
                      if (r.success) toast.success(`Test email delivered via ${r.provider}`);
                      else toast.error(r.error || 'Test email failed.');
                      handleRefreshState();
                    }}
                    className="px-4 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Send size={12} />
                    <span>Send Test Email</span>
                  </button>
                </div>
              </div>

              {/* Reminder Sequence (Emails 1-5) */}
              <div className={cn('rounded-3xl border p-6 space-y-4', cardBg)}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-base font-bold tracking-tight">Automated Pre-Webinar Reminders (Emails 1–5)</h3>
                  <button
                    onClick={async () => {
                      setDispatchingEmail('due');
                      try {
                        const r = await dispatchWebinarRemindersApi({ webinarId: activeBundle.webinar.id, onlyDue: true });
                        toast.info(`Due reminder check: ${r.sentCount} sent, ${r.failedCount} failed/unconfigured, ${r.skippedCount} skipped.`);
                        await handleRefreshState();
                      } finally {
                        setDispatchingEmail(null);
                      }
                    }}
                    className={cn('px-4 py-2 rounded-full text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0', primaryNeutralBtn)}
                  >
                    {dispatchingEmail === 'due' ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                    <span>Execute Due Reminders Now</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {activeBundle.webinar.reminderEmails.map((step, idx) => (
                    <div key={step.id} className={cn('p-4 rounded-2xl border space-y-2.5 text-xs', subCardBg)}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="checkbox"
                            checked={step.enabled}
                            onChange={(e) =>
                              updateActiveBundle((b) => {
                                const arr = [...b.webinar.reminderEmails];
                                arr[idx] = { ...arr[idx], enabled: e.target.checked };
                                return { ...b, webinar: { ...b.webinar, reminderEmails: arr } };
                              })
                            }
                          />
                          <span className="font-bold">{step.label}</span>
                          <span aria-hidden="true" className={mutedText}>·</span>
                          <span className={cn('text-[11px] font-medium', mutedText)}>
                            {step.timingLabel}
                          </span>
                        </div>
                        <button
                          onClick={async () => {
                            await handleSaveActive();
                            const r = await dispatchWebinarRemindersApi({
                              webinarId: activeBundle.webinar.id,
                              stepKey: step.key,
                              onlyDue: false
                            });
                            toast.info(`Sent: ${r.sentCount}, Unsent/Failed: ${r.failedCount}, Skipped: ${r.skippedCount}`);
                            await handleRefreshState();
                          }}
                          className={cn('px-3 py-1 rounded-full border text-[11px] font-semibold cursor-pointer transition-colors', secondaryBtn)}
                        >
                          Send Step Now
                        </button>
                      </div>
                      <input
                        value={step.subject}
                        onChange={(e) =>
                          updateActiveBundle((b) => {
                            const arr = [...b.webinar.reminderEmails];
                            arr[idx] = { ...arr[idx], subject: e.target.value };
                            return { ...b, webinar: { ...b.webinar, reminderEmails: arr } };
                          })
                        }
                        className={cn('w-full px-3 py-1.5 rounded-xl border font-semibold', inputBg)}
                      />
                      <textarea
                        rows={3}
                        value={step.body}
                        onChange={(e) =>
                          updateActiveBundle((b) => {
                            const arr = [...b.webinar.reminderEmails];
                            arr[idx] = { ...arr[idx], body: e.target.value };
                            return { ...b, webinar: { ...b.webinar, reminderEmails: arr } };
                          })
                        }
                        className={cn('w-full px-3 py-1.5 rounded-xl border', inputBg)}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Post-Webinar Follow-Up Automation (Groups A-D) */}
              <div className={cn('rounded-3xl border p-6 space-y-4', cardBg)}>
                <h3 className="text-base font-bold tracking-tight">Post-Webinar Audience Follow-Up (Groups A, B, C & D)</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activeBundle.webinar.followUpGroups.map((grp, idx) => (
                    <div key={grp.id} className={cn('p-4 rounded-2xl border space-y-2.5 text-xs', subCardBg)}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold">{grp.title}</div>
                          <div className={cn('text-[11px]', mutedText)}>{grp.segmentDescription}</div>
                        </div>
                        <button
                          onClick={async () => {
                            await handleSaveActive();
                            const r = await dispatchFollowUpGroupApi({
                              webinarId: activeBundle.webinar.id,
                              groupKey: grp.groupKey as FollowUpGroupKey
                            });
                            toast.info(`Segment "${grp.title}": targeted ${r.targetedCount}, sent ${r.sentCount}, failed/unconfigured ${r.failedCount}.`);
                            await handleRefreshState();
                          }}
                          className={cn('shrink-0 px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer transition-colors', primaryNeutralBtn)}
                        >
                          Dispatch Segment
                        </button>
                      </div>
                      <input
                        value={grp.subject}
                        onChange={(e) =>
                          updateActiveBundle((b) => {
                            const arr = [...b.webinar.followUpGroups];
                            arr[idx] = { ...arr[idx], subject: e.target.value };
                            return { ...b, webinar: { ...b.webinar, followUpGroups: arr } };
                          })
                        }
                        className={cn('w-full px-3 py-1.5 rounded-xl border font-semibold', inputBg)}
                      />
                      <textarea
                        rows={3}
                        value={grp.body}
                        onChange={(e) =>
                          updateActiveBundle((b) => {
                            const arr = [...b.webinar.followUpGroups];
                            arr[idx] = { ...arr[idx], body: e.target.value };
                            return { ...b, webinar: { ...b.webinar, followUpGroups: arr } };
                          })
                        }
                        className={cn('w-full px-3 py-1.5 rounded-xl border', inputBg)}
                      />
                    </div>
                  ))}
                </div>

                {emailLogs.length > 0 && (
                  <div className={cn('pt-3 border-t space-y-2', dividerClass)}>
                    <div className="text-xs font-semibold">Recent Email Delivery Logs ({emailLogs.length})</div>
                    <div className="max-h-44 overflow-y-auto space-y-1 text-[11px]">
                      {emailLogs.slice(0, 12).map((log, i) => (
                        <div key={log.id || i} className={cn('px-3 py-1.5 rounded-lg border flex items-center justify-between', subCardBg)}>
                          <span className="truncate font-medium">{log.to} — {log.subject}</span>
                          <span className={cn('font-semibold uppercase', log.status === 'sent' ? 'text-emerald-600' : 'text-[#FF9B35]')}>
                            {log.status} ({log.provider})
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ---------- TAB 6: CRM & AUTOMATION WORKFLOWS ---------- */}
          {activeTab === 'automations' && (
            <div className={cn('rounded-3xl border p-6 space-y-5', cardBg)}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold tracking-tight">Visual Automation Workflows & CRM Tagging</h3>
                  <p className={cn('text-xs mt-0.5', mutedText)}>
                    All rules sync directly with NovaContentAI’s Business Automation and CRM Deal Pipeline.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {onNavigateTab && (
                    <>
                      <button
                        onClick={() => onNavigateTab('crm')}
                        className={cn('px-3.5 py-2 rounded-full border text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0', secondaryBtn)}
                      >
                        Open CRM Deals
                      </button>
                      <button
                        onClick={() => onNavigateTab('automation')}
                        className={cn('px-3.5 py-2 rounded-full border text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0', secondaryBtn)}
                      >
                        Open Automation Hub
                      </button>
                    </>
                  )}
                  <button
                    onClick={() =>
                      updateActiveBundle((b) => ({
                        ...b,
                        webinar: {
                          ...b.webinar,
                          automations: [
                            ...b.webinar.automations,
                            {
                              id: `wa_${Date.now().toString(36)}`,
                              name: 'Custom Webinar Workflow Rule',
                              trigger: 'attendance_recorded',
                              action: 'add_contact_tag',
                              actionDetail: 'Apply tag "Webinar Engaged"',
                              enabled: true,
                              executionsCount: 0
                            }
                          ]
                        }
                      }))
                    }
                    className={cn('px-4 py-2 rounded-full text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0', primaryNeutralBtn)}
                  >
                    <Plus size={13} />
                    <span>Add Automation Rule</span>
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {activeBundle.webinar.automations.map((rule, idx) => (
                  <div key={rule.id} className={cn('p-4 rounded-2xl border grid grid-cols-1 md:grid-cols-12 gap-3 items-center text-xs', subCardBg)}>
                    <div className="md:col-span-3 flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={rule.enabled}
                        onChange={(e) =>
                          updateActiveBundle((b) => {
                            const arr = [...b.webinar.automations];
                            arr[idx] = { ...arr[idx], enabled: e.target.checked };
                            return { ...b, webinar: { ...b.webinar, automations: arr } };
                          })
                        }
                      />
                      <input
                        value={rule.name}
                        onChange={(e) =>
                          updateActiveBundle((b) => {
                            const arr = [...b.webinar.automations];
                            arr[idx] = { ...arr[idx], name: e.target.value };
                            return { ...b, webinar: { ...b.webinar, automations: arr } };
                          })
                        }
                        className={cn('w-full px-2.5 py-1.5 rounded-lg border font-semibold', inputBg)}
                      />
                    </div>
                    <select
                      value={rule.trigger}
                      onChange={(e) =>
                        updateActiveBundle((b) => {
                          const arr = [...b.webinar.automations];
                          arr[idx] = { ...arr[idx], trigger: e.target.value as any };
                          return { ...b, webinar: { ...b.webinar, automations: arr } };
                        })
                      }
                      className={cn('md:col-span-3 px-2.5 py-1.5 rounded-lg border', inputBg)}
                    >
                      {AUTOMATION_TRIGGERS.map((tr) => (
                        <option key={tr.value} value={tr.value}>{tr.label}</option>
                      ))}
                    </select>
                    <select
                      value={rule.action}
                      onChange={(e) =>
                        updateActiveBundle((b) => {
                          const arr = [...b.webinar.automations];
                          arr[idx] = { ...arr[idx], action: e.target.value as any };
                          return { ...b, webinar: { ...b.webinar, automations: arr } };
                        })
                      }
                      className={cn('md:col-span-3 px-2.5 py-1.5 rounded-lg border', inputBg)}
                    >
                      {AUTOMATION_ACTIONS.map((ac) => (
                        <option key={ac.value} value={ac.value}>{ac.label}</option>
                      ))}
                    </select>
                    <div className="md:col-span-3 flex items-center justify-between gap-2">
                      <span className={cn('font-mono tabular-nums text-[11px] font-semibold', mutedText)}>
                        {rule.executionsCount} runs
                      </span>
                      <button
                        onClick={() =>
                          updateActiveBundle((b) => ({
                            ...b,
                            webinar: {
                              ...b.webinar,
                              automations: b.webinar.automations.filter((_, i) => i !== idx)
                            }
                          }))
                        }
                        className="text-red-500 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ---------- TAB 7: REGISTRATIONS, ATTENDANCE CSV & SALES OFFER ---------- */}
          {activeTab === 'registrations' && (
            <div className="space-y-5">
              {/* Registrations Management */}
              <div className={cn('rounded-3xl border p-6 space-y-4', cardBg)}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold tracking-tight">
                      Registrations & Attendance Tracking ({activeBundle.registrations.length})
                    </h3>
                    <p className={cn('text-xs mt-0.5', mutedText)}>
                      Search, filter, update attendance, or import attendee CSV from Zoom / Meet / Teams.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => setCsvImportOpen((v) => !v)}
                      className={cn('px-4 py-2 rounded-full text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0', primaryNeutralBtn)}
                    >
                      <Upload size={13} />
                      <span>Import Attendance CSV</span>
                    </button>
                    <button
                      onClick={exportRegistrationsCsv}
                      className={cn('px-4 py-2 rounded-full border text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0', secondaryBtn)}
                    >
                      <Download size={13} />
                      <span>Export CSV</span>
                    </button>
                    <button
                      onClick={() => handleRefreshState()}
                      className={cn('p-2 rounded-full border cursor-pointer transition-colors', secondaryBtn)}
                    >
                      <RefreshCw size={14} />
                    </button>
                  </div>
                </div>

                {csvImportOpen && (
                  <div className={cn('p-4 rounded-2xl border space-y-3 text-xs', isDark ? 'bg-[#FF9B35]/10 border-[#FF9B35]/30' : 'bg-[#FFF5EC] border-[#FF9B35]/30')}>
                    <div className="font-semibold">
                      Paste Attendance CSV (`email,join_time,leave_time,duration_min`). Unmatched registrants still registered are marked `did_not_attend`.
                    </div>
                    <textarea
                      rows={4}
                      placeholder={'email,join_time,leave_time,duration_min\nalex@company.com,14:00,14:48,48'}
                      value={csvImportText}
                      onChange={(e) => setCsvImportText(e.target.value)}
                      className={cn('w-full px-3 py-2 rounded-xl border font-mono text-xs', inputBg)}
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={async () => {
                          const r = await importAttendanceCsvApi({
                            webinarId: activeBundle.webinar.id,
                            webinarTitle: activeBundle.webinar.title,
                            csvText: csvImportText
                          });
                          if (r.success) {
                            toast.success(`Imported ${r.matchedCount} attendees (${r.noShowMarkedCount} marked no-show).`);
                            setCsvImportOpen(false);
                            setCsvImportText('');
                            await handleRefreshState();
                          } else {
                            toast.error(r.error || 'CSV import failed.');
                          }
                        }}
                        className={cn('px-4 py-2 rounded-full font-semibold cursor-pointer transition-colors', primaryNeutralBtn)}
                      >
                        Process Attendance CSV
                      </button>
                      <button onClick={() => setCsvImportOpen(false)} className={cn('px-4 py-2 rounded-full border font-semibold cursor-pointer transition-colors', secondaryBtn)}>
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search size={14} className={cn('absolute left-3.5 top-2.5', mutedText)} />
                    <input
                      placeholder="Search registrant name, email, company..."
                      value={regSearch}
                      onChange={(e) => setRegSearch(e.target.value)}
                      className={cn('w-full pl-9 pr-3 py-2 rounded-full border', inputBg)}
                    />
                  </div>
                  <select
                    value={regStatusFilter}
                    onChange={(e) => setRegStatusFilter(e.target.value)}
                    className={cn('px-3.5 py-2 rounded-full border font-semibold', inputBg)}
                  >
                    <option value="all">All Attendance</option>
                    <option value="registered">Registered</option>
                    <option value="attended">Attended</option>
                    <option value="did_not_attend">Did Not Attend</option>
                    <option value="watched_recording">Watched Recording</option>
                    <option value="converted">Converted</option>
                  </select>
                  <select
                    value={regTagFilter}
                    onChange={(e) => setRegTagFilter(e.target.value)}
                    className={cn('px-3.5 py-2 rounded-full border font-semibold', inputBg)}
                  >
                    <option value="all">All Tags</option>
                    <option value="Webinar Registrant">Webinar Registrant</option>
                    <option value="Webinar Attendee">Webinar Attendee</option>
                    <option value="Webinar No-show">Webinar No-show</option>
                    <option value="Webinar Engaged">Webinar Engaged</option>
                    <option value="Webinar Customer">Webinar Customer</option>
                  </select>
                  <select
                    value={regSort}
                    onChange={(e) => setRegSort(e.target.value as any)}
                    className={cn('px-3.5 py-2 rounded-full border font-semibold', inputBg)}
                  >
                    <option value="newest">Newest First</option>
                    <option value="oldest">Oldest First</option>
                    <option value="name">Name (A-Z)</option>
                  </select>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className={cn('border-b text-[11px]', dividerClass, mutedText)}>
                        <th className="py-2 pr-3 font-semibold">Registrant</th>
                        <th className="py-2 pr-3 font-semibold">Source & TZ</th>
                        <th className="py-2 pr-3 font-semibold">Attendance</th>
                        <th className="py-2 pr-3 font-semibold">Tags</th>
                        <th className="py-2 pr-3 font-semibold">Value</th>
                        <th className="py-2 font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className={cn('divide-y', isDark ? 'divide-zinc-800' : 'divide-[#E8E4DC]')}>
                      {filteredRegistrations.map((reg) => (
                        <tr key={reg.id} className={isDark ? 'hover:bg-zinc-800/50' : 'hover:bg-[#F8F7F4]'}>
                          <td className="py-2.5 pr-3">
                            <div className="font-semibold">{reg.firstName} {reg.lastName}</div>
                            <div className={mutedText}>{reg.email}</div>
                          </td>
                          <td className={cn('py-2.5 pr-3', mutedText)}>
                            <div>{reg.utmSource || 'direct'}</div>
                            <div className="text-[10px]">{reg.timezone}</div>
                          </td>
                          <td className="py-2.5 pr-3">
                            <select
                              value={reg.attendanceStatus}
                              onChange={async (e) => {
                                await updateRegistrantAttendanceApi({
                                  webinarId: activeBundle.webinar.id,
                                  webinarTitle: activeBundle.webinar.title,
                                  registrationId: reg.id,
                                  attendanceStatus: e.target.value as WebinarAttendanceStatus,
                                  durationMin: e.target.value === 'attended' ? (reg.attendanceDurationMin || 30) : 0
                                });
                                await handleRefreshState();
                                toast.success('Attendance status updated & synced to CRM.');
                              }}
                              className={cn('px-2.5 py-1 rounded-lg border font-semibold', inputBg)}
                            >
                              <option value="registered">Registered</option>
                              <option value="attended">Attended</option>
                              <option value="did_not_attend">Did Not Attend</option>
                              <option value="watched_recording">Watched Recording</option>
                              <option value="converted">Converted</option>
                            </select>
                          </td>
                          <td className="py-2.5 pr-3">
                            <div className={cn('text-[11px] font-medium', mutedText)}>
                              {(reg.leadTags || []).join(' · ')}
                            </div>
                          </td>
                          <td className="py-2.5 pr-3 font-mono tabular-nums font-semibold text-emerald-600">
                            ${reg.conversionValue || 0}
                          </td>
                          <td className="py-2.5">
                            <button
                              onClick={() => setSelectedReg(reg)}
                              className="text-[#FF9B35] font-semibold hover:underline cursor-pointer"
                            >
                              Details
                            </button>
                          </td>
                        </tr>
                      ))}
                      {filteredRegistrations.length === 0 && (
                        <tr>
                          <td colSpan={6} className={cn('py-8 text-center', mutedText)}>
                            No registrations recorded yet. Share `/w/${activeBundle.webinar.slug}` to capture live signups.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Sales Offer Configuration + Verified Conversion Recorder */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className={cn('rounded-3xl border p-6 space-y-3 text-xs', cardBg)}>
                  <h3 className="text-base font-bold tracking-tight">Webinar Sales Offer Configuration</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={cn('font-semibold block mb-1', mutedText)}>Offer Destination Type</label>
                      <select
                        value={activeBundle.webinar.salesOffer.destinationType}
                        onChange={(e) =>
                          updateActiveBundle((b) => ({
                            ...b,
                            webinar: {
                              ...b.webinar,
                              salesOffer: { ...b.webinar.salesOffer, destinationType: e.target.value as any }
                            }
                          }))
                        }
                        className={cn('w-full px-3 py-2 rounded-xl border font-semibold', inputBg)}
                      >
                        {OFFER_DESTINATIONS.map((od) => (
                          <option key={od.value} value={od.value}>{od.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={cn('font-semibold block mb-1', mutedText)}>Price Display ($)</label>
                      <input
                        value={activeBundle.webinar.salesOffer.priceDisplay}
                        onChange={(e) =>
                          updateActiveBundle((b) => ({
                            ...b,
                            webinar: {
                              ...b.webinar,
                              salesOffer: {
                                ...b.webinar.salesOffer,
                                priceDisplay: e.target.value,
                                numericPrice: Number(e.target.value.replace(/[^0-9.]/g, '')) || 0
                              }
                            }
                          }))
                        }
                        className={cn('w-full px-3 py-2 rounded-xl border font-semibold tabular-nums', inputBg)}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={cn('font-semibold block mb-1', mutedText)}>Product / Service Offer Headline</label>
                    <input
                      value={activeBundle.webinar.salesOffer.offerHeadline}
                      onChange={(e) =>
                        updateActiveBundle((b) => ({
                          ...b,
                          webinar: { ...b.webinar, salesOffer: { ...b.webinar.salesOffer, offerHeadline: e.target.value } }
                        }))
                      }
                      className={cn('w-full px-3 py-2 rounded-xl border font-semibold', inputBg)}
                    />
                  </div>
                  <div>
                    <label className={cn('font-semibold block mb-1', mutedText)}>Offer Destination URL</label>
                    <input
                      type="url"
                      placeholder="https://..."
                      value={activeBundle.webinar.salesOffer.offerUrl}
                      onChange={(e) =>
                        updateActiveBundle((b) => ({
                          ...b,
                          webinar: { ...b.webinar, salesOffer: { ...b.webinar.salesOffer, offerUrl: e.target.value } }
                        }))
                      }
                      className={cn('w-full px-3 py-2 rounded-xl border', inputBg)}
                    />
                  </div>
                </div>

                <div className={cn('rounded-3xl border p-6 space-y-3 text-xs', cardBg)}>
                  <h3 className="text-base font-bold tracking-tight">Record Verified Customer Conversion</h3>
                  <p className={mutedText}>
                    Unverified CTA clicks or bookings do not mark leads as paying customers. Record confirmed revenue here when payment/booking closes.
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="email"
                      placeholder="Registrant email (optional)"
                      value={convForm.registrantEmail}
                      onChange={(e) => setConvForm({ ...convForm, registrantEmail: e.target.value })}
                      className={cn('px-3 py-2 rounded-xl border', inputBg)}
                    />
                    <select
                      value={convForm.eventType}
                      onChange={(e) => setConvForm({ ...convForm, eventType: e.target.value as any })}
                      className={cn('px-3 py-2 rounded-xl border font-semibold', inputBg)}
                    >
                      <option value="sale">Confirmed Sale</option>
                      <option value="booking">Consultation Booking</option>
                      <option value="enquiry">Service Enquiry</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      placeholder="Amount USD"
                      value={convForm.amount}
                      onChange={(e) => setConvForm({ ...convForm, amount: Number(e.target.value) })}
                      className={cn('px-3 py-2 rounded-xl border font-semibold tabular-nums', inputBg)}
                    />
                    <label className="flex items-center gap-2 font-semibold text-emerald-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={convForm.verifiedPurchase}
                        onChange={(e) => setConvForm({ ...convForm, verifiedPurchase: e.target.checked })}
                      />
                      <span>Verified Payment Received</span>
                    </label>
                  </div>
                  <button
                    onClick={async () => {
                      const r = await recordWebinarConversionApi({
                        mode: 'owner',
                        webinarId: activeBundle.webinar.id,
                        webinarTitle: activeBundle.webinar.title,
                        userId: effectiveUserId,
                        registrantEmail: convForm.registrantEmail || undefined,
                        offerName: activeBundle.webinar.salesOffer.productOrServiceName,
                        eventType: convForm.eventType,
                        verifiedPurchase: convForm.eventType === 'sale' && convForm.verifiedPurchase,
                        amount: Number(convForm.amount) || 0
                      });
                      if (r.success) {
                        toast.success('Conversion recorded and CRM/Analytics updated.');
                        await handleRefreshState();
                      } else {
                        toast.error(r.error || 'Failed recording conversion.');
                      }
                    }}
                    className="px-4 py-2.5 rounded-full bg-nc-gradient hover:opacity-95 text-white font-semibold cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <DollarSign size={14} />
                    <span>Log Conversion Event</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ---------- TAB 8: REAL WEBINAR ANALYTICS ---------- */}
          {activeTab === 'analytics' && (
            <div className={cn('rounded-3xl border p-6 space-y-6', cardBg)}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold tracking-tight">Real Webinar Funnel Analytics</h3>
                  <p className={cn('text-xs mt-0.5', mutedText)}>
                    Computed from real recorded Firestore/backend events. Unavailable metrics display “Not yet recorded”.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className={cn('px-3 py-1.5 rounded-full border', inputBg)}
                  />
                  <span className={mutedText}>to</span>
                  <input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className={cn('px-3 py-1.5 rounded-full border', inputBg)}
                  />
                  <button
                    onClick={() => handleRefreshState(dateFrom || undefined, dateTo || undefined)}
                    className={cn('px-4 py-1.5 rounded-full font-semibold cursor-pointer transition-colors', primaryNeutralBtn)}
                  >
                    Apply Range
                  </button>
                </div>
              </div>

              {(() => {
                const s = activeBundle.analyticsSummary;
                return (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { label: 'Unique Visitors', value: s.uniqueVisitors.toString() },
                        { label: 'Total Registrations', value: s.totalRegistrations.toString() },
                        { label: 'Reg Conversion Rate', value: s.registrationConversionRate !== null ? `${s.registrationConversionRate}%` : 'Not recorded (0 visitors)' },
                        { label: 'Verified Attendees', value: s.verifiedAttendees !== null ? s.verifiedAttendees.toString() : 'Not yet recorded' },
                        { label: 'Attendance Rate', value: s.attendanceRate !== null ? `${s.attendanceRate}%` : 'Not yet recorded' },
                        { label: 'No-Show Rate', value: s.noShowRate !== null ? `${s.noShowRate}%` : 'Not yet recorded' },
                        { label: 'Avg Watch Duration', value: s.averageWatchDurationMin !== null ? `${s.averageWatchDurationMin} min` : 'Not yet recorded' },
                        { label: 'Replay Views', value: s.replayViews.toString() },
                        { label: 'Offer CTA Clicks', value: s.ctaClicks.toString() },
                        { label: 'Emails Sent', value: s.emailsSent.toString() },
                        { label: 'Confirmed Sales', value: s.confirmedSales.toString() },
                        { label: 'Revenue & Sales CVR', value: `$${s.revenueGenerated.toLocaleString()} (${s.salesConversionRate !== null ? `${s.salesConversionRate}%` : '0%'})` }
                      ].map((m) => (
                        <div key={m.label} className={cn('p-4 rounded-2xl border', subCardBg)}>
                          <div className={cn('text-[11px] font-medium', mutedText)}>{m.label}</div>
                          <div className="text-base font-bold tracking-tight tabular-nums mt-1">{m.value}</div>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <div className="text-xs font-bold">Traffic Source Attribution</div>
                      {s.sourceBreakdown.length === 0 ? (
                        <div className={cn('text-xs', mutedText)}>No attributed traffic or registration events yet.</div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className={cn('border-b text-[11px]', dividerClass, mutedText)}>
                                <th className="py-2 font-semibold">UTM Source</th>
                                <th className="py-2 font-semibold">Visitors</th>
                                <th className="py-2 font-semibold">Registrations</th>
                                <th className="py-2 font-semibold">Verified Attended</th>
                                <th className="py-2 font-semibold">Sales</th>
                                <th className="py-2 font-semibold">Revenue</th>
                              </tr>
                            </thead>
                            <tbody className={cn('divide-y tabular-nums', isDark ? 'divide-zinc-800' : 'divide-[#E8E4DC]')}>
                              {s.sourceBreakdown.map((src) => (
                                <tr key={src.source}>
                                  <td className="py-2 font-semibold">{src.source}</td>
                                  <td className="py-2">{src.visitors}</td>
                                  <td className="py-2">{src.registrations}</td>
                                  <td className="py-2">{src.attended}</td>
                                  <td className="py-2">{src.conversions}</td>
                                  <td className="py-2 font-mono font-semibold text-emerald-600">${src.revenue}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {/* ==================== INDIVIDUAL REGISTRANT MODAL ==================== */}
      {selectedReg && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className={cn('max-w-lg w-full rounded-3xl border p-6 space-y-4 shadow-2xl', cardBg)}>
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold tracking-tight">
                {selectedReg.firstName} {selectedReg.lastName}
              </h3>
              <button onClick={() => setSelectedReg(null)} className={cn('p-1.5 rounded-full cursor-pointer transition-colors', isDark ? 'hover:bg-zinc-800 text-zinc-400' : 'hover:bg-[#F2EFE9] text-[#777A80]')}>
                <X size={18} />
              </button>
            </div>
            <div className={cn('text-xs space-y-1.5', mutedText)}>
              <div><strong className={isDark ? 'text-zinc-200' : 'text-[#17191D]'}>Email:</strong> {selectedReg.email}</div>
              <div><strong className={isDark ? 'text-zinc-200' : 'text-[#17191D]'}>Phone:</strong> {selectedReg.phone || 'Not supplied'}</div>
              <div><strong className={isDark ? 'text-zinc-200' : 'text-[#17191D]'}>Company:</strong> {selectedReg.company || 'Not supplied'}</div>
              <div><strong className={isDark ? 'text-zinc-200' : 'text-[#17191D]'}>Timezone:</strong> {selectedReg.timezone}</div>
              <div><strong className={isDark ? 'text-zinc-200' : 'text-[#17191D]'}>Attendance:</strong> {selectedReg.attendanceStatus} ({selectedReg.attendanceDurationMin ?? 0} min)</div>
              <div><strong className={isDark ? 'text-zinc-200' : 'text-[#17191D]'}>Reminders Sent:</strong> {selectedReg.remindersSent.join(', ') || 'None yet'}</div>
              <div><strong className={isDark ? 'text-zinc-200' : 'text-[#17191D]'}>Follow-Up Status:</strong> {selectedReg.followUpStatus}</div>
              {selectedReg.customAnswers && Object.keys(selectedReg.customAnswers).length > 0 && (
                <div className="pt-2">
                  <strong className={isDark ? 'text-zinc-200' : 'text-[#17191D]'}>Custom Registration Answers:</strong>
                  <pre className={cn('mt-1 p-2.5 rounded-xl border text-[11px]', subCardBg)}>
                    {JSON.stringify(selectedReg.customAnswers, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== CONVERSATIONAL AI WEBINAR FUNNEL GENERATOR MODAL ==================== */}
      {isAiGeneratorOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className={cn('max-w-xl w-full rounded-3xl border p-6 space-y-4 shadow-2xl', cardBg)}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={18} className="text-[#FF9B35]" />
                <h3 className="text-lg font-bold tracking-tight">AI Webinar Funnel Generator</h3>
              </div>
              <button onClick={() => setIsAiGeneratorOpen(false)} className={cn('p-1.5 rounded-full cursor-pointer transition-colors', isDark ? 'hover:bg-zinc-800 text-zinc-400' : 'hover:bg-[#F2EFE9] text-[#777A80]')}>
                <X size={18} />
              </button>
            </div>

            <p className={cn('text-xs', mutedText)}>
              Describe your business, target audience, webinar topic, and end offer. NovaContentAI will generate a cohesive draft funnel for your review and approval.
            </p>

            <div className="space-y-3 text-xs">
              <div>
                <label className={cn('font-semibold block mb-1', mutedText)}>Starting Webinar Template</label>
                <select
                  value={aiTemplateId}
                  onChange={(e) => setAiTemplateId(e.target.value)}
                  className={cn('w-full px-3 py-2 rounded-xl border font-semibold', inputBg)}
                >
                  {WEBINAR_TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id}>{t.name} ({t.format})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={cn('font-semibold block mb-1', mutedText)}>Describe Your Webinar Goal</label>
                <textarea
                  rows={4}
                  placeholder="e.g. I run a B2B SaaS agency. I want to host a live demo webinar showing small business owners how to automate follow-ups and then invite them to book a strategy call."
                  value={aiBusinessPrompt}
                  onChange={(e) => setAiBusinessPrompt(e.target.value)}
                  className={cn('w-full px-3.5 py-2.5 rounded-xl border', inputBg)}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setIsAiGeneratorOpen(false)}
                className={cn('px-4 py-2 rounded-full border text-xs font-semibold cursor-pointer transition-colors', secondaryBtn)}
              >
                Cancel
              </button>
              <button
                onClick={() => runAiStrategyOrFull('full_funnel', aiBusinessPrompt)}
                disabled={aiGenerating === 'full_funnel'}
                className="px-5 py-2.5 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold cursor-pointer flex items-center gap-1.5"
              >
                {aiGenerating === 'full_funnel' ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                <span>Generate Webinar Funnel Draft</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
