import {
  AdCopyAngleId,
  AdPlatformId,
  AdStudioObjectiveId,
  CampaignObjective,
  CampaignTemplateDefinition
} from '../types/campaign';

export interface AdPlatformMeta {
  id: AdPlatformId;
  name: string;
  managerName: string;
  tagline: string;
  placements: string[];
  recommendedRatios: ('1:1' | '4:5' | '9:16' | '1.91:1' | '16:9')[];
  conceptsNote: string;
  copyLimits: {
    primaryText: number;
    headline: number;
    description: number;
  };
  policyHighlight: string;
  accentHex: string;
}

export const AD_PLATFORMS: AdPlatformMeta[] = [
  {
    id: 'facebook',
    name: 'Facebook Ads',
    managerName: 'Meta Ads Manager',
    tagline: 'Broad reach, detailed interest/lookalike targeting & high-intent link clicks across Feed and Stories.',
    placements: ['Facebook Feed (1:1 / 1.91:1)', 'Facebook Stories (9:16)', 'Facebook Marketplace / Right Column'],
    recommendedRatios: ['1:1', '1.91:1', '9:16'],
    conceptsNote: 'Managed inside Meta Ads Manager under Campaign -> Ad Set (Audience, Budget, Placements) -> Ad.',
    copyLimits: {
      primaryText: 125,
      headline: 40,
      description: 30
    },
    policyHighlight: 'Strict Special Ad Category rules apply to Housing, Employment, Credit, and Social/Political ads.',
    accentHex: '#1877F2'
  },
  {
    id: 'instagram',
    name: 'Instagram Ads',
    managerName: 'Meta Ads Manager',
    tagline: 'Visual storytelling and mobile-first discovery across Instagram Feed, Stories, Reels, and Explore.',
    placements: ['Instagram Feed (1:1 / 4:5)', 'Instagram Stories (9:16)', 'Instagram Reels (9:16)'],
    recommendedRatios: ['4:5', '9:16', '1:1'],
    conceptsNote: 'Configured alongside Facebook inside Meta Ads Manager; keep Stories/Reels top 15% and bottom 25% free of vital text.',
    copyLimits: {
      primaryText: 125,
      headline: 40,
      description: 30
    },
    policyHighlight: 'Avoid before/after body claims, unrealistic income promises, or misleading "tap here" UI overlays.',
    accentHex: '#E4405F'
  },
  {
    id: 'x',
    name: 'X (Twitter) Ads',
    managerName: 'X Ads Manager',
    tagline: 'Real-time conversation capture, product launches, and concise direct-response Promoted Posts.',
    placements: ['X Timeline Promoted Post (16:9 / 1.91:1)', 'X Single Image Ad (1:1)', 'X Website Card'],
    recommendedRatios: ['16:9', '1.91:1', '1:1'],
    conceptsNote: 'Managed inside X Ads Manager under Campaign -> Ad Group (Demographics, Keywords/Handles, Bid/Budget) -> Creative.',
    copyLimits: {
      primaryText: 280,
      headline: 70,
      description: 70
    },
    policyHighlight: '280-character max post limit (links consume ~23 chars). Restricted targeting applies to sensitive health/financial niches.',
    accentHex: '#111827'
  }
];

export interface AdStudioObjectiveMeta {
  id: AdStudioObjectiveId;
  legacyObjective: CampaignObjective;
  label: string;
  shortDesc: string;
  metaEquivalent: string;
  xEquivalent: string;
  availabilityNote: string;
  recommendedDurationDays: number;
  bestFor: string;
}

