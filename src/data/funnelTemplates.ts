import { BusinessBlueprint, BusinessProfile } from '../types/business';
import {
  Funnel,
  FunnelStageRecord,
  LandingPageRecord,
  LeadMagnet,
  LeadForm,
  EmailSequence,
  AutomationConfig,
  FunnelBundle,
  FunnelTemplate,
  LandingPageConfig,
  ThankYouPageConfig
} from '../types/funnel';

import type { FunnelPageLayoutVariant } from '../types/funnel';

export interface FunnelPageLayoutMeta {
  id: FunnelPageLayoutVariant;
  name: string;
  archetype: string;
  description: string;
  bestFor: string;
}

export const FUNNEL_PAGE_LAYOUTS: FunnelPageLayoutMeta[] = [
  {
    id: 'split_hero_form',
    name: 'Authority Split & Elevated Form',
    archetype: 'Editorial Two-Column',
    description: 'High-clarity left narrative, crisp benefit checklist, and an elevated right-side capture card.',
    bestFor: 'Playbooks, B2B guides & agency lead magnets'
  },
  {
    id: 'diagnostic_scorecard',
    name: 'Audit Scorecard & Diagnostic',
    archetype: 'Scorecard Qualification',
    description: 'Structured 3-pillar audit preview strip paired with a numbered bottleneck ledger and audit form.',
    bestFor: 'Audits, calculators & high-intent assessments'
  },
  {
    id: 'saas_spotlight',
    name: 'Dark Obsidian Product Spotlight',
    archetype: 'Dual-Tone SaaS Dock',
    description: 'Full-width obsidian header spotlight above modular 3-column value cards and an integrated opt-in dock.',
    bestFor: 'SaaS toolkits, templates & software launches'
  },
  {
    id: 'workshop_minimal',
    name: 'Workshop Curriculum Frame',
    archetype: 'Single-Column Syllabus',
    description: 'Distraction-free centered workshop masthead, numbered syllabus outline, and high-focus registration card.',
    bestFor: 'Workshops, trainings & companion workbooks'
  },
  {
    id: 'vip_luxury_concierge',
    name: 'Executive VIP Concierge',
    archetype: 'Warm Ivory & Espresso',
    description: 'Warm stone editorial palette, serif executive quote, and a dark concierge dossier capture panel.',
    bestFor: 'VIP guides, local firms & private consultations'
  }
];

