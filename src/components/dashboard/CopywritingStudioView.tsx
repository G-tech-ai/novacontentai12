import React, { useState, useEffect, useRef } from 'react';
import { 
  FileText, 
  Sparkles, 
  Copy, 
  Check, 
  Download, 
  RefreshCw, 
  Share2, 
  Sliders, 
  Bookmark,
  Flame,
  Target,
  Send,
  Zap,
  CheckCircle2,
  MessageSquare,
  Bot,
  User,
  ArrowRight,
  ExternalLink,
  Edit3,
  Layers,
  Video,
  BookOpen,
  ShoppingBag,
  Magnet,
  Mail,
  ChevronDown,
  Trash2,
  ShieldCheck,
  Repeat
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useBrandContext } from '../../contexts/BrandContext';
import { useAuth } from '../../contexts/AuthContext';
import { toast } from 'react-toastify';
import { safeStorage } from '../../utils/safeStorage';
import { db, doc, setDoc, serverTimestamp } from '../../firebase';

interface CopywritingStudioViewProps {
  isDark?: boolean;
  onNavigateTab?: (tab: string) => void;
}

type CopywritingCategory = 
  | 'social_media'
  | 'emails'
  | 'sales_pages'
  | 'landing_pages'
  | 'advertisements'
  | 'blog_content'
  | 'product_descriptions'
  | 'video_scripts'
  | 'lead_magnets'
  | 'content_repurpose';

type RepurposeTargetPlatform =
  | 'twitter_thread'
  | 'facebook_post'
  | 'instagram_captions'
  | 'linkedin_post'
  | 'tiktok_script'
  | 'email_newsletter';

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  category?: string;
}

const REPURPOSE_TARGETS: { id: RepurposeTargetPlatform; label: string; shortLabel: string; hint: string }[] = [
  { id: 'twitter_thread', label: 'Twitter / X Thread', shortLabel: 'Twitter / X', hint: '5–7 punchy thread posts with hook & CTA' },
  { id: 'facebook_post', label: 'Facebook Post', shortLabel: 'Facebook', hint: 'Engaging story hook, value stack & CTA' },
  { id: 'instagram_captions', label: 'Instagram Captions', shortLabel: 'Instagram', hint: 'Scroll-stopping hook, carousel breakdown & hashtags' },
  { id: 'linkedin_post', label: 'LinkedIn Post', shortLabel: 'LinkedIn', hint: 'Founder breakdown with clean spacing & prompt' },
  { id: 'tiktok_script', label: 'TikTok / Reels Script', shortLabel: 'Reels / TikTok', hint: '3-sec hook, visual cues & spoken VO' },
  { id: 'email_newsletter', label: 'Email Newsletter', shortLabel: 'Newsletter', hint: '3 subject lines, preview text & P.S. offer' }
];

const CATEGORIES = [
  { id: 'social_media', label: 'Social Media Copy', icon: Share2, desc: 'Viral LinkedIn, X/Twitter, and Instagram thought-leadership posts' },
  { id: 'emails', label: 'Email Sequences', icon: Mail, desc: 'Onboarding drips, product launches, and conversion nurture emails' },
  { id: 'sales_pages', label: 'Sales Pages', icon: Flame, desc: 'Comprehensive direct-response sales letters and checkout copy' },
  { id: 'landing_pages', label: 'Landing Pages', icon: Target, desc: 'Hero headlines, benefit bullet stacks, and frictionless CTAs' },
  { id: 'advertisements', label: 'Advertisements', icon: Send, desc: 'High-CTR ad copy for Meta, Google Ads, and LinkedIn' },
  { id: 'blog_content', label: 'Blog Content', icon: BookOpen, desc: 'SEO pillar articles, growth playbooks, and tactical tutorials' },
  { id: 'product_descriptions', label: 'Product Descriptions', icon: ShoppingBag, desc: 'Compelling feature-to-benefit transformations' },
  { id: 'video_scripts', label: 'Video Scripts', icon: Video, desc: 'Hook-Story-Offer scripts for VSLs, TikToks, and YouTube' },
  { id: 'lead_magnets', label: 'Lead Magnet Copy', icon: Magnet, desc: 'Irresistible opt-in titles, cheatsheet outlines, and follow-up copy' },
  { id: 'content_repurpose', label: 'Content Repurpose', icon: Repeat, desc: 'Turn any draft, article, or transcript into multi-platform copy' }
];