export const AD_STUDIO_OBJECTIVES: AdStudioObjectiveMeta[] = [
  {
    id: 'brand_awareness',
    legacyObjective: 'brand_awareness',
    label: 'Brand Awareness',
    shortDesc: 'Introduce your brand to new prospects and strengthen recall across feeds and stories.',
    metaEquivalent: 'Meta ODAX: Awareness (Ad Recall Lift)',
    xEquivalent: 'X Objective: Reach / Brand Awareness',
    availabilityNote: 'Available on Facebook, Instagram, and X Ads Manager.',
    recommendedDurationDays: 30,
    bestFor: 'New businesses, category positioning, and top-of-funnel familiarity'
  },
  {
    id: 'reach',
    legacyObjective: 'brand_awareness',
    label: 'Reach',
    shortDesc: 'Show your ad to the maximum number of people in your target location within budget.',
    metaEquivalent: 'Meta ODAX: Awareness (Maximize Reach / Frequency)',
    xEquivalent: 'X Objective: Reach',
    availabilityNote: 'Direct Reach optimization supported on Meta and X Ads Manager.',
    recommendedDurationDays: 14,
    bestFor: 'Local promotions, grand openings, and time-sensitive announcements'
  },
  {
    id: 'website_traffic',
    legacyObjective: 'website_traffic',
    label: 'Website Traffic',
    shortDesc: 'Send high-intent prospects directly to your website, landing page, article, or store.',
    metaEquivalent: 'Meta ODAX: Traffic (Link Clicks / Landing Page Views)',
    xEquivalent: 'X Objective: Website Traffic (Website Clicks)',
    availabilityNote: 'Available across Facebook, Instagram, and X Website Cards.',
    recommendedDurationDays: 21,
    bestFor: 'Content amplification, service pages, and landing page visits'
  },
  {
    id: 'engagement',
    legacyObjective: 'customer_engagement',
    label: 'Engagement',
    shortDesc: 'Spark likes, comments, shares, replies, saves, and profile interactions on key posts.',
    metaEquivalent: 'Meta ODAX: Engagement (Post Engagement / Messages / Video Views)',
    xEquivalent: 'X Objective: Engagements (Likes, Reposts, Replies)',
    availabilityNote: 'Ideal for testing creative hooks and building social proof before scaling.',
    recommendedDurationDays: 14,
    bestFor: 'Organic-feeling social proof, community dialogue, and creator content'
  },
  {
    id: 'lead_generation',
    legacyObjective: 'lead_generation',
    label: 'Lead Generation',
    shortDesc: 'Capture qualified emails, phone numbers, and consultation requests via forms or landing pages.',
    metaEquivalent: 'Meta ODAX: Leads (Instant Forms, Website Leads, Messenger)',
    xEquivalent: 'X Objective: Website Conversions / Lead Landing Page Traffic',
    availabilityNote: 'Meta includes native Instant Forms; on X Ads route traffic to a dedicated conversion landing page.',
    recommendedDurationDays: 30,
    bestFor: 'B2B services, coaching, agencies, real estate, and high-ticket sales'
  },
  {
    id: 'sales_conversions',
    legacyObjective: 'product_sales',
    label: 'Sales & Conversions',
    shortDesc: 'Drive purchases, signups, checkouts, and measurable conversion actions on your website.',
    metaEquivalent: 'Meta ODAX: Sales (Website Conversions / Catalog Sales)',
    xEquivalent: 'X Objective: Sales / Website Conversions (requires X Pixel)',
    availabilityNote: 'Requires Meta Pixel / Conversions API on Meta and X Pixel on X for conversion event optimization.',
    recommendedDurationDays: 30,
    bestFor: 'E-commerce stores, SaaS trials, digital products, and direct checkout'
  },
  {
    id: 'app_promotion',
    legacyObjective: 'product_sales',
    label: 'App Promotion',
    shortDesc: 'Encourage mobile app installs and in-app signups across iOS and Android placements.',
    metaEquivalent: 'Meta ODAX: App Promotion (App Installs / App Events)',
    xEquivalent: 'X Objective: App Installs / App Re-engagements',
    availabilityNote: 'Requires connecting your App Store / Google Play listing inside Meta or X Ads Manager.',
    recommendedDurationDays: 30,
    bestFor: 'Mobile apps, SaaS companion apps, and consumer utilities'
  },
  {
    id: 'product_service_launch',
    legacyObjective: 'product_launch',
    label: 'Product or Service Launch',
    shortDesc: 'Orchestrate teaser, launch day, and urgency phases for a new product, offer, or cohort.',
    metaEquivalent: 'Meta ODAX: Traffic / Leads / Sales (mapped by launch phase)',
    xEquivalent: 'X Objective: Website Traffic / Reach / Product Launch Buzz',
    availabilityNote: 'Uses Traffic or Sales objective in Ads Manager depending on whether you collect waitlist leads or checkout directly.',
    recommendedDurationDays: 14,
    bestFor: 'New product drops, SaaS releases, course cohorts, and seasonal collections'
  }
];

