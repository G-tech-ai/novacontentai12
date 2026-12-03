export type WebinarStatus =
  | 'draft'
  | 'published'
  | 'scheduled'
  | 'live'
  | 'completed'
  | 'cancelled';

export type WebinarFormat = 'live' | 'automated' | 'evergreen' | 'on_demand';

export type WebinarPlatform = 'zoom' | 'google_meet' | 'microsoft_teams' | 'custom';

export type WebinarAttendanceStatus =
  | 'registered'
  | 'attended'
  | 'did_not_attend'
  | 'watched_recording'
  | 'converted';

export type WebinarTag =
  | 'Webinar Registrant'
  | 'Webinar Attendee'
  | 'Webinar No-show'
  | 'Webinar Engaged'
  | 'Webinar Lead'
  | 'Webinar Customer';

export interface WebinarBrandColors {
  primary: string;
  secondary: string;
  accent: string;
  headingFont: string;
  bodyFont: string;
}

export interface WebinarStrategy {
  businessPrompt: string;
  webinarTitle: string;
  webinarSubtitle: string;
  webinarObjective: string;
  idealAudience: string;
  painPoints: string[];
  mainPromise: string;
  learningOutcomes: string[];
  agenda: { time: string; topic: string; description: string }[];
  presentationOutline: string[];
  recommendedDurationMinutes: number;
  marketingStrategy: string;
  registrationPageCopy: string;
  promotionalHeadlines: string[];
  socialPromoPosts: string[];
  emailInvitationCopy: string;
  recommendedSalesOffer: string;
  approved: boolean;
}

export interface WebinarPlatformConfig {
  platform: WebinarPlatform;
  meetingId: string;
  accessUrl: string;
  passcode?: string;
  hostName: string;
  hostEmail?: string;
  joinInstructions: string;
  webhookSecret?: string;
}

export interface WebinarRegistrationPageConfig {
  badgeText: string;
  heroTitle: string;
  heroHeadline: string;
  heroDescription: string;
  heroCtaText: string;
  heroImageUrl?: string;
  learnSectionTitle: string;
  learningOutcomes: string[];
  problemsAddressed: string[];
  presenterName: string;
  presenterTitle: string;
  presenterImageUrl?: string;
  presenterBio: string;
  presenterExpertise: string[];
  faqItems: { question: string; answer: string }[];
  socialProofEnabled: boolean;
  socialProofNote?: string;
  socialProofItems: { quote: string; author: string; role?: string }[];
  privacyNote: string;
  finalCtaHeadline: string;
  finalCtaButtonText: string;
  visibleSections: {
    whatYouWillLearn: boolean;
    details: boolean;
    presenter: boolean;
    faq: boolean;
    socialProof: boolean;
    finalCta: boolean;
  };
}

export interface WebinarFormField {
  id: string;
  name: string;
  label: string;
  type: 'text' | 'email' | 'tel' | 'textarea' | 'select';
  placeholder?: string;
  required: boolean;
  options?: string[];
}

export interface WebinarFormConfig {
  title: string;
  subtitle?: string;
  submitButtonText: string;
  requireConsent: boolean;
  consentLabel: string;
  fields: WebinarFormField[];
}

export interface WebinarConfirmationPageConfig {
  successHeadline: string;
  successSubheadline: string;
  joinButtonText: string;
  joinInstructions: string;
  calendarNote: string;
  showCountdown: boolean;
  showSocialShare: boolean;
  additionalResourcesTitle: string;
  additionalResources: { title: string; url: string; description?: string }[];
}

export interface WebinarReplayConfig {
  enabled: boolean;
  isPreRecordedNotice: string;
  recordingUrl: string;
  replayHeadline: string;
  replayDescription: string;
  requireRegistrationForReplay: boolean;
  evergreenMode: boolean;
  replayCtaText: string;
}

export type WebinarOfferDestinationType =
  | 'product_sales'
  | 'pricing'
  | 'subscription'
  | 'checkout'
  | 'consultation_booking'
  | 'service_enquiry'
  | 'external_link'
  | 'custom_cta';

