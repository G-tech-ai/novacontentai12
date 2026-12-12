import type { AdStyleType } from '../services/adCreativeService';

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
  styleType?: AdStyleType;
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

export type AdPlatformId = 'facebook' | 'instagram' | 'x';

export type AdStudioObjectiveId =
  | 'brand_awareness'
  | 'reach'
  | 'website_traffic'
  | 'engagement'
  | 'lead_generation'
  | 'sales_conversions'
  | 'app_promotion'
  | 'product_service_launch';

export type CampaignStudioStatus =
  | 'draft'
  | 'generating'
  | 'ready_for_review'
  | 'ready_for_launch'
  | 'completed'
  | 'archived';

export type AdCopyAngleId =
  | 'problem_solution'
  | 'benefit_driven'
  | 'emotional_appeal'
  | 'social_proof'
  | 'promotional_offer'
  | 'product_focused'
  | 'storytelling';

export interface CampaignBusinessInfo {
  businessName: string;
  industry: string;
  productService: string;
  offerValueProp: string;
  campaignAngle: string;
  targetAudienceSummary: string;
  targetGeography: string;
  websiteUrl: string;
  primaryCta: string;
  promoCodeOrOffer: string;
  brandTone: string;
  brandColors: {
    primary: string;
    secondary: string;
    accent?: string;
  };
  brandLogoUrl?: string;
  additionalNotes: string;
}

export interface CampaignAiStrategy10 {
  recommendedApproach: string;
  objectiveExplanation: string;
  recommendedPlatformsAndPlacements: string;
  funnelAndMessagingDirection: string;
  targetAudienceStrategy: string;
  creativeStrategy: string;
  adCopyStrategy: string;
  budgetAndTestingStrategy: string;
  optimizationAndLaunchTips: string;
  recommendedKeyMetrics: string[];
  beginnerNotes?: string;
  generatedAt?: string;
}

export interface CampaignAudienceTargeting {
  mode: 'ai' | 'manual';
  countries: string[];
  statesOrRegions: string[];
  citiesOrLocalAreas: string[];
  ageMin: number;
  ageMax: number;
  gender: 'all' | 'female' | 'male' | 'not_restricted';
  languages: string[];
  interests: string[];
  behaviors: string[];
  retargetingSuggestions: string[];
  platformAudienceTips: {
    meta?: string;
    x?: string;
  };
  specialAdCategory: 'none' | 'housing' | 'employment' | 'credit' | 'social_political';
  policyComplianceNotes: string[];
}

export interface CampaignPlatformSplit {
  platform: AdPlatformId;
  percentage: number;
  dailyEquivalent: number;
  rationale: string;
}

export interface CampaignBudgetSchedule {
  budgetType: 'daily' | 'lifetime';
  amount: number;
  currency: 'NGN' | 'USD' | 'GBP' | 'EUR' | 'CAD' | 'AUD';
  startDate: string;
  endDate: string;
  durationDays: number;
  platformAllocation: CampaignPlatformSplit[];
  testingBudgetRecommendation: string;
  recommendedPhases: {
    phase: string;
    days: string;
    objective: string;
  }[];
  minimumSpendDisclaimer: string;
}

export interface PlatformAdCopyVariation {
  id: string;
  platform: AdPlatformId;
  angle: AdCopyAngleId;
  angleLabel: string;
  headline: string;
  primaryText: string;
  linkDescription?: string;
  cta: string;
  hashtags: string[];
  policyCheckNote?: string;
  isFavorite?: boolean;
  updatedAt?: string;
}

export interface VideoAdScript {
  id: string;
  platform: AdPlatformId;
  title: string;
  durationSeconds: number;
  hook0to3s: string;
  body3to15s: string;
  offerCta15to30s: string;
  visualShots: string[];
  onScreenText: string[];
  productionGuidance: string;
}

export interface CampaignAdCreativeItem {
  id: string;
  platform: AdPlatformId;
  placement: string;
  aspectRatio: '1:1' | '4:5' | '9:16' | '1.91:1' | '16:9';
  styleType: AdStyleType;
  title: string;
  eyebrow: string;
  badge: string;
  headline: string;
  subheadline: string;
  ctaText: string;
  bgImage: string;
  scrimDarkness: number;
  includeBrandLogo: boolean;
  customUploaded?: boolean;
  aiGeneratedImage?: boolean;
  palette: {
    primary: string;
    accent: string;
    bg: string;
    text: string;
  };
  notes?: string;
  createdAt: string;
}

export interface CampaignQualityAudit {
  readinessScore: number;
  readinessLabel: string;
  strengths: string[];
  warnings: string[];
  policyComplianceFlags: string[];
  improvementActions: {
    section: string;
    recommendation: string;
  }[];
  auditedAt: string;
}

export interface LaunchGuideStep {
  stepNumber: number;
  title: string;
  level: 'Campaign' | 'Ad Set / Ad Group' | 'Ad / Creative' | 'Pre-Launch';
  instructions: string[];
  fieldValues?: { label: string; value: string }[];
}

export interface ManualLaunchGuide {
  generatedAt: string;
  overviewNote: string;
  metaAdsManagerSteps: LaunchGuideStep[];
  xAdsManagerSteps: LaunchGuideStep[];
  preLaunchChecklist: string[];
}

export interface CampaignStudioData {
  platforms: AdPlatformId[];
  adObjective: AdStudioObjectiveId;
  businessInfo: CampaignBusinessInfo;
  aiStrategy: CampaignAiStrategy10;
  targeting: CampaignAudienceTargeting;
  budget: CampaignBudgetSchedule;
  adCopies: PlatformAdCopyVariation[];
  videoScripts: VideoAdScript[];
  adCreatives: CampaignAdCreativeItem[];
  audit?: CampaignQualityAudit;
  launchGuide?: ManualLaunchGuide;
  lastAutosavedAt?: string;
}

export interface CampaignTemplateDefinition {
  id: string;
  userId?: string;
  name: string;
  category: string;
  description: string;
  objective: AdStudioObjectiveId;
  recommendedPlatforms: AdPlatformId[];
  defaultAngle: string;
  defaultDurationDays: number;
  audienceHints: string[];
  copyAngles: AdCopyAngleId[];
  creativeTip: string;
  isCustom?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CampaignCalendarEntry {
  id: string;
  userId: string;
  campaignId?: string;
  campaignName?: string;
  title: string;
  date: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  entryType: 'campaign_run' | 'prep_task' | 'creative_deadline' | 'launch_milestone';
  platforms: AdPlatformId[];
  completed: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignAssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  suggestedPatch?: {
    section: 'businessInfo' | 'aiStrategy' | 'targeting' | 'budget' | 'adCopy';
    summary: string;
    updates: Record<string, any>;
  };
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
  currentStage: number; // 1 to 10 (1..8 legacy pipeline, 1..10 wizard)
  status:
    | 'draft'
    | 'in_progress'
    | 'ready'
    | 'active'
    | 'paused'
    | 'archived'
    | 'generating'
    | 'ready_for_review'
    | 'ready_for_launch'
    | 'completed';
  studioStatus?: CampaignStudioStatus;
  wizardStep?: number;
  platforms?: AdPlatformId[];
  templateId?: string;
  startDate?: string;
  endDate?: string;
  completedStages: number[];
  brief: CampaignBrief;
  strategy: CampaignStrategy;
  copySuite: CampaignCopySuite;
  creativeBriefs: VisualCreativeBrief[];
  creatives: ProductionCreative[];
  destinationConfig?: CampaignDestinationConfig;
  studioData?: CampaignStudioData;
  createdAt: string;
  updatedAt: string;
}
