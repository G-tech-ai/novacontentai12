import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  X
} from 'lucide-react';
import { toast } from 'react-toastify';
import { cn } from '../../lib/utils';
import {
  DomainBindingRecord,
  DomainPlatformConfig,
  PublishedSitePagePayload,
  TargetSiteType,
  fetchDomainPlatformConfig,
  fetchMyDomainsAndSites,
  publishSubdomainSite,
  registerCustomDomainBinding,
  removeCustomDomainBinding,
  verifyCustomDomainBinding
} from '../../services/domainService';

interface DomainDeploymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  businessName: string;
  defaultSubdomainSlug: string;
  targetType: TargetSiteType;
  funnelSlug?: string;
  webhookUrl?: string;
  getPagesPayload: () => PublishedSitePagePayload[];
  onPublished?: (result: {
    subdomainSlug: string;
    subdomainUrl: string;
    livePreviewPath: string;
    customDomain?: string;
    isCustomVerified?: boolean;
  }) => void;
  initialTab?: 'subdomain' | 'custom';
}

export const DomainDeploymentModal: React.FC<DomainDeploymentModalProps> = ({
  isOpen,
  onClose,
  projectId,
  businessName,
  defaultSubdomainSlug,
  targetType,
  funnelSlug,
  webhookUrl,
  getPagesPayload,
  onPublished,
  initialTab = 'subdomain'
}) => {
  const [activeTab, setActiveTab] = useState<'subdomain' | 'custom'>(initialTab);
  const [platformConfig, setPlatformConfig] = useState<DomainPlatformConfig>({
    subdomainBaseDomain: 'novacontent.site',
    cnameTarget: 'sites.novacontent.site',
    aRecordIp: '',
    cloudflareEnabled: false,
    previewBasePath: '/site'
  });

  const [subdomainSlug, setSubdomainSlug] = useState<string>(defaultSubdomainSlug);
  const [customHostname, setCustomHostname] = useState<string>('');
  const [activeSiteId, setActiveSiteId] = useState<string | undefined>(undefined);
  const [customBinding, setCustomBinding] = useState<DomainBindingRecord | null>(null);
  const [livePreviewPath, setLivePreviewPath] = useState<string>('');

  const [isLoadingState, setIsLoadingState] = useState(false);
  const [isPublishingSubdomain, setIsPublishingSubdomain] = useState(false);
  const [isRegisteringCustom, setIsRegisteringCustom] = useState(false);
  const [isVerifyingDns, setIsVerifyingDns] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;
    setErrorMsg(null);
    setIsLoadingState(true);

    Promise.allSettled([fetchDomainPlatformConfig(), fetchMyDomainsAndSites()])
      .then(([cfgRes, myRes]) => {
        if (!mounted) return;
        if (cfgRes.status === 'fulfilled') {
          setPlatformConfig(cfgRes.value);
        }
        if (myRes.status === 'fulfilled') {
          const { config, sites, bindings } = myRes.value;
          setPlatformConfig(config);

          const matchingSite =
            sites.find((s) => s.projectId === projectId) || sites[0];
          if (matchingSite) {
            setActiveSiteId(matchingSite.id);
            setSubdomainSlug(matchingSite.subdomainSlug);
            setLivePreviewPath(`/site/${matchingSite.subdomainSlug}`);
          } else if (defaultSubdomainSlug) {
            setSubdomainSlug(defaultSubdomainSlug);
          }

          const matchingCustom =
            bindings.find(
              (b) =>
                b.type === 'custom' &&
                (b.siteId === matchingSite?.id || b.projectId === projectId)
            ) || bindings.find((b) => b.type === 'custom');

          if (matchingCustom) {
            setCustomBinding(matchingCustom);
            setCustomHostname(matchingCustom.hostname);
          }
        }
      })
      .finally(() => {
        if (mounted) setIsLoadingState(false);
      });

    return () => {
      mounted = false;
    };
  }, [isOpen, projectId, defaultSubdomainSlug]);

  if (!isOpen) return null;

  const copyText = (val: string, label: string) => {
    navigator.clipboard.writeText(val);
    toast.success(`Copied ${label}`);
  };

  const handlePublishSubdomain = async () => {
    const clean = subdomainSlug
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '');
    if (clean.length < 3) {
      setErrorMsg('Subdomain must be at least 3 characters (letters, numbers, hyphens).');
      return;
    }

    setErrorMsg(null);
    setIsPublishingSubdomain(true);
    try {
      const pages = getPagesPayload();
      const result = await publishSubdomainSite({
        projectId,
        siteId: activeSiteId,
        businessName,
        subdomainSlug: clean,
        targetType,
        funnelSlug,
        webhookUrl,
        pages
      });

      setActiveSiteId(result.site.id);
      setSubdomainSlug(result.site.subdomainSlug);
      setLivePreviewPath(result.livePreviewPath);
      toast.success(`Live site published! Open ${result.livePreviewPath} now.`);

      onPublished?.({
        subdomainSlug: result.site.subdomainSlug,
        subdomainUrl: result.subdomainUrl,
        livePreviewPath: result.livePreviewPath,
        customDomain: result.site.customDomain,
        isCustomVerified:
          customBinding?.txtVerified && customBinding?.routingVerified
      });
    } catch (err: any) {
      const msg = err?.message || 'Failed publishing subdomain.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setIsPublishingSubdomain(false);
    }
  };

  const handleRegisterCustomDomain = async () => {
    if (!customHostname.trim()) {
      setErrorMsg('Please enter a custom domain (e.g. www.yourbrand.com).');
      return;
    }

    setErrorMsg(null);
    setIsRegisteringCustom(true);
    try {
      const pages = getPagesPayload();
      const cleanSub = (subdomainSlug || defaultSubdomainSlug || 'site')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '');

      const { binding, config } = await registerCustomDomainBinding({
        projectId,
        siteId: activeSiteId,
        businessName,
        subdomainSlug: cleanSub,
        hostname: customHostname.trim(),
        targetType,
        pages
      });

      setPlatformConfig(config);
      setCustomBinding(binding);
      setActiveSiteId(binding.siteId);
      setLivePreviewPath(`/site/${cleanSub}`);
      toast.success(
        `Registered ${binding.hostname}. Add the DNS records below, then click Verify DNS.`
      );
    } catch (err: any) {
      const msg = err?.message || 'Failed registering custom domain.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setIsRegisteringCustom(false);
    }
  };

  const handleVerifyDns = async () => {
    if (!customBinding) return;
    setErrorMsg(null);
    setIsVerifyingDns(true);
    try {
      const updated = await verifyCustomDomainBinding(customBinding.id);
      setCustomBinding(updated);

      if (updated.txtVerified && updated.routingVerified) {
        toast.success(`${updated.hostname} verified and active!`);
        onPublished?.({
          subdomainSlug,
          subdomainUrl: `https://${subdomainSlug}.${platformConfig.subdomainBaseDomain}`,
          livePreviewPath: livePreviewPath || `/site/${subdomainSlug}`,
          customDomain: updated.hostname,
          isCustomVerified: true
        });
      } else {
        toast.info('DNS check completed — some records have not propagated yet.');
      }
    } catch (err: any) {
      const msg = err?.message || 'DNS verification check failed.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setIsVerifyingDns(false);
    }
  };

  const handleDisconnectCustomDomain = async () => {
    if (!customBinding) return;
    try {
      await removeCustomDomainBinding(customBinding.id);
      setCustomBinding(null);
      setCustomHostname('');
      toast.success('Custom domain disconnected.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed disconnecting custom domain.');
    }
  };

  const fullInstantUrl = livePreviewPath
    ? `${window.location.origin}${livePreviewPath}`
    : '';
  const wildcardUrl = subdomainSlug
    ? `https://${subdomainSlug}.${platformConfig.subdomainBaseDomain}`
    : '';

  const dnsHostLabel = customBinding
    ? customBinding.hostname.split('.').length === 2
      ? '@'
      : customBinding.hostname.split('.')[0]
    : 'www';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#17191D]/60 backdrop-blur-xs">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white border border-[#E8E4DC] shadow-2xl p-6 space-y-5 text-left">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E8E4DC] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-nc-gradient text-white flex items-center justify-center shrink-0">
              <Globe className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-[#17191D]">
                Subdomain &amp; Custom Domain Hosting
              </h3>
              <p className="text-xs text-[#777A80]">
                Publish live multi-page HTML &amp; connect branded domains with real DNS verification.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-[#777A80] hover:text-[#17191D] hover:bg-[#F8F7F4] cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switch */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F8F7F4] border border-[#E8E4DC] rounded-full text-xs">
          <button
            type="button"
            onClick={() => {
              setActiveTab('subdomain');
              setErrorMsg(null);
            }}
            className={cn(
              'py-2 rounded-full font-bold transition-colors cursor-pointer whitespace-nowrap',
              activeTab === 'subdomain'
                ? 'bg-[#17191D] text-white'
                : 'text-[#52545A] hover:text-[#17191D]'
            )}
          >
            NovaContentAI Subdomain
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('custom');
              setErrorMsg(null);
            }}
            className={cn(
              'py-2 rounded-full font-bold transition-colors cursor-pointer whitespace-nowrap',
              activeTab === 'custom'
                ? 'bg-[#17191D] text-white'
                : 'text-[#52545A] hover:text-[#17191D]'
            )}
          >
            Custom Domain
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {isLoadingState ? (
          <div className="py-10 text-center text-xs text-[#777A80] flex items-center justify-center gap-2">
            <RefreshCw className="w-4 h-4 animate-spin text-[#FF9B35]" />
            <span>Loading domain configuration...</span>
          </div>
        ) : activeTab === 'subdomain' ? (
          <div className="space-y-4 text-xs">
            <div>
              <label className="text-[#52545A] font-semibold block mb-1.5">
                Choose Your Subdomain Slug
              </label>
              <div className="flex items-center rounded-xl bg-[#F8F7F4] border border-[#E8E4DC] px-3.5 py-2.5 font-mono focus-within:border-[#FF9B35]">
                <span className="text-[#777A80]">https://</span>
                <input
                  type="text"
                  value={subdomainSlug}
                  onChange={(e) =>
                    setSubdomainSlug(
                      e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')
                    )
                  }
                  placeholder="your-brand"
                  className="bg-transparent text-[#17191D] font-bold px-1 focus:outline-none flex-1 font-mono"
                />
                <span className="text-[#52545A]">
                  .{platformConfig.subdomainBaseDomain}
                </span>
              </div>
              <p className="text-[11px] text-[#777A80] mt-1.5">
                Unique per workspace. Reserved slugs (www, app, api, admin) are protected.
              </p>
            </div>

            {livePreviewPath && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-emerald-800 font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Site Published &amp; Serving Live</span>
                  </div>
                  <a
                    href={livePreviewPath}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-[11px] whitespace-nowrap shrink-0"
                  >
                    <span>Open Live Site</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 bg-white border border-emerald-200 rounded-xl px-3 py-2">
                    <div className="truncate">
                      <span className="text-[10px] font-bold uppercase text-[#777A80] block">
                        Instant Hosted URL (Active Now)
                      </span>
                      <span className="font-mono text-[#17191D] font-semibold">
                        {fullInstantUrl}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(fullInstantUrl, 'Instant Live URL')}
                      className="p-1.5 rounded-full hover:bg-[#F8F7F4] text-[#52545A] cursor-pointer shrink-0"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 bg-white border border-emerald-200 rounded-xl px-3 py-2">
                    <div className="truncate">
                      <span className="text-[10px] font-bold uppercase text-[#777A80] block">
                        Wildcard Subdomain Target
                      </span>
                      <span className="font-mono text-[#17191D] font-semibold">
                        {wildcardUrl}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyText(wildcardUrl, 'Subdomain URL')}
                      className="p-1.5 rounded-full hover:bg-[#F8F7F4] text-[#52545A] cursor-pointer shrink-0"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handlePublishSubdomain}
                disabled={isPublishingSubdomain}
                className="px-5 py-2.5 rounded-full bg-nc-gradient hover:opacity-95 disabled:opacity-50 text-white font-bold cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                {isPublishingSubdomain ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Publishing Live...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {livePreviewPath
                        ? 'Update & Redeploy Live Site'
                        : 'Save & Deploy Live Subdomain'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            {/* Register Custom Domain Input */}
            <div>
              <label className="text-[#52545A] font-semibold block mb-1.5">
                Your Custom Domain or Subdomain
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="e.g. www.yourbrand.com or promo.yourbrand.com"
                  value={customHostname}
                  onChange={(e) => setCustomHostname(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E8E4DC] text-[#17191D] font-mono text-xs focus:outline-none focus:border-[#FF9B35]"
                />
                <button
                  type="button"
                  onClick={handleRegisterCustomDomain}
                  disabled={isRegisteringCustom}
                  className="px-5 py-2.5 rounded-full bg-[#17191D] hover:bg-[#2a2d35] disabled:opacity-50 text-white font-bold cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {isRegisteringCustom
                    ? 'Saving...'
                    : customBinding?.hostname === customHostname.trim().toLowerCase()
                    ? 'Sync Site'
                    : 'Connect Domain'}
                </button>
              </div>
            </div>

            {customBinding && (
              <>
                {/* DNS Records Table */}
                <div className="p-4 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-[#17191D] flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#FF9B35]" />
                      <span>Required DNS Configuration ({customBinding.hostname})</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleDisconnectCustomDomain}
                      className="text-[11px] text-rose-600 hover:text-rose-700 font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Remove</span>
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-[11px] font-mono">
                      <thead>
                        <tr className="text-[#777A80] text-left border-b border-[#E8E4DC]">
                          <th className="py-1.5 pr-2">TYPE</th>
                          <th className="py-1.5 pr-2">HOST / NAME</th>
                          <th className="py-1.5">VALUE / TARGET</th>
                          <th className="py-1.5 w-8"></th>
                        </tr>
                      </thead>
                      <tbody className="text-[#17191D]">
                        <tr className="border-b border-[#E8E4DC]">
                          <td className="py-2 pr-2 font-bold text-[#FF9B35]">TXT</td>
                          <td className="py-2 pr-2 break-all">{customBinding.txtHost}</td>
                          <td className="py-2 break-all">{customBinding.verificationToken}</td>
                          <td className="py-2 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                copyText(customBinding.verificationToken, 'TXT Value')
                              }
                              className="p-1 rounded-full hover:bg-[#EFECE4] cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                          </td>
                        </tr>
                        <tr className={customBinding.aRecordIp ? 'border-b border-[#E8E4DC]' : ''}>
                          <td className="py-2 pr-2 font-bold text-emerald-700">CNAME</td>
                          <td className="py-2 pr-2">{dnsHostLabel}</td>
                          <td className="py-2 break-all">{customBinding.cnameTarget}</td>
                          <td className="py-2 text-right">
                            <button
                              type="button"
                              onClick={() => copyText(customBinding.cnameTarget, 'CNAME Target')}
                              className="p-1 rounded-full hover:bg-[#EFECE4] cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                          </td>
                        </tr>
                        {customBinding.aRecordIp && (
                          <tr>
                            <td className="py-2 pr-2 font-bold">A</td>
                            <td className="py-2 pr-2">@</td>
                            <td className="py-2">{customBinding.aRecordIp}</td>
                            <td className="py-2 text-right">
                              <button
                                type="button"
                                onClick={() => copyText(customBinding.aRecordIp, 'A Record IP')}
                                className="p-1 rounded-full hover:bg-[#EFECE4] cursor-pointer"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Live Verification Status */}
                <div className="p-4 rounded-2xl border border-[#E8E4DC] bg-white space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
                      <span className={customBinding.txtVerified ? 'text-emerald-700' : 'text-amber-700'}>
                        {customBinding.txtVerified ? '✓ TXT Ownership' : '• TXT Pending'}
                      </span>
                      <span className="text-[#D6D1C7]">·</span>
                      <span className={customBinding.routingVerified ? 'text-emerald-700' : 'text-amber-700'}>
                        {customBinding.routingVerified ? '✓ DNS Routing' : '• CNAME/A Pending'}
                      </span>
                      <span className="text-[#D6D1C7]">·</span>
                      <span className={customBinding.sslStatus === 'active' ? 'text-emerald-700' : 'text-[#52545A]'}>
                        SSL: {customBinding.sslStatus.toUpperCase()}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handleVerifyDns}
                      disabled={isVerifyingDns}
                      className="px-4 py-2 rounded-full bg-[#17191D] hover:bg-[#2a2d35] disabled:opacity-50 text-white font-bold text-xs cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <RefreshCw
                        className={cn('w-3.5 h-3.5', isVerifyingDns && 'animate-spin')}
                      />
                      <span>{isVerifyingDns ? 'Querying DNS...' : 'Verify DNS Now'}</span>
                    </button>
                  </div>

                  {customBinding.diagnostics && (
                    <div className="p-3 rounded-xl bg-[#F8F7F4] border border-[#E8E4DC] text-[11px] font-mono space-y-1 text-[#52545A]">
                      <div>
                        Last Checked:{' '}
                        {new Date(customBinding.diagnostics.checkedAt).toLocaleTimeString()} (via{' '}
                        {customBinding.diagnostics.resolverUsed})
                      </div>
                      <div>
                        Observed CNAME:{' '}
                        {customBinding.diagnostics.observedCname.length > 0
                          ? customBinding.diagnostics.observedCname.join(', ')
                          : 'none'}
                      </div>
                      <div>
                        Observed A:{' '}
                        {customBinding.diagnostics.observedA.length > 0
                          ? customBinding.diagnostics.observedA.join(', ')
                          : 'none'}
                      </div>
                      <div>
                        Observed TXT:{' '}
                        {customBinding.diagnostics.observedTxt.length > 0
                          ? customBinding.diagnostics.observedTxt.join(', ')
                          : 'none'}
                      </div>
                    </div>
                  )}

                  {customBinding.txtVerified && customBinding.routingVerified && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-between gap-2 text-xs font-semibold">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>
                          {customBinding.hostname} is verified and routed to your live site!
                        </span>
                      </div>
                      <a
                        href={`https://${customBinding.hostname}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-emerald-700 underline shrink-0"
                      >
                        Visit <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
