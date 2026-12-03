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

export type TemplateFunnelCategory = 'webinar' | 'product_sales' | 'hybrid';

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
