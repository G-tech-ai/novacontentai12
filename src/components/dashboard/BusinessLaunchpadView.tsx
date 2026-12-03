import React, { useState, useEffect, useRef } from 'react';
import { 
  Rocket, 
  CheckCircle2, 
  Clock, 
  ArrowRight, 
  Sparkles, 
  ChevronRight, 
  Compass, 
  Target, 
  Palette, 
  Globe, 
  Users, 
  Zap,
  ShoppingBag,
  RotateCw,
  Wand2,
  Send,
  Bot,
  User as UserIcon,
  HelpCircle,
  FileText,
  ShieldCheck,
  TrendingUp,
  Building2,
  Edit3
} from 'lucide-react';
import { useBrandContext } from '../../contexts/BrandContext';
import { useAuth } from '../../contexts/AuthContext';
import { toast } from 'react-toastify';
import { cn } from '../../lib/utils';
import { safeStorage } from '../../utils/safeStorage';

interface BusinessLaunchpadViewProps {
  isDark?: boolean;
  onNavigateTab: (tabId: string) => void;
  onOpenQuestionnaire?: () => void;
}

interface ChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  timestamp: string;
  suggestedAction?: {
    label: string;
    tab: string;
  };
}

export const BusinessLaunchpadView: React.FC<BusinessLaunchpadViewProps> = ({
  isDark = false,
  onNavigateTab,
  onOpenQuestionnaire
}) => {
  const { blueprint, profile } = useBrandContext();
  const { user, deductCredits } = useAuth();

  const businessName = blueprint?.businessName || profile?.businessName || 'My Business Workspace';
  const industry = blueprint?.niche || profile?.industry || 'B2B SaaS & Growth Services';
  const businessType = profile?.businessType || blueprint?.businessType || 'SaaS';
  const targetAudience = blueprint?.targetAudience || profile?.targetAudience || 'Founders & Growth Leaders';
  const coreOffer = blueprint?.coreOffer || 'Autonomous Growth Operating System';
  const developmentStage = profile?.developmentStage || blueprint?.developmentStage || 'Idea / Pre-launch';
  const revenueGoal = profile?.businessGoals?.revenueGoal || blueprint?.revenueGoal || '$10,000 - $50,000 / mo';

  const [activePillar, setActivePillar] = useState<number>(0);
  
  // Persistent completed steps
  const [completedSteps, setCompletedSteps] = useState<Set<string>>(() => {
    try {
      const saved = safeStorage.getItem(`novacontent_launchpad_steps_${businessName}`);
      if (saved) return new Set(JSON.parse(saved));
    } catch {}
    return new Set(['step_1']);
  });

  // AI Co-Founder Chat State (Batch 3 Section 9)
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'msg-init',
      sender: 'ai',
      text: `Hello! I'm your AI Co-Founder and Sales Funnel Architect for ${businessName}. I've synchronized your business foundation for ${industry} targeting ${targetAudience}. Let's execute your 20-30 minute launch. What would you like to build first?`,
      timestamp: 'Just now',
      suggestedAction: {
        label: 'Create Business Website →',
        tab: 'page_architect'
      }
    }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [isAiThinking, setIsAiThinking] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  const pillars = [
    {
      id: 0,
      title: 'Pillar 1: Foundation',
      sub: 'Strategy & ICP Definition',
      icon: Target,
      steps: [
        { id: 'step_1', label: 'Lock Ideal Customer Profile (ICP)', desc: 'Define pain points, demographics, and buying triggers.', tab: 'foundation' },
        { id: 'step_2', label: 'Formulate Unique Value Proposition (UVP)', desc: 'Specify why customers buy from you instead of alternatives.', tab: 'foundation' },
        { id: 'step_3', label: 'Establish Pricing Architecture', desc: 'Configure starter, core, and premium high-margin pricing.', tab: 'foundation' }
      ]
    },
    {
      id: 1,
      title: 'Pillar 2: Build',
      sub: 'Brand Identity & Web Assets',
      icon: Palette,
      steps: [
        { id: 'step_4', label: 'Generate Vector SVG Logo & Monogram', desc: 'Produce scalable brand assets with primary and secondary tokens.', tab: 'brandkit' },
        { id: 'step_5', label: 'Establish 4-Token Color System', desc: 'Select primary, secondary, accent, and neutral hex values.', tab: 'brandkit' },
        { id: 'step_6', label: 'Build Standalone HTML5 Landing Page', desc: 'Generate 100% clean, standalone HTML5/React code with zero vendor lock-in.', tab: 'page_architect' }
      ]
    },
    {
      id: 2,
      title: 'Pillar 3: Grow',
      sub: 'Direct-Response Creatives & Copy',
      icon: Wand2,
      steps: [
        { id: 'step_7', label: 'Produce Multi-Format Ad Graphics (1:1, 9:16, 16:9)', desc: 'Generate coordinated social banners styled with brand tokens.', tab: 'nova_design' },
        { id: 'step_8', label: 'Draft Direct-Response Copy Suite', desc: 'Generate AIDA, PAS, and viral hooks for landing page and social.', tab: 'copywriting' }
      ]
    },
    {
      id: 3,
      title: 'Pillar 4: Sell',
      sub: 'Lead Magnet & Funnel Automation',
      icon: ShoppingBag,
      steps: [
        { id: 'step_9', label: 'Deploy Lead Magnet Squeeze Funnel', desc: 'Offer value-packed swipe files and capture high-intent emails.', tab: 'automation' },
        { id: 'step_10', label: 'Orchestrate Webinar Funnel Masterclass', desc: 'Set up live registration, VIP pass ticketing, and reminders.', tab: 'campaign_studio' }
      ]
    },
    {
      id: 4,
      title: 'Pillar 5: Manage',
      sub: 'Outbound Prospecting & CRM Deals',
      icon: Users,
      steps: [
        { id: 'step_11', label: 'Qualify B2B Decision-Makers', desc: 'Discover high-intent accounts matching your exact ICP.', tab: 'leads' },
        { id: 'step_12', label: 'Manage Customer Pipeline in CRM', desc: 'Track deals from initial contact to paid customer acquisition.', tab: 'crm' }
      ]
    }
  ];

  const toggleStep = (stepId: string) => {
    setCompletedSteps(prev => {
      const next = new Set(prev);
      if (next.has(stepId)) {
        next.delete(stepId);
      } else {
        next.add(stepId);
        toast.success('Milestone completed!');
      }
      safeStorage.setItem(`novacontent_launchpad_steps_${businessName}`, JSON.stringify(Array.from(next)));
      return next;
    });
  };

  const totalSteps = pillars.flatMap(p => p.steps).length;
  const progressPercent = Math.round((completedSteps.size / totalSteps) * 100);

  // Send message to AI Co-Founder API
  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputMessage).trim();
    if (!text || isAiThinking) return;

    const ok = await deductCredits(1, 'co_founder_chat');
    if (!ok) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: 'Just now'
    };

    setMessages(prev => [...prev, userMsg]);
    if (!textToSend) setInputMessage('');
    setIsAiThinking(true);

    try {
      const targetUserId = user?.uid || user?.email || '';
      const response = await fetch('/api/launchpad/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': targetUserId,
          'x-credit-handled': 'true'
        },
        body: JSON.stringify({
          userId: targetUserId,
          messages: [...messages, userMsg].map(m => ({
            role: m.sender === 'user' ? 'user' : 'model',
            content: m.text
          })),
          context: {
            businessName,
            industry,
            businessType,
            developmentStage,
            revenueGoal,
            solution: coreOffer,
            targetAudience: {
              personaName: targetAudience
            },
            strategy: {
              valueProposition: coreOffer
            }
          }
        })
      });

      if (response.ok) {
        const data = await response.json();
        const reply = data.reply || data.response || data.message;
        if (reply) {
          setMessages(prev => [...prev, {
            id: `ai-${Date.now()}`,
            sender: 'ai',
            text: reply,
            timestamp: 'Just now'
          }]);
          setIsAiThinking(false);
          return;
        }
      }
    } catch (err) {
      console.warn('AI Co-Founder API fallback:', err);
    }

    // High-context deterministic co-founder response based on user business
    setTimeout(() => {
      let aiText = `For ${businessName} in ${industry}, our highest-leverage next move is generating your standalone HTML5 landing page with Page Architect. This immediately establishes your direct-response offer for ${targetAudience}.`;
      let action = { label: 'Open Page Architect →', tab: 'page_architect' };

      if (text.toLowerCase().includes('lead') || text.toLowerCase().includes('customer')) {
        aiText = `To acquire leads for ${businessName}, let's scrape and verify decision-makers matching "${targetAudience}" with 90%+ qualification scores.`;
        action = { label: 'Open Lead Generator →', tab: 'leads' };
      } else if (text.toLowerCase().includes('creative') || text.toLowerCase().includes('ad') || text.toLowerCase().includes('image')) {
        aiText = `Let's generate your 6 multi-format ad graphics (1:1 feed, 9:16 story, and 16:9 landscape) styled with your brand colors.`;
        action = { label: 'Open Creative Studio →', tab: 'nova_design' };
      } else if (text.toLowerCase().includes('copy') || text.toLowerCase().includes('hook')) {
        aiText = `I recommend drafting an AIDA and PAS headline sequence focused on solving the core friction for ${targetAudience}.`;
        action = { label: 'Open Copywriting Studio →', tab: 'copywriting' };
      }

      setMessages(prev => [...prev, {
        id: `ai-${Date.now()}`,
        sender: 'ai',
        text: aiText,
        timestamp: 'Just now',
        suggestedAction: action
      }]);
      setIsAiThinking(false);
    }, 800);
  };

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isAiThinking]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 text-left">
      
      {/* 1. TOP HEADER & BUSINESS BANNER */}
      <div className={cn(
        "p-6 sm:p-7 rounded-3xl border transition-colors flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xs",
        isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
      )}>
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-2 text-[11px]">
            <span className="font-bold uppercase tracking-wider text-[#FF9B35]">
              Business Launchpad · GTM Highway
            </span>
            <span className={isDark ? "text-zinc-600" : "text-[#D4CFC4]"}>·</span>
            <span className="font-semibold text-emerald-600 flex items-center gap-1">
              <CheckCircle2 size={13} />
              {developmentStage}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {businessName} Launchpad
          </h1>
          <p className={cn("text-xs mt-1 max-w-xl", isDark ? "text-zinc-400" : "text-[#777A80]")}>
            Execute the 5 core launch pillars to bring your venture from raw concept to customer acquisition in 20–30 minutes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 shrink-0">
          {onOpenQuestionnaire && (
            <button
              onClick={onOpenQuestionnaire}
              className={cn(
                "flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs font-semibold transition-all cursor-pointer shadow-2xs whitespace-nowrap",
                isDark ? "bg-zinc-800 border-zinc-700 text-zinc-200 hover:bg-zinc-700" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D] hover:border-[#17191D]"
              )}
            >
              <Edit3 size={13} />
              <span>Edit Onboarding Details</span>
            </button>
          )}

          <div className={cn("flex items-center gap-3 pl-4 border-l", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
            <div className="text-right">
              <div className={cn("text-[10px] uppercase font-bold tracking-wider", isDark ? "text-zinc-400" : "text-[#777A80]")}>Launch Progress</div>
              <div className="text-xl font-black text-[#FF9B35] tabular-nums">{progressPercent}%</div>
            </div>
            <div className={cn(
              "w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-sm tabular-nums",
              isDark ? "bg-[#FF9B35]/15 text-[#FF9B35]" : "bg-[#17191D] text-white"
            )}>
              {completedSteps.size}/{totalSteps}
            </div>
          </div>
        </div>
      </div>

      {/* 2. THREE IMMEDIATE NEXT STEPS TO LAUNCH */}
      <div className={cn(
        "p-6 rounded-3xl border transition-colors shadow-xs space-y-4",
        isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
      )}>
        <div className={cn("flex items-center justify-between border-b pb-3", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
          <div>
            <h3 className="text-base font-extrabold tracking-tight flex items-center gap-2">
              <Rocket size={17} className="text-[#FF9B35]" />
              <span>Next Steps to Launch Your Business</span>
            </h3>
            <p className={cn("text-xs mt-0.5", isDark ? "text-zinc-400" : "text-[#777A80]")}>Complete these 3 foundational actions to unlock customer traffic.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Step 1: Business Foundation */}
          <div className={cn(
            "p-5 rounded-2xl border transition-all flex flex-col justify-between space-y-3",
            isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
          )}>
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className={cn("w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs tabular-nums", isDark ? "bg-[#FF9B35]/15 text-[#FF9B35]" : "bg-[#17191D] text-[#FF9B35]")}>
                  1
                </span>
                <span className={cn("text-[10px] font-bold uppercase tracking-wider", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                  Foundation
                </span>
              </div>
              <h4 className="text-sm font-bold">Lock Business Foundation</h4>
              <p className={cn("text-xs mt-1", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                Refine value propositions, competitive advantage, and ICP pain points.
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('foundation')}
              className={cn(
                "w-full flex items-center justify-center gap-1.5 py-2.5 rounded-full text-xs font-bold transition-all shadow-xs cursor-pointer whitespace-nowrap",
                isDark ? "bg-white text-[#17191D] hover:bg-zinc-200" : "bg-[#17191D] hover:bg-[#262930] text-white"
              )}
            >
              <span>Open Business Foundation</span>
              <ArrowRight size={13} />
            </button>
          </div>

          {/* Step 2: Brand Identity */}
          <div className={cn(
            "p-5 rounded-2xl border transition-all flex flex-col justify-between space-y-3",
            isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
          )}>
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className={cn("w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs tabular-nums", isDark ? "bg-[#FF9B35]/15 text-[#FF9B35]" : "bg-[#17191D] text-[#FF9B35]")}>
                  2
                </span>
                <span className={cn("text-[10px] font-bold uppercase tracking-wider", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                  Design
                </span>
              </div>
              <h4 className="text-sm font-bold">Generate Brand Identity</h4>
              <p className={cn("text-xs mt-1", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                Generate atomic 4-token color palette, typography hierarchy, and vector SVG logo.
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('brandkit')}
              className={cn(
                "w-full flex items-center justify-center gap-1.5 py-2.5 rounded-full text-xs font-bold transition-all shadow-xs cursor-pointer whitespace-nowrap",
                isDark ? "bg-white text-[#17191D] hover:bg-zinc-200" : "bg-[#17191D] hover:bg-[#262930] text-white"
              )}
            >
              <span>Build Brand Identity</span>
              <ArrowRight size={13} />
            </button>
          </div>

          {/* Step 3: Standalone Website */}
          <div className={cn(
            "p-5 rounded-2xl border transition-all flex flex-col justify-between space-y-3",
            isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
          )}>
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className={cn("w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs tabular-nums", isDark ? "bg-[#FF9B35]/15 text-[#FF9B35]" : "bg-[#17191D] text-[#FF9B35]")}>
                  3
                </span>
                <span className={cn("text-[10px] font-bold uppercase tracking-wider", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                  Website
                </span>
              </div>
              <h4 className="text-sm font-bold">Build Standalone Website</h4>
              <p className={cn("text-xs mt-1", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                Generate clean, high-speed HTML5 & React landing page with zero vendor lock-in.
              </p>
            </div>
            <button
              onClick={() => onNavigateTab('page_architect')}
              className={cn(
                "w-full flex items-center justify-center gap-1.5 py-2.5 rounded-full text-xs font-bold transition-all shadow-xs cursor-pointer whitespace-nowrap",
                isDark ? "bg-white text-[#17191D] hover:bg-zinc-200" : "bg-[#17191D] hover:bg-[#262930] text-white"
              )}
            >
              <span>Launch Page Architect</span>
              <ArrowRight size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* 3. AI CO-FOUNDER CONVERSATIONAL WORKSPACE */}
      <div className={cn(
        "p-6 sm:p-7 rounded-3xl border transition-colors shadow-xs space-y-4",
        isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
      )}>
        <div className={cn("flex items-center justify-between border-b pb-3", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-nc-gradient text-white flex items-center justify-center font-bold shadow-xs">
              <Bot size={18} />
            </div>
            <div>
              <h3 className="text-base font-extrabold tracking-tight flex items-center gap-2">
                <span>AI Co-Founder & Funnel Strategist</span>
                <span className="text-[11px] font-semibold text-emerald-600">· Active</span>
              </h3>
              <p className={cn("text-xs", isDark ? "text-zinc-400" : "text-[#777A80]")}>Context-aware assistant initialized with your business foundation.</p>
            </div>
          </div>

          <div className={cn("hidden sm:flex items-center gap-1.5 text-xs", isDark ? "text-zinc-400" : "text-[#777A80]")}>
            <span>Target:</span>
            <strong className={isDark ? "text-zinc-200" : "text-[#17191D]"}>{revenueGoal}</strong>
          </div>
        </div>

        {/* Quick Suggestion Chips */}
        <div className="flex flex-wrap gap-2 pt-1">
          {[
            'Generate my 20-minute launch checklist',
            'Suggest high-converting hooks for my ICP',
            'What lead magnet converts best for my niche?',
            'Audit my unique value proposition'
          ].map((prompt, i) => (
            <button
              key={i}
              type="button"
              onClick={() => handleSendMessage(prompt)}
              className={cn(
                "px-3.5 py-1.5 rounded-full text-[11px] font-semibold border transition-all cursor-pointer",
                isDark 
                  ? "bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-[#FF9B35] hover:text-white" 
                  : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D] hover:border-[#17191D] hover:bg-white"
              )}
            >
              ✦ {prompt}
            </button>
          ))}
        </div>

        {/* Chat Stream Window */}
        <div className={cn(
          "h-64 overflow-y-auto rounded-2xl p-4 border space-y-3 custom-scrollbar",
          isDark ? "bg-zinc-950/80 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
        )}>
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                "flex flex-col text-xs leading-relaxed max-w-[85%]",
                msg.sender === 'user' ? "ml-auto items-end" : "mr-auto items-start"
              )}
            >
              <div className={cn(
                "p-3.5 rounded-2xl",
                msg.sender === 'user'
                  ? isDark ? "bg-zinc-800 text-white font-medium" : "bg-[#17191D] text-white font-medium"
                  : isDark
                    ? "bg-zinc-900 border border-zinc-800 text-zinc-200"
                    : "bg-white border border-[#E8E4DC] text-[#17191D] shadow-2xs"
              )}>
                <p className="whitespace-pre-wrap">{msg.text}</p>
                
                {msg.suggestedAction && (
                  <button
                    onClick={() => onNavigateTab(msg.suggestedAction!.tab)}
                    className={cn(
                      "mt-3 flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-bold text-[11px] transition-all shadow-xs cursor-pointer",
                      isDark ? "bg-white text-[#17191D] hover:bg-zinc-200" : "bg-[#17191D] hover:bg-[#262930] text-white"
                    )}
                  >
                    <span>{msg.suggestedAction.label}</span>
                  </button>
                )}
              </div>
              <span className={cn("text-[9px] mt-1 px-1", isDark ? "text-zinc-500" : "text-[#777A80]")}>{msg.timestamp}</span>
            </div>
          ))}

          {isAiThinking && (
            <div className="flex items-center gap-2 text-xs text-[#FF9B35] font-medium">
              <Bot size={14} />
              <span>Analyzing business context &amp; formulating plan...</span>
            </div>
          )}
          <div ref={chatBottomRef} />
        </div>

        {/* Message Input Box */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            placeholder={`Ask your AI Co-Founder about ${businessName} strategy, funnels, or messaging...`}
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            className={cn(
              "flex-1 px-4 py-2.5 rounded-full text-xs border outline-none font-medium transition-colors",
              isDark 
                ? "bg-zinc-950 border-zinc-800 text-white focus:border-[#FF9B35]" 
                : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D] focus:border-[#17191D] focus:bg-white"
            )}
          />
          <button
            type="submit"
            disabled={!inputMessage.trim() || isAiThinking}
            className={cn(
              "px-5 py-2.5 rounded-full text-xs font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50 flex items-center gap-1.5 whitespace-nowrap",
              isDark ? "bg-white text-[#17191D] hover:bg-zinc-200" : "bg-[#17191D] hover:bg-[#262930] text-white"
            )}
          >
            <span>Ask</span>
            <Send size={13} />
          </button>
        </form>
      </div>

      {/* 4. INTERACTIVE 5 PILLARS SELECTOR TRACK */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className={cn("text-base font-extrabold tracking-tight", isDark ? "text-white" : "text-[#17191D]")}>
            Autonomous Launch Roadmap
          </h3>
          <span className={cn("text-xs", isDark ? "text-zinc-400" : "text-[#777A80]")}>5 Strategic Pillars</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {pillars.map((pillar) => {
            const Icon = pillar.icon;
            const active = activePillar === pillar.id;
            const pillarCompletedCount = pillar.steps.filter(s => completedSteps.has(s.id)).length;
            const isAllDone = pillarCompletedCount === pillar.steps.length;

            return (
              <button
                key={pillar.id}
                onClick={() => setActivePillar(pillar.id)}
                className={cn(
                  "p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between h-28 shadow-2xs",
                  active 
                    ? isDark
                      ? "bg-zinc-900 border-[#FF9B35] ring-1 ring-[#FF9B35]/30"
                      : "bg-white border-[#17191D] ring-1 ring-[#17191D]/10 shadow-sm"
                    : isDark
                    ? "bg-zinc-900/70 border-zinc-800 hover:border-zinc-700"
                    : "bg-white border-[#E8E4DC] hover:border-[#FF9B35]/60"
                )}
              >
                <div className="flex items-center justify-between">
                  <div className={cn(
                    "w-7 h-7 rounded-xl flex items-center justify-center font-bold text-xs",
                    active
                      ? "bg-nc-gradient text-white"
                      : isDark ? "bg-zinc-800 text-zinc-400" : "bg-[#F8F7F4] text-[#17191D]"
                  )}>
                    <Icon size={14} />
                  </div>
                  {isAllDone && <CheckCircle2 size={16} className="text-emerald-600" />}
                </div>

                <div>
                  <div className={cn("text-xs font-bold truncate", isDark ? "text-white" : "text-[#17191D]")}>
                    {pillar.title}
                  </div>
                  <div className={cn("text-[10px] truncate mt-0.5", isDark ? "text-zinc-400" : "text-[#777A80]")}>{pillar.sub}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Pillar Steps Detail Card */}
        <div className={cn(
          "p-6 sm:p-7 rounded-3xl border transition-colors shadow-xs space-y-4",
          isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
        )}>
          <div className={cn("flex items-center justify-between border-b pb-4", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
            <div>
              <h3 className="text-base font-extrabold tracking-tight">{pillars[activePillar].title}</h3>
              <p className={cn("text-xs", isDark ? "text-zinc-400" : "text-[#777A80]")}>{pillars[activePillar].sub}</p>
            </div>
            <span className="text-xs font-bold text-[#FF9B35] tabular-nums">
              {pillars[activePillar].steps.filter(s => completedSteps.has(s.id)).length} of {pillars[activePillar].steps.length} Tasks Done
            </span>
          </div>

          <div className="space-y-3">
            {pillars[activePillar].steps.map((step) => {
              const isDone = completedSteps.has(step.id);
              return (
                <div
                  key={step.id}
                  className={cn(
                    "p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4",
                    isDone 
                      ? "bg-emerald-50/40 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-800/40" 
                      : isDark
                      ? "bg-zinc-950 border-zinc-800"
                      : "bg-[#F8F7F4] border-[#E8E4DC]"
                  )}
                >
                  <div className="flex items-start gap-3.5">
                    <button
                      onClick={() => toggleStep(step.id)}
                      className={cn(
                        "w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 cursor-pointer transition-colors",
                        isDone 
                          ? "bg-emerald-600 border-emerald-600 text-white" 
                          : isDark ? "bg-zinc-900 border-zinc-700 hover:border-[#FF9B35]" : "bg-white border-[#D4CFC4] hover:border-[#17191D]"
                      )}
                    >
                      {isDone && <CheckCircle2 size={14} />}
                    </button>

                    <div>
                      <h4 className={cn("text-xs font-bold", isDone ? "text-emerald-700 line-through opacity-75" : isDark ? "text-white" : "text-[#17191D]")}>
                        {step.label}
                      </h4>
                      <p className={cn("text-[11px] mt-0.5 leading-relaxed", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                        {step.desc}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 sm:self-center self-end">
                    <button
                      onClick={() => onNavigateTab(step.tab)}
                      className={cn(
                        "flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap",
                        isDark ? "bg-white text-[#17191D] hover:bg-zinc-200" : "bg-[#17191D] hover:bg-[#262930] text-white"
                      )}
                    >
                      <span>Open Module</span>
                      <ArrowRight size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

    </div>
  );
};
