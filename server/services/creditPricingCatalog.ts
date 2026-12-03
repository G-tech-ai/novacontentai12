/**
 * NovaContentAI — Authoritative Server-Side Operation & Plan Pricing Catalog (Phase 2B Preparation)
 *
 * Single source of truth for server-side operation costs.
 * Preserves existing server.ts CREDIT_COSTS values without silently altering customer prices.
 * Client-supplied numeric costs, credit balances, plan prices, and credit amounts are NEVER trusted.
 */

export class InvalidCreditOperationError extends Error {
  public readonly operationKey: string;
  public readonly statusCode = 400;
  public readonly errorCode = 'INVALID_CREDIT_OPERATION';

  constructor(operationKey: string) {
    super(
      `Unsupported or unrecognized credit operation "${operationKey}". Client-supplied costs are not permitted.`
    );
    this.name = 'InvalidCreditOperationError';
    this.operationKey = operationKey;
  }
}

/**
 * Existing server-side credit costs from server.ts CREDIT_COSTS, plus explicit catalog
 * mapping for frontend/AI actions currently missing from server.ts.
 *
 * NOTE ON INCONSISTENCIES FLAGGED FOR OWNER REVIEW (no silent price changes made):
 * - Brand Kit generation: server.ts CREDIT_COSTS has 5; BrandIdentityView.tsx:263 passes 10.
 * - Image edit: AuthContext CREDIT_COST_MAP has 3; server /api/design-engine/edit uses 2;
 *   /api/brand/image/edit uses 5; BrandIdentityView.tsx:478 passes 5; /api/v1/creatives/edit-with-prompt passed "ai_gen" (fell back to 1).
 * - Copywriting suite: server.ts CREDIT_COSTS has 3; CampaignStudioView.tsx:410 passes 5;
 *   /api/v1/copy/generate-suite currently charges 0 on server.
 * - Page Architect generation: landing_page/page_architect=10 in CREDIT_COSTS vs 5 in /api/page-architect/generate & blueprint-generate,
 *   2 in generate-site & ai-edit, 1 in plan, 3 in patch.
 */
export const SERVER_OPERATION_COSTS: Readonly<Record<string, number>> = Object.freeze({
  // Stage 1 — Blueprint / Launchpad / Strategy
  stage1_blueprint: 5,
  blueprint: 5,
  blueprint_gen: 5,
  idea: 5,
  idea_gen: 5,
  business_launchpad: 5,
  company_research: 5,
  campaign_strategy: 5,
  launchpad_plan: 5,
  launchpad_chat: 1,

  // Stage 2 — Brand Identity & Visuals
  stage2_brandkit: 5,
  brand: 5,
  brandkit: 5,
  brandkit_gen: 5,
  brand_dna: 5,
  logo_vector: 5,
  svg_logo: 5,
  brand_vault: 5,
  brand_image_generate: 5,
  brand_image_edit: 5,

  // Stage 3 — Websites, Page Architect & Products
  stage3_html: 10,
  website: 10,
  landing_page: 10,
  pure_html: 10,
  html_landing_page: 10,
  full_html_page: 10,
  website_builder: 10,
  page_architect: 10,
  page_architect_generate: 5,
  page_architect_blueprint_generate: 5,
  page_architect_generate_site: 2,
  page_architect_plan: 1,
  page_architect_chat: 1,
  page_architect_ai_edit: 2,
  page_architect_ai_transform: 2,
  page_architect_patch: 3,
  html_copilot_edit: 2,
  website_modifier: 2,
  section_regenerate: 2,
  page_pattern_generate: 5,
  page_pattern_swap: 2,
  products: 5,
  product_creator: 5,
  product_create: 5,
  product_description: 1,
  store: 5,
  storefront: 5,
  course_curriculum: 5,
  lead_magnets: 5,
  lead_magnet: 5,

  // Stage 4 — Ad Creatives & Design Engine
  stage4_adcreatives: 5,
  ad_creatives: 5,
  creative_design: 5,
  creative: 5,
  banner_suite: 5,
  facebook_ads: 3,
  google_ads: 3,
  image_gen: 5,
  image_edit: 3,
  design_engine_brief: 2,
  design_engine_generate: 5,
  design_engine_edit: 2,
  design_engine_variations: 5,
  design_engine_review: 2,
  design_engine_resize: 1,
  design_engine_campaign: 10,
  creative_ai_background: 3,

  // Stage 5 — Social & Direct-Response Copywriting
  stage5_socialcopy: 3,
  social_copy: 3,
  copywriting: 3,
  copywriting_suite: 3,
  copy_suite_generate: 3,
  funnel: 3,
  funnel_arch: 10,
  funnel_ai_stage: 3,
  webinar_ai_generate: 5,
  webinar_ai_strategy: 5,
  webinar_ai_section: 3,
  webinar_ai_slide: 1,
  repurpose: 3,
  content: 3,
  email_swipes: 3,
  email_suite: 3,
  email_outreach: 2,
  video_script: 3,
  sales_letter: 3,
  sales_copy: 3,
  copy_edit: 1,

  // Stage 6 — Leads, CRM & Co-Founder
  stage6_leads: 5,
  lead_scraper: 5,
  leads: 5,
  lead_discovery: 5,
  crm: 5,
  prospecting: 5,
  assistant: 1,
  academy: 1,
  co_founder: 1,
  co_founder_chat: 1,
  deliverables: 5,
});

/**
 * Resolves the authoritative integer credit cost for an operation key.
 * Rejects empty, unknown, or non-catalog operations instead of silently falling back to 1
 * or trusting client-supplied numbers.
 */
export function resolveServerOperationCost(rawOperationKey: unknown): {
  operationKey: string;
  cost: number;
} {
  if (typeof rawOperationKey !== 'string') {
    throw new InvalidCreditOperationError(String(rawOperationKey ?? ''));
  }

  const normalizedKey = rawOperationKey.trim().toLowerCase();
  if (!normalizedKey || !Object.prototype.hasOwnProperty.call(SERVER_OPERATION_COSTS, normalizedKey)) {
    throw new InvalidCreditOperationError(normalizedKey || '<empty>');
  }

  const cost = SERVER_OPERATION_COSTS[normalizedKey];
  if (!Number.isInteger(cost) || cost <= 0) {
    throw new InvalidCreditOperationError(normalizedKey);
  }

  return { operationKey: normalizedKey, cost };
}
