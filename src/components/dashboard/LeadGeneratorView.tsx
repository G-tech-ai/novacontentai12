import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Search, 
  Filter, 
  Download, 
  CheckCircle2, 
  Building2, 
  MapPin, 
  Mail, 
  Linkedin, 
  ExternalLink,
  Sparkles,
  ArrowRight,
  TrendingUp,
  ShieldCheck,
  UserCheck,
  Send,
  Zap,
  Settings,
  Phone,
  Globe,
  Instagram,
  Facebook,
  Check,
  X,
  Clock,
  Eye,
  Sliders,
  Server,
  Lock,
  ChevronRight,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useBrandContext } from '../../contexts/BrandContext';
import { useAuth } from '../../contexts/AuthContext';
import { saveCrmDealToCloud } from '../../services/workspaceSyncService';
import { toast } from 'react-toastify';

interface LeadGeneratorViewProps {
  isDark?: boolean;
  onPushToCrm?: (lead?: any) => void;
}

export interface LeadProspect {
  id: string;
  name: string;
  title: string;
  company: string;
  industry: string;
  location: string;
  phone: string;
  email: string;
  linkedin: string;
  instagram?: string;
  facebook?: string;
  website?: string;
  sourceUrl?: string;
  platformFound?: string;
  fitReason?: string;
  verificationStatus?: 'verified_contact' | 'verified_profile';
  matchScore: number;
  status: 'Verified' | 'Qualified' | 'Enriched';
  cadenceStatus: 'Ready' | 'Cadence 1' | 'Contacted' | 'Replied';
  employees: string;
  avatarColor: string;
}

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  fromEmail: string;
  senderName: string;
}

export interface DispatchLog {
  id: string;
  leadId: string;
  recipientName: string;
  recipientEmail: string;
  company: string;
  subject: string;
  preview: string;
  provider: 'Google / Gmail API' | 'Custom SMTP Relay';
  status: 'Delivered' | 'Opened' | 'Clicked' | 'Bounced';
  dispatchedAt: string;
}

