import { toCanvas, toJpeg, toPng } from 'html-to-image';
import { safeStorage } from '../utils/safeStorage';
import { AD_FORMAT_SPECS, CreativeConcept } from './adCreativeService';
import {
  CanvasBackground,
  CanvasDocument,
  CanvasElement,
  CanvasExportFormat,
  CanvasFormatPreset,
  CanvasFormatPresetId,
  CanvasImageFilterPreset,
  CanvasShapeKind,
  CanvasTemplatePreset,
  ImageCanvasElement,
  ShapeCanvasElement,
  TextCanvasElement,
} from '../types/canvasEditor';

export const CANVAS_FORMAT_PRESETS: CanvasFormatPreset[] = [
  {
    id: 'instagram_post',
    label: 'Instagram Post',
    category: 'Social Media',
    width: 1080,
    height: 1080,
    description: 'Square 1:1 feed graphic',
  },
  {
    id: 'instagram_story',
    label: 'Instagram Story',
    category: 'Social Media',
    width: 1080,
    height: 1920,
    description: 'Vertical 9:16 story & reel frame',
  },
  {
    id: 'facebook_post',
    label: 'Facebook Post',
    category: 'Social Media',
    width: 1200,
    height: 630,
    description: 'Landscape 1.91:1 feed & link card',
  },
  {
    id: 'facebook_cover',
    label: 'Facebook Cover',
    category: 'Covers & Banners',
    width: 820,
    height: 312,
    description: 'Page header banner',
  },
  {
    id: 'linkedin_post',
    label: 'LinkedIn Post',
    category: 'Social Media',
    width: 1200,
    height: 1200,
    description: 'High-clarity square B2B carousel',
  },
  {
    id: 'linkedin_banner',
    label: 'LinkedIn Banner',
    category: 'Covers & Banners',
    width: 1584,
    height: 396,
    description: 'Profile & company backdrop',
  },
  {
    id: 'youtube_thumbnail',
    label: 'YouTube Thumbnail',
    category: 'Video & Editorial',
    width: 1280,
    height: 720,
    description: 'Widescreen 16:9 video cover',
  },
  {
    id: 'youtube_banner',
    label: 'YouTube Channel Banner',
    category: 'Covers & Banners',
    width: 2560,
    height: 1440,
    description: 'Full 16:9 channel artwork',
  },
  {
    id: 'pinterest_pin',
    label: 'Pinterest Pin',
    category: 'Video & Editorial',
    width: 1000,
    height: 1500,
    description: 'Tall 2:3 discovery pin',
  },
  {
    id: 'presentation_slide',
    label: 'Presentation Slide',
    category: 'Video & Editorial',
    width: 1920,
    height: 1080,
    description: 'Full HD 16:9 pitch deck slide',
  },
  {
    id: 'custom',
    label: 'Custom Dimensions',
    category: 'Custom',
    width: 1200,
    height: 900,
    description: 'Define exact width × height in pixels',
  },
];

export interface CanvasFontOption {
  label: string;
  value: string;
  category: 'Sans' | 'Serif' | 'Display' | 'Mono';
}

export const CANVAS_FONTS: CanvasFontOption[] = [
  { label: 'Plus Jakarta Sans', value: "'Plus Jakarta Sans', sans-serif", category: 'Sans' },
  { label: 'DM Sans', value: "'DM Sans', sans-serif", category: 'Sans' },
  { label: 'Manrope', value: "'Manrope', sans-serif", category: 'Sans' },
  { label: 'Montserrat', value: "'Montserrat', sans-serif", category: 'Sans' },
  { label: 'Outfit', value: "'Outfit', sans-serif", category: 'Display' },
  { label: 'Oswald', value: "'Oswald', sans-serif", category: 'Display' },
  { label: 'Playfair Display', value: "'Playfair Display', serif", category: 'Serif' },
  { label: 'Lora', value: "'Lora', serif", category: 'Serif' },
  { label: 'Cormorant Garamond', value: "'Cormorant Garamond', serif", category: 'Serif' },
  { label: 'JetBrains Mono', value: "'JetBrains Mono', monospace", category: 'Mono' },
];

export function ensureCanvasGoogleFontsLoaded(): void {
  if (typeof document === 'undefined') return;
  const id = 'novacontent-canvas-editor-fonts';
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href =
    'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=DM+Sans:ital,wght@0,400;0,500;0,700;0,800;1,400&family=Lora:ital,wght@0,400;0,600;0,700;1,400&family=Manrope:wght@400;600;700;800&family=Montserrat:wght@400;600;700;800;900&family=Oswald:wght@500;600;700&family=Outfit:wght@500;700;800;900&display=swap';
  document.head.appendChild(link);
}

export const CANVAS_GRADIENT_PRESETS: Array<{
  id: string;
  label: string;
  start: string;
  end: string;
  angle: number;
}> = [
  { id: 'obsidian', label: 'Obsidian Slate', start: '#090D16', end: '#1E293B', angle: 135 },
  { id: 'sunrise', label: 'Warm Amber Flame', start: '#FF9B35', end: '#F36D78', angle: 135 },
  { id: 'cobalt', label: 'Cobalt Surge', start: '#1D4ED8', end: '#06B6D4', angle: 135 },
  { id: 'emerald', label: 'Forest Mint', start: '#064E3B', end: '#10B981', angle: 145 },
  { id: 'alabaster', label: 'Warm Paper', start: '#FAF8F5', end: '#EDE7DC', angle: 160 },
  { id: 'noir_gold', label: 'Midnight Bronze', start: '#111115', end: '#78350F', angle: 135 },
];

