export interface BusinessProfile {
  id?: string;
  businessName: string;
  businessDescription?: string;
  industry: string;
  businessType: string;
  customBusinessType?: string;
  developmentStage?: 'Idea / Pre-launch' | 'Early Stage' | 'Growing / Scaling' | 'Established';
  location?: string;
  websiteUrl?: string;
  phone?: string;
  email?: string;
  tagline?: string;
  productsAndServices?: string[];
  preferredTone: string;
  targetAudience: string;
  primaryMarket: string;
  businessGoals?: {
    primaryObjective?: string;
    revenueGoal?: string;
    marketingChannels?: string[];
    acquisitionStrategy?: string;
    challenges?: string[];
  };
  foundationData?: {
    icp?: string;
    painPoints?: string[];
    uvp?: string;
    competitiveAdvantage?: string;
    brandPersonality?: string;
    marketPositioning?: string;
  };
  // Data Accuracy: Strict separation between user-provided data and AI suggestions
  userProvidedData?: Record<string, any>;
  aiRecommendations?: Record<string, any>;
  userApprovedModifications?: Record<string, any>;
  onboardingCompleted?: boolean;
  onboardingStep?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface BrandColor {
  id: string;
  label: string;
  hex: string;
}

export interface BusinessBlueprint {
  id?: string;
  businessName: string;
  businessDescription?: string;
  niche: string;
  businessType?: string;
  targetAudience: string;
  coreOffer: string;
  pricePoint?: string;
  differentiators?: string[];
  painPoints?: string[];
  keyBenefits?: string[];
  competitiveAdvantage?: string;
  brandColors?: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    text: string;
  };
  brandTone?: string;
  primaryCta?: string;
  valueProposition?: string;
  guarantee?: string;
  proofPoints?: string[];
  developmentStage?: string;
  revenueGoal?: string;
  marketingChannels?: string[];
  contactInfo?: {
    websiteUrl?: string;
    phone?: string;
    email?: string;
  };
  brandTokens?: {
    colors?: {
      primary?: string;
      secondary?: string;
      accent?: string;
      background?: string;
      text?: string;
    };
    [key: string]: any;
  };
  // Data Accuracy flags
  userProvidedData?: Record<string, any>;
  aiRecommendations?: Record<string, any>;
  userApprovedModifications?: Record<string, any>;
  onboardingCompleted?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

