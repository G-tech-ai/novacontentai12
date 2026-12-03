import React, { useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  CreditCard,
  ExternalLink,
  Image as ImageIcon,
  Link2,
  Palette,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Wand2,
} from 'lucide-react';
import {
  ButtonAnimationType,
  CreativeDirectorContext,
  FunnelStep,
  PaymentProviderMode,
  SectionAnimationType,
  SectionData,
  SectionItem,
} from '../../../types/pageArchitect';
import { cn } from '../../../lib/utils';
import { toast } from 'react-toastify';

interface BlockInspectorPanelProps {
  section: SectionData;
  context: CreativeDirectorContext;
  funnelPages: FunnelStep[];
  onUpdateField: (id: string, field: keyof SectionData, value: any) => void;
  onUpdateFields: (id: string, patch: Partial<SectionData>) => void;
  onApplyStyleToAllSections: (patch: Partial<SectionData>) => void;
  onReplayAnimation: () => void;
  onRegenerateBlock: (customPrompt?: string) => void;
  isRegeneratingBlock?: boolean;
  onAddItem: () => void;
  onDeleteItem: (index: number) => void;
}

const COLOR_PRESETS = [
  {
    label: 'Obsidian',
    bgColor: '#06080F',
    surfaceColor: '#0B0F1A',
    textColor: '#FFFFFF',
    mutedTextColor: '#94A3B8',
    accentColor: '#FBBF24',
    accentTextColor: '#0F172A',
  },
  {
    label: 'Crisp White',
    bgColor: '#FFFFFF',
    surfaceColor: '#F8FAFC',
    textColor: '#0F172A',
    mutedTextColor: '#475569',
    accentColor: '#090D16',
    accentTextColor: '#FFFFFF',
  },
  {
    label: 'Soft Slate',
    bgColor: '#F1F5F9',
    surfaceColor: '#FFFFFF',
    textColor: '#0F172A',
    mutedTextColor: '#475569',
    accentColor: '#2563EB',
    accentTextColor: '#FFFFFF',
  },
  {
    label: 'Midnight Blue',
    bgColor: '#0B1120',
    surfaceColor: '#131C31',
    textColor: '#F8FAFC',
    mutedTextColor: '#94A3B8',
    accentColor: '#38BDF8',
    accentTextColor: '#0F172A',
  },
  {
    label: 'Warm Ivory',
    bgColor: '#FAF8F5',
    surfaceColor: '#FFFFFF',
    textColor: '#1C1917',
    mutedTextColor: '#57534E',
    accentColor: '#EA580C',
    accentTextColor: '#FFFFFF',
  },
];

const FONT_OPTIONS = [
  { label: 'Plus Jakarta Sans (Default)', value: "'Plus Jakarta Sans', sans-serif" },
  { label: 'Manrope', value: "'Manrope', sans-serif" },
  { label: 'DM Sans', value: "'DM Sans', sans-serif" },
  { label: 'Editorial Serif', value: "Georgia, 'Times New Roman', serif" },
  { label: 'JetBrains Mono', value: "'JetBrains Mono', monospace" },
];

const SECTION_ANIMATIONS: Array<{ value: SectionAnimationType; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'fade-in', label: 'Fade In' },
  { value: 'fade-up', label: 'Fade Up' },
  { value: 'fade-down', label: 'Fade Down' },
  { value: 'slide-left', label: 'Slide Left' },
  { value: 'slide-right', label: 'Slide Right' },
  { value: 'zoom-in', label: 'Zoom In' },
  { value: 'float-subtle', label: 'Subtle Float' },
];

const BUTTON_ANIMATIONS: Array<{ value: ButtonAnimationType; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'lift', label: 'Lift' },
  { value: 'scale', label: 'Scale' },
  { value: 'glow', label: 'Glow' },
  { value: 'pulse', label: 'Pulse' },
];

/**
 * Reads an image file from the user's computer as a Data URL.
 * Gracefully downscales very large photos (>1600px wide) so storage stays fast and reliable.
 */
function readImageFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = (ev) => {
      const rawUrl = ev.target?.result as string;
      if (!rawUrl) {
        reject(new Error('Empty file'));
        return;
      }
      // Keep SVG or modest files untouched
      if (file.type === 'image/svg+xml' || file.size < 450_000) {
        resolve(rawUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxDim = 1600;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.85);
        resolve(compressed);
      };
      img.onerror = () => resolve(rawUrl);
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const BlockInspectorPanel: React.FC<BlockInspectorPanelProps> = ({
  section,
  context,
  funnelPages,
  onUpdateField,
  onUpdateFields,
  onApplyStyleToAllSections,
  onReplayAnimation,
  onRegenerateBlock,
  isRegeneratingBlock = false,
  onAddItem,
  onDeleteItem,
}) => {
  const [subTab, setSubTab] = useState<'content' | 'style'>('content');

  const updateItem = (idx: number, patch: Partial<SectionItem>) => {
    const copy = [...(section.items || [])];
    if (!copy[idx]) return;
    copy[idx] = { ...copy[idx], ...patch };
    onUpdateField(section.id, 'items', copy);
  };

  const moveItem = (idx: number, dir: -1 | 1) => {
    const copy = [...(section.items || [])];
    const target = idx + dir;
    if (target < 0 || target >= copy.length) return;
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    onUpdateField(section.id, 'items', copy);
  };

  const handleUploadImage = async (
    file: File | undefined,
    field: 'bgImageUrl' | 'imageUrl' | 'logoUrl',
    label: string
  ) => {
    if (!file) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file);
      if (field === 'bgImageUrl') {
        onUpdateFields(section.id, {
          bgImageUrl: dataUrl,
          bgOverlayOpacity: section.bgOverlayOpacity ?? 65,
        });
      } else {
        onUpdateField(section.id, field, dataUrl);
      }
      toast.success(`${label} uploaded from your computer.`);
    } catch {
      toast.error('Could not load image file. Please try another PNG, JPG, or WebP.');
    }
  };

  const currentNavLinks =
    section.navLinks && section.navLinks.length > 0
      ? section.navLinks
      : ['Architecture', 'Capabilities', 'Proof', 'FAQ'];

  const currentFooterLinks =
    section.footerLinks && section.footerLinks.length > 0
      ? section.footerLinks
      : ['Privacy Policy', 'Terms of Service', 'Support'];

  const colorFields: Array<{
    key: keyof SectionData;
    label: string;
    fallback: string;
  }> = [
    { key: 'bgColor', label: 'Section Background', fallback: '#06080F' },
    { key: 'surfaceColor', label: 'Card Surface', fallback: '#0B0F1A' },
    { key: 'textColor', label: 'Heading & Text', fallback: '#FFFFFF' },
    { key: 'mutedTextColor', label: 'Body / Subtext', fallback: '#94A3B8' },
    { key: 'accentColor', label: 'Accent & Button', fallback: '#FBBF24' },
    { key: 'accentTextColor', label: 'Button Text', fallback: '#0F172A' },
  ];

  const handleApplyCurrentColorsToAll = () => {
    onApplyStyleToAllSections({
      bgColor: section.bgColor || '#06080F',
      surfaceColor: section.surfaceColor || '#0B0F1A',
      textColor: section.textColor || '#FFFFFF',
      mutedTextColor: section.mutedTextColor || '#94A3B8',
      accentColor: section.accentColor || '#FBBF24',
      accentTextColor: section.accentTextColor || '#0F172A',
      fontFamily: section.fontFamily,
    });
  };

  const handleApplyAnimationToAll = () => {
    onApplyStyleToAllSections({
      animation: section.animation || 'fade-up',
      animationDuration: section.animationDuration || 650,
      animationDelay: section.animationDelay || 0,
      buttonAnimation: section.buttonAnimation || 'lift',
    });
    onReplayAnimation();
  };

  const handleResetStyles = () => {
    onUpdateFields(section.id, {
      bgColor: undefined,
      surfaceColor: undefined,
      textColor: undefined,
      mutedTextColor: undefined,
      accentColor: undefined,
      accentTextColor: undefined,
      bgImageUrl: undefined,
      bgOverlayOpacity: undefined,
      textAlign: undefined,
      headingSize: undefined,
      fontFamily: undefined,
      animation: 'none',
      animationDuration: 650,
      animationDelay: 0,
      buttonAnimation: 'none',
      spacingY: 18,
    });
  };

  const brandGallery = context.brandAssets?.gallery || [];

  const supportsFeaturedImage =
    section.type === 'hero' ||
    section.type === 'showcase' ||
    section.type === 'amenities' ||
    section.type === 'optin_form' ||
    section.type === 'checkout_form' ||
    section.type === 'upsell_offer' ||
    section.type === 'webinar_registration' ||
    section.type === 'webinar_confirmation' ||
    section.type === 'webinar_replay' ||
    section.type === 'product_offer' ||
    section.type === 'testimonials';

  return (
    <div className="space-y-4 text-xs text-[#17191D]">
      {/* Selected Block Header */}
      <div className="rounded-2xl border border-[#E8E4DC] bg-[#F8F7F4] p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-mono uppercase text-[#777A80]">
              {section.type.replace('_', ' ')}
            </div>
            <div className="font-extrabold text-[#17191D] truncate">{section.name}</div>
          </div>
          <button
            type="button"
            onClick={() => onRegenerateBlock()}
            disabled={isRegeneratingBlock}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#17191D] hover:bg-[#2a2d35] disabled:opacity-50 text-white text-[10px] font-bold cursor-pointer shrink-0 whitespace-nowrap transition-colors"
            title="Rewrite this block with AI using Business Foundation & AI Cofounder"
          >
            <Sparkles className="w-3 h-3 text-[#FF9B35]" />
            <span>{isRegeneratingBlock ? 'Rewriting...' : 'AI Rewrite'}</span>
          </button>
        </div>

        {/* 1-Click Quick AI Angle Presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { label: 'Sharpen Urgency', prompt: 'Sharpen urgency with clear timeframe and immediate cost of inaction.' },
            { label: 'Lead w/ Pain', prompt: 'Open with the primary audience pain point and sharp quantitative contrast.' },
            { label: 'Add Proof & Risk Reversal', prompt: 'Strengthen trust with explicit risk reversal and measurable proof.' },
            { label: 'Executive Concise', prompt: 'Make copy tighter, crisper, and executive-grade with fewer words.' },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              disabled={isRegeneratingBlock}
              onClick={() => onRegenerateBlock(preset.prompt)}
              className="px-2.5 py-1 rounded-full border border-[#E8E4DC] bg-white hover:border-[#17191D] hover:text-[#17191D] text-[10px] font-semibold text-[#52545A] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Sub-Tabs: Text & Links vs Background & Motion */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#EFECE4] border border-[#E8E4DC]">
          <button
            type="button"
            onClick={() => setSubTab('content')}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 py-1.5 rounded-full font-bold text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0',
              subTab === 'content'
                ? 'bg-[#17191D] text-white shadow-2xs'
                : 'text-[#52545A] hover:text-[#17191D]'
            )}
          >
            <Type className="w-3.5 h-3.5" />
            <span>Texts & Links</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('style')}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 py-1.5 rounded-full font-bold text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0',
              subTab === 'style'
                ? 'bg-[#17191D] text-white shadow-2xs'
                : 'text-[#52545A] hover:text-[#17191D]'
            )}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Style & Motion</span>
          </button>
        </div>
      </div>

      {/* TAB 1: TEXTS, BUTTON LINKS, FEATURED IMAGES & ITEMS */}
      {subTab === 'content' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#E8E4DC] bg-white p-4 space-y-3">
            <p className="text-[11px] text-[#777A80] leading-snug">
              Tip: Click directly on any text on the page to edit inline, or edit copy, images, and button URLs below.
            </p>

            <div>
              <label className="text-[#52545A] block mb-1 font-semibold">Block Label</label>
              <input
                type="text"
                value={section.name}
                onChange={(e) => onUpdateField(section.id, 'name', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E8E4DC] text-[#17191D] text-xs focus:outline-none focus:border-[#FF9B35]"
              />
            </div>

            {section.type === 'navbar' && (
              <div className="space-y-2 pt-1 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <label className="text-slate-600 font-semibold">Navbar Brand Logo</label>
                  {section.logoUrl && (
                    <button
                      type="button"
                      onClick={() => onUpdateField(section.id, 'logoUrl', '')}
                      className="text-[10px] font-semibold text-red-600 hover:underline cursor-pointer"
                    >
                      Use Monogram
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <label className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-800 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Logo</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleUploadImage(e.target.files?.[0], 'logoUrl', 'Brand logo')}
                    />
                  </label>
                  {context.brandAssets?.logoUrl && (
                    <button
                      type="button"
                      onClick={() => onUpdateField(section.id, 'logoUrl', context.brandAssets.logoUrl)}
                      className="py-2 px-3 rounded-full bg-[#17191D] text-white text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Brand Kit Logo
                    </button>
                  )}
                </div>
              </div>
            )}

            {section.type !== 'navbar' && section.type !== 'footer' && (
              <div>
                <label className="text-slate-600 block mb-1 font-semibold">Eyebrow / Badge</label>
                <input
                  type="text"
                  value={section.badge || ''}
                  onChange={(e) => onUpdateField(section.id, 'badge', e.target.value)}
                  placeholder="Optional eyebrow label"
                  className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs focus:outline-none focus:border-slate-900"
                />
              </div>
            )}

            <div>
              <label className="text-slate-600 block mb-1 font-semibold">
                {section.type === 'navbar'
                  ? 'Brand Wordmark'
                  : section.type === 'footer'
                  ? 'Copyright / Brand Line'
                  : 'Headline'}
              </label>
              <textarea
                rows={2}
                value={section.headline || ''}
                onChange={(e) => onUpdateField(section.id, 'headline', e.target.value)}
                className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs focus:outline-none focus:border-slate-900 resize-none"
              />
            </div>

            {section.type !== 'navbar' && section.type !== 'footer' && (
              <div>
                <label className="text-slate-600 block mb-1 font-semibold">
                  Subheadline / Body Copy
                </label>
                <textarea
                  rows={3}
                  value={section.subheadline || ''}
                  onChange={(e) => onUpdateField(section.id, 'subheadline', e.target.value)}
                  className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs focus:outline-none focus:border-slate-900 resize-none"
                />
              </div>
            )}

            {/* Primary & Secondary Button Links */}
            {(section.type === 'navbar' ||
              section.type === 'hero' ||
              section.type === 'optin_form' ||
              section.type === 'checkout_form' ||
              section.type === 'upsell_offer' ||
              section.type === 'webinar_registration' ||
              section.type === 'webinar_confirmation' ||
              section.type === 'webinar_replay' ||
              section.type === 'product_offer' ||
              section.type === 'cta') && (
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#17191D]">
                  <Link2 className="w-3.5 h-3.5 text-[#FF9B35]" />
                  <span>Primary Button & Custom Link</span>
                </div>
                <div>
                  <label className="text-slate-600 block mb-1 font-semibold">
                    Button Label
                  </label>
                  <input
                    type="text"
                    value={section.primaryCtaText || ''}
                    onChange={(e) => onUpdateField(section.id, 'primaryCtaText', e.target.value)}
                    className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="text-slate-600 block mb-1 font-semibold">
                    Button Link URL (Website, Checkout, Calendly, or Funnel Page)
                  </label>
                  <input
                    type="text"
                    value={section.primaryCtaHref || ''}
                    onChange={(e) => onUpdateField(section.id, 'primaryCtaHref', e.target.value)}
                    placeholder="https://yourlink.com, mailto:..., #section, or /checkout"
                    className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono text-[11px] focus:outline-none focus:border-slate-900"
                  />
                  {/* Quick funnel page destination chips */}
                  {funnelPages.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1 mt-1.5">
                      <span className="text-[10px] text-slate-400">Funnel pages:</span>
                      {funnelPages.map((fp) => (
                        <button
                          key={fp.id}
                          type="button"
                          onClick={() => onUpdateField(section.id, 'primaryCtaHref', fp.slug)}
                          className={cn(
                            'px-2 py-0.5 rounded-full text-[10px] font-mono border cursor-pointer transition-colors whitespace-nowrap shrink-0',
                            section.primaryCtaHref === fp.slug
                              ? 'bg-[#17191D] text-white border-[#17191D]'
                              : 'bg-[#F8F7F4] text-[#52545A] border-[#E8E4DC] hover:border-[#17191D]'
                          )}
                        >
                          {fp.slug}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <label className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={Boolean(section.primaryCtaNewTab)}
                    onChange={(e) => onUpdateField(section.id, 'primaryCtaNewTab', e.target.checked)}
                    className="rounded border-slate-300 accent-[#090d16]"
                  />
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                  <span>Open link in new tab</span>
                </label>
              </div>
            )}

            {(section.type === 'hero' || section.type === 'upsell_offer') && (
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-800">
                  Secondary Button & Link
                </div>
                <div>
                  <label className="text-slate-600 block mb-1 font-semibold">
                    Secondary Button Label
                  </label>
                  <input
                    type="text"
                    value={section.secondaryCtaText || ''}
                    onChange={(e) => onUpdateField(section.id, 'secondaryCtaText', e.target.value)}
                    placeholder="Optional secondary CTA"
                    className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="text-slate-600 block mb-1 font-semibold">
                    Secondary Button Link URL
                  </label>
                  <input
                    type="text"
                    value={section.secondaryCtaHref || ''}
                    onChange={(e) => onUpdateField(section.id, 'secondaryCtaHref', e.target.value)}
                    placeholder="https://..., #showcase, or /thank-you"
                    className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono text-[11px] focus:outline-none focus:border-slate-900"
                  />
                </div>
                <label className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={Boolean(section.secondaryCtaNewTab)}
                    onChange={(e) => onUpdateField(section.id, 'secondaryCtaNewTab', e.target.checked)}
                    className="rounded border-slate-300 accent-[#090d16]"
                  />
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                  <span>Open secondary link in new tab</span>
                </label>
              </div>
            )}

            {/* Featured Section Image Picker (Brand Identity + Computer Upload + URL) */}
            {supportsFeaturedImage && (
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 text-[11px] uppercase tracking-wider inline-flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Section Image</span>
                  </span>
                  {section.imageUrl && (
                    <button
                      type="button"
                      onClick={() => onUpdateField(section.id, 'imageUrl', '')}
                      className="text-[10px] font-semibold text-red-600 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>

                {/* Pick from Brand Identity */}
                {brandGallery.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[10px] font-semibold text-slate-500">
                      Pick from Brand Identity:
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {brandGallery.slice(0, 4).map((asset) => (
                        <button
                          key={asset.id}
                          type="button"
                          onClick={() => {
                            onUpdateField(section.id, 'imageUrl', asset.url);
                            toast.success(`Applied "${asset.label}" from Brand Identity.`);
                          }}
                          className={cn(
                            'rounded-xl border overflow-hidden text-left transition-all cursor-pointer group',
                            section.imageUrl === asset.url
                              ? 'border-[#17191D] ring-2 ring-[#FF9B35]/30'
                              : 'border-[#E8E4DC] hover:border-[#17191D]'
                          )}
                        >
                          <img
                            src={asset.url}
                            alt={asset.label}
                            className="w-full h-11 object-cover"
                          />
                          <div className="px-1.5 py-1 text-[9px] font-bold text-slate-700 truncate bg-slate-50">
                            {asset.label}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Upload from Computer */}
                <label className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:border-slate-900 hover:bg-slate-100 text-[11px] font-bold text-slate-800 cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Image from Computer</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUploadImage(e.target.files?.[0], 'imageUrl', 'Section image')}
                  />
                </label>

                <input
                  type="text"
                  value={section.imageUrl || ''}
                  onChange={(e) => onUpdateField(section.id, 'imageUrl', e.target.value)}
                  placeholder="Or paste custom image URL (https://...)"
                  className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono text-[11px] focus:outline-none focus:border-slate-900"
                />
              </div>
            )}

            {(section.type === 'hero' || section.type === 'showcase') && (
              <div className="space-y-2.5 pt-1 border-t border-slate-100">
                <div>
                  <label className="text-slate-600 block mb-1 font-semibold">
                    Visual Card Label
                  </label>
                  <input
                    type="text"
                    value={section.visualTag || ''}
                    onChange={(e) => onUpdateField(section.id, 'visualTag', e.target.value)}
                    placeholder="e.g. System Preview"
                    className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs focus:outline-none focus:border-slate-900"
                  />
                </div>
                {section.type === 'hero' && (
                  <div>
                    <label className="text-slate-600 block mb-1 font-semibold">
                      Proof / Price Metric
                    </label>
                    <input
                      type="text"
                      value={section.proofMetric || ''}
                      onChange={(e) => onUpdateField(section.id, 'proofMetric', e.target.value)}
                      placeholder={context.pricePoint}
                      className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs focus:outline-none focus:border-slate-900"
                    />
                  </div>
                )}
              </div>
            )}

            {(section.type === 'optin_form' || section.type === 'webinar_registration') && (
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100">
                <div>
                  <label className="text-slate-600 block mb-1 font-semibold">Name Label</label>
                  <input
                    type="text"
                    value={section.formNameLabel || 'Full Name'}
                    onChange={(e) => onUpdateField(section.id, 'formNameLabel', e.target.value)}
                    className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs"
                  />
                </div>
                <div>
                  <label className="text-slate-600 block mb-1 font-semibold">Email Label</label>
                  <input
                    type="text"
                    value={section.formEmailLabel || 'Work Email'}
                    onChange={(e) => onUpdateField(section.id, 'formEmailLabel', e.target.value)}
                    className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs"
                  />
                </div>
              </div>
            )}

            {(section.type === 'webinar_registration' || section.type === 'webinar_confirmation') && (
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-800">
                  Webinar Schedule & Presenter
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-slate-600 block mb-1 font-semibold">Event Date</label>
                    <input
                      type="text"
                      value={section.eventDateText || ''}
                      onChange={(e) => onUpdateField(section.id, 'eventDateText', e.target.value)}
                      placeholder="This Thursday · Live"
                      className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-slate-600 block mb-1 font-semibold">Event Time</label>
                    <input
                      type="text"
                      value={section.eventTimeText || ''}
                      onChange={(e) => onUpdateField(section.id, 'eventTimeText', e.target.value)}
                      placeholder="2:00 PM EST"
                      className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-slate-600 block mb-1 font-semibold">Presenter Name</label>
                    <input
                      type="text"
                      value={section.presenterName || ''}
                      onChange={(e) => onUpdateField(section.id, 'presenterName', e.target.value)}
                      placeholder="Host Name"
                      className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-slate-600 block mb-1 font-semibold">Duration</label>
                    <input
                      type="text"
                      value={section.durationText || ''}
                      onChange={(e) => onUpdateField(section.id, 'durationText', e.target.value)}
                      placeholder="45 Min + Q&A"
                      className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs"
                    />
                  </div>
                </div>
                {section.type === 'webinar_confirmation' && (
                  <div>
                    <label className="text-slate-600 block mb-1 font-semibold">
                      Live Room / Access URL (Zoom, Meet, Custom Link)
                    </label>
                    <input
                      type="url"
                      value={section.meetingAccessUrl || ''}
                      onChange={(e) => onUpdateField(section.id, 'meetingAccessUrl', e.target.value)}
                      placeholder="https://zoom.us/j/... or https://meet.google.com/..."
                      className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono text-[11px]"
                    />
                  </div>
                )}
              </div>
            )}

            {section.type === 'webinar_replay' && (
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-800">
                  Replay Video Source & Urgency
                </div>
                <div>
                  <label className="text-slate-600 block mb-1 font-semibold">
                    Video URL (YouTube, Vimeo, or Direct MP4)
                  </label>
                  <input
                    type="url"
                    value={section.videoUrl || ''}
                    onChange={(e) => onUpdateField(section.id, 'videoUrl', e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=... or https://vimeo.com/..."
                    className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono text-[11px]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-slate-600 block mb-1 font-semibold">Availability Notice</label>
                    <input
                      type="text"
                      value={section.replayExpiresText || ''}
                      onChange={(e) => onUpdateField(section.id, 'replayExpiresText', e.target.value)}
                      placeholder="Closes in 48 hours"
                      className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-slate-600 block mb-1 font-semibold">Duration Label</label>
                    <input
                      type="text"
                      value={section.durationText || ''}
                      onChange={(e) => onUpdateField(section.id, 'durationText', e.target.value)}
                      placeholder="46:18 Full HD"
                      className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs"
                    />
                  </div>
                </div>
              </div>
            )}

            {(section.type === 'checkout_form' ||
              section.type === 'product_offer' ||
              section.type === 'webinar_replay' ||
              section.type === 'upsell_offer') && (
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-800">
                  <CreditCard className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Payment Provider & Destination Routing</span>
                </div>
                <div>
                  <label className="text-slate-600 block mb-1 font-semibold">Action Routing Mode</label>
                  <select
                    value={section.paymentProvider || 'internal'}
                    onChange={(e) =>
                      onUpdateField(
                        section.id,
                        'paymentProvider',
                        e.target.value as PaymentProviderMode
                      )
                    }
                    className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs font-semibold"
                  >
                    <option value="internal">Internal Funnel Step / Order Form</option>
                    <option value="paystack">Paystack Payment Link</option>
                    <option value="paypal">PayPal Payment Link</option>
                    <option value="paystack_and_paypal">Dual Checkout (Paystack + PayPal)</option>
                    <option value="custom_url">Custom Destination Link (Stripe, Store, Calendar)</option>
                  </select>
                </div>

                {(section.paymentProvider === 'paystack' ||
                  section.paymentProvider === 'paystack_and_paypal') && (
                  <div>
                    <label className="text-slate-600 block mb-1 font-semibold">Paystack Checkout URL</label>
                    <input
                      type="url"
                      value={section.paystackUrl || ''}
                      onChange={(e) => onUpdateField(section.id, 'paystackUrl', e.target.value)}
                      placeholder="https://paystack.com/pay/your-offer"
                      className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono text-[11px]"
                    />
                  </div>
                )}

                {(section.paymentProvider === 'paypal' ||
                  section.paymentProvider === 'paystack_and_paypal') && (
                  <div>
                    <label className="text-slate-600 block mb-1 font-semibold">PayPal Checkout URL</label>
                    <input
                      type="url"
                      value={section.paypalUrl || ''}
                      onChange={(e) => onUpdateField(section.id, 'paypalUrl', e.target.value)}
                      placeholder="https://www.paypal.com/ncp/payment/..."
                      className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono text-[11px]"
                    />
                  </div>
                )}

                {section.paymentProvider === 'custom_url' && (
                  <div>
                    <label className="text-slate-600 block mb-1 font-semibold">
                      Custom Destination Link
                    </label>
                    <input
                      type="url"
                      value={section.destinationUrl || ''}
                      onChange={(e) => onUpdateField(section.id, 'destinationUrl', e.target.value)}
                      placeholder="https://buy.stripe.com/... or https://yourstore.com/checkout"
                      className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono text-[11px]"
                    />
                  </div>
                )}
              </div>
            )}

            {(section.type === 'checkout_form' || section.type === 'product_offer') && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                {section.type === 'product_offer' && (
                  <div>
                    <label className="text-slate-600 block mb-1 font-semibold">Compare-At Price</label>
                    <input
                      type="text"
                      value={section.compareAtPrice || ''}
                      onChange={(e) => onUpdateField(section.id, 'compareAtPrice', e.target.value)}
                      placeholder="$497"
                      className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono text-xs"
                    />
                  </div>
                )}
                <div>
                  <label className="text-slate-600 block mb-1 font-semibold">Guarantee Text</label>
                  <input
                    type="text"
                    value={section.guaranteeText || context.guarantee}
                    onChange={(e) => onUpdateField(section.id, 'guaranteeText', e.target.value)}
                    className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs"
                  />
                </div>
              </div>
            )}

            {section.type === 'navbar' && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-600">Navigation Links</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateField(section.id, 'navLinks', [...currentNavLinks, 'New Link'])
                    }
                    className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold cursor-pointer"
                  >
                    + Add
                  </button>
                </div>
                {currentNavLinks.map((lnk, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={lnk}
                      onChange={(e) => {
                        const next = [...currentNavLinks];
                        next[idx] = e.target.value;
                        onUpdateField(section.id, 'navLinks', next);
                      }}
                      className="flex-1 p-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                    {currentNavLinks.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateField(
                            section.id,
                            'navLinks',
                            currentNavLinks.filter((_, i) => i !== idx)
                          )
                        }
                        className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            {section.type === 'footer' && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-600">Footer Links</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateField(section.id, 'footerLinks', [...currentFooterLinks, 'Contact'])
                    }
                    className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold cursor-pointer"
                  >
                    + Add
                  </button>
                </div>
                {currentFooterLinks.map((lnk, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={lnk}
                      onChange={(e) => {
                        const next = [...currentFooterLinks];
                        next[idx] = e.target.value;
                        onUpdateField(section.id, 'footerLinks', next);
                      }}
                      className="flex-1 p-1.5 rounded-lg border border-slate-300 text-xs"
                    />
                    {currentFooterLinks.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateField(
                            section.id,
                            'footerLinks',
                            currentFooterLinks.filter((_, i) => i !== idx)
                          )
                        }
                        className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Sub-Blocks / Cards / FAQ / Items Editor */}
          {section.type !== 'navbar' &&
            section.type !== 'footer' &&
            section.type !== 'hero' &&
            section.type !== 'cta' && (
              <div className="rounded-2xl border border-[#E8E4DC] bg-[#F8F7F4] p-3.5 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-[#E8E4DC]">
                  <span className="font-bold text-[#17191D] text-[11px]">
                    Cards & Items ({(section.items || []).length})
                  </span>
                  <button
                    type="button"
                    onClick={onAddItem}
                    className="px-3 py-1 rounded-full bg-[#17191D] text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Card</span>
                  </button>
                </div>

                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-0.5">
                  {(section.items || []).map((it, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-2"
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                        <span>ITEM #{idx + 1}</span>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => moveItem(idx, -1)}
                            disabled={idx === 0}
                            className="p-0.5 rounded hover:bg-slate-100 text-slate-500 disabled:opacity-30 cursor-pointer"
                            title="Move card up"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveItem(idx, 1)}
                            disabled={idx === (section.items || []).length - 1}
                            className="p-0.5 rounded hover:bg-slate-100 text-slate-500 disabled:opacity-30 cursor-pointer"
                            title="Move card down"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteItem(idx)}
                            className="p-0.5 rounded hover:bg-red-50 text-slate-400 hover:text-red-600 cursor-pointer"
                            title="Delete card"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <input
                        type="text"
                        value={it.title}
                        onChange={(e) => updateItem(idx, { title: e.target.value })}
                        placeholder="Card title"
                        className="w-full p-1.5 rounded bg-slate-50 border border-slate-200 text-slate-900 font-bold text-xs"
                      />
                      <textarea
                        rows={2}
                        value={it.description}
                        onChange={(e) => updateItem(idx, { description: e.target.value })}
                        placeholder="Card description"
                        className="w-full p-1.5 rounded bg-slate-50 border border-slate-200 text-slate-700 text-[11px] resize-none"
                      />

                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={it.badge || ''}
                          onChange={(e) => updateItem(idx, { badge: e.target.value })}
                          placeholder="Badge / Role"
                          className="w-full p-1.5 rounded bg-slate-50 border border-slate-200 text-slate-700 text-[11px]"
                        />
                        {(section.type === 'checkout_form' || section.type === 'product_offer') && (
                          <input
                            type="text"
                            value={it.price || ''}
                            onChange={(e) => updateItem(idx, { price: e.target.value })}
                            placeholder="Price ($97)"
                            className="w-full p-1.5 rounded bg-slate-50 border border-slate-200 text-slate-700 font-mono text-[11px]"
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
        </div>
      )}

      {/* TAB 2: BACKGROUND, IMAGE PICKER, ANIMATIONS & TYPOGRAPHY */}
      {subTab === 'style' && (
        <div className="space-y-4">
          {/* Background Image Picker: Brand Identity + Computer Upload + URL */}
          <div className="rounded-2xl border border-[#E8E4DC] bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#17191D] text-[11px] uppercase tracking-wider inline-flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-[#FF9B35]" />
                <span>Background Image</span>
              </span>
              {section.bgImageUrl && (
                <button
                  type="button"
                  onClick={() => onUpdateField(section.id, 'bgImageUrl', '')}
                  className="text-[10px] font-semibold text-red-600 hover:underline cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>

            {/* Active Background Preview */}
            {section.bgImageUrl && (
              <div className="relative rounded-lg overflow-hidden border border-slate-200 h-20">
                <img
                  src={section.bgImageUrl}
                  alt="Active Background"
                  className="w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0 bg-[#06080F]"
                  style={{ opacity: (section.bgOverlayOpacity ?? 65) / 100 }}
                />
                <span className="absolute bottom-1.5 left-2 text-[10px] font-mono text-white/90">
                  Overlay {section.bgOverlayOpacity ?? 65}%
                </span>
              </div>
            )}

            {/* 1. Pick From Brand Identity */}
            {brandGallery.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  From Brand Identity
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {brandGallery.slice(0, 4).map((asset) => (
                    <button
                      key={asset.id}
                      type="button"
                      onClick={() => {
                        onUpdateFields(section.id, {
                          bgImageUrl: asset.url,
                          bgOverlayOpacity: section.bgOverlayOpacity ?? 68,
                        });
                        toast.success(`Set "${asset.label}" as section background.`);
                      }}
                      className={cn(
                        'rounded-lg border overflow-hidden text-left transition-all cursor-pointer',
                        section.bgImageUrl === asset.url
                          ? 'border-[#090d16] ring-2 ring-[#090d16]/25'
                          : 'border-slate-200 hover:border-slate-400'
                      )}
                    >
                      <img
                        src={asset.url}
                        alt={asset.label}
                        className="w-full h-11 object-cover"
                      />
                      <div className="px-1.5 py-1 text-[9px] font-bold text-slate-700 truncate bg-slate-50">
                        {asset.label}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 2. Upload From Computer */}
            <label className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:border-slate-900 hover:bg-slate-100 text-[11px] font-bold text-slate-800 cursor-pointer transition-colors">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Background from Computer</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) =>
                  handleUploadImage(e.target.files?.[0], 'bgImageUrl', 'Background image')
                }
              />
            </label>

            {/* 3. Paste Image URL */}
            <input
              type="text"
              value={section.bgImageUrl || ''}
              onChange={(e) => onUpdateField(section.id, 'bgImageUrl', e.target.value)}
              placeholder="Or paste image URL (https://...)"
              className="w-full p-2 rounded-lg bg-white border border-slate-300 text-slate-900 font-mono text-[11px] focus:outline-none focus:border-slate-900"
            />

            {section.bgImageUrl && (
              <div className="space-y-2 pt-1">
                <div>
                  <div className="flex justify-between text-[11px] text-slate-600 mb-1">
                    <span>Overlay Darkness</span>
                    <span className="font-mono tabular-nums">
                      {section.bgOverlayOpacity ?? 65}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={92}
                    value={section.bgOverlayOpacity ?? 65}
                    onChange={(e) =>
                      onUpdateField(section.id, 'bgOverlayOpacity', parseInt(e.target.value, 10))
                    }
                    className="w-full accent-[#090d16]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onApplyStyleToAllSections({
                      bgImageUrl: section.bgImageUrl,
                      bgOverlayOpacity: section.bgOverlayOpacity ?? 68,
                    })
                  }
                  className="w-full py-1.5 rounded-lg border border-slate-300 hover:border-slate-900 text-[10px] font-bold text-slate-800 cursor-pointer"
                >
                  Apply Background Image to All Sections
                </button>
              </div>
            )}
          </div>

          {/* Animations & Motion Controls */}
          <div className="rounded-2xl border border-[#E8E4DC] bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#17191D] text-[11px] uppercase tracking-wider inline-flex items-center gap-1.5">
                <Wand2 className="w-3.5 h-3.5 text-[#FF9B35]" />
                <span>Animations & Motion</span>
              </span>
              <button
                type="button"
                onClick={onReplayAnimation}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F8F7F4] hover:bg-[#EFECE4] border border-[#E8E4DC] text-[#17191D] text-[10px] font-bold cursor-pointer whitespace-nowrap shrink-0"
                title="Preview animation live on canvas"
              >
                <Play className="w-2.5 h-2.5 fill-current" />
                <span>Replay</span>
              </button>
            </div>

            <div>
              <label className="text-[#52545A] block mb-1.5 font-semibold">
                Section Entrance Animation
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {SECTION_ANIMATIONS.map((anim) => (
                  <button
                    key={anim.value}
                    type="button"
                    onClick={() => {
                      onUpdateField(section.id, 'animation', anim.value);
                      onReplayAnimation();
                    }}
                    className={cn(
                      'py-1.5 px-2.5 rounded-xl border text-[11px] font-semibold transition-colors cursor-pointer text-left',
                      (section.animation || 'none') === anim.value
                        ? 'bg-[#17191D] text-white border-[#17191D]'
                        : 'bg-[#F8F7F4] text-[#52545A] border-[#E8E4DC] hover:border-[#17191D]'
                    )}
                  >
                    {anim.label}
                  </button>
                ))}
              </div>
            </div>

            {section.animation && section.animation !== 'none' && section.animation !== 'float-subtle' && (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <div>
                  <div className="flex justify-between text-[10px] text-slate-600 mb-1">
                    <span>Speed</span>
                    <span className="font-mono tabular-nums">{section.animationDuration || 650}ms</span>
                  </div>
                  <input
                    type="range"
                    min={300}
                    max={1400}
                    step={50}
                    value={section.animationDuration || 650}
                    onChange={(e) => {
                      onUpdateField(section.id, 'animationDuration', parseInt(e.target.value, 10));
                      onReplayAnimation();
                    }}
                    className="w-full accent-[#090d16]"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[10px] text-slate-600 mb-1">
                    <span>Delay</span>
                    <span className="font-mono tabular-nums">{section.animationDelay || 0}ms</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={800}
                    step={50}
                    value={section.animationDelay || 0}
                    onChange={(e) => {
                      onUpdateField(section.id, 'animationDelay', parseInt(e.target.value, 10));
                      onReplayAnimation();
                    }}
                    className="w-full accent-[#090d16]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="text-slate-600 block mb-1.5 font-semibold">
                Button Hover Animation
              </label>
              <div className="grid grid-cols-5 gap-1 p-1 rounded-full bg-[#F8F7F4] border border-[#E8E4DC]">
                {BUTTON_ANIMATIONS.map((btnAnim) => (
                  <button
                    key={btnAnim.value}
                    type="button"
                    onClick={() => onUpdateField(section.id, 'buttonAnimation', btnAnim.value)}
                    className={cn(
                      'py-1 rounded-full text-[10px] font-bold transition-colors cursor-pointer',
                      (section.buttonAnimation || 'none') === btnAnim.value
                        ? 'bg-[#17191D] text-white'
                        : 'text-[#52545A] hover:text-[#17191D]'
                    )}
                  >
                    {btnAnim.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleApplyAnimationToAll}
              className="w-full py-2 rounded-full border border-[#17191D] bg-white hover:bg-[#F8F7F4] text-[#17191D] text-[11px] font-bold transition-colors cursor-pointer"
            >
              Apply Animation to All Page Sections
            </button>
          </div>

          {/* Quick Theme Presets */}
          <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900 text-[11px] uppercase tracking-wider">
                Color Presets
              </span>
              <button
                type="button"
                onClick={handleResetStyles}
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 hover:text-slate-950 cursor-pointer"
                title="Reset block styles"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    onUpdateFields(section.id, {
                      bgColor: preset.bgColor,
                      surfaceColor: preset.surfaceColor,
                      textColor: preset.textColor,
                      mutedTextColor: preset.mutedTextColor,
                      accentColor: preset.accentColor,
                      accentTextColor: preset.accentTextColor,
                    })
                  }
                  className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 hover:border-slate-900 bg-slate-50/70 text-left cursor-pointer transition-colors"
                >
                  <span
                    className="w-4 h-4 rounded-full border border-slate-300 shrink-0"
                    style={{ backgroundColor: preset.bgColor }}
                  />
                  <span className="text-[11px] font-semibold text-slate-800 truncate">
                    {preset.label}
                  </span>
                </button>
              ))}
              <button
                type="button"
                onClick={() =>
                  onUpdateFields(section.id, {
                    bgColor: context.colors.background || '#090d16',
                    surfaceColor: '#111827',
                    textColor: context.colors.text || '#FFFFFF',
                    mutedTextColor: '#CBD5E1',
                    accentColor: context.colors.primary || '#F97316',
                    accentTextColor: '#FFFFFF',
                  })
                }
                className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 hover:border-slate-900 bg-slate-50/70 text-left cursor-pointer transition-colors"
              >
                <span
                  className="w-4 h-4 rounded-full border border-slate-300 shrink-0"
                  style={{ backgroundColor: context.colors.primary }}
                />
                <span className="text-[11px] font-semibold text-slate-800 truncate">
                  Brand Kit
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleApplyCurrentColorsToAll}
              className="w-full py-2 rounded-full border border-[#17191D] bg-white hover:bg-[#F8F7F4] text-[#17191D] text-[11px] font-bold transition-colors cursor-pointer"
            >
              Apply These Colors to All Page Sections
            </button>
          </div>

          {/* Individual Color Pickers */}
          <div className="rounded-2xl border border-[#E8E4DC] bg-white p-4 space-y-2.5">
            <div className="font-bold text-[#17191D] text-[11px] uppercase tracking-wider">
              Custom Colors
            </div>
            <div className="space-y-2">
              {colorFields.map(({ key, label, fallback }) => {
                const currentVal = (section[key] as string | undefined) || fallback;
                return (
                  <div key={key} className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[#52545A]">{label}</span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={/^#[0-9a-fA-F]{6}$/.test(currentVal) ? currentVal : fallback}
                        onChange={(e) => onUpdateField(section.id, key, e.target.value)}
                        className="w-7 h-7 rounded-lg border border-[#E8E4DC] cursor-pointer p-0.5 bg-white"
                      />
                      <input
                        type="text"
                        value={currentVal}
                        onChange={(e) => onUpdateField(section.id, key, e.target.value)}
                        className="w-20 px-2 py-1 rounded-lg border border-[#E8E4DC] font-mono text-[11px] text-[#17191D] uppercase"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Typography, Alignment & Spacing */}
          <div className="rounded-2xl border border-[#E8E4DC] bg-white p-4 space-y-3">
            <div className="font-bold text-[#17191D] text-[11px] uppercase tracking-wider">
              Typography & Layout
            </div>

            {section.type === 'hero' && (
              <div>
                <label className="text-[#52545A] block mb-1 font-semibold">Hero Layout Structure</label>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#F8F7F4] border border-[#E8E4DC]">
                  {([
                    { id: 'centered', label: 'Centered Editorial' },
                    { id: 'split', label: 'Split Media (50/50)' },
                  ] as const).map((variant) => (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => onUpdateField(section.id, 'layoutVariant', variant.id)}
                      className={cn(
                        'py-1.5 rounded-full text-[11px] font-bold transition-colors cursor-pointer',
                        (section.layoutVariant || 'centered') === variant.id
                          ? 'bg-[#17191D] text-white'
                          : 'text-[#52545A] hover:text-[#17191D]'
                      )}
                    >
                      {variant.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="text-[#52545A] block mb-1 font-semibold">Font Family</label>
              <select
                value={section.fontFamily || FONT_OPTIONS[0].value}
                onChange={(e) => onUpdateField(section.id, 'fontFamily', e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#E8E4DC] text-[#17191D] text-xs focus:outline-none focus:border-[#FF9B35]"
              >
                {FONT_OPTIONS.map((f) => (
                  <option key={f.label} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[#52545A] block mb-1 font-semibold">Text Alignment</label>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-[#F8F7F4] border border-[#E8E4DC]">
                {(['left', 'center', 'right'] as const).map((align) => (
                  <button
                    key={align}
                    type="button"
                    onClick={() => onUpdateField(section.id, 'textAlign', align)}
                    className={cn(
                      'py-1.5 rounded-full flex items-center justify-center transition-colors cursor-pointer',
                      (section.textAlign || 'center') === align
                        ? 'bg-[#17191D] text-white'
                        : 'text-[#52545A] hover:text-[#17191D]'
                    )}
                    title={`Align ${align}`}
                  >
                    {align === 'left' ? (
                      <AlignLeft className="w-3.5 h-3.5" />
                    ) : align === 'center' ? (
                      <AlignCenter className="w-3.5 h-3.5" />
                    ) : (
                      <AlignRight className="w-3.5 h-3.5" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[#52545A] block mb-1 font-semibold">Heading Scale</label>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-full bg-[#F8F7F4] border border-[#E8E4DC]">
                {(['sm', 'md', 'lg', 'xl'] as const).map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => onUpdateField(section.id, 'headingSize', size)}
                    className={cn(
                      'py-1 rounded-full text-[11px] font-bold uppercase transition-colors cursor-pointer',
                      (section.headingSize || 'lg') === size
                        ? 'bg-[#17191D] text-white'
                        : 'text-[#52545A] hover:text-[#17191D]'
                    )}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-slate-600 mb-1 font-semibold">
                <span>Vertical Padding</span>
                <span className="font-mono tabular-nums">{section.spacingY || 18}px</span>
              </div>
              <input
                type="range"
                min={6}
                max={36}
                value={section.spacingY || 18}
                onChange={(e) =>
                  onUpdateField(section.id, 'spacingY', parseInt(e.target.value, 10))
                }
                className="w-full accent-[#090d16]"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
