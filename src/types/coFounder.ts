export type StageNumber = 1 | 2 | 3 | 4 | 5 | 6 | 'ready' | 'launched';

export interface ExtractedFacts {
  userProvidedFacts: string[];
  aiInferred: string[];
  aiRecommendations: string[];
  userApprovedModifications: string[];
}

export interface FoundationCardData {
  businessOverview: {
    name: string;
    tagline: string;
    industry: string;
    elevatorPitch: string;
    model: string;
  };
  targetMarket: {
    personaName: string;
    demographics: string;
    painPoints: string[];
    coreDesire: string;
  };
  valueProposition: {
    coreUvp: string;
    primaryDifferentiators: string[];
    guarantee: string;
  };
  brandPersonality: {
    tone: string;
    colors: {
      primary: string;
      secondary: string;
      accent: string;
      background: string;
      text: string;
    };
    typography: {
      headingFont: string;
      bodyFont: string;
    };
  };
  revenueModel: {
    pricingTiers: { name: string; price: string; features: string[] }[];
    estimatedPrice: string;
    monetizationStream: string;
  };
  launchStrategy: {
    primaryChannels: string[];
    tactics: string[];
    roadmapDays: string;
  };
  confidenceScore: number;
  approved?: boolean;
}

export interface AutonomousDeliverable {
  id: string;
  key: 
    | 'brand_identity'
    | 'website_structure'
    | 'funnel_strategy'
    | 'copywriting_assets'
    | 'nova_design_creatives'
    | 'campaign_strategy'
    | 'lead_magnet'
    | 'crm_pipeline'
    | 'business_automation';
  title: string;
  description: string;
  moduleTab: string;
  moduleLabel: string;
  status: 'pending' | 'generating' | 'completed' | 'awaiting_approval' | 'failed';
  generatedPreview?: string;
  updatedAt?: string;
}

export interface CoFounderMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  stage?: StageNumber;
  extractedFacts?: ExtractedFacts;
  foundationCard?: FoundationCardData;
  deliverables?: AutonomousDeliverable[];
  suggestedChips?: string[];
  actionTrigger?: {
    type: 'open_module' | 'edit_foundation' | 'export_code';
    tab?: string;
    label?: string;
    payload?: any;
  };
}

export interface ConversationSession {
  id: string;
  projectId: string;
  projectName: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  currentStage: StageNumber;
  messages: CoFounderMessage[];
  facts: ExtractedFacts;
  foundationCard?: FoundationCardData;
  deliverables?: AutonomousDeliverable[];
}

export interface BusinessProject {
  id: string;
  name: string;
  industry: string;
  tagline?: string;
  currentStage: StageNumber;
  completedDeliverablesCount: number;
  createdAt: string;
  updatedAt: string;
  blueprint?: any;
}
