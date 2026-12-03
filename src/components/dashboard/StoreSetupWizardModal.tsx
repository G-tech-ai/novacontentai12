import React, { useState } from 'react';
import { 
  X, 
  Store, 
  Check, 
  ArrowRight, 
  ArrowLeft, 
  Building2, 
  CreditCard, 
  Truck, 
  Globe, 
  ShieldCheck, 
  Sparkles,
  CheckCircle2
} from 'lucide-react';
import { StoreConfig } from '../../types/storeStudio';
import { toast } from 'react-toastify';

interface StoreSetupWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialConfig: StoreConfig;
  onSave: (config: StoreConfig) => void;
  isDark?: boolean;
}

export const StoreSetupWizardModal: React.FC<StoreSetupWizardModalProps> = ({
  isOpen,
  onClose,
  initialConfig,
  onSave,
  isDark = false
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [config, setConfig] = useState<StoreConfig>(initialConfig);

  if (!isOpen) return null;

  const countryCurrencies: { code: string; name: string; currency: string; symbol: string }[] = [
    { code: 'US', name: 'United States', currency: 'USD', symbol: '$' },
    { code: 'NG', name: 'Nigeria', currency: 'NGN', symbol: '₦' },
    { code: 'KE', name: 'Kenya', currency: 'KES', symbol: 'KSh' },
    { code: 'GB', name: 'United Kingdom', currency: 'GBP', symbol: '£' },
    { code: 'CA', name: 'Canada', currency: 'CAD', symbol: '$' },
    { code: 'EU', name: 'European Union', currency: 'EUR', symbol: '€' }
  ];

  const allCurrencies = ['USD', 'NGN', 'KES', 'GBP', 'CAD', 'EUR', 'ZAR', 'GHS', 'AUD'];

  const handleCountrySelect = (c: typeof countryCurrencies[0]) => {
    setConfig(prev => ({
      ...prev,
      country: c.name,
      currency: c.currency,
      acceptedCurrencies: Array.from(new Set([...prev.acceptedCurrencies, c.currency]))
    }));
  };

  const toggleCurrency = (cur: string) => {
    setConfig(prev => {
      const exists = prev.acceptedCurrencies.includes(cur);
      if (exists && prev.acceptedCurrencies.length > 1) {
        return { ...prev, acceptedCurrencies: prev.acceptedCurrencies.filter(c => c !== cur) };
      } else {
        return { ...prev, acceptedCurrencies: [...prev.acceptedCurrencies, cur] };
      }
    });
  };

  const handleComplete = () => {
    const finalConfig: StoreConfig = {
      ...config,
      isLive: true,
      publishedAt: new Date().toISOString()
    };
    onSave(finalConfig);
    toast.success(`E-Commerce Store "${finalConfig.name}" is live!`, {
      icon: <CheckCircle2 className="text-emerald-500 w-5 h-5" />
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fadeIn font-['Plus_Jakarta_Sans',sans-serif]">
      <div className={`relative w-full max-w-2xl rounded-3xl shadow-2xl border overflow-hidden flex flex-col max-h-[92vh] ${
        isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-100' : 'bg-white border-[#E8E4DC] text-[#17191D]'
      }`}>
        {/* Header */}
        <div className={`px-6 py-5 border-b flex items-start justify-between ${
          isDark ? 'border-zinc-800 bg-zinc-950' : 'border-[#E8E4DC] bg-[#F8F7F4]'
        }`}>
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              isDark ? 'bg-[#FF9B35]/15 text-[#FF9B35]' : 'bg-[#FFF5EC] text-[#FF9B35]'
            }`}>
              <Store className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className={`text-base font-bold ${isDark ? 'text-white' : 'text-[#17191D]'}`}>Create Online Store & Physical Commerce</h2>
                <span className="text-[11px] font-semibold text-[#FF9B35] tabular-nums">
                  · Step {step} of 3
                </span>
              </div>
              <p className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-[#52545A]'}`}>
                Launch your e-commerce storefront with physical products, POS, and instant checkout
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-zinc-400 hover:text-[#17191D] dark:hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Indicator Tabs */}
        <div className={`grid grid-cols-3 border-b text-xs font-semibold ${
          isDark ? 'border-zinc-800 bg-zinc-900' : 'border-[#E8E4DC] bg-white'
        }`}>
          <button
            onClick={() => setStep(1)}
            className={`py-3 px-4 flex items-center justify-center gap-2 border-b-2 transition-all cursor-pointer ${
              step === 1
                ? 'border-[#FF9B35] text-[#FF9B35] font-bold'
                : isDark ? 'border-transparent text-zinc-500 hover:text-zinc-300' : 'border-transparent text-[#777A80] hover:text-[#17191D]'
            }`}
          >
            <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] tabular-nums ${
              step === 1 ? 'bg-nc-gradient text-white' : isDark ? 'bg-zinc-800 text-zinc-400' : 'bg-[#F8F7F4] text-[#52545A]'
            }`}>1</span>
            <span>Business & Domain</span>
          </button>

          <button
            onClick={() => setStep(2)}
            className={`py-3 px-4 flex items-center justify-center gap-2 border-b-2 transition-all cursor-pointer ${
              step === 2
                ? 'border-[#FF9B35] text-[#FF9B35] font-bold'
                : isDark ? 'border-transparent text-zinc-500 hover:text-zinc-300' : 'border-transparent text-[#777A80] hover:text-[#17191D]'
            }`}
          >
            <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] tabular-nums ${
              step === 2 ? 'bg-nc-gradient text-white' : isDark ? 'bg-zinc-800 text-zinc-400' : 'bg-[#F8F7F4] text-[#52545A]'
            }`}>2</span>
            <span>Store Info & Logo</span>
          </button>

          <button
            onClick={() => setStep(3)}
            className={`py-3 px-4 flex items-center justify-center gap-2 border-b-2 transition-all cursor-pointer ${
              step === 3
                ? 'border-[#FF9B35] text-[#FF9B35] font-bold'
                : isDark ? 'border-transparent text-zinc-500 hover:text-zinc-300' : 'border-transparent text-[#777A80] hover:text-[#17191D]'
            }`}
          >
            <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] tabular-nums ${
              step === 3 ? 'bg-nc-gradient text-white' : isDark ? 'bg-zinc-800 text-zinc-400' : 'bg-[#F8F7F4] text-[#52545A]'
            }`}>3</span>
            <span>Payments & Shipping</span>
          </button>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {step === 1 && (
            <div className="space-y-5 animate-fadeIn">
              <div className="text-center pb-2">
                <h3 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-[#17191D]'}`}>You're almost done!</h3>
                <p className={`text-xs mt-1 ${isDark ? 'text-zinc-400' : 'text-[#52545A]'}`}>Tell us a little bit about your business to configure your store.</p>
              </div>

              {/* Business Name */}
              <div>
                <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-zinc-200' : 'text-[#17191D]'}`}>Business Name *</label>
                <input
                  type="text"
                  value={config.name}
                  onChange={(e) => {
                    const val = e.target.value;
                    const sub = val.toLowerCase().replace(/[^a-z0-9]/g, '');
                    setConfig(prev => ({ ...prev, name: val, subdomain: sub || prev.subdomain }));
                  }}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-hidden focus:border-[#FF9B35] ${
                    isDark ? 'bg-zinc-950 border-zinc-800 text-white' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
                  }`}
                  placeholder="e.g. Apex Growth"
                />
              </div>

              {/* Store URL */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className={`block text-xs font-bold ${isDark ? 'text-zinc-200' : 'text-[#17191D]'}`}>Store URL *</label>
                  <span className={`text-[11px] flex items-center gap-1 ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> Free included SSL & CDN
                  </span>
                </div>
                <div className="flex items-center rounded-xl border border-[#E8E4DC] dark:border-zinc-800 overflow-hidden bg-[#17191D] text-white">
                  <input
                    type="text"
                    value={config.subdomain}
                    onChange={(e) => setConfig(prev => ({ ...prev, subdomain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') }))}
                    className="flex-1 px-3.5 py-2.5 bg-transparent text-sm font-semibold text-white focus:outline-hidden"
                    placeholder="mystore"
                  />
                  <span className="px-3 py-2.5 bg-zinc-900 text-zinc-300 text-xs font-mono border-l border-zinc-800">
                    .novacontent.shop
                  </span>
                </div>
                <p className={`text-[11px] mt-1 ${isDark ? 'text-zinc-500' : 'text-[#777A80]'}`}>
                  You can connect a custom domain (.com, .shop, .store) anytime in settings.
                </p>
              </div>

              {/* Country Selection */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className={`block text-xs font-bold ${isDark ? 'text-zinc-200' : 'text-[#17191D]'}`}>Where is your business situated? *</label>
                  <span className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>Sets primary store currency</span>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {countryCurrencies.map((c) => {
                    const isSelected = config.country === c.name;
                    return (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => handleCountrySelect(c)}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                          isSelected 
                            ? isDark
                              ? 'border-[#FF9B35] bg-[#FF9B35]/10 text-white'
                              : 'border-[#FF9B35] bg-[#FFF5EC] text-[#17191D]'
                            : isDark
                              ? 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700'
                              : 'border-[#E8E4DC] hover:border-[#D4CFC4] bg-white text-[#17191D]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold">{c.name}</span>
                          <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                            isDark ? 'bg-zinc-800 text-zinc-300' : 'bg-[#F8F7F4] text-[#52545A]'
                          }`}>
                            {c.code}
                          </span>
                        </div>
                        <span className={`text-[11px] mt-1 font-semibold ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>
                          {c.currency} ({c.symbol})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Weekly Orders Tier */}
              <div>
                <label className={`block text-xs font-bold mb-2 ${isDark ? 'text-zinc-200' : 'text-[#17191D]'}`}>How many orders do you get weekly? *</label>
                <div className="grid grid-cols-4 gap-2">
                  {['0 - 50', '51 - 100', '101 - 1000', '1001+'].map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setConfig(prev => ({ ...prev, weeklyOrdersTier: tier }))}
                      className={`py-2 px-3 rounded-full border text-xs font-semibold tabular-nums transition-all cursor-pointer text-center ${
                        config.weeklyOrdersTier === tier
                          ? isDark ? 'border-white bg-white text-[#17191D]' : 'border-[#17191D] bg-[#17191D] text-white'
                          : isDark ? 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700' : 'border-[#E8E4DC] text-[#52545A] hover:border-[#D4CFC4] bg-white'
                      }`}
                    >
                      {tier}
                    </button>
                  ))}
                </div>
              </div>

              {/* Accepted Currencies */}
              <div>
                <label className={`block text-xs font-bold mb-2 ${isDark ? 'text-zinc-200' : 'text-[#17191D]'}`}>
                  What currencies do you receive payment in? (Select all that apply) *
                </label>
                <div className="flex flex-wrap gap-2">
                  {allCurrencies.map((cur) => {
                    const isChecked = config.acceptedCurrencies.includes(cur);
                    return (
                      <button
                        key={cur}
                        type="button"
                        onClick={() => toggleCurrency(cur)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-all cursor-pointer ${
                          isChecked
                            ? isDark
                              ? 'border-[#FF9B35] bg-[#FF9B35]/15 text-white'
                              : 'border-[#FF9B35] bg-[#FFF5EC] text-[#17191D]'
                            : isDark
                              ? 'border-zinc-800 text-zinc-400 bg-zinc-950 hover:border-zinc-700'
                              : 'border-[#E8E4DC] text-[#52545A] bg-white hover:border-[#D4CFC4]'
                        }`}
                      >
                        <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[10px] ${
                          isChecked ? 'bg-[#FF9B35] text-white' : isDark ? 'border border-zinc-600' : 'border border-[#D4CFC4]'
                        }`}>
                          {isChecked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                        </div>
                        <span>{cur}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Staff & Stores Count */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={`block text-xs font-bold mb-1 ${isDark ? 'text-zinc-200' : 'text-[#17191D]'}`}>How many staff do you have? *</label>
                  <input
                    type="number"
                    min="1"
                    value={config.staffCount || 1}
                    onChange={(e) => setConfig(prev => ({ ...prev, staffCount: parseInt(e.target.value) || 1 }))}
                    className={`w-full px-3 py-2 rounded-xl border text-sm tabular-nums focus:outline-hidden focus:border-[#FF9B35] ${
                      isDark ? 'bg-zinc-950 border-zinc-800 text-white' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
                    }`}
                  />
                </div>
                <div>
                  <label className={`block text-xs font-bold mb-1 ${isDark ? 'text-zinc-200' : 'text-[#17191D]'}`}>How many physical stores / branches? *</label>
                  <input
                    type="number"
                    min="0"
                    value={config.storesCount || 0}
                    onChange={(e) => setConfig(prev => ({ ...prev, storesCount: parseInt(e.target.value) || 0 }))}
                    className={`w-full px-3 py-2 rounded-xl border text-sm tabular-nums focus:outline-hidden focus:border-[#FF9B35] ${
                      isDark ? 'bg-zinc-950 border-zinc-800 text-white' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
                    }`}
                  />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5 animate-fadeIn">
              {/* Store Name */}
              <div>
                <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-zinc-200' : 'text-[#17191D]'}`}>Store Name *</label>
                <input
                  type="text"
                  value={config.name}
                  onChange={(e) => setConfig(prev => ({ ...prev, name: e.target.value }))}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-hidden focus:border-[#FF9B35] ${
                    isDark ? 'bg-zinc-950 border-zinc-800 text-white' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
                  }`}
                  placeholder="Apex Growth Store"
                />
              </div>

              {/* Timezone */}
              <div>
                <label className={`block text-xs font-bold mb-1.5 ${isDark ? 'text-zinc-200' : 'text-[#17191D]'}`}>Business Timezone *</label>
                <select
                  value={config.timezone}
                  onChange={(e) => setConfig(prev => ({ ...prev, timezone: e.target.value }))}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-hidden focus:border-[#FF9B35] ${
                    isDark ? 'bg-zinc-950 border-zinc-800 text-white' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
                  }`}
                >
                  <option value="America/New_York (EST)">America/New_York (EST)</option>
                  <option value="America/Chicago (CST)">America/Chicago (CST)</option>
                  <option value="America/Los_Angeles (PST)">America/Los_Angeles (PST)</option>
                  <option value="Africa/Lagos (WAT)">Africa/Lagos (WAT)</option>
                  <option value="Africa/Nairobi (EAT)">Africa/Nairobi (EAT)</option>
                  <option value="Europe/London (GMT)">Europe/London (GMT)</option>
                  <option value="Europe/Paris (CET)">Europe/Paris (CET)</option>
                </select>
              </div>

              {/* Store Commerce Mode */}
              <div>
                <label className={`block text-xs font-bold mb-2 ${isDark ? 'text-zinc-200' : 'text-[#17191D]'}`}>Store Commerce Mode *</label>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { mode: 'merchandise', label: 'Merchandise & Inventory', desc: 'Physical goods with shipping & stock tracking' },
                    { mode: 'hybrid', label: 'Physical + Digital', desc: 'Sell physical goods alongside ebooks, courses & services' },
                    { mode: 'digital', label: 'Files & Courses', desc: 'Instant file download delivery and portal login' }
                  ].map((m) => (
                    <button
                      key={m.mode}
                      type="button"
                      onClick={() => setConfig(prev => ({ ...prev, commerceMode: m.mode as any }))}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                        config.commerceMode === m.mode
                          ? isDark
                            ? 'border-[#FF9B35] bg-[#FF9B35]/10 text-white'
                            : 'border-[#FF9B35] bg-[#FFF5EC] text-[#17191D]'
                          : isDark
                            ? 'border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700'
                            : 'border-[#E8E4DC] bg-white hover:border-[#D4CFC4] text-[#17191D]'
                      }`}
                    >
                      <span className="text-xs font-bold block">{m.label}</span>
                      <span className={`text-[11px] block mt-1 leading-snug ${isDark ? 'text-zinc-400' : 'text-[#52545A]'}`}>{m.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Support Email & Phone */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={`block text-xs font-bold mb-1 ${isDark ? 'text-zinc-200' : 'text-[#17191D]'}`}>Customer Support Email *</label>
                  <input
                    type="email"
                    value={config.supportEmail}
                    onChange={(e) => setConfig(prev => ({ ...prev, supportEmail: e.target.value }))}
                    className={`w-full px-3 py-2 rounded-xl border text-sm focus:outline-hidden focus:border-[#FF9B35] ${
                      isDark ? 'bg-zinc-950 border-zinc-800 text-white' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
                    }`}
                    placeholder="support@apexgrowth.com"
                  />
                </div>
                <div>
                  <label className={`block text-xs font-bold mb-1 ${isDark ? 'text-zinc-200' : 'text-[#17191D]'}`}>Support Phone / WhatsApp</label>
                  <input
                    type="text"
                    value={config.supportPhone || ''}
                    onChange={(e) => setConfig(prev => ({ ...prev, supportPhone: e.target.value }))}
                    className={`w-full px-3 py-2 rounded-xl border text-sm focus:outline-hidden focus:border-[#FF9B35] ${
                      isDark ? 'bg-zinc-950 border-zinc-800 text-white' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
                    }`}
                    placeholder="+1 (512) 555-0199"
                  />
                </div>
              </div>

              {/* Tagline */}
              <div>
                <label className={`block text-xs font-bold mb-1 ${isDark ? 'text-zinc-200' : 'text-[#17191D]'}`}>Store Tagline & Trust Message</label>
                <input
                  type="text"
                  value={config.tagline || ''}
                  onChange={(e) => setConfig(prev => ({ ...prev, tagline: e.target.value }))}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-hidden focus:border-[#FF9B35] ${
                    isDark ? 'bg-zinc-950 border-zinc-800 text-white' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
                  }`}
                  placeholder="High-Converting Solutions & Products for Apex Growth"
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5 animate-fadeIn">
              <div className="text-center pb-1">
                <h3 className={`text-base font-bold ${isDark ? 'text-white' : 'text-[#17191D]'}`}>Payments & Delivery Setup</h3>
                <p className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-[#52545A]'}`}>Configure how you receive payouts and how physical items are shipped.</p>
              </div>

              {/* Accepted Payment Methods Toggles */}
              <div className="space-y-2.5">
                <div className={`flex items-center justify-between p-3.5 rounded-2xl border ${
                  isDark ? 'border-zinc-800 bg-zinc-950' : 'border-[#E8E4DC] bg-[#F8F7F4]'
                }`}>
                  <div>
                    <span className={`text-xs font-bold block ${isDark ? 'text-white' : 'text-[#17191D]'}`}>Online Cards & Wallets (Stripe / Paystack / Flutterwave)</span>
                    <span className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>Accept Visa, Mastercard, Apple Pay, Google Pay</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.paymentMethods.online}
                    onChange={(e) => setConfig(prev => ({
                      ...prev,
                      paymentMethods: { ...prev.paymentMethods, online: e.target.checked }
                    }))}
                    className="w-4 h-4 rounded cursor-pointer accent-[#FF9B35]"
                  />
                </div>

                <div className={`flex items-center justify-between p-3.5 rounded-2xl border ${
                  isDark ? 'border-zinc-800 bg-zinc-950' : 'border-[#E8E4DC] bg-[#F8F7F4]'
                }`}>
                  <div>
                    <span className={`text-xs font-bold block ${isDark ? 'text-white' : 'text-[#17191D]'}`}>Direct Bank Transfer / Wire Payout</span>
                    <span className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>Customers receive your bank details with order confirmation</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.paymentMethods.bankTransfer}
                    onChange={(e) => setConfig(prev => ({
                      ...prev,
                      paymentMethods: { ...prev.paymentMethods, bankTransfer: e.target.checked }
                    }))}
                    className="w-4 h-4 rounded cursor-pointer accent-[#FF9B35]"
                  />
                </div>

                <div className={`flex items-center justify-between p-3.5 rounded-2xl border ${
                  isDark ? 'border-zinc-800 bg-zinc-950' : 'border-[#E8E4DC] bg-[#F8F7F4]'
                }`}>
                  <div>
                    <span className={`text-xs font-bold block ${isDark ? 'text-white' : 'text-[#17191D]'}`}>Cash on Delivery & Point of Sale (POS) Counter</span>
                    <span className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-[#777A80]'}`}>Collect payments upon dispatch or in-store</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.paymentMethods.codPos}
                    onChange={(e) => setConfig(prev => ({
                      ...prev,
                      paymentMethods: { ...prev.paymentMethods, codPos: e.target.checked }
                    }))}
                    className="w-4 h-4 rounded cursor-pointer accent-[#FF9B35]"
                  />
                </div>
              </div>

              {/* Bank Account for Direct Transfers */}
              <div className="p-4 rounded-2xl bg-[#17191D] text-white space-y-3 border border-zinc-800">
                <div className="flex items-center gap-2 text-[#FF9B35] text-xs font-bold">
                  <CreditCard className="w-4 h-4" />
                  <span>Bank Account for Direct Transfers & Wallet Withdrawals</span>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Bank Name</label>
                    <input
                      type="text"
                      value={config.bankInfo.bankName}
                      onChange={(e) => setConfig(prev => ({ ...prev, bankInfo: { ...prev.bankInfo, bankName: e.target.value } }))}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-white text-xs focus:outline-hidden focus:border-[#FF9B35]"
                      placeholder="Chase Bank"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Account / IBAN Number</label>
                    <input
                      type="text"
                      value={config.bankInfo.accountNumber}
                      onChange={(e) => setConfig(prev => ({ ...prev, bankInfo: { ...prev.bankInfo, accountNumber: e.target.value } }))}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-white text-xs focus:outline-hidden focus:border-[#FF9B35]"
                      placeholder="9821-4012-3491"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Account Name</label>
                    <input
                      type="text"
                      value={config.bankInfo.accountName}
                      onChange={(e) => setConfig(prev => ({ ...prev, bankInfo: { ...prev.bankInfo, accountName: e.target.value } }))}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-white text-xs focus:outline-hidden focus:border-[#FF9B35]"
                      placeholder="Apex Growth LLC"
                    />
                  </div>
                </div>
              </div>

              {/* Shipping Prices & Warehouse Address */}
              <div className={`p-4 rounded-2xl border space-y-3 ${
                isDark ? 'bg-zinc-950 border-zinc-800 text-white' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
              }`}>
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Truck className="w-4 h-4 text-[#FF9B35]" />
                  <span>Shipping Prices & Delivery Zones</span>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className={`block text-[11px] mb-1 ${isDark ? 'text-zinc-400' : 'text-[#52545A]'}`}>Fulfillment Warehouse / Origin Address</label>
                    <input
                      type="text"
                      value={config.warehouseAddress}
                      onChange={(e) => setConfig(prev => ({ ...prev, warehouseAddress: e.target.value }))}
                      className={`w-full px-2.5 py-1.5 rounded-xl border text-xs focus:outline-hidden focus:border-[#FF9B35] ${
                        isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-white border-[#E8E4DC] text-[#17191D]'
                      }`}
                      placeholder="Apex Growth Warehouse, Austin, TX"
                    />
                  </div>
                  <div>
                    <label className={`block text-[11px] mb-1 ${isDark ? 'text-zinc-400' : 'text-[#52545A]'}`}>Flat Rate Shipping ($)</label>
                    <input
                      type="number"
                      value={config.shippingRate}
                      onChange={(e) => setConfig(prev => ({ ...prev, shippingRate: parseFloat(e.target.value) || 0 }))}
                      className={`w-full px-2.5 py-1.5 rounded-xl border text-xs tabular-nums focus:outline-hidden focus:border-[#FF9B35] ${
                        isDark ? 'bg-zinc-900 border-zinc-800 text-white' : 'bg-white border-[#E8E4DC] text-[#17191D]'
                      }`}
                      placeholder="15"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Navigation */}
        <div className={`px-6 py-4 border-t flex items-center justify-between ${
          isDark ? 'border-zinc-800 bg-zinc-950' : 'border-[#E8E4DC] bg-[#F8F7F4]'
        }`}>
          {step > 1 ? (
            <button
              onClick={() => setStep((step - 1) as any)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                isDark ? 'border-zinc-700 text-zinc-200 hover:bg-zinc-800' : 'border-[#E8E4DC] bg-white text-[#17191D] hover:bg-[#F2EFE9]'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          ) : (
            <button
              onClick={onClose}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                isDark ? 'text-zinc-400 hover:text-white' : 'text-[#52545A] hover:text-[#17191D]'
              }`}
            >
              Cancel
            </button>
          )}

          {step < 3 ? (
            <button
              onClick={() => setStep((step + 1) as any)}
              className={`flex items-center gap-1.5 px-6 py-2.5 rounded-full text-xs font-semibold transition-all shadow-sm cursor-pointer ${
                isDark ? 'bg-white text-[#17191D] hover:bg-zinc-200' : 'bg-[#17191D] hover:bg-[#2a2d35] text-white'
              }`}
            >
              <span>Continue</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              onClick={handleComplete}
              className="flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-semibold transition-all shadow-sm cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Launch Online Store Now</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
