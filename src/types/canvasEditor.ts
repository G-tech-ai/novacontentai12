export type CanvasFormatPresetId =
  | 'instagram_post'
  | 'instagram_story'
  | 'facebook_post'
  | 'facebook_cover'
  | 'linkedin_post'
  | 'linkedin_banner'
  | 'youtube_thumbnail'
  | 'youtube_banner'
  | 'pinterest_pin'
  | 'presentation_slide'
  | 'custom';

export interface CanvasFormatPreset {
  id: CanvasFormatPresetId;
  label: string;
  category: 'Social Media' | 'Covers & Banners' | 'Video & Editorial' | 'Custom';
  width: number;
  height: number;
  description: string;
}

export type CanvasShapeKind =
  | 'rectangle'
  | 'square'
  | 'circle'
  | 'rounded_pill'
  | 'triangle'
  | 'polygon_hex'
  | 'star'
  | 'line'
  | 'arrow'
  | 'badge_ribbon'
  | 'frame_outline';

export type CanvasTextureKind = 'none' | 'dots' | 'grid' | 'diagonal' | 'paper';

export type CanvasImageFilterPreset =
  | 'none'
  | 'vivid'
  | 'editorial_bw'
  | 'warm_film'
  | 'cool_slate'
  | 'high_contrast';

export interface CanvasShadowConfig {
  enabled: boolean;
  color: string;
  blur: number;
  offsetX: number;
  offsetY: number;
}

export interface CanvasBackground {
  mode: 'solid' | 'gradient' | 'image';
  color: string;
  opacity: number;
  gradientStart: string;
  gradientEnd: string;
  gradientAngle: number;
  imageUrl: string;
  imageOpacity: number;
  imageFit: 'cover' | 'contain';
  overlayColor: string;
  overlayOpacity: number;
  overlayGradient: string;
  blur: number;
  texture: CanvasTextureKind;
}

export interface CanvasElementBase {
  id: string;
  type: 'text' | 'image' | 'shape';
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  locked?: boolean;
  hidden?: boolean;
  groupId?: string;
  blur?: number;
  shadow: CanvasShadowConfig;
}

export interface TextCanvasElement extends CanvasElementBase {
  type: 'text';
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number;
  fontStyle: 'normal' | 'italic';
  textDecoration: 'none' | 'underline';
  textAlign: 'left' | 'center' | 'right';
  color: string;
  letterSpacing: number;
  lineHeight: number;
  backgroundColor: string;
  backgroundPadding: number;
  borderRadius: number;
}

export interface ImageCanvasElement extends CanvasElementBase {
  type: 'image';
  src: string;
  objectFit: 'cover' | 'contain';
  flipX: boolean;
  flipY: boolean;
  borderRadius: number;
  borderWidth: number;
  borderColor: string;
  cropX: number; // -40 to 40 (%)
  cropY: number; // -40 to 40 (%)
  cropZoom: number; // 1 to 2.5
  filterPreset: CanvasImageFilterPreset;
  filterBrightness: number; // 50..160
  filterContrast: number; // 50..160
  filterSaturate: number; // 0..200
  filterGrayscale: number; // 0..100
  filterSepia: number; // 0..100
}

export interface ShapeCanvasElement extends CanvasElementBase {
  type: 'shape';
  shapeKind: CanvasShapeKind;
  fillColor: string;
  fillOpacity: number;
  strokeColor: string;
  strokeWidth: number;
  borderRadius: number;
}

export type CanvasElement = TextCanvasElement | ImageCanvasElement | ShapeCanvasElement;

export interface CanvasDocument {
  id: string;
  name: string;
  formatId: CanvasFormatPresetId;
  formatLabel: string;
  width: number;
  height: number;
  sourceConceptId?: string;
  background: CanvasBackground;
  elements: CanvasElement[];
  recentColors: string[];
  createdAt: string;
  updatedAt: string;
}

export type CanvasExportFormat = 'png' | 'jpg' | 'pdf';

export interface CanvasTemplatePreset {
  id: string;
  name: string;
  category: string;
  previewBg: string;
  previewAccent: string;
  description: string;
  build: (width: number, height: number, brandName: string, accentColor: string, sampleImages: string[]) => {
    background: CanvasBackground;
    elements: CanvasElement[];
  };
}
