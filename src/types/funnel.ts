export type FunnelStatus = 'draft' | 'published' | 'archived';
export type FunnelPageLayoutVariant =
  | 'split_hero_form'
  | 'diagnostic_scorecard'
  | 'saas_spotlight'
  | 'workshop_minimal'
  | 'vip_luxury_concierge';
export type FunnelStageType =
  | 'traffic'
  | 'landing_page'
  | 'lead_magnet'
  | 'lead_form'
  | 'thank_you_page'
  | 'nurturing_automation'
  | 'conversion_analytics';

export interface FunnelBrandColors {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  text: string;
}

export interface TrafficChannelPlan {
  channel: string;
  role: string;
  targetAudienceSegment: string;
  adHook: string;
  primaryCta: string;
  estimatedCpl?: string;
}

export interface TrafficStrategy {
  idealCustomerProfile: string;
  corePainPoint: string;
  desiredOutcome: string;
  positioningHook: string;
  channels: TrafficChannelPlan[];
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
}

export interface Funnel {
  id: string;
  userId: string;
  name: string;
  slug: string;
  templateId?: string;
  status: FunnelStatus;
  businessName: string;
  industry?: string;
  targetAudience?: string;
  coreOffer?: string;
  pricePoint?: string;
  brandColors: FunnelBrandColors;
  trafficStrategy: TrafficStrategy;
  utmDefaults?: {
    source: string;
    medium: string;
    campaign: string;
  };
  customDomain?: string;
  subdomainSlug?: string;
  publishedSiteId?: string;
  currentStage: number;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FunnelStageRecord {
  id: string;
  funnelId: string;
  userId: string;
  stageType: FunnelStageType | string;
  title: string;
  order: number;
  status: 'pending' | 'configured' | 'live';
  summary?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LandingPageSection {
  id: string;
  title: string;
  subtitle?: string;
  items: string[];
}

export interface LandingPageConfig {
  layoutVariant?: FunnelPageLayoutVariant;
  badgeText: string;
  headline: string;
  subheadline: string;
  heroCtaText: string;
  heroImageUrl?: string;
  bulletBenefits: string[];
  painPointsTitle: string;
  painPoints: string[];
  trustSignals: string[];
  faqItems: { question: string; answer: string }[];
  testimonialQuote?: string;
  testimonialAuthor?: string;
  footerText: string;
}

export interface ThankYouPageConfig {
  badgeText: string;
  headline: string;
  subheadline: string;
  deliveryInstructions: string;
  downloadButtonText: string;
  nextStepTitle: string;
  nextStepDescription: string;
  nextStepOfferName: string;
  nextStepPrice: number;
  nextStepCtaText: string;
  nextStepUrl: string;
  videoOrBookingNote?: string;
}

export interface LandingPageRecord {
  id: string;
  funnelId: string;
  userId: string;
  pageType: 'landing' | 'thank_you';
  slug: string;
  status: 'draft' | 'published';
  config: LandingPageConfig | ThankYouPageConfig;
  createdAt: string;
  updatedAt: string;
}

export interface LeadMagnetChapter {
  title: string;
  summary: string;
  actionSteps: string[];
}

export interface LeadMagnet {
  id: string;
  funnelId: string;
  userId: string;
  title: string;
  subtitle?: string;
  format: string;
  deliveryMethod: 'hosted_workbook' | 'external_url';
  externalUrl?: string;
  content: {
    overview: string;
    keyTakeaways: string[];
    chapters: LeadMagnetChapter[];
    checklistItems: string[];
  };
  createdAt: string;
  updatedAt: string;
}

export interface LeadFormField {
  id: string;
  name: string;
  label: string;
  type: 'text' | 'email' | 'tel' | 'textarea' | 'select';
  placeholder?: string;
  required: boolean;
  options?: string[];
}

export interface LeadForm {
  id: string;
  funnelId: string;
  userId: string;
  title: string;
  subtitle?: string;
  submitButtonText: string;
  privacyNote?: string;
  requireConsent: boolean;
  consentLabel?: string;
  redirectToThankYou: boolean;
  fields: LeadFormField[];
  createdAt: string;
  updatedAt: string;
}

export interface PublicFunnel {
  id: string;
  funnelId: string;
  userId: string;
  slug: string;
  status: 'published' | 'unpublished';
  businessName: string;
  landingPage: LandingPageConfig & {
    brandColors: FunnelBrandColors;
  };
  thankYouPage: ThankYouPageConfig;
  formConfig: {
    id: string;
    title: string;
    subtitle?: string;
    submitButtonText: string;
    privacyNote?: string;
    requireConsent: boolean;
    consentLabel?: string;
    redirectToThankYou: boolean;
    fields: LeadFormField[];
  };
  leadMagnetSummary: {
    id: string;
    title: string;
    subtitle?: string;
    format: string;
    deliveryMethod: 'hosted_workbook' | 'external_url';
    externalUrl?: string;
  };
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FormSubmission {
  id: string;
  funnelId: string;
  formId: string;
  userId: string;
  leadId: string;
  firstName: string;
  lastName?: string;
  email: string;
  phone?: string;
  company?: string;
  answers?: Record<string, string>;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  createdAt: string;
}

export type FunnelLeadStage = 'new' | 'nurturing' | 'qualified' | 'converted' | 'lost';

export interface FunnelLead {
  id: string;
  funnelId: string;
  userId: string;
  submissionId?: string;
  firstName: string;
  lastName?: string;
  email: string;
  phone?: string;
  company?: string;
  source?: string;
  utmSource?: string;
  utmCampaign?: string;
  stage: FunnelLeadStage;
  leadMagnetDelivered: boolean;
  welcomeEmailStatus: string;
  currentSequenceStep: number;
  conversionValue: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface EmailSequenceStep {
  id: string;
  dayOffset: number;
  subject: string;
  previewText: string;
  body: string;
  ctaText: string;
  ctaUrl: string;
  enabled: boolean;
}

export interface EmailSequence {
  id: string;
  funnelId: string;
  userId: string;
  name: string;
  status: 'active' | 'paused';
  steps: EmailSequenceStep[];
  createdAt: string;
  updatedAt: string;
}

export interface AutomationConfig {
  id: string;
  funnelId: string;
  userId: string;
  name: string;
  trigger: string;
  action: string;
  enabled: boolean;
  executionsCount: number;
  lastRunAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConversionEvent {
  id: string;
  funnelId: string;
  userId: string;
  leadId?: string;
  leadEmail?: string;
  eventType: 'sale' | 'booking' | 'upsell';
  offerName: string;
  amount: number;
  currency: string;
  utmSource?: string;
  recordedBy: 'visitor' | 'owner';
  createdAt: string;
}

export type AnalyticsEventType =
  | 'page_view'
  | 'form_start'
  | 'form_submit'
  | 'lead_magnet_download'
  | 'thank_you_view'
  | 'cta_click'
  | 'email_sent'
  | 'conversion';

export interface AnalyticsEvent {
  id: string;
  funnelId: string;
  userId: string;
  leadId?: string;
  eventType: AnalyticsEventType;
  pageSlug: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  createdAt: string;
}

export interface FunnelAnalyticsSummary {
  pageViews: number;
  formStarts: number;
  formSubmissions: number;
  leadMagnetDownloads: number;
  thankYouViews: number;
  ctaClicks: number;
  emailsSent: number;
  conversions: number;
  totalRevenue: number;
  optInRate: number;
  conversionRate: number;
  revenuePerVisitor: number;
  sourceBreakdown: Array<{
    source: string;
    visits: number;
    leads: number;
    conversions: number;
    revenue: number;
  }>;
}

export interface EmailProviderStatus {
  configured: boolean;
  provider: 'resend' | 'smtp_env' | 'smtp_user' | 'gmail_oauth' | 'unconfigured';
  fromEmail: string;
  fromName: string;
  missingRequirements: string[];
  smtpHost?: string;
  smtpPort?: number;
}

export interface EmailDispatchLogItem {
  id: string;
  funnelId?: string;
  leadId?: string;
  to: string;
  subject: string;
  provider: string;
  status: 'sent' | 'failed' | 'unconfigured';
  messageId?: string;
  error?: string;
  dispatchedAt: string;
}

export interface FunnelBundle {
  funnel: Funnel;
  stages: FunnelStageRecord[];
  landingPage: LandingPageRecord;
  thankYouPage: LandingPageRecord;
  leadMagnet: LeadMagnet;
  leadForm: LeadForm;
  emailSequence: EmailSequence;
  automations: AutomationConfig[];
  leads: FunnelLead[];
  submissions: FormSubmission[];
  conversions: ConversionEvent[];
  analyticsEvents: AnalyticsEvent[];
  analyticsSummary: FunnelAnalyticsSummary;
  dispatchLogs?: EmailDispatchLogItem[];
}

export interface FunnelTemplate {
  id: string;
  name: string;
  category: string;
  badge: string;
  layoutVariant: FunnelPageLayoutVariant;
  description: string;
  idealFor: string;
  leadMagnetFormat: string;
  primaryCta: string;
  offerPrice: number;
}
