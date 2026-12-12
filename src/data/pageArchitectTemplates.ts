import {
  CreativeDirectorContext,
  FunnelBlueprintPresetId,
  FunnelDestinationConfig,
  FunnelStep,
  SectionData,
} from '../types/pageArchitect';
import {
  applyDestinationLinksToSectionsMap,
  buildFunnelPlanFromPreset,
  generatePageSectionsForStep,
} from '../services/pageCreativeDirectorService';

import webinarKeynoteHero from '../assets/images/pa_webinar_keynote_hero_1795956750879.jpg';
import saasDemoHero from '../assets/images/pa_saas_demo_hero_1795956751554.jpg';
import productBundleHero from '../assets/images/pa_product_bundle_hero_1795956752384.jpg';
import replayScreeningRoom from '../assets/images/pa_replay_screening_room_1795956753213.jpg';
import adKeynoteWorkshop from '../assets/images/ad_keynote_workshop_1795713171687.jpg';
import adLuxuryProduct from '../assets/images/ad_luxury_product_1795713170284.jpg';
import diagnosticAuditHero from '../assets/images/pa_diagnostic_audit_hero_1796719650388.jpg';
import tripwireKitHero from '../assets/images/pa_tripwire_kit_hero_1796719652052.jpg';
import challengeSprintHero from '../assets/images/pa_challenge_sprint_hero_1796719649406.jpg';
import caseStudyBookingHero from '../assets/images/pa_case_study_booking_hero_1796719651657.jpg';
import newsletterPlaybookHero from '../assets/images/pa_newsletter_playbook_hero_1796719651982.jpg';

export type TemplateFunnelCategory =
  | 'webinar'
  | 'product_sales'
  | 'hybrid'
  | 'lead_gen'
  | 'challenge';

export interface TemplatePaletteTokens {
  bgColor: string;
  surfaceColor: string;
  textColor: string;
  mutedTextColor: string;
  accentColor: string;
  accentTextColor: string;
  fontFamily: string;
  footerBgColor: string;
}

export interface PageArchitectFunnelTemplateMeta {
  id: Extract<
    FunnelBlueprintPresetId,
    | 'webinar_masterclass'
    | 'webinar_saas_demo'
    | 'product_flagship_sales'
    | 'webinar_coaching_program'
    | 'product_vsl_drop'
    | 'lead_diagnostic_scorecard'
    | 'tripwire_bundle_bridge'
    | 'challenge_sprint_funnel'
    | 'b2b_case_study_booking'
    | 'newsletter_playbook_monetizer'
  >;
  name: string;
  category: TemplateFunnelCategory;
  categoryLabel: string;
  tagline: string;
  description: string;
  previewImage: string;
  palette: TemplatePaletteTokens;
  pageFlow: Array<{ label: string; slug: string }>;
  conversionHighlights: string[];
}

