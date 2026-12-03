import React, { useState, useEffect, useRef } from 'react';
import { 
  Send, 
  Sparkles, 
  Bot, 
  User, 
  ArrowRight, 
  Palette, 
  Globe, 
  Megaphone,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  Info
} from 'lucide-react';
import { 
  CoFounderMessage, 
  ConversationSession, 
  BusinessProject, 
  FoundationCardData, 
  AutonomousDeliverable, 
  ExtractedFacts,
  StageNumber 
} from '../../types/coFounder';
import { ConversationHistoryPanel } from './ConversationHistoryPanel';
import { FoundationReviewCard } from './FoundationReviewCard';
import { AutonomousDeliverablesCard } from './AutonomousDeliverablesCard';
import { CoreFeaturesBuiltCard } from './CoreFeaturesBuiltCard';
import { useBrandContext } from '../../contexts/BrandContext';
import { useAuth } from '../../contexts/AuthContext';
import { safeStorage } from '../../utils/safeStorage';
import { toast } from 'react-toastify';
import { cn } from '../../lib/utils';

interface AiCoFounderWorkspaceProps {
  isDark?: boolean;
  onNavigateTab: (tabId: string) => void;
}

const DEFAULT_SUGGESTION_CHIPS = [
  "Build an AI marketing SaaS platform",
  "Launch a high-converting e-commerce brand",
  "Build a dental clinic lead acquisition funnel",
  "Start a commercial real estate platform",
  "Build a high-ticket coaching & consulting business",
  "Launch a performance digital marketing agency"
];

const INITIAL_NOVA_GREETING = `Welcome! I'm Nova, your AI Business Co-Founder.

Tell me the business you want to launch or scale. As soon as you enter your request, I will go straight to building your 3 core features:

🎨 **Brand Architect** — Vector logos, typography scale, and color tokens.
🏗️ **Page Architect** — Full direct-response sales funnel, landing page sections, and clean HTML5 export.
🚀 **Campaign Builder** — 30-day multichannel acquisition strategy, ad angles, and creative assets.

What business idea or request would you like to build right now?`;

