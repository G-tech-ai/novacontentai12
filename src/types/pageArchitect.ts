export type ViewportMode = 'desktop' | 'tablet' | 'mobile';

export type SectionType =
  | 'navbar'
  | 'hero'
  | 'showcase'
  | 'amenities'
  | 'testimonials'
  | 'faq'
  | 'cta'
  | 'footer'
  | 'optin_form'
  | 'checkout_form'
  | 'upsell_offer'
  | 'webinar_registration'
  | 'webinar_confirmation'
  | 'webinar_replay'
  | 'product_offer';

export type FunnelBlueprintPresetId =
  | 'conversion_5step'
  | 'saas_trial'
  | 'lead_magnet'
  | 'high_ticket_booking'
  | 'webinar_masterclass'
  | 'webinar_saas_demo'
  | 'product_flagship_sales'
  | 'webinar_coaching_program'
  | 'product_vsl_drop'
  | 'lead_diagnostic_scorecard'
  | 'tripwire_bundle_bridge'
  | 'challenge_sprint_funnel'
  | 'b2b_case_study_booking'
  | 'newsletter_playbook_monetizer';

export type PaymentProviderMode =
  | 'internal'
  | 'custom_url'
  | 'paystack'
  | 'paypal'
  | 'paystack_and_paypal';

export interface FunnelDestinationConfig {
  primaryProvider: PaymentProviderMode;
  destinationUrl?: string;
  paystackUrl?: string;
  paypalUrl?: string;
  openInNewTab?: boolean;
}

export type PageDesignStyleId =
  | 'obsidian_bento'
  | 'editorial_luxury'
  | 'swiss_precision'
  | 'warm_organic'
  | 'direct_response_vsl'
  | 'kinetic_showcase';

export interface FunnelStep {
  id: string;
  name: string;
  slug: string;
  type:
    | 'landing'
    | 'optin'
    | 'checkout'
    | 'upsell'
    | 'thank_you'
    | 'webinar_registration'
    | 'webinar_confirmation'
    | 'webinar_replay'
    | 'product_sales';
  goal: string;
  summary: string;
  plannedSections: SectionType[];
  isPrimary?: boolean;
  conversionRate?: string;
  avgTime?: string;
  leads?: number;
  generatedAt?: string;
  seoTitle?: string;
  seoDescription?: string;
  ga4Id?: string;
  metaPixelId?: string;
  renderEngine?: 'blocks' | 'prompt_studio';
  designStyleId?: PageDesignStyleId;
  customPrompt?: string;
  customHtml?: string;
  studioSummary?: string;
  studioHistory?: Array<{ instruction: string; timestamp: string }>;
}

export interface SectionItem {
  title: string;
  description: string;
  icon?: string;
  badge?: string;
  price?: string;
}

export type SectionAnimationType =
  | 'none'
  | 'fade-in'
  | 'fade-up'
  | 'fade-down'
  | 'slide-left'
  | 'slide-right'
  | 'zoom-in'
  | 'float-subtle';

export type ButtonAnimationType = 'none' | 'lift' | 'scale' | 'glow' | 'pulse';

export interface BrandIdentityAssetItem {
  id: string;
  label: string;
  slot: 'logo' | 'hero' | 'feature' | 'lifestyle' | 'custom';
  url: string;
  ratio?: string;
}

export interface BrandIdentityAssetsBundle {
  logoUrl?: string;
  heroUrl: string;
  featureUrl: string;
  lifestyleUrl: string;
  gallery: BrandIdentityAssetItem[];
}

export interface SectionData {
  id: string;
  type: SectionType;
  name: string;
  locked: boolean;
  visible: boolean;
  layoutVariant?: 'centered' | 'split';
  badge?: string;
  headline?: string;
  subheadline?: string;
  primaryCtaText?: string;
  primaryCtaHref?: string;
  primaryCtaNewTab?: boolean;
  secondaryCtaText?: string;
  secondaryCtaHref?: string;
  secondaryCtaNewTab?: boolean;
  logoUrl?: string;
  imageUrl?: string;
  spacingY?: number;
  bgColor?: string;
  surfaceColor?: string;
  textColor?: string;
  mutedTextColor?: string;
  accentColor?: string;
  accentTextColor?: string;
  bgImageUrl?: string;
  bgOverlayOpacity?: number;
  textAlign?: 'left' | 'center' | 'right';
  headingSize?: 'sm' | 'md' | 'lg' | 'xl';
  fontFamily?: string;
  animation?: SectionAnimationType;
  animationDuration?: number;
  animationDelay?: number;
  buttonAnimation?: ButtonAnimationType;
  navLinks?: string[];
  guaranteeText?: string;
  formNameLabel?: string;
  formEmailLabel?: string;
  footerLinks?: string[];
  visualTag?: string;
  proofMetric?: string;
  // Payment & External Destination Routing
  paymentProvider?: PaymentProviderMode;
  destinationUrl?: string;
  paystackUrl?: string;
  paypalUrl?: string;
  // Webinar & Product Offer Metadata
  presenterName?: string;
  presenterTitle?: string;
  eventDateText?: string;
  eventTimeText?: string;
  durationText?: string;
  videoUrl?: string;
  replayExpiresText?: string;
  calendarNote?: string;
  meetingAccessUrl?: string;
  compareAtPrice?: string;
  items?: SectionItem[];
}

export interface CreativeDirectorContext {
  projectId: string;
  businessName: string;
  industryNiche: string;
  tagline: string;
  targetAudience: string;
  coreOffer: string;
  valueProposition: string;
  positioning: string;
  painPoints: string[];
  differentiators: string[];
  pricePoint: string;
  brandTone: string;
  primaryCta: string;
  guarantee: string;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    text: string;
  };
  brandAssets: BrandIdentityAssetsBundle;
  cofounderDecisions: string[];
  hasFoundationData: boolean;
  hasCofounderData: boolean;
  contextFingerprint: string;
}

export interface PageArchitectProjectState {
  projectId: string;
  presetId?: FunnelBlueprintPresetId;
  templateId?: FunnelBlueprintPresetId;
  mapApproved: boolean;
  approvedAt?: string;
  webhookUrl?: string;
  destinationLinks?: FunnelDestinationConfig;
  funnelPages: FunnelStep[];
  pageSectionsMap: Record<string, SectionData[]>;
  activePageId: string;
}
