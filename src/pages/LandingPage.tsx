import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';
import { Logo } from '../components/ui/Logo';
import { safeStorage } from '../utils/safeStorage';
import { toast } from 'react-toastify';
import {
  ArrowRight,
  Play,
  Check,
  ChevronDown,
  ExternalLink,
  Copy,
  Menu,
  X,
  Mail,
  Code2,
  Layers,
  Palette,
  Sparkles,
} from 'lucide-react';

import showcaseCampaignStudioImg from '../assets/images/showcase_campaign_studio_1795486051517.jpg';
import showcasePageArchitectImg from '../assets/images/showcase_page_architect_1795486125032.jpg';
import { LiveSitePreviewFrame } from '../components/landing/LiveSitePreviewFrame';

interface PricingPlan {
  id: string;
  name: string;
  monthlyPrice: number;
  annualPrice: number;
  creditsPerMonth: string;
  featured?: boolean;
  summary: string;
  features: string[];
  cta: string;
}

const SAAS_PLANS: PricingPlan[] = [
  {
    id: 'starter',
    name: 'Starter',
    monthlyPrice: 29,
    annualPrice: 23,
    creditsPerMonth: '2,500 credits / mo',
    summary: 'Built for solo founders and creators launching offers and lead funnels.',
    features: [
      '2,500 monthly AI generation credits',
      'Shared Brand Identity & design token memory',
      'Visual Page Architect with HTML5 export & custom domain or subdomain publishing',
      'Multi-ratio ad creative sets (1:1, 9:16, 16:9)',
      'Direct-response copywriting suite (AIDA, PAS, Story)',
      'Full commercial usage rights on exported assets',
    ],
    cta: 'Start Free with 300 Credits',
  },
  {
    id: 'growth',
    name: 'Growth',
    monthlyPrice: 79,
    annualPrice: 63,
    creditsPerMonth: '12,000 credits / mo',
    featured: true,
    summary: 'For active marketers running recurring product launches and webinar funnels.',
    features: [
      '12,000 monthly AI generation credits',
      'Everything in Starter across multiple business projects',
      'End-to-end Campaign Studio & Webinar Funnel builder',
      'B2B ICP Lead Discovery & built-in CRM deal pipeline',
      'Lead magnet & opt-in squeeze page generation',
      'Priority email support via support@novacontentai.app',
    ],
    cta: 'Start Free Trial',
  },
  {
    id: 'agency',
    name: 'Agency',
    monthlyPrice: 149,
    annualPrice: 119,
    creditsPerMonth: '35,000 credits / mo',
    summary: 'High-volume production capacity for consultants and lean client studios.',
    features: [
      '35,000 monthly AI generation credits',
      'Unlimited client brand profiles & saved workspaces',
      'High-volume campaign, funnel, and ad creative generation',
      'Clean client-ready HTML5 & React code handoff',
      'Full B2B outreach copy & lead tracking pipeline',
      'Direct founder onboarding & priority support',
    ],
    cta: 'Request Agency Billing',
  },
];

const CREDIT_BREAKDOWN = [
  {
    action: 'AI Co-Founder Chat & Copy Revision',
    credits: '1 credit',
    scope: 'Refine a headline, rewrite a section, or iterate on campaign angles',
  },
  {
    action: 'Page Architect AI Section Edit',
    credits: '2 credits',
    scope: 'Regenerate or restyle an existing landing page section on canvas',
  },
  {
    action: 'Business Blueprint & ICP Positioning',
    credits: '5 credits',
    scope: 'Structured offer strategy, buyer persona, and funnel roadmap',
  },
  {
    action: 'Direct-Response Copywriting Suite',
    credits: '5 credits',
    scope: 'Coordinated AIDA, PAS, and Story angles for ads, email, and landing pages',
  },
  {
    action: 'Multi-Ratio Visual Ad Creative Set',
    credits: '5 credits',
    scope: '1:1 Feed, 9:16 Story/Reels, and 16:9 Banner concepts styled to brand tokens',
  },
  {
    action: 'B2B ICP Lead Discovery Run',
    credits: '5 credits',
    scope: 'Targeted prospect discovery ready to move into the built-in CRM pipeline',
  },
  {
    action: 'Complete Brand Kit & Design Tokens',
    credits: '10 credits',
    scope: 'Color system, typography pairing, voice guidelines, and logo direction',
  },
  {
    action: 'Full Multi-Channel Campaign Pack',
    credits: '15 credits',
    scope: 'Campaign strategy (5) + coordinated copy suite (5) + visual ad set (5)',
  },
];

const ROADMAP_QUARTERS = [
  {
    quarter: 'Q4 2026',
    status: 'In Progress',
    title: 'Social Media & Lead Email Automation',
    summary:
      'Schedule and auto-publish posts to Facebook, Instagram, and Twitter (X), and automatically email generated leads using Gmail or SMTP.',
    items: [
      'Automated post scheduling and direct publishing to Facebook, Instagram, and Twitter (X)',
      'Email automation for generated leads—send follow-up campaigns automatically via Gmail and custom SMTP',
      'Unified campaign calendar synced with Copywriting, Creative Studio, and Lead Discovery',
      'Lead capture webhook forwarding to Zapier, Make, n8n, and HubSpot',
    ],
  },
  {
    quarter: 'Q1 2027',
    status: 'Planned',
    title: 'Client Workspaces & Team Collaboration',
    summary:
      'Purpose-built agency infrastructure so teams can manage multiple client retainers in one place.',
    items: [
      'Multi-seat team permissions (Owner, Editor, and Client Reviewer roles)',
      'Shareable client approval links with inline comments on pages, copy, and creatives',
      'Client-facing white-label workspaces on Agency tiers',
      'Reusable Brand DNA kits & campaign blueprints across client accounts',
    ],
  },
  {
    quarter: 'Q2 2027',
    status: 'Planned',
    title: 'Performance Testing & Distribution Pipelines',
    summary:
      'Close the loop between creating campaign assets and measuring what actually converts.',
    items: [
      'Direct Meta Ads & Google Ads creative export bundles',
      'Built-in A/B split testing for hero headlines, offers, and landing page layouts',
      'Two-way CRM & email autoresponder sync (Gmail, custom SMTP, Mailchimp, ActiveCampaign, Brevo)',
      'Public REST API & webhooks for automated agency campaign pipelines',
    ],
  },
  {
    quarter: 'Q3 2027',
    status: 'Planned',
    title: 'AI Video, Lip-Sync & Voice Studio',
    summary:
      'Short-form video ads, talking-head explainers, and localized voiceovers powered by transparent usage metering.',
    items: [
      'AI short-form video ads & product teasers (9:16 Reels/TikTok and 16:9 YouTube)',
      'AI lip-sync presenters & spokesperson clips from your Campaign Studio scripts',
      'Custom voice cloning & multilingual dubbing with explicit consent verification',
      'Credit-weighted video rendering plus optional Bring-Your-Own-Key (BYOK) for heavy studios',
    ],
  },
];

const FAQS = [
  {
    q: 'How do AI credits work, and how far do my 300 free credits go?',
    a: 'Every AI action in NovaContentAI deducts a predictable, server-verified number of credits—1 credit for quick copy or chat edits, 5 credits for a copywriting suite or ad creative set, and 15 credits for a complete multi-channel campaign pack. Your 300 free signup credits are enough to build roughly 20 full campaigns so you can thoroughly test output quality before paying anything.',
  },
  {
    q: 'Do I own the exported HTML5 code, copy, and visual creatives commercially?',
    a: 'Yes, 100%. You can publish pages live on a custom domain or subdomain directly in NovaContentAI, or export clean, self-contained HTML5 files with inline styling and zero proprietary runtime scripts to host on Vercel, Netlify, Cloudflare Pages, WordPress, or any client server with full commercial rights.',
  },
  {
    q: 'How does AppSumo license activation and monthly credit renewal work?',
    a: 'If you purchase NovaContentAI through AppSumo, simply click the activation link from your AppSumo Products dashboard to connect your license via official AppSumo OAuth. Your tier and monthly credit allowance—5,000 credits/mo (Tier 1), 15,000 credits/mo (Tier 2), or 35,000 credits/mo (Tier 3)—renew automatically every billing month for life (unused monthly credits reset at cycle end and do not roll over).',
  },
  {
    q: 'How does the shared Brand DNA memory keep assets consistent?',
    a: 'Once you generate or configure a Brand Kit in your workspace, NovaContentAI stores your core positioning, target audience, typography, and color tokens. Whenever you open Campaign Studio, Page Architect, Copy Studio, or Creative Studio, those brand rules load automatically so your landing page, ads, and emails look and sound like one cohesive company.',
  },
  {
    q: 'How long does it actually take to build a complete campaign?',
    a: 'Generating a coordinated campaign—strategy brief, multi-angle direct-response copy, visual ad concepts, and an editable landing page—typically takes a few minutes from start to finish, depending on how many visual creatives and custom page sections you iterate on.',
  },
  {
    q: 'Are custom domain publishing, social auto-posting, team seats, and AI video live right now?',
    a: 'Custom domain and subdomain publishing are live right now—and we want to be 100% transparent on what is coming next. Live features today include Brand Kit, Campaign & Webinar Studio, Page Architect with custom domain or subdomain publishing and standalone HTML5 export, Creative Studio, Copywriting Suite, and B2B Lead Discovery/CRM. Automated social media scheduling and posting to Facebook, Instagram, and Twitter (X), automated lead email outreach via Gmail and SMTP, multi-seat team roles, white-label portals, and AI Video/Lip-Sync are scheduled on our Q4 2026 – Q3 2027 public roadmap.',
  },
];