export const PAGE_ARCHITECT_FUNNEL_TEMPLATES: PageArchitectFunnelTemplateMeta[] = [
  {
    id: 'webinar_masterclass',
    name: 'Authority Live Masterclass',
    category: 'webinar',
    categoryLabel: 'Webinar Funnel',
    tagline: 'Midnight Obsidian · Registration -> Confirmation -> Replay -> Checkout',
    description:
      'Editorial dark stage funnel built for live training sessions, executive workshops, and cohort enrollments with .ics calendar saves and timestamped replay chapters.',
    previewImage: webinarKeynoteHero,
    palette: {
      bgColor: '#070B14',
      surfaceColor: '#0E1422',
      textColor: '#F8FAFC',
      mutedTextColor: '#94A3B8',
      accentColor: '#F59E0B',
      accentTextColor: '#070B14',
      fontFamily: "'Plus Jakarta Sans', sans-serif",
      footerBgColor: '#04060B',
    },
    pageFlow: [
      { label: 'Registration', slug: '/' },
      { label: 'Confirmation', slug: '/confirmation' },
      { label: 'Encore Replay', slug: '/replay' },
      { label: 'Checkout', slug: '/checkout' },
    ],
    conversionHighlights: [
      'Split registration block with speaker credentials & live schedule',
      '1-click .ics calendar download on confirmation pass',
      'Timestamped replay theater paired with Paystack / PayPal / URL offer stack',
    ],
  },
  {
    id: 'webinar_saas_demo',
    name: 'Evergreen SaaS & Product Demo',
    category: 'hybrid',
    categoryLabel: 'Webinar + Product',
    tagline: 'Studio White & Cobalt · Demo Registration -> Pass -> Replay -> License Checkout',
    description:
      'High-clarity light software showcase pairing a friction-free demo registration form with an interactive video walkthrough replay and direct license checkout.',
    previewImage: saasDemoHero,
    palette: {
      bgColor: '#FFFFFF',
      surfaceColor: '#F8FAFC',
      textColor: '#0F172A',
      mutedTextColor: '#475569',
      accentColor: '#1E40AF',
      accentTextColor: '#FFFFFF',
      fontFamily: "'Manrope', sans-serif",
      footerBgColor: '#F1F5F9',
    },
    pageFlow: [
      { label: 'Demo Reg', slug: '/' },
      { label: 'Confirmed', slug: '/confirmation' },
      { label: 'Demo Replay', slug: '/replay' },
      { label: 'Checkout', slug: '/checkout' },
    ],
    conversionHighlights: [
      'B2B studio white palette tuned for SaaS walkthrough demos',
      'Direct jump from confirmation ticket to on-demand product walkthrough',
      'Dual Paystack / PayPal or custom software billing routing',
    ],
  },
  {
    id: 'product_flagship_sales',
    name: 'Flagship Product Sales Funnel',
    category: 'product_sales',
    categoryLabel: 'Product Sales Funnel',
    tagline: 'Editorial Ivory & Forest Emerald · Sales Page -> Checkout -> Upsell -> Delivery',
    description:
      'Long-form direct-response sales architecture engineered for digital products, flagship kits, and physical bundles with compare-at anchoring and instant payment routing.',
    previewImage: productBundleHero,
    palette: {
      bgColor: '#FAF8F5',
      surfaceColor: '#FFFFFF',
      textColor: '#0F172A',
      mutedTextColor: '#475569',
      accentColor: '#047857',
      accentTextColor: '#FFFFFF',
      fontFamily: "'DM Sans', sans-serif",
      footerBgColor: '#F3EFE9',
    },
    pageFlow: [
      { label: 'Sales Page', slug: '/' },
      { label: 'Checkout', slug: '/checkout' },
      { label: 'VIP Upsell', slug: '/upsell' },
      { label: 'Confirmation', slug: '/confirmation' },
    ],
    conversionHighlights: [
      '50/50 flagship product hero paired with pain-to-outcome showcase',
      'Itemized value stack with compare-at pricing & risk guarantee',
      'Native Paystack, PayPal, or custom store destination checkout flow',
    ],
  },
  {
    id: 'webinar_coaching_program',
    name: 'High-Ticket Coaching Webinar Funnel',
    category: 'webinar',
    categoryLabel: 'Webinar -> Sales',
    tagline: 'Warm Noir & Champagne Gold · Masterclass -> Briefing Pass -> Replay -> Cohort',
    description:
      'Luxury obsidian editorial funnel built for advisory programs, mastermind cohorts, and consulting offers combining authority proof with structured replay closing.',
    previewImage: replayScreeningRoom,
    palette: {
      bgColor: '#09090B',
      surfaceColor: '#12141A',
      textColor: '#FAFAF9',
      mutedTextColor: '#A1A1AA',
      accentColor: '#D4AF37',
      accentTextColor: '#09090B',
      fontFamily: "'Playfair Display', Georgia, serif",
      footerBgColor: '#050507',
    },
    pageFlow: [
      { label: 'Masterclass', slug: '/' },
      { label: 'Briefing Pass', slug: '/confirmation' },
      { label: 'Keynote Replay', slug: '/replay' },
      { label: 'Cohort Pay', slug: '/checkout' },
    ],
    conversionHighlights: [
      'Editorial serif & champagne gold authority visual system',
      'Pre-session confirmation briefing page reducing attendee no-shows',
      'High-conviction cohort offer stack wired for Paystack, PayPal, or booking URL',
    ],
  },
  {
    id: 'product_vsl_drop',
    name: 'Rapid VSL & Product Launch Funnel',
    category: 'product_sales',
    categoryLabel: 'Product Sales + Replay',
    tagline: 'Light Slate & Signal Indigo · Early-Access Reg -> VIP Pass -> VSL Replay -> Checkout',
    description:
      'High-tempo product launch sequence guiding buyers from early-access waitlist registration into an exclusive VIP pass, VSL product reveal replay, and express checkout.',
    previewImage: adLuxuryProduct,
    palette: {
      bgColor: '#F8FAFC',
      surfaceColor: '#FFFFFF',
      textColor: '#090D16',
      mutedTextColor: '#475569',
      accentColor: '#4F46E5',
      accentTextColor: '#FFFFFF',
      fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif",
      footerBgColor: '#EEF2F6',
    },
    pageFlow: [
      { label: 'Early Access', slug: '/' },
      { label: 'VIP Pass', slug: '/confirmation' },
      { label: 'VSL Replay', slug: '/replay' },
      { label: 'Direct Pay', slug: '/checkout' },
    ],
    conversionHighlights: [
      'Waitlist & launch registration capturing buyer intent ahead of reveal',
      'Executive VSL replay theater with chapter jump cards',
      'Direct product checkout with instant Paystack / PayPal / custom link support',
    ],
  },
  {
    id: 'lead_diagnostic_scorecard',
    name: 'Diagnostic Scorecard & Audit Funnel',
    category: 'lead_gen',
    categoryLabel: 'Lead & Audit Funnel',
    tagline: 'Deep Slate & Electric Cyan · Diagnostic -> Scorecard Opt-In -> Paid Audit -> Report Vault',
    description:
      'High-intent assessment architecture that diagnoses buyer bottlenecks on page one, captures scorecard emails, and bridges into a paid rapid-audit fast track.',
    previewImage: diagnosticAuditHero,
    palette: {
      bgColor: '#0A1628',
      surfaceColor: '#11223D',
      textColor: '#F8FAFC',
      mutedTextColor: '#94A3B8',
      accentColor: '#06B6D4',
      accentTextColor: '#042F2E',
      fontFamily: "'Space Grotesk', sans-serif",
      footerBgColor: '#060E1A',
    },
    pageFlow: [
      { label: 'Diagnostic', slug: '/' },
      { label: 'Scorecard', slug: '/scorecard' },
      { label: 'Fast-Track Audit', slug: '/audit-fast-track' },
      { label: 'Report Ready', slug: '/report-ready' },
    ],
    conversionHighlights: [
      'Diagnostic benchmark framing built for qualified lead capture',
      'Custom scorecard request bridge pre-selling core bottlenecks',
      'Paid deep-dive audit checkout & instant report delivery vault',
    ],
  },
  {
    id: 'tripwire_bundle_bridge',
    name: 'Tripwire Starter Kit & OTO Funnel',
    category: 'product_sales',
    categoryLabel: 'Tripwire Funnel',
    tagline: 'Matte Charcoal & Signal Rose · Free Kit -> Tripwire Offer -> Checkout -> Pro OTO -> Vault',
    description:
      'Five-stage customer acquisition engine pairing a zero-friction starter checklist opt-in with an irresistible low-ticket kit, express checkout, and one-click pro bundle upgrade.',
    previewImage: tripwireKitHero,
    palette: {
      bgColor: '#141416',
      surfaceColor: '#1C1C20',
      textColor: '#FAFAFA',
      mutedTextColor: '#A1A1AA',
      accentColor: '#F43F5E',
      accentTextColor: '#FFFFFF',
      fontFamily: "'Outfit', sans-serif",
      footerBgColor: '#0B0B0D',
    },
    pageFlow: [
      { label: 'Free Kit', slug: '/' },
      { label: 'Starter Offer', slug: '/starter-kit' },
      { label: 'Checkout', slug: '/checkout' },
      { label: 'Pro Upsell', slug: '/vip-bundle' },
      { label: 'Kit Vault', slug: '/kit-access' },
    ],
    conversionHighlights: [
      'Checklist opt-in transitioning immediately into a self-liquidating tripwire',
      'Compare-at stack + risk-free guarantee maximizing buyer conversion',
      'One-click Pro Bundle upsell & instant Day-1 resource delivery',
    ],
  },
  {
    id: 'challenge_sprint_funnel',
    name: '5-Day Live Challenge & VIP Pass',
    category: 'challenge',
    categoryLabel: 'Challenge Funnel',
    tagline: 'Warm Studio Paper & Tangerine · Sprint Reg -> VIP Upgrade -> Replay Vault -> Cohort Pay',
    description:
      'Day-by-day interactive sprint registration funnel engineered for multi-day challenges, cohorts, and workshops with an immediate VIP backstage upgrade and daily replay theater.',
    previewImage: challengeSprintHero,
    palette: {
      bgColor: '#FBF7F0',
      surfaceColor: '#FFFFFF',
      textColor: '#18181B',
      mutedTextColor: '#52525B',
      accentColor: '#EA580C',
      accentTextColor: '#FFFFFF',
      fontFamily: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif",
      footerBgColor: '#F3EDE2',
    },
    pageFlow: [
      { label: 'Sprint Reg', slug: '/' },
      { label: 'VIP Upgrade', slug: '/vip-upgrade' },
      { label: 'Replay Vault', slug: '/replay-vault' },
      { label: 'Cohort Pay', slug: '/vip-checkout' },
    ],
    conversionHighlights: [
      'Curriculum day-by-day capabilities showcase driving high registration intent',
      'Immediate VIP Backstage Pass upsell monetizing sprint signups',
      'Organized sprint replay hub with direct cohort checkout integration',
    ],
  },
  {
    id: 'b2b_case_study_booking',
    name: 'B2B Case Study & Strategy Call',
    category: 'hybrid',
    categoryLabel: 'Case Study -> Call',
    tagline: 'Executive Porcelain & Steel Blue · Proof Landing -> Video Case Study -> Apply -> Call Pass',
    description:
      'Consultative B2B agency and advisory funnel leading with verified client metrics, routing prospects through a 12-minute case study breakdown into strategy call qualification.',
    previewImage: caseStudyBookingHero,
    palette: {
      bgColor: '#F4F6F9',
      surfaceColor: '#FFFFFF',
      textColor: '#0F172A',
      mutedTextColor: '#475569',
      accentColor: '#0284C7',
      accentTextColor: '#FFFFFF',
      fontFamily: "'Public Sans', 'Manrope', sans-serif",
      footerBgColor: '#E9EEF5',
    },
    pageFlow: [
      { label: 'Case Proof', slug: '/' },
      { label: 'Video Study', slug: '/case-study' },
      { label: 'Apply Call', slug: '/apply' },
      { label: 'Confirmed', slug: '/call-confirmed' },
    ],
    conversionHighlights: [
      'Proof-first B2B hierarchy placing verified outcomes right after the hero',
      '12-minute architecture breakdown video building pre-call authority',
      'Qualification form & .ics calendar confirmation pass with prep checklist',
    ],
  },
  {
    id: 'newsletter_playbook_monetizer',
    name: 'Newsletter Playbook & Membership',
    category: 'product_sales',
    categoryLabel: 'Newsletter Funnel',
    tagline: 'Deep Forest Moss & Mint · Playbook Squeeze -> Welcome Offer -> Membership -> Issue Vault',
    description:
      'Creator and publication growth funnel converting free newsletter subscribers on the confirmation bridge into paid annual playbook members and recurring community tiers.',
    previewImage: newsletterPlaybookHero,
    palette: {
      bgColor: '#071612',
      surfaceColor: '#0E241E',
      textColor: '#ECFDF5',
      mutedTextColor: '#A7F3D0',
      accentColor: '#34D399',
      accentTextColor: '#022C22',
      fontFamily: "'Playfair Display', Georgia, serif",
      footerBgColor: '#040D0A',
    },
    pageFlow: [
      { label: 'Playbook Opt-In', slug: '/' },
      { label: 'Welcome Offer', slug: '/welcome-offer' },
      { label: 'Join Pass', slug: '/join' },
      { label: 'Issue Vault', slug: '/vault' },
    ],
    conversionHighlights: [
      'High-authority botanical editorial visual system built for publications',
      'Thank-you bridge Monetizer turning free subscribers into paying members',
      'Direct Paystack / PayPal / Card membership checkout & archive vault',
    ],
  },
];