export const AD_COPY_ANGLES: {
  id: AdCopyAngleId;
  label: string;
  summary: string;
}[] = [
  { id: 'problem_solution', label: 'Problem-Solution', summary: 'Name the everyday friction clearly and introduce your offer as the direct fix.' },
  { id: 'benefit_driven', label: 'Benefit-Driven', summary: 'Lead with tangible outcomes, time saved, and practical customer value.' },
  { id: 'emotional_appeal', label: 'Emotional Appeal', summary: 'Connect with relief, confidence, aspiration, or pride of ownership.' },
  { id: 'social_proof', label: 'Social Proof', summary: 'Highlight real customer feedback, adoption signals, or community trust without fabricated metrics.' },
  { id: 'promotional_offer', label: 'Promotional Offer', summary: 'Spotlight limited-time savings, bundles, bonuses, or risk-free trials.' },
  { id: 'product_focused', label: 'Product-Focused', summary: 'Zoom in on standout craft, features, ingredients, or workflow speed.' },
  { id: 'storytelling', label: 'Storytelling', summary: 'Walk prospects through a quick relatable before-and-after narrative.' }
];

export const CURRENCY_OPTIONS: {
  code: 'NGN' | 'USD' | 'GBP' | 'EUR' | 'CAD' | 'AUD';
  symbol: string;
  label: string;
  sampleDaily: number;
  platformMinNote: string;
}[] = [
  {
    code: 'USD',
    symbol: '$',
    label: 'USD ($) — US Dollar',
    sampleDaily: 25,
    platformMinNote: 'Meta typically requires at least $1–$5/day depending on optimization event; X Ads varies by bid.'
  },
  {
    code: 'NGN',
    symbol: '₦',
    label: 'NGN (₦) — Nigerian Naira',
    sampleDaily: 15000,
    platformMinNote: 'Meta enforces currency-equivalent daily minimums in your Ads Manager billing currency; verify exact minimum in billing settings.'
  },
  {
    code: 'GBP',
    symbol: '£',
    label: 'GBP (£) — British Pound',
    sampleDaily: 20,
    platformMinNote: 'Meta typically requires at least £1–£5/day depending on conversion optimization event.'
  },
  {
    code: 'EUR',
    symbol: '€',
    label: 'EUR (€) — Euro',
    sampleDaily: 25,
    platformMinNote: 'Meta typically requires at least €1–€5/day depending on conversion optimization event.'
  },
  {
    code: 'CAD',
    symbol: 'C$',
    label: 'CAD (C$) — Canadian Dollar',
    sampleDaily: 30,
    platformMinNote: 'Check Ads Manager billing currency minimum prior to publishing ad sets.'
  },
  {
    code: 'AUD',
    symbol: 'A$',
    label: 'AUD (A$) — Australian Dollar',
    sampleDaily: 35,
    platformMinNote: 'Check Ads Manager billing currency minimum prior to publishing ad sets.'
  }
];

export function formatCurrencyValue(amount: number, currency: string): string {
  const found = CURRENCY_OPTIONS.find((c) => c.code === currency);
  const symbol = found?.symbol || '$';
  return `${symbol}${Number(amount || 0).toLocaleString()}`;
}

