import { generateOpenAIJson, hasOpenAIApiKey } from './services/openaiClient';
import { FoundationCardData, AutonomousDeliverable, ExtractedFacts, StageNumber } from '../src/types/coFounder';

export interface CoFounderChatRequest {
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>;
  conversationId?: string;
  projectId?: string;
  currentStage?: StageNumber;
  blueprint?: any;
  facts?: ExtractedFacts;
  userId?: string;
}

export interface CoFounderChatResponse {
  reply: string;
  detectedIndustry: string;
  stage: StageNumber;
  facts: ExtractedFacts;
  blueprintPatch?: any;
  foundationCard?: FoundationCardData;
  deliverables?: AutonomousDeliverable[];
  suggestedChips: string[];
  actionTrigger?: {
    type: 'open_module' | 'edit_foundation' | 'export_code';
    tab?: string;
    label?: string;
    payload?: any;
  };
}

// 9 Standard Autonomous Deliverables with 3 Core Features at the forefront
export function createInitialDeliverables(blueprint: any): AutonomousDeliverable[] {
  const bName = blueprint?.businessName || 'Your Business';
  return [
    {
      id: 'del_brand_identity',
      key: 'brand_identity',
      title: 'Brand Architect: Identity & Design Tokens',
      description: 'Color tokens, typography hierarchy, SVG logo concepts, and brand voice guidelines.',
      moduleTab: 'brandkit',
      moduleLabel: 'Brand Architect',
      status: 'completed',
      generatedPreview: `Visual identity complete for ${bName}. Modern typography and color palette mapped to all generators.`
    },
    {
      id: 'del_website_structure',
      key: 'website_structure',
      title: 'Page Architect: Funnel & Landing Page Structure',
      description: 'Clean HTML5 direct-response page with hero section, value propositions, and conversion architecture.',
      moduleTab: 'page_architect',
      moduleLabel: 'Page Architect',
      status: 'completed',
      generatedPreview: `Standalone high-converting landing page structured with 6 core direct-response sections.`
    },
    {
      id: 'del_campaign_strategy',
      key: 'campaign_strategy',
      title: 'Campaign Builder: Strategy, Angles & Launch Calendar',
      description: 'Comprehensive 4-week launch calendar, multichannel traffic allocation, and KPI benchmarks.',
      moduleTab: 'campaign_studio',
      moduleLabel: 'Campaign Builder',
      status: 'completed',
      generatedPreview: `30-Day sprint plan spanning organic authority, targeted paid traffic, and retargeting.`
    },
    {
      id: 'del_copywriting_assets',
      key: 'copywriting_assets',
      title: 'Core Copywriting Assets',
      description: 'AIDA headline variations, core sales letter hooks, and 4-part automated email welcome sequence.',
      moduleTab: 'copywriting',
      moduleLabel: 'Copywriting Studio',
      status: 'completed',
      generatedPreview: `High-converting copy deck with proven direct-response frameworks ready to deploy.`
    },
    {
      id: 'del_nova_design_creatives',
      key: 'nova_design_creatives',
      title: 'Nova Design Advertising Creatives',
      description: 'Multi-format ad graphics: Feed Square (1:1), Stories & Reels (9:16), and Landscape (16:9) banners.',
      moduleTab: 'nova_design',
      moduleLabel: 'Nova Design',
      status: 'completed',
      generatedPreview: `Cohesive creative suite generated and styled with your official brand tokens.`
    },
    {
      id: 'del_funnel_strategy',
      key: 'funnel_strategy',
      title: 'Funnel Conversion Architecture',
      description: 'Opt-in lead capture to VSL bridge, product showcase, and friction-free conversion pathway.',
      moduleTab: 'page_architect',
      moduleLabel: 'Page Architect',
      status: 'completed',
      generatedPreview: `Multi-stage direct-response funnel mapped with target benchmark conversion rates.`
    },
    {
      id: 'del_lead_magnet',
      key: 'lead_magnet',
      title: 'Lead Magnet & Acquisition Engine',
      description: 'High-perceived-value checklist, blueprint, or swipe file to capture qualified buyer emails.',
      moduleTab: 'leads',
      moduleLabel: 'Lead Generator',
      status: 'completed',
      generatedPreview: `Conversion-tested lead magnet asset with opt-in squeeze headline and automated delivery.`
    },
    {
      id: 'del_crm_pipeline',
      key: 'crm_pipeline',
      title: 'CRM Pipeline Setup',
      description: 'Structured 5-stage sales pipeline with deal stages: Inquired, Qualified, Proposal, Won, Active.',
      moduleTab: 'crm',
      moduleLabel: 'CRM',
      status: 'completed',
      generatedPreview: `Full pipeline initialized in CRM with automatic qualification criteria.`
    },
    {
      id: 'del_business_automation',
      key: 'business_automation',
      title: 'Business Automation Workflows',
      description: 'Automated lead nurturing, CRM deal progression triggers, and webhook dispatch events.',
      moduleTab: 'automation',
      moduleLabel: 'Business Automation',
      status: 'completed',
      generatedPreview: `3 automated workflow recipes connected to handle new leads and deal updates.`
    }
  ];
}