function resolveTemplateSectionImage(
  templateId: PageArchitectFunnelTemplateMeta['id'],
  secType: SectionData['type'],
  ctx: CreativeDirectorContext
): string | undefined {
  switch (templateId) {
    case 'webinar_masterclass':
      if (secType === 'webinar_registration') return webinarKeynoteHero;
      if (secType === 'webinar_confirmation') return adKeynoteWorkshop;
      if (secType === 'webinar_replay') return replayScreeningRoom;
      if (secType === 'product_offer' || secType === 'checkout_form') return productBundleHero;
      if (secType === 'showcase') return adKeynoteWorkshop;
      if (secType === 'testimonials') return replayScreeningRoom;
      return undefined;
    case 'webinar_saas_demo':
      if (secType === 'webinar_registration' || secType === 'webinar_replay') return saasDemoHero;
      if (secType === 'product_offer' || secType === 'checkout_form') return saasDemoHero;
      if (secType === 'webinar_confirmation' || secType === 'amenities') return ctx.brandAssets.featureUrl;
      return undefined;
    case 'product_flagship_sales':
      if (secType === 'hero' || secType === 'product_offer' || secType === 'checkout_form') {
        return productBundleHero;
      }
      if (secType === 'showcase' || secType === 'upsell_offer') return adLuxuryProduct;
      if (secType === 'amenities') return ctx.brandAssets.featureUrl;
      if (secType === 'testimonials') return webinarKeynoteHero;
      return undefined;
    case 'webinar_coaching_program':
      if (secType === 'webinar_registration') return adKeynoteWorkshop;
      if (secType === 'webinar_confirmation') return webinarKeynoteHero;
      if (secType === 'webinar_replay') return replayScreeningRoom;
      if (secType === 'product_offer' || secType === 'checkout_form') return adLuxuryProduct;
      if (secType === 'showcase') return webinarKeynoteHero;
      if (secType === 'testimonials') return ctx.brandAssets.lifestyleUrl;
      return undefined;
    case 'product_vsl_drop':
      if (secType === 'webinar_registration' || secType === 'product_offer') return adLuxuryProduct;
      if (secType === 'webinar_confirmation') return productBundleHero;
      if (secType === 'webinar_replay' || secType === 'checkout_form') return saasDemoHero;
      if (secType === 'amenities') return productBundleHero;
      return undefined;
    case 'lead_diagnostic_scorecard':
      if (secType === 'hero' || secType === 'optin_form') return diagnosticAuditHero;
      if (secType === 'showcase' || secType === 'product_offer' || secType === 'checkout_form') {
        return saasDemoHero;
      }
      if (secType === 'amenities' || secType === 'testimonials') return ctx.brandAssets.featureUrl;
      return undefined;
    case 'tripwire_bundle_bridge':
      if (secType === 'hero' || secType === 'product_offer' || secType === 'checkout_form') {
        return tripwireKitHero;
      }
      if (secType === 'optin_form' || secType === 'upsell_offer') return productBundleHero;
      if (secType === 'showcase' || secType === 'testimonials') return adLuxuryProduct;
      return undefined;
    case 'challenge_sprint_funnel':
      if (secType === 'webinar_registration' || secType === 'upsell_offer') return challengeSprintHero;
      if (secType === 'webinar_replay' || secType === 'product_offer' || secType === 'checkout_form') {
        return adKeynoteWorkshop;
      }
      if (secType === 'showcase' || secType === 'amenities') return ctx.brandAssets.lifestyleUrl;
      return undefined;
    case 'b2b_case_study_booking':
      if (secType === 'hero' || secType === 'optin_form') return caseStudyBookingHero;
      if (secType === 'webinar_replay' || secType === 'showcase') return saasDemoHero;
      if (secType === 'webinar_confirmation' || secType === 'testimonials') return replayScreeningRoom;
      return undefined;
    case 'newsletter_playbook_monetizer':
      if (secType === 'hero' || secType === 'optin_form') return newsletterPlaybookHero;
      if (secType === 'product_offer' || secType === 'checkout_form') return adLuxuryProduct;
      if (secType === 'showcase' || secType === 'amenities') return ctx.brandAssets.featureUrl;
      return undefined;
  }
}