export const FUNNEL_TEMPLATES: FunnelTemplate[] = [
  {
    id: 'tpl_b2b_playbook',
    name: 'Authority Playbook & Strategy Call',
    category: 'B2B / Agency / Consulting',
    badge: 'MOST POPULAR',
    layoutVariant: 'split_hero_form',
    description: 'Deliver an executive PDF playbook on your landing page, nurture leads with a 4-email sequence, and book discovery calls on the Thank You page.',
    idealFor: 'Agencies, B2B SaaS, consultants & service founders',
    leadMagnetFormat: 'Interactive Growth Playbook (Printable Workbook)',
    primaryCta: 'Download the Free Playbook',
    offerPrice: 497
  },
  {
    id: 'tpl_free_audit',
    name: 'Diagnostic Scorecard & Audit Funnel',
    category: 'High-Ticket Services',
    badge: 'HIGH INTENT',
    layoutVariant: 'diagnostic_scorecard',
    description: 'Capture qualified prospects seeking a step-by-step audit checklist, qualify company & phone fields, and pitch a paid roadmap session.',
    idealFor: 'Auditors, marketing firms, real estate, financial advisors',
    leadMagnetFormat: '15-Point Conversion Audit Checklist',
    primaryCta: 'Get My Free Audit Checklist',
    offerPrice: 950
  },
  {
    id: 'tpl_saas_blueprint',
    name: 'SaaS Quickstart & VIP Upgrade Funnel',
    category: 'SaaS & Digital Products',
    badge: 'FAST CONVERSION',
    layoutVariant: 'saas_spotlight',
    description: 'Convert cold traffic with a plug-and-play implementation toolkit, then present a fast-action lifetime or starter offer on the Thank You page.',
    idealFor: 'SaaS founders, AI tools, software creators',
    leadMagnetFormat: 'Turnkey Implementation Kit & Swipe File',
    primaryCta: 'Unlock the Free Toolkit',
    offerPrice: 99
  },
  {
    id: 'tpl_mini_workshop',
    name: 'On-Demand Training & Workbook Funnel',
    category: 'Coaching & Education',
    badge: 'HIGH NURTURE',
    layoutVariant: 'workshop_minimal',
    description: 'Trade a step-by-step framework workbook for opt-in details, trigger a 5-day story sequence, and enroll buyers into your flagship program.',
    idealFor: 'Coaches, course creators, educators',
    leadMagnetFormat: 'Step-by-Step Training Companion Workbook',
    primaryCta: 'Send Me the Free Workbook',
    offerPrice: 297
  },
  {
    id: 'tpl_local_vip',
    name: 'VIP Buyer Guide & Priority Consultation',
    category: 'Local / Real Estate / High-Value',
    badge: 'LOCAL & VIP',
    layoutVariant: 'vip_luxury_concierge',
    description: 'Attract local or niche buyers with an exclusive Buyer Guide & Pricing Cheat Sheet, capture phone + email, and book priority consultations.',
    idealFor: 'Real estate, medical/dental, home services, boutique firms',
    leadMagnetFormat: '2026 Buyer Guide & Cost Breakdown',
    primaryCta: 'Claim Your Free Buyer Guide',
    offerPrice: 750
  }
];

export function slugifyFunnelName(input: string): string {
  const cleaned = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || `lead-funnel-${Date.now().toString(36)}`;
}

