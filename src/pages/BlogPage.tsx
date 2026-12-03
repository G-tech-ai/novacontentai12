import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Logo } from '../components/ui/Logo';
import { 
  ArrowLeft, 
  Search, 
  Clock, 
  Calendar, 
  User, 
  Tag, 
  ArrowRight, 
  Sparkles, 
  Share2, 
  Bookmark, 
  X, 
  Check, 
  BookOpen, 
  TrendingUp, 
  ShieldCheck, 
  Layers,
  ChevronRight,
  ExternalLink
} from 'lucide-react';
import { db, collection, getDocs, query, orderBy, limit } from '../firebase';
import { toast } from 'react-toastify';

interface BlogPost {
  id: string;
  title: string;
  slug: string;
  category: string;
  summary: string;
  content: string;
  readTime: string;
  publishedAt: string;
  author: {
    name: string;
    role: string;
    avatar: string;
  };
  tags: string[];
  featured?: boolean;
}

const DEFAULT_BLOG_POSTS: BlogPost[] = [
  {
    id: 'post-1',
    title: 'The Autonomous Business Blueprint: How to Scale from Idea to $10,000 MRR with an AI Co-Founder',
    slug: 'autonomous-business-blueprint-10k-mrr',
    category: 'AI Co-Founder',
    summary: 'The old playbook of hiring 5 different agencies for copy, design, landing pages, and lead generation is dead. Here is the exact conversational system modern solo founders use to build unified growth engines in a single weekend.',
    readTime: '7 min read',
    publishedAt: 'October 28, 2026',
    author: {
      name: 'Elena Rostova',
      role: 'Head of Growth Architecture',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&h=120&q=80'
    },
    tags: ['Co-Founder', 'MRR Growth', 'Business Launchpad', 'Automation'],
    featured: true,
    content: `
### Why Traditional Business Launches Fail

For decades, starting a business followed an exhausting linear waterfall:
1. Spend two weeks writing a 40-page business plan nobody reads.
2. Hire a freelance graphic designer for $1,500 to produce a static PNG logo.
3. Contract a web developer who takes 6 weeks to deliver a boilerplate WordPress theme.
4. Attempt to write direct-response copy that converts cold traffic into paying customers.
5. Realize your brand identity, messaging, and ad creatives are completely disjointed.

The result? Over 80% of founders exhaust their budget and momentum before making their first sale.

### The Unified Growth Architecture

When you build with an AI Business Co-Founder like NovaContentAI, the paradigm flips from fragmented tools to a **continuous shared brand memory**.

#### Stage 1: Conversational Discovery
Instead of filling out intimidating corporate questionnaires, you introduce your idea in natural conversation. Your AI Co-Founder analyzes the market landscape, identifies your ideal customer persona (ICP), and extracts your primary value proposition in minutes.

#### Stage 2: Brand DNA Generation
Your color palettes, typography tokens, and vector SVG logos aren't isolated image files—they are saved directly as system tokens that automatically flow into your website and ad creatives.

#### Stage 3: High-Converting Page Architecture
Using clean, modern Tailwind layouts with zero framework bloat, your landing page is generated complete with social proof structures, pricing tiers, and FAQ accordions engineered specifically for your niche.

#### Stage 4: Multi-Ratio Ad Creatives
Rather than struggling in Canva, your ad studio automatically outputs:
- **1:1 Feed Squares** for Instagram & LinkedIn
- **9:16 Vertical Stories & Reels** for TikTok and Meta
- **16:9 Landscape Displays** for YouTube and Google Display Network

### 3 Actionable Takeaways for Solo Founders
1. **Never write copy in a silo**: Ensure your headline promise matches your hero banner and ad creative verbatim.
2. **Prioritize speed-to-learning**: Launch a live landing page within 48 hours to validate customer willingness to pay.
3. **Automate lead capture upfront**: Every page should connect directly to a CRM pipeline with instant email follow-ups.
    `
  },
  {
    id: 'post-2',
    title: 'The Death of Generic Landing Pages: Engineering Micro-Funnels with High Intent',
    slug: 'death-of-generic-landing-pages',
    category: 'Landing Page Architect',
    summary: 'Why broad homepage websites convert at 1.2% while targeted micro-funnels convert at 7.8%. A deep dive into typography hierarchy, zero-pill discipline, and direct-response layouts.',
    readTime: '5 min read',
    publishedAt: 'October 24, 2026',
    author: {
      name: 'Marcus Vance',
      role: 'Principal Funnel Engineer',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=120&h=120&q=80'
    },
    tags: ['Page Architect', 'Conversion Rate', 'Tailwind CSS', 'Funnel Design'],
    content: `
### The 3-Second Rule of Micro-Funnels

When a visitor clicks your ad, they aren't looking for an encyclopedia about your company. They have one question: *"Can you solve my specific problem right now?"*

Generic homepages try to appeal to everyone—and consequently convert nobody. A high-converting micro-funnel focuses on a single proposition with crystal clarity.

### The 4 Essential Sections of a Winning Page
1. **The Hero Guarantee**: A bold, outcome-driven headline backed by quantifiable proof and an immediate CTA.
2. **The Problem-Agitation Stack**: Mirror the customer's daily frustration with razor-sharp specificity.
3. **The Visual Feature Breakdown**: Showcase the product in action with clean screenshots and vector iconography.
4. **The Frictionless Conversion Form**: Reduce form fields to the bare minimum to eliminate abandonment.
    `
  },
  {
    id: 'post-3',
    title: 'Brand Moats in the AI Era: Why Vector SVG Systems Outperform Generic Templates',
    slug: 'brand-moats-vector-svg-systems',
    category: 'Brand Identity',
    summary: 'How scalable vector brand kits, consistent color tokens, and custom SVG logos create institutional trust and prevent design drift across marketing channels.',
    readTime: '6 min read',
    publishedAt: 'October 19, 2026',
    author: {
      name: 'Elena Rostova',
      role: 'Head of Growth Architecture',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&h=120&q=80'
    },
    tags: ['Brand Kit', 'SVG Logos', 'Design Systems', 'Typography'],
    content: `
### What is Brand Drift?

Brand drift occurs when your landing page uses one shade of purple, your Facebook ads use another, and your email newsletter uses standard system fonts. To the prospective buyer, subconscious signals indicate an unpolished, untrustworthy operation.

### The Power of Tokenized Brand Kits
With NovaContentAI, your brand is defined by immutable design tokens:
- **Primary Accent**: Hex values that stay strictly consistent across all media.
- **Typography Scale**: Display font paired with a legible body font.
- **Vector SVG Assets**: Crisp at 16x16 pixels on a mobile device and 4K on a desktop monitor.
    `
  },
  {
    id: 'post-4',
    title: 'Omnichannel Ad Creative Playbook: 1:1, 9:16, and 16:9 Performance Stacks',
    slug: 'omnichannel-ad-creative-playbook',
    category: 'Ad Creatives',
    summary: 'A step-by-step masterclass on generating coordinated advertising suites that lower customer acquisition cost (CAC) by up to 64% across Meta, Google, and TikTok.',
    readTime: '8 min read',
    publishedAt: 'October 15, 2026',
    author: {
      name: 'Julian Thorne',
      role: 'Creative Director',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=120&h=120&q=80'
    },
    tags: ['Ad Studio', 'Meta Ads', 'TikTok Ads', 'Creative Testing'],
    content: `
### Why Format Diversity Wins the Auction

Ad algorithms heavily reward advertisers who provide all native aspect ratios. When you only upload a 1:1 square, Meta is forced to letterbox your creative on Instagram Stories, killing click-through rates.

### The 3 Core Formats Every Campaign Needs:
- **1:1 Square (Feed)**: Best for dense value propositions, comparison tables, and customer reviews.
- **9:16 Vertical (Stories & Reels)**: Best for mobile-first hooks, before-and-after reveals, and quick demonstrations.
- **16:9 Landscape (Banners & YouTube)**: Ideal for retargeting, desktop display networks, and video thumbnails.
    `
  },
  {
    id: 'post-5',
    title: 'Zero-Cold-Outreach B2B Lead Generation: The Autonomous Magnet Pipeline',
    slug: 'zero-cold-outreach-b2b-lead-generation',
    category: 'Lead Gen & CRM',
    summary: 'Stop sending 500 spam cold emails every day. Build high-value automated lead magnets, interactive calculators, and CRM workflows that attract high-ticket clients inbound.',
    readTime: '6 min read',
    publishedAt: 'October 10, 2026',
    author: {
      name: 'Marcus Vance',
      role: 'Principal Funnel Engineer',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=120&h=120&q=80'
    },
    tags: ['Lead Magnets', 'CRM', 'Inbound Marketing', 'B2B'],
    content: `
### Why Cold Outreach is Dying

Spam filters are harsher than ever, domain reputation is fragile, and executive inboxes are overwhelmed. The modern B2B buyer demands upfront value before giving you 15 minutes of their calendar.

### The Autonomous Magnet Formula
1. Create a niche diagnostic tool or downloadable blueprint with your Business Launchpad.
2. Gate it behind a high-intent capture form.
3. Automatically route the lead into your CRM Deals pipeline with instant personalized follow-up.
    `
  },
  {
    id: 'post-6',
    title: 'The AI Co-Founder Revolution: Why Prompting is Out and Conversational Workspaces are In',
    slug: 'ai-co-founder-revolution-conversational-workspaces',
    category: 'AI Co-Founder',
    summary: 'Why standalone prompt bars fall short for serious business building, and how persistent conversational workspaces allow AI to act as an actual strategic partner.',
    readTime: '5 min read',
    publishedAt: 'October 05, 2026',
    author: {
      name: 'Elena Rostova',
      role: 'Head of Growth Architecture',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&h=120&q=80'
    },
    tags: ['AI Co-Founder', 'Prompt Engineering', 'Product Strategy'],
    content: `
### Beyond the Chatbot

A generic chatbot answers questions and forgets everything 10 minutes later. An AI Business Co-Founder maintains a stateful understanding of your product, target audience, pricing tiers, and brand voice.

When you ask Nova to generate a campaign, it doesn't ask you what your business is—it already knows your ICP, your brand colors, and your previous sales data.
    `
  }
];