function tailorSectionCopyForTemplate(
  templateId: PageArchitectFunnelTemplateMeta['id'],
  sec: SectionData,
  ctx: CreativeDirectorContext
): SectionData {
  const biz = ctx.businessName || 'Your Brand';
  const offer = ctx.coreOffer || 'Flagship System';
  const audience = ctx.targetAudience || 'Founders & Operators';
  const pain = ctx.painPoints[0] || 'fragmented execution and stalled revenue growth';

  if (templateId === 'webinar_saas_demo') {
    if (sec.type === 'webinar_registration') {
      return {
        ...sec,
        badge: `LIVE PRODUCT WALKTHROUGH · ${biz.toUpperCase()}`,
        headline: `See ${offer} Live: Built for ${audience}`,
        subheadline: `A 30-minute technical & workflow demonstration showing how teams replace ${pain.toLowerCase()} with one unified workspace.`,
        primaryCtaText: 'Reserve My Demo Seat',
        durationText: '30 Min Live Walkthrough + Q&A',
      };
    }
    if (sec.type === 'webinar_replay') {
      return {
        ...sec,
        badge: 'ON-DEMAND PRODUCT DEMO REPLAY',
        headline: `${biz} Full Platform & Workflow Walkthrough`,
        subheadline: `Inspect every feature block, live metrics dashboard, and onboarding path for ${offer} (${ctx.pricePoint}).`,
        primaryCtaText: `Start With ${biz} (${ctx.pricePoint})`,
      };
    }
  }

  if (templateId === 'product_flagship_sales') {
    if (sec.type === 'hero') {
      return {
        ...sec,
        layoutVariant: 'split',
        badge: `${biz.toUpperCase()} · FLAGSHIP EDITION`,
        headline: `${offer}: Built to Eliminate ${pain.replace(/\.$/, '')}`,
        subheadline: `${ctx.valueProposition} Complete system ready for immediate deployment (${ctx.pricePoint}).`,
        primaryCtaText: `Get ${offer} — ${ctx.pricePoint}`,
        primaryCtaHref: '#product-offer',
        secondaryCtaText: 'Inspect Full Breakdown',
        secondaryCtaHref: '#showcase',
      };
    }
    if (sec.type === 'product_offer') {
      return {
        ...sec,
        headline: `Own the Complete ${offer} System Today`,
        primaryCtaText: `Buy Now — ${ctx.pricePoint}`,
      };
    }
  }

  if (templateId === 'webinar_coaching_program') {
    if (sec.type === 'webinar_registration') {
      return {
        ...sec,
        badge: `PRIVATE ADVISORY MASTERCLASS · ${biz.toUpperCase()}`,
        headline: `The Executive Playbook for ${audience}`,
        subheadline: `Join our private live briefing on implementing ${offer} without bloated headcount or guesswork.`,
        primaryCtaText: 'Claim My Masterclass Pass',
      };
    }
    if (sec.type === 'webinar_confirmation') {
      return {
        ...sec,
        badge: 'ADVISORY BRIEFING SEAT CONFIRMED',
        headline: `Your Seat for the ${biz} Masterclass Is Locked In`,
      };
    }
  }

  if (templateId === 'product_vsl_drop') {
    if (sec.type === 'webinar_registration') {
      return {
        ...sec,
        badge: `LIMITED DROP · EARLY-ACCESS PASS`,
        headline: `Get First Access to the New ${offer} Release`,
        subheadline: `Register for your private reveal pass to watch the product walkthrough video and lock in launch-window pricing (${ctx.pricePoint}).`,
        primaryCtaText: 'Reserve Early-Access Pass',
        durationText: '18 Min Reveal VSL + Offer Access',
      };
    }
    if (sec.type === 'webinar_confirmation') {
      return {
        ...sec,
        badge: 'EARLY-ACCESS PASS ISSUED',
        headline: `You Are In — Watch the ${biz} Reveal Now or Save to Calendar`,
        primaryCtaText: 'Watch VSL Reveal Immediately',
      };
    }
    if (sec.type === 'webinar_replay') {
      return {
        ...sec,
        badge: 'VSL PRODUCT REVEAL · LAUNCH WINDOW',
        headline: `Watch the ${offer} Reveal & Claim Launch Pricing`,
        durationText: '18:40 Reveal VSL',
      };
    }
  }

  if (templateId === 'lead_diagnostic_scorecard') {
    if (sec.type === 'hero') {
      return {
        ...sec,
        layoutVariant: 'centered',
        badge: `${biz.toUpperCase()} · 4-MINUTE DIAGNOSTIC AUDIT`,
        headline: `Benchmark Your ${audience} Pipeline Readiness Score`,
        subheadline: `Pinpoint exactly where ${pain.toLowerCase()} slows down revenue before spending another quarter guessing.`,
        primaryCtaText: 'Run Free Diagnostic Scorecard',
        primaryCtaHref: '/scorecard',
        secondaryCtaText: 'Inspect Audit Criteria',
        secondaryCtaHref: '#showcase',
      };
    }
    if (sec.type === 'optin_form') {
      return {
        ...sec,
        badge: 'INSTANT SCORECARD DELIVERY',
        headline: `Get Your Custom ${biz} Readiness Report`,
        subheadline: `Enter your work email to receive your scored action roadmap plus benchmark comparisons for ${audience}.`,
        primaryCtaText: 'Generate My Scorecard',
      };
    }
    if (sec.type === 'product_offer') {
      return {
        ...sec,
        badge: 'FAST-TRACK IMPLEMENTATION AUDIT',
        headline: `Turn Your Scorecard Into a Done-With-You Fix (${ctx.pricePoint})`,
      };
    }
  }

  if (templateId === 'tripwire_bundle_bridge') {
    if (sec.type === 'hero') {
      return {
        ...sec,
        layoutVariant: 'split',
        badge: `FREE STARTER RESOURCE · ${biz.toUpperCase()}`,
        headline: `Download the ${offer} Quick-Start Blueprint`,
        subheadline: `Get our field-tested checklists built for ${audience} ready to fix ${pain.toLowerCase()} today.`,
        primaryCtaText: 'Send My Free Starter Kit',
        primaryCtaHref: '#optin-form',
      };
    }
    if (sec.type === 'product_offer') {
      return {
        ...sec,
        badge: 'ONE-TIME TRIPWIRE OFFER · INSTANT UNLOCK',
        headline: `Upgrade to the Complete ${offer} Execution Pack`,
        primaryCtaText: `Claim Starter Pack (${ctx.pricePoint})`,
      };
    }
    if (sec.type === 'upsell_offer') {
      return {
        ...sec,
        badge: 'PRO BUNDLE UPGRADE · 60% SAVINGS',
        headline: `Add Every Pro Template & Implementation Walkthrough`,
      };
    }
  }

  if (templateId === 'challenge_sprint_funnel') {
    if (sec.type === 'webinar_registration') {
      return {
        ...sec,
        badge: `5-DAY LIVE IMPLEMENTATION SPRINT · ${biz.toUpperCase()}`,
        headline: `5 Days to Deploy ${offer} for ${audience}`,
        subheadline: `Daily 35-minute live action sprints turning ${pain.toLowerCase()} into a working production asset by Friday.`,
        primaryCtaText: 'Save My Free Sprint Seat',
        durationText: '5 Daily 35-Min Action Sessions',
        eventDateText: 'Starts Next Monday · 5-Day Live Cohort',
      };
    }
    if (sec.type === 'upsell_offer') {
      return {
        ...sec,
        badge: 'VIP BACKSTAGE PASS · LIMITED SEATS',
        headline: `Upgrade to VIP Access: Live Feedback, Replays & Workbook Vault`,
        primaryCtaText: `Add VIP Backstage Pass (${ctx.pricePoint})`,
      };
    }
    if (sec.type === 'webinar_replay') {
      return {
        ...sec,
        badge: 'SPRINT REPLAY VAULT',
        headline: `Catch Every ${biz} Challenge Session On Demand`,
      };
    }
  }

  if (templateId === 'b2b_case_study_booking') {
    if (sec.type === 'hero') {
      return {
        ...sec,
        layoutVariant: 'split',
        badge: `VERIFIED B2B CASE STUDY · ${biz.toUpperCase()}`,
        headline: `How ${audience} Eliminate ${pain.replace(/\.$/, '')} With ${offer}`,
        subheadline: `${ctx.positioning} Watch the 12-minute client breakdown before scheduling your private strategy call.`,
        primaryCtaText: 'Watch 12-Min Case Study',
        primaryCtaHref: '/case-study',
        secondaryCtaText: 'Read Client Proof',
        secondaryCtaHref: '#testimonials',
      };
    }
    if (sec.type === 'webinar_replay') {
      return {
        ...sec,
        badge: '12-MINUTE ARCHITECTURE CASE STUDY',
        headline: `Inside the ${biz} System: Real Pipeline Metrics & Breakdown`,
        durationText: '12:25 Case Study Video',
        primaryCtaText: 'Apply for Strategy Call',
      };
    }
    if (sec.type === 'optin_form') {
      return {
        ...sec,
        badge: 'STRATEGY SESSION QUALIFICATION',
        headline: `Request Your Private ${biz} Strategy Audit`,
        primaryCtaText: 'Submit Application & Confirm Slot',
      };
    }
  }

  if (templateId === 'newsletter_playbook_monetizer') {
    if (sec.type === 'hero') {
      return {
        ...sec,
        layoutVariant: 'centered',
        badge: `WEEKLY EXECUTIVE DISPATCH · ${biz.toUpperCase()}`,
        headline: `The Practical Playbook for ${audience}`,
        subheadline: `Join operators receiving our distilled field notes on ${offer} — zero fluff, actionable every Tuesday.`,
        primaryCtaText: 'Subscribe & Unlock Issue #1',
        primaryCtaHref: '#optin-form',
      };
    }
    if (sec.type === 'optin_form') {
      return {
        ...sec,
        badge: 'FREE SUBSCRIBER PLAYBOOK ACCESS',
        headline: `Get Issue #1 + Our Private Benchmark Archive`,
        primaryCtaText: 'Join Free & Read Issue #1',
      };
    }
    if (sec.type === 'product_offer') {
      return {
        ...sec,
        badge: 'NEW SUBSCRIBER WELCOME OFFER',
        headline: `Unlock All-Access Pro Briefings & Full Playbook Library`,
        primaryCtaText: `Join Pro Membership — ${ctx.pricePoint}`,
      };
    }
  }

  return sec;
}

