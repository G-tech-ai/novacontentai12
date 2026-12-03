import React, { useEffect, useState } from 'react';
import {
  Settings as SettingsIcon,
  Save,
  Shield,
  CreditCard,
  Award,
  Zap,
  User as UserIcon,
  Globe,
  ExternalLink,
  Copy,
  RefreshCw,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { BusinessProfile, BusinessBlueprint } from '../../types/business';
import { useBrandContext } from '../../contexts/BrandContext';
import { toast } from 'react-toastify';
import { UserProfile } from '../UserProfile';
import { useAuth } from '../../contexts/AuthContext';
import { ActivateAppSumoButton } from '../auth/ActivateAppSumoButton';
import { AppSumoTierBadge } from './AppSumoTierBadge';
import {
  DomainBindingRecord,
  DomainPlatformConfig,
  PublishedSiteRecord,
  fetchMyDomainsAndSites,
  removeCustomDomainBinding,
  verifyCustomDomainBinding,
} from '../../services/domainService';

interface SettingsViewProps {
  isDark: boolean;
  profile?: BusinessProfile | null;
  blueprint?: BusinessBlueprint | null;
  onSaveProfile?: (updated: BusinessProfile) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  isDark,
  profile,
  blueprint,
  onSaveProfile,
}) => {
  const { user, credits, plan, appsumoTier, monthlyAllowance, nextCreditResetAt, creditResetType, openRedeemModal } = useAuth();
  const { setBlueprint } = useBrandContext();
  const [activeTab, setActiveTab] = useState<'profile' | 'billing' | 'domains' | 'general'>('profile');
  const [isSaving, setIsSaving] = useState(false);

  const [domainConfig, setDomainConfig] = useState<DomainPlatformConfig | null>(null);
  const [publishedSites, setPublishedSites] = useState<PublishedSiteRecord[]>([]);
  const [domainBindings, setDomainBindings] = useState<DomainBindingRecord[]>([]);
  const [isLoadingDomains, setIsLoadingDomains] = useState(false);
  const [verifyingBindingId, setVerifyingBindingId] = useState<string | null>(null);

  const loadDomains = async () => {
    if (!user?.uid) return;
    setIsLoadingDomains(true);
    try {
      const res = await fetchMyDomainsAndSites();
      setDomainConfig(res.config);
      setPublishedSites(res.sites);
      setDomainBindings(res.bindings);
    } catch (err: any) {
      toast.error(err?.message || 'Could not load domains.');
    } finally {
      setIsLoadingDomains(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'domains' && user?.uid) {
      loadDomains();
    }
  }, [activeTab, user?.uid]);

  const handleVerifyBinding = async (bindingId: string) => {
    setVerifyingBindingId(bindingId);
    try {
      const updated = await verifyCustomDomainBinding(bindingId);
      setDomainBindings((prev) =>
        prev.map((b) => (b.id === updated.id ? updated : b))
      );
      if (updated.txtVerified && updated.routingVerified) {
        toast.success(`${updated.hostname} verified and active!`);
      } else {
        toast.info('DNS check ran — records are still propagating.');
      }
    } catch (err: any) {
      toast.error(err?.message || 'DNS verification check failed.');
    } finally {
      setVerifyingBindingId(null);
    }
  };

  const handleDisconnectBinding = async (bindingId: string) => {
    try {
      await removeCustomDomainBinding(bindingId);
      setDomainBindings((prev) => prev.filter((b) => b.id !== bindingId));
      toast.success('Custom domain disconnected.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to disconnect domain.');
    }
  };

  const [formData, setFormData] = useState({
    businessName: blueprint?.businessName || profile?.businessName || '',
    industry: blueprint?.niche || profile?.industry || '',
    businessType: profile?.businessType || 'Software / Services',
    preferredTone: blueprint?.brandTone || profile?.preferredTone || 'Clear & Direct',
    targetAudience: blueprint?.targetAudience || profile?.targetAudience || '',
    primaryMarket: profile?.primaryMarket || 'Global',
  });

  const handleSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsSaving(true);
    try {
      if (onSaveProfile) {
        onSaveProfile({
          ...(profile || {
            businessName: '',
            industry: '',
            businessType: 'Software / Services',
            preferredTone: 'Clear & Direct',
            targetAudience: '',
            primaryMarket: 'Global',
            websiteUrl: '',
            email: '',
          }),
          businessName: formData.businessName.trim() || 'My Brand',
          industry: formData.industry.trim(),
          businessType: formData.businessType.trim(),
          preferredTone: formData.preferredTone.trim(),
          targetAudience: formData.targetAudience.trim(),
          primaryMarket: formData.primaryMarket.trim(),
        });
      }

      if (blueprint) {
        setBlueprint({
          ...blueprint,
          businessName: formData.businessName.trim() || blueprint.businessName,
          niche: formData.industry.trim() || blueprint.niche,
          brandTone: formData.preferredTone.trim() || blueprint.brandTone,
          targetAudience: formData.targetAudience.trim() || blueprint.targetAudience,
        });
      }

      toast.success('Workspace brand defaults saved.');
    } finally {
      setIsSaving(false);
    }
  };

  const tabs = [
    { id: 'profile', label: 'Account & Verification', icon: UserIcon },
    { id: 'billing', label: 'Billing & AppSumo License', icon: CreditCard },
    { id: 'domains', label: 'Domains & Hosting', icon: Globe },
    { id: 'general', label: 'Workspace Brand Defaults', icon: SettingsIcon },
  ] as const;

  const surfaceClass = isDark
    ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
    : 'bg-white border-[#E8E4DC] text-[#17191D] shadow-xs';

  const subtleCardClass = isDark
    ? 'bg-zinc-950 border-zinc-800'
    : 'bg-[#F8F7F4] border-[#E8E4DC]';

  const inputClass = isDark
    ? 'w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#FF9B35]'
    : 'w-full bg-[#F8F7F4] border border-[#E8E4DC] rounded-xl px-3.5 py-2.5 text-sm text-[#17191D] placeholder:text-[#777A80] focus:outline-none focus:border-[#FF9B35] focus:bg-white';

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-16 text-left">
      {/* Header Bar */}
      <div
        className={cn(
          'rounded-3xl border p-6 sm:p-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 transition-colors',
          surfaceClass
        )}
      >
        <div>
          <div className={cn('text-xs font-medium mb-1', isDark ? 'text-zinc-400' : 'text-[#777A80]')}>
            Workspace / Settings &amp; Licensing
          </div>
          <h1 className={cn('text-xl sm:text-2xl font-bold tracking-tight', isDark ? 'text-white' : 'text-[#17191D]')}>
            Account &amp; Workspace Settings
          </h1>
          <p className={cn('text-sm mt-1', isDark ? 'text-zinc-400' : 'text-[#52545A]')}>
            Manage your account verification, AppSumo license tier, credit balance, and default brand profile.
          </p>
        </div>

        {activeTab === 'general' && (
          <button
            type="button"
            onClick={() => handleSave()}
            disabled={isSaving}
            className={cn(
              'px-5 py-2.5 rounded-full text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap disabled:opacity-50 shadow-xs',
              isDark
                ? 'bg-white hover:bg-zinc-200 text-[#17191D]'
                : 'bg-[#17191D] hover:bg-[#262930] text-white'
            )}
          >
            <Save size={14} />
            <span>{isSaving ? 'Saving...' : 'Save Defaults'}</span>
          </button>
        )}
      </div>

      {/* Segmented Tabs (Strictly real, functional tabs) */}
      <div
        className={cn(
          'inline-flex flex-wrap items-center rounded-full border p-1 gap-1',
          isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-[#FFFFFF] border-[#E8E4DC]'
        )}
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isSel = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0',
                isSel
                  ? isDark
                    ? 'bg-white text-[#17191D] shadow-xs'
                    : 'bg-[#17191D] text-white shadow-xs'
                  : isDark
                  ? 'text-zinc-400 hover:text-zinc-200'
                  : 'text-[#52545A] hover:text-[#17191D]'
              )}
            >
              <Icon size={14} className={isSel ? 'text-[#FF9B35]' : 'opacity-70'} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'profile' && <UserProfile isDark={isDark} />}

      {activeTab === 'billing' && (
        <div className={cn('rounded-3xl border p-6 sm:p-7 space-y-6 transition-colors', surfaceClass)}>
          <div
            className={cn(
              'flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b',
              isDark ? 'border-zinc-800' : 'border-[#E8E4DC]'
            )}
          >
            <div>
              <h2 className={cn('text-base font-bold flex items-center gap-2', isDark ? 'text-white' : 'text-[#17191D]')}>
                <CreditCard className="w-4 h-4 text-[#FF9B35]" />
                <span>Billing, Credits &amp; AppSumo Licensing</span>
              </h2>
              <p className={cn('text-sm mt-1', isDark ? 'text-zinc-400' : 'text-[#52545A]')}>
                View your active plan, live AI credit balance, and connect or sync your AppSumo license.
              </p>
            </div>
            <AppSumoTierBadge tier={appsumoTier} isDark={isDark} showWhenNone />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className={cn('p-4 rounded-2xl border', subtleCardClass)}>
              <div className={cn('text-xs mb-1 flex items-center gap-1.5', isDark ? 'text-zinc-400' : 'text-[#777A80]')}>
                <Shield className="w-3.5 h-3.5 text-[#FF9B35]" />
                <span>Current Plan</span>
              </div>
              <div className={cn('text-sm font-bold truncate', isDark ? 'text-white' : 'text-[#17191D]')}>
                {plan}
              </div>
            </div>

            <div className={cn('p-4 rounded-2xl border', subtleCardClass)}>
              <div className={cn('text-xs mb-1 flex items-center gap-1.5', isDark ? 'text-zinc-400' : 'text-[#777A80]')}>
                <Zap className="w-3.5 h-3.5 text-[#FF9B35]" />
                <span>Credit Balance</span>
              </div>
              <div className={cn('text-xl font-bold font-mono tabular-nums', isDark ? 'text-[#FF9B35]' : 'text-[#17191D]')}>
                {credits.toLocaleString()}
              </div>
              <div className={cn('text-[11px] mt-1', isDark ? 'text-zinc-400' : 'text-[#777A80]')}>
                {creditResetType === 'monthly_recurring' && monthlyAllowance
                  ? `${monthlyAllowance.toLocaleString()} / mo · ${nextCreditResetAt ? `Resets ${new Date(nextCreditResetAt).toLocaleDateString()}` : 'Resets monthly (no rollover)'}`
                  : creditResetType === 'trial_one_time'
                  ? '300 one-time trial evaluation credits'
                  : 'One-time partner credit balance'}
              </div>
            </div>

            <div className={cn('p-4 rounded-2xl border', subtleCardClass)}>
              <div className={cn('text-xs mb-1 flex items-center gap-1.5', isDark ? 'text-zinc-400' : 'text-[#777A80]')}>
                <Award className="w-3.5 h-3.5 text-[#FF9B35]" />
                <span>AppSumo Tier</span>
              </div>
              <div className={cn('text-sm font-bold', isDark ? 'text-[#FF9B35]' : 'text-[#17191D]')}>
                {appsumoTier}
              </div>
            </div>
          </div>

          <div
            className={cn(
              'p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4',
              subtleCardClass
            )}
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-[#FF9B35]" />
                <h3 className={cn('text-sm font-bold', isDark ? 'text-white' : 'text-[#17191D]')}>
                  AppSumo License Activation
                </h3>
              </div>
              <p className={cn('text-sm max-w-xl leading-relaxed', isDark ? 'text-zinc-400' : 'text-[#52545A]')}>
                Purchased NovaContentAI on AppSumo? Connect your AppSumo account via OAuth to activate Tier 1 (5,000/mo), Tier 2 (15,000/mo), or Tier 3 (35,000/mo)—credits reset monthly for life.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <ActivateAppSumoButton variant="obsidian" />
              <button
                type="button"
                onClick={() => openRedeemModal('monthly')}
                className={cn(
                  'px-4 py-2.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0',
                  isDark
                    ? 'bg-zinc-800 hover:bg-zinc-700 border-zinc-700 text-zinc-100'
                    : 'bg-white hover:bg-[#F2EFE9] border-[#E8E4DC] text-[#17191D]'
                )}
              >
                View Monthly Plans
              </button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'domains' && (
        <div className={cn('rounded-3xl border p-6 sm:p-7 space-y-6 transition-colors', surfaceClass)}>
          <div
            className={cn(
              'flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b',
              isDark ? 'border-zinc-800' : 'border-[#E8E4DC]'
            )}
          >
            <div>
              <h2 className={cn('text-base font-bold flex items-center gap-2', isDark ? 'text-white' : 'text-[#17191D]')}>
                <Globe className="w-4 h-4 text-[#FF9B35]" />
                <span>Published Subdomains &amp; Custom Domains</span>
              </h2>
              <p className={cn('text-sm mt-1', isDark ? 'text-zinc-400' : 'text-[#52545A]')}>
                Manage your live hosted pages, DNS verification status, and custom domain routing.
              </p>
            </div>
            <button
              type="button"
              onClick={loadDomains}
              disabled={isLoadingDomains}
              className={cn(
                'px-4 py-2 rounded-full text-xs font-semibold border flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap disabled:opacity-50 transition-colors',
                isDark
                  ? 'bg-zinc-950 border-zinc-800 hover:bg-zinc-800 text-zinc-200'
                  : 'bg-[#F8F7F4] border-[#E8E4DC] hover:bg-[#F2EFE9] text-[#17191D]'
              )}
            >
              <RefreshCw className={cn('w-3.5 h-3.5', isLoadingDomains && 'animate-spin')} />
              <span>Refresh</span>
            </button>
          </div>

          {domainConfig && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className={cn('p-4 rounded-2xl border', subtleCardClass)}>
                <div className={cn('text-xs mb-1', isDark ? 'text-zinc-400' : 'text-[#777A80]')}>
                  Platform Subdomain Base
                </div>
                <div className={cn('text-sm font-mono font-bold', isDark ? 'text-white' : 'text-[#17191D]')}>
                  *.{domainConfig.subdomainBaseDomain}
                </div>
              </div>
              <div className={cn('p-4 rounded-2xl border', subtleCardClass)}>
                <div className={cn('text-xs mb-1', isDark ? 'text-zinc-400' : 'text-[#777A80]')}>
                  Custom Domain CNAME Target
                </div>
                <div className={cn('text-sm font-mono font-bold', isDark ? 'text-white' : 'text-[#17191D]')}>
                  {domainConfig.cnameTarget}
                </div>
              </div>
            </div>
          )}

          {/* Published Subdomain Sites */}
          <div className="space-y-3">
            <h3 className={cn('text-xs font-bold tracking-tight tabular-nums', isDark ? 'text-zinc-300' : 'text-[#52545A]')}>
              Published Subdomain Sites ({publishedSites.length})
            </h3>
            {isLoadingDomains ? (
              <div className="text-xs text-[#777A80] py-4">Loading hosted sites...</div>
            ) : publishedSites.length === 0 ? (
              <div className={cn('p-5 rounded-2xl border text-xs', subtleCardClass, isDark ? 'text-zinc-400' : 'text-[#52545A]')}>
                No published sites yet. Open <strong>Page Architect</strong> or <strong>Campaign Studio</strong> and click <strong>Publish / Domain</strong> to deploy your first live site.
              </div>
            ) : (
              <div className="space-y-2.5">
                {publishedSites.map((site) => {
                  const previewPath = `/site/${site.subdomainSlug}`;
                  return (
                    <div
                      key={site.id}
                      className={cn(
                        'p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3',
                        subtleCardClass
                      )}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={cn('text-sm font-bold truncate', isDark ? 'text-white' : 'text-[#17191D]')}>
                            {site.businessName}
                          </span>
                          <span aria-hidden="true" className="text-zinc-400">·</span>
                          <span className={cn('text-xs font-semibold', isDark ? 'text-emerald-400' : 'text-emerald-700')}>
                            Live
                          </span>
                        </div>
                        <div className={cn('text-xs font-mono truncate', isDark ? 'text-zinc-400' : 'text-[#52545A]')}>
                          {previewPath} · {site.subdomainHostname}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(`${window.location.origin}${previewPath}`);
                            toast.success('Copied hosted URL');
                          }}
                          className={cn(
                            'px-3.5 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0',
                            isDark
                              ? 'bg-zinc-900 border-zinc-700 text-zinc-200 hover:bg-zinc-800'
                              : 'bg-white border-[#E8E4DC] text-[#17191D] hover:bg-[#F2EFE9]'
                          )}
                        >
                          <Copy className="w-3 h-3" />
                          <span>Copy URL</span>
                        </button>
                        <a
                          href={previewPath}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={cn(
                            'px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors',
                            isDark
                              ? 'bg-white hover:bg-zinc-200 text-[#17191D]'
                              : 'bg-[#17191D] hover:bg-[#262930] text-white'
                          )}
                        >
                          <span>Open Site</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Connected Custom Domains */}
          <div className="space-y-3">
            <h3 className={cn('text-xs font-bold tracking-tight tabular-nums', isDark ? 'text-zinc-300' : 'text-[#52545A]')}>
              Custom Domains ({domainBindings.filter((b) => b.type === 'custom').length})
            </h3>
            {domainBindings.filter((b) => b.type === 'custom').length === 0 ? (
              <div className={cn('p-5 rounded-2xl border text-xs', subtleCardClass, isDark ? 'text-zinc-400' : 'text-[#52545A]')}>
                No custom domains connected yet.
              </div>
            ) : (
              <div className="space-y-3">
                {domainBindings
                  .filter((b) => b.type === 'custom')
                  .map((binding) => (
                    <div
                      key={binding.id}
                      className={cn('p-4 rounded-2xl border space-y-3', subtleCardClass)}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap text-xs">
                            <span className={cn('text-sm font-mono font-bold', isDark ? 'text-white' : 'text-[#17191D]')}>
                              {binding.hostname}
                            </span>
                            <span aria-hidden="true" className="text-zinc-400">·</span>
                            <span
                              className={cn(
                                'font-semibold',
                                binding.txtVerified
                                  ? isDark ? 'text-emerald-400' : 'text-emerald-700'
                                  : isDark ? 'text-amber-400' : 'text-amber-700'
                              )}
                            >
                              {binding.txtVerified ? 'TXT Verified' : 'TXT Pending'}
                            </span>
                            <span aria-hidden="true" className="text-zinc-400">·</span>
                            <span
                              className={cn(
                                'font-semibold',
                                binding.routingVerified
                                  ? isDark ? 'text-emerald-400' : 'text-emerald-700'
                                  : isDark ? 'text-amber-400' : 'text-amber-700'
                              )}
                            >
                              {binding.routingVerified ? 'CNAME/A Verified' : 'Routing Pending'}
                            </span>
                          </div>
                          <div className={cn('text-[11px] font-mono', isDark ? 'text-zinc-400' : 'text-[#52545A]')}>
                            TXT: {binding.txtHost} → {binding.verificationToken}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleVerifyBinding(binding.id)}
                            disabled={verifyingBindingId === binding.id}
                            className={cn(
                              'px-4 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 transition-colors',
                              isDark
                                ? 'bg-white hover:bg-zinc-200 text-[#17191D]'
                                : 'bg-[#17191D] hover:bg-[#262930] text-white'
                            )}
                          >
                            <RefreshCw className={cn('w-3 h-3', verifyingBindingId === binding.id && 'animate-spin')} />
                            <span>{verifyingBindingId === binding.id ? 'Checking...' : 'Verify DNS'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDisconnectBinding(binding.id)}
                            className="px-3 py-1.5 rounded-full border border-rose-500/30 text-rose-600 hover:bg-rose-500/10 text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                      {binding.txtVerified && binding.routingVerified && (
                        <div className="flex items-center gap-1.5 text-xs text-emerald-600 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Active and routing traffic to your published site.</span>
                        </div>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'general' && (
        <form
          onSubmit={handleSave}
          className={cn('rounded-3xl border p-6 sm:p-7 space-y-5 transition-colors', surfaceClass)}
        >
          <div className="space-y-4 max-w-2xl">
            <div>
              <label className={cn('block text-xs font-semibold mb-1.5', isDark ? 'text-zinc-300' : 'text-[#17191D]')}>
                Workspace / Brand Name
              </label>
              <input
                type="text"
                value={formData.businessName}
                onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
                placeholder="e.g. Acme Growth Studio"
                className={inputClass}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={cn('block text-xs font-semibold mb-1.5', isDark ? 'text-zinc-300' : 'text-[#17191D]')}>
                  Industry / Niche
                </label>
                <input
                  type="text"
                  value={formData.industry}
                  onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                  placeholder="e.g. B2B SaaS, Coaching, Agency"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={cn('block text-xs font-semibold mb-1.5', isDark ? 'text-zinc-300' : 'text-[#17191D]')}>
                  Business Model
                </label>
                <input
                  type="text"
                  value={formData.businessType}
                  onChange={(e) => setFormData({ ...formData, businessType: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className={cn('block text-xs font-semibold mb-1.5', isDark ? 'text-zinc-300' : 'text-[#17191D]')}>
                Brand Tone &amp; Voice
              </label>
              <input
                type="text"
                value={formData.preferredTone}
                onChange={(e) => setFormData({ ...formData, preferredTone: e.target.value })}
                className={inputClass}
              />
            </div>

            <div>
              <label className={cn('block text-xs font-semibold mb-1.5', isDark ? 'text-zinc-300' : 'text-[#17191D]')}>
                Target Audience (ICP)
              </label>
              <textarea
                rows={3}
                value={formData.targetAudience}
                onChange={(e) => setFormData({ ...formData, targetAudience: e.target.value })}
                className={cn(inputClass, 'resize-none')}
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isSaving}
                className={cn(
                  'px-6 py-2.5 rounded-full text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shadow-xs',
                  isDark
                    ? 'bg-white hover:bg-zinc-200 text-[#17191D]'
                    : 'bg-[#17191D] hover:bg-[#262930] text-white'
                )}
              >
                {isSaving ? 'Saving...' : 'Save Workspace Brand Defaults'}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
};