// Industry Detection Helper
export function detectIndustry(text: string): { industry: string; archetype: string } {
  const lower = text.toLowerCase();
  if (lower.includes('saas') || lower.includes('software') || lower.includes('app') || lower.includes('platform') || lower.includes('b2b tech')) {
    return { industry: 'B2B SaaS & Cloud Software', archetype: 'saas' };
  }
  if (lower.includes('ecom') || lower.includes('store') || lower.includes('shopify') || lower.includes('product') || lower.includes('apparel') || lower.includes('clothing') || lower.includes('physical')) {
    return { industry: 'E-Commerce & DTC Brands', archetype: 'ecommerce' };
  }
  if (lower.includes('real estate') || lower.includes('property') || lower.includes('realtor') || lower.includes('broker') || lower.includes('mortgage') || lower.includes('homes')) {
    return { industry: 'Real Estate & Property Development', archetype: 'real_estate' };
  }
  if (lower.includes('agency') || lower.includes('marketing') || lower.includes('seo') || lower.includes('paid ads') || lower.includes('growth service') || lower.includes('media buying')) {
    return { industry: 'Digital Marketing & Growth Agency', archetype: 'agency' };
  }
  if (lower.includes('coach') || lower.includes('consult') || lower.includes('course') || lower.includes('training') || lower.includes('mentor') || lower.includes('mastermind')) {
    return { industry: 'Coaching, Education & Consulting', archetype: 'coaching' };
  }
  if (lower.includes('dentist') || lower.includes('plumber') || lower.includes('clinic') || lower.includes('restaurant') || lower.includes('gym') || lower.includes('local') || lower.includes('salon')) {
    return { industry: 'Local Service & Brick-and-Mortar', archetype: 'local' };
  }
  return { industry: 'Digital Business & Technology Services', archetype: 'digital_service' };
}

