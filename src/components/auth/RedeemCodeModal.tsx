import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import {
  Ticket,
  CheckCircle2,
  AlertCircle,
  X,
  Shield,
  ArrowRight,
  Zap,
  Check,
  Award,
  Mail,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { toast } from 'react-toastify';
import { redirectToAppSumoAuthorize } from '../../utils/appsumoLicensing';
import { auth } from '../../firebase';

export const RedeemCodeModal: React.FC = () => {
  const {
    isRedeemModalOpen,
    closeRedeemModal,
    redeemCode,
    refreshUserProfile,
    openAuthModal,
    credits,
    plan,
    monthlyAllowance,
    nextCreditResetAt,
    creditResetType,
    user,
    redeemModalInitialTab,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<'redeem' | 'monthly'>('redeem');
  const [licenseSourceTab, setLicenseSourceTab] = useState<'appsumo' | 'voucher'>('appsumo');
  const [code, setCode] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [isRedeeming, setIsRedeeming] = useState(false);
  const [verifiedInfo, setVerifiedInfo] = useState<{
    valid: boolean;
    plan: string;
    credits: number;
    partner: string;
    message: string;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // AppSumo State
  const [appsumoKey, setAppsumoKey] = useState('');
  const [isAppsumoVerifying, setIsAppsumoVerifying] = useState(false);
  const [isAppsumoActivating, setIsAppsumoActivating] = useState(false);
  const [appsumoVerifiedInfo, setAppsumoVerifiedInfo] = useState<{
    valid: boolean;
    tier: number;
    plan: string;
    credits: number;
  } | null>(null);
  const [appsumoError, setAppsumoError] = useState<string | null>(null);

  useEffect(() => {
    if (redeemModalInitialTab) {
      setActiveTab(redeemModalInitialTab);
    }
  }, [redeemModalInitialTab, isRedeemModalOpen]);

  if (!isRedeemModalOpen) return null;

  const getBearerHeaders = async (): Promise<Record<string, string> | null> => {
    const fbUser = auth.currentUser;
    if (!fbUser) return null;
    const token = await fbUser.getIdToken();
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };
  };

  const handleVerifyVoucher = async (codeToVerify?: string) => {
    const targetCode = (codeToVerify || code).trim().toUpperCase();
    if (!targetCode) {
      setErrorMessage('Please enter a partner voucher code.');
      return;
    }

    const headers = await getBearerHeaders();
    if (!headers) {
      setErrorMessage('Please sign in first to verify a partner voucher code.');
      closeRedeemModal();
      openAuthModal('signin');
      return;
    }

    setIsVerifying(true);
    setErrorMessage(null);
    setVerifiedInfo(null);

    try {
      const res = await fetch('/api/verify-code', {
        method: 'POST',
        headers,
        body: JSON.stringify({ code: targetCode }),
      });
      const data = await res.json();

      if (res.ok && data.valid) {
        setVerifiedInfo({
          valid: true,
          plan: data.plan,
          credits: data.credits,
          partner: data.partner || 'Partner Voucher',
          message: data.message,
        });
      } else {
        setErrorMessage(data.error || data.message || 'Invalid or already redeemed code.');
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Error communicating with verification service.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleRedeemVoucher = async () => {
    if (!code.trim()) {
      setErrorMessage('Please enter a voucher code.');
      return;
    }

    setIsRedeeming(true);
    setErrorMessage(null);

    const result = await redeemCode(code.trim());
    setIsRedeeming(false);

    if (result.success) {
      setCode('');
      setVerifiedInfo(null);
      closeRedeemModal();
    } else {
      setErrorMessage(result.message || 'Failed to activate voucher.');
    }
  };

  const handleAppsumoVerify = async () => {
    if (!appsumoKey.trim()) {
      setAppsumoError('Please enter your AppSumo license key UUID.');
      return;
    }
    const headers = await getBearerHeaders();
    if (!headers) {
      setAppsumoError('Please sign in first to verify your AppSumo license key.');
      closeRedeemModal();
      openAuthModal('signin');
      return;
    }

    setIsAppsumoVerifying(true);
    setAppsumoError(null);
    setAppsumoVerifiedInfo(null);
    try {
      const res = await fetch('/api/appsumo/verify-license', {
        method: 'POST',
        headers,
        body: JSON.stringify({ licenseKey: appsumoKey.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.valid) {
        setAppsumoVerifiedInfo(data);
      } else {
        setAppsumoError(data.error || data.message || 'Invalid AppSumo license key.');
      }
    } catch (err: any) {
      setAppsumoError(err?.message || 'Failed to verify AppSumo license.');
    } finally {
      setIsAppsumoVerifying(false);
    }
  };

  const handleAppsumoActivate = async () => {
    if (!appsumoKey.trim()) {
      setAppsumoError('Please enter your AppSumo license key UUID.');
      return;
    }
    const headers = await getBearerHeaders();
    if (!headers) {
      setAppsumoError('Please sign in or create an account first to link your AppSumo license.');
      closeRedeemModal();
      openAuthModal('signup');
      return;
    }
    setIsAppsumoActivating(true);
    setAppsumoError(null);
    try {
      const res = await fetch('/api/appsumo/activate-manual', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          licenseKey: appsumoKey.trim(),
          email: user?.email,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        await refreshUserProfile();
        toast.success(data.message || 'AppSumo license activated!');
        setAppsumoKey('');
        setAppsumoVerifiedInfo(null);
        closeRedeemModal();
      } else {
        setAppsumoError(data.message || data.error || 'Failed to activate AppSumo license.');
      }
    } catch (err: any) {
      setAppsumoError(err?.message || 'Error communicating with server.');
    } finally {
      setIsAppsumoActivating(false);
    }
  };

  const handleAppsumoOAuth = () => {
    redirectToAppSumoAuthorize();
  };

  const monthlyTiers = [
    {
      id: 'starter_monthly',
      name: 'Starter',
      displayPrice: '$29',
      creditsLabel: '2,500 credits / mo',
      desc: 'For solo founders launching offers, landing pages, and lead magnets.',
      features: [
        '2,500 monthly AI credits',
        'Shared Brand Identity & design tokens',
        'Page Architect + standalone HTML5 export',
        'Multi-ratio ad creative sets (1:1, 9:16, 16:9)',
        'Direct-response copywriting suite',
      ],
    },
    {
      id: 'growth_monthly',
      name: 'Growth',
      displayPrice: '$79',
      popular: true,
      creditsLabel: '12,000 credits / mo',
      desc: 'For active marketers running recurring product launches and webinar funnels.',
      features: [
        '12,000 monthly AI credits',
        'Everything in Starter across multiple offers',
        'End-to-end Campaign & Webinar Funnel Studio',
        'B2B ICP Lead Discovery & built-in CRM pipeline',
        'Priority email support',
      ],
    },
    {
      id: 'agency_monthly',
      name: 'Agency',
      displayPrice: '$149',
      creditsLabel: '35,000 credits / mo',
      desc: 'High-volume generation capacity for consultants and lean client studios.',
      features: [
        '35,000 monthly AI credits',
        'High-volume campaign, page, and ad generation',
        'Client-ready standalone HTML5 & React handoff',
        'Full commercial usage rights on all exports',
        'Direct founder onboarding support',
      ],
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      onClick={closeRedeemModal}
    >
      <div
        className={cn(
          'relative w-full bg-white text-[#17191D] border border-[#E8E4DC] rounded-3xl shadow-2xl p-6 sm:p-7 text-left max-h-[92vh] overflow-y-auto',
          activeTab === 'monthly' ? 'max-w-3xl' : 'max-w-lg'
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={closeRedeemModal}
          aria-label="Close modal"
          className="absolute top-4 right-4 p-2 text-[#777A80] hover:text-[#17191D] rounded-full hover:bg-[#F8F7F4] transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header & Navigation Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5 pb-4 border-b border-[#E8E4DC] pr-8">
          <div>
            <h3 className="text-lg font-bold text-[#17191D]">Workspace Plans &amp; Licensing</h3>
            <p className="text-xs text-[#777A80] mt-0.5">
              Activate your AppSumo license or review monthly SaaS credit plans.
            </p>
          </div>

          <div className="inline-flex items-center p-1 bg-[#F8F7F4] rounded-full border border-[#E8E4DC] self-start">
            <button
              type="button"
              onClick={() => setActiveTab('redeem')}
              className={cn(
                'px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap',
                activeTab === 'redeem'
                  ? 'bg-[#17191D] text-white shadow-xs'
                  : 'text-[#777A80] hover:text-[#17191D]'
              )}
            >
              <Ticket className="w-3.5 h-3.5 text-[#FF9B35]" />
              <span>AppSumo / License</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('monthly')}
              className={cn(
                'px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap',
                activeTab === 'monthly'
                  ? 'bg-[#17191D] text-white shadow-xs'
                  : 'text-[#777A80] hover:text-[#17191D]'
              )}
            >
              <Zap className="w-3.5 h-3.5 text-[#FF9B35]" />
              <span>Monthly Plans</span>
            </button>
          </div>
        </div>

        {/* Current Status Row */}
        <div className="mb-5 p-3.5 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] flex items-center justify-between text-xs">
          <div>
            <span className="text-[#777A80] block text-[11px]">Current Plan</span>
            <span className="font-bold text-[#17191D]">{plan}</span>
            {creditResetType === 'monthly_recurring' && nextCreditResetAt ? (
              <span className="block text-[11px] text-[#777A80] mt-0.5">
                Resets {new Date(nextCreditResetAt).toLocaleDateString()}
              </span>
            ) : creditResetType === 'trial_one_time' ? (
              <span className="block text-[11px] text-[#777A80] mt-0.5">
                One-time trial evaluation credits
              </span>
            ) : null}
          </div>
          <div className="text-right">
            <span className="text-[#777A80] block text-[11px]">Available Balance</span>
            <span className="font-mono font-bold text-[#FF9B35] tabular-nums">
              {credits.toLocaleString()} Credits
            </span>
            {creditResetType === 'monthly_recurring' && monthlyAllowance ? (
              <span className="block text-[11px] text-[#777A80] mt-0.5 font-mono tabular-nums">
                {monthlyAllowance.toLocaleString()} / mo allowance
              </span>
            ) : null}
          </div>
        </div>

        {/* TAB 1: APPSUMO / PARTNER LICENSE ACTIVATION */}
        {activeTab === 'redeem' && (
          <div className="space-y-4">
            {/* Source Switcher (Defaults to AppSumo) */}
            <div className="flex items-center gap-1.5 p-1 bg-[#F8F7F4] rounded-full border border-[#E8E4DC]">
              <button
                type="button"
                onClick={() => setLicenseSourceTab('appsumo')}
                className={cn(
                  'flex-1 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5',
                  licenseSourceTab === 'appsumo'
                    ? 'bg-[#17191D] text-white shadow-xs'
                    : 'text-[#52545A] hover:text-[#17191D]'
                )}
              >
                <Award className="w-3.5 h-3.5" />
                <span>AppSumo License</span>
              </button>
              <button
                type="button"
                onClick={() => setLicenseSourceTab('voucher')}
                className={cn(
                  'flex-1 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5',
                  licenseSourceTab === 'voucher'
                    ? 'bg-[#17191D] text-white shadow-xs'
                    : 'text-[#52545A] hover:text-[#17191D]'
                )}
              >
                <Ticket className="w-3.5 h-3.5" />
                <span>Partner Voucher Code</span>
              </button>
            </div>

            {/* APPSUMO SECTION (DEFAULT) */}
            {licenseSourceTab === 'appsumo' && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] text-left space-y-2.5">
                  <div className="text-xs font-bold text-[#17191D]">
                    1-Click AppSumo OAuth Activation
                  </div>
                  <p className="text-xs text-[#52545A] leading-relaxed">
                    Connect your AppSumo account to verify and sync your purchased Tier 1, Tier 2, or Tier 3 license automatically.
                  </p>
                  <button
                    type="button"
                    onClick={handleAppsumoOAuth}
                    className="w-full py-2.5 px-4 rounded-full bg-[#17191D] hover:bg-[#2A2D33] text-white text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Award className="w-4 h-4 text-[#FF9B35]" />
                    <span>Connect &amp; Activate AppSumo License</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Manual UUID Fallback */}
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-[#17191D]">
                      Or Enter AppSumo License Key (UUID)
                    </label>
                    <span className="text-[11px] text-[#777A80]">Manual Sync</span>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={appsumoKey}
                      onChange={(e) => {
                        setAppsumoKey(e.target.value.trim().toLowerCase());
                        setAppsumoError(null);
                      }}
                      placeholder="e.g. 3794577c-3dbc-11ec-9bbc-0242ac130002"
                      className="flex-1 px-3 py-2.5 rounded-xl border border-[#E8E4DC] bg-[#F8F7F4] text-xs font-mono text-[#17191D] focus:outline-none focus:border-[#17191D] focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={handleAppsumoVerify}
                      disabled={isAppsumoVerifying || !appsumoKey.trim()}
                      className="px-4 py-2.5 rounded-full bg-[#F8F7F4] border border-[#E8E4DC] hover:bg-[#F2EFE9] text-[#17191D] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {isAppsumoVerifying ? 'Checking...' : 'Verify'}
                    </button>
                  </div>

                  {appsumoError && (
                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-2 text-xs text-rose-700">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{appsumoError}</span>
                    </div>
                  )}

                  {appsumoVerifiedInfo && (
                    <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          Verified AppSumo Tier {appsumoVerifiedInfo.tier}
                        </span>
                        <span className="text-xs font-mono font-bold text-emerald-700 tabular-nums">
                          +{appsumoVerifiedInfo.credits.toLocaleString()} Credits / mo
                        </span>
                      </div>
                      <div className="text-xs text-emerald-800">
                        Upgrades workspace to <strong>{appsumoVerifiedInfo.plan}</strong> (resets monthly for life).
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleAppsumoActivate}
                    disabled={isAppsumoActivating || !appsumoKey.trim()}
                    className="w-full py-2.5 rounded-full bg-[#17191D] hover:bg-[#2A2D33] text-white text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isAppsumoActivating ? (
                      <span>Linking AppSumo License...</span>
                    ) : (
                      <>
                        <Zap className="w-3.5 h-3.5 text-[#FF9B35]" />
                        <span>Link License Key</span>
                      </>
                    )}
                  </button>
                </div>

                {/* AppSumo Tier Reference */}
                <div className="pt-4 border-t border-[#E8E4DC] text-xs text-[#777A80] space-y-2">
                  <div className="flex items-center gap-1.5 font-semibold text-[#17191D]">
                    <Shield className="w-3.5 h-3.5 text-[#FF9B35]" />
                    <span>AppSumo Lifetime Tiers (Monthly Recurring Credits)</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center font-mono text-[11px] tabular-nums">
                    <div className="p-2.5 rounded-xl bg-[#F8F7F4] border border-[#E8E4DC]">
                      <span className="block font-bold text-[#17191D]">Tier 1</span>
                      <span className="text-[#FF9B35]">5,000 / mo</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8F7F4] border border-[#E8E4DC]">
                      <span className="block font-bold text-[#17191D]">Tier 2</span>
                      <span className="text-[#FF9B35]">15,000 / mo</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#F8F7F4] border border-[#E8E4DC]">
                      <span className="block font-bold text-[#17191D]">Tier 3</span>
                      <span className="text-[#FF9B35]">35,000 / mo</span>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#777A80] leading-relaxed">
                    Credits renew automatically every billing month for life. Unused monthly credits reset at cycle end and do not roll over.
                  </p>
                </div>
              </div>
            )}

            {/* PARTNER VOUCHER SECTION */}
            {licenseSourceTab === 'voucher' && (
              <div className="space-y-3">
                <label className="block text-xs font-semibold text-[#17191D]">
                  Enter Partner Voucher Code
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => {
                      setCode(e.target.value.toUpperCase());
                      setErrorMessage(null);
                    }}
                    placeholder="Enter voucher code"
                    className="flex-1 px-3 py-2.5 rounded-xl border border-[#E8E4DC] bg-[#F8F7F4] text-xs font-mono uppercase text-[#17191D] focus:outline-none focus:border-[#17191D] focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => handleVerifyVoucher()}
                    disabled={isVerifying || !code.trim()}
                    className="px-4 py-2.5 rounded-full bg-[#F8F7F4] border border-[#E8E4DC] hover:bg-[#F2EFE9] text-[#17191D] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isVerifying ? 'Checking...' : 'Verify'}
                  </button>
                </div>

                {errorMessage && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-2 text-xs text-rose-700">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {verifiedInfo && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        Verified Voucher
                      </span>
                      <span className="text-xs font-mono font-bold text-emerald-700 tabular-nums">
                        +{verifiedInfo.credits.toLocaleString()} Credits
                      </span>
                    </div>
                    <div className="text-xs text-emerald-800">
                      Upgrades your workspace to <strong>{verifiedInfo.plan}</strong>.
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleRedeemVoucher}
                  disabled={isRedeeming || !code.trim()}
                  className="w-full py-2.5 rounded-full bg-[#17191D] hover:bg-[#2A2D33] text-white text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isRedeeming ? (
                    <span>Activating Voucher...</span>
                  ) : (
                    <>
                      <Zap className="w-3.5 h-3.5 text-[#FF9B35]" />
                      <span>Redeem Voucher &amp; Add Credits</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MONTHLY SAAS PLANS */}
        {activeTab === 'monthly' && (
          <div className="space-y-4">
            <p className="text-xs text-[#52545A] leading-relaxed">
              Every plan below reflects live features available today. Self-serve card billing is finalizing for public SaaS launch—to activate a direct monthly or agency invoice immediately, request billing via email below.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {monthlyTiers.map((tier) => {
                const isPopular = Boolean(tier.popular);
                const isCurrentPlan = plan.toLowerCase().includes(tier.name.toLowerCase());

                return (
                  <div
                    key={tier.id}
                    className={cn(
                      'p-4 rounded-2xl border flex flex-col justify-between space-y-4 relative overflow-hidden',
                      isPopular
                        ? 'bg-[#F8F7F4] border-2 border-[#17191D]'
                        : 'bg-white border-[#E8E4DC]'
                    )}
                  >
                    {isPopular && <div className="absolute top-0 left-0 right-0 h-1 bg-nc-gradient" />}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-bold text-sm text-[#17191D]">{tier.name}</h4>
                        {isPopular && (
                          <span className="text-[11px] font-semibold text-[#F36D78]">
                            Popular
                          </span>
                        )}
                      </div>

                      <div className="flex items-baseline gap-1">
                        <span className="text-2xl font-bold font-mono text-[#17191D] tabular-nums">
                          {tier.displayPrice}
                        </span>
                        <span className="text-xs text-[#777A80]">/month</span>
                      </div>

                      <div className="text-xs font-mono font-semibold text-[#FF9B35] tabular-nums">
                        {tier.creditsLabel}
                      </div>

                      <p className="text-xs text-[#52545A] leading-relaxed">{tier.desc}</p>

                      <ul className="space-y-1.5 text-xs text-[#52545A]">
                        {tier.features.map((f) => (
                          <li key={f} className="flex items-start gap-1.5">
                            <Check className="w-3.5 h-3.5 text-[#FF9B35] mt-0.5 shrink-0" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {isCurrentPlan ? (
                      <div className="w-full py-2 rounded-full text-center text-xs font-semibold bg-[#F2EFE9] text-[#52545A]">
                        Active Plan
                      </div>
                    ) : (
                      <a
                        href={`mailto:support@novacontentai.app?subject=${encodeURIComponent(
                          `NovaContentAI ${tier.name} Monthly Plan (${tier.displayPrice}/mo) Billing Request`
                        )}&body=${encodeURIComponent(
                          `Account email: ${user?.email || ''}\nRequested plan: ${tier.name} Monthly (${tier.displayPrice}/mo)`
                        )}`}
                        className="w-full py-2.5 px-3 rounded-full font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 bg-[#17191D] hover:bg-[#2A2D33] text-white"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Request {tier.name} Invoice</span>
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