export function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function buildFunnelBundleFromTemplate(params: {
  templateId: string;
  customName?: string;
  userId: string;
  blueprint: BusinessBlueprint | null;
  profile: BusinessProfile | null;
  funnelId?: string;
}): FunnelBundle {
  const tpl = FUNNEL_TEMPLATES.find((t) => t.id === params.templateId) || FUNNEL_TEMPLATES[0];
  const businessName =
    params.blueprint?.businessName || params.profile?.businessName || 'NovaContentAI';
  const industry =
    params.blueprint?.niche || params.profile?.industry || 'B2B Growth & Digital Services';
  const targetAudience =
    params.blueprint?.targetAudience ||
    params.profile?.targetAudience ||
    'Founders, Growth Leaders & Decision Makers';
  const coreOffer =
    params.blueprint?.coreOffer ||
    params.profile?.productsAndServices?.[0] ||
    `${businessName} Flagship Growth Package`;
  const painPoint =
    params.blueprint?.painPoints?.[0] ||
    params.profile?.businessGoals?.challenges?.[0] ||
    'Wasting budget on fragmented tools and low-converting pages that fail to turn clicks into qualified pipeline';
  const benefit1 =
    params.blueprint?.keyBenefits?.[0] ||
    `Build a repeatable client acquisition engine tailored for ${targetAudience}`;
  const benefit2 =
    params.blueprint?.keyBenefits?.[1] ||
    'Eliminate guesswork with step-by-step templates ready to deploy today';
  const benefit3 =
    params.blueprint?.keyBenefits?.[2] ||
    'Turn cold visitors into warm, nurtured conversations automatically';

  const brandColors = {
    primary: params.blueprint?.brandColors?.primary || '#5555E8',
    secondary: params.blueprint?.brandColors?.secondary || '#1E293B',
    accent: params.blueprint?.brandColors?.accent || '#7657E8',
    background: '#FFFFFF',
    text: '#0F172A'
  };

  const nowIso = new Date().toISOString();
  const funnelId = params.funnelId || createId('fnl');
  const funnelName = params.customName?.trim() || `${businessName} — ${tpl.name}`;
  const baseSlug = slugifyFunnelName(`${businessName}-${tpl.id.replace('tpl_', '')}`);
  const slug = `${baseSlug}-${funnelId.slice(-4)}`;

  const landingPageConfig: LandingPageConfig = {
    layoutVariant: tpl.layoutVariant,
    badgeText: `FREE ${tpl.leadMagnetFormat.toUpperCase()}`,
    headline: `How ${targetAudience} Solve "${painPoint.slice(0, 68)}" Without Wasting Months`,
    subheadline: `Download ${businessName}'s proven ${tpl.leadMagnetFormat.toLowerCase()} and discover the exact framework to unlock ${benefit1.toLowerCase()}.`,
    heroCtaText: tpl.primaryCta,
    bulletBenefits: [
      benefit1,
      benefit2,
      benefit3,
      `Step-by-step action checklist customized for ${industry}`
    ],
    painPointsTitle: 'Why Most Efforts Stall Before Converting',
    painPoints: [
      painPoint,
      'Driving traffic to generic pages without an irresistible lead magnet hook',
      'Failing to follow up within the first 5 minutes after a prospect opts in'
    ],
    trustSignals: [
      `Built by ${businessName}`,
      'Instant Access & Workbook Download',
      'Zero Spam — Unsubscribe Anytime'
    ],
    faqItems: [
      {
        question: `Who is this ${tpl.leadMagnetFormat.toLowerCase()} designed for?`,
        answer: `It is built specifically for ${targetAudience} in ${industry} looking for measurable, practical execution.`
      },
      {
        question: 'How do I receive the resource after submitting?',
        answer: 'You are redirected immediately to your private Thank You Delivery page with 1-click access, plus a copy sent via email when configured.'
      }
    ],
    testimonialQuote: `"This exact framework from ${businessName} gave our team clarity in one afternoon and immediately lifted our lead quality."`,
    testimonialAuthor: `Verified Client • ${industry}`,
    footerText: `© ${new Date().getFullYear()} ${businessName}. All rights reserved.`
  };

  const thankYouPageConfig: ThankYouPageConfig = {
    badgeText: 'STEP 2 OF 2: RESOURCE UNLOCKED',
    headline: `Your ${tpl.leadMagnetFormat} Is Ready!`,
    subheadline: `Thank you for requesting access from ${businessName}. Click below to open or download your resource right now.`,
    deliveryInstructions:
      'Bookmark this page or download your interactive workbook copy below so your team can implement each checklist step.',
    downloadButtonText: `Download / Open Your ${tpl.leadMagnetFormat}`,
    nextStepTitle: `Ready to Fast-Track Results with ${coreOffer}?`,
    nextStepDescription: `While the workbook gives you the full blueprint, our team can help you implement ${coreOffer} in days instead of months. Lock in priority onboarding today.`,
    nextStepOfferName: `${coreOffer} (Fast-Action VIP Offer)`,
    nextStepPrice: tpl.offerPrice,
    nextStepCtaText: `Claim ${coreOffer} ($${tpl.offerPrice})`,
    nextStepUrl: `#conversion-offer`,
    videoOrBookingNote: 'Instant confirmation recorded directly in our CRM pipeline.'
  };

  const funnel: Funnel = {
    id: funnelId,
    userId: params.userId,
    name: funnelName,
    slug,
    templateId: tpl.id,
    status: 'draft',
    businessName,
    industry,
    targetAudience,
    coreOffer,
    pricePoint: `$${tpl.offerPrice}`,
    brandColors,
    trafficStrategy: {
      idealCustomerProfile: targetAudience,
      corePainPoint: painPoint,
      desiredOutcome: benefit1,
      positioningHook: `${businessName} helps ${targetAudience} achieve ${benefit1.toLowerCase()} without ${painPoint.toLowerCase()}.`,
      channels: [
        {
          channel: 'LinkedIn & Organic Authority',
          role: 'B2B high-intent discovery & comment-to-DM magnet',
          targetAudienceSegment: targetAudience,
          adHook: `Stop guessing on ${industry} growth — grab our free ${tpl.leadMagnetFormat}.`,
          primaryCta: tpl.primaryCta,
          estimatedCpl: '$8 - $18 CPL'
        },
        {
          channel: 'Meta Ads (Instagram & Facebook)',
          role: 'Paid cold traffic & retargeting into squeeze page',
          targetAudienceSegment: `${targetAudience} engaging with ${industry} content`,
          adHook: `Tired of ${painPoint.slice(0, 60)}? Get the exact 15-minute fix free.`,
          primaryCta: tpl.primaryCta,
          estimatedCpl: '$6 - $14 CPL'
        },
        {
          channel: 'Google Search & Newsletter Partnerships',
          role: 'Bottom-of-funnel problem-aware search intent capture',
          targetAudienceSegment: `Active buyers searching solutions for ${industry}`,
          adHook: `Free ${businessName} ${tpl.leadMagnetFormat} — Instant Download`,
          primaryCta: tpl.primaryCta,
          estimatedCpl: '$12 - $25 CPL'
        }
      ],
      utmSource: 'meta',
      utmMedium: 'paid_social',
      utmCampaign: slug
    },
    utmDefaults: {
      source: 'meta',
      medium: 'paid_social',
      campaign: slug
    },
    currentStage: 1,
    createdAt: nowIso,
    updatedAt: nowIso
  };

  const stageDefs: Array<{ stageType: FunnelStageRecord['stageType']; title: string; summary: string }> = [
    { stageType: 'traffic', title: '1. Traffic & Audience', summary: 'ICP, hooks & tracked UTM links' },
    { stageType: 'lead_magnet', title: '2. Lead Magnet Asset', summary: tpl.leadMagnetFormat },
    { stageType: 'landing_page', title: '3. Landing & Thank You', summary: 'High-CVR squeeze + delivery page' },
    { stageType: 'lead_form', title: '4. Lead Capture Form', summary: 'Custom fields, consent & CRM sync' },
    { stageType: 'nurturing_automation', title: '5. Email & Automation', summary: 'Provider check & multi-day drip' },
    { stageType: 'conversion_analytics', title: '6. Publish & Analytics', summary: 'Live public funnel, sales & ROI' }
  ];

  const stages: FunnelStageRecord[] = stageDefs.map((s, idx) => ({
    id: `${funnelId}_stg_${idx + 1}`,
    funnelId,
    userId: params.userId,
    stageType: s.stageType,
    title: s.title,
    order: idx + 1,
    status: 'configured',
    summary: s.summary,
    createdAt: nowIso,
    updatedAt: nowIso
  }));

  const landingPage: LandingPageRecord = {
    id: `${funnelId}_lp_main`,
    funnelId,
    userId: params.userId,
    pageType: 'landing',
    slug,
    status: 'draft',
    config: landingPageConfig,
    createdAt: nowIso,
    updatedAt: nowIso
  };

  const thankYouPage: LandingPageRecord = {
    id: `${funnelId}_lp_ty`,
    funnelId,
    userId: params.userId,
    pageType: 'thank_you',
    slug,
    status: 'draft',
    config: thankYouPageConfig,
    createdAt: nowIso,
    updatedAt: nowIso
  };

  const leadMagnet: LeadMagnet = {
    id: `${funnelId}_lm`,
    funnelId,
    userId: params.userId,
    title: `${businessName} ${tpl.leadMagnetFormat}`,
    subtitle: `The Complete Action Blueprint for ${targetAudience}`,
    format: tpl.leadMagnetFormat,
    deliveryMethod: 'hosted_workbook',
    externalUrl: '',
    content: {
      overview: `Welcome to the official ${businessName} ${tpl.leadMagnetFormat}. Inside this practical guide, you will learn how ${targetAudience} eliminate ${painPoint.toLowerCase()} and systematically deploy ${coreOffer}.`,
      keyTakeaways: [
        benefit1,
        benefit2,
        benefit3,
        `How to measure ROI and scale with ${businessName}`
      ],
      chapters: [
        {
          title: 'Part 1: Diagnosing the Bottleneck',
          summary: `Why ${painPoint.toLowerCase()} quietly drains revenue and how top performers re-architect their first-touch offer.`,
          actionSteps: [
            'Audit your current traffic-to-opt-in friction points.',
            'Align your headline promise directly with one urgent buyer pain point.',
            'Remove distracting navigation from dedicated conversion pages.'
          ]
        },
        {
          title: 'Part 2: The Rapid Implementation Framework',
          summary: `Deploying ${coreOffer} with clear milestones and measurable proof within the first 7 days.`,
          actionSteps: [
            `Map your ${targetAudience} segment and primary value proposition.`,
            'Connect lead capture directly to CRM stages and automated follow-up.',
            'Set up fast-action Thank You page conversion offers to offset traffic spend.'
          ]
        },
        {
          title: 'Part 3: Scaling & Conversion Optimization',
          summary: 'Turning opt-ins into long-term customer relationships through timed value nurturing.',
          actionSteps: [
            'Send immediate resource delivery + quick win case study.',
            'Follow up with proof, FAQ objection handling, and a direct invitation.',
            'Track true cost per conversion across every UTM traffic channel.'
          ]
        }
      ],
      checklistItems: [
        'Define single ICP audience & pain point hook',
        'Publish dedicated landing page with tracked UTM link',
        'Verify lead magnet instant delivery on Thank You page',
        'Connect active CRM pipeline & email follow-up provider',
        'Review real opt-in & customer conversion metrics weekly'
      ]
    },
    createdAt: nowIso,
    updatedAt: nowIso
  };

  const formId = `${funnelId}_form`;
  const leadForm: LeadForm = {
    id: formId,
    funnelId,
    userId: params.userId,
    title: `Where should we send your ${tpl.leadMagnetFormat}?`,
    subtitle: 'Enter your details below for instant 1-click access.',
    submitButtonText: tpl.primaryCta,
    privacyNote: 'Your information is 100% secure and never sold.',
    requireConsent: true,
    consentLabel: `I agree to receive the requested ${tpl.leadMagnetFormat.toLowerCase()} and helpful insights from ${businessName}.`,
    redirectToThankYou: true,
    fields: [
      {
        id: 'fld_firstName',
        name: 'firstName',
        label: 'First Name',
        type: 'text',
        placeholder: 'e.g. Jordan',
        required: true
      },
      {
        id: 'fld_lastName',
        name: 'lastName',
        label: 'Last Name',
        type: 'text',
        placeholder: 'e.g. Vance',
        required: false
      },
      {
        id: 'fld_email',
        name: 'email',
        label: 'Work Email Address',
        type: 'email',
        placeholder: 'jordan@company.com',
        required: true
      },
      {
        id: 'fld_company',
        name: 'company',
        label: 'Company / Business Name',
        type: 'text',
        placeholder: 'Your company name',
        required: false
      },
      {
        id: 'fld_phone',
        name: 'phone',
        label: 'Phone Number (Optional)',
        type: 'tel',
        placeholder: '+1 (555) 234-5678',
        required: false
      }
    ],
    createdAt: nowIso,
    updatedAt: nowIso
  };

  const emailSequence: EmailSequence = {
    id: `${funnelId}_seq`,
    funnelId,
    userId: params.userId,
    name: `${businessName} Welcome & Conversion Drip`,
    status: 'active',
    steps: [
      {
        id: 'step_0',
        dayOffset: 0,
        subject: `Here is your ${tpl.leadMagnetFormat} from ${businessName}`,
        previewText: 'Your instant download link & quick-start steps are inside.',
        body: `Hi {{first_name}},\n\nThank you for requesting the ${tpl.leadMagnetFormat} from ${businessName}!\n\nYou can access and download your resource anytime here:\n{{lead_magnet_url}}\n\nInside, start with Part 1 to quickly solve "${painPoint}".\n\nIf you'd like help accelerating results with ${coreOffer}, simply reply to this email or check out the next step on your delivery page.\n\nBest regards,\nThe ${businessName} Team`,
        ctaText: 'Access Your Resource',
        ctaUrl: '{{lead_magnet_url}}',
        enabled: true
      },
      {
        id: 'step_1',
        dayOffset: 2,
        subject: `Quick question about {{company}} & your ${industry} goals`,
        previewText: 'Did you get a chance to review Part 2?',
        body: `Hi {{first_name}},\n\nWanted to make sure your copy of our ${tpl.leadMagnetFormat} arrived safely.\n\nMost ${targetAudience} tell us the #1 bottleneck is ${painPoint.toLowerCase()}. Focusing on "${benefit1}" first usually creates the fastest momentum.\n\nWant us to walk through how ${coreOffer} fits your exact goals?\n\nBest,\n${businessName}`,
        ctaText: `Explore ${coreOffer}`,
        ctaUrl: '{{thank_you_url}}',
        enabled: true
      },
      {
        id: 'step_2',
        dayOffset: 5,
        subject: `How teams like {{company}} turn ${industry} traffic into revenue`,
        previewText: 'A short case breakdown + priority invitation.',
        body: `Hi {{first_name}},\n\nHere is what changes when you replace fragmented pages with a connected lead-to-CRM system:\n\n1. Every click enters a tailored squeeze page\n2. Instant resource delivery builds immediate authority\n3. Consistent follow-up converts cold leads into booked calls and customers\n\nWhenever you're ready to put ${coreOffer} to work, claim your spot here:\n{{thank_you_url}}\n\nWarmly,\n${businessName}`,
        ctaText: thankYouPageConfig.nextStepCtaText,
        ctaUrl: '{{thank_you_url}}',
        enabled: true
      }
    ],
    createdAt: nowIso,
    updatedAt: nowIso
  };

  const automations: AutomationConfig[] = [
    {
      id: `${funnelId}_auto_crm`,
      funnelId,
      userId: params.userId,
      name: 'Capture Lead → Sync to Firestore & CRM Pipeline',
      trigger: 'form_submit',
      action: 'Save submission, create lead record & push to CRM Deals board',
      enabled: true,
      executionsCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: `${funnelId}_auto_magnet`,
      funnelId,
      userId: params.userId,
      name: 'Instant Lead Magnet Delivery',
      trigger: 'form_submit',
      action: `Deliver ${tpl.leadMagnetFormat} on Thank You page`,
      enabled: true,
      executionsCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: `${funnelId}_auto_email`,
      funnelId,
      userId: params.userId,
      name: 'Welcome Email & 3-Step Nurturing Sequence',
      trigger: 'lead_created',
      action: 'Dispatch Day 0 welcome email via configured provider & queue Day 2/5 follow-ups',
      enabled: true,
      executionsCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: `${funnelId}_auto_conv`,
      funnelId,
      userId: params.userId,
      name: 'Customer Conversion → Closed Won CRM Sync',
      trigger: 'conversion_recorded',
      action: 'Mark lead converted, credit revenue & move CRM deal to Won',
      enabled: true,
      executionsCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso
    }
  ];

  return {
    funnel,
    stages,
    landingPage,
    thankYouPage,
    leadMagnet,
    leadForm,
    emailSequence,
    automations,
    leads: [],
    submissions: [],
    conversions: [],
    analyticsEvents: [],
    analyticsSummary: {
      pageViews: 0,
      formStarts: 0,
      formSubmissions: 0,
      leadMagnetDownloads: 0,
      thankYouViews: 0,
      ctaClicks: 0,
      emailsSent: 0,
      conversions: 0,
      totalRevenue: 0,
      optInRate: 0,
      conversionRate: 0,
      revenuePerVisitor: 0,
      sourceBreakdown: []
    }
  };
}