const CATEGORIES = [
  'All Articles',
  'AI Co-Founder',
  'Landing Page Architect',
  'Brand Identity',
  'Ad Creatives',
  'Lead Gen & CRM'
];

interface BlogPageProps {
  onBackToHome: () => void;
  onEnterDashboard: () => void;
  onOpenAuth: (tab?: 'signin' | 'signup') => void;
}

export const BlogPage: React.FC<BlogPageProps> = ({
  onBackToHome,
  onEnterDashboard,
  onOpenAuth
}) => {
  const { user } = useAuth();
  const [posts, setPosts] = useState<BlogPost[]>(DEFAULT_BLOG_POSTS);
  const [selectedCategory, setSelectedCategory] = useState<string>('All Articles');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeArticle, setActiveArticle] = useState<BlogPost | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState<string>('');
  const [isSubscribed, setIsSubscribed] = useState<boolean>(false);

  // Sync with Firestore blog_posts if available
  useEffect(() => {
    let isMounted = true;
    async function loadFirestorePosts() {
      try {
        const postsRef = collection(db, 'blog_posts');
        const q = query(postsRef, orderBy('createdAt', 'desc'), limit(20));
        const snap = await getDocs(q);
        if (!snap.empty && isMounted) {
          const loaded: BlogPost[] = [];
          snap.forEach((docSnap) => {
            const data = docSnap.data();
            loaded.push({
              id: docSnap.id,
              title: data.title || 'Untitled Article',
              slug: data.slug || docSnap.id,
              category: data.category || 'Growth Strategy',
              summary: data.summary || '',
              content: data.content || '',
              readTime: data.readTime || '5 min read',
              publishedAt: data.publishedAt || 'Recent',
              author: data.author || {
                name: 'Nova Editorial Team',
                role: 'Growth Specialist',
                avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&h=120&q=80'
              },
              tags: data.tags || ['Growth'],
              featured: data.featured || false
            });
          });
          // Merge with defaults so there's always plenty of rich content
          setPosts([...loaded, ...DEFAULT_BLOG_POSTS]);
        }
      } catch (err) {
        // Fallback to built-in curated posts
        console.info('[BLOG] Using curated editorial archive.');
      }
    }
    loadFirestorePosts();
    return () => { isMounted = false; };
  }, []);

  // Filter posts based on category and search query
  const filteredPosts = posts.filter((p) => {
    const matchesCategory = selectedCategory === 'All Articles' || p.category === selectedCategory;
    const matchesSearch = !searchQuery.trim() || 
      p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  const featuredPost = posts.find(p => p.featured) || posts[0];

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail || !newsletterEmail.includes('@')) {
      toast.error('Please enter a valid email address.');
      return;
    }
    setIsSubscribed(true);
    toast.success('Subscribed! You will receive weekly AI growth playbooks.');
    setNewsletterEmail('');
  };

  const handleShare = (post: BlogPost) => {
    if (navigator.share) {
      navigator.share({
        title: post.title,
        text: post.summary,
        url: window.location.href
      }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(window.location.href);
      toast.info('Article link copied to clipboard!');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#17191D] font-sans selection:bg-[#FF9B35]/20 selection:text-[#17191D] flex flex-col justify-between">
      
      {/* 1. TOP NAVBAR */}
      <header className="sticky top-0 z-40 w-full border-b border-[#E8E4DC] bg-white/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <button onClick={onBackToHome} className="cursor-pointer">
              <Logo />
            </button>
            <span className="text-[#E8E4DC] hidden sm:inline">|</span>
            <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFF5EC] border border-[#FAD8B8] text-[#C8640A] text-[11px] font-bold uppercase tracking-wider">
              <BookOpen className="w-3.5 h-3.5 text-[#FF9B35]" />
              <span>Growth Archives</span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="flex items-center gap-4">
            <button
              onClick={onBackToHome}
              className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-[#52545A] hover:text-[#17191D] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Homepage</span>
            </button>

            {user ? (
              <div className="flex items-center gap-3">
                <span className="hidden sm:inline-block text-xs font-semibold text-[#52545A]">
                  {user.email}
                </span>
                <button
                  onClick={onEnterDashboard}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-[#17191D] hover:bg-[#2a2d35] text-white transition-all shadow-xs cursor-pointer"
                >
                  <span>Co-Founder Workspace</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => onOpenAuth('signin')}
                  className="text-xs font-bold text-[#52545A] hover:text-[#17191D] px-3 py-2 cursor-pointer"
                >
                  Sign In
                </button>
                <button
                  onClick={() => onOpenAuth('signup')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-[#17191D] hover:bg-[#2a2d35] text-white transition-all shadow-xs cursor-pointer"
                >
                  <span>Get Started Free</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </nav>
        </div>
      </header>

      {/* 2. HERO SECTION */}
      <section className="relative pt-12 sm:pt-16 pb-12 bg-gradient-to-b from-[#F8F7F4] to-white border-b border-[#E8E4DC]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center space-y-4">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF5EC] border border-[#FAD8B8] text-[11px] font-bold uppercase tracking-wider text-[#C8640A]">
            <Sparkles className="w-3.5 h-3.5 text-[#FF9B35]" />
            <span>NOVACONTENTAI INSIGHTS & TACTICAL PLAYBOOKS</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-[#17191D] tracking-tight leading-tight">
            One Business Idea. Complete Execution Playbooks.
          </h1>
          <p className="text-sm sm:text-base text-[#52545A] max-w-2xl mx-auto leading-relaxed">
            In-depth strategies, architectural breakdowns, and conversion frameworks to build, launch, and scale your modern business with AI.
          </p>

          {/* Search Box */}
          <div className="max-w-xl mx-auto pt-4">
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search strategies, funnels, brand kits, ad creatives..."
                className="w-full pl-11 pr-4 py-3 rounded-full bg-white border border-[#E8E4DC] text-xs text-[#17191D] placeholder-[#777A80] shadow-xs focus:outline-hidden focus:border-[#FF9B35] transition-all"
              />
              <Search className="w-4 h-4 absolute left-4 top-3.5 text-[#777A80]" />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-4 top-3.5 text-xs text-[#777A80] hover:text-[#17191D] cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Category Tabs */}
          <div className="flex items-center justify-center gap-2 pt-4 flex-wrap">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#17191D] text-white shadow-xs'
                    : 'bg-white border border-[#E8E4DC] text-[#52545A] hover:border-[#FAD8B8] hover:text-[#17191D]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 3. FEATURED ARTICLE SPOTLIGHT (if matching search/category) */}
      {selectedCategory === 'All Articles' && !searchQuery && featuredPost && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10">
          <div className="bg-white border border-[#E8E4DC] rounded-3xl p-6 sm:p-8 lg:p-10 shadow-xs hover:border-[#FAD8B8] transition-all text-left grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center gap-2 text-xs text-[#777A80]">
                <span className="px-3 py-1 rounded-full bg-[#FFF5EC] border border-[#FAD8B8] text-[#C8640A] text-[11px] font-bold uppercase tracking-wider">
                  FEATURED PLAYBOOK
                </span>
                <span aria-hidden="true">·</span>
                <span className="flex items-center gap-1 text-[#52545A]">
                  <Clock className="w-3.5 h-3.5" />
                  {featuredPost.readTime}
                </span>
              </div>

              <h2 
                onClick={() => setActiveArticle(featuredPost)}
                className="text-2xl sm:text-3xl font-bold text-[#17191D] hover:text-[#C8640A] transition-colors cursor-pointer leading-tight tracking-tight"
              >
                {featuredPost.title}
              </h2>

              <p className="text-xs sm:text-sm text-[#52545A] leading-relaxed">
                {featuredPost.summary}
              </p>

              {/* Author info & Read button */}
              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-3">
                  <img
                    src={featuredPost.author.avatar}
                    alt={featuredPost.author.name}
                    className="w-9 h-9 rounded-full object-cover border border-[#E8E4DC]"
                  />
                  <div>
                    <span className="block text-xs font-bold text-[#17191D]">{featuredPost.author.name}</span>
                    <span className="block text-[11px] text-[#777A80]">{featuredPost.author.role}</span>
                  </div>
                </div>

                <button
                  onClick={() => setActiveArticle(featuredPost)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-bold bg-[#17191D] hover:bg-[#2a2d35] text-white transition-all shadow-xs cursor-pointer"
                >
                  <span>Read Playbook</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Right Spotlight Visual Card */}
            <div className="lg:col-span-5 bg-gradient-to-br from-[#FFF5EC] to-[#F8F7F4] border border-[#FAD8B8] rounded-2xl p-6 sm:p-8 flex flex-col justify-between min-h-[260px] text-left">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-white border border-[#FAD8B8] flex items-center justify-center text-[#FF9B35] shadow-xs">
                  <TrendingUp className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-[#17191D]">Autonomous Growth Framework</h3>
                <p className="text-xs text-[#52545A] leading-relaxed">
                  Learn the 5-stage pipeline connecting your Business Launchpad, Brand Kit, Page Architect, Ad Creatives, and Lead CRM into one automated engine.
                </p>
              </div>

              <div className="flex items-center gap-2 pt-4 flex-wrap">
                {featuredPost.tags.map((t, idx) => (
                  <span key={idx} className="text-[11px] font-medium text-[#777A80]">
                    #{t}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 4. ARTICLES GRID */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex-1">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-[#17191D] flex items-center gap-2">
            <span>Articles & Guides</span>
            <span className="text-xs font-normal text-[#777A80] tabular-nums">
              ({filteredPosts.length} available)
            </span>
          </h2>
          {searchQuery && (
            <span className="text-xs text-[#777A80]">
              Results matching: <strong className="text-[#17191D]">"{searchQuery}"</strong>
            </span>
          )}
        </div>

        {filteredPosts.length === 0 ? (
          <div className="p-12 text-center bg-white border border-[#E8E4DC] rounded-3xl">
            <BookOpen className="w-10 h-10 text-[#777A80] mx-auto mb-3 opacity-60" />
            <h3 className="text-sm font-bold text-[#17191D] mb-1">No articles found</h3>
            <p className="text-xs text-[#52545A] mb-4">Try searching for other growth terms or resetting the filter category.</p>
            <button
              onClick={() => { setSearchQuery(''); setSelectedCategory('All Articles'); }}
              className="px-5 py-2 rounded-full text-xs font-bold bg-[#17191D] hover:bg-[#2a2d35] text-white cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 text-left">
            {filteredPosts.map((post) => (
              <article
                key={post.id}
                className="bg-white border border-[#E8E4DC] rounded-3xl p-6 shadow-xs hover:shadow-md hover:border-[#FAD8B8] transition-all flex flex-col justify-between group cursor-pointer"
                onClick={() => setActiveArticle(post)}
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-[11px] text-[#777A80]">
                    <span className="font-bold text-[#C8640A]">
                      {post.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {post.readTime}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-[#17191D] group-hover:text-[#C8640A] transition-colors line-clamp-2 leading-snug">
                    {post.title}
                  </h3>

                  <p className="text-xs text-[#52545A] line-clamp-3 leading-relaxed">
                    {post.summary}
                  </p>
                </div>

                <div className="pt-5 mt-4 border-t border-[#E8E4DC] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <img
                      src={post.author.avatar}
                      alt={post.author.name}
                      className="w-7 h-7 rounded-full object-cover border border-[#E8E4DC]"
                    />
                    <div className="leading-tight">
                      <span className="block text-xs font-bold text-[#17191D]">{post.author.name}</span>
                      <span className="block text-[10px] text-[#777A80]">{post.publishedAt}</span>
                    </div>
                  </div>

                  <span className="text-xs font-bold text-[#17191D] group-hover:text-[#C8640A] flex items-center gap-1 group-hover:translate-x-0.5 transition-all">
                    <span>Read</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* 5. NEWSLETTER / GROWTH PLAYBOOK CALLOUT */}
      <section className="border-t border-[#E8E4DC] bg-white py-14">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-4">
          <div className="w-10 h-10 rounded-xl bg-[#FFF5EC] border border-[#FAD8B8] flex items-center justify-center text-[#FF9B35] mx-auto">
            <Sparkles className="w-5 h-5" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#17191D] tracking-tight">
            Get Tactical Growth Blueprints In Your Inbox
          </h2>
          <p className="text-xs sm:text-sm text-[#52545A] max-w-xl mx-auto leading-relaxed">
            Join 12,000+ founders receiving our weekly breakdowns on AI co-founders, micro-funnel design, and scalable client acquisition.
          </p>

          <form onSubmit={handleSubscribe} className="max-w-md mx-auto flex items-center gap-2 pt-2">
            <input
              type="email"
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Enter your work email address"
              required
              className="flex-1 px-4 py-2.5 rounded-full bg-[#F8F7F4] border border-[#E8E4DC] text-xs text-[#17191D] placeholder-[#777A80] focus:outline-hidden focus:border-[#FF9B35]"
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-full text-xs font-bold bg-nc-gradient hover:opacity-95 text-white transition-all cursor-pointer shadow-xs shrink-0"
            >
              {isSubscribed ? 'Subscribed!' : 'Subscribe'}
            </button>
          </form>
          <span className="block text-[11px] text-[#777A80]">
            No spam, ever. Unsubscribe with 1-click anytime.
          </span>
        </div>
      </section>

      {/* 6. FULL ARTICLE READING MODAL / SLIDE-OVER */}
      {activeArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div 
            className="relative w-full max-w-3xl max-h-[90vh] bg-white border border-[#E8E4DC] rounded-3xl shadow-2xl overflow-hidden flex flex-col text-left"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header bar */}
            <div className="px-6 py-4 border-b border-[#E8E4DC] flex items-center justify-between shrink-0 bg-white">
              <div className="flex items-center gap-2 text-xs text-[#777A80]">
                <span className="font-bold text-[#C8640A]">
                  {activeArticle.category}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeArticle.readTime}</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleShare(activeArticle)}
                  className="p-2 text-[#777A80] hover:text-[#17191D] rounded-full hover:bg-[#F2EFE9] transition-colors cursor-pointer"
                  title="Share article"
                >
                  <Share2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setActiveArticle(null)}
                  className="p-2 text-[#777A80] hover:text-[#17191D] rounded-full hover:bg-[#F2EFE9] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Article Content Body */}
            <div className="p-6 sm:p-8 overflow-y-auto space-y-6 flex-1">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold text-[#17191D] tracking-tight mb-3 leading-tight">
                  {activeArticle.title}
                </h1>

                {/* Author Info */}
                <div className="flex items-center gap-3 pt-2 pb-4 border-b border-[#E8E4DC]">
                  <img
                    src={activeArticle.author.avatar}
                    alt={activeArticle.author.name}
                    className="w-10 h-10 rounded-full object-cover border border-[#E8E4DC]"
                  />
                  <div>
                    <span className="block text-xs font-bold text-[#17191D]">{activeArticle.author.name}</span>
                    <span className="block text-[11px] text-[#777A80]">{activeArticle.author.role} · {activeArticle.publishedAt}</span>
                  </div>
                </div>
              </div>

              {/* Excerpt / Lead */}
              <p className="text-sm font-semibold text-[#17191D] bg-[#FFF5EC] p-4 rounded-2xl border border-[#FAD8B8] leading-relaxed">
                {activeArticle.summary}
              </p>

              {/* Formatted Content */}
              <div className="text-xs sm:text-sm text-[#17191D] space-y-4 leading-relaxed whitespace-pre-line">
                {activeArticle.content}
              </div>

              {/* Call to Action Inside Article */}
              <div className="mt-8 p-6 rounded-3xl bg-[#17191D] text-white flex flex-col sm:flex-row items-center justify-between gap-4 shadow-md">
                <div className="space-y-1 text-center sm:text-left">
                  <h4 className="text-base font-bold">Ready to build this for your business?</h4>
                  <p className="text-xs text-zinc-400">
                    Open your Nova AI Co-Founder workspace and launch your complete system right now.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setActiveArticle(null);
                    onEnterDashboard();
                  }}
                  className="px-5 py-2.5 rounded-full bg-nc-gradient hover:opacity-95 text-white font-bold text-xs transition-all cursor-pointer shrink-0 shadow-xs"
                >
                  Launch in Co-Founder
                </button>
              </div>
            </div>

            {/* Footer bar */}
            <div className="px-6 py-3 border-t border-[#E8E4DC] bg-[#F8F7F4] flex items-center justify-between text-xs text-[#777A80] shrink-0">
              <span>Tags: {activeArticle.tags.map(t => `#${t}`).join(' ')}</span>
              <button
                onClick={() => setActiveArticle(null)}
                className="font-bold text-[#C8640A] hover:underline cursor-pointer"
              >
                Close Article
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. FOOTER */}
      <footer className="w-full border-t border-[#E8E4DC] bg-[#F8F7F4] py-8 px-6 text-center text-xs text-[#777A80]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <Logo />
          <div className="flex items-center gap-6">
            <button onClick={onBackToHome} className="hover:text-[#17191D] transition-colors cursor-pointer">
              Home
            </button>
            <button onClick={onEnterDashboard} className="hover:text-[#17191D] transition-colors cursor-pointer">
              AI Co-Founder
            </button>
            <button onClick={() => onOpenAuth('signin')} className="hover:text-[#17191D] transition-colors cursor-pointer">
              Sign In
            </button>
          </div>
          <span>© {new Date().getFullYear()} NovaContentAI Inc. All rights reserved.</span>
        </div>
      </footer>
    </div>
  );
};
