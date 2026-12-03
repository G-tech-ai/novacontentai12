export type CampaignObjective =
  | 'lead_generation'
  | 'product_sales'
  | 'service_bookings'
  | 'brand_awareness'
  | 'website_traffic'
  | 'webinar_registration'
  | 'waitlist_acquisition'
  | 'product_launch'
  | 'customer_engagement';

export interface CampaignObjectiveOption {
  id: CampaignObjective;
  label: string;
  tagline: string;
  recommendedDuration: string;
  primaryMetric: string;
}

export const CAMPAIGN_OBJECTIVES: CampaignObjectiveOption[] = [
  {
    id: 'lead_generation',
    label: 'Lead Generation',
    tagline: 'Capture high-intent B2B contact info and email subscribers with high-value magnets.',
    recommendedDuration: '30 Days',
    primaryMetric: 'Cost per Qualified Lead (CPL)'
  },
  {
    id: 'product_sales',
    label: 'Product Sales',
    tagline: 'Drive direct e-commerce and digital product conversions with urgent offer stacks.',
    recommendedDuration: '14 - 30 Days',
    primaryMetric: 'Return on Ad Spend (ROAS)'
  },
  {
    id: 'service_bookings',
    label: 'Service Bookings',
    tagline: 'Book high-ticket consultation calls, audits, and discovery sessions with qualified buyers.',
    recommendedDuration: '30 Days',
    primaryMetric: 'Cost per Booked Call'
  },
  {
    id: 'brand_awareness',
    label: 'Brand Awareness',
    tagline: 'Establish category authority and brand recall with multi-format thought leadership.',
    recommendedDuration: '60 Days',
    primaryMetric: 'Reach & Video Completion Rate'
  },
  {
    id: 'website_traffic',
    label: 'Website Traffic',
    tagline: 'Channel targeted high-intent prospects directly to your flagship landing pages.',
    recommendedDuration: '30 Days',
    primaryMetric: 'Click-Through Rate (CTR)'
  },
  {
    id: 'webinar_registration',
    label: 'Webinar Registration',
    tagline: 'Fill your authority masterclass or live demo with qualified prospective clients.',
    recommendedDuration: '14 Days Pre-event',
    primaryMetric: 'Registration Rate & Show-Up Rate'
  },
  {
    id: 'waitlist_acquisition',
    label: 'Waitlist Acquisition',
    tagline: 'Build viral pre-launch anticipation and validate demand before opening public checkout.',
    recommendedDuration: '21 Days',
    primaryMetric: 'Viral Referral Rate & Waitlist Size'
  },
  {
    id: 'product_launch',
    label: 'Product Launch',
    tagline: 'Coordinated multi-phase launch sequence with hype, opening day, and deadline urgency.',
    recommendedDuration: '7 - 14 Days',
    primaryMetric: 'Gross Launch Revenue'
  },
  {
    id: 'customer_engagement',
    label: 'Customer Engagement',
    tagline: 'Activate existing users, foster community dialogue, and drive repeat product usage.',
    recommendedDuration: 'Ongoing Evergreen',
    primaryMetric: 'Engagement Rate & Repeat Purchase'
  }
];

export interface WebinarCampaignSettings {
  webinarTitle: string;
  broadcastType: string;
  eventDate: string;
  eventTime: string;
  eventTz: string;
  streamUrl: string;
  hostName: string;
  hostTitle: string;
  vipIncentive: string;
  outcomes: string[];
}

export interface CampaignBrief {
  campaignName: string;
  objective: CampaignObjective;
  funnelFramework?: string;
  businessName?: string;
  industry?: string;
  brandColors?: {
    primary: string;
    secondary: string;
  };
  headingFont?: string;
  bodyFont?: string;
  coreValueProp?: string;
  brandVoice?: string;
  productService: string;
  targetAudience: string;
  mainProblem: string;
  offer: string;
  campaignMessage: string;
  marketingChannels: string[];
  duration: string;
  desiredAction: string;
  webinarSettings?: WebinarCampaignSettings;
}