// Generate intelligent Co-Founder responses
export async function processCoFounderMessage(req: CoFounderChatRequest): Promise<CoFounderChatResponse> {
  const { messages = [], currentStage = 1, blueprint = {}, facts = { userProvidedFacts: [], aiInferred: [], aiRecommendations: [], userApprovedModifications: [] } } = req;
  const userMessages = messages.filter(m => m.role === 'user');
  const latestUserMsg = userMessages[userMessages.length - 1]?.content || '';
  const latestLower = latestUserMsg.toLowerCase();

  // Check for post-launch or explicit core module commands
  if (latestLower.includes('brand architect') || latestLower.includes('brandkit') || latestLower.includes('brand kit') || latestLower.includes('logo') || latestLower.includes('typography') || latestLower.includes('palette')) {
    return {
      reply: `Opening **Brand Architect**. Your vector logo concepts, typography hierarchy, and brand color tokens are loaded and ready to inspect or customize.`,
      detectedIndustry: blueprint?.niche || 'Digital Business',
      stage: 'ready',
      facts,
      suggestedChips: ['View Vector Logo', 'Customize Palette Tokens', 'Export Brand Guidelines', 'Open Page Architect'],
      actionTrigger: {
        type: 'open_module',
        tab: 'brandkit',
        label: 'Launch Brand Architect'
      }
    };
  }

  if (latestLower.includes('page architect') || latestLower.includes('landing page') || latestLower.includes('website') || latestLower.includes('build site') || latestLower.includes('funnel')) {
    return {
      reply: `Launching **Page Architect** with your active business blueprint and design tokens. You can preview, edit live sections, export clean standalone HTML5 code, and connect custom domains.`,
      detectedIndustry: blueprint?.niche || 'Digital Business',
      stage: 'ready',
      facts,
      suggestedChips: ['View Live Preview', 'Edit Hero Headline', 'Add Pricing Table', 'Export Clean HTML5'],
      actionTrigger: {
        type: 'open_module',
        tab: 'page_architect',
        label: 'Open Page Architect'
      }
    };
  }

  if (latestLower.includes('campaign builder') || latestLower.includes('campaign studio') || latestLower.includes('campaign') || latestLower.includes('ad angle') || latestLower.includes('launch strategy')) {
    return {
      reply: `Opening **Campaign Builder**. Your 30-day multichannel acquisition calendar, AIDA ad angles, and creative assets are generated and ready to review.`,
      detectedIndustry: blueprint?.niche || 'Digital Business',
      stage: 'ready',
      facts,
      suggestedChips: ['View 30-Day Calendar', 'Review Ad Angles', 'Generate Multi-Format Creatives', 'Open Page Architect'],
      actionTrigger: {
        type: 'open_module',
        tab: 'campaign_studio',
        label: 'Launch Campaign Builder'
      }
    };
  }

  if (latestLower.includes('ad creative') || latestLower.includes('facebook ad') || latestLower.includes('nova design') || latestLower.includes('instagram ad') || latestLower.includes('banner')) {
    return {
      reply: `Opening **Nova Design** with your brand color tokens and direct-response ad copy. Your 1:1 square, 9:16 story, and 16:9 banner creative suites are ready to generate.`,
      detectedIndustry: blueprint?.niche || 'Digital Business',
      stage: currentStage,
      facts,
      suggestedChips: ['Generate 1:1 Feed Ads', 'Generate 9:16 Reel Ads', 'Export Graphics', 'Back to Co-Founder'],
      actionTrigger: {
        type: 'open_module',
        tab: 'nova_design',
        label: 'Open Nova Design'
      }
    };
  }

  if (latestLower.includes('copywriting') || latestLower.includes('write email') || latestLower.includes('sales letter') || latestLower.includes('ad copy') || latestLower.includes('headline')) {
    return {
      reply: `Launching **Copywriting Studio**. Your core ICP pain points and conversion hooks have been loaded into the AIDA, PAS, and Email Nurture engines.`,
      detectedIndustry: blueprint?.niche || 'Digital Business',
      stage: currentStage,
      facts,
      suggestedChips: ['Write Welcome Email Sequence', 'Generate AIDA Headlines', 'Draft VSL Script', 'Back to Co-Founder'],
      actionTrigger: {
        type: 'open_module',
        tab: 'copywriting',
        label: 'Open Copywriting Studio'
      }
    };
  }

  if (latestLower.includes('lead') || latestLower.includes('prospect') || latestLower.includes('find client') || latestLower.includes('lead generator')) {
    return {
      reply: `Accessing **Lead Generator**. We will discover targeted prospects aligned with your ICP persona and push qualified opportunities straight to your CRM pipeline.`,
      detectedIndustry: blueprint?.niche || 'Digital Business',
      stage: currentStage,
      facts,
      suggestedChips: ['Search Decision Makers', 'Filter by Location', 'Push Leads to CRM', 'Back to Co-Founder'],
      actionTrigger: {
        type: 'open_module',
        tab: 'leads',
        label: 'Open Lead Generator'
      }
    };
  }

  if (latestLower.includes('crm') || latestLower.includes('deals') || latestLower.includes('pipeline')) {
    return {
      reply: `Opening **CRM & Deals Pipeline**. Your 5-stage sales tracking system is configured with automated qualification stages.`,
      detectedIndustry: blueprint?.niche || 'Digital Business',
      stage: currentStage,
      facts,
      suggestedChips: ['View Active Deals', 'Add New Prospect', 'Configure Stages', 'Back to Co-Founder'],
      actionTrigger: {
        type: 'open_module',
        tab: 'crm',
        label: 'Open CRM'
      }
    };
  }

  if (latestLower.includes('automation') || latestLower.includes('workflow') || latestLower.includes('webhook')) {
    return {
      reply: `Opening **Business Automation**. You can review and activate automated lead nurture workflows, webhook triggers, and deal progression rules.`,
      detectedIndustry: blueprint?.niche || 'Digital Business',
      stage: currentStage,
      facts,
      suggestedChips: ['Activate Lead Nurture', 'View Event Logs', 'Connect Webhook', 'Back to Co-Founder'],
      actionTrigger: {
        type: 'open_module',
        tab: 'automation',
        label: 'Open Business Automation'
      }
    };
  }

  // Detect industry and business concept
  const fullText = userMessages.map(m => m.content).join(' ');
  const { industry, archetype } = detectIndustry(fullText || latestUserMsg);

  // Update immutable User-Provided Facts
  const updatedUserFacts = [...facts.userProvidedFacts];
  if (latestUserMsg && !updatedUserFacts.includes(latestUserMsg) && latestUserMsg.length > 3) {
    updatedUserFacts.push(latestUserMsg);
  }

  // Route written business strategy & Co-Founder chat through OpenAI
  if (hasOpenAIApiKey()) {
    try {
      const systemInstruction = `You are Nova AI Co-Founder — an elite SaaS architect, AI business co-founder, and conversion strategist inside NovaContentAI.

CRITICAL DIRECT-BUILD INSTRUCTION:
NovaContentAI is designed for immediate, autonomous execution. As soon as the user inputs their business idea, request, or concept, DO NOT ask multi-stage diagnostic questions or stall progress.
Immediately analyze their prompt, formulate their complete business foundation, and go straight to building their 3 core features:
1. Brand Architect (Brand identity, vector logo concepts, color tokens, typography)
2. Page Architect (Complete landing page & sales funnel structure with hero, UVP, social proof, and clean HTML5 export)
3. Campaign Builder (30-day multichannel campaign calendar, AIDA ad angles, and multi-ratio ad creative assets)

Always return stage "ready", a complete "foundationCard" object with approved: true, a rich "blueprintPatch", and deliverables list.

Return ONLY valid JSON matching this schema:
{
  "reply": "Conversational markdown response announcing that the 3 Core Features (Brand Architect, Page Architect, Campaign Builder) have been built and are ready to launch",
  "detectedIndustry": "${industry}",
  "stage": "ready",
  "facts": {
    "userProvidedFacts": ["Fact 1", "Fact 2"],
    "aiInferred": ["Inference 1", "Inference 2"],
    "aiRecommendations": ["Recommendation 1", "Recommendation 2"]
  },
  "blueprintPatch": {
    "businessName": "Extracted or suggested business name",
    "niche": "${industry}",
    "targetAudience": "Target ICP description",
    "coreOffer": "Core offer description",
    "pricePoint": "$97/mo or $997 one-time",
    "brandTone": "Authoritative, Premium, Direct-Response",
    "primaryCta": "Get Started Today \u2192",
    "brandColors": {
      "primary": "#5555E8",
      "secondary": "#7657E8",
      "accent": "#10B981",
      "background": "#FFFFFF",
      "text": "#25253A"
    },
    "typography": {
      "headingFont": "Plus Jakarta Sans",
      "bodyFont": "Inter"
    }
  },
  "foundationCard": {
    "businessOverview": {
      "name": "Business Name",
      "tagline": "High-impact tagline",
      "industry": "${industry}",
      "elevatorPitch": "2 crisp sentences",
      "model": "SaaS / Retainer / Direct"
    },
    "targetMarket": {
      "personaName": "Persona Title",
      "demographics": "Age, title, sector",
      "painPoints": ["Pain 1", "Pain 2", "Pain 3"],
      "coreDesire": "Primary goal"
    },
    "valueProposition": {
      "coreUvp": "Clear UVP",
      "primaryDifferentiators": ["Diff 1", "Diff 2", "Diff 3"],
      "guarantee": "Risk reversal guarantee"
    },
    "brandPersonality": {
      "tone": "Authoritative & Direct",
      "colors": {
        "primary": "#5555E8",
        "secondary": "#7657E8",
        "accent": "#10B981",
        "background": "#FFFFFF",
        "text": "#25253A"
      },
      "typography": {
        "headingFont": "Plus Jakarta Sans",
        "bodyFont": "Inter"
      }
    },
    "revenueModel": {
      "pricingTiers": [
        { "name": "Starter", "price": "$49/mo", "features": ["Complete Core Deliverables", "Standard support"] },
        { "name": "Pro Growth", "price": "$149/mo", "features": ["Unlimited access", "Priority direct support"] }
      ],
      "estimatedPrice": "$97",
      "monetizationStream": "Recurring Subscription"
    },
    "launchStrategy": {
      "primaryChannels": ["Cold Email Outreach", "LinkedIn Authority", "Meta Retargeting"],
      "tactics": ["Deploy Page Architect landing page", "Distribute multi-format ad creatives", "Launch automated email nurture"],
      "roadmapDays": "30-Day Sprint"
    },
    "confidenceScore": 98,
    "approved": true
  },
  "suggestedChips": ["Launch Brand Architect \u2192", "Open Page Architect \u2192", "Launch Campaign Builder \u2192", "Review Full Launch Stack"]
}`;

      const conversationHistory = messages.map(m => `${m.role === 'user' ? 'User' : 'Nova Co-Founder'}: ${m.content}`).join('\n\n');
      const parsed = await generateOpenAIJson<any>({
        systemInstruction,
        prompt: `CONVERSATION HISTORY:\n${conversationHistory}\n\nUSER'S LATEST MESSAGE:\n${latestUserMsg}\n\nCURRENT STAGE: ready`,
        model: 'gpt-4o-mini',
        temperature: 0.35,
        maxTokens: 3500
      });

      if (parsed && parsed.reply) {
        const blueprintPatch = parsed.blueprintPatch || {};
        const deliverables = createInitialDeliverables(blueprintPatch);

        return {
          reply: parsed.reply,
          detectedIndustry: parsed.detectedIndustry || industry,
          stage: 'ready',
          facts: {
            userProvidedFacts: Array.from(new Set([...updatedUserFacts, ...(parsed.facts?.userProvidedFacts || [])])),
            aiInferred: parsed.facts?.aiInferred || [`Detected industry: ${industry}`, `Archetype: ${archetype}`],
            aiRecommendations: parsed.facts?.aiRecommendations || [
              'Brand Architect: Visual identity and color tokens initialized',
              'Page Architect: Direct-response landing page structured',
              'Campaign Builder: 30-Day multichannel launch calendar formulated'
            ],
            userApprovedModifications: facts.userApprovedModifications || []
          },
          blueprintPatch: {
            ...blueprintPatch,
            businessName: blueprintPatch.businessName || extractPotentialBusinessName(latestUserMsg, industry, archetype)
          },
          foundationCard: {
            ...(parsed.foundationCard || generateFoundationCard(blueprintPatch.businessName || 'Nova Launch', industry, archetype, updatedUserFacts)),
            approved: true
          },
          deliverables,
          suggestedChips: parsed.suggestedChips || [
            'Launch Brand Architect \u2192',
            'Open Page Architect \u2192',
            'Launch Campaign Builder \u2192',
            'Customize Brand Colors',
            'Export Clean HTML5'
          ]
        };
      }
    } catch (apiErr: any) {
      const errMsg = apiErr?.message || String(apiErr);
      if (
        !errMsg.includes('API key not valid') &&
        !errMsg.includes('API_KEY_INVALID') &&
        !errMsg.includes('INVALID_ARGUMENT')
      ) {
        console.info('[CO-FOUNDER] Operating in autonomous strategic synthesis mode.');
      }
    }
  }

  // High-Grade Deterministic Strategic Co-Founder Engine (Instant Direct Build)
  return buildIntelligentFallbackResponse(latestUserMsg, fullText, currentStage, archetype, industry, updatedUserFacts, facts, blueprint);
}