export interface WebinarSalesOfferConfig {
  destinationType: WebinarOfferDestinationType;
  offerHeadline: string;
  offerDescription: string;
  productOrServiceName: string;
  priceDisplay: string;
  numericPrice: number;
  currency: string;
  bonuses: string[];
  ctaText: string;
  offerUrl: string;
  availabilityNote: string;
  showOnConfirmation: boolean;
  showOnReplay: boolean;
}

export interface WebinarPresentationSection {
  id: string;
  sectionType:
    | 'introduction'
    | 'welcome'
    | 'presenter_intro'
    | 'audience_problem'
    | 'main_content'
    | 'step_by_step'
    | 'practical_examples'
    | 'case_studies'
    | 'key_takeaways'
    | 'qa'
    | 'product_intro'
    | 'sales_offer'
    | 'closing';
  label: string;
  title: string;
  slideHeadline: string;
  bulletPoints: string[];
  teachingScript: string;
  presenterNotes: string;
  durationMin: number;
}

export interface WebinarPresentation {
  id: string;
  webinarId: string;
  userId: string;
  title: string;
  sections: WebinarPresentationSection[];
  createdAt: string;
  updatedAt: string;
}

export interface WebinarEmailStep {
  id: string;
  key: 'immediate' | '24h_before' | '1h_before' | '15m_before' | 'starting_now';
  label: string;
  timingLabel: string;
  offsetMinutesBefore: number;
  subject: string;
  senderName: string;
  body: string;
  ctaText: string;
  enabled: boolean;
}

export type FollowUpGroupKey =
  | 'group_a_attended'
  | 'group_b_no_show'
  | 'group_c_attended_not_converted'
  | 'group_d_converted';

export interface WebinarFollowUpGroup {
  id: string;
  groupKey: FollowUpGroupKey;
  title: string;
  segmentDescription: string;
  delayHoursAfterEnd: number;
  subject: string;
  body: string;
  ctaText: string;
  stopSalesSequence: boolean;
  enabled: boolean;
}

export type WebinarAutomationTrigger =
  | 'new_registration'
  | 'registration_confirmed'
  | 'reminder_due'
  | 'webinar_started'
  | 'attendance_recorded'
  | 'webinar_completed'
  | 'recording_available'
  | 'followup_due'
  | 'lead_converted';

export type WebinarAutomationAction =
  | 'send_confirmation_email'
  | 'send_reminder_email'
  | 'add_crm_contact'
  | 'add_contact_tag'
  | 'update_lead_status'
  | 'send_followup_email'
  | 'wait_delay'
  | 'send_notification'
  | 'trigger_workflow'
  | 'send_webhook'
  | 'update_contact_info';

export interface WebinarAutomationRule {
  id: string;
  name: string;
  trigger: WebinarAutomationTrigger;
  action: WebinarAutomationAction;
  actionDetail: string;
  webhookUrl?: string;
  enabled: boolean;
  executionsCount: number;
  lastRunAt?: string;
}