export const AiCoFounderWorkspace: React.FC<AiCoFounderWorkspaceProps> = ({
  isDark = false,
  onNavigateTab
}) => {
  const { blueprint, setBlueprint } = useBrandContext();
  const { user, credits, deductCredits } = useAuth();

  const [isHistoryOpen, setIsHistoryOpen] = useState(true);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingFoundation, setEditingFoundation] = useState<FoundationCardData | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const buildFallbackProject = (): BusinessProject => ({
    id: 'proj_default',
    name: blueprint?.businessName || 'My Workspace',
    industry: blueprint?.niche || 'Digital Products & Services',
    tagline: blueprint?.coreOffer || 'Active campaign workspace',
    currentStage: 1,
    completedDeliverablesCount: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  });

  const buildFallbackConversation = (projName: string): ConversationSession => ({
    id: 'conv_initial',
    projectId: 'proj_default',
    projectName: projName,
    title: 'Initial Business Discovery',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    currentStage: 1,
    messages: [
      {
        id: 'msg_welcome',
        role: 'assistant',
        content: INITIAL_NOVA_GREETING,
        timestamp: new Date().toISOString(),
        stage: 1,
        suggestedChips: DEFAULT_SUGGESTION_CHIPS
      }
    ],
    facts: {
      userProvidedFacts: [],
      aiInferred: [],
      aiRecommendations: [],
      userApprovedModifications: []
    }
  });

  // Business Projects state
  const [projects, setProjects] = useState<BusinessProject[]>(() => {
    try {
      const saved = safeStorage.getItem('novacontent_cofounder_projects');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const valid = parsed.filter((p) => p && typeof p === 'object' && typeof p.name === 'string');
          if (valid.length > 0) return valid;
        }
      }
    } catch {}
    return [buildFallbackProject()];
  });

  const [activeProjectId, setActiveProjectId] = useState<string>(() => {
    try {
      const saved = safeStorage.getItem('novacontent_active_project_id');
      if (saved) return saved;
    } catch {}
    return 'proj_default';
  });

  const activeProject = projects.find((p) => p && p.id === activeProjectId) || projects[0] || buildFallbackProject();

  // Conversation sessions state
  const [conversations, setConversations] = useState<ConversationSession[]>(() => {
    try {
      const saved = safeStorage.getItem('novacontent_cofounder_conversations');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const valid = parsed.filter((c) => c && typeof c === 'object' && Array.isArray(c.messages));
          if (valid.length > 0) return valid;
        }
      }
    } catch {}
    return [buildFallbackConversation(blueprint?.businessName || 'NovaContentAI')];
  });

  const [activeConversationId, setActiveConversationId] = useState<string>(() => {
    try {
      const saved = safeStorage.getItem('novacontent_active_conversation_id');
      if (saved) return saved;
    } catch {}
    return 'conv_initial';
  });

  const activeConversation =
    conversations.find((c) => c && c.id === activeConversationId) ||
    conversations[0] ||
    buildFallbackConversation(activeProject?.name || 'My Business');

  // Sync to safeStorage
  useEffect(() => {
    safeStorage.setItem('novacontent_cofounder_projects', JSON.stringify(projects));
  }, [projects]);

  useEffect(() => {
    safeStorage.setItem('novacontent_cofounder_conversations', JSON.stringify(conversations));
  }, [conversations]);

  useEffect(() => {
    safeStorage.setItem('novacontent_active_project_id', activeProjectId);
  }, [activeProjectId]);

  useEffect(() => {
    safeStorage.setItem('novacontent_active_conversation_id', activeConversationId);
  }, [activeConversationId]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation?.messages, isTyping]);

  // Check for drafted idea from Landing Page Hero (supports both storage keys)
  useEffect(() => {
    const landingPrompt = safeStorage.getItem('novacontent_landing_prompt');
    const draftIdea = landingPrompt || safeStorage.getItem('novacontent_onboarding_draft_idea');
    if (draftIdea && draftIdea.trim().length > 0) {
      safeStorage.removeItem('novacontent_landing_prompt');
      safeStorage.removeItem('novacontent_onboarding_draft_idea');
      handleSendMessage(draftIdea.trim());
    }
  }, []);

  // Handle Send message (1 Credit)
  const handleSendMessage = async (textToSend?: string) => {
    const messageContent = (textToSend || inputText).trim();
    if (!messageContent) return;

    // Direct navigation shortcuts for the 3 Core Features
    const lowerMsg = messageContent.toLowerCase();
    if (lowerMsg.includes('brand architect') && (lowerMsg.includes('launch') || lowerMsg.includes('open') || lowerMsg.includes('go to'))) {
      toast.info('Launching Brand Architect...');
      onNavigateTab('brandkit');
      return;
    }
    if (lowerMsg.includes('page architect') && (lowerMsg.includes('launch') || lowerMsg.includes('open') || lowerMsg.includes('go to'))) {
      toast.info('Opening Page Architect...');
      onNavigateTab('page_architect');
      return;
    }
    if ((lowerMsg.includes('campaign builder') || lowerMsg.includes('campaign studio')) && (lowerMsg.includes('launch') || lowerMsg.includes('open') || lowerMsg.includes('go to'))) {
      toast.info('Launching Campaign Builder...');
      onNavigateTab('campaign_studio');
      return;
    }

    const ok = await deductCredits(1, 'co_founder_chat');
    if (!ok) return;

    const userMsg: CoFounderMessage = {
      id: `msg_user_${Date.now()}`,
      role: 'user',
      content: messageContent,
      timestamp: new Date().toISOString(),
      stage: activeConversation.currentStage
    };

    // Append user message immediately
    const updatedMessages = [...activeConversation.messages, userMsg];
    const updatedConv: ConversationSession = {
      ...activeConversation,
      messages: updatedMessages,
      updatedAt: new Date().toISOString(),
      title: activeConversation.messages.length <= 1 
        ? messageContent.slice(0, 32) + (messageContent.length > 32 ? '...' : '') 
        : activeConversation.title
    };

    setConversations(prev => prev.map(c => c.id === activeConversation.id ? updatedConv : c));
    setInputText('');
    setIsTyping(true);

    try {
      const targetUserId = user?.uid || user?.email || '';
      if (!targetUserId) {
        throw new Error('Please sign in to chat with Nova Co-Founder.');
      }
      // Call backend Co-Founder endpoint
      const response = await fetch('/api/co-founder/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': targetUserId,
          'x-credit-handled': 'true'
        },
        body: JSON.stringify({
          messages: updatedMessages.map(m => ({ role: m.role, content: m.content })),
          conversationId: activeConversation.id,
          projectId: activeConversation.projectId,
          currentStage: activeConversation.currentStage,
          blueprint: blueprint,
          facts: activeConversation.facts,
          userId: targetUserId
        })
      });

      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`);
      }

      const data = await response.json();

      // Check if deliverables should be attached
      let attachedDeliverables = data.deliverables || activeConversation.deliverables;
      if (data.stage === 'ready' && !attachedDeliverables) {
        // Fetch autonomous deliverables
        try {
          const delivRes = await fetch('/api/co-founder/deliverables', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ blueprint: data.blueprintPatch || blueprint })
          });
          if (delivRes.ok) {
            const delivData = await delivRes.json();
            attachedDeliverables = delivData.deliverables;
          }
        } catch {}
      }

      const aiMsg: CoFounderMessage = {
        id: `msg_ai_${Date.now()}`,
        role: 'assistant',
        content: data.reply || "I've analyzed your business request and built your core features.",
        timestamp: new Date().toISOString(),
        stage: data.stage || 'ready',
        extractedFacts: data.facts || activeConversation.facts,
        foundationCard: data.foundationCard,
        deliverables: attachedDeliverables,
        suggestedChips: data.suggestedChips || [],
        actionTrigger: data.actionTrigger
      };

      // If blueprint patch provided, update BrandContext and mark onboarding completed
      if (data.blueprintPatch) {
        setBlueprint({
          ...(blueprint || ({} as any)),
          ...data.blueprintPatch,
          businessName: data.blueprintPatch.businessName || blueprint?.businessName || activeProject.name
        });
        safeStorage.setItem('novacontent_onboarding_completed', 'true');
      }

      // Update project name and stage if refined
      if (data.blueprintPatch?.businessName && data.blueprintPatch.businessName !== activeProject.name) {
        setProjects(prev => prev.map(p => 
          p.id === activeProjectId 
            ? { ...p, name: data.blueprintPatch.businessName, industry: data.detectedIndustry || p.industry } 
            : p
        ));
      }

      const finalConv: ConversationSession = {
        ...updatedConv,
        currentStage: data.stage || updatedConv.currentStage,
        messages: [...updatedMessages, aiMsg],
        facts: data.facts || updatedConv.facts,
        foundationCard: data.foundationCard || updatedConv.foundationCard,
        deliverables: attachedDeliverables || updatedConv.deliverables,
        updatedAt: new Date().toISOString()
      };

      setConversations(prev => prev.map(c => c.id === activeConversation.id ? finalConv : c));

    } catch (err: any) {
      console.warn('[CO-FOUNDER CHAT CLIENT ERROR]:', err);
      toast.error('Could not reach Nova AI right now. Please try again.');
      const errorMsg: CoFounderMessage = {
        id: `msg_ai_error_${Date.now()}`,
        role: 'assistant',
        content: `I could not reach the AI service just now. Please try sending your message again in a moment, or open Brand Architect, Page Architect, or Campaign Studio directly from the toolbar above.`,
        timestamp: new Date().toISOString(),
        stage: activeConversation.currentStage
      };

      setConversations(prev => prev.map(c => 
        c.id === activeConversation.id 
          ? { ...updatedConv, messages: [...updatedMessages, errorMsg] } 
          : c
      ));
    } finally {
      setIsTyping(false);
    }
  };

  // Create fresh new chat session
  const handleNewChat = () => {
    const newId = `conv_${Date.now()}`;
    const newSession: ConversationSession = {
      id: newId,
      projectId: activeProjectId,
      projectName: activeProject.name,
      title: 'New Business Chat',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      currentStage: 1,
      messages: [
        {
          id: `msg_w_${Date.now()}`,
          role: 'assistant',
          content: INITIAL_NOVA_GREETING,
          timestamp: new Date().toISOString(),
          stage: 1,
          suggestedChips: DEFAULT_SUGGESTION_CHIPS
        }
      ],
      facts: { userProvidedFacts: [], aiInferred: [], aiRecommendations: [], userApprovedModifications: [] }
    };

    setConversations(prev => [newSession, ...prev]);
    setActiveConversationId(newId);
    toast.success('Started a fresh conversation with Nova AI Co-Founder!');
  };

  // Rename a conversation
  const handleRenameConversation = (id: string, newTitle: string) => {
    setConversations(prev => prev.map(c => c.id === id ? { ...c, title: newTitle } : c));
    toast.info('Conversation renamed.');
  };

  // Delete a conversation
  const handleDeleteConversation = (id: string) => {
    const remaining = conversations.filter(c => c.id !== id);
    if (remaining.length === 0) {
      handleNewChat();
      return;
    }
    setConversations(remaining);
    if (activeConversationId === id) {
      setActiveConversationId(remaining[0].id);
    }
    toast.success('Conversation removed.');
  };

  // Handle Foundation Approval
  const handleApproveFoundation = async (data: FoundationCardData) => {
    const approvedData: FoundationCardData = {
      ...data,
      approved: true
    };

    // Update BrandContext safely
    setBlueprint({
      ...(blueprint || ({} as any)),
      businessName: data.businessOverview?.name || activeProject.name,
      niche: data.businessOverview?.industry || activeProject.industry,
      targetAudience: data.targetMarket?.personaName || blueprint?.targetAudience || '',
      coreOffer: data.valueProposition?.coreUvp || blueprint?.coreOffer || '',
      pricePoint: data.revenueModel?.estimatedPrice || blueprint?.pricePoint || '',
      brandTone: data.brandPersonality?.tone || blueprint?.brandTone || '',
      brandColors: {
        primary: data.brandPersonality?.colors?.primary || blueprint?.brandColors?.primary || '#5555E8',
        secondary: data.brandPersonality?.colors?.secondary || blueprint?.brandColors?.secondary || '#1E293B',
        accent: data.brandPersonality?.colors?.accent || blueprint?.brandColors?.accent || '#7657E8',
        background: data.brandPersonality?.colors?.background || blueprint?.brandColors?.background || '#FFFFFF',
        text: data.brandPersonality?.colors?.text || blueprint?.brandColors?.text || '#0F172A'
      }
    });

    // Mark completed step
    safeStorage.setItem('novacontent_onboarding_completed', 'true');

    // Generate the 9 autonomous deliverables
    let delivs: AutonomousDeliverable[] = [];
    try {
      const res = await fetch('/api/co-founder/deliverables', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ blueprint: data })
      });
      if (res.ok) {
        const payload = await res.json();
        delivs = payload.deliverables;
      }
    } catch {}

    // Add confirmation message from Nova
    const launchMsg: CoFounderMessage = {
      id: `msg_approved_${Date.now()}`,
      role: 'assistant',
      content: `🎉 **Business Foundation Approved!**

