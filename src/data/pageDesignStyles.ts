import type { PageDesignStyleId } from '../types/pageArchitect';

export interface PageDesignStyleSpec {
  id: PageDesignStyleId;
  name: string;
  tagline: string;
  bestFor: string;
  mode: 'dark' | 'light';
  displayFont: string;
  bodyFont: string;
  monoFont: string;
  googleFontsUrl: string;
  palettePreview: {
    bg: string;
    surface: string;
    text: string;
    muted: string;
    accent: string;
    accentText: string;
    border: string;
  };
  heroComposition: string;
  layoutRules: string;
  recommendedInteractions: string[];
  antiSlopDirectives: string[];
}

export const PAGE_DESIGN_STYLES: PageDesignStyleSpec[] = [
  {
    id: 'obsidian_bento',
    name: 'Obsidian Bento',
    tagline: 'Precision dark slate with asymmetric bento telemetry & glowing surface hairlines',
    bestFor: 'SaaS, AI Platforms, Analytics & Developer Tools',
    mode: 'dark',
    displayFont: 'Plus Jakarta Sans',
    bodyFont: 'DM Sans',
    monoFont: 'JetBrains Mono',
    googleFontsUrl:
      'https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400..700;1,9..40,400&family=JetBrains+Mono:wght@400;600;700&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap',
    palettePreview: {
      bg: '#07090F',
      surface: '#111622',
      text: '#F8FAFC',
      muted: '#94A3B8',
      accent: '#38BDF8',
      accentText: '#04121E',
      border: 'rgba(148, 163, 184, 0.16)',
    },
    heroComposition:
      'Asymmetric 12-column split hero: bold crisp display statement on the left, interactive live product preview / ROI simulator card on the right over subtle 32px architectural gridlines.',
    layoutRules:
      'Dark obsidian ground (#07090F) paired with deep slate bento cards (#111622) separated by hairline 1px borders (never nested cards-within-cards). Mix a 2-col wide featured card with 1-col tall proof tiles. Tabular numerals (tabular-nums) for all metrics and pricing.',
    recommendedInteractions: [
      'Interactive ROI / Monthly Output Slider with real-time savings readout',
      'Tabbed Architecture & Workflow Switcher (3-4 interactive tabs swapping diagram/metrics)',
      'Monthly vs. Annual Pricing Toggle + FAQ Accordion',
    ],
    antiSlopDirectives: [
      'Do NOT use purple/magenta gradients or neon glow pills',
      'Do NOT wrap static category tags or stats in pill capsules — render metadata with clean middle-dot separators',
      'Do NOT add thick border-l-4 callouts or fake terminal/compiler status bars',
    ],
  },
  {
    id: 'editorial_luxury',
    name: 'Editorial Atelier',
    tagline: 'Warm ivory paper, high-contrast display serif, generous margins & gallery pacing',
    bestFor: 'Consulting, Executive Coaching, Luxury & Boutique Agencies',
    mode: 'light',
    displayFont: 'Playfair Display',
    bodyFont: 'Plus Jakarta Sans',
    monoFont: 'JetBrains Mono',
    googleFontsUrl:
      'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=Playfair+Display:ital,wght@0,500;0,700;0,900;1,600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap',
    palettePreview: {
      bg: '#FAF8F3',
      surface: '#F2EDE2',
      text: '#181613',
      muted: '#5D584F',
      accent: '#B45309',
      accentText: '#FFFFFF',
      border: '#E4DDD0',
    },
    heroComposition:
      'Editorial magazine spread: oversized Playfair Display serif headline with intentional whitespace, slim horizontal hairline rule, concise manifesto paragraph, single refined CTA beside framed imagery.',
    layoutRules:
      'Generous vertical rhythm (py-20 to py-28), warm paper background (#FAF8F3), 1px warm stone dividers (#E4DDD0), chapter-numbered sections (01. Diagnosis, 02. Method, 03. Outcomes), pull-quote client case studies with clean unboxed attribution.',
    recommendedInteractions: [
      'Interactive Case Study / Client Transformation Switcher across 3 distinct client profiles',
      'Expandable Engagement Curriculum / Methodology Chapters Accordion',
      'Smooth Sticky Editorial Header with Scroll Progress Indicator',
    ],
    antiSlopDirectives: [
      'Avoid rounded candy badges, emoji bullets, or SaaS dashboard clutter',
      'Keep borders whisper-thin and subtle — rely on whitespace and typographic hierarchy',
      'Never stack identical 3-column generic icon cards across every section',
    ],
  },
  {
    id: 'swiss_precision',
    name: 'Swiss Precision',
    tagline: 'Architectural daylight white, strict structural gridlines & tabular clarity',
    bestFor: 'Fintech, B2B Operations, Enterprise & Technical Services',
    mode: 'light',
    displayFont: 'Urbanist',
    bodyFont: 'DM Sans',
    monoFont: 'JetBrains Mono',
    googleFontsUrl:
      'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=JetBrains+Mono:wght@500;700&family=Urbanist:wght@600;700;800;900&display=swap',
    palettePreview: {
      bg: '#FFFFFF',
      surface: '#F4F6F9',
      text: '#111318',
      muted: '#525866',
      accent: '#1D4ED8',
      accentText: '#FFFFFF',
      border: '#E2E8F0',
    },
    heroComposition:
      'Clean full-width Swiss grid header: ultra-crisp 800-weight Urbanist headline on crisp white canvas, paired with a structured interactive comparison strip or benchmark matrix below.',
    layoutRules:
      'Crisp 1px structural grid dividers (#E2E8F0), restrained corner radius (6px-10px), high-contrast cobalt accent (#1D4ED8), tabular numeric proof strip (no pill boxes), structured before-vs-after matrix.',
    recommendedInteractions: [
      'Interactive "Legacy Workflow vs. Your Solution" Filter / Comparison Toggle',
      'Team Size / Volume Tier Calculator updating live deliverables & pricing',
      'Clean Expandable Technical & Guarantee Specifications Accordion',
    ],
    antiSlopDirectives: [
      'No blurry background blobs, glassmorphism clutter, or decorative sparkle icons',
      'No rounded-full pill tags over headings',
      'Use crisp high-contrast ink (#111318) on pure white for 4.5:1+ WCAG AA readability',
    ],
  },
  {
    id: 'warm_organic',
    name: 'Warm Organic',
    tagline: 'Sunlit studio canvas, expressive Fraunces serif, soft botanical warmth',
    bestFor: 'Wellness, Education, Coaching, Creators & Lifestyle Brands',
    mode: 'light',
    displayFont: 'Fraunces',
    bodyFont: 'Plus Jakarta Sans',
    monoFont: 'JetBrains Mono',
    googleFontsUrl:
      'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700;9..144,800&family=JetBrains+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap',
    palettePreview: {
      bg: '#FBF9F5',
      surface: '#F0EBE0',
      text: '#1F241E',
      muted: '#575E54',
      accent: '#2D6A4F',
      accentText: '#FFFFFF',
      border: '#DFD8C8',
    },
    heroComposition:
      'Balanced editorial split with warm rounded frame imagery (rounded-3xl), reassuring human story headline in Fraunces, calm high-trust action button and inline proof summary.',
    layoutRules:
      'Organic warmth (#FBF9F5 canvas, #F0EBE0 surface panels), soft 24px corner radius on primary frames, alternating narrative-and-proof pacing, inviting interactive readiness selector.',
    recommendedInteractions: [
      'Interactive 3-Step Self-Assessment / Fit Selector revealing tailored recommendations',
      'Day-by-Day or Week-by-Week Transformation Timeline Tabs',
      'Warm Objection-Clearing FAQ Accordion with smooth height transitions',
    ],
    antiSlopDirectives: [
      'Avoid corporate sterile blues, sharp harsh neon colors, or aggressive countdown spam',
      'Keep copy conversational, empathetic, and concrete',
      'Do not add boxed badge clusters above every heading',
    ],
  },
  {
    id: 'direct_response_vsl',
    name: 'Kinetic Direct Response',
    tagline: 'High-conviction dark theater built for webinars, flagship drops & conversion',
    bestFor: 'Webinars, Masterclasses, Flagship Products & Sales Funnels',
    mode: 'dark',
    displayFont: 'Barlow Condensed',
    bodyFont: 'Plus Jakarta Sans',
    monoFont: 'JetBrains Mono',
    googleFontsUrl:
      'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700;800&family=JetBrains+Mono:wght@500;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap',
    palettePreview: {
      bg: '#0C0F14',
      surface: '#151A22',
      text: '#F9FAFB',
      muted: '#A1A8B3',
      accent: '#FF9B35',
      accentText: '#111318',
      border: 'rgba(255, 255, 255, 0.12)',
    },
    heroComposition:
      'Focused single-column theater or high-impact split registration spread: bold condensed display promise, widescreen media preview / interactive event agenda card, and direct friction-free conversion form or checkout action.',
    layoutRules:
      'Zero outbound navigation clutter so buyers stay focused on the funnel step. Interactive value-stack breakdown, guarantee seal panel, timestamped chapter switcher, and prominent payment / opt-in conversion path.',
    recommendedInteractions: [
      'Interactive Session Time / Track Selector or Chapter Timestamp Switcher',
      'Interactive Value-Stack Itemization & Compare-At Savings Breakdown',
      'Live Form Validation with Instant Confirmation Feedback & Funnel Advance',
    ],
    antiSlopDirectives: [
      'Avoid spammy red flashing text or fake scarcity counters with broken timers',
      'Keep contrast ultra-high (#F9FAFB on #0C0F14 and #111318 on #FF9B35)',
      'Every CTA must directly execute the funnel action (form submit, checkout URL, or next step)',
    ],
  },
  {
    id: 'kinetic_showcase',
    name: 'Studio Showcase',
    tagline: 'Gallery obsidian contrast, bold Outfit geometry & interactive work switcher',
    bestFor: 'Creative Studios, E-Commerce Flagships, Creator Brands & Agencies',
    mode: 'dark',
    displayFont: 'Outfit',
    bodyFont: 'Manrope',
    monoFont: 'JetBrains Mono',
    googleFontsUrl:
      'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500&family=Manrope:wght@400;500;600;700&family=Outfit:wght@600;700;800;900&display=swap',
    palettePreview: {
      bg: '#111318',
      surface: '#1A1D24',
      text: '#FAF9F6',
      muted: '#A0A5B1',
      accent: '#F43F5E',
      accentText: '#FFFFFF',
      border: 'rgba(255, 255, 255, 0.10)',
    },
    heroComposition:
      'Full-bleed dark gallery hero with oversized Outfit display typography, subtle image spotlight frame, and interactive capability selector directly beneath the fold.',
    layoutRules:
      'Alternating full-bleed dark canvas (#111318) and crisp light contrast proof band (#FAF9F6 with dark #111318 ink) for striking visual pacing, interactive deliverable preview switcher, horizontal marquee or grid of outcomes.',
    recommendedInteractions: [
      'Interactive Deliverable / Feature Gallery Switcher changing preview content & image',
      'Animated Process Stepper (01 → 02 → 03 → 04) with clickable step details',
      'Interactive FAQ + Slide-out Mobile Navigation Drawer',
    ],
    antiSlopDirectives: [
      'Never place dark text on dark surfaces or light text on light contrast sections',
      'Avoid generic 3-equal-box SaaS templates — vary section rhythm and layout geometry',
      'Keep motion crisp via IntersectionObserver with prefers-reduced-motion fallback',
    ],
  },
];

export function getPageDesignStyleById(styleId?: PageDesignStyleId | string): PageDesignStyleSpec {
  return (
    PAGE_DESIGN_STYLES.find((s) => s.id === styleId) || PAGE_DESIGN_STYLES[0]
  );
}