const PROMPT_PRESETS = [
  {
    label: 'SaaS Webinar Funnel',
    prompt:
      'Build a webinar registration funnel, AIDA ad copy, and 1:1 + 9:16 creatives for a B2B workflow automation SaaS targeting operations managers.',
  },
  {
    label: 'Agency Lead Magnet',
    prompt:
      'Create a brand kit, opt-in squeeze page, and outreach copy for a performance marketing agency offering a free Q4 ad audit checklist.',
  },
  {
    label: 'Product Launch Campaign',
    prompt:
      'Generate a standalone HTML5 launch landing page, PAS copy suite, and visual ad concepts for a minimalist productivity app for freelance designers.',
  },
  {
    label: 'Consulting Brand Kit',
    prompt:
      'Design a complete brand identity, typography tokens, and high-converting service landing page for a fractional CFO advisory firm.',
  },
];

interface LandingPageProps {
  onEnterDashboard: () => void;
  onOpenAuth: (tab?: 'signin' | 'signup') => void;
  onNavigateAbout: () => void;
  onNavigateBlog: () => void;
  onNavigatePrivacy: () => void;
  onNavigateTerms: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onEnterDashboard,
  onOpenAuth,
  onNavigateAbout,
  onNavigateBlog,
  onNavigatePrivacy,
  onNavigateTerms,
}) => {
  const { user, openRedeemModal } = useAuth();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroPrompt, setHeroPrompt] = useState('');
  const [activeStudioTab, setActiveStudioTab] = useState<number>(0);
  const [billingCycle, setBillingCycle] = useState<'annual' | 'monthly'>('annual');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [selectedPlanModal, setSelectedPlanModal] = useState<PricingPlan | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [brandPreviewPalette, setBrandPreviewPalette] = useState<'sunset' | 'obsidian' | 'cobalt'>('sunset');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const scriptId = 'appsumo-embed-script';
    const existing = document.getElementById(scriptId);
    if (existing) {
      existing.remove();
    }
    const script = document.createElement('script');
    script.id = scriptId;
    script.async = true;
    script.src = 'https://appsumo.com/api/v2/embeds/v1/embed.js';
    document.body.appendChild(script);
    return () => {
      script.remove();
    };
  }, []);

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleHeroSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned = heroPrompt.trim();
    if (cleaned) {
      safeStorage.setItem('novacontent_landing_prompt', cleaned);
    }
    if (user) {
      onEnterDashboard();
    } else {
      onOpenAuth('signup');
    }
  };

  const handlePrimaryCta = () => {
    if (user) {
      onEnterDashboard();
    } else {
      onOpenAuth('signup');
    }
  };

  const handleCopyValue = (value: string, label: string) => {
    navigator.clipboard.writeText(value);
    setCopiedId(label);
    toast.success(`Copied ${label}`);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleImageError = (key: string) => {
    setFailedImages((prev) => ({ ...prev, [key]: true }));
  };

  const brandPalettes = {
    sunset: {
      name: 'Studio Coral',
      primary: '#FF9B35',
      ink: '#17191D',
      surface: '#F8F7F4',
      muted: '#E8E4DC',
    },
    obsidian: {
      name: 'Monochrome Slate',
      primary: '#17191D',
      ink: '#09090B',
      surface: '#F8F7F4',
      muted: '#D4D4D8',
    },
    cobalt: {
      name: 'Editorial Cobalt',
      primary: '#1D4ED8',
      ink: '#141413',
      surface: '#FCFBF9',
      muted: '#E5E0D5',
    },
  };

  const currentPalette = brandPalettes[brandPreviewPalette];

  const studioTabs = [
    { id: 0, label: '01. Brand DNA' },
    { id: 1, label: '02. Page Architect' },
    { id: 2, label: '03. Creative Studio' },
    { id: 3, label: '04. Copywriting Suite' },
  ];

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#17191D] font-['Plus_Jakarta_Sans',sans-serif] selection:bg-[#FF9B35]/20 selection:text-[#17191D]">
      {/* AppSumo deal bar: it updates by itself and hides when the deal ends */}
      <div
        data-appsumo-embed="bar"
        data-slug="novacontentai"
        data-ref="b6becfc43ee438ea"
        data-theme="match"
        style={{ height: '44px', overflow: 'hidden' }}
        className="border-b border-[#E8E4DC]/80 bg-[#F8F7F4] text-[#17191D] text-xs sm:text-sm font-medium"
      >
        <a
          href="https://appsumo.com/pl/11tKkpQFE0G/"
          rel="sponsored noopener"
          target="_top"
          className="truncate"
          style={{
            display: 'block',
            height: '44px',
            lineHeight: '44px',
            padding: '0 16px',
            textAlign: 'center',
            color: 'inherit',
            font: 'inherit',
            textDecoration: 'underline',
          }}
        >
          <span>Your entire online business, from one idea</span>{' '}
          <span>Get lifetime access</span>
        </a>
      </div>

      {/* FLOATING MINIMAL NAVIGATION BAR */}
      <header className="sticky top-0 z-50 bg-[#F8F7F4]/90 backdrop-blur-md border-b border-[#E8E4DC]/80">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-18 flex items-center justify-between gap-6">
          {/* Zone 1: Clean Brand Logo */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF9B35] rounded-md"
            aria-label="NovaContentAI Home"
          >
            <Logo />
          </button>

          {/* Zone 2: Single-Line Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-8 text-[14px] font-medium text-[#777A80]"
          >
            <a
              href="#features"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('features');
              }}
              className="relative py-1 hover:text-[#17191D] transition-colors whitespace-nowrap shrink-0 group"
            >
              <span>Features</span>
              <span className="absolute left-1/2 -bottom-0.5 w-1 h-1 rounded-full bg-[#FF9B35] -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity" />
            </a>
            <a
              href="#demo"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('demo');
              }}
              className="relative py-1 hover:text-[#17191D] transition-colors whitespace-nowrap shrink-0 group"
            >
              <span>Demo</span>
              <span className="absolute left-1/2 -bottom-0.5 w-1 h-1 rounded-full bg-[#FF9B35] -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity" />
            </a>
            <a
              href="#pricing"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('pricing');
              }}
              className="relative py-1 hover:text-[#17191D] transition-colors whitespace-nowrap shrink-0 group"
            >
              <span>Pricing</span>
              <span className="absolute left-1/2 -bottom-0.5 w-1 h-1 rounded-full bg-[#FF9B35] -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity" />
            </a>
            <a
              href="#roadmap"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('roadmap');
              }}
              className="relative py-1 hover:text-[#17191D] transition-colors whitespace-nowrap shrink-0 group"
            >
              <span>Roadmap</span>
              <span className="absolute left-1/2 -bottom-0.5 w-1 h-1 rounded-full bg-[#FF9B35] -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity" />
            </a>
            <button
              type="button"
              onClick={onNavigateBlog}
              className="relative py-1 hover:text-[#17191D] transition-colors cursor-pointer whitespace-nowrap shrink-0 group"
            >
              <span>Blog</span>
              <span className="absolute left-1/2 -bottom-0.5 w-1 h-1 rounded-full bg-[#FF9B35] -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity" />
            </button>
          </nav>

          {/* Zone 3: Rounded Pill Auth & Primary CTA */}
          <div className="flex items-center gap-3 shrink-0">
            {!user && (
              <button
                type="button"
                onClick={() => onOpenAuth('signin')}
                className="hidden md:inline-flex items-center justify-center px-5 py-2.5 rounded-full text-sm font-medium border border-[#E8E4DC] bg-white text-[#17191D] hover:bg-[#F2EFE9] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Log in
              </button>
            )}
            <button
              type="button"
              onClick={handlePrimaryCta}
              className="hidden sm:inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold bg-[#17191D] text-white hover:bg-[#2A2D33] shadow-[0_10px_24px_-10px_rgba(23,25,29,0.42)] transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{user ? 'Open Workspace' : 'Start Free'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-full border border-[#E8E4DC] bg-white text-[#17191D] hover:bg-[#F2EFE9] transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.16 }}
              className="md:hidden border-t border-[#E8E4DC] bg-[#F8F7F4] px-5 py-5 space-y-4 shadow-lg"
            >
              <nav className="flex flex-col space-y-1 text-base font-medium text-[#17191D]">
                <a
                  href="#features"
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection('features');
                  }}
                  className="py-2.5 border-b border-[#E8E4DC] hover:text-[#F36D78]"
                >
                  Features
                </a>
                <a
                  href="#demo"
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection('demo');
                  }}
                  className="py-2.5 border-b border-[#E8E4DC] hover:text-[#F36D78]"
                >
                  2-Min Demo
                </a>
                <a
                  href="#pricing"
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection('pricing');
                  }}
                  className="py-2.5 border-b border-[#E8E4DC] hover:text-[#F36D78]"
                >
                  Pricing
                </a>
                <a
                  href="#roadmap"
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection('roadmap');
                  }}
                  className="py-2.5 border-b border-[#E8E4DC] hover:text-[#F36D78]"
                >
                  Roadmap
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigateBlog();
                  }}
                  className="py-2.5 border-b border-[#E8E4DC] text-left hover:text-[#F36D78] cursor-pointer"
                >
                  Blog
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigateAbout();
                  }}
                  className="py-2.5 text-left hover:text-[#F36D78] cursor-pointer"
                >
                  About
                </button>
              </nav>

              <div className="pt-2 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handlePrimaryCta();
                  }}
                  className="w-full py-3 px-4 rounded-full text-sm font-semibold bg-[#17191D] text-white hover:bg-[#2A2D33] transition-colors cursor-pointer"
                >
                  {user ? 'Open Workspace' : 'Start Free — 300 Credits'}
                </button>
                {!user && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onOpenAuth('signin');
                    }}
                    className="w-full py-3 px-4 rounded-full text-sm font-semibold border border-[#E8E4DC] bg-white text-[#17191D] hover:bg-[#F2EFE9] transition-colors cursor-pointer"
                  >
                    Log in to Existing Account
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main>
        {/* SECTION 1: PIXELRISE-INSPIRED SPLIT HERO & LIVE CAMPAIGN BRIEF */}
        <section className="relative pt-12 pb-20 sm:pt-18 sm:pb-24 bg-[#F8F7F4] bg-nc-studio-glow border-b border-[#E8E4DC] overflow-hidden">
          <div className="max-w-7xl mx-auto px-5 sm:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
              {/* LEFT COLUMN: Confident Typography + Prompt Composer + Pill CTAs */}
              <div className="lg:col-span-6 text-left space-y-6">
                <div className="inline-flex items-center gap-2 text-xs sm:text-[13px] font-medium text-[#777A80]">
                  <Sparkles className="w-3.5 h-3.5 text-[#FF9B35] shrink-0" />
                  <span>
                    Campaign &amp; Funnel Studio for Solo Founders, Marketers, and Lean Agencies
                  </span>
                </div>

                <h1
                  className="font-extrabold tracking-[-0.03em] text-[#17191D] leading-[1.07]"
                  style={{
                    fontSize: 'clamp(2.35rem, 4.3vw, 3.85rem)',
                    textWrap: 'balance',
                  }}
                >
                  Turn one offer into a complete campaign—
                  <span className="text-nc-gradient">
                    funnels, ad creatives, and copy in minutes.
                  </span>
                </h1>

                <p className="text-base sm:text-[17px] text-[#52545A] max-w-xl leading-relaxed">
                  Build high-converting pages, ad creatives, and copy in one workspace—publish live to your custom domain or subdomain, or export clean HTML5 you own forever.
                </p>

                {/* Interactive Offer Prompt Box */}
                <form
                  onSubmit={handleHeroSubmit}
                  className="bg-white rounded-3xl border border-[#E8E4DC] shadow-[0_22px_54px_-24px_rgba(23,25,29,0.14)] p-3.5 sm:p-4 text-left transition-colors focus-within:border-[#FF9B35]"
                >
                  <label htmlFor="hero-campaign-brief" className="sr-only">
                    Describe your offer, product, or campaign goal
                  </label>
                  <textarea
                    id="hero-campaign-brief"
                    rows={3}
                    value={heroPrompt}
                    onChange={(e) => setHeroPrompt(e.target.value)}
                    placeholder="Describe your offer or campaign goal—for example: A webinar registration funnel, ad creatives, and email copy for a B2B SaaS product..."
                    className="w-full resize-none bg-transparent text-[15px] text-[#17191D] placeholder:text-[#777A80] focus:outline-none px-2 py-1 leading-relaxed"
                  />

                  <div className="mt-3 pt-3 border-t border-[#F2EFE9] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {PROMPT_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setHeroPrompt(preset.prompt)}
                          className="px-3 py-1.5 rounded-full text-xs font-medium bg-[#F8F7F4] text-[#52545A] border border-[#E8E4DC]/80 hover:bg-[#F2EFE9] hover:text-[#17191D] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="submit"
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold bg-[#17191D] text-white hover:bg-[#2A2D33] shadow-[0_10px_24px_-10px_rgba(23,25,29,0.45)] transition-all cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span>{user ? 'Build in Workspace' : 'Start Free — 300 Credits'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </form>

                {/* Secondary Walkthrough CTA + Factual Trust Strip */}
                <div className="pt-1 flex flex-wrap items-center gap-4 sm:gap-5">
                  <button
                    type="button"
                    onClick={() => scrollToSection('demo')}
                    className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full text-sm font-semibold bg-white border border-[#E8E4DC] text-[#17191D] hover:bg-[#F2EFE9] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5 fill-current text-[#FF9B35]" />
                    <span>Watch 2-Min Product Walkthrough</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-[13px] text-[#777A80]">
                    <span>No credit card required</span>
                    <span aria-hidden="true">·</span>
                    <span>300 free credits on signup</span>
                    <span aria-hidden="true">·</span>
                    <span>Custom domain &amp; subdomain publishing + HTML5 export</span>
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: PixelRise-Inspired Sculptural Product Showcase (Zero Fake Metrics) */}
              <div className="lg:col-span-6 relative">
                <div className="relative rounded-[32px] border border-[#E8E4DC] bg-gradient-to-br from-[#FBF8F2] via-[#F4EEE3] to-[#ECE2D1] p-5 sm:p-8 shadow-[0_32px_70px_-32px_rgba(23,25,29,0.18)]">
                  {/* Subtle Sunlit Warm Light Bloom */}
                  <div
                    className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full opacity-50 blur-3xl"
                    style={{
                      background: 'radial-gradient(circle, rgba(255,155,53,0.38), rgba(243,109,120,0.15) 60%, transparent 80%)',
                    }}
                  />

                  {/* Floating Translucent Card 1 (Top Left): Connected Pipeline Checklist */}
                  <div className="hidden sm:block absolute -top-4 left-6 z-20 nc-float-slow bg-white/85 backdrop-blur-md border border-white rounded-2xl p-3.5 shadow-[0_18px_40px_-14px_rgba(23,25,29,0.14)] w-48">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="w-5 h-5 rounded-lg bg-nc-gradient text-white flex items-center justify-center">
                        <Layers className="w-3 h-3" />
                      </span>
                      <span className="text-[11px] font-bold text-[#17191D]">Unified Pipeline</span>
                    </div>
                    <ul className="space-y-1 text-[11px] text-[#52545A]">
                      <li className="flex items-center gap-1.5">
                        <Check className="w-3 h-3 text-[#FF9B35] shrink-0" />
                        <span>Brand Identity</span>
                      </li>
                      <li className="flex items-center gap-1.5">
                        <Check className="w-3 h-3 text-[#FF9B35] shrink-0" />
                        <span>Page Architect</span>
                      </li>
                      <li className="flex items-center gap-1.5">
                        <Check className="w-3 h-3 text-[#FF9B35] shrink-0" />
                        <span>Creative Studio</span>
                      </li>
                    </ul>
                  </div>

                  {/* Floating Translucent Card 2 (Top Right): Brand DNA Tokens */}
                  <div className="hidden sm:block absolute top-10 -right-3 z-20 nc-float-delayed bg-white/88 backdrop-blur-md border border-white rounded-2xl p-3.5 shadow-[0_18px_40px_-14px_rgba(23,25,29,0.14)] w-48">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-bold text-[#17191D]">Brand DNA</span>
                      <span className="text-[10px] font-mono text-[#777A80]">Synced</span>
                    </div>
                    <div className="flex items-center gap-1.5 mb-2">
                      <span className="h-5 flex-1 rounded-md bg-[#17191D]" />
                      <span className="h-5 flex-1 rounded-md bg-[#FF9B35]" />
                      <span className="h-5 flex-1 rounded-md bg-[#F36D78]" />
                      <span className="h-5 flex-1 rounded-md bg-[#F8F7F4] border border-[#E8E4DC]" />
                    </div>
                    <div className="text-[10px] text-[#777A80]">
                      Shared tokens across pages &amp; ads
                    </div>
                  </div>

                  {/* Central Product Frame */}
                  <div className="relative z-10 mt-6 sm:mt-8 rounded-2xl bg-white border border-[#E8E4DC] shadow-[0_24px_60px_-20px_rgba(23,25,29,0.22)] overflow-hidden">
                    <div className="px-4 py-2.5 border-b border-[#E8E4DC] bg-[#F8F7F4] flex items-center justify-between text-[11px] text-[#777A80]">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#E8E4DC]" />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#E8E4DC]" />
                        <span className="w-2.5 h-2.5 rounded-full bg-[#E8E4DC]" />
                      </div>
                      <span className="font-mono">novacontentai.app</span>
                      <span className="text-[10px] font-semibold text-[#17191D]">HTML5 Ready</span>
                    </div>

                    {/* Sculptural Screen Panel */}
                    <div className="p-5 sm:p-6 bg-[#17191D] text-white relative overflow-hidden">
                      <div
                        className="pointer-events-none absolute -right-12 -bottom-16 w-64 h-64 rounded-full opacity-75 blur-2xl"
                        style={{
                          background: 'linear-gradient(135deg, #FF9B35 0%, #F36D78 100%)',
                        }}
                      />
                      <div className="relative z-10 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                        <div className="sm:col-span-7 space-y-2.5 text-left">
                          <div className="text-[11px] font-mono text-[#FF9B35]">
                            Operating System
                          </div>
                          <div className="text-xl sm:text-2xl font-bold leading-snug tracking-tight">
                            Idea → Brand → Funnel → Creatives
                          </div>
                          <p className="text-xs text-white/70 leading-relaxed">
                            One brief synchronized across pages, ad sets, and copy.
                          </p>
                        </div>
                        <div className="sm:col-span-5">
                          <div className="rounded-xl overflow-hidden border border-white/15 bg-white/5 shadow-lg aspect-[16/10]">
                            <img
                              src="/assets/aistudio/scrnli_6woEEA8iK3fdfX_782f7f2c.png"
                              alt="NovaContentAI Creative Studio Workspace Preview"
                              className="w-full h-full object-cover object-top"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Studio Capability Strip */}
                    <div className="p-4 sm:p-5 bg-white grid grid-cols-3 gap-3 text-left">
                      <div>
                        <div className="text-[11px] text-[#777A80]">Output Format</div>
                        <div className="text-xs sm:text-sm font-bold text-[#17191D] mt-0.5">
                          Standalone HTML5
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[#777A80]">Ad Ratios</div>
                        <div className="text-xs sm:text-sm font-bold text-[#17191D] mt-0.5 font-mono tabular-nums">
                          1:1 · 9:16 · 16:9
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[#777A80]">Starter Credits</div>
                        <div className="text-xs sm:text-sm font-bold text-[#FF9B35] mt-0.5 font-mono tabular-nums">
                          300 Free
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Floating Translucent Card 3 (Bottom Right): AI Co-Founder Insight */}
                  <div className="hidden sm:flex items-center gap-3 mt-4 ml-auto max-w-xs relative z-20 bg-white/88 backdrop-blur-md border border-white rounded-2xl px-4 py-3 shadow-[0_18px_40px_-14px_rgba(23,25,29,0.14)]">
                    <span className="w-8 h-8 rounded-xl bg-[#17191D] text-white flex items-center justify-center shrink-0">
                      <Code2 className="w-4 h-4 text-[#FF9B35]" />
                    </span>
                    <div className="text-left min-w-0">
                      <div className="text-xs font-bold text-[#17191D]">Zero Lock-In Export</div>
                      <div className="text-[11px] text-[#777A80] truncate">
                        Deploy to Vercel, Netlify, or static hosts
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: REAL PRODUCT DEMO VIDEO (DIRECTLY BELOW HERO) */}
        <section id="demo" className="py-20 sm:py-24 bg-white border-b border-[#E8E4DC]">
          <div className="max-w-5xl mx-auto px-5 sm:px-6">
            <div className="max-w-2xl space-y-3 mb-10 text-left">
              <p className="text-xs font-semibold tracking-wide text-[#FF9B35]">
                Product Walkthrough
              </p>
              <h2
                className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#17191D] leading-tight"
                style={{ textWrap: 'balance' }}
              >
                See how NovacontentAI can help Business
              </h2>
              <p className="text-[15px] sm:text-base text-[#52545A] leading-relaxed">
                See the actual NovaContentAI workspace turn a single offer brief into a registration page, coordinated direct-response copy, and multi-ratio ad creatives in minutes.
              </p>
            </div>

            {/* Clean Studio Video Frame */}
            <div className="rounded-3xl overflow-hidden border border-[#E8E4DC] bg-[#17191D] shadow-[0_28px_60px_-24px_rgba(23,25,29,0.25)]">
              <div className="px-4 sm:px-6 py-3.5 border-b border-white/10 flex items-center justify-between gap-4 text-xs text-white/70">
                <span className="font-mono truncate">novacontentai.app / campaign-studio-demo</span>
                <a
                  href="https://www.youtube.com/watch?v=VG3zUmFRR1o"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-white/85 hover:text-[#FF9B35] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Open on YouTube</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <div className="relative aspect-video bg-black w-full">
                <iframe
                  className="w-full h-full border-0"
                  src="https://www.youtube-nocookie.com/embed/VG3zUmFRR1o?rel=0&modestbranding=1"
                  title="NovaContentAI Campaign Studio Walkthrough"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                />
              </div>
            </div>

            {/* 4 Unboxed Deliverable Summaries */}
            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-8 border-t border-[#E8E4DC] text-left">
              <div className="space-y-1.5">
                <div className="text-xs font-mono font-bold text-[#FF9B35]">01</div>
                <h3 className="text-sm font-bold text-[#17191D]">Offer &amp; Webinar Brief</h3>
                <p className="text-sm text-[#52545A] leading-relaxed">
                  Structures target audience, core promise, talking points, and call-to-action from one input.
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="text-xs font-mono font-bold text-[#FF9B35]">02</div>
                <h3 className="text-sm font-bold text-[#17191D]">Coordinated Copy Suite</h3>
                <p className="text-sm text-[#52545A] leading-relaxed">
                  Produces AIDA, PAS, and Story angles for paid ads, follow-up emails, and hero headlines.
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="text-xs font-mono font-bold text-[#FF9B35]">03</div>
                <h3 className="text-sm font-bold text-[#17191D]">Multi-Ratio Ad Creatives</h3>
                <p className="text-sm text-[#52545A] leading-relaxed">
                  Generates 1:1 Feed, 9:16 Story/Reels, and 16:9 Landscape layouts styled to your brand palette.
                </p>
              </div>
              <div className="space-y-1.5">
                <div className="text-xs font-mono font-bold text-[#FF9B35]">04</div>
                <h3 className="text-sm font-bold text-[#17191D]">Publish or Export Funnel Page</h3>
                <p className="text-sm text-[#52545A] leading-relaxed">
                  Outputs a responsive landing page you can publish live to a custom domain or subdomain, or export as standalone HTML5.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: CORE STUDIOS & INTERACTIVE OUTPUT EXPLORER */}
        <section id="features" className="py-20 sm:py-28 bg-[#F8F7F4] border-b border-[#E8E4DC]">
          <div className="max-w-6xl mx-auto px-5 sm:px-6 space-y-16 text-left">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold tracking-wide text-[#FF9B35]">
                Unified Marketing Architecture
              </p>
              <h2
                className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#17191D] leading-tight"
                style={{ textWrap: 'balance' }}
              >
                Four connected studios sharing one Brand DNA memory.
              </h2>
              <p className="text-[15px] sm:text-base text-[#52545A] leading-relaxed">
                Instead of re-prompting five disconnected apps and fixing mismatched fonts, define your offer once and generate every campaign asset from the same source of truth.
              </p>
            </div>

            {/* Asymmetric Bento Studio Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Primary Wide Feature Card */}
              <div className="lg:col-span-7 rounded-3xl bg-white border border-[#E8E4DC] shadow-[0_12px_36px_-18px_rgba(23,25,29,0.08)] overflow-hidden flex flex-col">
                <div className="aspect-video w-full bg-[#F2EFE9] overflow-hidden border-b border-[#E8E4DC]">
                  {failedImages.campaign ? (
                    <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#F8F7F4] to-[#EDE8DF]">
                      <Layers className="w-8 h-8 text-[#FF9B35] mb-3" />
                      <span className="text-sm font-semibold text-[#17191D]">Campaign Studio &amp; Brand Architecture</span>
                    </div>
                  ) : (
                    <img
                      src={showcaseCampaignStudioImg}
                      alt="NovaContentAI Campaign Studio displaying coordinated brand layout, copy blocks, and funnel structure"
                      referrerPolicy="no-referrer"
                      onError={() => handleImageError('campaign')}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="text-xs font-medium text-[#777A80]">
                      01 · Campaign Studio &amp; Brand Identity
                    </div>
                    <h3 className="text-xl font-bold text-[#17191D]">
                      One brand brief powers every downstream asset
                    </h3>
                    <p className="text-[15px] text-[#52545A] leading-relaxed">
                      Lock in your positioning, typography, color palette, and target ICP once. Every page section, email sequence, and visual ad inherits those exact design tokens automatically.
                    </p>
                  </div>
                  <div className="pt-2 text-xs font-mono text-[#777A80] tabular-nums">
                    Brand Kit: 10 credits · Full Campaign Pack: 15 credits
                  </div>
                </div>
              </div>

              {/* Right Column: Two Stacked Editorial Cards */}
              <div className="lg:col-span-5 flex flex-col gap-6">
                <div className="rounded-3xl bg-white border border-[#E8E4DC] shadow-[0_12px_36px_-18px_rgba(23,25,29,0.08)] overflow-hidden flex-1 flex flex-col">
                  <div className="aspect-[16/10] w-full bg-[#F2EFE9] overflow-hidden border-b border-[#E8E4DC]">
                    {failedImages.creatives ? (
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#F8F7F4] to-[#EDE8DF]">
                        <Palette className="w-7 h-7 text-[#FF9B35] mb-2" />
                        <span className="text-sm font-semibold text-[#17191D]">Multi-Ratio Ad Creative Studio</span>
                      </div>
                    ) : (
                      <img
                        src="/assets/aistudio/scrnli_6woEEA8iK3fdfX_782f7f2c.png"
                        alt="Ads Creative Studio workspace showing multi-ratio placement setup, AI refinement bar, and live ad canvas preview"
                        referrerPolicy="no-referrer"
                        onError={() => handleImageError('creatives')}
                        className="w-full h-full object-cover object-top"
                      />
                    )}
                  </div>
                  <div className="p-6 space-y-1.5">
                    <div className="text-xs font-medium text-[#777A80]">02 · Creative Studio</div>
                    <h3 className="text-lg font-bold text-[#17191D]">
                      1:1, 9:16, and 16:9 ad sets in one pass
                    </h3>
                    <p className="text-sm text-[#52545A] leading-relaxed">
                      Generate feed, story, and widescreen campaign visuals that stay true to your brand system.
                    </p>
                  </div>
                </div>

                <div className="rounded-3xl bg-white border border-[#E8E4DC] shadow-[0_12px_36px_-18px_rgba(23,25,29,0.08)] overflow-hidden flex-1 flex flex-col">
                  <div className="aspect-[16/10] w-full bg-[#F2EFE9] overflow-hidden border-b border-[#E8E4DC]">
                    {failedImages.architect ? (
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#F8F7F4] to-[#EDE8DF]">
                        <Code2 className="w-7 h-7 text-[#FF9B35] mb-2" />
                        <span className="text-sm font-semibold text-[#17191D]">Page Architect HTML5 Export</span>
                      </div>
                    ) : (
                      <img
                        src={showcasePageArchitectImg}
                        alt="Visual Page Architect editing a responsive SaaS landing page with clean HTML5 export"
                        referrerPolicy="no-referrer"
                        onError={() => handleImageError('architect')}
                        className="w-full h-full object-cover object-left"
                      />
                    )}
                  </div>
                  <div className="p-6 space-y-1.5">
                    <div className="text-xs font-medium text-[#777A80]">03 · Page Architect</div>
                    <h3 className="text-lg font-bold text-[#17191D]">
                      Publish to custom domain, subdomain, or export HTML5
                    </h3>
                    <p className="text-sm text-[#52545A] leading-relaxed">
                      Edit sections visually or via AI chat, publish live to your custom domain or subdomain, or download self-contained HTML5 with zero lock-in.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive 4-Tab Output Explorer */}
            <div className="rounded-3xl bg-white border border-[#E8E4DC] shadow-[0_14px_40px_-20px_rgba(23,25,29,0.08)] overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E8E4DC] bg-[#F8F7F4] flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-[#17191D]">
                    Inspect real workspace outputs
                  </h3>
                  <p className="text-xs text-[#777A80] mt-0.5">
                    Click through the four core deliverable types generated inside novacontentai.app
                  </p>
                </div>

                <div
                  role="tablist"
                  aria-label="Workspace output previews"
                  className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-[#EDEAE2]"
                >
                  {studioTabs.map((tab) => {
                    const isActive = activeStudioTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setActiveStudioTab(tab.id)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'bg-[#17191D] text-white shadow-xs'
                            : 'text-[#52545A] hover:text-[#17191D]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-6 sm:p-8">
                <AnimatePresence mode="wait">
                  {activeStudioTab === 0 && (
                    <motion.div
                      key="tab-brand"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18 }}
                      className="space-y-6"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <h4 className="text-lg font-bold text-[#17191D]">
                            Shared Brand Tokens &amp; Design System
                          </h4>
                          <p className="text-sm text-[#52545A] mt-1">
                            Switch palettes below to see how token changes stay synchronized across your workspace. Click any hex token to copy.
                          </p>
                        </div>
                        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#F8F7F4] border border-[#E8E4DC] self-start">
                          {(['sunset', 'obsidian', 'cobalt'] as const).map((key) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() => setBrandPreviewPalette(key)}
                              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                                brandPreviewPalette === key
                                  ? 'bg-[#17191D] text-white'
                                  : 'text-[#52545A] hover:text-[#17191D]'
                              }`}
                            >
                              {brandPalettes[key].name}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                        {[
                          { label: 'Primary Action', hex: currentPalette.primary, role: 'CTAs & active states' },
                          { label: 'Primary Ink', hex: currentPalette.ink, role: 'Headlines & body' },
                          { label: 'Canvas Surface', hex: currentPalette.surface, role: 'Page background' },
                          { label: 'Hairline Border', hex: currentPalette.muted, role: 'Card & section rules' },
                        ].map((token) => (
                          <button
                            key={token.label}
                            type="button"
                            onClick={() => handleCopyValue(token.hex, token.label)}
                            className="text-left p-4 rounded-2xl border border-[#E8E4DC] bg-[#F8F7F4] hover:border-[#17191D] transition-colors cursor-pointer group"
                          >
                            <div
                              className="h-12 w-full rounded-xl border border-black/10 mb-3"
                              style={{ backgroundColor: token.hex }}
                            />
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-[#17191D]">{token.label}</span>
                              <Copy className="w-3.5 h-3.5 text-[#777A80] group-hover:text-[#17191D]" />
                            </div>
                            <div className="text-xs font-mono text-[#52545A] mt-0.5 tabular-nums">
                              {copiedId === token.label ? 'Copied' : token.hex}
                            </div>
                            <div className="text-xs text-[#777A80] mt-1">{token.role}</div>
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}

                  {activeStudioTab === 1 && (
                    <motion.div
                      key="tab-page"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18 }}
                      className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
                    >
                      <div className="lg:col-span-7 rounded-2xl border border-[#E8E4DC] bg-[#F8F7F4] overflow-hidden">
                        <div className="px-4 py-2.5 border-b border-[#E8E4DC] flex items-center justify-between text-xs text-[#777A80] font-mono">
                          <span>novacontentai.app / preview / webinar-registration.html</span>
                          <span>Standalone HTML5</span>
                        </div>
                        <div className="p-6 sm:p-8 space-y-5">
                          <div className="text-xs font-semibold text-[#FF9B35]">
                            Live Workshop · Thursday 2:00 PM EST
                          </div>
                          <h4 className="text-2xl sm:text-3xl font-bold text-[#17191D] leading-tight">
                            Ship Client Campaigns in One Afternoon Without Hiring Extra Contractors
                          </h4>
                          <p className="text-sm text-[#52545A] leading-relaxed">
                            Walk through our repeatable framework for turning a single client intake brief into a landing page, ad set, and follow-up sequence.
                          </p>
                          <div className="flex flex-wrap items-center gap-3 pt-1">
                            <span className="px-5 py-2.5 rounded-full text-xs font-semibold bg-[#17191D] text-white">
                              Reserve Free Seat
                            </span>
                            <span className="text-xs text-[#777A80]">
                              Includes downloadable HTML5 checklist
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="lg:col-span-5 rounded-2xl bg-[#17191D] text-[#E8E4DC] p-5 font-mono text-xs leading-relaxed space-y-3">
                        <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
                          <span className="text-white/60">exported-page.html</span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyValue(
                                '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><title>Campaign Page</title></head><body><!-- Standalone export --></body></html>',
                                'HTML5 snippet'
                              )
                            }
                            className="inline-flex items-center gap-1.5 text-white hover:text-[#FF9B35] transition-colors cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>{copiedId === 'HTML5 snippet' ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                        <pre className="overflow-x-auto text-[12px] text-white/80">
{`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width" />
  <title>Webinar Registration</title>
</head>
<body>
  <main class="hero">
    <h1>Ship Client Campaigns...</h1>
    <form action="/api/leads" method="POST">
      <input type="email" required />
      <button>Reserve Free Seat</button>
    </form>
  </main>
</body>
</html>`}
                        </pre>
                        <p className="text-[12px] font-sans text-white/60 pt-1">
                          Zero proprietary lock-in. Deploy anywhere—Vercel, Netlify, Cloudflare Pages, or static hosting.
                        </p>
                      </div>
                    </motion.div>
                  )}

                  {activeStudioTab === 2 && (
                    <motion.div
                      key="tab-creative"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18 }}
                      className="space-y-5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <h4 className="text-lg font-bold text-[#17191D]">
                            Synchronized Ad Creative Formats
                          </h4>
                          <p className="text-sm text-[#52545A] mt-0.5">
                            Every ratio pulls your exact brand headline, offer hook, and color system—ready for Meta, LinkedIn, and YouTube placements.
                          </p>
                        </div>
                        <span className="text-xs font-mono text-[#777A80] tabular-nums">
                          5 credits per multi-ratio set
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                        <div className="rounded-2xl border border-[#E8E4DC] bg-[#17191D] text-white p-6 flex flex-col justify-between min-h-[210px]">
                          <div className="text-xs font-mono text-white/60">1:1 Feed Square</div>
                          <div className="space-y-2 my-4">
                            <div className="text-xl font-bold leading-snug">
                              Stop juggling five marketing tools for every launch.
                            </div>
                            <p className="text-xs text-white/70">
                              Brand Kit + Landing Page + Ad Creatives from one brief.
                            </p>
                          </div>
                          <div className="text-xs font-semibold text-[#FF9B35]">
                            novacontentai.app
                          </div>
                        </div>

                        <div className="rounded-2xl bg-nc-gradient text-white p-6 flex flex-col justify-between min-h-[210px]">
                          <div className="text-xs font-mono text-white/80">9:16 Story &amp; Reels</div>
                          <div className="space-y-2 my-4">
                            <div className="text-xl font-bold leading-snug">
                              One offer brief. Complete campaign assets in minutes.
                            </div>
                            <p className="text-xs text-white/90">
                              Publish to your custom domain or subdomain, or export clean HTML5.
                            </p>
                          </div>
                          <div className="text-xs font-semibold text-white underline underline-offset-4">
                            Try 300 Free Credits
                          </div>
                        </div>

                        <div className="rounded-2xl border border-[#E8E4DC] bg-[#F8F7F4] text-[#17191D] p-6 flex flex-col justify-between min-h-[210px]">
                          <div className="text-xs font-mono text-[#777A80]">16:9 Display &amp; LinkedIn</div>
                          <div className="space-y-2 my-4">
                            <div className="text-xl font-bold leading-snug">
                              Built for solo founders and lean client agencies.
                            </div>
                            <p className="text-xs text-[#52545A]">
                              Predictable credit math. Full commercial rights on every export.
                            </p>
                          </div>
                          <div className="text-xs font-semibold text-[#17191D]">
                            Watch 2-Min Walkthrough
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {activeStudioTab === 3 && (
                    <motion.div
                      key="tab-copy"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18 }}
                      className="space-y-5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <h4 className="text-lg font-bold text-[#17191D]">
                            Direct-Response Copy Frameworks
                          </h4>
                          <p className="text-sm text-[#52545A] mt-0.5">
                            Generate multiple tested messaging frameworks at once, aligned with your landing page headline and CTA.
                          </p>
                        </div>
                        <span className="text-xs font-mono text-[#777A80] tabular-nums">
                          5 credits per full copy suite
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                        {[
                          {
                            framework: 'PAS · Problem / Agitate / Solve',
                            headline: 'Launching a new offer should not take two weeks of glue work.',
                            body: 'Most teams lose days pasting prompts across separate copy tools, page builders, and design apps—only to end up with mismatched branding. NovaContentAI keeps your offer positioning and tokens synced in one pipeline.',
                          },
                          {
                            framework: 'AIDA · Paid Social Hook',
                            headline: 'From single brief to live domain or HTML5 funnel in one workspace.',
                            body: 'Enter your product offer once. Generate your brand kit, webinar registration page, multi-ratio visual ads, and email follow-up sequence—then publish to a custom domain or subdomain, or export clean HTML5.',
                          },
                          {
                            framework: 'Outbound · B2B Email',
                            headline: 'Quick idea for your upcoming Q4 product launch',
                            body: 'Saw you are rolling out new client campaigns this quarter. If your team wants to cut landing page and ad creative turnaround from days to an afternoon without locking pages into another monthly builder, happy to share a 2-minute walkthrough.',
                          },
                        ].map((item) => (
                          <div
                            key={item.framework}
                            className="p-5 rounded-2xl border border-[#E8E4DC] bg-[#F8F7F4] flex flex-col justify-between space-y-4"
                          >
                            <div className="space-y-2">
                              <div className="text-xs font-mono text-[#FF9B35]">{item.framework}</div>
                              <h5 className="text-sm font-bold text-[#17191D] leading-snug">
                                {item.headline}
                              </h5>
                              <p className="text-sm text-[#52545A] leading-relaxed">{item.body}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopyValue(`${item.headline}\n\n${item.body}`, item.framework)}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#17191D] hover:text-[#FF9B35] transition-colors cursor-pointer self-start"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              <span>{copiedId === item.framework ? 'Copied' : 'Copy sample'}</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: SEE WEBINAR PAGES CREATED BY NOVACONTENTAI */}
        <section id="webinar-pages" className="py-20 sm:py-28 bg-white border-b border-[#E8E4DC]">
          <div className="max-w-6xl mx-auto px-5 sm:px-6 space-y-10 text-left">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-2xl space-y-3">
                <p className="text-xs font-semibold tracking-wide text-[#FF9B35]">
                  See Webinar Pages
                </p>
                <h2
                  className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#17191D] leading-tight"
                  style={{ textWrap: 'balance' }}
                >
                  Live webinar registration page built with NovaContentAI.
                </h2>
                <p className="text-[15px] sm:text-base text-[#52545A] leading-relaxed">
                  Displayed naturally as rendered—inspect the live registration funnel directly or open the full page in a new tab.
                </p>
              </div>

              <button
                type="button"
                onClick={handlePrimaryCta}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold bg-[#17191D] text-white hover:bg-[#2A2D33] shadow-[0_10px_24px_-10px_rgba(23,25,29,0.4)] transition-all cursor-pointer whitespace-nowrap self-start md:self-auto shrink-0"
              >
                <span>{user ? 'Build a Page in Workspace' : 'Create Your Own Page'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <LiveSitePreviewFrame
              url="https://ais-dev-7po2tiz4lbdwwitbcukwiz-504369333477.europe-west2.run.app/site/q4-high-converting-growth-accelerator-verified"
              embedUrl="/site/q4-high-converting-growth-accelerator-verified"
              title="Live Webinar Registration Page created by NovaContentAI (APEX GROWTH)"
              caption="Live Webinar Registration Page generated inside NovaContentAI and published naturally as standalone HTML5."
            />
          </div>
        </section>

        {/* SECTION 5: HOW IT WORKS (3 HONEST STEPS + STANDALONE HTML5 OWNERSHIP) */}
        <section className="py-20 sm:py-24 bg-[#F8F7F4] border-b border-[#E8E4DC]">
          <div className="max-w-6xl mx-auto px-5 sm:px-6 space-y-12 text-left">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold tracking-wide text-[#FF9B35]">
                Workflow
              </p>
              <h2
                className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#17191D] leading-tight"
                style={{ textWrap: 'balance' }}
              >
                From blank brief to live campaign in three straightforward steps.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {[
                {
                  step: '01',
                  title: 'Define your Brand DNA & offer',
                  body: 'Enter your product, audience, and core promise—or generate a structured business blueprint first. NovaContentAI saves your colors, typography, and messaging tokens to your workspace.',
                },
                {
                  step: '02',
                  title: 'Generate coordinated assets in minutes',
                  body: 'Run Campaign Studio, Page Architect, Copy Studio, and Creative Studio against that shared brand memory. Refine any headline or layout block with 1–2 credit edits.',
                },
                {
                  step: '03',
                  title: 'Publish to your domain or export HTML5',
                  body: 'Publish live to your own custom domain or instant subdomain directly inside NovaContentAI, or download clean standalone HTML5 code with full commercial ownership and zero lock-in.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="pt-6 border-t border-[#E8E4DC] space-y-3"
                >
                  <div className="text-sm font-mono font-bold text-[#FF9B35]">{item.step}</div>
                  <h3 className="text-lg font-bold text-[#17191D]">{item.title}</h3>
                  <p className="text-[15px] text-[#52545A] leading-relaxed">{item.body}</p>
                </div>
              ))}
            </div>

            {/* Honest Standalone HTML5 & Custom Domain Publishing Strip */}
            <div className="p-6 sm:p-8 rounded-3xl bg-white border border-[#E8E4DC] flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-1.5 max-w-xl">
                <h3 className="text-base font-bold text-[#17191D]">
                  Publish to a custom domain or subdomain, or export pure HTML5
                </h3>
                <p className="text-sm text-[#52545A] leading-relaxed">
                  Launch your live website straight onto your connected custom domain or NovaContentAI subdomain, or export clean semantic HTML5 with zero proprietary runtime dependencies.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-mono text-[#52545A]">
                <span>Custom Domains</span>
                <span aria-hidden="true">·</span>
                <span>Subdomains</span>
                <span aria-hidden="true">·</span>
                <span>Vercel</span>
                <span aria-hidden="true">·</span>
                <span>Netlify</span>
                <span aria-hidden="true">·</span>
                <span>Cloudflare Pages</span>
                <span aria-hidden="true">·</span>
                <span>WordPress HTML</span>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 6: WHY TEAMS SWITCH & TRANSPARENT CREDIT MATH */}
        <section className="py-20 sm:py-28 bg-white border-b border-[#E8E4DC]">
          <div className="max-w-6xl mx-auto px-5 sm:px-6 space-y-20 text-left">
            {/* Part A: Factual Stack Comparison */}
            <div className="space-y-10">
              <div className="max-w-2xl space-y-3">
                <p className="text-xs font-semibold tracking-wide text-[#FF9B35]">
                  Stack Consolidation
                </p>
                <h2
                  className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#17191D] leading-tight"
                  style={{ textWrap: 'balance' }}
                >
                  Why founders replace five fragmented subscriptions with one studio.
                </h2>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-7 sm:p-8 rounded-3xl bg-[#F8F7F4] border border-[#E8E4DC] space-y-5">
                  <div>
                    <div className="text-xs font-medium text-[#777A80]">Traditional Approach</div>
                    <h3 className="text-xl font-bold text-[#17191D] mt-1">
                      Disconnected 5-Tool Marketing Stack
                    </h3>
                  </div>
                  <ul className="space-y-3.5 text-[15px] text-[#52545A]">
                    <li className="flex items-start gap-3">
                      <span className="text-[#777A80] font-mono text-sm mt-0.5">—</span>
                      <span>Separate monthly bills for funnel builder, AI copywriter, ad design tool, and lead database.</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="text-[#777A80] font-mono text-sm mt-0.5">—</span>
                      <span>Re-explaining your brand voice, ICP, and hex colors in every single prompt.</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="text-[#777A80] font-mono text-sm mt-0.5">—</span>
                      <span>Landing pages trapped inside proprietary builders—stop paying and your pages go offline.</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="text-[#777A80] font-mono text-sm mt-0.5">—</span>
                      <span>Days spent stitching copy, creatives, and registration pages together before testing traffic.</span>
                    </li>
                  </ul>
                </div>

                <div className="p-7 sm:p-8 rounded-3xl bg-[#F8F7F4] border-2 border-[#17191D] shadow-[0_18px_45px_-22px_rgba(23,25,29,0.16)] space-y-5">
                  <div>
                    <div className="text-xs font-semibold text-[#FF9B35]">Unified Workspace</div>
                    <h3 className="text-xl font-bold text-[#17191D] mt-1">
                      NovaContentAI Campaign Pipeline
                    </h3>
                  </div>
                  <ul className="space-y-3.5 text-[15px] text-[#17191D]">
                    <li className="flex items-start gap-3">
                      <Check className="w-4 h-4 text-[#FF9B35] mt-1 shrink-0" />
                      <span>Brand Kit, Page Architect, Copy Studio, Creative Studio, and Lead CRM in one login.</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <Check className="w-4 h-4 text-[#FF9B35] mt-1 shrink-0" />
                      <span>Shared Brand DNA automatically synchronizes messaging, colors, and typography.</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <Check className="w-4 h-4 text-[#FF9B35] mt-1 shrink-0" />
                      <span>Publish live to your custom domain or subdomain, or export standalone HTML5 anytime.</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <Check className="w-4 h-4 text-[#FF9B35] mt-1 shrink-0" />
                      <span>Go from offer brief to coordinated multi-channel launch assets in a single session.</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Part B: Transparent Credit Usage Breakdown */}
            <div className="space-y-8">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="max-w-2xl space-y-2.5">
                  <p className="text-xs font-semibold tracking-wide text-[#FF9B35]">
                    Transparent Credit Math
                  </p>
                  <h3
                    className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#17191D]"
                    style={{ textWrap: 'balance' }}
                  >
                    Know exactly what every generation costs before you click.
                  </h3>
                </div>
                <div className="text-sm text-[#52545A] font-mono tabular-nums">
                  300 free credits ≈ 20 complete campaigns
                </div>
              </div>

              <div className="rounded-3xl bg-white border border-[#E8E4DC] overflow-hidden shadow-[0_8px_28px_-14px_rgba(23,25,29,0.06)]">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#E8E4DC] bg-[#F8F7F4] text-xs font-semibold text-[#52545A]">
                        <th className="py-3.5 px-5 sm:px-6">Workspace Action</th>
                        <th className="py-3.5 px-5 sm:px-6 whitespace-nowrap">Credit Cost</th>
                        <th className="py-3.5 px-5 sm:px-6">What You Receive</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2EFE9] text-sm">
                      {CREDIT_BREAKDOWN.map((row) => (
                        <tr key={row.action} className="hover:bg-[#F8F7F4]/70 transition-colors">
                          <td className="py-3.5 px-5 sm:px-6 font-semibold text-[#17191D]">
                            {row.action}
                          </td>
                          <td className="py-3.5 px-5 sm:px-6 font-mono font-bold text-[#FF9B35] whitespace-nowrap tabular-nums">
                            {row.credits}
                          </td>
                          <td className="py-3.5 px-5 sm:px-6 text-[#52545A]">{row.scope}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 7: CLEAN RECURRING SAAS PRICING + APPSUMO ACTIVATION BAR */}
        <section id="pricing" className="py-20 sm:py-28 bg-[#F8F7F4] border-b border-[#E8E4DC]">
          <div className="max-w-6xl mx-auto px-5 sm:px-6 space-y-12 text-left">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-2xl space-y-3">
                <p className="text-xs font-semibold tracking-wide text-[#FF9B35]">
                  Pricing
                </p>
                <h2
                  className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#17191D] leading-tight"
                  style={{ textWrap: 'balance' }}
                >
                  Simple SaaS plans priced on real monthly credit capacity.
                </h2>
                <p className="text-[15px] sm:text-base text-[#52545A]">
                  Every new account starts free with 300 credits—no credit card required. Every feature listed below is live today.
                </p>
              </div>

              {/* Clean Segmented Billing Toggle */}
              <div
                role="group"
                aria-label="Billing interval"
                className="inline-flex items-center gap-1 p-1 rounded-full bg-[#F2EFE9] border border-[#E8E4DC] self-start md:self-auto"
              >
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    billingCycle === 'monthly'
                      ? 'bg-[#17191D] text-white shadow-xs'
                      : 'text-[#52545A] hover:text-[#17191D]'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('annual')}
                  className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    billingCycle === 'annual'
                      ? 'bg-[#17191D] text-white shadow-xs'
                      : 'text-[#52545A] hover:text-[#17191D]'
                  }`}
                >
                  Annual (Save 20%)
                </button>
              </div>
            </div>

            {/* 3 Clean SaaS Plan Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
              {SAAS_PLANS.map((plan) => {
                const displayPrice =
                  billingCycle === 'annual' ? plan.annualPrice : plan.monthlyPrice;
                return (
                  <div
                    key={plan.id}
                    className={`p-7 sm:p-8 rounded-3xl bg-white flex flex-col justify-between space-y-8 relative overflow-hidden ${
                      plan.featured
                        ? 'border-2 border-[#17191D] shadow-[0_24px_54px_-24px_rgba(23,25,29,0.18)]'
                        : 'border border-[#E8E4DC]'
                    }`}
                  >
                    {plan.featured && (
                      <div className="absolute top-0 left-0 right-0 h-1 bg-nc-gradient" />
                    )}

                    <div className="space-y-6">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-xl font-bold text-[#17191D]">{plan.name}</h3>
                          {plan.featured && (
                            <span className="text-xs font-semibold text-[#F36D78]">
                              Most Popular
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-[#52545A] leading-relaxed">{plan.summary}</p>
                      </div>

                      <div className="pb-6 border-b border-[#F2EFE9]">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-4xl font-bold tracking-tight text-[#17191D] font-mono tabular-nums">
                            ${displayPrice}
                          </span>
                          <span className="text-sm text-[#777A80]">/ month</span>
                        </div>
                        <div className="mt-2 flex items-center justify-between text-xs text-[#52545A]">
                          <span className="font-mono font-semibold text-[#FF9B35] tabular-nums">
                            {plan.creditsPerMonth}
                          </span>
                          <span>
                            {billingCycle === 'annual' ? 'Billed annually' : 'Billed monthly'}
                          </span>
                        </div>
                      </div>

                      <ul className="space-y-3 text-sm text-[#52545A]">
                        {plan.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2.5">
                            <Check className="w-4 h-4 text-[#FF9B35] mt-0.5 shrink-0" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedPlanModal(plan)}
                      className={`w-full py-3 px-5 rounded-full text-sm font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center justify-center gap-2 ${
                        plan.featured
                          ? 'bg-[#17191D] text-white hover:bg-[#2A2D33] shadow-[0_10px_24px_-10px_rgba(23,25,29,0.42)]'
                          : 'bg-[#F8F7F4] border border-[#E8E4DC] text-[#17191D] hover:bg-[#17191D] hover:text-white'
                      }`}
                    >
                      <span>{plan.cta}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Subtle AppSumo License Activation Bar */}
            <div className="p-6 sm:p-7 rounded-3xl bg-white border border-[#E8E4DC] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-base font-bold text-[#17191D]">
                  Purchased NovaContentAI on AppSumo?
                </h3>
                <p className="text-sm text-[#52545A]">
                  Activate your AppSumo license from your AppSumo Products page, or sign in to link your Tier 1 (5,000/mo), Tier 2 (15,000/mo), or Tier 3 (35,000/mo) monthly recurring credit allowance.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (user) {
                    openRedeemModal('redeem');
                  } else {
                    onOpenAuth('signin');
                  }
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold border border-[#17191D] bg-white text-[#17191D] hover:bg-[#17191D] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{user ? 'Manage License' : 'Sign In to Activate'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* SECTION 8: PUBLIC PRODUCT ROADMAP */}
        <section id="roadmap" className="py-20 sm:py-28 bg-white border-b border-[#E8E4DC]">
          <div className="max-w-6xl mx-auto px-5 sm:px-6 space-y-12 text-left">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold tracking-wide text-[#FF9B35]">
                Public Roadmap · Q4 2026 – Q3 2027
              </p>
              <h2
                className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#17191D] leading-tight"
                style={{ textWrap: 'balance' }}
              >
                Built in public, prioritized with our early adopters.
              </h2>
              <p className="text-[15px] sm:text-base text-[#52545A] leading-relaxed">
                Our core studios plus custom domain and subdomain publishing are live today. Here is what we are shipping next across social media scheduling &amp; auto-posting, Gmail &amp; SMTP lead email automation, team collaboration, and AI video production.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {ROADMAP_QUARTERS.map((milestone) => (
                <div
                  key={milestone.quarter}
                  className="p-7 sm:p-8 rounded-3xl bg-[#F8F7F4] border border-[#E8E4DC] flex flex-col justify-between space-y-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-bold text-[#17191D]">
                        {milestone.quarter}
                      </span>
                      <span
                        className={`font-semibold ${
                          milestone.status === 'In Progress'
                            ? 'text-[#FF9B35]'
                            : 'text-[#777A80]'
                        }`}
                      >
                        {milestone.status}
                      </span>
                    </div>

                    <h3 className="text-xl font-bold text-[#17191D]">{milestone.title}</h3>
                    <p className="text-sm text-[#52545A] leading-relaxed">{milestone.summary}</p>
                  </div>

                  <ul className="space-y-2.5 pt-4 border-t border-[#F2EFE9] text-sm text-[#52545A]">
                    {milestone.items.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <span className="text-[#FF9B35] font-mono mt-0.5">·</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <p className="text-xs sm:text-[13px] text-[#777A80] max-w-3xl leading-relaxed">
              Roadmap transparency note: Timelines reflect our active development priorities and may adjust based on user feedback. Please evaluate NovaContentAI based on currently live features. Future AI video, lip-sync, and voice features will use credit-weighted usage to keep platform pricing sustainable.
            </p>
          </div>
        </section>

        {/* SECTION 9: FAQ & FOUNDER CTA */}
        <section className="py-20 sm:py-28 bg-[#F8F7F4] border-b border-[#E8E4DC]">
          <div className="max-w-4xl mx-auto px-5 sm:px-6 space-y-12 text-left">
            <div className="space-y-3">
              <p className="text-xs font-semibold tracking-wide text-[#FF9B35]">
                Common Questions
              </p>
              <h2
                className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#17191D]"
                style={{ textWrap: 'balance' }}
              >
                Straight answers before you start.
              </h2>
            </div>

            <div className="divide-y divide-[#E8E4DC] border-y border-[#E8E4DC]">
              {FAQS.map((faq, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={faq.q} className="py-1">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer group"
                    >
                      <span className="text-base font-semibold text-[#17191D] group-hover:text-[#FF9B35] transition-colors">
                        {faq.q}
                      </span>
                      <ChevronDown
                        className={`w-5 h-5 text-[#777A80] shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#17191D]' : ''
                        }`}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="overflow-hidden"
                        >
                          <p className="pb-5 text-[15px] text-[#52545A] leading-relaxed max-w-3xl">
                            {faq.a}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>

            {/* Founder CTA Block */}
            <div className="pt-8">
              <div className="p-8 sm:p-12 rounded-3xl bg-[#17191D] text-white space-y-6 relative overflow-hidden">
                <div
                  className="pointer-events-none absolute -right-24 -bottom-24 w-72 h-72 rounded-full opacity-25 blur-3xl"
                  style={{ background: 'linear-gradient(135deg, #FF9B35 0%, #F36D78 100%)' }}
                />
                <p className="text-xs font-mono text-[#FF9B35] relative z-10">
                  Built by founders for founders · novacontentai.app
                </p>
                <h2
                  className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight max-w-2xl relative z-10"
                  style={{ textWrap: 'balance' }}
                >
                  Test the full workspace on your real offer—300 free credits included.
                </h2>
                <p className="text-[15px] sm:text-base text-white/75 max-w-2xl leading-relaxed relative z-10">
                  Create your Brand DNA, generate a landing page and ad set, and inspect the exported HTML5 code yourself. If you have questions about agency workflows or AppSumo licensing, write directly to{' '}
                  <a
                    href="mailto:support@novacontentai.app"
                    className="text-white underline underline-offset-4 hover:text-[#FF9B35]"
                  >
                    support@novacontentai.app
                  </a>
                  .
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-4 relative z-10">
                  <button
                    type="button"
                    onClick={handlePrimaryCta}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-full text-sm font-semibold bg-white text-[#17191D] hover:bg-[#F8F7F4] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>{user ? 'Open Your Workspace' : 'Start Free — 300 Credits'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection('demo')}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-full text-sm font-semibold border border-white/25 text-white hover:border-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current text-[#FF9B35]" />
                    <span>Watch 2-Min Demo</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* CLEAN QUIET LEGAL FOOTER */}
      <footer className="bg-white py-14 text-left">
        <div className="max-w-6xl mx-auto px-5 sm:px-6 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-[#E8E4DC]">
            <div className="md:col-span-5 space-y-3">
              <Logo />
              <p className="text-sm text-[#52545A] max-w-sm leading-relaxed">
                Unified AI campaign studio for Brand DNA, custom domain &amp; subdomain Page Architect funnels, standalone HTML5 exports, ad creatives, and direct-response copy.
              </p>
              <a
                href="mailto:support@novacontentai.app"
                className="inline-flex items-center gap-2 text-sm font-medium text-[#17191D] hover:text-[#FF9B35] transition-colors"
              >
                <Mail className="w-4 h-4" />
                <span>support@novacontentai.app</span>
              </a>
            </div>

            <div className="md:col-span-3 space-y-3">
              <h4 className="text-xs font-semibold text-[#17191D]">Product</h4>
              <ul className="space-y-2.5 text-sm text-[#52545A]">
                <li>
                  <a
                    href="#features"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection('features');
                    }}
                    className="hover:text-[#17191D] transition-colors"
                  >
                    Features
                  </a>
                </li>
                <li>
                  <a
                    href="#demo"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection('demo');
                    }}
                    className="hover:text-[#17191D] transition-colors"
                  >
                    2-Min Demo
                  </a>
                </li>
                <li>
                  <a
                    href="#webinar-pages"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection('webinar-pages');
                    }}
                    className="hover:text-[#17191D] transition-colors"
                  >
                    See Webinar Pages
                  </a>
                </li>
                <li>
                  <a
                    href="#pricing"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection('pricing');
                    }}
                    className="hover:text-[#17191D] transition-colors"
                  >
                    Pricing
                  </a>
                </li>
                <li>
                  <a
                    href="#roadmap"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection('roadmap');
                    }}
                    className="hover:text-[#17191D] transition-colors"
                  >
                    Public Roadmap
                  </a>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2 space-y-3">
              <h4 className="text-xs font-semibold text-[#17191D]">Company</h4>
              <ul className="space-y-2.5 text-sm text-[#52545A]">
                <li>
                  <button
                    type="button"
                    onClick={onNavigateAbout}
                    className="hover:text-[#17191D] transition-colors cursor-pointer"
                  >
                    About
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onNavigateBlog}
                    className="hover:text-[#17191D] transition-colors cursor-pointer"
                  >
                    Blog
                  </button>
                </li>
                <li>
                  <a
                    href="mailto:support@novacontentai.app"
                    className="hover:text-[#17191D] transition-colors"
                  >
                    Contact Support
                  </a>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2 space-y-3">
              <h4 className="text-xs font-semibold text-[#17191D]">Legal</h4>
              <ul className="space-y-2.5 text-sm text-[#52545A]">
                <li>
                  <a
                    href="/privacy"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigatePrivacy();
                    }}
                    className="hover:text-[#17191D] transition-colors"
                  >
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <a
                    href="/terms"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigateTerms();
                    }}
                    className="hover:text-[#17191D] transition-colors"
                  >
                    Terms of Service
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#777A80]">
            <span>© 2026 NovaContentAI. All rights reserved.</span>
            <span>novacontentai.app</span>
          </div>
        </div>
      </footer>

      {/* PLAN & EARLY ACCESS MODAL */}
      <AnimatePresence>
        {selectedPlanModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setSelectedPlanModal(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl bg-white border border-[#E8E4DC] shadow-xl p-6 sm:p-7 space-y-5 text-left"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold text-[#FF9B35]">
                    {selectedPlanModal.name} Plan · {selectedPlanModal.creditsPerMonth}
                  </div>
                  <h3 className="text-xl font-bold text-[#17191D] mt-1">
                    Start free today with 300 credits
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPlanModal(null)}
                  aria-label="Close modal"
                  className="p-1.5 rounded-full text-[#777A80] hover:text-[#17191D] hover:bg-[#F8F7F4] transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] flex items-baseline justify-between">
                <div>
                  <span className="text-2xl font-bold font-mono text-[#17191D] tabular-nums">
                    $
                    {billingCycle === 'annual'
                      ? selectedPlanModal.annualPrice
                      : selectedPlanModal.monthlyPrice}
                  </span>
                  <span className="text-xs text-[#777A80] ml-1">/ month</span>
                </div>
                <span className="text-xs text-[#52545A]">
                  {billingCycle === 'annual' ? 'Billed annually' : 'Billed monthly'}
                </span>
              </div>

              <p className="text-sm text-[#52545A] leading-relaxed">
                Create your free workspace right now with 300 complimentary credits to evaluate every studio. Self-serve card checkout is rolling out alongside our public SaaS launch—if you need immediate {selectedPlanModal.name} capacity or agency invoicing, email our team directly.
              </p>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPlanModal(null);
                    handlePrimaryCta();
                  }}
                  className="w-full py-3 px-4 rounded-full text-sm font-semibold bg-[#17191D] text-white hover:bg-[#2A2D33] transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>{user ? 'Open Workspace Now' : 'Create Free Account (300 Credits)'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <a
                  href={`mailto:support@novacontentai.app?subject=${encodeURIComponent(
                    `NovaContentAI ${selectedPlanModal.name} Plan (${billingCycle}) Inquiry`
                  )}`}
                  className="w-full py-2.5 px-4 rounded-full text-sm font-semibold border border-[#E8E4DC] bg-white text-[#17191D] hover:bg-[#F8F7F4] transition-colors flex items-center justify-center gap-2"
                >
                  <Mail className="w-4 h-4" />
                  <span>Request Direct Invoice via Email</span>
                </a>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
