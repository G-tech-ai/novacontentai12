import React, { useState } from 'react';
import { Target, Sparkles, Save, RotateCw, CheckCircle2, ShieldAlert } from 'lucide-react';
import { useBrandContext } from '../../contexts/BrandContext';
import { useAuth } from '../../contexts/AuthContext';
import { toast } from 'react-toastify';
import { cn } from '../../lib/utils';

export const BusinessFoundationView: React.FC<{ isDark?: boolean }> = ({ isDark = false }) => {
  const { blueprint, setBlueprint } = useBrandContext();
  const { user, deductCredits } = useAuth();

  const [formData, setFormData] = useState({
    businessName: blueprint?.businessName || '',
    niche: blueprint?.niche || '',
    targetAudience: blueprint?.targetAudience || '',
    coreOffer: blueprint?.coreOffer || '',
    pricePoint: blueprint?.pricePoint || '',
    primaryCta: blueprint?.primaryCta || '',
    brandTone: blueprint?.brandTone || ''
  });

  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = () => {
    setIsSaving(true);
    try {
      const updated = {
        ...(blueprint || {}),
        ...formData
      };
      setBlueprint(updated as any);
      toast.success('Business Foundation saved across all studios.');
    } catch (err: any) {
      toast.error('Failed to save foundation: ' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleAiRefine = async () => {
    const targetUserId = user?.uid || user?.email || '';
    if (!targetUserId) {
      toast.error('Please sign in to refine your business foundation.');
      return;
    }

    const ok = await deductCredits(5, 'blueprint');
    if (!ok) return;

    setIsGenerating(true);
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': targetUserId,
          'x-credit-handled': 'true'
        },
        body: JSON.stringify({
          prompt: `Analyze and enhance the Business Foundation & ICP strategy for "${formData.businessName || 'this business'}" in "${formData.niche || 'digital products'}". Return enhanced UVP, sharper target persona, and direct-response CTA.`,
          isJson: true,
          type: 'blueprint',
          userId: targetUserId
        })
      });

      if (!res.ok) {
        throw new Error(`AI refine returned ${res.status}`);
      }

      const data = await res.json();
      if (data.coreOffer || data.targetAudience || data.primaryCta) {
        setFormData(prev => ({
          ...prev,
          coreOffer: data.coreOffer || prev.coreOffer,
          targetAudience: data.targetAudience || prev.targetAudience,
          primaryCta: data.primaryCta || prev.primaryCta
        }));
      }
      toast.success('Foundation refined with AI Strategy Engine.');
    } catch {
      toast.error('Could not reach the AI Strategy Engine right now. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  const inputClass = cn(
    "w-full px-4 py-2.5 rounded-xl border text-xs outline-none transition-colors",
    isDark
      ? "bg-zinc-950 border-zinc-800 text-zinc-100 placeholder-zinc-500 focus:border-[#FF9B35]"
      : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D] placeholder-[#777A80] focus:border-[#17191D] focus:bg-white"
  );

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-16 text-left">
      <div className={cn(
        "p-6 sm:p-7 rounded-3xl border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs",
        isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
      )}>
        <div>
          <div className="inline-flex items-center gap-2 font-bold text-xs uppercase tracking-wider mb-1.5 text-[#FF9B35]">
            <Target size={14} />
            <span>Core Architecture · Strategy &amp; ICP</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Business Foundation</h1>
          <p className={cn("text-xs mt-1", isDark ? "text-zinc-400" : "text-[#777A80]")}>
            Lock in your ICP, core offer, and pricing to drive consistent messaging across all downstream studios.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleAiRefine}
            disabled={isGenerating}
            className={cn(
              "flex items-center gap-1.5 px-4 py-2.5 rounded-full border text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap",
              isDark
                ? "border-[#FF9B35]/40 bg-[#FF9B35]/10 text-[#FF9B35] hover:bg-[#FF9B35]/20"
                : "border-[#E8E4DC] bg-[#F8F7F4] text-[#17191D] hover:border-[#FF9B35] hover:bg-[#FFF5EC]"
            )}
          >
            <Sparkles size={14} className={cn("text-[#FF9B35]", isGenerating && "animate-spin")} />
            <span>{isGenerating ? 'Analyzing...' : 'AI Refine (5 cr)'}</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className={cn(
              "flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50 whitespace-nowrap",
              isDark ? "bg-white text-[#17191D] hover:bg-zinc-200" : "bg-[#17191D] hover:bg-[#262930] text-white"
            )}
          >
            <Save size={14} />
            <span>{isSaving ? 'Saving...' : 'Save Foundation'}</span>
          </button>
        </div>
      </div>

      {/* Form Card */}
      <div className={cn(
        "p-6 sm:p-8 rounded-3xl border transition-colors shadow-xs space-y-5",
        isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
      )}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className={cn("block text-[11px] font-bold uppercase tracking-wider mb-1.5", isDark ? "text-zinc-400" : "text-[#777A80]")}>
              Business Name
            </label>
            <input
              type="text"
              placeholder="e.g. Northstar Analytics"
              value={formData.businessName}
              onChange={e => setFormData({ ...formData, businessName: e.target.value })}
              className={inputClass}
            />
          </div>

          <div>
            <label className={cn("block text-[11px] font-bold uppercase tracking-wider mb-1.5", isDark ? "text-zinc-400" : "text-[#777A80]")}>
              Niche / Industry
            </label>
            <input
              type="text"
              placeholder="e.g. B2B SaaS, Dental Clinic, E-Commerce"
              value={formData.niche}
              onChange={e => setFormData({ ...formData, niche: e.target.value })}
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label className={cn("block text-[11px] font-bold uppercase tracking-wider mb-1.5", isDark ? "text-zinc-400" : "text-[#777A80]")}>
              Target Audience / Ideal Customer Profile (ICP)
            </label>
            <input
              type="text"
              placeholder="e.g. Independent agencies and solo founders scaling client acquisition"
              value={formData.targetAudience}
              onChange={e => setFormData({ ...formData, targetAudience: e.target.value })}
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label className={cn("block text-[11px] font-bold uppercase tracking-wider mb-1.5", isDark ? "text-zinc-400" : "text-[#777A80]")}>
              Core Offer / Unique Selling Proposition (UVP)
            </label>
            <textarea
              rows={3}
              placeholder="Describe the core transformation or offer you deliver to customers..."
              value={formData.coreOffer}
              onChange={e => setFormData({ ...formData, coreOffer: e.target.value })}
              className={cn(inputClass, "resize-none")}
            />
          </div>

          <div>
            <label className={cn("block text-[11px] font-bold uppercase tracking-wider mb-1.5", isDark ? "text-zinc-400" : "text-[#777A80]")}>
              Pricing Point / Architecture
            </label>
            <input
              type="text"
              placeholder="e.g. $49/month or $1,500 retainer"
              value={formData.pricePoint}
              onChange={e => setFormData({ ...formData, pricePoint: e.target.value })}
              className={inputClass}
            />
          </div>

          <div>
            <label className={cn("block text-[11px] font-bold uppercase tracking-wider mb-1.5", isDark ? "text-zinc-400" : "text-[#777A80]")}>
              Primary Call-to-Action (CTA)
            </label>
            <input
              type="text"
              placeholder="e.g. Book a 15-Minute Strategy Call"
              value={formData.primaryCta}
              onChange={e => setFormData({ ...formData, primaryCta: e.target.value })}
              className={inputClass}
            />
          </div>
        </div>

        <div className={cn("pt-4 border-t flex flex-wrap items-center justify-between gap-3", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
          <span className={cn("text-xs", isDark ? "text-zinc-400" : "text-[#777A80]")}>
            Saved changes automatically propagate to Page Architect, Creative Studio, and Copywriting Studio.
          </span>
          <button
            type="button"
            onClick={handleSave}
            className={cn(
              "px-6 py-2.5 rounded-full text-xs font-bold shadow-xs cursor-pointer transition-colors",
              isDark ? "bg-white text-[#17191D] hover:bg-zinc-200" : "bg-[#17191D] hover:bg-[#262930] text-white"
            )}
          >
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
};