export interface WebinarFunnel {
  id: string;
  userId: string;
  templateId?: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  targetAudience: string;
  presenterName: string;
  status: WebinarStatus;
  format: WebinarFormat;
  scheduledAt: string;
  timezone: string;
  durationMinutes: number;
  businessName: string;
  brandColors: WebinarBrandColors;
  platformConfig: WebinarPlatformConfig;
  strategy: WebinarStrategy;
  registrationPage: WebinarRegistrationPageConfig;
  registrationForm: WebinarFormConfig;
  confirmationPage: WebinarConfirmationPageConfig;
  replayPage: WebinarReplayConfig;
  salesOffer: WebinarSalesOfferConfig;
  reminderEmails: WebinarEmailStep[];
  followUpGroups: WebinarFollowUpGroup[];
  automations: WebinarAutomationRule[];
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WebinarRegistration {
  id: string;
  webinarId: string;
  userId: string;
  firstName: string;
  lastName?: string;
  email: string;
  phone?: string;
  company?: string;
  timezone: string;
  customAnswers?: Record<string, string>;
  trafficSource: string;
  utmSource: string;
  utmMedium?: string;
  utmCampaign?: string;
  attendanceStatus: WebinarAttendanceStatus;
  attendanceDurationMin?: number;
  joinedAt?: string;
  leftAt?: string;
  engagementStatus: 'registered' | 'reminder_sent' | 'joined' | 'replayed' | 'engaged' | 'converted';
  leadStatus: 'new' | 'nurturing' | 'qualified' | 'converted';
  leadTags: WebinarTag[];
  followUpStatus: string;
  conversionValue: number;
  remindersSent: string[];
  unsubscribed: boolean;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WebinarConversionEvent {
  id: string;
  webinarId: string;
  userId: string;
  registrationId?: string;
  registrantEmail?: string;
  eventType: 'sale' | 'booking' | 'enquiry' | 'cta_click';
  verifiedPurchase: boolean;
  offerName: string;
  amount: number;
  currency: string;
  utmSource?: string;
  recordedBy: 'visitor' | 'owner';
  createdAt: string;
}

export type WebinarAnalyticsEventType =
  | 'registration_page_view'
  | 'form_start'
  | 'registration_submit'
  | 'confirmation_view'
  | 'add_to_calendar'
  | 'join_click'
  | 'replay_view'
  | 'offer_cta_click'
  | 'email_sent'
  | 'conversion';

export interface WebinarAnalyticsEvent {
  id: string;
  webinarId: string;
  userId: string;
  registrationId?: string;
  eventType: WebinarAnalyticsEventType;
  pageSlug: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  createdAt: string;
}

export interface WebinarAnalyticsSummary {
  uniqueVisitors: number;
  formStarts: number;
  totalRegistrations: number;
  confirmedRegistrations: number;
  verifiedAttendees: number | null;
  noShowCount: number | null;
  attendanceDataRecorded: boolean;
  attendanceRate: number | null;
  noShowRate: number | null;
  registrationConversionRate: number | null;
  salesConversionRate: number | null;
  averageWatchDurationMin: number | null;
  replayViews: number;
  emailsSent: number;
  ctaClicks: number;
  leadsGenerated: number;
  qualifiedLeads: number;
  confirmedSales: number;
  revenueGenerated: number;
  sourceBreakdown: Array<{
    source: string;
    visitors: number;
    registrations: number;
    attended: number;
    conversions: number;
    revenue: number;
  }>;
}

export interface PublicWebinar {
  id: string;
  webinarId: string;
  userId: string;
  slug: string;
  status: WebinarStatus;
  businessName: string;
  title: string;
  description: string;
  category: string;
  presenterName: string;
  format: WebinarFormat;
  scheduledAt: string;
  timezone: string;
  durationMinutes: number;
  brandColors: WebinarBrandColors;
  registrationPage: WebinarRegistrationPageConfig;
  registrationForm: WebinarFormConfig;
  confirmationPage: WebinarConfirmationPageConfig;
  replayPage: WebinarReplayConfig;
  salesOffer: WebinarSalesOfferConfig;
  platformPublic: {
    platform: WebinarPlatform;
    hasAccessUrl: boolean;
    joinInstructions: string;
  };
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WebinarBundle {
  webinar: WebinarFunnel;
  presentation: WebinarPresentation;
  registrations: WebinarRegistration[];
  conversions: WebinarConversionEvent[];
  analyticsEvents: WebinarAnalyticsEvent[];
  analyticsSummary: WebinarAnalyticsSummary;
}

export interface WebinarTemplate {
  id: string;
  name: string;
  category: string;
  badge: string;
  format: WebinarFormat;
  description: string;
  durationMinutes: number;
  suggestedCta: string;
  offerDestination: WebinarOfferDestinationType;
  defaultOfferPrice: number;
}
