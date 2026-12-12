import React, { useState } from 'react';
import { Bot, Check, Loader2, Send, Sparkles, X } from 'lucide-react';
import { Campaign, CampaignAssistantMessage } from '../../../types/campaign';
import { studioAskAssistant } from '../../../services/campaignStudioService';
import { cn } from '../../../lib/utils';
import { toast } from 'react-toastify';

interface CampaignAiAssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  campaign: Campaign;
  brandContext: Record<string, any>;
  isDark: boolean;
  onApplyPatch: (patch: NonNullable<CampaignAssistantMessage['suggestedPatch']>) => void;
  onCreditsUpdated?: (remaining: number) => void;
}

const QUICK_PROMPTS = [
  'Suggest 3 stronger ad hooks for my selected platforms',
  'Review my audience targeting for policy risks or gaps',
  'How should I split my daily test budget across platforms?',
  'Explain what objective I should pick in Meta Ads Manager'
];

export const CampaignAiAssistantDrawer: React.FC<CampaignAiAssistantDrawerProps> = ({
  isOpen,
  onClose,
  campaign,
  brandContext,
  isDark,
  onApplyPatch,
  onCreditsUpdated
}) => {
  const [messages, setMessages] = useState<CampaignAssistantMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: `Hi! I'm your Campaign Studio Advisor for "${campaign.name}". Ask me anything about Meta Ads Manager, X Ads, targeting rules, budget testing, or copy refinement — and I can apply suggested edits directly to your campaign.`,
      timestamp: new Date().toISOString()
    }
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [appliedIds, setAppliedIds] = useState<Record<string, boolean>>({});

  if (!isOpen) return null;

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;

    const userMsg: CampaignAssistantMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString()
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setBusy(true);

    try {
      const sd = campaign.studioData;
      const res = await studioAskAssistant({
        message: trimmed,
        history: messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        campaignContext: {
          name: campaign.name,
          platforms: sd?.platforms || campaign.platforms,
          objective: sd?.adObjective || campaign.objective,
          businessInfo: sd?.businessInfo,
          targeting: sd?.targeting,
          budget: sd?.budget,
          adCopiesCount: sd?.adCopies?.length || 0,
          adCreativesCount: sd?.adCreatives?.length || 0
        },
        brandContext
      });

      if (typeof res.remainingCredits === 'number') {
        onCreditsUpdated?.(res.remainingCredits);
      }

      const aiMsg: CampaignAssistantMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        timestamp: new Date().toISOString(),
        suggestedPatch: res.suggestedPatch
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: any) {
      toast.error(err?.message || 'AI Assistant could not respond.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-[430px] shadow-2xl border-l flex flex-col bg-white dark:bg-zinc-950 border-[#E8E4DC] dark:border-zinc-800">
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#E8E4DC] dark:border-zinc-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-nc-gradient text-white flex items-center justify-center">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold">AI Campaign Assistant</h3>
            <p className={cn('text-[11px]', isDark ? 'text-zinc-400' : 'text-[#6B6E75]')}>
              Context: {campaign.name.slice(0, 32)}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className={cn('p-1.5 rounded-lg cursor-pointer', isDark ? 'hover:bg-zinc-800' : 'hover:bg-[#F2EFE9]')}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Prompts */}
      <div className="px-4 py-2.5 border-b border-[#E8E4DC] dark:border-zinc-800 flex flex-wrap gap-1.5">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={busy}
            onClick={() => sendMessage(q)}
            className={cn(
              'text-[11px] px-2.5 py-1 rounded-lg border text-left transition cursor-pointer',
              isDark
                ? 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#52545A] hover:bg-[#EFECE5]'
            )}
          >
            {q}
          </button>
        ))}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((m) => (
          <div
            key={m.id}
            className={cn(
              'rounded-2xl p-3.5 text-xs sm:text-[13px] leading-relaxed whitespace-pre-line',
              m.role === 'user'
                ? 'ml-8 bg-[#17191D] text-white dark:bg-white dark:text-[#17191D]'
                : isDark
                ? 'mr-4 bg-zinc-900 border border-zinc-800 text-zinc-100'
                : 'mr-4 bg-[#F8F7F4] border border-[#E8E4DC] text-[#17191D]'
            )}
          >
            <div>{m.content}</div>
            {m.suggestedPatch && (
              <div className="mt-3 pt-2.5 border-t border-[#E8E4DC] dark:border-zinc-800 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#FF9B35]">
                  Update {m.suggestedPatch.section}: {m.suggestedPatch.summary}
                </span>
                <button
                  type="button"
                  disabled={appliedIds[m.id]}
                  onClick={() => {
                    onApplyPatch(m.suggestedPatch!);
                    setAppliedIds((prev) => ({ ...prev, [m.id]: true }));
                  }}
                  className="px-3 py-1 rounded-lg bg-nc-gradient text-white text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {appliedIds[m.id] ? <Check className="w-3 h-3" /> : <Sparkles className="w-3 h-3" />}
                  {appliedIds[m.id] ? 'Applied' : 'Apply'}
                </button>
              </div>
            )}
          </div>
        ))}
        {busy && (
          <div className="flex items-center gap-2 text-xs text-zinc-500 px-2">
            <Loader2 className="w-4 h-4 animate-spin text-[#FF9B35]" />
            Thinking with your campaign & Brand DNA...
          </div>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="p-3.5 border-t border-[#E8E4DC] dark:border-zinc-800 flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about Meta/X targeting, copy, budget..."
          className={cn(
            'flex-1 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm focus:outline-none',
            isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-100' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
          )}
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="p-2.5 rounded-xl bg-nc-gradient text-white cursor-pointer disabled:opacity-50"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