export interface CampaignStrategy {
  positioning: string;
  coreMessage: string;
  audienceSegmentation: {
    cold: string;
    warm: string;
    hot: string;
  };
  customerJourney: {
    stage: string;
    channel: string;
    action: string;
  }[];
  marketingChannels: {
    channel: string;
    role: string;
    budgetPercent: number;
  }[];
  phases: {
    phase: number;
    name: string;
    duration: string;
    focus: string;
    deliverables: string[];
  }[];
  distributionStrategy: string;
  conversionStrategy: string;
  measurementRecommendations: {
    kpi: string;
    target: string;
    description: string;
  }[];
}

export interface CopyItem {
  id: string;
  title?: string;
  text: string;
  subtext?: string;
  category?: string;
  utmContent?: string;
  approved?: boolean;
}

export interface EmailCopyItem {
  id: string;
  step: string;
  subject: string;
  body: string;
  approved?: boolean;
}

export interface SocialCaptionItem {
  id: string;
  platform: string;
  text: string;
  hashtags: string[];
  approved?: boolean;
}

export interface GoogleSearchAdSuite {
  headlines: string[];
  descriptions: string[];
}

export interface CampaignCopySuite {
  adHeadlines: CopyItem[];
  primaryAdTexts: CopyItem[];
  googleSearchAds?: GoogleSearchAdSuite;
  socialCaptions: SocialCaptionItem[];
  emailSubjectLines: CopyItem[];
  emailMarketingCopy: EmailCopyItem[];
  landingPageHeadlines: CopyItem[];
  productDescriptions: CopyItem[];
  callsToAction: CopyItem[];
  promotionalMessages: CopyItem[];
}

export interface VisualCreativeBrief {
  id: string;
  conceptName: string;
  visualDirection: string;
  headline: string;
  supportingCopy: string;
  cta: string;
  imageRequirements: string;
  platform: string;
  recommendedDimensions: string;
  brandRequirements: string;
  aspectRatio: '1:1' | '9:16' | '1.91:1' | '16:9' | '4:5';
  photoCategory?: 'saas' | 'agency' | 'ecommerce' | 'real_estate' | 'coaching';
  utmContent?: string;
  approved?: boolean;
}

export interface ProductionCreative {
  id: string;
  briefId: string;
  aspectRatio: '1:1' | '9:16' | '1.91:1' | '16:9' | '4:5' | '2:3';
  styleType?:
    | 'full_bleed'
    | 'split_editorial'
    | 'minimal_authority'
    | 'metric_proof_card'
    | 'testimonial_spotlight';
  eyebrow?: string;
  title: string;
  badge: string;
  headline: string;
  subheadline: string;
  proofPoints?: string[];
  ctaText: string;
  bgImage: string;
  scrimDarkness?: number;
  photoCategory?: 'saas' | 'agency' | 'ecommerce' | 'real_estate' | 'coaching';
  utmContent?: string;
  primaryAdText?: string;
  palette: {
    primary: string;
    accent: string;
    bg: string;
    text: string;
  };
  approved?: boolean;
}

export interface CampaignDestinationConfig {
  mode: 'page_architect' | 'lead_gen_funnel';
  selectedPageStepId?: string;
  messageMatchSyncedAt?: string;
  matchedHeadline?: string;
  matchedCta?: string;
  leadGenFunnelId?: string;
  publishedUrl?: string;
}

export interface Campaign {
  id: string;
  userId: string;
  projectId?: string;
  name: string;
  objective: CampaignObjective;
  funnelFramework?: string;
  funnelId?: string;
  publishedSiteId?: string;
  subdomainSlug?: string;
  customDomain?: string;
  utmSlug?: string;
  currentStage: number; // 1 to 8
  status: 'draft' | 'in_progress' | 'ready' | 'active' | 'paused' | 'archived';
  completedStages: number[];
  brief: CampaignBrief;
  strategy: CampaignStrategy;
  copySuite: CampaignCopySuite;
  creativeBriefs: VisualCreativeBrief[];
  creatives: ProductionCreative[];
  destinationConfig?: CampaignDestinationConfig;
  createdAt: string;
  updatedAt: string;
}