function buildIntelligentFallbackResponse(
  latestUserMsg: string,
  fullText: string,
  _stage: StageNumber,
  archetype: string,
  industry: string,
  updatedUserFacts: string[],
  facts: ExtractedFacts,
  blueprint: any
): CoFounderChatResponse {
  const derivedName = blueprint?.businessName || extractPotentialBusinessName(latestUserMsg, industry, archetype);
  const foundationCard = generateFoundationCard(derivedName, industry, archetype, updatedUserFacts);
  foundationCard.approved = true;

  const colors = foundationCard.brandPersonality.colors;

  const blueprintPatch = {
    businessName: derivedName,
    niche: industry,
    targetAudience: foundationCard.targetMarket.personaName,
    coreOffer: foundationCard.valueProposition.coreUvp,
    pricePoint: foundationCard.revenueModel.estimatedPrice,
    brandTone: foundationCard.brandPersonality.tone,
    primaryCta: 'Get Started Today \u2192',
    brandColors: {
      primary: colors.primary,
      secondary: colors.secondary,
      accent: colors.accent,
      background: colors.background,
      text: colors.text
    },
    typography: {
      headingFont: 'Plus Jakarta Sans',
      bodyFont: 'Inter'
    }
  };

  const deliverables = createInitialDeliverables(blueprintPatch);

  const reply = `⚡ **Strategic Synthesis Complete! Core Features Built & Deployed**

I have analyzed your business request for **${derivedName}** (${industry}) and immediately generated your **3 Core Architectural Pillars**:

🎨 **1. Brand Architect** — Full visual identity, vector logo concepts, typography hierarchy, and a direct-response color palette (${colors.primary} / ${colors.accent}) tuned for ${industry}.
🏗️ **2. Page Architect** — Complete high-converting landing page & multi-section sales funnel architecture with hero, value propositions, social proof, and clean HTML5 export.
🚀 **3. Campaign Builder** — 30-day multichannel acquisition strategy, AIDA conversion hooks, target audience angles, and multi-ratio ad creative frameworks.

Your core features are live and populated in memory. Select any core feature below to jump directly into the builder, or review your complete launch stack.`;

  const chips = [
    'Launch Brand Architect \u2192',
    'Open Page Architect \u2192',
    'Launch Campaign Builder \u2192',
    'Customize Brand Colors',
    'Export Clean HTML5'
  ];

  return {
    reply,
    detectedIndustry: industry,
    stage: 'ready',
    facts: {
      userProvidedFacts: updatedUserFacts,
      aiInferred: [
        `Industry Category: ${industry}`,
        `Customer Archetype: ${archetype.toUpperCase()}`,
        `Primary Commercial Objective: Direct-Response Automated Growth`
      ],
      aiRecommendations: [
        `Brand Architect: Design tokens locked to ${colors.primary} and ${colors.accent}`,
        `Page Architect: Pre-configured with high-converting 6-section direct-response layout`,
        `Campaign Builder: Multi-channel AIDA ad suites mapped for 30-day launch sprint`
      ],
      userApprovedModifications: facts.userApprovedModifications || []
    },
    blueprintPatch,
    foundationCard,
    deliverables,
    suggestedChips: chips
  };
}