I have locked your authoritative Brand Architecture into memory and synchronized your design tokens across all 9 growth modules.

Below is your **Autonomous Business Launch Stack**. Every deliverable is now configured and ready for you to preview, customize, and export.`,
      timestamp: new Date().toISOString(),
      stage: 'launched',
      deliverables: delivs.length > 0 ? delivs : undefined
    };

    setConversations(prev => prev.map(c => {
      if (c.id === activeConversation.id) {
        return {
          ...c,
          currentStage: 'launched',
          foundationCard: approvedData,
          deliverables: delivs,
          messages: [...c.messages, launchMsg]
        };
      }
      return c;
    }));

    toast.success('Business Foundation Approved! Launch Stack Generated.', { autoClose: 4000 });
  };

  // Handle Foundation Edit Modal Save
  const handleSaveFoundationEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFoundation) return;

    setConversations(prev => prev.map(c => {
      if (c.id === activeConversation.id) {
        return {
          ...c,
          foundationCard: editingFoundation
        };
      }
      return c;
    }));

    // Update blueprint context safely
    setBlueprint({
      ...(blueprint || ({} as any)),
      businessName: editingFoundation.businessOverview?.name || activeProject.name,
      niche: editingFoundation.businessOverview?.industry || activeProject.industry,
      targetAudience: editingFoundation.targetMarket?.personaName || blueprint?.targetAudience || '',
      coreOffer: editingFoundation.valueProposition?.coreUvp || blueprint?.coreOffer || '',
      pricePoint: editingFoundation.revenueModel?.estimatedPrice || blueprint?.pricePoint || '',
      brandTone: editingFoundation.brandPersonality?.tone || blueprint?.brandTone || ''
    });

    setShowEditModal(false);
    toast.success('Foundation details updated.');
  };

  return (
    <div className={cn(
      "flex h-full w-full overflow-hidden text-left font-['Plus_Jakarta_Sans',sans-serif] select-text",
      isDark ? "bg-[#09090b] text-zinc-100" : "bg-[#F8F7F4] text-[#17191D]"
    )}>
      {/* 1. Left Conversation History Panel (Collapsible) */}
      {isHistoryOpen && (
        <ConversationHistoryPanel
          conversations={conversations}
          activeConversationId={activeConversation.id}
          onSelectConversation={(id) => setActiveConversationId(id)}
          onNewChat={handleNewChat}
          onRenameConversation={handleRenameConversation}
          onDeleteConversation={handleDeleteConversation}
          activeProjectName={activeProject.name}
          projects={projects}
          isDark={isDark}
        />
      )}

      {/* 2. Main AI Chat Workspace */}
      <div className={cn(
        "flex-1 flex flex-col min-w-0 h-full overflow-hidden relative",
        isDark ? "bg-[#09090b]" : "bg-[#F8F7F4]"
      )}>
        
        {/* Top Header */}
        <header className={cn(
          "h-16 border-b px-4 sm:px-6 flex items-center justify-between shrink-0 backdrop-blur-md z-10",
          isDark
            ? "border-zinc-800 bg-zinc-950/90 text-zinc-100"
            : "border-[#E8E4DC] bg-white/95 text-[#17191D]"
        )}>
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsHistoryOpen(!isHistoryOpen)}
              className={cn(
                "p-2 rounded-full border transition-colors cursor-pointer shrink-0",
                isDark
                  ? "text-zinc-400 hover:text-white hover:bg-zinc-800 border-zinc-800"
                  : "text-[#777A80] hover:text-[#17191D] hover:bg-[#F8F7F4] border-[#E8E4DC]"
              )}
              title={isHistoryOpen ? "Collapse Chat History" : "Open Chat History"}
            >
              {isHistoryOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
            </button>

            <div className={cn(
              "w-9 h-9 rounded-xl flex items-center justify-center font-bold shrink-0",
              isDark ? "bg-[#FF9B35]/15 text-[#FF9B35]" : "bg-[#17191D] text-[#FF9B35]"
            )}>
              <Bot size={18} />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className={cn("text-sm sm:text-base font-bold truncate", isDark ? "text-white" : "text-[#17191D]")}>
                  Nova AI Co-Founder
                </h2>
                <span className={cn(
                  "hidden sm:inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border",
                  isDark
                    ? "bg-zinc-900 text-[#FF9B35] border-zinc-700"
                    : "bg-[#F8F7F4] text-[#17191D] border-[#E8E4DC]"
                )}>
                  {activeProject.name}
                </span>
              </div>
              <p className={cn("text-[11px] truncate hidden sm:block", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                Your AI business strategy partner. Describe what you are launching and open any studio below.
              </p>
            </div>
          </div>

          {/* Quick Header Navigation to 3 Core Features */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateTab('brandkit')}
              className={cn(
                "hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap",
                isDark
                  ? "border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-200"
                  : "border-[#E8E4DC] bg-white hover:border-[#FF9B35]/50 hover:bg-[#FFF5EC] text-[#17191D]"
              )}
              title="Launch Brand Architect"
            >
              <Palette size={13} className="text-[#FF9B35]" />
              <span>Brand Architect</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('page_architect')}
              className={cn(
                "hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap",
                isDark
                  ? "border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-200"
                  : "border-[#E8E4DC] bg-white hover:border-emerald-500/50 hover:bg-emerald-50 text-[#17191D]"
              )}
              title="Open Page Architect"
            >
              <Globe size={13} className="text-emerald-600" />
              <span>Page Architect</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('campaign_studio')}
              className={cn(
                "hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap",
                isDark
                  ? "border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-200"
                  : "border-[#E8E4DC] bg-white hover:border-[#F36D78]/50 hover:bg-rose-50 text-[#17191D]"
              )}
              title="Launch Campaign Builder"
            >
              <Megaphone size={13} className="text-[#F36D78]" />
              <span>Campaign Builder</span>
            </button>

            <button
              type="button"
              onClick={handleNewChat}
              className={cn(
                "flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all shadow-xs cursor-pointer ml-1 whitespace-nowrap",
                isDark ? "bg-white text-[#17191D] hover:bg-zinc-200" : "bg-[#17191D] hover:bg-[#262930] text-white"
              )}
            >
              <Sparkles size={13} className="text-[#FF9B35]" />
              <span>New Chat</span>
            </button>
          </div>
        </header>

        {/* Message Thread Scroll Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 space-y-6 custom-scrollbar">
          
          {/* Welcome introductory hero when conversation is fresh */}
          {activeConversation.messages.length <= 1 && (
            <div className="max-w-2xl mx-auto my-6 text-center space-y-4">
              <p className="text-xs font-bold uppercase tracking-wider text-[#FF9B35]">
                Conversational Business Launchpad
              </p>

              <h1 className={cn("text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight", isDark ? "text-white" : "text-[#17191D]")}>
                One Business Idea. <span className="text-nc-gradient">Everything You Need to Grow.</span>
              </h1>

              <p className={cn("text-sm leading-relaxed max-w-xl mx-auto", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                Tell me about your business idea. I will help clarify your positioning, lock in your brand foundation, and jumpstart your core campaign assets.
              </p>

              {/* Suggestion Chips */}
              <div className="pt-2 flex flex-wrap justify-center gap-2">
                {DEFAULT_SUGGESTION_CHIPS.map((chip, idx) => (
                  <button
                    type="button"
                    key={idx}
                    onClick={() => handleSendMessage(chip)}
                    className={cn(
                      "px-4 py-2 rounded-full border text-xs font-medium transition-all cursor-pointer text-left",
                      isDark
                        ? "border-zinc-800 bg-zinc-900 hover:border-[#FF9B35] text-zinc-200"
                        : "border-[#E8E4DC] bg-white hover:border-[#17191D] hover:bg-[#17191D] hover:text-white text-[#17191D] shadow-2xs"
                    )}
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Messages list */}
          {activeConversation.messages.map((msg) => {
            const isAi = msg.role === 'assistant';

            return (
              <div
                key={msg.id}
                className={cn(
                  "flex gap-3 max-w-3xl",
                  isAi ? "mr-auto" : "ml-auto flex-row-reverse"
                )}
              >
                {/* Avatar */}
                <div className={cn(
                  "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 font-bold text-xs shadow-2xs mt-1",
                  isAi 
                    ? "bg-nc-gradient text-white" 
                    : isDark
                      ? "bg-zinc-900 border border-zinc-800 text-[#FF9B35]"
                      : "bg-white border border-[#E8E4DC] text-[#17191D]"
                )}>
                  {isAi ? <Bot size={16} /> : <User size={16} />}
                </div>

                {/* Message Content Bubble */}
                <div className={cn(
                  "space-y-3 min-w-0 max-w-[85%] sm:max-w-[80%]",
                  isAi ? "text-left" : "text-right"
                )}>
                  <div className={cn(
                    "p-4 sm:p-5 rounded-3xl text-xs sm:text-sm leading-relaxed border transition-shadow",
                    isAi 
                      ? isDark
                        ? "bg-zinc-900 border-zinc-800 text-zinc-100"
                        : "bg-white border-[#E8E4DC] text-[#17191D] shadow-xs"
                      : isDark
                        ? "bg-zinc-800 border-zinc-700 text-white text-left"
                        : "bg-[#17191D] border-[#17191D] text-white shadow-xs text-left"
                  )}>
                    {/* Render message with clean markdown linebreaks */}
                    <div className="space-y-2 whitespace-pre-wrap">
                      {msg.content}
                    </div>

                    {/* Action Trigger Button if present */}
                    {msg.actionTrigger && (
                      <div className={cn("mt-3 pt-3 border-t flex items-center justify-start", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
                        <button
                          type="button"
                          onClick={() => {
                            if (msg.actionTrigger?.tab) {
                              onNavigateTab(msg.actionTrigger.tab);
                              toast.info(`Navigating to ${msg.actionTrigger.label || msg.actionTrigger.tab}`);
                            }
                          }}
                          className={cn(
                            "inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-all shadow-xs cursor-pointer",
                            isDark ? "bg-white text-[#17191D] hover:bg-zinc-200" : "bg-[#17191D] hover:bg-[#262930] text-white"
                          )}
                        >
                          <span>{msg.actionTrigger.label || 'Open Module'}</span>
                          <ArrowRight size={13} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Fact Extraction Summary if available on assistant turn */}
                  {isAi && Array.isArray(msg.extractedFacts?.userProvidedFacts) && msg.extractedFacts.userProvidedFacts.length > 0 && (
                    <div className={cn(
                      "p-3.5 rounded-2xl border text-left space-y-1.5",
                      isDark ? "bg-zinc-900/70 border-zinc-800" : "bg-white border-[#E8E4DC]"
                    )}>
                      <div className={cn("flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                        <Info size={11} className="text-[#FF9B35]" />
                        <span>Active Business Facts Captured</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {msg.extractedFacts.userProvidedFacts.map((fact, idx) => (
                          <span
                            key={idx}
                            className={cn(
                              "px-2.5 py-0.5 rounded-lg border text-[10px] font-medium truncate max-w-xs",
                              isDark ? "bg-zinc-950 border-zinc-800 text-zinc-200" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
                            )}
                          >
                            ✓ {fact}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Embedded Foundation Review Card if present on message */}
                  {isAi && msg.foundationCard && (
                    <FoundationReviewCard
                      data={msg.foundationCard}
                      onApprove={handleApproveFoundation}
                      onEdit={(data) => {
                        setEditingFoundation(data);
                        setShowEditModal(true);
                      }}
                      onContinueChat={() => textareaRef.current?.focus()}
                      isDark={isDark}
                    />
                  )}

                  {/* 3 Core Features Built Card */}
                  {isAi && (msg.stage === 'ready' || msg.deliverables || msg.stage === 'launched' || msg.foundationCard) && (
                    <CoreFeaturesBuiltCard
                      businessName={blueprint?.businessName || msg.foundationCard?.businessOverview?.name || activeProject.name}
                      industry={blueprint?.niche || msg.foundationCard?.businessOverview?.industry || activeProject.industry}
                      brandColors={blueprint?.brandColors || msg.foundationCard?.brandPersonality?.colors}
                      onNavigateTab={onNavigateTab}
                      isDark={isDark}
                    />
                  )}

                  {/* Embedded Autonomous Deliverables Card if present on message */}
                  {isAi && msg.deliverables && (
                    <AutonomousDeliverablesCard
                      deliverables={msg.deliverables}
                      onOpenModule={(tab) => onNavigateTab(tab)}
                      isDark={isDark}
                    />
                  )}

                  {/* Follow-up Quick Suggestion Chips */}
                  {isAi && msg.suggestedChips && msg.suggestedChips.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {msg.suggestedChips.map((chip, i) => (
                        <button
                          type="button"
                          key={i}
                          onClick={() => handleSendMessage(chip)}
                          className={cn(
                            "px-3.5 py-1.5 rounded-full border text-[11px] font-medium transition-all cursor-pointer",
                            isDark
                              ? "border-zinc-800 bg-zinc-900 hover:border-[#FF9B35] text-zinc-200"
                              : "border-[#E8E4DC] bg-white hover:border-[#17191D] hover:bg-[#17191D] hover:text-white text-[#17191D]"
                          )}
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* AI Typing Indicator */}
          {isTyping && (
            <div className="flex gap-3 max-w-3xl mr-auto">
              <div className="w-8 h-8 rounded-xl bg-nc-gradient text-white flex items-center justify-center shrink-0 font-bold text-xs shadow-2xs">
                <Bot size={16} />
              </div>
              <div className={cn(
                "p-4 rounded-2xl border text-xs shadow-xs flex items-center gap-2",
                isDark ? "bg-zinc-900 border-zinc-800 text-zinc-300" : "bg-white border-[#E8E4DC] text-[#777A80]"
              )}>
                <span className={cn("font-semibold", isDark ? "text-[#FF9B35]" : "text-[#17191D]")}>Nova Co-Founder is thinking</span>
                <div className="flex items-center gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#FF9B35] animate-bounce [animation-delay:-0.3s]" />
                  <div className="w-1.5 h-1.5 rounded-full bg-[#FF9B35] animate-bounce [animation-delay:-0.15s]" />
                  <div className="w-1.5 h-1.5 rounded-full bg-[#F36D78] animate-bounce" />
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Bottom Chat Composer Area */}
        <div className={cn(
          "p-4 sm:p-5 border-t shrink-0",
          isDark ? "border-zinc-800 bg-zinc-950" : "border-[#E8E4DC] bg-white"
        )}>
          <div className="max-w-3xl mx-auto space-y-2">
            {/* Input Composer Box */}
            <div className={cn(
              "rounded-2xl border transition-all shadow-xs p-3 flex flex-col justify-between",
              isDark
                ? "border-zinc-800 bg-zinc-900 focus-within:border-[#FF9B35]"
                : "border-[#E8E4DC] bg-[#F8F7F4] focus-within:border-[#17191D] focus-within:bg-white"
            )}>
              <textarea
                ref={textareaRef}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder="Describe the business you want to build or ask Nova anything..."
                rows={2}
                className={cn(
                  "w-full resize-none p-1 text-xs sm:text-sm bg-transparent focus:outline-none",
                  isDark ? "text-zinc-100 placeholder-zinc-500" : "text-[#17191D] placeholder-[#777A80]"
                )}
              />

              <div className={cn("flex items-center justify-between pt-2 border-t", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
                <span className={cn("text-[10px]", isDark ? "text-zinc-500" : "text-[#777A80]")}>
                  1 credit per message · Enter to send, Shift+Enter for new line
                </span>

                {/* Send Button */}
                <button
                  type="button"
                  onClick={() => handleSendMessage()}
                  disabled={isTyping || !inputText.trim()}
                  className={cn(
                    "px-4 py-2 rounded-full text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap",
                    isDark ? "bg-white text-[#17191D] hover:bg-zinc-200" : "bg-[#17191D] hover:bg-[#262930] text-white"
                  )}
                >
                  <span>Send</span>
                  <Send size={13} />
                </button>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Edit Business Information Modal */}
      {showEditModal && editingFoundation && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className={cn(
            "w-full max-w-xl max-h-[90vh] rounded-3xl border shadow-2xl p-6 text-left flex flex-col overflow-hidden",
            isDark ? "bg-zinc-900 border-zinc-800 text-zinc-100" : "bg-white border-[#E8E4DC] text-[#17191D]"
          )}>
            <div className={cn("flex items-center justify-between pb-3 border-b", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#FF9B35]">
                  Edit Foundation
                </span>
                <h3 className={cn("text-lg font-bold", isDark ? "text-white" : "text-[#17191D]")}>
                  Edit Business Information
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className={cn("p-1.5 rounded-full cursor-pointer", isDark ? "text-zinc-400 hover:text-white hover:bg-zinc-800" : "text-[#777A80] hover:text-[#17191D] hover:bg-[#F8F7F4]")}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveFoundationEdit} className="flex-1 overflow-y-auto py-4 space-y-4 pr-1 custom-scrollbar">
              <div>
                <label className={cn("block text-xs font-bold mb-1", isDark ? "text-zinc-300" : "text-[#17191D]")}>
                  Business Name
                </label>
                <input
                  type="text"
                  value={editingFoundation.businessOverview?.name || ''}
                  onChange={(e) => setEditingFoundation({
                    ...editingFoundation,
                    businessOverview: { ...(editingFoundation.businessOverview || {}), name: e.target.value } as any
                  })}
                  className={cn(
                    "w-full px-3.5 py-2 rounded-xl border text-xs outline-none",
                    isDark ? "bg-zinc-950 border-zinc-800 text-white focus:border-[#FF9B35]" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D] focus:border-[#17191D] focus:bg-white"
                  )}
                  required
                />
              </div>

              <div>
                <label className={cn("block text-xs font-bold mb-1", isDark ? "text-zinc-300" : "text-[#17191D]")}>
                  Tagline
                </label>
                <input
                  type="text"
                  value={editingFoundation.businessOverview?.tagline || ''}
                  onChange={(e) => setEditingFoundation({
                    ...editingFoundation,
                    businessOverview: { ...(editingFoundation.businessOverview || {}), tagline: e.target.value } as any
                  })}
                  className={cn(
                    "w-full px-3.5 py-2 rounded-xl border text-xs outline-none",
                    isDark ? "bg-zinc-950 border-zinc-800 text-white focus:border-[#FF9B35]" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D] focus:border-[#17191D] focus:bg-white"
                  )}
                />
              </div>

              <div>
                <label className={cn("block text-xs font-bold mb-1", isDark ? "text-zinc-300" : "text-[#17191D]")}>
                  Core Unique Value Proposition (UVP)
                </label>
                <textarea
                  rows={2}
                  value={editingFoundation.valueProposition?.coreUvp || ''}
                  onChange={(e) => setEditingFoundation({
                    ...editingFoundation,
                    valueProposition: { ...(editingFoundation.valueProposition || {}), coreUvp: e.target.value } as any
                  })}
                  className={cn(
                    "w-full px-3.5 py-2 rounded-xl border text-xs outline-none",
                    isDark ? "bg-zinc-950 border-zinc-800 text-white focus:border-[#FF9B35]" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D] focus:border-[#17191D] focus:bg-white"
                  )}
                />
              </div>

              <div>
                <label className={cn("block text-xs font-bold mb-1", isDark ? "text-zinc-300" : "text-[#17191D]")}>
                  Target Customer Persona
                </label>
                <input
                  type="text"
                  value={editingFoundation.targetMarket?.personaName || ''}
                  onChange={(e) => setEditingFoundation({
                    ...editingFoundation,
                    targetMarket: { ...(editingFoundation.targetMarket || {}), personaName: e.target.value } as any
                  })}
                  className={cn(
                    "w-full px-3.5 py-2 rounded-xl border text-xs outline-none",
                    isDark ? "bg-zinc-950 border-zinc-800 text-white focus:border-[#FF9B35]" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D] focus:border-[#17191D] focus:bg-white"
                  )}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={cn("block text-xs font-bold mb-1", isDark ? "text-zinc-300" : "text-[#17191D]")}>
                    Estimated Price Point
                  </label>
                  <input
                    type="text"
                    value={editingFoundation.revenueModel?.estimatedPrice || ''}
                    onChange={(e) => setEditingFoundation({
                      ...editingFoundation,
                      revenueModel: { ...(editingFoundation.revenueModel || {}), estimatedPrice: e.target.value } as any
                    })}
                    className={cn(
                      "w-full px-3.5 py-2 rounded-xl border text-xs outline-none",
                      isDark ? "bg-zinc-950 border-zinc-800 text-white focus:border-[#FF9B35]" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D] focus:border-[#17191D] focus:bg-white"
                    )}
                  />
                </div>

                <div>
                  <label className={cn("block text-xs font-bold mb-1", isDark ? "text-zinc-300" : "text-[#17191D]")}>
                    Primary Brand Color (Hex)
                  </label>
                  <input
                    type="text"
                    value={editingFoundation.brandPersonality?.colors?.primary || ''}
                    onChange={(e) => setEditingFoundation({
                      ...editingFoundation,
                      brandPersonality: {
                        ...(editingFoundation.brandPersonality || {}),
                        colors: { ...(editingFoundation.brandPersonality?.colors || {}), primary: e.target.value }
                      } as any
                    })}
                    className={cn(
                      "w-full px-3.5 py-2 rounded-xl border text-xs font-mono outline-none",
                      isDark ? "bg-zinc-950 border-zinc-800 text-white focus:border-[#FF9B35]" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D] focus:border-[#17191D] focus:bg-white"
                    )}
                  />
                </div>
              </div>

              <div className={cn("pt-3 border-t flex items-center justify-end gap-2", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className={cn("px-4 py-2 rounded-full text-xs font-semibold cursor-pointer", isDark ? "text-zinc-400 hover:bg-zinc-800" : "text-[#777A80] hover:bg-[#F8F7F4]")}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={cn(
                    "px-5 py-2 rounded-full text-xs font-bold transition-all shadow-xs cursor-pointer",
                    isDark ? "bg-white text-[#17191D] hover:bg-zinc-200" : "bg-[#17191D] hover:bg-[#262930] text-white"
                  )}
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