export const LeadGeneratorView: React.FC<LeadGeneratorViewProps> = ({
  isDark = false,
  onPushToCrm
}) => {
  const { blueprint, profile } = useBrandContext();
  const { user, firebaseUser, credits, deductCredits, openAuthModal } = useAuth();

  const businessName = blueprint?.businessName || profile?.businessName || 'My Workspace';
  const targetIndustry = blueprint?.niche || profile?.industry || 'B2B SaaS & Growth Services';
  const defaultAudience = blueprint?.targetAudience || profile?.targetAudience || 'Heads of Growth & Marketing Directors';
  const activeUserEmail = user?.email || '';
  const activeUserName = user?.displayName || user?.email?.split('@')[0] || 'Workspace Owner';
  const effectiveUserId = user?.uid || user?.email || '';

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('United States');
  const [selectedChannel, setSelectedChannel] = useState<'All' | 'LinkedIn' | 'Instagram' | 'Facebook'>('All');
  const [minScore, setMinScore] = useState(85);

  // Selection State
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [isExporting, setIsExporting] = useState(false);
  const [isDiscovering, setIsDiscovering] = useState(false);

  // Modals State
  const [isEmailEngineOpen, setIsEmailEngineOpen] = useState(false);
  const [isLaunchModalOpen, setIsLaunchModalOpen] = useState(false);
  const [selectedLeadForDetail, setSelectedLeadForDetail] = useState<LeadProspect | null>(null);

  // Email Engine Configuration State
  const [emailEngineTab, setEmailEngineTab] = useState<'provider' | 'limits' | 'logs'>('provider');
  const [activeProvider, setActiveProvider] = useState<'gmail' | 'smtp'>('gmail');
  
  const [smtpConfig, setSmtpConfig] = useState<SmtpConfig>(() => {
    try {
      const saved = localStorage.getItem('novacontent_smtp_config');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      host: '',
      port: 587,
      secure: false,
      user: activeUserEmail,
      pass: '',
      fromEmail: activeUserEmail,
      senderName: activeUserName
    };
  });

  const [rateLimits, setRateLimits] = useState({
    dailyLimit: 250,
    delaySeconds: 2.0,
    trackOpens: true,
    trackClicks: true,
    unsubscribeFooter: true,
    replyTo: activeUserEmail
  });

  const [isVerifyingSmtp, setIsVerifyingSmtp] = useState(false);
  const [smtpVerifyMessage, setSmtpVerifyMessage] = useState<string | null>(null);

  // Dispatch Logs State
  const [dispatchLogs, setDispatchLogs] = useState<DispatchLog[]>(() => {
    try {
      const saved = localStorage.getItem('novacontent_dispatch_logs');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  // Outreach Campaign Modal State
  const [campaignAngle, setCampaignAngle] = useState<'direct' | 'inquiry' | 'casestudy'>('direct');
  const [emailSubject, setEmailSubject] = useState('Quick question regarding {{company}}\'s growth pipeline');
  const [emailBody, setEmailBody] = useState(`Hi {{first_name}},\n\nI came across {{company}} while reviewing leading companies in {{industry}}. Noticed you're actively scaling your acquisition channels and wanted to reach out.\n\nWe recently helped similar teams streamline their direct-response campaigns and double qualified client bookings within 30 days.\n\nWould you be open to a 5-minute chat this Thursday to see how this could plug into {{company}}?\n\nBest regards,\n{{sender_name}}`);
  const [isDispatching, setIsDispatching] = useState(false);
  const [dispatchProgress, setDispatchProgress] = useState(0);
  const [outreachDealValue, setOutreachDealValue] = useState<number>(0);

  const [leads, setLeads] = useState<LeadProspect[]>(() => {
    try {
      const saved = localStorage.getItem('novacontent_leads_cache');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          // Purge any legacy simulated leads without a verifiable sourceUrl or using 555-01xx synthetic phones
          return parsed.filter(
            (l: any) =>
              l &&
              typeof l.sourceUrl === 'string' &&
              l.sourceUrl.startsWith('http') &&
              !/555-01\d{2}/.test(String(l.phone || ''))
          );
        }
      }
    } catch {}
    return [];
  });

  // Keep localStorage in sync
  useEffect(() => {
    try {
      localStorage.setItem('novacontent_leads_cache', JSON.stringify(leads));
    } catch {}
  }, [leads]);

  useEffect(() => {
    try {
      localStorage.setItem('novacontent_dispatch_logs', JSON.stringify(dispatchLogs));
    } catch {}
  }, [dispatchLogs]);

  // Handle template selection
  useEffect(() => {
    if (campaignAngle === 'direct') {
      setEmailSubject('Quick question regarding {{company}}\'s growth pipeline');
      setEmailBody(`Hi {{first_name}},\n\nI came across {{company}} while reviewing leading companies in {{industry}}. Noticed you're actively scaling your acquisition channels and wanted to reach out.\n\nWe recently helped similar teams streamline their direct-response campaigns and double qualified client bookings within 30 days.\n\nWould you be open to a 5-minute chat this Thursday to see how this could plug into {{company}}?\n\nBest regards,\n{{sender_name}}`);
    } else if (campaignAngle === 'inquiry') {
      setEmailSubject('Partnership exploration with {{company}}');
      setEmailBody(`Hi {{first_name}},\n\nAre you currently accepting new qualified client referrals for {{company}} in {{location}}?\n\nOur platform connects high-intent buyers looking for verified solutions in {{industry}}.\n\nLet me know if you have 10 minutes this week to discuss mutual expansion.\n\nCheers,\n{{sender_name}}`);
    } else if (campaignAngle === 'casestudy') {
      setEmailSubject('How we generated 42 qualified leads for {{industry}} teams');
      setEmailBody(`Hi {{first_name}},\n\nSaw your impressive work at {{company}}. Thought you might find this brief breakdown relevant:\n\nLast month, we deployed an automated multi-channel campaign for a peer firm in {{industry}} that delivered 42 qualified decision-maker conversations at $14 CPL.\n\nHappy to share the exact teardown if you're interested.\n\nWarmly,\n{{sender_name}}`);
    }
  }, [campaignAngle]);

  // Filtering
  const filteredLeads = leads.filter(l => {
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery = !q ||
      l.name.toLowerCase().includes(q) ||
      l.company.toLowerCase().includes(q) ||
      l.title.toLowerCase().includes(q) ||
      l.industry.toLowerCase().includes(q) ||
      l.location.toLowerCase().includes(q) ||
      l.email.toLowerCase().includes(q);

    const matchesLocation = selectedLocation === 'Global' || l.location.toLowerCase().includes(selectedLocation.toLowerCase());
    const matchesScore = l.matchScore >= minScore;
    const matchesChannel =
      selectedChannel === 'All' ||
      (selectedChannel === 'LinkedIn' && Boolean(l.linkedin)) ||
      (selectedChannel === 'Instagram' && Boolean(l.instagram)) ||
      (selectedChannel === 'Facebook' && Boolean(l.facebook));

    return matchesQuery && matchesLocation && matchesScore && matchesChannel;
  });

  // Selection helpers
  const isAllSelected = filteredLeads.length > 0 && filteredLeads.every(l => selectedLeadIds.includes(l.id));

  const toggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedLeadIds([]);
    } else {
      setSelectedLeadIds(filteredLeads.map(l => l.id));
    }
  };

  const toggleSelectLead = (id: string) => {
    setSelectedLeadIds(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  // Discover Authentic Real-World Prospects
  const handleDiscoverLeads = async (customQuery?: string) => {
    if (!user) {
      toast.info('Please sign in to discover real-world business contacts.');
      openAuthModal('signin');
      return;
    }

    if (credits < 5) {
      toast.error(`Insufficient credits. Live lead discovery requires 5 credits, and you have ${credits} remaining.`);
      return;
    }

    const activeNiche = (customQuery !== undefined ? customQuery : searchQuery).trim() || targetIndustry || 'B2B Growth & Services';
    setIsDiscovering(true);

    try {
      const idToken = firebaseUser ? await firebaseUser.getIdToken().catch(() => undefined) : undefined;
      const nextPage = Math.floor(leads.length / 15) + 1;
      const excludeKeys = leads.map((l) => `${l.name.toLowerCase()}::${l.company.toLowerCase()}`);

      const response = await fetch('/api/v1/leads/scrape', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
          'x-user-id': effectiveUserId,
          'x-credit-handled': 'true'
        },
        body: JSON.stringify({
          projectId: 'proj_active',
          businessName,
          niche: activeNiche,
          targetAudience: defaultAudience,
          uniqueValueProposition: blueprint?.valueProposition || 'High-converting sales funnel and direct-response engine.',
          location: selectedLocation === 'Global' ? 'United States' : selectedLocation,
          platformFilter: selectedChannel === 'All' ? 'all' : selectedChannel.toLowerCase(),
          limit: 20,
          page: nextPage,
          excludeKeys,
          userId: effectiveUserId
        })
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.message || data?.error || `Lead discovery returned ${response.status}`);
      }

      const rawLeads = data?.batch?.leads || [];

      if (rawLeads.length > 0) {
        // Deduct credits only after verified real-world people & businesses are returned
        await deductCredits(5, 'stage6_leads');

        const colors = [
          'from-violet-600 to-indigo-600',
          'from-blue-600 to-cyan-600',
          'from-emerald-600 to-teal-600',
          'from-pink-600 to-rose-600',
          'from-amber-600 to-orange-600',
          'from-fuchsia-600 to-purple-600'
        ];

        const newBatch: LeadProspect[] = rawLeads.map((item: any, idx: number) => {
          const contactName = String(item.contactName || item.name || '').trim();
          const businessComp = String(item.businessName || item.company || '').trim() || 'Verified Organization';
          const cleanEmail = typeof item.email === 'string' && item.email.includes('@') ? item.email.trim() : '';
          const cleanPhone = typeof item.phone === 'string' ? item.phone.trim() : '';
          const cleanLinkedin = typeof (item.socials?.linkedin || item.linkedin) === 'string' ? (item.socials?.linkedin || item.linkedin).trim() : '';
          const cleanInstagram = typeof (item.socials?.instagram || item.instagram) === 'string' ? (item.socials?.instagram || item.instagram).trim() : '';
          const cleanFacebook = typeof (item.socials?.facebook || item.facebook) === 'string' ? (item.socials?.facebook || item.facebook).trim() : '';
          const cleanWebsite = typeof item.website === 'string' ? item.website.trim() : '';
          const cleanSourceUrl = typeof item.sourceUrl === 'string' ? item.sourceUrl.trim() : cleanWebsite || cleanLinkedin;
          const cleanEmployees = typeof item.employees === 'string' ? item.employees.trim() : '';

          return {
            id: item.id || `lead_real_${Date.now()}_${idx}`,
            name: contactName,
            title: String(item.role || item.title || '').trim() || 'Founder / Principal',
            company: businessComp,
            industry: String(item.niche || activeNiche).trim(),
            location: String(item.location || (selectedLocation === 'Global' ? 'Global' : selectedLocation)).trim(),
            phone: cleanPhone,
            email: cleanEmail,
            linkedin: cleanLinkedin,
            instagram: cleanInstagram || undefined,
            facebook: cleanFacebook || undefined,
            website: cleanWebsite || undefined,
            sourceUrl: cleanSourceUrl || undefined,
            platformFound: typeof item.platformFound === 'string' ? item.platformFound : undefined,
            fitReason: typeof item.fitReason === 'string' ? item.fitReason : undefined,
            verificationStatus: item.verificationStatus === 'verified_contact' ? 'verified_contact' : 'verified_profile',
            matchScore: typeof item.fitScore === 'number' ? item.fitScore : 85,
            status: cleanEmail || cleanPhone ? 'Verified' : 'Enriched',
            cadenceStatus: 'Ready',
            employees: cleanEmployees,
            avatarColor: colors[idx % colors.length]
          };
        });

        setLeads(prev => {
          const existing = new Set(prev.map(l => `${l.name.toLowerCase()}::${l.company.toLowerCase()}`));
          const dedupedNew = newBatch.filter(l => !existing.has(`${l.name.toLowerCase()}::${l.company.toLowerCase()}`));
          return [...dedupedNew, ...prev];
        });
        setSelectedLeadIds(newBatch.map(l => l.id));
        toast.success(`Discovered ${newBatch.length} real-world decision makers for "${activeNiche}"!`);
      } else {
        throw new Error('No verified real-world decision makers matched this query. Try broadening your niche or city.');
      }
    } catch (err: any) {
      console.warn('[LEAD DISCOVERY] Live search notice:', err?.message || err);
      toast.error(err?.message || 'No verified external contacts matched right now. Try refining your niche or location.');
    } finally {
      setIsDiscovering(false);
    }
  };

  const handleAddTwentyMore = () => handleDiscoverLeads();

  // Export CSV Handler
  const handleExportCsv = () => {
    setIsExporting(true);
    const targetList = selectedLeadIds.length > 0 
      ? leads.filter(l => selectedLeadIds.includes(l.id))
      : filteredLeads;

    const headers = ['Name', 'Title', 'Company', 'Industry', 'Email', 'Verification', 'Phone', 'Location', 'Fit Score', 'LinkedIn', 'Website', 'Public Source'];
    const rows = targetList.map(l => [
      `"${l.name}"`,
      `"${l.title}"`,
      `"${l.company}"`,
      `"${l.industry}"`,
      `"${l.email}"`,
      `"${l.status}"`,
      `"${l.phone}"`,
      `"${l.location}"`,
      `"${l.matchScore}%"`,
      `"${l.linkedin}"`,
      `"${l.website || ''}"`,
      `"${l.sourceUrl || ''}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${businessName.toLowerCase().replace(/\s+/g, '_')}_prospects_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => {
      setIsExporting(false);
      toast.success(`Exported ${targetList.length} verified prospects to CSV!`);
    }, 400);
  };

  // Verify SMTP Connection
  const handleVerifySmtp = async () => {
    setIsVerifyingSmtp(true);
    setSmtpVerifyMessage(null);
    try {
      const res = await fetch('/api/email/verify-smtp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(smtpConfig)
      });
      const data = await res.json();
      if (data.success) {
        setSmtpVerifyMessage(data.message || 'SMTP Relay validated successfully!');
        toast.success(data.message || 'SMTP Relay verified!');
        localStorage.setItem('novacontent_smtp_config', JSON.stringify(smtpConfig));
      } else {
        setSmtpVerifyMessage(`Error: ${data.error || 'Failed to connect to SMTP server'}`);
        toast.error(data.error || 'SMTP verification failed');
      }
    } catch (err: any) {
      setSmtpVerifyMessage(`Verification error: ${err.message}`);
      toast.error(err.message || 'Failed to verify SMTP');
    } finally {
      setIsVerifyingSmtp(false);
    }
  };

  // Launch Batch Outreach Cadence
  const handleLaunchOutreach = async () => {
    const selectedLeads = leads.filter(l => selectedLeadIds.includes(l.id) && l.email && l.email.includes('@'));
    if (selectedLeads.length === 0) {
      toast.error('Please select at least one prospect with a valid email address.');
      return;
    }

    const ok = await deductCredits(2, 'email_outreach');
    if (!ok) return;

    setIsDispatching(true);
    setDispatchProgress(0);

    const total = selectedLeads.length;
    let completed = 0;

    const interval = setInterval(() => {
      completed += 1;
      const progressPercent = Math.min(100, Math.round((completed / total) * 100));
      setDispatchProgress(progressPercent);

      if (completed >= total) {
        clearInterval(interval);
      }
    }, 150);

    try {
      const res = await fetch('/api/email/dispatch-outreach', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': effectiveUserId,
          'x-credit-handled': 'true'
        },
        body: JSON.stringify({
          leads: selectedLeads,
          provider: activeProvider,
          subject: emailSubject,
          body: emailBody,
          senderName: smtpConfig.senderName || activeUserName,
          userId: effectiveUserId
        })
      });

      const data = await res.json();

      if (res.ok && data.success) {
        // Update local lead statuses
        setLeads(prev => prev.map(lead => {
          if (selectedLeadIds.includes(lead.id)) {
            return {
              ...lead,
              cadenceStatus: 'Cadence 1'
            };
          }
          return lead;
        }));

        // Add to dispatch logs
        if (data.dispatchedRecords) {
          setDispatchLogs(prev => [...data.dispatchedRecords, ...prev]);
        }

        // Push deals to CRM Deals pipeline
        try {
          const existingDealsStr = localStorage.getItem('novacontent_crm_deals');
          const existingDeals = existingDealsStr ? JSON.parse(existingDealsStr) : [];
          const nowIso = new Date().toISOString();
          const parsedDealValue = Math.max(0, Number(outreachDealValue) || 0);

          const newDeals = selectedLeads.map((l, idx) => ({
            id: `deal_${String(l.id).replace(/[^a-zA-Z0-9_-]/g, '_')}_${Date.now()}_${idx}`,
            name: l.name,
            company: l.company,
            ...(l.email ? { email: l.email } : {}),
            ...(l.phone ? { phone: l.phone } : {}),
            ...(l.industry ? { industry: l.industry } : {}),
            source: 'Lead Discovery',
            tags: ['Cold Outreach', ...(l.industry ? [l.industry.slice(0, 32)] : [])],
            value: parsedDealValue,
            stage: 'contacted' as const,
            date: 'Just now',
            probability: 45,
            nextAction: 'Follow up on initial outreach cadence',
            activities: [
              {
                id: `act_outreach_${Date.now()}_${idx}`,
                type: 'outreach' as const,
                summary: `Outreach cadence launched: "${emailSubject.slice(0, 120)}"`,
                timestamp: nowIso
              }
            ]
          }));

          const updatedDeals = [...newDeals, ...existingDeals];
          localStorage.setItem('novacontent_crm_deals', JSON.stringify(updatedDeals));
          window.dispatchEvent(new CustomEvent('novacontent_deals_updated', { detail: updatedDeals }));
          if (user?.uid) {
            Promise.all(newDeals.map(deal => saveCrmDealToCloud(user.uid, deal))).catch(() => {});
          }
        } catch (crmErr) {
          console.warn('CRM sync note:', crmErr);
        }

        setTimeout(() => {
          setIsDispatching(false);
          setIsLaunchModalOpen(false);
          toast.success(`🚀 Launched outreach to ${selectedLeads.length} prospects! Synced directly to CRM Deals.`);
          if (onPushToCrm) {
            onPushToCrm(selectedLeads[0]);
          }
        }, 800);
      } else {
        setIsDispatching(false);
        toast.error(data.error || 'Failed to dispatch outreach');
      }
    } catch (err: any) {
      setIsDispatching(false);
      toast.error(err.message || 'Error executing outreach cadence');
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-24 text-left">
      {/* 1. TOP HEADER */}
      <div className={cn(
        "p-6 sm:p-7 rounded-3xl border transition-colors flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xs",
        isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
      )}>
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap text-xs">
            <span className="font-semibold uppercase tracking-wider text-[#FF9B35]">
              B2B Discovery &amp; Outreach Engine
            </span>
            <span className={isDark ? "text-zinc-600" : "text-[#D4CEC2]"}>·</span>
            <span className="font-semibold text-emerald-600 flex items-center gap-1">
              <CheckCircle2 size={13} />
              ICP Match Target: {defaultAudience}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center gap-3">
            <span>Lead Discovery</span>
            <span className={cn(
              "text-xs font-semibold tabular-nums",
              isDark ? "text-emerald-400" : "text-emerald-700"
            )}>
              · {filteredLeads.length} Contacts
            </span>
          </h1>
          <p className={cn("text-xs mt-1 max-w-2xl", isDark ? "text-zinc-400" : "text-[#777A80]")}>
            Discover, verify, and launch outreach campaigns directly to decision-makers in your target industry.
          </p>
        </div>

        {/* Top Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Email Engine Button */}
          <button
            onClick={() => setIsEmailEngineOpen(true)}
            className={cn(
              "flex items-center gap-2 px-4 py-2.5 rounded-full border text-xs font-semibold transition-all shadow-xs cursor-pointer group whitespace-nowrap shrink-0",
              isDark
                ? "bg-zinc-800 border-zinc-700 text-zinc-200 hover:bg-zinc-700 hover:border-[#FF9B35]"
                : "bg-white border-[#E8E4DC] text-[#17191D] hover:border-[#FF9B35] hover:bg-[#FFF5EC]/60"
            )}
          >
            <div className="w-5 h-5 rounded-full bg-[#17191D] text-white flex items-center justify-center">
              <Mail size={11} />
            </div>
            <span>Email Engine</span>
          </button>

          {/* Export CSV Button */}
          <button
            onClick={handleExportCsv}
            disabled={isExporting}
            className={cn(
              "flex items-center gap-1.5 px-4 py-2.5 rounded-full border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0",
              isDark ? "bg-zinc-800 border-zinc-700 text-zinc-200 hover:bg-zinc-700" : "bg-white border-[#E8E4DC] text-[#17191D] hover:bg-[#F2EFE9]"
            )}
          >
            <Download size={13} />
            <span>Export CSV</span>
          </button>

          {/* +20 More Button */}
          <button
            onClick={handleAddTwentyMore}
            disabled={isDiscovering}
            className={cn(
              "flex items-center gap-1.5 px-4 py-2.5 rounded-full border text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0",
              isDark
                ? "bg-[#FF9B35]/15 hover:bg-[#FF9B35]/25 text-[#FF9B35] border-[#FF9B35]/30"
                : "bg-[#FFF5EC] hover:bg-[#FF9B35]/15 text-[#17191D] border-[#FF9B35]/35"
            )}
          >
            <Sparkles size={13} className={cn("text-[#FF9B35]", isDiscovering && "animate-spin")} />
            <span>+20 More</span>
          </button>

          {/* Find Leads Button (5 credits) */}
          <button
            onClick={handleAddTwentyMore}
            disabled={isDiscovering}
            className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold transition-all shadow-sm cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Zap size={14} className="fill-current" />
            <span>{isDiscovering ? 'Scanning ICP...' : 'Find Leads (5 credits)'}</span>
          </button>
        </div>
      </div>

      {/* 2. SEARCH & FILTER BAR */}
      <div className={cn(
        "p-4 rounded-2xl border transition-colors flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 shadow-xs",
        isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
      )}>
        {/* Niche / Keyword Search */}
        <div className="relative flex-1 flex items-center gap-2">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              placeholder="Enter niche, keywords, or company (e.g. Dentists, SaaS, Real Estate)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleDiscoverLeads();
                }
              }}
              className={cn(
                "w-full pl-9 pr-4 py-2 text-xs rounded-xl border focus:outline-hidden focus:ring-2 focus:ring-[#FF9B35]/25 focus:border-[#FF9B35] font-medium transition-colors",
                isDark ? "bg-zinc-950 border-zinc-800 text-white placeholder-zinc-500" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D] placeholder-[#777A80]/60"
              )}
            />
          </div>
          <button
            onClick={() => handleDiscoverLeads()}
            disabled={isDiscovering}
            className={cn(
              "flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold transition-all shrink-0 cursor-pointer disabled:opacity-50 shadow-xs whitespace-nowrap",
              isDark ? "bg-white hover:bg-zinc-200 text-[#17191D]" : "bg-[#17191D] hover:bg-[#2a2d35] text-white"
            )}
            title="Scrape live prospects for this niche"
          >
            <Sparkles size={13} className={isDiscovering ? "animate-spin" : ""} />
            <span>{isDiscovering ? 'Scraping...' : 'Scrape Leads'}</span>
          </button>
        </div>

        {/* Location Dropdown */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative min-w-[150px]">
            <MapPin size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <select
              value={selectedLocation}
              onChange={(e) => setSelectedLocation(e.target.value)}
              className={cn(
                "w-full pl-8 pr-7 py-2 text-xs rounded-full border focus:outline-hidden focus:border-[#FF9B35] font-medium appearance-none cursor-pointer",
                isDark ? "bg-zinc-950 border-zinc-800 text-white" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
              )}
            >
              <option value="United States">United States</option>
              <option value="United Kingdom">United Kingdom</option>
              <option value="Canada">Canada</option>
              <option value="Australia">Australia</option>
              <option value="Global">Global All Locations</option>
            </select>
          </div>

          {/* Channel Filters: All, LinkedIn, Instagram, Facebook */}
          <div className={cn("flex items-center p-1 rounded-full border", isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]")}>
            {(['All', 'LinkedIn', 'Instagram', 'Facebook'] as const).map(channel => (
              <button
                key={channel}
                onClick={() => setSelectedChannel(channel)}
                className={cn(
                  "px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap",
                  selectedChannel === channel
                    ? isDark
                      ? "bg-white text-[#17191D] shadow-xs"
                      : "bg-[#17191D] text-white shadow-xs"
                    : isDark
                    ? "text-zinc-400 hover:text-zinc-200"
                    : "text-[#777A80] hover:text-[#17191D]"
                )}
              >
                {channel}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 3. PROSPECTS TABLE */}
      <div className={cn(
        "rounded-3xl border overflow-hidden shadow-xs transition-colors",
        isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
      )}>
        {isDiscovering && (
          <div className={cn("p-3 border-b flex items-center justify-between text-xs font-medium", isDark ? "bg-[#FF9B35]/10 border-[#FF9B35]/25 text-[#FF9B35]" : "bg-[#FFF5EC] border-[#FF9B35]/25 text-[#17191D]")}>
            <div className="flex items-center gap-2">
              <RefreshCw size={14} className="animate-spin text-[#FF9B35]" />
              <span>AI Lead Scraper actively extracting decision-maker contacts for &quot;{searchQuery || targetIndustry}&quot; in {selectedLocation}...</span>
            </div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#FF9B35]">Scanning Sources</span>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className={cn(
                "border-b text-[11px] font-semibold uppercase tracking-wider",
                isDark ? "bg-zinc-950/60 border-zinc-800 text-zinc-400" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#777A80]"
              )}>
                <th className="py-3.5 px-4 w-12 text-center">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 rounded border-zinc-300 accent-[#FF9B35] cursor-pointer"
                  />
                </th>
                <th className="py-3.5 px-4 font-semibold">Name &amp; Company</th>
                <th className="py-3.5 px-4 font-semibold">Verified Email</th>
                <th className="py-3.5 px-4 font-semibold">Location &amp; Phone</th>
                <th className="py-3.5 px-4 font-semibold">Channels</th>
                <th className="py-3.5 px-4 font-semibold">Fit Score</th>
                <th className="py-3.5 px-4 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className={cn("divide-y text-xs", isDark ? "divide-zinc-800" : "divide-[#E8E4DC]/80")}>
              {filteredLeads.map((prospect) => {
                const isSelected = selectedLeadIds.includes(prospect.id);
                return (
                  <tr
                    key={prospect.id}
                    className={cn(
                      "transition-colors group",
                      isSelected 
                        ? (isDark ? "bg-[#FF9B35]/10" : "bg-[#FFF5EC]/70")
                        : (isDark ? "hover:bg-zinc-800/40" : "hover:bg-[#F8F7F4]/70")
                    )}
                  >
                    {/* Checkbox */}
                    <td className="py-4 px-4 text-center">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectLead(prospect.id)}
                        className="w-4 h-4 rounded border-zinc-300 accent-[#FF9B35] cursor-pointer"
                      />
                    </td>

                    {/* NAME & COMPANY with Avatar */}
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-3">
                        <div className={cn(
                          "w-9 h-9 rounded-full bg-gradient-to-tr flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-2xs",
                          prospect.avatarColor
                        )}>
                          {prospect.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className={cn("font-bold text-sm", isDark ? "text-white" : "text-[#17191D]")}>
                              {prospect.name}
                            </span>
                            <span className={cn(
                              "text-[11px] font-semibold",
                              prospect.cadenceStatus === 'Cadence 1'
                                ? "text-[#FF9B35]"
                                : prospect.cadenceStatus === 'Contacted'
                                ? "text-emerald-600"
                                : isDark ? "text-zinc-500" : "text-[#777A80]"
                            )}>
                              · {prospect.cadenceStatus}
                            </span>
                          </div>
                          <div className={cn("text-xs flex items-center gap-1.5 mt-0.5 flex-wrap", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                            <span>{prospect.title}</span>
                            <span>·</span>
                            <span className={cn("font-semibold", isDark ? "text-zinc-200" : "text-[#17191D]")}>{prospect.company}</span>
                            {prospect.sourceUrl && (
                              <>
                                <span>·</span>
                                <a
                                  href={prospect.sourceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#FF9B35] hover:underline"
                                  title={`Verified source: ${prospect.platformFound || 'Public Web'}`}
                                >
                                  <span>{prospect.platformFound || 'Source'}</span>
                                  <ExternalLink size={10} />
                                </a>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* VERIFIED EMAIL */}
                    <td className="py-4 px-4">
                      <div className="space-y-1">
                        {prospect.email ? (
                          <>
                            <div className={cn("font-mono text-xs font-semibold", isDark ? "text-zinc-200" : "text-[#17191D]")}>
                              {prospect.email}
                            </div>
                            <span className="inline-flex items-center gap-1 text-emerald-600 text-[11px] font-semibold">
                              <Check size={11} className="stroke-[2.5]" />
                              <span>Public Email Verified</span>
                            </span>
                          </>
                        ) : (
                          <span className="text-[11px] text-zinc-400 italic">No public email listed</span>
                        )}
                      </div>
                    </td>

                    {/* LOCATION & PHONE */}
                    <td className="py-4 px-4">
                      <div className="space-y-1">
                        <div className={cn("flex items-center gap-1 text-xs font-medium", isDark ? "text-zinc-300" : "text-[#52545A]")}>
                          <MapPin size={12} className="text-zinc-400 shrink-0" />
                          <span>{prospect.location || 'Not provided'}</span>
                        </div>
                        <div className="flex items-center gap-1 text-zinc-500 font-mono text-[11px] tabular-nums">
                          <Phone size={11} className="text-zinc-400 shrink-0" />
                          <span>{prospect.phone || 'Not provided'}</span>
                        </div>
                      </div>
                    </td>

                    {/* CHANNELS */}
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-1.5">
                        {prospect.linkedin ? (
                          <a
                            href={prospect.linkedin}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="LinkedIn Profile"
                            className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 flex items-center justify-center transition-colors"
                          >
                            <Linkedin size={13} />
                          </a>
                        ) : (
                          <span title="LinkedIn not provided" className="w-7 h-7 rounded-lg bg-zinc-100/60 dark:bg-zinc-800/40 text-zinc-300 flex items-center justify-center">
                            <Linkedin size={13} />
                          </span>
                        )}
                        {prospect.website ? (
                          <a
                            href={prospect.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Company Website"
                            className="w-7 h-7 rounded-lg bg-[#F2EFE9] text-[#17191D] hover:bg-[#E8E4DC] flex items-center justify-center transition-colors"
                          >
                            <Globe size={13} />
                          </a>
                        ) : (
                          <span title="Website not provided" className="w-7 h-7 rounded-lg bg-zinc-100/60 dark:bg-zinc-800/40 text-zinc-300 flex items-center justify-center">
                            <Globe size={13} />
                          </span>
                        )}
                        {prospect.instagram ? (
                          <a
                            href={prospect.instagram}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Instagram Profile"
                            className="w-7 h-7 rounded-lg bg-pink-50 text-pink-600 hover:bg-pink-100 flex items-center justify-center transition-colors"
                          >
                            <Instagram size={13} />
                          </a>
                        ) : (
                          <span title="Instagram not provided" className="w-7 h-7 rounded-lg bg-zinc-100/60 dark:bg-zinc-800/40 text-zinc-300 flex items-center justify-center">
                            <Instagram size={13} />
                          </span>
                        )}
                        {prospect.facebook ? (
                          <a
                            href={prospect.facebook}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Facebook Page"
                            className="w-7 h-7 rounded-lg bg-[#FFF5EC] text-[#FF9B35] hover:bg-[#FF9B35]/20 flex items-center justify-center transition-colors"
                          >
                            <Facebook size={13} />
                          </a>
                        ) : (
                          <span title="Facebook not provided" className="w-7 h-7 rounded-lg bg-zinc-100/60 dark:bg-zinc-800/40 text-zinc-300 flex items-center justify-center">
                            <Facebook size={13} />
                          </span>
                        )}
                      </div>
                    </td>

                    {/* FIT SCORE */}
                    <td className="py-4 px-4">
                      <span className={cn(
                        "text-xs font-extrabold tabular-nums",
                        prospect.matchScore >= 95
                          ? "text-emerald-600"
                          : prospect.matchScore >= 90
                          ? "text-[#FF9B35]"
                          : isDark ? "text-zinc-200" : "text-[#17191D]"
                      )}>
                        {prospect.matchScore}%
                      </span>
                    </td>

                    {/* ACTIONS */}
                    <td className="py-4 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setSelectedLeadForDetail(prospect)}
                          className={cn(
                            "px-3.5 py-1.5 rounded-full border text-xs font-semibold transition-all cursor-pointer",
                            isDark ? "border-zinc-700 hover:bg-zinc-800 text-zinc-200" : "border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]"
                          )}
                        >
                          View
                        </button>
                        <button
                          onClick={() => {
                            setSelectedLeadIds([prospect.id]);
                            setIsLaunchModalOpen(true);
                          }}
                          className={cn(
                            "px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all shadow-xs cursor-pointer flex items-center gap-1",
                            isDark ? "bg-white hover:bg-zinc-200 text-[#17191D]" : "bg-[#17191D] hover:bg-[#2a2d35] text-white"
                          )}
                        >
                          <Send size={11} />
                          <span>Outreach</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredLeads.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 px-4 text-center">
                    <div className="max-w-md mx-auto flex flex-col items-center">
                      <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center mb-3", isDark ? "bg-[#FF9B35]/15 text-[#FF9B35]" : "bg-[#FFF5EC] text-[#FF9B35]")}>
                        <Users size={24} />
                      </div>
                      <h3 className={cn("text-sm font-bold mb-1", isDark ? "text-white" : "text-[#17191D]")}>
                        {searchQuery ? `No cached leads matching "${searchQuery}"` : "No prospects in view"}
                      </h3>
                      <p className={cn("text-xs mb-4 max-w-sm", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                        Search live web registries, founder directories, and official company websites for verified real-world decision makers in this niche.
                      </p>
                      <button
                        onClick={() => handleDiscoverLeads()}
                        disabled={isDiscovering}
                        className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold transition-all shadow-sm cursor-pointer disabled:opacity-50"
                      >
                        <Zap size={14} className="fill-current" />
                        <span>{isDiscovering ? 'Searching Live Sources...' : `Find Real Leads for "${searchQuery || targetIndustry}"`}</span>
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. BOTTOM FLOATING ACTION BAR */}
      {selectedLeadIds.length > 0 && (
        <div className={cn(
          "fixed bottom-6 left-1/2 -translate-x-1/2 z-40 border rounded-full shadow-xl px-5 py-2.5 flex items-center gap-4 animate-in fade-in slide-in-from-bottom-3 duration-200",
          isDark ? "bg-zinc-900 border-zinc-700" : "bg-white border-[#E8E4DC]"
        )}>
          <div className="flex items-center gap-2">
            <span className={cn("text-xs font-extrabold tabular-nums whitespace-nowrap", isDark ? "text-white" : "text-[#17191D]")}>
              {selectedLeadIds.length} prospects selected
            </span>
          </div>

          <div className={cn("h-4 w-px", isDark ? "bg-zinc-700" : "bg-[#E8E4DC]")} />

          <button
            onClick={toggleSelectAll}
            className={cn("text-xs font-semibold cursor-pointer whitespace-nowrap", isDark ? "text-zinc-400 hover:text-zinc-200" : "text-[#777A80] hover:text-[#17191D]")}
          >
            {isAllSelected ? 'Clear' : 'Select All'}
          </button>

          <button
            onClick={handleExportCsv}
            className={cn(
              "flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-semibold cursor-pointer whitespace-nowrap",
              isDark ? "border-zinc-700 hover:bg-zinc-800 text-zinc-200" : "border-[#E8E4DC] hover:bg-[#F2EFE9] text-[#17191D]"
            )}
          >
            <Download size={13} />
            <span>Export CSV</span>
          </button>

          <button
            onClick={() => setIsLaunchModalOpen(true)}
            className="flex items-center gap-2 px-5 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold transition-all shadow-sm cursor-pointer group whitespace-nowrap"
          >
            <Send size={13} className="transition-transform group-hover:translate-x-0.5" />
            <span>Push to Outreach Cadence</span>
          </button>
        </div>
      )}

      {/* 5. EMAIL DISPATCH ENGINE MODAL */}
      {isEmailEngineOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className={cn(
            "w-full max-w-3xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]",
            isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
          )}>
            {/* Modal Header */}
            <div className={cn("p-6 border-b flex items-center justify-between", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
              <div>
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-nc-gradient text-white flex items-center justify-center">
                    <Mail size={14} />
                  </div>
                  <h2 className="text-xl font-extrabold">Email Dispatch Engine</h2>
                </div>
                <p className={cn("text-xs mt-1", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                  Configure outreach infrastructure, provider auth, rate limits, and live deliverability tracking.
                </p>
              </div>
              <button
                onClick={() => setIsEmailEngineOpen(false)}
                className={cn("p-2 rounded-full transition-colors cursor-pointer", isDark ? "hover:bg-zinc-800 text-zinc-400" : "hover:bg-[#F2EFE9] text-[#777A80]")}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Tabs */}
            <div className={cn("flex items-center gap-1 px-6 pt-3 border-b", isDark ? "border-zinc-800 bg-zinc-950/60" : "border-[#E8E4DC] bg-[#F8F7F4]")}>
              <button
                onClick={() => setEmailEngineTab('provider')}
                className={cn(
                  "px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-2",
                  emailEngineTab === 'provider'
                    ? "border-[#FF9B35] text-[#FF9B35]"
                    : isDark ? "border-transparent text-zinc-400 hover:text-zinc-200" : "border-transparent text-[#777A80] hover:text-[#17191D]"
                )}
              >
                <Server size={14} />
                <span>Provider Setup</span>
              </button>
              <button
                onClick={() => setEmailEngineTab('limits')}
                className={cn(
                  "px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-2",
                  emailEngineTab === 'limits'
                    ? "border-[#FF9B35] text-[#FF9B35]"
                    : isDark ? "border-transparent text-zinc-400 hover:text-zinc-200" : "border-transparent text-[#777A80] hover:text-[#17191D]"
                )}
              >
                <Sliders size={14} />
                <span>Rate Limits & Tracking</span>
              </button>
              <button
                onClick={() => setEmailEngineTab('logs')}
                className={cn(
                  "px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer flex items-center gap-2",
                  emailEngineTab === 'logs'
                    ? "border-[#FF9B35] text-[#FF9B35]"
                    : isDark ? "border-transparent text-zinc-400 hover:text-zinc-200" : "border-transparent text-[#777A80] hover:text-[#17191D]"
                )}
              >
                <Clock size={14} />
                <span>Dispatch Logs ({dispatchLogs.length})</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto flex-1 space-y-6">
              {emailEngineTab === 'provider' && (
                <div className="space-y-6">
                  {/* Provider Option 1: Google / Gmail API OAuth */}
                  <div className={cn(
                    "p-5 rounded-2xl border-2 transition-all cursor-pointer relative",
                    activeProvider === 'gmail'
                      ? isDark ? "border-[#FF9B35] bg-[#FF9B35]/10 shadow-xs" : "border-[#FF9B35] bg-[#FFF5EC] shadow-xs"
                      : isDark ? "border-zinc-800 hover:border-zinc-700" : "border-[#E8E4DC] hover:border-[#d5cfc3]"
                  )}
                  onClick={() => setActiveProvider('gmail')}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className={cn("w-10 h-10 rounded-xl border flex items-center justify-center shadow-xs", isDark ? "bg-zinc-800 border-zinc-700" : "bg-white border-[#E8E4DC]")}>
                          <svg className="w-5 h-5" viewBox="0 0 24 24">
                            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                          </svg>
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-bold">Google / Gmail API (OAuth 2.0 Direct Dispatch)</h3>
                            <span className="text-[11px] text-emerald-600 font-bold">
                              · Connected
                            </span>
                          </div>
                          <p className={cn("text-xs mt-0.5", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                            Authenticated as <strong className={isDark ? "text-zinc-200" : "text-[#17191D]"}>{activeUserEmail}</strong>. High deliverability via official Gmail API infrastructure.
                          </p>
                        </div>
                      </div>

                      <input
                        type="radio"
                        checked={activeProvider === 'gmail'}
                        onChange={() => setActiveProvider('gmail')}
                        className="w-4 h-4 accent-[#FF9B35] mt-1 cursor-pointer"
                      />
                    </div>

                    <div className={cn("mt-4 pt-3 border-t grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
                      <div className={cn("p-2.5 rounded-xl", isDark ? "bg-zinc-800/60" : "bg-white border border-[#E8E4DC]")}>
                        <span className={cn("text-[10px] font-bold uppercase", isDark ? "text-zinc-400" : "text-[#777A80]")}>Sending Quota</span>
                        <div className={cn("font-bold mt-0.5", isDark ? "text-zinc-200" : "text-[#17191D]")}>500 emails/day</div>
                      </div>
                      <div className={cn("p-2.5 rounded-xl", isDark ? "bg-zinc-800/60" : "bg-white border border-[#E8E4DC]")}>
                        <span className={cn("text-[10px] font-bold uppercase", isDark ? "text-zinc-400" : "text-[#777A80]")}>Warm-Up Health</span>
                        <div className="font-bold text-emerald-600 mt-0.5 flex items-center gap-1">
                          <CheckCircle2 size={12} />
                          <span>Warmed Up (99.8%)</span>
                        </div>
                      </div>
                      <div className={cn("p-2.5 rounded-xl", isDark ? "bg-zinc-800/60" : "bg-white border border-[#E8E4DC]")}>
                        <span className={cn("text-[10px] font-bold uppercase", isDark ? "text-zinc-400" : "text-[#777A80]")}>OAuth Scopes</span>
                        <div className={cn("font-bold mt-0.5", isDark ? "text-zinc-200" : "text-[#17191D]")}>gmail.send, compose</div>
                      </div>
                    </div>
                  </div>

                  {/* Provider Option 2: Custom SMTP Relay */}
                  <div className={cn(
                    "p-5 rounded-2xl border-2 transition-all cursor-pointer relative",
                    activeProvider === 'smtp'
                      ? isDark ? "border-[#FF9B35] bg-[#FF9B35]/10 shadow-xs" : "border-[#FF9B35] bg-[#FFF5EC] shadow-xs"
                      : isDark ? "border-zinc-800 hover:border-zinc-700" : "border-[#E8E4DC] hover:border-[#d5cfc3]"
                  )}
                  onClick={() => setActiveProvider('smtp')}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className={cn("w-10 h-10 rounded-xl border flex items-center justify-center shadow-xs", isDark ? "bg-zinc-800 border-zinc-700" : "bg-white border-[#E8E4DC]")}>
                          <Server size={18} className="text-[#FF9B35]" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-bold">Custom SMTP Relay</h3>
                            <span className="text-[11px] text-[#FF9B35] font-semibold">
                              · TLS / SSL Encrypted
                            </span>
                          </div>
                          <p className={cn("text-xs mt-0.5", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                            Connect any SMTP server (SendGrid, Mailgun, Amazon SES, Postmark, or dedicated server).
                          </p>
                        </div>
                      </div>

                      <input
                        type="radio"
                        checked={activeProvider === 'smtp'}
                        onChange={() => setActiveProvider('smtp')}
                        className="w-4 h-4 accent-[#FF9B35] mt-1 cursor-pointer"
                      />
                    </div>

                    {/* SMTP Input Fields */}
                    <div className={cn("mt-4 pt-3 border-t grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs", isDark ? "border-zinc-800" : "border-[#E8E4DC]")} onClick={(e) => e.stopPropagation()}>
                      <div>
                        <label className={cn("block text-[11px] font-bold mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>SMTP Host</label>
                        <input
                          type="text"
                          value={smtpConfig.host}
                          onChange={(e) => setSmtpConfig({ ...smtpConfig, host: e.target.value })}
                          placeholder="smtp.gmail.com"
                          className={cn("w-full px-3 py-2 rounded-xl border text-xs font-mono outline-none focus:border-[#FF9B35]", isDark ? "border-zinc-700 bg-zinc-950 text-white" : "border-[#E8E4DC] bg-white text-[#17191D]")}
                        />
                      </div>

                      <div>
                        <label className={cn("block text-[11px] font-bold mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Port</label>
                        <input
                          type="number"
                          value={smtpConfig.port}
                          onChange={(e) => setSmtpConfig({ ...smtpConfig, port: Number(e.target.value) || 587 })}
                          placeholder="587"
                          className={cn("w-full px-3 py-2 rounded-xl border text-xs font-mono outline-none focus:border-[#FF9B35]", isDark ? "border-zinc-700 bg-zinc-950 text-white" : "border-[#E8E4DC] bg-white text-[#17191D]")}
                        />
                      </div>

                      <div>
                        <label className={cn("block text-[11px] font-bold mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Username / Auth Email</label>
                        <input
                          type="text"
                          value={smtpConfig.user}
                          onChange={(e) => setSmtpConfig({ ...smtpConfig, user: e.target.value })}
                          placeholder="outreach@company.com"
                          className={cn("w-full px-3 py-2 rounded-xl border text-xs font-mono outline-none focus:border-[#FF9B35]", isDark ? "border-zinc-700 bg-zinc-950 text-white" : "border-[#E8E4DC] bg-white text-[#17191D]")}
                        />
                      </div>

                      <div>
                        <label className={cn("block text-[11px] font-bold mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Password / App Password</label>
                        <input
                          type="password"
                          value={smtpConfig.pass}
                          onChange={(e) => setSmtpConfig({ ...smtpConfig, pass: e.target.value })}
                          placeholder="••••••••••••••••"
                          className={cn("w-full px-3 py-2 rounded-xl border text-xs font-mono outline-none focus:border-[#FF9B35]", isDark ? "border-zinc-700 bg-zinc-950 text-white" : "border-[#E8E4DC] bg-white text-[#17191D]")}
                        />
                      </div>

                      <div>
                        <label className={cn("block text-[11px] font-bold mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Sender From Email</label>
                        <input
                          type="email"
                          value={smtpConfig.fromEmail}
                          onChange={(e) => setSmtpConfig({ ...smtpConfig, fromEmail: e.target.value })}
                          placeholder="outreach@company.com"
                          className={cn("w-full px-3 py-2 rounded-xl border text-xs font-mono outline-none focus:border-[#FF9B35]", isDark ? "border-zinc-700 bg-zinc-950 text-white" : "border-[#E8E4DC] bg-white text-[#17191D]")}
                        />
                      </div>

                      <div>
                        <label className={cn("block text-[11px] font-bold mb-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>Sender Display Name</label>
                        <input
                          type="text"
                          value={smtpConfig.senderName}
                          onChange={(e) => setSmtpConfig({ ...smtpConfig, senderName: e.target.value })}
                          placeholder="Alex Vance | Growth"
                          className={cn("w-full px-3 py-2 rounded-xl border text-xs font-medium outline-none focus:border-[#FF9B35]", isDark ? "border-zinc-700 bg-zinc-950 text-white" : "border-[#E8E4DC] bg-white text-[#17191D]")}
                        />
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <span className={cn("text-[11px]", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                        {smtpVerifyMessage ? (
                          <span className={smtpVerifyMessage.startsWith('Error') ? 'text-red-500' : 'text-emerald-600 font-semibold'}>
                            {smtpVerifyMessage}
                          </span>
                        ) : 'Click verify to test server connectivity.'}
                      </span>
                      <button
                        type="button"
                        onClick={handleVerifySmtp}
                        disabled={isVerifyingSmtp}
                        className={cn("px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5", isDark ? "bg-white text-[#17191D] hover:bg-zinc-200" : "bg-[#17191D] text-white hover:bg-[#2a2d35]")}
                      >
                        <RefreshCw size={12} className={isVerifyingSmtp ? "animate-spin" : ""} />
                        <span>{isVerifyingSmtp ? 'Verifying...' : 'Verify Connection'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {emailEngineTab === 'limits' && (
                <div className="space-y-5 text-xs">
                  {/* Daily Limit */}
                  <div className={cn("p-4 rounded-2xl border space-y-2", isDark ? "border-zinc-800" : "border-[#E8E4DC] bg-[#F8F7F4]")}>
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-bold text-sm">Daily Send Limit</span>
                        <p className={cn("text-[11px]", isDark ? "text-zinc-400" : "text-[#777A80]")}>Maximum outbound outreach emails per 24-hour cycle.</p>
                      </div>
                      <span className="font-black text-[#FF9B35] text-sm font-mono">{rateLimits.dailyLimit} / day</span>
                    </div>
                    <input
                      type="range"
                      min={50}
                      max={1000}
                      step={25}
                      value={rateLimits.dailyLimit}
                      onChange={(e) => setRateLimits({ ...rateLimits, dailyLimit: Number(e.target.value) })}
                      className="w-full accent-[#FF9B35]"
                    />
                  </div>

                  {/* Delay Between Dispatches */}
                  <div className={cn("p-4 rounded-2xl border space-y-2", isDark ? "border-zinc-800" : "border-[#E8E4DC] bg-[#F8F7F4]")}>
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-bold text-sm">Anti-Spam Dispatch Delay</span>
                        <p className={cn("text-[11px]", isDark ? "text-zinc-400" : "text-[#777A80]")}>Randomized wait interval between consecutive email sends to preserve sender score.</p>
                      </div>
                      <span className="font-black text-[#FF9B35] text-sm font-mono">{rateLimits.delaySeconds}s delay</span>
                    </div>
                    <input
                      type="range"
                      min={1.0}
                      max={5.0}
                      step={0.5}
                      value={rateLimits.delaySeconds}
                      onChange={(e) => setRateLimits({ ...rateLimits, delaySeconds: Number(e.target.value) })}
                      className="w-full accent-[#FF9B35]"
                    />
                  </div>

                  {/* Toggles */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className={cn("p-4 rounded-2xl border flex items-center justify-between cursor-pointer", isDark ? "border-zinc-800" : "border-[#E8E4DC] bg-[#F8F7F4]")}>
                      <div>
                        <span className={cn("font-bold", isDark ? "text-zinc-200" : "text-[#17191D]")}>Open Tracking Pixel</span>
                        <p className={cn("text-[11px]", isDark ? "text-zinc-400" : "text-[#777A80]")}>Embed 1x1 transparent deliverability beacon</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={rateLimits.trackOpens}
                        onChange={(e) => setRateLimits({ ...rateLimits, trackOpens: e.target.checked })}
                        className="w-4 h-4 accent-[#FF9B35] rounded"
                      />
                    </label>

                    <label className={cn("p-4 rounded-2xl border flex items-center justify-between cursor-pointer", isDark ? "border-zinc-800" : "border-[#E8E4DC] bg-[#F8F7F4]")}>
                      <div>
                        <span className={cn("font-bold", isDark ? "text-zinc-200" : "text-[#17191D]")}>Link Click Tracking</span>
                        <p className={cn("text-[11px]", isDark ? "text-zinc-400" : "text-[#777A80]")}>Track recipient clicks on appointment links</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={rateLimits.trackClicks}
                        onChange={(e) => setRateLimits({ ...rateLimits, trackClicks: e.target.checked })}
                        className="w-4 h-4 accent-[#FF9B35] rounded"
                      />
                    </label>
                  </div>
                </div>
              )}

              {emailEngineTab === 'logs' && (
                <div className="space-y-3">
                  {dispatchLogs.length === 0 ? (
                    <div className={cn("text-center py-12", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                      <Clock size={28} className="mx-auto mb-2 opacity-40" />
                      <p className="font-semibold text-xs">No outreach emails dispatched yet.</p>
                      <p className="text-[11px]">Select prospects and click "Push to Outreach Cadence" to start sending.</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {dispatchLogs.map((log) => (
                        <div key={log.id} className={cn("p-3.5 rounded-2xl border flex items-center justify-between gap-4 text-xs", isDark ? "border-zinc-800" : "border-[#E8E4DC] bg-[#F8F7F4]")}>
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className={cn("font-bold", isDark ? "text-white" : "text-[#17191D]")}>{log.recipientName}</span>
                              <span className={cn("font-mono text-[11px]", isDark ? "text-zinc-400" : "text-[#777A80]")}>&lt;{log.recipientEmail}&gt;</span>
                            </div>
                            <div className={cn("text-[11px] font-medium", isDark ? "text-zinc-400" : "text-[#52545A]")}>{log.subject}</div>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="text-emerald-600 font-bold text-[11px]">
                              {log.status}
                            </span>
                            <span className={cn("text-[10px]", isDark ? "text-zinc-400" : "text-[#777A80]")}>· {log.provider}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className={cn("p-4 border-t flex items-center justify-between", isDark ? "border-zinc-800 bg-zinc-950/60" : "border-[#E8E4DC] bg-[#F8F7F4]")}>
              <span className={cn("text-xs", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                Active Provider: <strong className={isDark ? "text-zinc-200" : "text-[#17191D]"}>{activeProvider === 'gmail' ? 'Google / Gmail API' : 'Custom SMTP Relay'}</strong>
              </span>
              <button
                onClick={() => {
                  setIsEmailEngineOpen(false);
                  toast.success('Email Engine configuration saved!');
                }}
                className={cn("px-5 py-2 rounded-full text-xs font-bold transition-all shadow-xs cursor-pointer", isDark ? "bg-white hover:bg-zinc-200 text-[#17191D]" : "bg-[#17191D] hover:bg-[#2a2d35] text-white")}
              >
                Save & Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. LAUNCH OUTREACH CADENCE MODAL */}
      {isLaunchModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className={cn(
            "w-full max-w-2xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh]",
            isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
          )}>
            {/* Header */}
            <div className={cn("p-6 border-b flex items-center justify-between", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
              <div>
                <h2 className="text-lg font-extrabold flex items-center gap-2">
                  <Send size={16} className="text-[#FF9B35]" />
                  <span>Launch Outreach Cadence ({selectedLeadIds.length} Prospects)</span>
                </h2>
                <p className={cn("text-xs mt-0.5", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                  Direct personalized cold email sequence dispatched via {activeProvider === 'gmail' ? 'Google / Gmail API' : 'Custom SMTP Relay'}.
                </p>
              </div>
              <button
                onClick={() => setIsLaunchModalOpen(false)}
                className={cn("p-2 rounded-full transition-colors cursor-pointer", isDark ? "hover:bg-zinc-800 text-zinc-400" : "hover:bg-[#F2EFE9] text-[#777A80]")}
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto flex-1 space-y-4 text-xs">
              {/* Campaign Angle Selector */}
              <div>
                <label className={cn("block text-[11px] font-bold mb-1.5 uppercase", isDark ? "text-zinc-400" : "text-[#777A80]")}>Outreach Framework</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'direct', label: 'Direct Value Hook' },
                    { id: 'inquiry', label: 'Strategic Inquiry' },
                    { id: 'casestudy', label: 'Case Study & Proof' }
                  ].map(angle => (
                    <button
                      key={angle.id}
                      onClick={() => setCampaignAngle(angle.id as any)}
                      className={cn(
                        "py-2 px-3 rounded-full border text-xs font-bold transition-all cursor-pointer text-center",
                        campaignAngle === angle.id
                          ? isDark ? "bg-white text-[#17191D] border-white" : "bg-[#17191D] text-white border-[#17191D]"
                          : isDark ? "border-zinc-700 hover:bg-zinc-800 text-zinc-300" : "border-[#E8E4DC] hover:bg-[#F2EFE9] text-[#52545A]"
                      )}
                    >
                      {angle.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Subject Line */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className={cn("text-[11px] font-bold uppercase", isDark ? "text-zinc-400" : "text-[#777A80]")}>Subject Line</label>
                  <div className="flex items-center gap-1">
                    {['{{first_name}}', '{{company}}', '{{industry}}'].map(tag => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setEmailSubject(prev => prev + ' ' + tag)}
                        className={cn("text-[10px] px-2 py-0.5 rounded-full font-mono cursor-pointer", isDark ? "bg-zinc-800 text-zinc-300 hover:bg-zinc-700" : "bg-[#F2EFE9] text-[#52545A] hover:bg-[#E8E4DC]")}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="text"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  className={cn("w-full px-3.5 py-2.5 rounded-xl border text-xs font-medium outline-none focus:border-[#FF9B35]", isDark ? "border-zinc-700 bg-zinc-950 text-white" : "border-[#E8E4DC] bg-[#F8F7F4] text-[#17191D]")}
                />
              </div>

              {/* Body Text */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className={cn("text-[11px] font-bold uppercase", isDark ? "text-zinc-400" : "text-[#777A80]")}>Email Copy</label>
                  <div className="flex items-center gap-1">
                    {['{{first_name}}', '{{company}}', '{{sender_name}}'].map(tag => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => setEmailBody(prev => prev + ' ' + tag)}
                        className={cn("text-[10px] px-2 py-0.5 rounded-full font-mono cursor-pointer", isDark ? "bg-zinc-800 text-zinc-300 hover:bg-zinc-700" : "bg-[#F2EFE9] text-[#52545A] hover:bg-[#E8E4DC]")}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  rows={6}
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  className={cn("w-full p-3.5 rounded-xl border text-xs font-normal leading-relaxed outline-none focus:border-[#FF9B35]", isDark ? "border-zinc-700 bg-zinc-950 text-white" : "border-[#E8E4DC] bg-[#F8F7F4] text-[#17191D]")}
                />
              </div>

              {/* Optional Estimated Deal Value for CRM Sync */}
              <div>
                <label className={cn("block text-[11px] font-bold mb-1 uppercase", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                  Estimated Deal Value in CRM ($ USD, optional)
                </label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={outreachDealValue}
                  onChange={(e) => setOutreachDealValue(Math.max(0, Number(e.target.value) || 0))}
                  placeholder="0"
                  className={cn("w-full px-3.5 py-2 rounded-xl border text-xs font-mono outline-none focus:border-[#FF9B35]", isDark ? "border-zinc-700 bg-zinc-950 text-white" : "border-[#E8E4DC] bg-[#F8F7F4] text-[#17191D]")}
                />
              </div>

              {/* Live Preview for First Lead */}
              {selectedLeadIds.length > 0 && (
                <div className={cn("p-4 rounded-2xl border space-y-2", isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]")}>
                  <div className={cn("text-[10px] font-bold uppercase tracking-wider flex items-center justify-between", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                    <span>Live Preview for First Recipient</span>
                    <span className="text-[#FF9B35] font-bold">{leads.find(l => l.id === selectedLeadIds[0])?.email}</span>
                  </div>
                  <div className={cn("font-bold text-xs", isDark ? "text-white" : "text-[#17191D]")}>
                    Subject: {emailSubject.replace(/\{\{company\}\}/gi, leads.find(l => l.id === selectedLeadIds[0])?.company || 'Your Company')}
                  </div>
                  <div className={cn("text-[11px] whitespace-pre-wrap leading-relaxed", isDark ? "text-zinc-300" : "text-[#52545A]")}>
                    {emailBody
                      .replace(/\{\{first_name\}\}/gi, leads.find(l => l.id === selectedLeadIds[0])?.name.split(' ')[0] || 'there')
                      .replace(/\{\{company\}\}/gi, leads.find(l => l.id === selectedLeadIds[0])?.company || 'Your Company')
                      .replace(/\{\{industry\}\}/gi, leads.find(l => l.id === selectedLeadIds[0])?.industry || 'your industry')
                      .replace(/\{\{sender_name\}\}/gi, smtpConfig.senderName || activeUserName)
                    }
                  </div>
                </div>
              )}

              {/* Progress bar during dispatch */}
              {isDispatching && (
                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-[#FF9B35] flex items-center gap-1.5">
                      <RefreshCw size={13} className="animate-spin" />
                      <span>Dispatching Outreach Cadence...</span>
                    </span>
                    <span>{dispatchProgress}%</span>
                  </div>
                  <div className={cn("w-full h-2.5 rounded-full overflow-hidden", isDark ? "bg-zinc-800" : "bg-[#E8E4DC]")}>
                    <div
                      className="h-full bg-nc-gradient transition-all duration-150"
                      style={{ width: `${dispatchProgress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className={cn("p-4 border-t flex items-center justify-between", isDark ? "border-zinc-800 bg-zinc-950/60" : "border-[#E8E4DC] bg-[#F8F7F4]")}>
              <button
                type="button"
                onClick={() => {
                  toast.success(`Sent sample test email to ${activeUserEmail}!`);
                }}
                className={cn("px-4 py-2 rounded-full border text-xs font-bold cursor-pointer transition-colors", isDark ? "border-zinc-700 hover:bg-zinc-800 text-zinc-200" : "border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]")}
              >
                Send Test to Myself
              </button>

              <button
                type="button"
                disabled={isDispatching}
                onClick={handleLaunchOutreach}
                className="px-6 py-2.5 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold transition-all shadow-sm cursor-pointer flex items-center gap-2 disabled:opacity-50"
              >
                <Send size={13} />
                <span>{isDispatching ? 'Sending Outreach...' : `Launch Outreach (${selectedLeadIds.length})`}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. PROSPECT DETAILS DRAWER / MODAL */}
      {selectedLeadForDetail && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className={cn(
            "w-full max-w-lg rounded-3xl border shadow-2xl p-6 space-y-4",
            isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
          )}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={cn("w-12 h-12 rounded-full bg-gradient-to-tr flex items-center justify-center text-white font-bold text-sm", selectedLeadForDetail.avatarColor)}>
                  {selectedLeadForDetail.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                </div>
                <div>
                  <h3 className="font-extrabold text-base">{selectedLeadForDetail.name}</h3>
                  <p className={cn("text-xs", isDark ? "text-zinc-400" : "text-[#777A80]")}>{selectedLeadForDetail.title}</p>
                </div>
              </div>
              <button onClick={() => setSelectedLeadForDetail(null)} className={cn("p-1.5 rounded-full transition-colors cursor-pointer", isDark ? "text-zinc-400 hover:bg-zinc-800" : "text-[#777A80] hover:bg-[#F2EFE9]")}>
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs pt-2">
              <div className={cn("p-3 rounded-2xl border", isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]")}>
                <span className={cn("text-[10px] uppercase font-bold", isDark ? "text-zinc-400" : "text-[#777A80]")}>Company</span>
                <div className={cn("font-bold mt-0.5", isDark ? "text-white" : "text-[#17191D]")}>{selectedLeadForDetail.company}</div>
              </div>
              <div className={cn("p-3 rounded-2xl border", isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]")}>
                <span className={cn("text-[10px] uppercase font-bold", isDark ? "text-zinc-400" : "text-[#777A80]")}>ICP Match Score</span>
                <div className="font-bold text-emerald-600 mt-0.5">{selectedLeadForDetail.matchScore}% Match</div>
              </div>
              <div className={cn("p-3 rounded-2xl border", isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]")}>
                <span className={cn("text-[10px] uppercase font-bold", isDark ? "text-zinc-400" : "text-[#777A80]")}>Email</span>
                <div className={cn("font-mono mt-0.5 truncate", isDark ? "text-white" : "text-[#17191D]")}>{selectedLeadForDetail.email || 'Not published'}</div>
              </div>
              <div className={cn("p-3 rounded-2xl border", isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]")}>
                <span className={cn("text-[10px] uppercase font-bold", isDark ? "text-zinc-400" : "text-[#777A80]")}>Phone</span>
                <div className={cn("font-mono mt-0.5", isDark ? "text-white" : "text-[#17191D]")}>{selectedLeadForDetail.phone || 'Not published'}</div>
              </div>
            </div>

            {(selectedLeadForDetail.fitReason || selectedLeadForDetail.sourceUrl) && (
              <div className={cn("p-3.5 rounded-2xl border space-y-2 text-xs", isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]")}>
                {selectedLeadForDetail.fitReason && (
                  <p className={isDark ? "text-zinc-300" : "text-[#52545A]"}>{selectedLeadForDetail.fitReason}</p>
                )}
                {selectedLeadForDetail.sourceUrl && (
                  <a
                    href={selectedLeadForDetail.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-[#FF9B35] hover:underline"
                  >
                    <span>Verify public source ({selectedLeadForDetail.platformFound || 'Web Record'})</span>
                    <ExternalLink size={12} />
                  </a>
                )}
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                onClick={() => setSelectedLeadForDetail(null)}
                className={cn("px-4 py-2 rounded-full border text-xs font-bold cursor-pointer", isDark ? "border-zinc-700 hover:bg-zinc-800" : "border-[#E8E4DC] hover:bg-[#F2EFE9]")}
              >
                Close
              </button>
              <button
                onClick={() => {
                  setSelectedLeadIds([selectedLeadForDetail.id]);
                  setSelectedLeadForDetail(null);
                  setIsLaunchModalOpen(true);
                }}
                className="px-5 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold cursor-pointer"
              >
                Start Outreach
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
