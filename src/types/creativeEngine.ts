export type CreativeAspectRatio = '1:1' | '9:16' | '16:9' | '4:5';

export type CreativeArchetype = 
  | 'direct_response'
  | 'minimal_editorial'
  | 'cyber_tech'
  | 'luxury_bold'
  | 'high_converting_sales'
  | 'social_proof'
  | 'dynamic_crimson_wave'
  | 'corporate_split_swoop'
  | 'hospitality_flyer_shield'
  | 'editorial_carousel_master'
  | 'minimal_gradient_quote'
  | 'tech_saas_bento';

export interface CreativeColorPalette {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  accent: string;
  bg?: string;
  text?: string;
  background?: string;
  surface?: string;
  textPrimary?: string;
  textSecondary?: string;
  border?: string;
  badgeBg?: string;
  badgeText?: string;
}

export interface CreativeDesignVariant {
  id: string;
  title: string;
  aspectRatio: CreativeAspectRatio;
  archetype: CreativeArchetype;
  palette: CreativeColorPalette;
  headline: {
    prefix?: string;
    mainText: string;
    focusScriptWord?: string;
    suffix?: string;
  };
  subhead: string;
  bulletPoints: string[];
  ctaButton: {
    text: string;
    style?: string;
    icon?: string;
  };
  images: {
    heroUrl?: string;
    backgroundUrl?: string;
    overlayGradient?: string;
    primaryUrl?: string;
    primarySlot?: string;
    secondaryUrl?: string;
    secondarySlot?: string;
  };
  meta: {
    category?: string;
    urgencyTag?: string;
    ratingText?: string;
    authorOrBrand?: string;
    categoryTag?: string;
    slideCounter?: string;
  };
  badge?: {
    text: string;
    variant?: string;
    type?: string;
    discountValue?: string;
  };
  contactInfo?: {
    website?: string;
    phone?: string;
  };
  decorative?: {
    showVectorLoop?: boolean;
    showDoodleArrow?: boolean;
    doodleArrowLabel?: string;
    showPerimeterFrame?: boolean;
    showDotGrid?: boolean;
  };
  typography?: {
    headingFont?: string;
    accentFont?: string;
  };
}