export const CANVAS_COLOR_SWATCHES = [
  '#FFFFFF',
  '#FAF8F5',
  '#17191D',
  '#090D16',
  '#0F172A',
  '#FF9B35',
  '#F36D78',
  '#2563EB',
  '#0284C7',
  '#10B981',
  '#047857',
  '#EA580C',
  '#E11D48',
  '#7C3AED',
  '#FACC15',
  '#64748B',
];

export const IMAGE_FILTER_PRESETS: Record<
  CanvasImageFilterPreset,
  { label: string; brightness: number; contrast: number; saturate: number; grayscale: number; sepia: number }
> = {
  none: { label: 'Original', brightness: 100, contrast: 100, saturate: 100, grayscale: 0, sepia: 0 },
  vivid: { label: 'Vivid Punch', brightness: 106, contrast: 116, saturate: 135, grayscale: 0, sepia: 0 },
  editorial_bw: { label: 'Editorial B&W', brightness: 102, contrast: 124, saturate: 0, grayscale: 100, sepia: 0 },
  warm_film: { label: 'Warm Film', brightness: 104, contrast: 106, saturate: 112, grayscale: 0, sepia: 28 },
  cool_slate: { label: 'Cool Studio', brightness: 98, contrast: 112, saturate: 85, grayscale: 12, sepia: 0 },
  high_contrast: { label: 'Crisp Dramatic', brightness: 95, contrast: 138, saturate: 110, grayscale: 0, sepia: 0 },
};