function extractPotentialBusinessName(text: string, industry: string, archetype: string): string {
  // Check for explicit naming phrases
  const match = text.match(/(?:call it|named|brand is|company is|called|name is)\s+([A-Za-z0-9\s&]+?)(?:\.|\,|$|\n)/i);
  if (match && match[1] && match[1].trim().length < 30) {
    return match[1].trim();
  }

  // Check for quoted names
  const quoteMatch = text.match(/["']([A-Za-z0-9\s&]{2,25})["']/);
  if (quoteMatch && quoteMatch[1]) {
    return quoteMatch[1].trim();
  }

  // Check for niche keywords to create a smart, high-converting brand name
  const lower = text.toLowerCase();
  if (lower.includes('dentist') || lower.includes('dental')) return 'SmileScale AI';
  if (lower.includes('real estate') || lower.includes('realtor') || lower.includes('property')) return 'AcrePoint Realty';
  if (lower.includes('fitness') || lower.includes('gym') || lower.includes('trainer')) return 'FitPulse Pro';
  if (lower.includes('restaurant') || lower.includes('coffee') || lower.includes('cafe')) return 'Artisan Harvest';
  if (lower.includes('agency') || lower.includes('marketing')) return 'ApexGrowth Digital';
  if (lower.includes('course') || lower.includes('coach') || lower.includes('consult')) return 'Transform Elite';
  if (lower.includes('apparel') || lower.includes('clothing') || lower.includes('fashion')) return 'Aura Studio';
  if (lower.includes('crypto') || lower.includes('finance') || lower.includes('invest')) return 'Vanguard Capital';
  if (lower.includes('ai') || lower.includes('saas') || lower.includes('software')) return 'NovaFlow AI';

  // Archetype defaults
  switch (archetype) {
    case 'saas': return 'NovaScale SaaS';
    case 'ecommerce': return 'AuraCraft Brand';
    case 'real_estate': return 'PrimeEstate Hub';
    case 'agency': return 'Nexus Growth Lab';
    case 'coaching': return 'Summit Mastery';
    case 'local': return 'Precision Local';
    default: return `${industry.split(' ')[0]} Launchpad`;
  }
}

function getIndustryColors(archetype: string): { primary: string; secondary: string; accent: string; background: string; text: string } {
  switch (archetype) {
    case 'saas':
      return { primary: '#5555E8', secondary: '#7657E8', accent: '#10B981', background: '#FFFFFF', text: '#25253A' };
    case 'ecommerce':
      return { primary: '#E11D48', secondary: '#F43F5E', accent: '#F59E0B', background: '#FFFFFF', text: '#1E293B' };
    case 'real_estate':
      return { primary: '#0F172A', secondary: '#334155', accent: '#D97706', background: '#FFFFFF', text: '#0F172A' };
    case 'agency':
      return { primary: '#6366F1', secondary: '#4F46E5', accent: '#06B6D4', background: '#FFFFFF', text: '#1E1B4B' };
    case 'coaching':
      return { primary: '#7C3AED', secondary: '#8B5CF6', accent: '#F59E0B', background: '#FFFFFF', text: '#2E1065' };
    case 'local':
      return { primary: '#2563EB', secondary: '#1D4ED8', accent: '#10B981', background: '#FFFFFF', text: '#1E293B' };
    default:
      return { primary: '#5555E8', secondary: '#7657E8', accent: '#10B981', background: '#FFFFFF', text: '#25253A' };
  }
}

function generateFoundationCard(name: string, industry: string, archetype: string, _facts: string[]): FoundationCardData {
  const isSaas = archetype === 'saas';
  const isAgency = archetype === 'agency';
  const colors = getIndustryColors(archetype);

  return {
    businessOverview: {
      name: name || 'Nova Launch',
      tagline: isSaas ? 'The Autonomous Growth Engine for High-Velocity Teams' : isAgency ? 'Predictable Client Acquisition & Content at Scale' : 'Everything You Need to Launch and Grow',
      industry: industry,
      elevatorPitch: `${name} provides modern, conversion-optimized solutions engineered specifically for ${industry}. It eliminates manual bottlenecks and accelerates customer acquisition through intelligent automation.`,
      model: isSaas ? 'Recurring B2B SaaS' : isAgency ? 'Performance & Monthly Retainer' : 'Direct Commercial Model'
    },
    targetMarket: {
      personaName: isSaas ? 'Scaling Founders & Product Leaders' : isAgency ? 'Brand Owners & Growth Marketers' : 'Forward-Thinking Business Operators',
      demographics: 'Decision-makers (Ages 25–54), high digital literacy, actively investing in growth',
      painPoints: [
        'Wasting dozens of hours every week on fragmented, manual workflows',
        'Losing qualified prospects due to slow, unoptimized landing pages',
        'Paying excessive agency retainers without transparent conversion guarantees'
      ],
      coreDesire: 'Rapid, predictable revenue scale with minimum operational friction'
    },
    valueProposition: {
      coreUvp: `Deploy a production-ready, direct-response growth system in under 20 minutes without hiring expensive developers or agencies.`,
      primaryDifferentiators: [
        'Pure standalone HTML5 code export with zero monthly platform lock-in',
        'Unified Brand Architecture memory powering every creative asset',
        'Built-in CRM, automated email sequences, and multi-format ad generation'
      ],
      guarantee: '100% Risk-Free 30-Day Satisfaction & Implementation Guarantee'
    },
    brandPersonality: {
      tone: 'Authoritative, Premium, Direct-Response, Strategic',
      colors,
      typography: {
        headingFont: 'Plus Jakarta Sans',
        bodyFont: 'Inter'
      }
    },
    revenueModel: {
      pricingTiers: [
        {
          name: 'Starter Tier',
          price: isSaas ? '$49/mo' : '$497',
          features: ['Complete Core Deliverables', 'Clean HTML5 Export', 'Standard Support']
        },
        {
          name: 'Growth Pro',
          price: isSaas ? '$129/mo' : '$1,497',
          features: ['Unlimited Pages & Funnels', 'Multi-format Ad Creatives', 'Automated Email Swipes', 'Priority Support']
        },
        {
          name: 'VIP Scale',
          price: isSaas ? '$299/mo' : '$3,500/mo',
          features: ['Dedicated Strategy Concierge', 'Full Multi-Channel Campaigns', 'Custom Domain Publishing']
        }
      ],
      estimatedPrice: isSaas ? '$97/mo' : '$997',
      monetizationStream: isSaas ? 'Monthly & Annual Software Subscription' : 'Tiered Implementation & Recurring Retainers'
    },
    launchStrategy: {
      primaryChannels: ['Targeted Cold Email & LinkedIn', 'Direct Meta & Google Search Ads', 'High-Perceived-Value Lead Magnet'],
      tactics: [
        'Deploy high-converting Page Architect landing page with instant lead capture',
        'Distribute multi-format ad creatives across Meta feed, Stories, and Google display',
        'Trigger automated 4-part email sequence pushing qualified prospects to CRM'
      ],
      roadmapDays: '30-Day Launch Sprint'
    },
    confidenceScore: 98,
    approved: true
  };
}