export function buildTemplateFunnelBundle(
  templateId: PageArchitectFunnelTemplateMeta['id'],
  ctx: CreativeDirectorContext,
  destinationLinks?: FunnelDestinationConfig
): {
  meta: PageArchitectFunnelTemplateMeta;
  funnelPages: FunnelStep[];
  pageSectionsMap: Record<string, SectionData[]>;
} {
  const meta =
    PAGE_ARCHITECT_FUNNEL_TEMPLATES.find((t) => t.id === templateId) ||
    PAGE_ARCHITECT_FUNNEL_TEMPLATES[0];

  const funnelPages = buildFunnelPlanFromPreset(templateId, ctx);
  const rawSectionsMap: Record<string, SectionData[]> = {};

  for (const page of funnelPages) {
    const baseSections = generatePageSectionsForStep(page, funnelPages, ctx);
    rawSectionsMap[page.id] = baseSections.map((sec) => {
      const isFooter = sec.type === 'footer';
      const resolvedImage = resolveTemplateSectionImage(templateId, sec.type, ctx);
      const tailored = tailorSectionCopyForTemplate(templateId, sec, ctx);

      return {
        ...tailored,
        bgColor: isFooter ? meta.palette.footerBgColor : meta.palette.bgColor,
        surfaceColor: meta.palette.surfaceColor,
        textColor: meta.palette.textColor,
        mutedTextColor: meta.palette.mutedTextColor,
        accentColor: meta.palette.accentColor,
        accentTextColor: meta.palette.accentTextColor,
        fontFamily: meta.palette.fontFamily,
        ...(resolvedImage
          ? {
              imageUrl: resolvedImage,
              ...(sec.type === 'hero' || sec.type === 'cta' ? { bgImageUrl: resolvedImage } : {}),
            }
          : {}),
      };
    });
  }

  const pageSectionsMap = applyDestinationLinksToSectionsMap(rawSectionsMap, destinationLinks);

  return {
    meta,
    funnelPages,
    pageSectionsMap,
  };
}