export function genCanvasId(prefix = 'el'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createDefaultBackground(overrides?: Partial<CanvasBackground>): CanvasBackground {
  return {
    mode: 'solid',
    color: '#FFFFFF',
    opacity: 1,
    gradientStart: '#090D16',
    gradientEnd: '#1E293B',
    gradientAngle: 135,
    imageUrl: '',
    imageOpacity: 1,
    imageFit: 'cover',
    overlayColor: '#090D16',
    overlayOpacity: 0,
    overlayGradient: '',
    blur: 0,
    texture: 'none',
    ...overrides,
  };
}

export function createTextElement(overrides: Partial<TextCanvasElement> = {}): TextCanvasElement {
  return {
    id: genCanvasId('txt'),
    type: 'text',
    name: overrides.name || 'Text Layer',
    x: 120,
    y: 120,
    width: 640,
    height: 120,
    rotation: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    blur: 0,
    shadow: { enabled: false, color: '#00000080', blur: 12, offsetX: 0, offsetY: 4 },
    text: 'Double-click to edit text',
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    fontSize: 44,
    fontWeight: 800,
    fontStyle: 'normal',
    textDecoration: 'none',
    textAlign: 'left',
    color: '#17191D',
    letterSpacing: 0,
    lineHeight: 1.15,
    backgroundColor: 'transparent',
    backgroundPadding: 0,
    borderRadius: 12,
    ...overrides,
  };
}

export function createImageElement(src: string, overrides: Partial<ImageCanvasElement> = {}): ImageCanvasElement {
  return {
    id: genCanvasId('img'),
    type: 'image',
    name: overrides.name || 'Image Layer',
    x: 160,
    y: 160,
    width: 480,
    height: 360,
    rotation: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    blur: 0,
    shadow: { enabled: false, color: '#00000066', blur: 20, offsetX: 0, offsetY: 10 },
    src,
    objectFit: 'cover',
    flipX: false,
    flipY: false,
    borderRadius: 16,
    borderWidth: 0,
    borderColor: '#FFFFFF',
    cropX: 0,
    cropY: 0,
    cropZoom: 1,
    filterPreset: 'none',
    filterBrightness: 100,
    filterContrast: 100,
    filterSaturate: 100,
    filterGrayscale: 0,
    filterSepia: 0,
    ...overrides,
  };
}

export function createShapeElement(
  shapeKind: CanvasShapeKind = 'rectangle',
  overrides: Partial<ShapeCanvasElement> = {}
): ShapeCanvasElement {
  const defaultWidth = shapeKind === 'line' || shapeKind === 'arrow' ? 320 : shapeKind === 'rounded_pill' ? 280 : 220;
  const defaultHeight = shapeKind === 'line' ? 24 : shapeKind === 'arrow' ? 48 : shapeKind === 'rounded_pill' ? 72 : 220;
  return {
    id: genCanvasId('shp'),
    type: 'shape',
    name: overrides.name || `Shape (${shapeKind.replace(/_/g, ' ')})`,
    x: 200,
    y: 200,
    width: defaultWidth,
    height: defaultHeight,
    rotation: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    blur: 0,
    shadow: { enabled: false, color: '#00000055', blur: 16, offsetX: 0, offsetY: 6 },
    shapeKind,
    fillColor: '#FF9B35',
    fillOpacity: 1,
    strokeColor: '#17191D',
    strokeWidth: shapeKind === 'line' || shapeKind === 'arrow' || shapeKind === 'frame_outline' ? 6 : 0,
    borderRadius: shapeKind === 'rounded_pill' ? 999 : shapeKind === 'rectangle' || shapeKind === 'square' ? 18 : 0,
    ...overrides,
  };
}

export function createBlankCanvasDocument(params: {
  preset: CanvasFormatPreset;
  customWidth?: number;
  customHeight?: number;
  name?: string;
}): CanvasDocument {
  const width =
    params.preset.id === 'custom'
      ? Math.max(200, Math.min(4096, Math.round(params.customWidth || params.preset.width)))
      : params.preset.width;
  const height =
    params.preset.id === 'custom'
      ? Math.max(200, Math.min(4096, Math.round(params.customHeight || params.preset.height)))
      : params.preset.height;
  const now = new Date().toISOString();

  return {
    id: genCanvasId('canvas'),
    name: (params.name || '').trim() || `Untitled ${params.preset.label}`,
    formatId: params.preset.id,
    formatLabel: params.preset.id === 'custom' ? `Custom (${width} × ${height})` : params.preset.label,
    width,
    height,
    background: createDefaultBackground({ mode: 'solid', color: '#FFFFFF' }),
    elements: [],
    recentColors: ['#17191D', '#FFFFFF', '#FF9B35', '#2563EB', '#10B981'],
    createdAt: now,
    updatedAt: now,
  };
}

function getExactDimensionsForAdFormat(format: CreativeConcept['format']): { width: number; height: number; formatId: CanvasFormatPresetId } {
  switch (format) {
    case '9:16':
      return { width: 1080, height: 1920, formatId: 'instagram_story' };
    case '4:5':
      return { width: 1080, height: 1350, formatId: 'custom' };
    case '1.91:1':
      return { width: 1200, height: 630, formatId: 'facebook_post' };
    case '16:9':
      return { width: 1280, height: 720, formatId: 'youtube_thumbnail' };
    case '2:3':
      return { width: 1000, height: 1500, formatId: 'pinterest_pin' };
    case '1:1':
    default:
      return { width: 1080, height: 1080, formatId: 'instagram_post' };
  }
}

export function conceptToCanvasDocument(
  concept: CreativeConcept,
  businessName: string,
  logoUrl?: string
): CanvasDocument {
  const { width, height, formatId } = getExactDimensionsForAdFormat(concept.format);
  const spec = AD_FORMAT_SPECS[concept.format] || AD_FORMAT_SPECS['1:1'];
  const isWide = width > height * 1.25;
  const isTall = height > width * 1.3;
  const primary = concept.palette.primary || '#FF9B35';
  const accent = concept.palette.accent || '#10B981';
  const surfaceBg = concept.styleType === 'editorial_magazine_cover' ? '#FAF8F5' : concept.palette.bg || '#090D16';
  const inkColor =
    concept.styleType === 'editorial_magazine_cover'
      ? '#0F172A'
      : concept.palette.text || '#FFFFFF';
  const scrimAlpha = Math.min(0.88, Math.max(0.28, (concept.scrimDarkness ?? 72) / 100));

  const pad = Math.round(Math.min(width, height) * 0.068);
  const elements: CanvasElement[] = [];

  // 1. Visual media layer matching layout geometry
  if (concept.styleType === 'split_editorial') {
    const imgX = isTall ? 0 : Math.round(width * 0.58);
    const imgY = 0;
    const imgW = isTall ? width : Math.round(width * 0.42);
    const imgH = isTall ? Math.round(height * 0.38) : height;
    if (concept.bgImageUrl) {
      elements.push(
        createImageElement(concept.bgImageUrl, {
          name: 'Split Showcase Photo',
          x: imgX,
          y: imgY,
          width: imgW,
          height: imgH,
          borderRadius: 0,
        })
      );
    }
  } else if (
    concept.styleType === 'testimonial_spotlight' ||
    concept.styleType === 'editorial_magazine_cover' ||
    concept.styleType === 'browser_mockup_spotlight'
  ) {
    if (concept.bgImageUrl) {
      const boxW = isWide ? Math.round(width * 0.42) : width - pad * 2;
      const boxH = isWide ? height - pad * 3 : Math.round(height * 0.34);
      const boxX = isWide ? width - pad - boxW : pad;
      const boxY = isWide ? Math.round(pad * 1.5) : concept.styleType === 'editorial_magazine_cover' ? Math.round(height * 0.48) : Math.round(pad * 1.9);
      elements.push(
        createImageElement(concept.bgImageUrl, {
          name: 'Framed Visual Photo',
          x: boxX,
          y: boxY,
          width: boxW,
          height: boxH,
          borderRadius: 20,
          borderWidth: 2,
          borderColor: 'rgba(255,255,255,0.18)',
        })
      );
    }
  } else if (concept.styleType === 'diagonal_offer_burst' && concept.bgImageUrl) {
    elements.push(
      createImageElement(concept.bgImageUrl, {
        name: 'Featured Offer Photo',
        x: isWide ? Math.round(width * 0.52) : 0,
        y: 0,
        width: isWide ? Math.round(width * 0.48) : width,
        height: isWide ? height : Math.round(height * 0.44),
        borderRadius: 0,
        opacity: 0.9,
      })
    );
    elements.push(
      createShapeElement('line', {
        name: 'Accent Divider Stripe',
        x: 0,
        y: isWide ? height - 16 : Math.round(height * 0.435),
        width,
        height: 16,
        strokeColor: primary,
        strokeWidth: 8,
        fillColor: primary,
      })
    );
  } else if (
    (concept.styleType === 'metric_proof_card' ||
      concept.styleType === 'comparison_before_after' ||
      concept.styleType === 'blueprint_3step_flow') &&
    concept.bgImageUrl
  ) {
    elements.push(
      createImageElement(concept.bgImageUrl, {
        name: 'Featured Visual Thumbnail',
        x: width - pad - Math.round(width * 0.24),
        y: pad + 82,
        width: Math.round(width * 0.24),
        height: Math.round(Math.min(height * 0.22, 200)),
        borderRadius: 16,
        borderWidth: 2,
        borderColor: 'rgba(255,255,255,0.16)',
      })
    );
  }

  // Brand Header Logo or Monogram + Name
  const headerY = pad;
  if (logoUrl) {
    elements.push(
      createImageElement(logoUrl, {
        name: 'Brand Logo',
        x: pad,
        y: headerY,
        width: 110,
        height: 52,
        objectFit: 'contain',
        borderRadius: 8,
      })
    );
  } else {
    elements.push(
      createShapeElement('square', {
        name: 'Brand Monogram Badge',
        x: pad,
        y: headerY,
        width: 56,
        height: 56,
        fillColor: primary,
        borderRadius: 14,
      })
    );
    elements.push(
      createTextElement({
        name: 'Monogram Initials',
        x: pad,
        y: headerY + 12,
        width: 56,
        height: 36,
        text: (businessName || 'NC').slice(0, 2).toUpperCase(),
        fontSize: 24,
        fontWeight: 900,
        color: '#FFFFFF',
        textAlign: 'center',
      })
    );
  }

  elements.push(
    createTextElement({
      name: 'Brand Wordmark',
      x: pad + (logoUrl ? 124 : 74),
      y: headerY + 10,
      width: 420,
      height: 44,
      text: (businessName || 'Brand Studio').toUpperCase(),
      fontSize: isWide ? 24 : 28,
      fontWeight: 800,
      letterSpacing: 1.5,
      color: inkColor,
      textAlign: 'left',
    })
  );

  // Badge Pill
  if (concept.badgeText) {
    const badgeW = Math.min(340, Math.max(200, concept.badgeText.length * 16 + 44));
    elements.push(
      createTextElement({
        name: 'Offer / Proof Badge',
        x: width - pad - badgeW,
        y: headerY + 4,
        width: badgeW,
        height: 48,
        text: concept.badgeText.toUpperCase(),
        fontSize: 20,
        fontWeight: 800,
        letterSpacing: 1,
        color: '#FFFFFF',
        backgroundColor: primary,
        backgroundPadding: 12,
        borderRadius: 10,
        textAlign: 'center',
      })
    );
  }

  // Copy Block Geometry
  const copyX = pad;
  const copyWidth =
    concept.styleType === 'split_editorial' && !isTall
      ? Math.round(width * 0.5)
      : isWide &&
        (concept.styleType === 'testimonial_spotlight' ||
          concept.styleType === 'editorial_magazine_cover' ||
          concept.styleType === 'browser_mockup_spotlight')
      ? Math.round(width * 0.46)
      : width - pad * 2;

  const copyStartY =
    concept.styleType === 'split_editorial' && isTall
      ? Math.round(height * 0.43)
      : concept.styleType === 'diagonal_offer_burst' && !isWide
      ? Math.round(height * 0.49)
      : isWide
      ? pad + 92
      : concept.styleType === 'testimonial_spotlight' || concept.styleType === 'browser_mockup_spotlight'
      ? Math.round(height * 0.52)
      : Math.round(height * 0.24);

  if (concept.eyebrow) {
    elements.push(
      createTextElement({
        name: 'Eyebrow Kicker',
        x: copyX,
        y: copyStartY,
        width: copyWidth,
        height: 40,
        text: concept.eyebrow.toUpperCase(),
        fontSize: isWide ? 20 : 24,
        fontWeight: 800,
        letterSpacing: 2,
        color: primary,
      })
    );
  }

  const headlineFont =
    concept.styleType === 'editorial_magazine_cover'
      ? "'Playfair Display', serif"
      : "'Plus Jakarta Sans', sans-serif";
  const headlineSize = isWide ? 48 : isTall ? 72 : 58;
  const headlineH = isWide ? 140 : isTall ? 260 : 210;

  elements.push(
    createTextElement({
      name: 'Headline',
      x: copyX,
      y: copyStartY + (concept.eyebrow ? 48 : 0),
      width: copyWidth,
      height: headlineH,
      text: concept.headline,
      fontFamily: headlineFont,
      fontSize: headlineSize,
      fontWeight: 900,
      lineHeight: 1.08,
      color: inkColor,
    })
  );

  elements.push(
    createTextElement({
      name: 'Subheadline',
      x: copyX,
      y: copyStartY + (concept.eyebrow ? 48 : 0) + headlineH + 16,
      width: copyWidth,
      height: isWide ? 90 : 120,
      text: concept.subheadline,
      fontSize: isWide ? 23 : 29,
      fontWeight: 500,
      lineHeight: 1.38,
      opacity: 0.88,
      color: inkColor,
    })
  );

  // Proof Points when space permits
  if (!isWide && concept.proofPoints?.length > 0 && concept.styleType !== 'editorial_magazine_cover') {
    const bulletText = concept.proofPoints
      .slice(0, 3)
      .map((pt) => `✓  ${pt}`)
      .join('\n');
    elements.push(
      createTextElement({
        name: 'Proof Bullets',
        x: copyX,
        y: copyStartY + (concept.eyebrow ? 48 : 0) + headlineH + 150,
        width: copyWidth,
        height: 150,
        text: bulletText,
        fontSize: 25,
        fontWeight: 600,
        lineHeight: 1.55,
        color: inkColor,
      })
    );
  }

  // Primary CTA Button (Shape + Label OR Text Button with Background)
  const ctaW = Math.min(440, Math.max(260, (concept.ctaText || 'Get Started').length * 19 + 72));
  const ctaH = isWide ? 68 : 82;
  const ctaY = height - pad - ctaH;

  elements.push(
    createTextElement({
      name: 'Primary CTA Button',
      x: copyX,
      y: ctaY,
      width: ctaW,
      height: ctaH,
      text: `${concept.ctaText}  →`,
      fontSize: isWide ? 24 : 28,
      fontWeight: 800,
      color: '#FFFFFF',
      backgroundColor: primary,
      backgroundPadding: 18,
      borderRadius: 16,
      textAlign: 'center',
      lineHeight: 1.35,
    })
  );

  const usesBackdropImage =
    concept.styleType === 'full_bleed' || concept.styleType === 'minimal_authority';

  const now = new Date().toISOString();
  return {
    id: genCanvasId('canvas'),
    name: `${concept.title} (${spec.label})`,
    formatId,
    formatLabel: `${spec.label} (${width} × ${height})`,
    width,
    height,
    sourceConceptId: concept.id,
    background: createDefaultBackground({
      mode: usesBackdropImage && concept.bgImageUrl ? 'image' : 'solid',
      color: surfaceBg,
      imageUrl: usesBackdropImage ? concept.bgImageUrl : '',
      overlayColor: '#06080F',
      overlayOpacity: usesBackdropImage ? scrimAlpha : 0,
      texture: concept.styleType === 'blueprint_3step_flow' ? 'dots' : concept.styleType === 'metric_proof_card' ? 'grid' : 'none',
    }),
    elements,
    recentColors: Array.from(new Set([primary, accent, surfaceBg, inkColor, '#FFFFFF', '#FF9B35'])),
    createdAt: now,
    updatedAt: now,
  };
}

export const CANVAS_DESIGN_TEMPLATES: CanvasTemplatePreset[] = [
  {
    id: 'tpl_bold_launch',
    name: 'Product Launch Hero',
    category: 'Launch & Ads',
    previewBg: '#090D16',
    previewAccent: '#FF9B35',
    description: 'High-contrast dark stage with bold display typography and accent badge',
    build: (w, h, brandName, accent, imgs) => {
      const pad = Math.round(Math.min(w, h) * 0.08);
      return {
        background: createDefaultBackground({
          mode: imgs[0] ? 'image' : 'gradient',
          color: '#090D16',
          gradientStart: '#090D16',
          gradientEnd: '#1E293B',
          gradientAngle: 135,
          imageUrl: imgs[0] || '',
          overlayColor: '#06080F',
          overlayOpacity: 0.72,
        }),
        elements: [
          createTextElement({
            name: 'Brand Kicker',
            x: pad,
            y: pad,
            width: w - pad * 2,
            height: 44,
            text: `${brandName.toUpperCase()} · NEW RELEASE`,
            fontSize: Math.round(Math.min(w, h) * 0.025),
            fontWeight: 800,
            letterSpacing: 3,
            color: accent || '#FF9B35',
          }),
          createTextElement({
            name: 'Main Headline',
            x: pad,
            y: Math.round(h * 0.3),
            width: w - pad * 2,
            height: Math.round(h * 0.28),
            text: 'Launch Faster With Total Creative Control',
            fontSize: Math.round(Math.min(w, h) * 0.068),
            fontWeight: 900,
            lineHeight: 1.05,
            color: '#FFFFFF',
          }),
          createTextElement({
            name: 'Subtitle',
            x: pad,
            y: Math.round(h * 0.6),
            width: Math.round((w - pad * 2) * 0.85),
            height: 110,
            text: 'Built for modern founders and high-velocity creative teams.',
            fontSize: Math.round(Math.min(w, h) * 0.03),
            fontWeight: 500,
            color: '#E2E8F0',
          }),
          createTextElement({
            name: 'CTA Button',
            x: pad,
            y: h - pad - 82,
            width: 300,
            height: 76,
            text: 'Get Started Now →',
            fontSize: 26,
            fontWeight: 800,
            color: '#FFFFFF',
            backgroundColor: accent || '#FF9B35',
            backgroundPadding: 16,
            borderRadius: 14,
            textAlign: 'center',
          }),
        ],
      };
    },
  },
  {
    id: 'tpl_editorial_quote',
    name: 'Editorial Authority Quote',
    category: 'Editorial & LinkedIn',
    previewBg: '#FAF8F5',
    previewAccent: '#17191D',
    description: 'Warm parchment paper look with serif quote and hairline border frame',
    build: (w, h, brandName, accent) => {
      const pad = Math.round(Math.min(w, h) * 0.09);
      return {
        background: createDefaultBackground({
          mode: 'solid',
          color: '#FAF8F5',
          texture: 'paper',
        }),
        elements: [
          createShapeElement('frame_outline', {
            name: 'Editorial Frame Border',
            x: Math.round(pad * 0.45),
            y: Math.round(pad * 0.45),
            width: w - Math.round(pad * 0.9),
            height: h - Math.round(pad * 0.9),
            fillColor: 'transparent',
            fillOpacity: 0,
            strokeColor: '#17191D',
            strokeWidth: 2,
            borderRadius: 20,
            opacity: 0.2,
          }),
          createTextElement({
            name: 'Quote Mark',
            x: pad,
            y: pad,
            width: 120,
            height: 90,
            text: '“',
            fontFamily: "'Playfair Display', serif",
            fontSize: Math.round(Math.min(w, h) * 0.11),
            fontWeight: 700,
            color: accent || '#FF9B35',
          }),
          createTextElement({
            name: 'Quote Statement',
            x: pad,
            y: Math.round(h * 0.28),
            width: w - pad * 2,
            height: Math.round(h * 0.4),
            text: 'Clarity converts faster than noise. Design systems scale trust.',
            fontFamily: "'Playfair Display', serif",
            fontSize: Math.round(Math.min(w, h) * 0.062),
            fontWeight: 700,
            lineHeight: 1.15,
            color: '#17191D',
          }),
          createShapeElement('line', {
            name: 'Divider Rule',
            x: pad,
            y: h - pad - 88,
            width: 160,
            height: 12,
            strokeColor: accent || '#FF9B35',
            strokeWidth: 5,
            fillColor: accent || '#FF9B35',
          }),
          createTextElement({
            name: 'Author Attribution',
            x: pad,
            y: h - pad - 56,
            width: w - pad * 2,
            height: 44,
            text: `${brandName} · Brand Architecture`,
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: Math.round(Math.min(w, h) * 0.022),
            fontWeight: 700,
            letterSpacing: 1.5,
            color: '#475569',
          }),
        ],
      };
    },
  },
  {
    id: 'tpl_youtube_impact',
    name: 'Creator Video Thumbnail',
    category: 'YouTube & Video',
    previewBg: '#111827',
    previewAccent: '#EF4444',
    description: 'High-CTR split graphic built for 1280×720 thumbnails and slides',
    build: (w, h, _brandName, accent, imgs) => {
      const pad = Math.round(Math.min(w, h) * 0.07);
      return {
        background: createDefaultBackground({
          mode: 'gradient',
          gradientStart: '#0F172A',
          gradientEnd: '#1E1B4B',
          gradientAngle: 120,
        }),
        elements: [
          ...(imgs[0]
            ? [
                createImageElement(imgs[0], {
                  name: 'Right Spotlight Visual',
                  x: Math.round(w * 0.5),
                  y: pad,
                  width: Math.round(w * 0.5) - pad,
                  height: h - pad * 2,
                  borderRadius: 24,
                  borderWidth: 4,
                  borderColor: '#FFFFFF',
                }),
              ]
            : []),
          createTextElement({
            name: 'Episode Badge',
            x: pad,
            y: pad,
            width: 240,
            height: 52,
            text: 'STEP-BY-STEP',
            fontSize: 22,
            fontWeight: 900,
            color: '#FFFFFF',
            backgroundColor: accent || '#EF4444',
            backgroundPadding: 10,
            borderRadius: 10,
            textAlign: 'center',
          }),
          createTextElement({
            name: 'Big Hook Headline',
            x: pad,
            y: Math.round(h * 0.28),
            width: Math.round(w * 0.42),
            height: Math.round(h * 0.48),
            text: '10X YOUR CREATIVE OUTPUT',
            fontFamily: "'Oswald', sans-serif",
            fontSize: Math.round(Math.min(w, h) * 0.115),
            fontWeight: 700,
            lineHeight: 1.02,
            color: '#FFFFFF',
          }),
          createShapeElement('arrow', {
            name: 'Pointer Arrow',
            x: Math.round(w * 0.4),
            y: Math.round(h * 0.72),
            width: 140,
            height: 54,
            strokeColor: '#FACC15',
            strokeWidth: 8,
            fillColor: '#FACC15',
            rotation: -12,
          }),
        ],
      };
    },
  },
  {
    id: 'tpl_live_webinar',
    name: 'Live Workshop & Event',
    category: 'Events & Stories',
    previewBg: '#064E3B',
    previewAccent: '#34D399',
    description: 'Clean structured invitation with date chip, presenter visual, and RSVP button',
    build: (w, h, brandName, _accent, imgs) => {
      const pad = Math.round(Math.min(w, h) * 0.08);
      return {
        background: createDefaultBackground({
          mode: 'gradient',
          gradientStart: '#064E3B',
          gradientEnd: '#022C22',
          gradientAngle: 155,
          texture: 'dots',
        }),
        elements: [
          createTextElement({
            name: 'Live Event Pill',
            x: pad,
            y: pad,
            width: 280,
            height: 48,
            text: 'LIVE MASTERCLASS',
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 20,
            fontWeight: 700,
            color: '#022C22',
            backgroundColor: '#34D399',
            backgroundPadding: 10,
            borderRadius: 999,
            textAlign: 'center',
          }),
          createTextElement({
            name: 'Workshop Title',
            x: pad,
            y: Math.round(h * 0.22),
            width: w - pad * 2,
            height: Math.round(h * 0.28),
            text: `Inside ${brandName}: Live Growth Blueprint`,
            fontSize: Math.round(Math.min(w, h) * 0.062),
            fontWeight: 900,
            lineHeight: 1.08,
            color: '#FFFFFF',
          }),
          ...(imgs[1] || imgs[0]
            ? [
                createImageElement(imgs[1] || imgs[0], {
                  name: 'Event Feature Image',
                  x: pad,
                  y: Math.round(h * 0.52),
                  width: w - pad * 2,
                  height: Math.round(h * 0.24),
                  borderRadius: 20,
                }),
              ]
            : []),
          createTextElement({
            name: 'Reserve Seat CTA',
            x: pad,
            y: h - pad - 78,
            width: 340,
            height: 72,
            text: 'Save Your Seat Free →',
            fontSize: 24,
            fontWeight: 800,
            color: '#022C22',
            backgroundColor: '#FFFFFF',
            backgroundPadding: 14,
            borderRadius: 14,
            textAlign: 'center',
          }),
        ],
      };
    },
  },
  {
    id: 'tpl_stat_spotlight',
    name: 'KPI Metric Showcase',
    category: 'B2B & Proof',
    previewBg: '#0F172A',
    previewAccent: '#38BDF8',
    description: 'Data-driven proof card with giant tabular metric block',
    build: (w, h, brandName) => {
      const pad = Math.round(Math.min(w, h) * 0.08);
      return {
        background: createDefaultBackground({
          mode: 'solid',
          color: '#0F172A',
          texture: 'grid',
        }),
        elements: [
          createShapeElement('rectangle', {
            name: 'Metric Panel Card',
            x: pad,
            y: Math.round(h * 0.16),
            width: w - pad * 2,
            height: Math.round(h * 0.36),
            fillColor: '#1E293B',
            strokeColor: '#38BDF8',
            strokeWidth: 2,
            borderRadius: 24,
          }),
          createTextElement({
            name: 'Big Metric Value',
            x: pad + 36,
            y: Math.round(h * 0.2),
            width: w - pad * 2 - 72,
            height: Math.round(h * 0.2),
            text: '+340%',
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: Math.round(Math.min(w, h) * 0.13),
            fontWeight: 800,
            color: '#38BDF8',
          }),
          createTextElement({
            name: 'Metric Context',
            x: pad + 36,
            y: Math.round(h * 0.4),
            width: w - pad * 2 - 72,
            height: 64,
            text: 'AVERAGE CONVERSION LIFT AFTER 30 DAYS',
            fontSize: Math.round(Math.min(w, h) * 0.025),
            fontWeight: 700,
            letterSpacing: 1.5,
            color: '#CBD5E1',
          }),
          createTextElement({
            name: 'Supporting Statement',
            x: pad,
            y: Math.round(h * 0.58),
            width: w - pad * 2,
            height: 150,
            text: `Built with ${brandName} conversion architecture.`,
            fontSize: Math.round(Math.min(w, h) * 0.044),
            fontWeight: 800,
            color: '#FFFFFF',
          }),
        ],
      };
    },
  },
  {
    id: 'tpl_minimal_promo',
    name: 'Clean Minimal Offer Card',
    category: 'Ecommerce & Retail',
    previewBg: '#FFFFFF',
    previewAccent: '#17191D',
    description: 'Studio white canvas with rounded product card and clean geometric badge',
    build: (w, h, brandName, accent, imgs) => {
      const pad = Math.round(Math.min(w, h) * 0.08);
      return {
        background: createDefaultBackground({ mode: 'solid', color: '#F8F7F4' }),
        elements: [
          ...(imgs[2] || imgs[0]
            ? [
                createImageElement(imgs[2] || imgs[0], {
                  name: 'Product Showcase',
                  x: pad,
                  y: pad,
                  width: w - pad * 2,
                  height: Math.round(h * 0.44),
                  borderRadius: 24,
                }),
              ]
            : []),
          createTextElement({
            name: 'Collection Eyebrow',
            x: pad,
            y: Math.round(h * 0.56),
            width: w - pad * 2,
            height: 36,
            text: `${brandName.toUpperCase()} STUDIO EDITION`,
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: 2,
            color: '#64748B',
          }),
          createTextElement({
            name: 'Offer Title',
            x: pad,
            y: Math.round(h * 0.62),
            width: w - pad * 2,
            height: 140,
            text: 'Crafted For Daily Performance',
            fontSize: Math.round(Math.min(w, h) * 0.056),
            fontWeight: 900,
            color: '#17191D',
          }),
          createTextElement({
            name: 'Shop Now Button',
            x: pad,
            y: h - pad - 76,
            width: 280,
            height: 70,
            text: 'Explore Collection →',
            fontSize: 24,
            fontWeight: 800,
            color: '#FFFFFF',
            backgroundColor: accent || '#17191D',
            backgroundPadding: 14,
            borderRadius: 999,
            textAlign: 'center',
          }),
        ],
      };
    },
  },
];

// Local browser persistence for custom Canvas Editor projects (no Firestore schema changes)
function getCanvasStorageKey(projectId: string): string {
  return `novacontent_canvas_designs_${projectId || 'proj_default'}`;
}

export function loadSavedCanvasDesigns(projectId: string): CanvasDocument[] {
  try {
    const raw = safeStorage.getItem(getCanvasStorageKey(projectId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCanvasDesignToProject(projectId: string, doc: CanvasDocument): CanvasDocument[] {
  const existing = loadSavedCanvasDesigns(projectId);
  const updatedDoc: CanvasDocument = {
    ...doc,
    updatedAt: new Date().toISOString(),
  };
  const next = [updatedDoc, ...existing.filter((d) => d.id !== doc.id)].slice(0, 24);
  try {
    safeStorage.setItem(getCanvasStorageKey(projectId), JSON.stringify(next));
  } catch (err) {
    console.warn('Could not persist canvas design locally:', err);
  }
  return next;
}

export function deleteCanvasDesignFromProject(projectId: string, designId: string): CanvasDocument[] {
  const existing = loadSavedCanvasDesigns(projectId);
  const next = existing.filter((d) => d.id !== designId);
  try {
    safeStorage.setItem(getCanvasStorageKey(projectId), JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

// Pure TypeScript PDF 1.4 Generator embedding an exact-dimension JPEG XObject
function buildPdfBytesFromJpegDataUrl(jpegDataUrl: string, pixelWidth: number, pixelHeight: number): Blob {
  const base64 = jpegDataUrl.split(',')[1] || '';
  const binary = atob(base64);
  const jpegBytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    jpegBytes[i] = binary.charCodeAt(i);
  }

  // Also read natural raster dimensions from JPEG SOF marker if needed, or embed passed canvas dims
  // Scale page points cleanly at 72 dpi proportional to exact pixel aspect ratio (max 1440pt for PDF viewers)
  const ptScale = Math.min(1, 1440 / Math.max(pixelWidth, pixelHeight));
  const pageW = Math.max(100, Number((pixelWidth * ptScale).toFixed(2)));
  const pageH = Math.max(100, Number((pixelHeight * ptScale).toFixed(2)));

  // Extract SOF0/SOF2 width & height from JPEG bytes so PDF Image dictionary matches encoded buffer exact dims
  let imgW = pixelWidth;
  let imgH = pixelHeight;
  for (let i = 2; i < jpegBytes.length - 9; i += 1) {
    if (jpegBytes[i] === 0xff && (jpegBytes[i + 1] === 0xc0 || jpegBytes[i + 1] === 0xc2)) {
      imgH = (jpegBytes[i + 5] << 8) + jpegBytes[i + 6];
      imgW = (jpegBytes[i + 7] << 8) + jpegBytes[i + 8];
      break;
    }
  }

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let offset = 0;
  const xrefOffsets: number[] = [0];

  const pushStr = (s: string) => {
    const bytes = encoder.encode(s);
    chunks.push(bytes);
    offset += bytes.length;
  };
  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    offset += bytes.length;
  };

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  xrefOffsets.push(offset);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  xrefOffsets.push(offset);
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  xrefOffsets.push(offset);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  xrefOffsets.push(offset);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr('\nendstream\nendobj\n');

  const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
  xrefOffsets.push(offset);
  pushStr(`5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

  const xrefStart = offset;
  pushStr(`xref\n0 ${xrefOffsets.length}\n0000000000 65535 f \n`);
  for (let i = 1; i < xrefOffsets.length; i += 1) {
    pushStr(`${String(xrefOffsets[i]).padStart(10, '0')} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${xrefOffsets.length} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
  );

  return new Blob(chunks as BlobPart[], { type: 'application/pdf' });
}

export async function exportCanvasDocumentNode(params: {
  node: HTMLElement;
  format: CanvasExportFormat;
  width: number;
  height: number;
  fileName: string;
  qualityScale?: 1 | 2 | 3;
  jpegQuality?: number;
  transparentBg?: boolean;
}): Promise<void> {
  const {
    node,
    format,
    width,
    height,
    fileName,
    qualityScale = 1,
    jpegQuality = 0.94,
    transparentBg = false,
  } = params;
  const safeName = fileName.toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-|-$/g, '') || 'novacontent-design';

  if (format === 'png') {
    const dataUrl = await toPng(node, {
      width,
      height,
      pixelRatio: qualityScale,
      cacheBust: true,
      skipFonts: true,
      backgroundColor: transparentBg ? undefined : undefined,
    });
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${safeName}-${width * qualityScale}x${height * qualityScale}.png`;
    a.click();
    return;
  }

  if (format === 'jpg') {
    const dataUrl = await toJpeg(node, {
      width,
      height,
      pixelRatio: qualityScale,
      quality: jpegQuality,
      cacheBust: true,
      skipFonts: true,
      backgroundColor: '#FFFFFF',
    });
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${safeName}-${width * qualityScale}x${height * qualityScale}.jpg`;
    a.click();
    return;
  }

  // PDF Export: capture clean canvas -> JPEG -> embed exact dimensions PDF binary
  const canvas = await toCanvas(node, {
    width,
    height,
    pixelRatio: Math.min(2, qualityScale),
    cacheBust: true,
    skipFonts: true,
    backgroundColor: '#FFFFFF',
  });
  const jpegDataUrl = canvas.toDataURL('image/jpeg', Math.max(0.88, jpegQuality));
  const pdfBlob = buildPdfBytesFromJpegDataUrl(jpegDataUrl, width, height);
  const url = URL.createObjectURL(pdfBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.pdf`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