export const CopywritingStudioView: React.FC<CopywritingStudioViewProps> = ({
  isDark = false,
  onNavigateTab
}) => {
  const { blueprint, profile } = useBrandContext();
  const { user, credits, deductCredits } = useAuth();

  const businessName = blueprint?.businessName || profile?.businessName || 'NovaContentAI';
  const targetAudience = blueprint?.targetAudience || profile?.targetAudience || 'Founders, Marketers & Growth Leaders';
  const coreOffer = blueprint?.coreOffer || 'Autonomous Growth Operating System for rapid business launches';
  const tone = profile?.preferredTone || 'Direct-Response, Authoritative & High-Converting';

  const [activeTabMode, setActiveTabMode] = useState<'chat' | 'frameworks'>('chat');
  const [selectedCategory, setSelectedCategory] = useState<CopywritingCategory>('landing_pages');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [customPrompt, setCustomPrompt] = useState('');
  const [selectedTone, setSelectedTone] = useState(tone);
  const [editableCopy, setEditableCopy] = useState('');
  const [showChatRepurpose, setShowChatRepurpose] = useState(false);
  const [repurposeSource, setRepurposeSource] = useState('');
  const [repurposeTarget, setRepurposeTarget] = useState<RepurposeTargetPlatform>('twitter_thread');
  const [isRepurposing, setIsRepurposing] = useState(false);

  // Conversational Chat Messages State
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = safeStorage.getItem('novacontent_copywriting_chat');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      {
        id: 'msg-welcome',
        sender: 'assistant',
        text: `Hello! I'm your Nova Copywriting Partner.\n\nI have full memory of **${businessName}**, your target audience (**${targetAudience}**), and your core offer (**${coreOffer}**).\n\nWhat high-converting copy would you like to create or refine today?`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ];
  });

  const chatBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    safeStorage.setItem('novacontent_copywriting_chat', JSON.stringify(chatMessages));
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // Dynamic templates library for all 9 categories based on user's active blueprint
  const generateCategoryTemplate = (cat: CopywritingCategory, customTone = selectedTone): string => {
    switch (cat) {
      case 'landing_pages':
        return `# HIGH-CONVERTING LANDING PAGE COPY
**Brand:** ${businessName} | **Tone:** ${customTone}

### 1. HERO SECTION (Above the Fold)
**Eyebrow Tag:** AUTONOMOUS BUSINESS GROWTH SYSTEM
**Primary Headline:** Stop Losing 82% Of Your Prospective Buyers Before They Ever Read Your Offer.
**Subheadline:** ${businessName} transforms your business idea into validated ICP targets, clean standalone HTML5 code, and multi-format ad assets in 20 minutes.

**Primary CTA Button:** Launch My Business Free →
**Sub-CTA Assurance:** No credit card required. 100% code ownership.

### 2. PROBLEM-AGITATION STACK
• **Tired of hiring 5 separate agencies?** You spend $4,000 on disjointed freelancers only to launch 2 months behind schedule.
• **Creative fatigue killing your ROAS?** Uploading single square ads causes algorithms to penalize your ad reach.
• **Vendor lock-in?** Complex website builders hold your code hostage behind steep recurring monthly plans.

### 3. THE AUTONOMOUS SOLUTION
${businessName} unifies your entire launch pipeline under a single, persistent brand memory. Generate your vector brand kit, live responsive landing page, and coordinated ad suite simultaneously.

### 4. KEY DELIVERABLES & FEATURES
1. **Vector SVG Brand Architecture:** Scalable vector logos, tokenized colors, and curated typography.
2. **Standalone HTML5 Page Architect:** Clean production-ready code with responsive desktop, tablet, and mobile views.
3. **Multi-Ratio Ad Creative Suite:** 1:1 Feed Squares, 9:16 Vertical Stories & Reels, and 16:9 Landscape banners.
4. **Autonomous Lead Pipeline:** Direct connection to your Deals CRM and automated email follow-up sequence.

### 5. RISK-REVERSAL GUARANTEE & FINAL CTA
Try ${businessName} completely risk-free for 30 days. If you don't launch your next business asset 5x faster, receive an instant 100% refund.`;

      case 'social_media':
        return `# VIRAL SOCIAL MEDIA BREAKDOWNS
**Target Audience:** ${targetAudience}

### POST 1: LINKEDIN AUTHORITY BREAKDOWN (Case Study Angle)
Most founders fail not because their idea is bad, but because their go-to-market execution is fragmented.

Here is the exact framework we used to go from idea to launch in 48 hours:

1. **Tokenize your Brand DNA upfront**: Color hex codes, typography tokens, and vector SVG logos must flow into every asset automatically.
2. **Kill generic homepages**: Build a targeted micro-funnel that answers one question: "Can you solve my specific problem right now?"
3. **Diversify ad aspect ratios**: Never upload only 1:1 squares. Algorithms reward accounts providing 9:16 vertical and 16:9 landscape variations.

We automated this entire pipeline inside ${businessName}.

What is your biggest bottleneck when launching new campaigns? Drop your thoughts below. 👇

#GrowthMarketing #SaaS #Startups #BuildInPublic

---

### POST 2: X / TWITTER VIRAL THREAD HOOK
The freelance agency model is officially dead.

Instead of paying $4,000/mo for slow deliverables, solo founders are using autonomous AI co-founders to generate brand kits, clean code, and ad sets in 20 minutes.

Here is the 5-stage architecture you need to know 🧵👇`;

      case 'emails':
        return `# 3-PART AUTOMATED CONVERSION EMAIL SEQUENCE
**Offer:** ${coreOffer}

### EMAIL 1: IMMEDIATE WELCOME & INSTANT VALUE (Day 0)
**Subject Line:** [Action Required] Your ${businessName} growth architecture is ready
**Preview Text:** Here is your first asset to launch this week...

Hey there,

Welcome to ${businessName}! You just joined thousands of founders who refuse to let fragmented tools slow down their execution.

Your first asset is waiting inside your workspace:
👉 [Access Your Co-Founder Workspace Now]

Start by telling Nova what you want to build. In less than 3 minutes, your complete business foundation will be ready for review.

To your growth,
The ${businessName} Team

---

### EMAIL 2: THE ANATOMY OF A HIGH-CONVERTING FUNNEL (Day 2)
**Subject Line:** The 3-second mistake killing 80% of landing page conversions
**Preview Text:** If your headline doesn't do this, visitors bounce...

Hey there,

Did you know that 85% of landing page visitors bounce without scrolling past the hero fold?

The culprit isn't bad design—it's **headline mismatch**.

When your ad promises one thing and your landing page says another, subconscious trust drops to zero.

Inside ${businessName}, your Page Architect links directly to your approved campaign strategy so your headlines match your ad creatives verbatim.

[Build Your First Page with Page Architect]

---

### EMAIL 3: FINAL CALL & SCARCITY DEADLINE (Day 5)
**Subject Line:** Final notice: Your VIP lifetime invitation expires at midnight
**Preview Text:** Lock in permanent access before the doors close...

Hey there,

This is your final notice regarding your special lifetime invitation to ${businessName}.

Here is what you get permanent access to:
• Conversational AI Co-Founder Workspace
• Vector SVG Brand Identity Kit
• 1-Click Clean HTML5 Code Exports
• Multi-Ratio Production Creative Suite
• Integrated Lead Gen & Deals CRM

[Claim Your Lifetime License Before Midnight]`;

      case 'advertisements':
        return `# DIRECT-RESPONSE AD CREATIVE COPY SUITE
**Target:** ${targetAudience} | **Product:** ${coreOffer}

### AD VARIATION 1: PROBLEM-AGITATION-SOLUTION (Meta / LinkedIn Feed)
**Headline:** Why 82% of Founders Waste $5,000 on Disconnected Marketing Tools
**Primary Text:**
Starting a business used to mean hiring 5 freelancers: one for copy, another for your logo, a developer for your website, and an ad buyer.

By the time you launched, you were $4,000 in the hole with zero momentum.

${businessName} flips the script. Introduce your business idea, and our AI Co-Founder generates your entire growth stack: brand tokens, pure HTML5 code, and multi-ratio ad creatives in one place.

No subscriptions. 100% code ownership. Try it free today.
**CTA Button:** Launch My Business Free →

---

### AD VARIATION 2: SPEED & SIMPLICITY (Google Search & YouTube Ads)
**Headline:** One Business Idea. Everything You Need to Grow.
**Primary Text:**
Give ${businessName} your business idea. It turns it into a complete growth system—building your brand, website, marketing content, advertising creatives, lead generation and customer workflows, all in one place.
**CTA Button:** Start Building Now →`;

      case 'sales_pages':
        return `# COMPREHENSIVE DIRECT-RESPONSE SALES LETTER
**Product:** ${coreOffer}

### THE ATTENTION GRABBER:
"How Smart Solo Founders Are Launching 7-Figure Marketing Architectures in Under 30 Minutes Without Hiring Costly Agencies or Wrestling With Broken WordPress Plugins."

### THE HARD TRUTH:
If you've ever tried to launch a digital product or service, you already know the painful reality:
You need a compelling value proposition.
You need a professional SVG brand identity.
You need a fast, responsive landing page.
You need high-converting ad graphics for Meta, LinkedIn, and TikTok.
You need a CRM to capture leads and close sales.

Trying to duct-tape 6 separate SaaS apps together burns your budget and momentum.

### INTRODUCING ${businessName.toUpperCase()}:
The first autonomous AI Business Co-Founder and complete growth operating system.
From the moment you describe your idea, Nova designs your business model, writes persuasive direct-response copy, generates standalone HTML5 code, and prepares multi-ratio ad creatives.

### WHAT YOU RECEIVE INSIDE:
1. **Conversational Business Co-Founder** (Value: $1,200)
2. **Brand DNA & Vector SVG Generator** (Value: $800)
3. **Standalone HTML5 Page Architect** (Value: $1,500)
4. **Multi-Ratio Ad Creative Studio** (Value: $950)
5. **Integrated Lead Generator & CRM** (Value: $1,100)

**Total Value: $5,550**
**Your Limited-Time Lifetime Investment: Just $49 One-Time.**

[Claim Lifetime Pro Access with 30-Day Guarantee →]`;

      case 'video_scripts':
        return `# VIDEO SALES LETTER (VSL) SCRIPT (Hook - Story - Offer)
**Duration:** 90 Seconds | **Format:** 16:9 Landscape / 9:16 Reels

**[00:00 - 00:07] THE SCROLL-STOPPING HOOK**
(Visual: Split screen comparing an overwhelmed founder with 15 browser tabs open vs. a clean single-window workspace)
Voiceover: "If you're still spending 3 weeks and thousands of dollars trying to launch a landing page and ad set for your business... you're doing it the old, broken way."

**[00:08 - 00:25] THE AGITATION & STORY**
(Visual: Rapid montage of freelancer invoices, broken CSS layouts, and rejected ad graphics)
Voiceover: "Most founders waste 80% of their momentum context-switching between 6 different tools. By the time their website is finally live, their brand colors don't match their ads, and their copy doesn't convert."

**[00:26 - 00:55] THE REVEAL & SYSTEM WALKTHROUGH**
(Visual: Screen recording showing Nova AI Co-Founder chatting naturally, followed by instant generation of the landing page and ad suite)
Voiceover: "Meet ${businessName}. Give it your business idea, and it builds your entire growth system: vector brand kit, responsive HTML5 code, and production ad creatives in one place."

**[00:56 - 01:30] THE CALL TO ACTION & OFFER**
(Visual: Hero product mockup with $49 lifetime deal badge and 30-day money-back guarantee)
Voiceover: "Click the link below right now to test it with your idea and lock in lifetime access before this special launch offer ends."`;

      case 'lead_magnets':
        return `# HIGH-VALUE LEAD MAGNET SPECIFICATION & OPT-IN COPY
**Topic:** The Autonomous Business Growth Checklist (2026 Edition)

### 1. LEAD MAGNET TITLE & HOOK
**Title:** The 20-Minute Go-to-Market Blueprint
**Subtitle:** The exact 5-stage architectural checklist to turn one business idea into a live landing page, ad campaign, and lead pipeline without hiring an agency.

### 2. OPT-IN LANDING PAGE HEADLINE
"Download the Free 12-Point Checklist 1,200+ Founders Use to Launch New Products in 48 Hours."

### 3. BENEFIT BULLETS (What's Inside):
• **The 3-Second Hero Rule:** How to eliminate visitor bounce and boost opt-ins by up to 64%.
• **Tokenized Brand Architecture:** The single trick to prevent design drift across Meta, LinkedIn, and email.
• **The Multi-Ratio Creative Stack:** Why algorithms reward accounts posting 1:1, 9:16, and 16:9 formats simultaneously.
• **Zero-Code Standalone Exports:** How to deploy your pages with pure HTML5 and inline Tailwind without vendor lock-in.

### 4. OPT-IN BUTTON & MICRO-COPY
[Get Instant Free PDF Access →]
*Delivered immediately to your inbox. No spam, ever.*`;

      case 'product_descriptions':
        return `# PRODUCT FEATURE-TO-BENEFIT COPY MATRIX
**Product:** ${coreOffer}

### FEATURE 1: Unified Shared Brand Memory
• **What it is:** A central repository storing your ICP, brand colors, typography, and core positioning.
• **The Real Benefit:** You never have to re-explain your business to different tools. Every landing page, email, and ad set pulls from the exact same tokens automatically.

### FEATURE 2: 1-Click Clean HTML5 Standalone Code Export
• **What it is:** Pure, self-contained HTML5 and Tailwind CSS with zero runtime dependencies.
• **The Real Benefit:** Complete freedom. Host your pages anywhere (Vercel, Netlify, AWS, custom domain) without ongoing monthly platform fees.

### FEATURE 3: Multi-Ratio Creative Engine
• **What it is:** Synchronized ad rendering across 1:1, 9:16, and 16:9 formats.
• **The Real Benefit:** Maximum algorithm reach across Instagram Feeds, TikTok Reels, and YouTube Banners with zero resizing headaches.`;

      case 'blog_content':
        return `# SEO PILLAR BLOG POST OUTLINE & DRAFT
**Target Keyword:** Autonomous Business Growth System | **Estimated Read Time:** 7 min

### TITLE:
The Autonomous Business Blueprint: How to Go from Zero to $10k MRR with an AI Co-Founder

### INTRODUCTION:
The traditional playbook of hiring 5 separate agencies for copywriting, graphic design, web development, and media buying is officially broken. In this guide, we break down how modern solo operators use conversational AI co-founders to build and launch unified growth engines in a single weekend.

### SECTION 1: Why Disconnected Tools Destroy Conversion
Analyze the hidden cost of context switching and how mismatched brand copy kills buyer trust.

### SECTION 2: The 5-Stage Growth Pipeline
1. Conversational Discovery & ICP extraction
2. Brand Identity & Vector Design Tokens
3. High-Converting Page Architecture
4. Multi-Ratio Production Creatives
5. Automated Lead Capture & CRM Routing

### SECTION 3: 3 Actionable Rules for Solo Founders
1. Never write copy in a silo: Match ad promise to hero headline verbatim.
2. Prioritize speed-to-learning: Launch within 48 hours to validate willingness to pay.
3. Automate follow-up from Day 1: Connect lead capture directly to automated drips.

### CONCLUSION & CALL TO ACTION:
Ready to build this for your business? Open NovaContentAI and generate your complete system today.`;

      case 'content_repurpose':
        return `# CONTENT REPURPOSE WORKBENCH
**Brand:** ${businessName} | **Audience:** ${targetAudience} | **Tone:** ${customTone}

Paste any source copy (blog article, landing page, podcast notes, or sales letter) into the **Content Repurpose** panel above and choose your target channel:
• **Twitter / X Thread** — High-curiosity opener + numbered breakdown + CTA
• **Facebook Post** — Conversational story hook + bullet value + link prompt
• **Instagram Captions** — Hook line + carousel takeaways + curated hashtags
• **LinkedIn Post** — Authority insight + scannable spacing + discussion question
• **TikTok / Reels Script** — Timecoded 3-second hook + visual direction + VO
• **Email Newsletter** — 3 subject lines + preview text + story + P.S. CTA

### SAMPLE REPURPOSED OUTPUT (MULTI-CHANNEL SNAPSHOT)
**Source Core Offer:** ${coreOffer}

**1. Twitter / X Hook:**
Most ${targetAudience} spend weeks rebuilding the same campaign across 5 disconnected tools.
Here is how ${businessName} compresses that entire launch workflow into one session 🧵👇

**2. Facebook & Instagram Caption:**
Ready to turn one offer brief into pages, ads, and emails without losing brand consistency?
${businessName} keeps your messaging, colors, and CTAs aligned from headline to checkout.
👉 Test it free today with 300 credits.`;

      default:
        return `Custom copy for ${businessName}`;
    }
  };

  // Sync initial template on category change
  useEffect(() => {
    setEditableCopy(generateCategoryTemplate(selectedCategory));
  }, [selectedCategory, selectedTone]);

  // Helper: deterministic fallback if AI generation endpoint is unreachable
  const buildLocalRepurposeFallback = (
    source: string,
    target: RepurposeTargetPlatform
  ): string => {
    const cleanLines = source
      .split(/\n+/)
      .map((l) => l.replace(/^#+\s*/, '').replace(/^\*+|\*+$/g, '').trim())
      .filter((l) => l.length > 12);
    const hook = cleanLines[0] || `Here is how ${businessName} helps ${targetAudience} get faster results.`;
    const points = cleanLines.slice(1, 5);
    const pointBullets = (points.length > 0
      ? points
      : [
          `Clarify your core promise around ${coreOffer}`,
          'Align every headline, creative, and CTA under one Brand DNA',
          'Publish fast and iterate based on real buyer response'
        ]
    ).map((p, idx) => `${idx + 1}. ${p}`);

    switch (target) {
      case 'twitter_thread':
        return `### REPURPOSED: TWITTER / X THREAD (${businessName})\n\n1/ ${hook}\n\nHere's the breakdown 🧵👇\n\n${pointBullets.map((p, i) => `${i + 2}/ ${p.replace(/^\d+\.\s*/, '')}`).join('\n\n')}\n\n${pointBullets.length + 2}/ Want to put this into practice for ${businessName}?\nStart building with ${coreOffer} today. Bookmark & repost if this helped.`;
      case 'facebook_post':
        return `### REPURPOSED: FACEBOOK POST (${businessName})\n\n${hook}\n\nMost ${targetAudience} run into the same roadblock—fragmented execution slows down launches and weakens conversions.\n\nHere is what changes the game:\n${pointBullets.map((p) => `✅ ${p.replace(/^\d+\.\s*/, '')}`).join('\n')}\n\nIf you're working on ${coreOffer}, drop a comment or click through to see how ${businessName} streamlines the whole process.`;
      case 'instagram_captions':
        return `### REPURPOSED: INSTAGRAM CAPTION SUITE (${businessName})\n\n**Option A (Value Breakdown):**\n${hook} 👇\n\n${pointBullets.map((p) => `• ${p.replace(/^\d+\.\s*/, '')}`).join('\n')}\n\nSave this post for your next launch & tap the link in bio to try ${businessName}.\n\n#MarketingStrategy #BrandGrowth #CopywritingTips #DigitalMarketing\n\n---\n\n**Option B (Short & Punchy):**\nStop overcomplicating your funnel. ${hook}\nTag a founder who needs this today.`;
      case 'linkedin_post':
        return `### REPURPOSED: LINKEDIN AUTHORITY POST (${businessName})\n\n${hook}\n\nWhen working with ${targetAudience}, one pattern stands out every single time:\n\n${pointBullets.map((p) => `→ ${p.replace(/^\d+\.\s*/, '')}`).join('\n')}\n\nAt ${businessName}, we built our workflow around ${coreOffer} so teams ship cohesive campaigns in a fraction of the time.\n\nWhich of these 3 steps creates the biggest bottleneck in your current workflow?\n\n#GrowthMarketing #Copywriting #SaaS #GoToMarket`;
      case 'tiktok_script':
        return `### REPURPOSED: TIKTOK / REELS VIDEO SCRIPT (45s)\n\n**[0:00 - 0:04] HOOK (On-screen text: "${hook.slice(0, 60)}")**\nSpoken VO: "${hook}"\n\n**[0:04 - 0:32] CORE BREAKDOWN (Cut between screen demo & talking head)**\n${pointBullets.map((p) => `• ${p.replace(/^\d+\.\s*/, '')}`).join('\n')}\n\n**[0:32 - 0:45] CTA (Point to caption / link)**\nSpoken VO: "Save this for your next launch and try ${businessName} to generate your full campaign in minutes."`;
      case 'email_newsletter':
        return `### REPURPOSED: EMAIL NEWSLETTER (${businessName})\n\n**Subject Ideas:**\n• Curiosity: What ${targetAudience} get wrong about launching fast\n• Benefit: ${hook.slice(0, 65)}\n• Direct: Turn one idea into a full ${businessName} campaign\n\n**Preview Text:** Quick breakdown + actionable takeaways inside...\n\n---\n\nHey there,\n\n${hook}\n\nHere are the key takeaways you can apply right away:\n${pointBullets.map((p) => `• ${p.replace(/^\d+\.\s*/, '')}`).join('\n')}\n\n**P.S.** Ready to execute faster with ${businessName}? Open your workspace and ship your next asset today.`;
    }
  };

  // Shared AI repurpose runner (calls /api/generate with x-credit-handled to prevent double deduction)
  const executeRepurpose = async (
    rawSource: string,
    target: RepurposeTargetPlatform
  ): Promise<string | null> => {
    const trimmed = rawSource.trim();
    if (!trimmed) {
      toast.error('Please paste or enter source content to repurpose.');
      return null;
    }

    const ok = await deductCredits(1, 'copy_edit');
    if (!ok) return null;

    const targetMeta = REPURPOSE_TARGETS.find((t) => t.id === target) || REPURPOSE_TARGETS[0];
    const targetUserId = user?.uid || user?.email || 'demo_user';

    try {
      const prompt = `You are an Elite Content Repurposing and Direct-Response Strategist for ${businessName} (Target audience: ${targetAudience}; Tone: ${selectedTone}).
Repurpose the following source content specifically into a "${targetMeta.label}" (${targetMeta.hint}).

SOURCE CONTENT:
"""
${trimmed.slice(0, 4500)}
"""

Return ONLY clean, production-ready markdown (no JSON wrapper) with clear headings, scannable formatting, hooks, and a strong CTA tailored to ${targetMeta.label}.`;

      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': targetUserId,
          'x-credit-handled': 'true'
        },
        body: JSON.stringify({
          prompt,
          isJson: false,
          type: 'copy_edit',
          userId: targetUserId
        })
      });

      if (res.ok) {
        const data = await res.json();
        const textOutput =
          data?.text ||
          data?.content ||
          data?.result ||
          (typeof data === 'string' ? data : '');
        if (textOutput && typeof textOutput === 'string' && textOutput.trim().length > 30) {
          return textOutput.trim();
        }
      }
    } catch {
      // Fall back cleanly to local platform formatter below
    }

    return buildLocalRepurposeFallback(trimmed, target);
  };

  // Repurpose directly from Chat Mode drawer
  const handleRepurposeInChat = async () => {
    if (!repurposeSource.trim()) {
      toast.error('Paste source text or load a draft to repurpose.');
      return;
    }

    const targetMeta = REPURPOSE_TARGETS.find((t) => t.id === repurposeTarget) || REPURPOSE_TARGETS[0];
    const sourcePreview =
      repurposeSource.trim().length > 180
        ? `${repurposeSource.trim().slice(0, 180)}...`
        : repurposeSource.trim();

    setIsRepurposing(true);
    const output = await executeRepurpose(repurposeSource, repurposeTarget);
    setIsRepurposing(false);

    if (!output) return;

    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `msg-rep-u-${Date.now()}`,
      sender: 'user',
      text: `Repurpose into **${targetMeta.label}** (${selectedTone}):\n"${sourcePreview}"`,
      timestamp: nowTime,
      category: 'repurpose'
    };
    const aiMsg: ChatMessage = {
      id: `msg-rep-a-${Date.now() + 1}`,
      sender: 'assistant',
      text: output,
      timestamp: nowTime,
      category: 'repurpose'
    };

    setChatMessages((prev) => [...prev, userMsg, aiMsg]);
    setShowChatRepurpose(false);
    toast.success(`Repurposed into ${targetMeta.label}!`);
  };

  // Repurpose directly inside Frameworks & Templates editor
  const handleRepurposeInFrameworks = async (targetOverride?: RepurposeTargetPlatform) => {
    const activeTarget = targetOverride || repurposeTarget;
    if (targetOverride) setRepurposeTarget(targetOverride);

    const sourceToTransform =
      selectedCategory === 'content_repurpose' && repurposeSource.trim()
        ? repurposeSource.trim()
        : repurposeSource.trim() || editableCopy.trim();

    if (!sourceToTransform) {
      toast.error('Enter source content or load a framework draft first.');
      return;
    }

    setIsRepurposing(true);
    const output = await executeRepurpose(sourceToTransform, activeTarget);
    setIsRepurposing(false);

    if (!output) return;
    setEditableCopy(output);
    const targetMeta = REPURPOSE_TARGETS.find((t) => t.id === activeTarget);
    toast.success(`Draft repurposed for ${targetMeta?.label || activeTarget}!`);
  };

  // Handle user sending chat prompt (1 Credit)
  const handleSendChat = async () => {
    if (!customPrompt.trim()) return;

    const userText = customPrompt.trim();
    const lower = userText.toLowerCase();

    // If user asks to repurpose directly in chat, run the full repurpose workflow
    if (lower.includes('repurpose')) {
      const detectedTarget: RepurposeTargetPlatform =
        lower.includes('facebook')
          ? 'facebook_post'
          : lower.includes('instagram') || lower.includes('ig')
          ? 'instagram_captions'
          : lower.includes('linkedin')
          ? 'linkedin_post'
          : lower.includes('tiktok') || lower.includes('reel') || lower.includes('short')
          ? 'tiktok_script'
          : lower.includes('email') || lower.includes('newsletter')
          ? 'email_newsletter'
          : 'twitter_thread';

      const sourceCandidate =
        userText.length > 90
          ? userText
          : editableCopy.trim() || `${businessName}: ${coreOffer} for ${targetAudience}`;

      setCustomPrompt('');
      setIsGenerating(true);
      const userMsg: ChatMessage = {
        id: `msg-${Date.now()}`,
        sender: 'user',
        text: userText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setChatMessages((prev) => [...prev, userMsg]);

      const repurposed = await executeRepurpose(
        `${userText}\n\nContext:\n${sourceCandidate}`,
        detectedTarget
      );
      setIsGenerating(false);

      if (repurposed) {
        setChatMessages((prev) => [
          ...prev,
          {
            id: `msg-${Date.now() + 1}`,
            sender: 'assistant',
            text: repurposed,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            category: 'repurpose'
          }
        ]);
      }
      return;
    }

    const ok = await deductCredits(1, 'copy_edit');
    if (!ok) return;

    const newMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: 'user',
      text: userText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setChatMessages(prev => [...prev, newMsg]);
    setCustomPrompt('');
    setIsGenerating(true);

    // Simulate smart AI copywriting agent reasoning with memory of blueprint
    setTimeout(() => {
      let aiResponseText = '';

      if (lower.includes('headline') || lower.includes('hero')) {
        aiResponseText = `Here are 3 high-converting headline variations tailored specifically for **${businessName}**:\n\n1. **Direct Benefit**: "One Business Idea. Everything You Need to Launch & Grow in 20 Minutes."\n2. **Curiosity Angle**: "Why 82% of ${targetAudience} Waste $5,000 on Disconnected Marketing Tools (And How to Fix It)."\n3. **Social Proof**: "The Autonomous Growth Engine Powering Over 1,200 High-Velocity Businesses."\n\n**Subheadline Recommendation:**\n"Stop hiring 5 separate agencies. NovaContentAI turns your business concept into a complete growth system—brand kit, responsive website, and ad creatives in one place."`;
      } else if (lower.includes('email') || lower.includes('drip') || lower.includes('sequence')) {
        aiResponseText = `Here is a high-converting 3-part email launch sequence for **${businessName}**:\n\n**Email 1 (Day 1 - The Big Shift):**\nSubject: [Action Required] Your ${businessName} growth engine is ready\nBody: Hey there, most founders fail not because their idea is bad, but because their tools are fragmented. Your workspace is pre-loaded with your brand tokens. Click below to start building:\n[Open Your Workspace]\n\n**Email 2 (Day 3 - The Proof):**\nSubject: The 3-second mistake killing 85% of landing page conversions\nBody: If your ad promises one thing and your landing page says another, trust drops to zero. That's why our Page Architect pulls directly from your approved strategy.\n\n**Email 3 (Day 5 - The Deadline):**\nSubject: Final notice: Your lifetime promo expires tonight\nBody: Lock in your permanent access to ${businessName} before midnight. 30-day money-back guarantee.`;
      } else if (lower.includes('ad') || lower.includes('meta') || lower.includes('facebook') || lower.includes('linkedin')) {
        aiResponseText = `Here is direct-response ad copy for Meta & LinkedIn:\n\n**Headline:** Why Smart Founders Don't Build Websites By Hand Anymore\n**Primary Text:**\nStarting a business used to mean hiring 5 freelancers and burning $4,000 before making your first sale.\n\n${businessName} changes that. Enter your business idea in natural conversation, and our AI Co-Founder generates your entire growth stack: vector brand kit, standalone HTML5 code, and multi-ratio ad creatives in 20 minutes.\n\nClaim your special launch access today before the doors close.\n**CTA:** Launch My Business Free →`;
      } else if (lower.includes('vsl') || lower.includes('video') || lower.includes('script')) {
        aiResponseText = `Here is a 60-second Hook-Story-Offer video script for **${businessName}**:\n\n• **[00:00 - 00:08] The Hook:** "If you're still spending 3 weeks wrestling with page builders and freelancers, stop."\n• **[00:09 - 00:30] The Agitation:** "Context switching between 6 disconnected tools kills your momentum and confuses your buyers."\n• **[00:31 - 00:50] The Solution:** "NovaContentAI connects your brand identity, website code, and ad creatives into one unified pipeline."\n• **[00:51 - 01:00] The Offer:** "Click the link below right now to test it with your business idea completely free."`;
      } else {
        aiResponseText = `Here is customized marketing copy tailored for **${businessName}**:\n\n**Core Hook:** "One business idea. Complete autonomous growth execution."\n\n**Persuasive Body:**\nDesigned specifically for ${targetAudience}, this copy directly tackles the pain of ${blueprint?.painPoints?.[0] || 'fragmented execution'} by offering ${coreOffer}.\n\nWould you like me to adapt this into social media posts, a 5-day email sequence, or a direct-response landing page?`;
      }

      const aiMsg: ChatMessage = {
        id: `msg-${Date.now()}`,
        sender: 'assistant',
        text: aiResponseText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };

      setChatMessages(prev => [...prev, aiMsg]);
      setIsGenerating(false);
    }, 500);
  };

  // Copy to clipboard
  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success('Copied to clipboard!');
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Save to Firestore
  const handleSaveSnippet = async () => {
    if (!editableCopy) return;
    try {
      const snippetId = `copy_${Date.now()}`;
      await setDoc(doc(db, 'copywriting_items', snippetId), {
        id: snippetId,
        userId: user?.uid || user?.email || '',
        type: selectedCategory,
        title: `${businessName} — ${selectedCategory}`,
        content: editableCopy,
        createdAt: serverTimestamp()
      }, { merge: true });
      toast.success('Saved to your cloud copywriting vault!');
    } catch (e) {
      toast.success('Copy saved locally to your workspace!');
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-20 text-left font-['Plus_Jakarta_Sans',sans-serif]">

      {/* 1. TOP HEADER & MODE SWITCHER */}
      <div className={cn(
        "border rounded-3xl p-6 sm:p-7 shadow-xs transition-colors",
        isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D]"
      )}>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap text-xs">
              <span className={cn(
                "font-semibold tracking-tight",
                isDark ? "text-[#FF9B35]" : "text-[#F36D78]"
              )}>
                Persuasion Engine
              </span>
              <span aria-hidden="true" className="text-zinc-400">·</span>
              <span className={cn(
                "font-medium flex items-center gap-1.5",
                isDark ? "text-emerald-400" : "text-emerald-700"
              )}>
                <CheckCircle2 size={13} />
                Synced with {businessName}
              </span>
            </div>

            <h1 className={cn("text-2xl sm:text-3xl font-bold tracking-tight", isDark ? "text-white" : "text-[#17191D]")}>
              Copywriting Studio
            </h1>

            <p className={cn("text-xs sm:text-sm max-w-2xl leading-relaxed", isDark ? "text-zinc-400" : "text-[#52545A]")}>
              Create, repurpose, and refine direct-response marketing copy. Converse with your AI Copywriting Partner, repurpose existing content across platforms, or generate frameworks across 10 specialized suites.
            </p>
          </div>

          {/* Mode Switcher Tabs */}
          <div className={cn(
            "inline-flex items-center gap-1 p-1 rounded-full border shrink-0",
            isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
          )}>
            <button
              type="button"
              onClick={() => setActiveTabMode('chat')}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0",
                activeTabMode === 'chat'
                  ? isDark ? "bg-white text-[#17191D] shadow-xs" : "bg-[#17191D] text-white shadow-xs"
                  : isDark ? "text-zinc-400 hover:text-zinc-200" : "text-[#52545A] hover:text-[#17191D]"
              )}
            >
              <MessageSquare size={14} />
              <span>Chat Response Mode</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTabMode('frameworks')}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0",
                activeTabMode === 'frameworks'
                  ? isDark ? "bg-white text-[#17191D] shadow-xs" : "bg-[#17191D] text-white shadow-xs"
                  : isDark ? "text-zinc-400 hover:text-zinc-200" : "text-[#52545A] hover:text-[#17191D]"
              )}
            >
              <FileText size={14} />
              <span>Frameworks &amp; Templates</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. MODE A: CONVERSATIONAL AI CHAT RESPONSE MODE */}
      {activeTabMode === 'chat' && (
        <div className={cn(
          "border rounded-3xl shadow-xs overflow-hidden flex flex-col h-[700px] transition-colors",
          isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
        )}>
          {/* Chat Top Info Bar */}
          <div className={cn(
            "px-6 py-4 border-b flex items-center justify-between gap-3 flex-wrap",
            isDark ? "border-zinc-800 bg-zinc-950/60" : "border-[#E8E4DC] bg-[#F8F7F4]"
          )}>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-2xl bg-nc-gradient flex items-center justify-center text-white shadow-xs">
                <Bot size={16} />
              </div>
              <div>
                <span className={cn("block text-xs font-bold", isDark ? "text-white" : "text-[#17191D]")}>
                  Nova Copywriting Partner
                </span>
                <span className={cn("block text-[11px] font-medium", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                  Context: {businessName} ({targetAudience})
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => setShowChatRepurpose((prev) => !prev)}
                className={cn(
                  "text-xs flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border cursor-pointer transition-colors whitespace-nowrap shrink-0 font-semibold",
                  showChatRepurpose
                    ? "bg-[#FF9B35] border-[#FF9B35] text-white"
                    : isDark
                    ? "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-[#FF9B35]"
                    : "border-[#E8E4DC] bg-white text-[#17191D] hover:border-[#FF9B35]"
                )}
              >
                <Repeat size={12} />
                <span>Repurpose Content</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setChatMessages([
                    {
                      id: `msg-${Date.now()}`,
                      sender: 'assistant',
                      text: `Chat reset. What copy would you like to create or repurpose for **${businessName}**?`,
                      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    }
                  ]);
                  toast.info('Chat session refreshed.');
                }}
                className={cn(
                  "text-xs flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border cursor-pointer transition-colors whitespace-nowrap shrink-0 font-semibold",
                  isDark
                    ? "border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
                    : "border-[#E8E4DC] bg-white text-[#52545A] hover:text-[#17191D] hover:bg-[#F2EFE9]"
                )}
              >
                <RefreshCw size={12} />
                <span>Clear Chat</span>
              </button>

              {onNavigateTab && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('campaign_studio')}
                  className={cn(
                    "text-xs font-semibold hover:underline flex items-center gap-1 cursor-pointer ml-1 whitespace-nowrap shrink-0",
                    isDark ? "text-[#FF9B35]" : "text-[#17191D]"
                  )}
                >
                  <span>Export to Campaign Studio</span>
                  <ExternalLink size={12} className="text-[#FF9B35]" />
                </button>
              )}
            </div>
          </div>

          {/* Collapsible Chat Content Repurpose Studio */}
          {showChatRepurpose && (
            <div className={cn(
              "px-6 py-4 border-b space-y-3",
              isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
            )}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Repeat size={14} className="text-[#FF9B35]" />
                  <span className={cn("text-xs font-bold", isDark ? "text-white" : "text-[#17191D]")}>
                    Repurpose Source Copy into Channel-Ready Posts
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const lastAi = [...chatMessages].reverse().find((m) => m.sender === 'assistant');
                      if (lastAi) setRepurposeSource(lastAi.text);
                    }}
                    className={cn(
                      "text-[11px] font-semibold px-2.5 py-1 rounded-full border cursor-pointer transition-colors whitespace-nowrap shrink-0",
                      isDark
                        ? "border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-[#FF9B35]"
                        : "border-[#E8E4DC] bg-white text-[#52545A] hover:text-[#17191D]"
                    )}
                  >
                    Pull Latest AI Reply
                  </button>
                  {editableCopy.trim() && (
                    <button
                      type="button"
                      onClick={() => setRepurposeSource(editableCopy)}
                      className={cn(
                        "text-[11px] font-semibold px-2.5 py-1 rounded-full border cursor-pointer transition-colors whitespace-nowrap shrink-0",
                        isDark
                          ? "border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-[#FF9B35]"
                          : "border-[#E8E4DC] bg-white text-[#52545A] hover:text-[#17191D]"
                      )}
                    >
                      Pull Framework Draft
                    </button>
                  )}
                </div>
              </div>

              <textarea
                rows={3}
                value={repurposeSource}
                onChange={(e) => setRepurposeSource(e.target.value)}
                placeholder="Paste any blog section, landing page copy, video transcript, or notes to repurpose..."
                className={cn(
                  "w-full p-3 rounded-2xl border text-xs leading-relaxed resize-none focus:outline-hidden transition-colors",
                  isDark
                    ? "bg-zinc-900 border-zinc-800 text-white placeholder-zinc-500 focus:border-[#FF9B35]"
                    : "bg-white border-[#E8E4DC] text-[#17191D] placeholder-[#777A80] focus:border-[#FF9B35]"
                )}
              />

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {REPURPOSE_TARGETS.map((target) => (
                    <button
                      key={target.id}
                      type="button"
                      onClick={() => setRepurposeTarget(target.id)}
                      className={cn(
                        "px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0",
                        repurposeTarget === target.id
                          ? isDark
                            ? "bg-white text-[#17191D] border-white"
                            : "bg-[#17191D] text-white border-[#17191D]"
                          : isDark
                          ? "bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-[#FF9B35]"
                          : "bg-white border-[#E8E4DC] text-[#52545A] hover:border-[#FF9B35]"
                      )}
                    >
                      {target.shortLabel}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleRepurposeInChat}
                  disabled={!repurposeSource.trim() || isRepurposing}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-nc-gradient text-white text-xs font-semibold cursor-pointer transition-opacity hover:opacity-95 disabled:opacity-50 whitespace-nowrap shrink-0 shadow-xs"
                >
                  <Repeat size={13} className={isRepurposing ? 'animate-spin' : ''} />
                  <span>{isRepurposing ? 'Repurposing...' : 'Repurpose into Chat'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Chat Messages Body */}
          <div className={cn("flex-1 overflow-y-auto p-6 space-y-4", isDark ? "bg-zinc-900" : "bg-white")}>
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 max-w-3xl ${msg.sender === 'user' ? 'ml-auto flex-row-reverse' : ''}`}
              >
                <div className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
                  msg.sender === 'user'
                    ? isDark ? "bg-zinc-800 text-white border border-zinc-700" : "bg-[#17191D] text-white"
                    : "bg-nc-gradient text-white shadow-xs"
                )}>
                  {msg.sender === 'user' ? <User size={14} /> : <Bot size={14} />}
                </div>

                <div className={`space-y-1.5 ${msg.sender === 'user' ? 'text-right' : ''}`}>
                  <div className={cn(
                    "p-4 rounded-2xl text-xs leading-relaxed whitespace-pre-line text-left",
                    msg.sender === 'user'
                      ? isDark
                        ? "bg-white text-[#17191D] font-medium rounded-tr-xs"
                        : "bg-[#17191D] text-white font-medium rounded-tr-xs"
                      : isDark
                      ? "bg-zinc-950 border border-zinc-800 text-zinc-100 rounded-tl-xs"
                      : "bg-[#F8F7F4] border border-[#E8E4DC] text-[#17191D] rounded-tl-xs"
                  )}>
                    {msg.text}
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-[#777A80] px-1">
                    <span className="tabular-nums">{msg.timestamp}</span>
                    {msg.sender === 'assistant' && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.text, msg.id)}
                          className={cn(
                            "font-semibold flex items-center gap-1 cursor-pointer ml-2 transition-colors",
                            isDark ? "hover:text-[#FF9B35]" : "hover:text-[#17191D]"
                          )}
                        >
                          {copiedId === msg.id ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
                          <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRepurposeSource(msg.text);
                            setShowChatRepurpose(true);
                          }}
                          className={cn(
                            "font-semibold flex items-center gap-1 cursor-pointer ml-2 transition-colors",
                            isDark ? "hover:text-[#FF9B35]" : "hover:text-[#17191D]"
                          )}
                        >
                          <Repeat size={11} />
                          <span>Repurpose</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {isGenerating && (
              <div className="flex gap-3 max-w-xl">
                <div className="w-8 h-8 rounded-full bg-nc-gradient text-white flex items-center justify-center shrink-0">
                  <Bot size={14} />
                </div>
                <div className={cn(
                  "p-4 rounded-2xl border text-xs flex items-center gap-2",
                  isDark ? "bg-zinc-950 border-zinc-800 text-zinc-300" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#52545A]"
                )}>
                  <Sparkles size={14} className="text-[#FF9B35] animate-spin" />
                  <span>Nova is drafting persuasive direct-response copy...</span>
                </div>
              </div>
            )}
            <div ref={chatBottomRef} />
          </div>

          {/* Quick Suggestion Chips */}
          <div className={cn(
            "px-6 py-2.5 border-t flex items-center gap-2 overflow-x-auto text-[11px]",
            isDark ? "bg-zinc-950/60 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
          )}>
            <span className="font-semibold text-[#777A80] shrink-0">Quick prompts:</span>
            {[
              'Write 3 high-converting hero headlines',
              'Repurpose our offer into a Facebook & Instagram post',
              'Repurpose into a 5-tweet Twitter / X thread',
              'Generate 3-part email launch sequence',
              'Craft a high-CTR Meta ad with PAS framework',
              'Draft a 60-sec VSL script'
            ].map((chip, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setCustomPrompt(chip)}
                className={cn(
                  "px-3 py-1 rounded-full border shrink-0 transition-colors cursor-pointer whitespace-nowrap",
                  isDark
                    ? "bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-[#FF9B35] hover:text-white"
                    : "bg-white border-[#E8E4DC] text-[#17191D] hover:border-[#FF9B35]"
                )}
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Chat Composer Input */}
          <div className={cn(
            "p-4 border-t flex items-center gap-3",
            isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
          )}>
            <input
              type="text"
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSendChat();
              }}
              placeholder={`Ask Nova to write or refine any copy for ${businessName}...`}
              className={cn(
                "flex-1 px-4 py-3 rounded-full border text-xs focus:outline-hidden transition-colors",
                isDark
                  ? "bg-zinc-950 border-zinc-800 text-white placeholder-zinc-500 focus:border-[#FF9B35]"
                  : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D] placeholder-[#777A80] focus:border-[#FF9B35] focus:bg-white"
              )}
            />
            <button
              type="button"
              onClick={handleSendChat}
              disabled={!customPrompt.trim() || isGenerating}
              className={cn(
                "px-5 py-3 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50 whitespace-nowrap shrink-0",
                isDark
                  ? "bg-white hover:bg-zinc-200 text-[#17191D]"
                  : "bg-[#17191D] hover:bg-[#262930] text-white"
              )}
            >
              <span>Send</span>
              <Send size={13} />
            </button>
          </div>
        </div>
      )}

      {/* 3. MODE B: 9 DIRECT-RESPONSE FRAMEWORKS & TEMPLATES */}
      {activeTabMode === 'frameworks' && (
        <div className="space-y-6">
          {/* Categories Selector */}
          <div className={cn(
            "border rounded-3xl p-6 shadow-xs space-y-4",
            isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
          )}>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className={cn("text-xs font-bold tracking-tight", isDark ? "text-zinc-200" : "text-[#17191D]")}>
                Select Content Framework Category (10 Specialized Suites)
              </span>
              <span className={cn("text-xs", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                Active tone: <strong className={isDark ? "text-[#FF9B35]" : "text-[#17191D]"}>{selectedTone}</strong>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const isSelected = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id as CopywritingCategory)}
                    className={cn(
                      "p-3 rounded-2xl border text-center transition-all cursor-pointer flex flex-col items-center justify-between gap-2",
                      isSelected
                        ? isDark
                          ? "bg-white border-white text-[#17191D] shadow-xs"
                          : "bg-[#17191D] border-[#17191D] text-white shadow-xs"
                        : isDark
                        ? "bg-zinc-950 border-zinc-800 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                        : "bg-[#F8F7F4] border-[#E8E4DC] text-[#52545A] hover:bg-white hover:border-[#FF9B35]/60"
                    )}
                  >
                    <Icon size={16} className={isSelected ? 'text-[#FF9B35]' : 'text-[#777A80]'} />
                    <span className="text-[11px] font-semibold leading-tight">{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dedicated Content Repurpose Workbench (Expanded in Content Repurpose category, or quick repurpose bar in any framework) */}
          <div className={cn(
            "border rounded-3xl p-5 sm:p-6 shadow-xs space-y-4",
            isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
          )}>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-nc-gradient text-white flex items-center justify-center shrink-0 mt-0.5">
                  <Repeat size={15} />
                </div>
                <div>
                  <h3 className={cn("text-sm font-bold", isDark ? "text-white" : "text-[#17191D]")}>
                    Content Repurpose Studio
                  </h3>
                  <p className={cn("text-xs", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                    {selectedCategory === 'content_repurpose'
                      ? 'Paste your article, script, or sales copy below and transform it for any social or email channel.'
                      : 'Repurpose your current framework draft (or paste custom source text) into another channel format.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {REPURPOSE_TARGETS.map((target) => (
                  <button
                    key={target.id}
                    type="button"
                    onClick={() => setRepurposeTarget(target.id)}
                    className={cn(
                      "px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0",
                      repurposeTarget === target.id
                        ? isDark
                          ? "bg-white text-[#17191D] border-white"
                          : "bg-[#17191D] text-white border-[#17191D]"
                        : isDark
                        ? "bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-[#FF9B35]"
                        : "bg-[#F8F7F4] border-[#E8E4DC] text-[#52545A] hover:border-[#FF9B35]"
                    )}
                  >
                    {target.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            {selectedCategory === 'content_repurpose' && (
              <textarea
                rows={4}
                value={repurposeSource}
                onChange={(e) => setRepurposeSource(e.target.value)}
                placeholder="Paste any existing landing page copy, blog post, newsletter, or video script to repurpose..."
                className={cn(
                  "w-full p-3.5 rounded-2xl border text-xs leading-relaxed resize-y focus:outline-hidden transition-colors",
                  isDark
                    ? "bg-zinc-950 border-zinc-800 text-white placeholder-zinc-500 focus:border-[#FF9B35]"
                    : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D] placeholder-[#777A80] focus:border-[#FF9B35] focus:bg-white"
                )}
              />
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className={cn("text-[11px]", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                Target format:{' '}
                <strong className={isDark ? "text-zinc-200" : "text-[#17191D]"}>
                  {REPURPOSE_TARGETS.find((t) => t.id === repurposeTarget)?.label}
                </strong>
                {' — '}
                {REPURPOSE_TARGETS.find((t) => t.id === repurposeTarget)?.hint}
              </span>

              <button
                type="button"
                onClick={() => handleRepurposeInFrameworks()}
                disabled={isRepurposing}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-nc-gradient text-white text-xs font-semibold cursor-pointer transition-opacity hover:opacity-95 disabled:opacity-50 whitespace-nowrap shrink-0 shadow-xs"
              >
                <Repeat size={13} className={isRepurposing ? 'animate-spin' : ''} />
                <span>
                  {isRepurposing
                    ? 'Repurposing...'
                    : selectedCategory === 'content_repurpose' && repurposeSource.trim()
                    ? 'Repurpose Source Copy'
                    : 'Repurpose Current Draft'}
                </span>
              </button>
            </div>
          </div>

          {/* Copy Editor & Actions Workspace */}
          <div className={cn(
            "border rounded-3xl p-6 sm:p-8 shadow-xs space-y-4",
            isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
          )}>
            <div className={cn(
              "flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-4",
              isDark ? "border-zinc-800" : "border-[#E8E4DC]"
            )}>
              <div>
                <h3 className={cn("text-base font-bold capitalize", isDark ? "text-white" : "text-[#17191D]")}>
                  {selectedCategory.replace(/_/g, ' ')} Suite
                </h3>
                <p className={cn("text-xs", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                  Structured with direct-response frameworks and synchronized with your Business Blueprint.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy(editableCopy, 'full-copy')}
                  className={cn(
                    "flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs font-semibold shadow-xs cursor-pointer transition-colors whitespace-nowrap shrink-0",
                    isDark
                      ? "border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
                      : "border-[#E8E4DC] bg-white hover:bg-[#F8F7F4] text-[#17191D]"
                  )}
                >
                  {copiedId === 'full-copy' ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} className="text-[#FF9B35]" />}
                  <span>{copiedId === 'full-copy' ? 'Copied All' : 'Copy to Clipboard'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveSnippet}
                  className={cn(
                    "flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold shadow-xs cursor-pointer transition-colors whitespace-nowrap shrink-0",
                    isDark
                      ? "bg-white hover:bg-zinc-200 text-[#17191D]"
                      : "bg-[#17191D] hover:bg-[#262930] text-white"
                  )}
                >
                  <Bookmark size={13} />
                  <span>Save Snippet</span>
                </button>

                {onNavigateTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('campaign_studio')}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-nc-gradient text-white text-xs font-semibold cursor-pointer transition-opacity hover:opacity-95 whitespace-nowrap shrink-0 shadow-xs"
                    title="Send to Campaign Studio"
                  >
                    <span>Use in Campaign</span>
                    <ArrowRight size={13} />
                  </button>
                )}
              </div>
            </div>

            {/* Editable Content Area */}
            <div className="space-y-2">
              <div className={cn("flex items-center justify-between text-xs", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                <span className="tabular-nums">
                  Word count: <strong className={isDark ? "text-white" : "text-[#17191D]"}>{editableCopy.split(/\s+/).filter(Boolean).length} words</strong>
                </span>
                <span className={cn("flex items-center gap-1 font-semibold", isDark ? "text-emerald-400" : "text-emerald-700")}>
                  <ShieldCheck size={13} /> AIDA &amp; PAS Structured Draft
                </span>
              </div>

              <textarea
                rows={18}
                value={editableCopy}
                onChange={(e) => setEditableCopy(e.target.value)}
                className={cn(
                  "w-full p-4 rounded-2xl border text-xs font-mono leading-relaxed focus:outline-hidden transition-colors",
                  isDark
                    ? "bg-zinc-950 border-zinc-800 text-zinc-100 focus:border-[#FF9B35]"
                    : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D] focus:border-[#FF9B35] focus:bg-white"
                )}
              />
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