export const BUILTIN_CAMPAIGN_TEMPLATES: CampaignTemplateDefinition[] = [
  {
    id: 'tpl_product_launch',
    name: 'Product Launch Sprint',
    category: 'Launch',
    description: 'High-momentum 14-day multi-platform launch combining teaser awareness, announcement cards, and offer urgency.',
    objective: 'product_service_launch',
    recommendedPlatforms: ['facebook', 'instagram', 'x'],
    defaultAngle: 'First-look launch access with early adopter bonus and clear product differentiation.',
    defaultDurationDays: 14,
    audienceHints: ['Early adopters', 'Industry enthusiasts', 'Warm website visitors'],
    copyAngles: ['product_focused', 'promotional_offer', 'storytelling'],
    creativeTip: 'Pair clean product spotlight visuals on Feed (1:1 / 4:5) with vertical founder demo hooks on IG Stories (9:16).'
  },
  {
    id: 'tpl_new_business',
    name: 'New Business Promotion',
    category: 'Growth Foundation',
    description: 'Introduce a new company or brand to local or niche buyers with trust-building clarity and clear first step.',
    objective: 'brand_awareness',
    recommendedPlatforms: ['facebook', 'instagram'],
    defaultAngle: 'Who we help, the exact gap we solve, and an inviting introductory offer.',
    defaultDurationDays: 30,
    audienceHints: ['Local city/region buyers', 'Category interest groups', 'New customer demographics'],
    copyAngles: ['storytelling', 'benefit_driven', 'social_proof'],
    creativeTip: 'Feature your logo clearly, use warm brand photography, and keep the CTA low-friction ("Learn More").'
  },
  {
    id: 'tpl_brand_awareness',
    name: 'Brand Awareness & Authority',
    category: 'Awareness',
    description: 'Expand cold audience recognition with memorable visual hooks and clear category positioning.',
    objective: 'brand_awareness',
    recommendedPlatforms: ['instagram', 'facebook', 'x'],
    defaultAngle: 'Memorable brand point of view paired with crisp value positioning.',
    defaultDurationDays: 30,
    audienceHints: ['Broad category interests', 'Thought-leadership followers', 'Lookalike prospects'],
    copyAngles: ['emotional_appeal', 'storytelling', 'benefit_driven'],
    creativeTip: 'Use bold typography overlays (max 20% canvas clutter) and thumb-stopping Reels/Stories framing.'
  },
  {
    id: 'tpl_lead_generation',
    name: 'Lead Generation Engine',
    category: 'Leads',
    description: 'Capture qualified prospect details using a high-value lead magnet, audit, checklist, or consultation.',
    objective: 'lead_generation',
    recommendedPlatforms: ['facebook', 'instagram'],
    defaultAngle: 'Specific problem solved fast when prospects claim your free resource or book a discovery session.',
    defaultDurationDays: 30,
    audienceHints: ['Decision makers', 'Problem-aware buyers', 'Retargeting visitors'],
    copyAngles: ['problem_solution', 'benefit_driven', 'social_proof'],
    creativeTip: 'Keep creative and landing page headline in exact 1:1 message match to maximize opt-in conversion.'
  },
  {
    id: 'tpl_website_traffic',
    name: 'Website Traffic Amplifier',
    category: 'Traffic',
    description: 'Drive consistent qualified clicks from social feeds and X timelines straight to your key landing page.',
    objective: 'website_traffic',
    recommendedPlatforms: ['facebook', 'instagram', 'x'],
    defaultAngle: 'Curiosity-driven value preview inviting visitors to explore full details on your website.',
    defaultDurationDays: 21,
    audienceHints: ['High-intent topic interests', 'Keyword & conversation audiences (X)', 'Active researchers'],
    copyAngles: ['benefit_driven', 'problem_solution', 'product_focused'],
    creativeTip: 'Use 16:9 / 1.91:1 Link Cards on X & Facebook alongside 4:5 Feed cards on Instagram.'
  },
  {
    id: 'tpl_sales_promotion',
    name: 'Sales Promotion & Flash Offer',
    category: 'Promotions',
    description: 'Short, disciplined conversion push built around a transparent promo code, bundle, or limited-window bonus.',
    objective: 'sales_conversions',
    recommendedPlatforms: ['facebook', 'instagram', 'x'],
    defaultAngle: 'Clear savings or bonus value with concrete offer terms and deadline.',
    defaultDurationDays: 10,
    audienceHints: ['Warm site visitors', 'Past engagers', 'High-intent shoppers'],
    copyAngles: ['promotional_offer', 'benefit_driven', 'social_proof'],
    creativeTip: 'Display the offer badge prominently on the visual card without cluttering the product area.'
  },
  {
    id: 'tpl_seasonal_promo',
    name: 'Seasonal Campaign Playbook',
    category: 'Seasonal',
    description: 'Capitalize on holiday, quarter-end, or seasonal buying spikes with timely creative hooks and deadline pacing.',
    objective: 'sales_conversions',
    recommendedPlatforms: ['facebook', 'instagram'],
    defaultAngle: 'Timely seasonal relevance connecting your offer to the customer’s immediate calendar moment.',
    defaultDurationDays: 14,
    audienceHints: ['Gift & seasonal buyers', 'Previous customers', 'Local/regional audiences'],
    copyAngles: ['promotional_offer', 'emotional_appeal', 'product_focused'],
    creativeTip: 'Refresh headlines for early-bird week 1 vs final-hours week 2 to avoid ad fatigue.'
  },
  {
    id: 'tpl_ecommerce_ads',
    name: 'E-commerce Store Conversion',
    category: 'E-commerce',
    description: 'Showcase flagship products with crisp benefit proof, lifestyle context, and frictionless shop links.',
    objective: 'sales_conversions',
    recommendedPlatforms: ['instagram', 'facebook'],
    defaultAngle: 'Tangible product craftsmanship, real use-case benefit, and clear shipping/guarantee confidence.',
    defaultDurationDays: 30,
    audienceHints: ['Online shoppers', 'Category & lifestyle interests', 'Cart/site retargeting'],
    copyAngles: ['product_focused', 'social_proof', 'promotional_offer'],
    creativeTip: 'Prioritize 4:5 Instagram Feed and 9:16 Stories product close-ups with crisp contrast scrims.'
  },
  {
    id: 'tpl_service_business',
    name: 'Service Business Client Acquisition',
    category: 'Services',
    description: 'Attract local or B2B clients for agencies, clinics, consultants, salons, home services, or coaching.',
    objective: 'lead_generation',
    recommendedPlatforms: ['facebook', 'instagram', 'x'],
    defaultAngle: 'Trusted expertise, clear service scope, local credibility, and direct booking CTA.',
    defaultDurationDays: 30,
    audienceHints: ['Local geo-radius buyers', 'Business owners & managers', 'High-intent service seekers'],
    copyAngles: ['problem_solution', 'social_proof', 'benefit_driven'],
    creativeTip: 'Include city/region relevance in the eyebrow and keep the booking CTA crystal clear.'
  },
  {
    id: 'tpl_event_promotion',
    name: 'Event & Workshop Promotion',
    category: 'Events',
    description: 'Fill seats for webinars, live workshops, pop-ups, conferences, or community launches with clear date urgency.',
    objective: 'engagement',
    recommendedPlatforms: ['facebook', 'instagram', 'x'],
    defaultAngle: 'Exact date/time, key attendee takeaways, speaker/host credibility, and seat registration.',
    defaultDurationDays: 14,
    audienceHints: ['Community members', 'Topic learners', 'Local city attendees'],
    copyAngles: ['benefit_driven', 'emotional_appeal', 'promotional_offer'],
    creativeTip: 'Put the event title, host name, and "Reserve Seat" CTA clearly in the preview safe zone.'
  }
];
