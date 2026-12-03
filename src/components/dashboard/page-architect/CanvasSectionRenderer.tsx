import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  GripVertical,
  Play,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Video,
} from 'lucide-react';
import {
  ButtonAnimationType,
  CreativeDirectorContext,
  FunnelStep,
  SectionAnimationType,
  SectionData,
  SectionItem,
} from '../../../types/pageArchitect';
import { cn } from '../../../lib/utils';
import { toast } from 'react-toastify';

interface CanvasSectionRendererProps {
  section: SectionData;
  index: number;
  totalCount: number;
  context: CreativeDirectorContext;
  funnelPages: FunnelStep[];
  activePageId: string;
  animationReplayKey?: number;
  isEditMode: boolean;
  isSelected: boolean;
  isDraggingThis: boolean;
  dropIndicator: 'before' | 'after' | null;
  onSelectSection: (id: string) => void;
  onUpdateSectionField: (id: string, field: keyof SectionData, value: any) => void;
  onMoveSection: (index: number, direction: -1 | 1) => void;
  onDragStartSection: (index: number) => void;
  onDragOverSection: (e: React.DragEvent<HTMLDivElement>, index: number) => void;
  onDropOnSection: (e: React.DragEvent<HTMLDivElement>, index: number) => void;
  onDragEndSection: () => void;
  onDuplicateSection: (id: string) => void;
  onDeleteSection: (id: string) => void;
  onAskNovaSection: (id: string) => void;
  onNavigateToPage: (pageId: string) => void;
}

/**
 * Determine if a hex color is light so automatic fallback text/border colors maintain crisp contrast.
 */
function isLightHex(hex?: string): boolean {
  if (!hex || !hex.startsWith('#')) return false;
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (full.length !== 6) return false;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return false;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6;
}

function isExternalHref(href?: string): boolean {
  if (!href) return false;
  const trimmed = href.trim();
  return (
    /^https?:\/\//i.test(trimmed) ||
    /^www\./i.test(trimmed) ||
    /^mailto:/i.test(trimmed) ||
    /^tel:/i.test(trimmed)
  );
}

function normalizeExternalHref(href: string): string {
  const trimmed = href.trim();
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return '#';
  if (/^www\./i.test(trimmed)) return `https://${trimmed}`;
  return trimmed;
}

function getSafeVideoEmbedUrl(rawUrl?: string): { kind: 'iframe' | 'video' | 'none'; src: string } {
  const url = (rawUrl || '').trim();
  if (!url || /^(javascript|data|vbscript):/i.test(url)) return { kind: 'none', src: '' };
  const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{6,})/);
  if (ytMatch) {
    return { kind: 'iframe', src: `https://www.youtube.com/embed/${ytMatch[1]}?rel=0` };
  }
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch) {
    return { kind: 'iframe', src: `https://player.vimeo.com/video/${vimeoMatch[1]}` };
  }
  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) {
    return { kind: 'video', src: url };
  }
  if (/^https?:\/\//i.test(url)) {
    return { kind: 'iframe', src: url };
  }
  return { kind: 'none', src: '' };
}

function downloadWebinarCalendarIcs(params: {
  title: string;
  description: string;
  locationUrl?: string;
}) {
  const now = new Date();
  const start = new Date(now.getTime() + 48 * 3600 * 1000);
  start.setHours(14, 0, 0, 0);
  const end = new Date(start.getTime() + 45 * 60 * 1000);
  const fmt = (d: Date) =>
    d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//NovaContentAI//PageArchitect//EN',
    'BEGIN:VEVENT',
    `UID:webinar-${now.getTime()}@novacontent.site`,
    `DTSTAMP:${fmt(now)}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${params.title.replace(/[\r\n]+/g, ' ')}`,
    `DESCRIPTION:${params.description.replace(/[\r\n]+/g, ' ')}${params.locationUrl ? `\\nJoin Link: ${params.locationUrl}` : ''}`,
    params.locationUrl ? `LOCATION:${params.locationUrl}` : 'LOCATION:Live Online Broadcast',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([lines], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'webinar-session-invite.ics';
  a.click();
  URL.revokeObjectURL(url);
}

function getSectionAnimationClass(anim?: SectionAnimationType): string {
  if (!anim || anim === 'none') return '';
  return `pa-anim-${anim}`;
}

function getButtonAnimationClass(anim?: ButtonAnimationType): string {
  if (!anim || anim === 'none') return '';
  return `pa-btn-${anim}`;
}

interface InlineEditableProps {
  value: string;
  isEditMode: boolean;
  onChange: (nextVal: string) => void;
  onFocusEdit: (editing: boolean) => void;
  as?: 'span' | 'div' | 'h1' | 'h2' | 'h3' | 'p';
  className?: string;
  style?: React.CSSProperties;
  placeholder?: string;
}

const InlineEditable: React.FC<InlineEditableProps> = ({
  value,
  isEditMode,
  onChange,
  onFocusEdit,
  as: Tag = 'span',
  className,
  style,
  placeholder,
}) => {
  if (!isEditMode) {
    return (
      <Tag className={className} style={style}>
        {value}
      </Tag>
    );
  }

  return (
    <Tag
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={placeholder || 'Editable text'}
      onFocus={() => onFocusEdit(true)}
      onBlur={(e: React.FocusEvent<HTMLElement>) => {
        onFocusEdit(false);
        const text = e.currentTarget.textContent ?? '';
        if (text !== value) {
          onChange(text);
        }
      }}
      onKeyDown={(e: React.KeyboardEvent<HTMLElement>) => {
        if (e.key === 'Enter' && Tag !== 'p' && Tag !== 'div') {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      onClick={(e: React.MouseEvent<HTMLElement>) => {
        e.stopPropagation();
      }}
      style={style}
      className={cn(
        className,
        'outline-none rounded-sm transition-shadow cursor-text hover:ring-1 hover:ring-blue-400/60 focus:ring-2 focus:ring-blue-500 focus:bg-blue-500/10'
      )}
    >
      {value}
    </Tag>
  );
};

export const CanvasSectionRenderer: React.FC<CanvasSectionRendererProps> = ({
  section: sec,
  index,
  totalCount,
  context,
  funnelPages,
  activePageId,
  animationReplayKey = 0,
  isEditMode,
  isSelected,
  isDraggingThis,
  dropIndicator,
  onSelectSection,
  onUpdateSectionField,
  onMoveSection,
  onDragStartSection,
  onDragOverSection,
  onDropOnSection,
  onDragEndSection,
  onDuplicateSection,
  onDeleteSection,
  onAskNovaSection,
  onNavigateToPage,
}) => {
  const [optinName, setOptinName] = useState('');
  const [optinEmail, setOptinEmail] = useState('');
  const [isTypingInline, setIsTypingInline] = useState(false);

  const brandTitle = context.businessName || 'NovaContentAI';

  // Compute resolved visual palette for this section
  const bgHex = sec.bgColor || (sec.type === 'footer' ? '#040508' : '#06080F');
  const lightSurface = isLightHex(bgHex) && !sec.bgImageUrl;
  const surfaceHex = sec.surfaceColor || (lightSurface ? '#F8FAFC' : '#0B0F1A');
  const innerBoxHex = lightSurface ? '#FFFFFF' : '#06080F';
  const borderHex = lightSurface ? '#E2E8F0' : '#1E293B';
  const textHex = sec.textColor || (lightSurface ? '#0F172A' : '#FFFFFF');
  const mutedHex = sec.mutedTextColor || (lightSurface ? '#475569' : '#94A3B8');
  const accentHex = sec.accentColor || context.colors?.primary || '#FBBF24';
  const accentTextHex = sec.accentTextColor || (isLightHex(accentHex) ? '#0F172A' : '#FFFFFF');
  const overlayOpacity = sec.bgOverlayOpacity !== undefined ? sec.bgOverlayOpacity : 65;

  const animClass = getSectionAnimationClass(sec.animation);
  const btnAnimClass = getButtonAnimationClass(sec.buttonAnimation);
  const animStyle: React.CSSProperties =
    sec.animation && sec.animation !== 'none' && sec.animation !== 'float-subtle'
      ? {
          animationDuration: `${sec.animationDuration || 650}ms`,
          animationDelay: `${sec.animationDelay || 0}ms`,
        }
      : {};

  const textAlign = sec.textAlign || (sec.type === 'checkout_form' ? 'left' : 'center');
  const alignClass =
    textAlign === 'left'
      ? 'text-left items-start'
      : textAlign === 'right'
      ? 'text-right items-end'
      : 'text-center items-center';

  const heroHeadingClass =
    sec.headingSize === 'sm'
      ? 'text-2xl sm:text-3xl'
      : sec.headingSize === 'md'
      ? 'text-3xl sm:text-4xl'
      : sec.headingSize === 'xl'
      ? 'text-4xl sm:text-6xl'
      : 'text-3xl sm:text-5xl';

  const sectionHeadingClass =
    sec.headingSize === 'sm'
      ? 'text-xl sm:text-2xl'
      : sec.headingSize === 'md'
      ? 'text-2xl sm:text-3xl'
      : sec.headingSize === 'xl'
      ? 'text-3xl sm:text-4xl'
      : 'text-2xl sm:text-3xl';

  const updateItemField = (itemIdx: number, key: keyof SectionItem, val: string) => {
    const itemsCopy = [...(sec.items || [])];
    if (!itemsCopy[itemIdx]) return;
    itemsCopy[itemIdx] = { ...itemsCopy[itemIdx], [key]: val };
    onUpdateSectionField(sec.id, 'items', itemsCopy);
  };

  const navLinks =
    sec.navLinks && sec.navLinks.length > 0
      ? sec.navLinks
      : ['Architecture', 'Capabilities', 'Proof', 'FAQ'];

  const footerLinks =
    sec.footerLinks && sec.footerLinks.length > 0
      ? sec.footerLinks
      : ['Privacy Policy', 'Terms of Service', 'Support'];

  const handleInternalNavigation = (href?: string) => {
    if (isEditMode) return;
    const trimmed = (href || '').trim();

    if (trimmed.startsWith('#') && trimmed.length > 1) {
      const targetEl = document.getElementById(trimmed.slice(1));
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }

    if (trimmed.startsWith('/')) {
      const target = funnelPages.find((p) => p.slug === trimmed);
      if (target) {
        onNavigateToPage(target.id);
        return;
      }
    }

    const currIdx = funnelPages.findIndex((p) => p.id === activePageId);
    const next = funnelPages[currIdx + 1];
    if (next) {
      toast.info(`Navigating to ${next.name}`);
      onNavigateToPage(next.id);
    }
  };

  /**
   * Renders a CTA button that supports real external URLs (<a href>), smooth section anchors (#id),
   * and funnel step routes (/checkout) in View Mode, while allowing inline text editing in Edit Mode.
   */
  const renderActionControl = (opts: {
    href?: string;
    newTab?: boolean;
    className: string;
    style: React.CSSProperties;
    children: React.ReactNode;
    onInternalClick?: () => void;
  }) => {
    const { href, newTab, className, style, children, onInternalClick } = opts;

    if (!isEditMode && isExternalHref(href)) {
      const safeHref = normalizeExternalHref(href!);
      return (
        <a
          href={safeHref}
          target={newTab ? '_blank' : '_self'}
          rel={newTab ? 'noopener noreferrer' : undefined}
          style={style}
          className={cn(className, btnAnimClass)}
        >
          {children}
        </a>
      );
    }

    return (
      <button
        type="button"
        onClick={() => {
          if (isEditMode) return;
          if (onInternalClick) {
            onInternalClick();
          } else {
            handleInternalNavigation(href);
          }
        }}
        style={style}
        className={cn(className, btnAnimClass)}
      >
        {children}
      </button>
    );
  };

  const sectionContainerStyle: React.CSSProperties = {
    backgroundColor: bgHex,
    color: textHex,
    fontFamily: sec.fontFamily || undefined,
    borderColor: borderHex,
    ...(sec.bgImageUrl
      ? {
          backgroundImage: `linear-gradient(rgba(6,8,15,${overlayOpacity / 100}), rgba(6,8,15,${overlayOpacity / 100})), url("${sec.bgImageUrl}")`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }
      : {}),
  };

  const handleEditableFocus = (editing: boolean) => {
    setIsTypingInline(editing);
    if (editing && !isSelected) {
      onSelectSection(sec.id);
    }
  };

  const resolvedLogoUrl = sec.logoUrl || context.brandAssets?.logoUrl;

  return (
    <div
      draggable={isEditMode && !isTypingInline}
      onDragStart={(e) => {
        if (!isEditMode || isTypingInline) {
          e.preventDefault();
          return;
        }
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', sec.id);
        onDragStartSection(index);
      }}
      onDragOver={(e) => {
        if (!isEditMode) return;
        onDragOverSection(e, index);
      }}
      onDrop={(e) => {
        if (!isEditMode) return;
        onDropOnSection(e, index);
      }}
      onDragEnd={() => {
        if (!isEditMode) return;
        onDragEndSection();
      }}
      onClick={() => {
        if (isEditMode) onSelectSection(sec.id);
      }}
      style={sectionContainerStyle}
      className={cn(
        'relative transition-all duration-150 group border-b',
        isEditMode && 'cursor-pointer',
        isEditMode && isSelected && 'ring-2 ring-blue-500 ring-inset',
        isEditMode && !isSelected && 'hover:ring-1 hover:ring-blue-400/60 hover:ring-inset',
        isDraggingThis && 'opacity-45'
      )}
    >
      {/* Vertical Drop Placement Line */}
      {isEditMode && dropIndicator === 'before' && (
        <div className="absolute top-0 left-0 right-0 h-1 bg-blue-500 z-40 shadow-[0_0_8px_rgba(59,130,246,0.9)] pointer-events-none" />
      )}
      {isEditMode && dropIndicator === 'after' && (
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-blue-500 z-40 shadow-[0_0_8px_rgba(59,130,246,0.9)] pointer-events-none" />
      )}

      {/* Edit Mode Floating Drag & Reorder Bar */}
      {isEditMode && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={cn(
            'absolute top-2.5 right-3 z-30 flex items-center gap-1 rounded-lg border border-slate-700 bg-[#090d16]/95 px-2 py-1 text-[11px] text-slate-200 shadow-xl backdrop-blur transition-opacity',
            isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          )}
        >
          <span
            className="inline-flex items-center gap-1 pr-1.5 mr-0.5 border-r border-slate-700 font-mono text-[10px] text-slate-300 cursor-grab"
            title="Drag section vertically to reorder"
          >
            <GripVertical className="w-3.5 h-3.5 text-slate-400" />
            <span>
              {String(index + 1).padStart(2, '0')} · {sec.name}
            </span>
          </span>

          <button
            type="button"
            onClick={() => onMoveSection(index, -1)}
            disabled={index === 0}
            title="Move Section Up"
            className="p-1 rounded hover:bg-slate-800 text-slate-300 disabled:opacity-30 cursor-pointer"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onMoveSection(index, 1)}
            disabled={index === totalCount - 1}
            title="Move Section Down"
            className="p-1 rounded hover:bg-slate-800 text-slate-300 disabled:opacity-30 cursor-pointer"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onAskNovaSection(sec.id)}
            title="AI Regenerate Block"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3 h-3" />
            <span>AI Edit</span>
          </button>

          <button
            type="button"
            onClick={() => onDuplicateSection(sec.id)}
            title="Duplicate Section"
            className="p-1 rounded hover:bg-slate-800 text-slate-300 cursor-pointer"
          >
            <Copy className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteSection(sec.id)}
            title="Delete Section"
            className="p-1 rounded hover:bg-red-950 text-red-400 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Animated Inner Wrapper (re-keys when user clicks Replay Animation) */}
      <div
        key={`${sec.id}-${sec.animation || 'none'}-${animationReplayKey}`}
        className={animClass}
        style={animStyle}
      >
        {/* ---------------- SECTION TEMPLATES ---------------- */}

        {sec.type === 'navbar' && (
          <header className="px-6 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              {resolvedLogoUrl ? (
                <img
                  src={resolvedLogoUrl}
                  alt={sec.headline || brandTitle}
                  className="h-8 w-8 rounded-lg object-contain bg-white/10 p-0.5 shrink-0"
                />
              ) : (
                <div
                  style={{ backgroundColor: accentHex, color: accentTextHex }}
                  className="w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs shrink-0"
                >
                  {(sec.headline || brandTitle).slice(0, 2).toUpperCase()}
                </div>
              )}
              <InlineEditable
                as="span"
                value={sec.headline || brandTitle}
                isEditMode={isEditMode}
                onFocusEdit={handleEditableFocus}
                onChange={(val) => onUpdateSectionField(sec.id, 'headline', val)}
                style={{ color: textHex }}
                className="font-extrabold tracking-tight text-sm truncate"
                placeholder="Brand Name"
              />
            </div>

            <nav
              className="hidden md:flex items-center gap-6 text-xs font-medium"
              style={{ color: mutedHex }}
            >
              {navLinks.map((link, idx) => {
                const lower = link.toLowerCase();
                const anchor = lower.includes('faq')
                  ? '#faq'
                  : lower.includes('proof') || lower.includes('review') || lower.includes('story')
                  ? '#testimonials'
                  : lower.includes('capab') || lower.includes('feat') || lower.includes('deliver')
                  ? '#features'
                  : lower.includes('arch') || lower.includes('how') || lower.includes('show')
                  ? '#showcase'
                  : ['#showcase', '#features', '#testimonials', '#faq'][idx % 4];

                return isEditMode ? (
                  <InlineEditable
                    key={idx}
                    as="span"
                    value={link}
                    isEditMode={isEditMode}
                    onFocusEdit={handleEditableFocus}
                    onChange={(val) => {
                      const next = [...navLinks];
                      next[idx] = val;
                      onUpdateSectionField(sec.id, 'navLinks', next);
                    }}
                    style={{ color: mutedHex }}
                    className="transition-colors"
                    placeholder={`Nav link ${idx + 1}`}
                  />
                ) : (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleInternalNavigation(anchor)}
                    style={{ color: mutedHex }}
                    className="hover:opacity-80 transition-opacity cursor-pointer"
                  >
                    {link}
                  </button>
                );
              })}
            </nav>

            {renderActionControl({
              href: sec.primaryCtaHref,
              newTab: sec.primaryCtaNewTab,
              style: { backgroundColor: accentHex, color: accentTextHex },
              className:
                'px-4 py-2 rounded-lg text-xs font-bold transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center',
              children: (
                <InlineEditable
                  as="span"
                  value={sec.primaryCtaText || context.primaryCta}
                  isEditMode={isEditMode}
                  onFocusEdit={handleEditableFocus}
                  onChange={(val) => onUpdateSectionField(sec.id, 'primaryCtaText', val)}
                  placeholder="Navbar CTA"
                />
              ),
            })}
          </header>
        )}

        {sec.type === 'hero' && (
          <section
            style={{
              paddingTop: `${(sec.spacingY || 18) * 3}px`,
              paddingBottom: `${(sec.spacingY || 18) * 3.5}px`,
            }}
            className={cn(
              'px-6 sm:px-12',
              sec.layoutVariant === 'split' && sec.imageUrl ? 'text-left' : alignClass
            )}
          >
            {sec.layoutVariant === 'split' && sec.imageUrl ? (
              <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                <div className="lg:col-span-6 flex flex-col justify-center space-y-5 text-left">
                  {sec.badge !== undefined && (
                    <InlineEditable
                      as="div"
                      value={sec.badge || ''}
                      isEditMode={isEditMode}
                      onFocusEdit={handleEditableFocus}
                      onChange={(val) => onUpdateSectionField(sec.id, 'badge', val)}
                      style={{ color: accentHex }}
                      className="text-[11px] font-mono font-bold uppercase tracking-widest"
                      placeholder="Eyebrow Badge"
                    />
                  )}
                  <InlineEditable
                    as="h1"
                    value={sec.headline || brandTitle}
                    isEditMode={isEditMode}
                    onFocusEdit={handleEditableFocus}
                    onChange={(val) => onUpdateSectionField(sec.id, 'headline', val)}
                    style={{ color: textHex }}
                    className={cn(heroHeadingClass, 'font-black tracking-tight leading-[1.08]')}
                    placeholder="Hero Headline"
                  />
                  <InlineEditable
                    as="p"
                    value={sec.subheadline || ''}
                    isEditMode={isEditMode}
                    onFocusEdit={handleEditableFocus}
                    onChange={(val) => onUpdateSectionField(sec.id, 'subheadline', val)}
                    style={{ color: mutedHex }}
                    className="text-sm sm:text-base max-w-xl leading-relaxed"
                    placeholder="Hero Subheadline"
                  />
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    {renderActionControl({
                      href: sec.primaryCtaHref,
                      newTab: sec.primaryCtaNewTab,
                      style: { backgroundColor: accentHex, color: accentTextHex },
                      className:
                        'px-6 py-3.5 rounded-xl text-xs font-bold transition-opacity hover:opacity-90 cursor-pointer inline-flex items-center gap-2 whitespace-nowrap',
                      children: (
                        <>
                          <InlineEditable
                            as="span"
                            value={sec.primaryCtaText || context.primaryCta}
                            isEditMode={isEditMode}
                            onFocusEdit={handleEditableFocus}
                            onChange={(val) => onUpdateSectionField(sec.id, 'primaryCtaText', val)}
                            placeholder="Primary CTA"
                          />
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                        </>
                      ),
                    })}
                    {sec.secondaryCtaText !== undefined &&
                      sec.secondaryCtaText !== '' &&
                      renderActionControl({
                        href: sec.secondaryCtaHref,
                        newTab: sec.secondaryCtaNewTab,
                        style: {
                          backgroundColor: surfaceHex,
                          borderColor: borderHex,
                          color: textHex,
                        },
                        className:
                          'px-5 py-3.5 rounded-xl text-xs font-semibold border transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap inline-flex items-center',
                        children: (
                          <InlineEditable
                            as="span"
                            value={sec.secondaryCtaText}
                            isEditMode={isEditMode}
                            onFocusEdit={handleEditableFocus}
                            onChange={(val) => onUpdateSectionField(sec.id, 'secondaryCtaText', val)}
                            placeholder="Secondary CTA"
                          />
                        ),
                      })}
                  </div>
                </div>
                <div className="lg:col-span-6">
                  <div
                    className="h-full min-h-[300px] rounded-2xl overflow-hidden border shadow-2xl relative"
                    style={{ borderColor: borderHex, backgroundColor: surfaceHex }}
                  >
                    <img
                      src={sec.imageUrl}
                      alt={sec.headline || brandTitle}
                      className="w-full h-full object-cover"
                    />
                    <div
                      className="absolute inset-x-0 bottom-0 p-4 flex items-center justify-between gap-2 text-left"
                      style={{
                        background:
                          'linear-gradient(to top, rgba(6,8,15,0.88) 0%, rgba(6,8,15,0.35) 65%, transparent 100%)',
                      }}
                    >
                      <InlineEditable
                        as="span"
                        value={sec.visualTag || `${brandTitle} Showcase`}
                        isEditMode={isEditMode}
                        onFocusEdit={handleEditableFocus}
                        onChange={(val) => onUpdateSectionField(sec.id, 'visualTag', val)}
                        className="text-xs font-bold text-white"
                        placeholder="Visual Tag"
                      />
                      <InlineEditable
                        as="span"
                        value={sec.proofMetric || context.pricePoint}
                        isEditMode={isEditMode}
                        onFocusEdit={handleEditableFocus}
                        onChange={(val) => onUpdateSectionField(sec.id, 'proofMetric', val)}
                        style={{ color: accentHex }}
                        className="text-xs font-mono font-extrabold"
                        placeholder="Proof Metric"
                      />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
            <div className="max-w-5xl mx-auto space-y-6">
              {sec.badge !== undefined && (
                <InlineEditable
                  as="div"
                  value={sec.badge || ''}
                  isEditMode={isEditMode}
                  onFocusEdit={handleEditableFocus}
                  onChange={(val) => onUpdateSectionField(sec.id, 'badge', val)}
                  style={{ color: accentHex }}
                  className="text-[11px] font-mono font-bold uppercase tracking-widest"
                  placeholder="Eyebrow Badge"
                />
              )}

              <InlineEditable
                as="h1"
                value={sec.headline || brandTitle}
                isEditMode={isEditMode}
                onFocusEdit={handleEditableFocus}
                onChange={(val) => onUpdateSectionField(sec.id, 'headline', val)}
                style={{ color: textHex }}
                className={cn(heroHeadingClass, 'font-black tracking-tight leading-[1.12]')}
                placeholder="Hero Headline"
              />

              <InlineEditable
                as="p"
                value={sec.subheadline || ''}
                isEditMode={isEditMode}
                onFocusEdit={handleEditableFocus}
                onChange={(val) => onUpdateSectionField(sec.id, 'subheadline', val)}
                style={{ color: mutedHex }}
                className={cn(
                  'text-sm sm:text-base max-w-2xl leading-relaxed',
                  textAlign === 'center' && 'mx-auto',
                  textAlign === 'right' && 'ml-auto'
                )}
                placeholder="Hero Subheadline"
              />

              <div
                className={cn(
                  'flex flex-wrap items-center gap-3 pt-2',
                  textAlign === 'center'
                    ? 'justify-center'
                    : textAlign === 'right'
                    ? 'justify-end'
                    : 'justify-start'
                )}
              >
                {renderActionControl({
                  href: sec.primaryCtaHref,
                  newTab: sec.primaryCtaNewTab,
                  style: { backgroundColor: accentHex, color: accentTextHex },
                  className:
                    'px-6 py-3.5 rounded-xl text-xs font-bold transition-opacity hover:opacity-90 cursor-pointer inline-flex items-center gap-2 whitespace-nowrap',
                  children: (
                    <>
                      <InlineEditable
                        as="span"
                        value={sec.primaryCtaText || context.primaryCta}
                        isEditMode={isEditMode}
                        onFocusEdit={handleEditableFocus}
                        onChange={(val) => onUpdateSectionField(sec.id, 'primaryCtaText', val)}
                        placeholder="Primary CTA"
                      />
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </>
                  ),
                })}
                {sec.secondaryCtaText !== undefined &&
                  sec.secondaryCtaText !== '' &&
                  renderActionControl({
                    href: sec.secondaryCtaHref,
                    newTab: sec.secondaryCtaNewTab,
                    style: {
                      backgroundColor: surfaceHex,
                      borderColor: borderHex,
                      color: textHex,
                    },
                    className:
                      'px-5 py-3.5 rounded-xl text-xs font-semibold border transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap inline-flex items-center',
                    children: (
                      <InlineEditable
                        as="span"
                        value={sec.secondaryCtaText}
                        isEditMode={isEditMode}
                        onFocusEdit={handleEditableFocus}
                        onChange={(val) => onUpdateSectionField(sec.id, 'secondaryCtaText', val)}
                        placeholder="Secondary CTA"
                      />
                    ),
                  })}
              </div>

              {sec.imageUrl ? (
                <div className="pt-6 max-w-4xl mx-auto">
                  <div
                    className="rounded-2xl overflow-hidden border shadow-2xl"
                    style={{ borderColor: borderHex, backgroundColor: surfaceHex }}
                  >
                    <div className="relative">
                      <img
                        src={sec.imageUrl}
                        alt={sec.headline || brandTitle}
                        className="w-full h-72 sm:h-[400px] object-cover"
                      />
                      <div
                        className="absolute inset-x-0 bottom-0 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-2 text-left"
                        style={{
                          background:
                            'linear-gradient(to top, rgba(6,8,15,0.88) 0%, rgba(6,8,15,0.45) 60%, transparent 100%)',
                        }}
                      >
                        <InlineEditable
                          as="span"
                          value={sec.visualTag || `${brandTitle} Brand Showcase`}
                          isEditMode={isEditMode}
                          onFocusEdit={handleEditableFocus}
                          onChange={(val) => onUpdateSectionField(sec.id, 'visualTag', val)}
                          className="text-xs font-bold text-white"
                          placeholder="Visual Tag"
                        />
                        <InlineEditable
                          as="span"
                          value={sec.proofMetric || context.pricePoint}
                          isEditMode={isEditMode}
                          onFocusEdit={handleEditableFocus}
                          onChange={(val) => onUpdateSectionField(sec.id, 'proofMetric', val)}
                          style={{ color: accentHex }}
                          className="text-xs font-mono font-extrabold"
                          placeholder="Proof Metric"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="pt-8 max-w-3xl mx-auto">
                  <div
                    style={{ backgroundColor: surfaceHex, borderColor: borderHex }}
                    className="rounded-2xl border p-6 text-left space-y-4"
                  >
                    <div
                      style={{ borderColor: borderHex, color: mutedHex }}
                      className="flex items-center justify-between border-b pb-3 text-[11px] font-mono"
                    >
                      <InlineEditable
                        as="span"
                        value={sec.visualTag || `${brandTitle} System Preview`}
                        isEditMode={isEditMode}
                        onFocusEdit={handleEditableFocus}
                        onChange={(val) => onUpdateSectionField(sec.id, 'visualTag', val)}
                        placeholder="Visual Tag"
                      />
                      <InlineEditable
                        as="span"
                        value={sec.proofMetric || context.pricePoint}
                        isEditMode={isEditMode}
                        onFocusEdit={handleEditableFocus}
                        onChange={(val) => onUpdateSectionField(sec.id, 'proofMetric', val)}
                        style={{ color: accentHex }}
                        className="font-bold"
                        placeholder="Proof Metric"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div
                        style={{ backgroundColor: innerBoxHex, borderColor: borderHex }}
                        className="p-3.5 rounded-xl border space-y-1"
                      >
                        <div className="text-[10px] font-mono uppercase" style={{ color: mutedHex }}>
                          Target Buyer
                        </div>
                        <div className="text-xs font-bold leading-snug" style={{ color: textHex }}>
                          {context.targetAudience}
                        </div>
                      </div>
                      <div
                        style={{ backgroundColor: innerBoxHex, borderColor: borderHex }}
                        className="p-3.5 rounded-xl border space-y-1"
                      >
                        <div className="text-[10px] font-mono uppercase" style={{ color: mutedHex }}>
                          Bottleneck Removed
                        </div>
                        <div
                          className="text-xs font-bold leading-snug line-clamp-2"
                          style={{ color: textHex }}
                        >
                          {context.painPoints[0]}
                        </div>
                      </div>
                      <div
                        style={{ backgroundColor: innerBoxHex, borderColor: borderHex }}
                        className="p-3.5 rounded-xl border space-y-1"
                      >
                        <div className="text-[10px] font-mono uppercase" style={{ color: mutedHex }}>
                          Core Deliverable
                        </div>
                        <div
                          className="text-xs font-bold leading-snug line-clamp-2"
                          style={{ color: textHex }}
                        >
                          {context.coreOffer}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
            )}
          </section>
        )}

        {sec.type === 'showcase' && (
          <section
            id="showcase"
            style={{
              paddingTop: `${(sec.spacingY || 16) * 3.5}px`,
              paddingBottom: `${(sec.spacingY || 16) * 3.5}px`,
            }}
            className="px-6 max-w-6xl mx-auto"
          >
            <div className={cn('space-y-2.5 mb-10', alignClass)}>
              {sec.badge !== undefined && (
                <InlineEditable
                  as="div"
                  value={sec.badge || ''}
                  isEditMode={isEditMode}
                  onFocusEdit={handleEditableFocus}
                  onChange={(val) => onUpdateSectionField(sec.id, 'badge', val)}
                  style={{ color: accentHex }}
                  className="text-[11px] font-mono font-bold uppercase tracking-widest"
                  placeholder="Eyebrow"
                />
              )}
              <InlineEditable
                as="h2"
                value={sec.headline || ''}
                isEditMode={isEditMode}
                onFocusEdit={handleEditableFocus}
                onChange={(val) => onUpdateSectionField(sec.id, 'headline', val)}
                style={{ color: textHex }}
                className={cn(sectionHeadingClass, 'font-extrabold')}
                placeholder="Section Headline"
              />
              <InlineEditable
                as="p"
                value={sec.subheadline || ''}
                isEditMode={isEditMode}
                onFocusEdit={handleEditableFocus}
                onChange={(val) => onUpdateSectionField(sec.id, 'subheadline', val)}
                style={{ color: mutedHex }}
                className={cn(
                  'text-xs sm:text-sm max-w-2xl',
                  textAlign === 'center' && 'mx-auto',
                  textAlign === 'right' && 'ml-auto'
                )}
                placeholder="Section Subheadline"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch">
              {sec.imageUrl ? (
                <div
                  className="rounded-2xl overflow-hidden border flex flex-col justify-between"
                  style={{ borderColor: borderHex, backgroundColor: surfaceHex }}
                >
                  <img
                    src={sec.imageUrl}
                    alt={sec.headline || 'Showcase'}
                    className="w-full h-72 md:h-full min-h-[280px] object-cover"
                  />
                  {sec.visualTag && (
                    <div
                      className="px-4 py-3 border-t text-left flex items-center justify-between text-[11px] font-mono"
                      style={{ borderColor: borderHex, color: mutedHex }}
                    >
                      <InlineEditable
                        as="span"
                        value={sec.visualTag}
                        isEditMode={isEditMode}
                        onFocusEdit={handleEditableFocus}
                        onChange={(val) => onUpdateSectionField(sec.id, 'visualTag', val)}
                        placeholder="Visual Label"
                      />
                      <span style={{ color: accentHex }} className="font-bold">
                        {brandTitle}
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div
                  style={{ backgroundColor: surfaceHex, borderColor: borderHex }}
                  className="rounded-2xl border p-6 space-y-4 text-left"
                >
                  <InlineEditable
                    as="div"
                    value={sec.visualTag || 'OPERATIONAL FLOW'}
                    isEditMode={isEditMode}
                    onFocusEdit={handleEditableFocus}
                    onChange={(val) => onUpdateSectionField(sec.id, 'visualTag', val)}
                    style={{ color: mutedHex }}
                    className="text-[11px] font-mono uppercase tracking-wider"
                    placeholder="Visual Tag"
                  />
                  <div className="text-lg font-extrabold leading-snug" style={{ color: textHex }}>
                    {context.positioning}
                  </div>
                  <div className="space-y-2 pt-2 border-t" style={{ borderColor: borderHex }}>
                    {context.differentiators.slice(0, 3).map((d, i) => (
                      <div key={i} className="flex items-center gap-2 text-xs" style={{ color: mutedHex }}>
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        <span>{d}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3 text-left flex flex-col justify-center">
                {(sec.items || []).map((it, idx) => (
                  <div
                    key={idx}
                    style={{ backgroundColor: surfaceHex, borderColor: borderHex }}
                    className="p-4 rounded-xl border flex gap-3.5"
                  >
                    <span
                      style={{ color: accentHex }}
                      className="font-mono text-xs font-bold tabular-nums pt-0.5 shrink-0"
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <InlineEditable
                        as="h3"
                        value={it.title}
                        isEditMode={isEditMode}
                        onFocusEdit={handleEditableFocus}
                        onChange={(val) => updateItemField(idx, 'title', val)}
                        style={{ color: textHex }}
                        className="text-xs font-bold"
                        placeholder="Card Title"
                      />
                      {it.badge !== undefined && (
                        <InlineEditable
                          as="span"
                          value={it.badge}
                          isEditMode={isEditMode}
                          onFocusEdit={handleEditableFocus}
                          onChange={(val) => updateItemField(idx, 'badge', val)}
                          style={{ color: accentHex }}
                          className="text-[10px] font-mono font-bold uppercase"
                          placeholder="Tag"
                        />
                      )}
                    </div>
                    <InlineEditable
                      as="p"
                      value={it.description}
                      isEditMode={isEditMode}
                      onFocusEdit={handleEditableFocus}
                      onChange={(val) => updateItemField(idx, 'description', val)}
                      style={{ color: mutedHex }}
                      className="text-xs leading-relaxed"
                      placeholder="Card Description"
                    />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {sec.type === 'amenities' && (
          <section
            id="features"
            style={{
              paddingTop: `${(sec.spacingY || 16) * 3.5}px`,
              paddingBottom: `${(sec.spacingY || 16) * 3.5}px`,
            }}
            className="px-6 max-w-6xl mx-auto"
          >
            <div className={cn('space-y-2.5 mb-10', alignClass)}>
              {sec.badge !== undefined && (
                <InlineEditable
                  as="div"
                  value={sec.badge || ''}
                  isEditMode={isEditMode}
                  onFocusEdit={handleEditableFocus}
                  onChange={(val) => onUpdateSectionField(sec.id, 'badge', val)}
                  style={{ color: accentHex }}
                  className="text-[11px] font-mono font-bold uppercase tracking-widest"
                  placeholder="Eyebrow"
                />
              )}
              <InlineEditable
                as="h2"
                value={sec.headline || ''}
                isEditMode={isEditMode}
                onFocusEdit={handleEditableFocus}
                onChange={(val) => onUpdateSectionField(sec.id, 'headline', val)}
                style={{ color: textHex }}
                className={cn(sectionHeadingClass, 'font-extrabold')}
                placeholder="Capabilities Headline"
              />
              <InlineEditable
                as="p"
                value={sec.subheadline || ''}
                isEditMode={isEditMode}
                onFocusEdit={handleEditableFocus}
                onChange={(val) => onUpdateSectionField(sec.id, 'subheadline', val)}
                style={{ color: mutedHex }}
                className={cn(
                  'text-xs sm:text-sm max-w-2xl',
                  textAlign === 'center' && 'mx-auto',
                  textAlign === 'right' && 'ml-auto'
                )}
                placeholder="Capabilities Subheadline"
              />
            </div>

            {sec.imageUrl && (
              <div
                className="mb-8 rounded-2xl overflow-hidden border grid grid-cols-1 md:grid-cols-12 items-stretch"
                style={{ borderColor: borderHex, backgroundColor: surfaceHex }}
              >
                <div className="md:col-span-5">
                  <img
                    src={sec.imageUrl}
                    alt={sec.headline || 'Brand Lifestyle'}
                    className="w-full h-56 md:h-full object-cover"
                  />
                </div>
                <div className="md:col-span-7 p-6 flex flex-col justify-center text-left space-y-2">
                  <div className="text-[10px] font-mono font-bold uppercase tracking-wider" style={{ color: accentHex }}>
                    {brandTitle} · Brand Visual Experience
                  </div>
                  <div className="text-base sm:text-lg font-extrabold leading-snug" style={{ color: textHex }}>
                    {context.coreOffer}
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: mutedHex }}>
                    {context.positioning}
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-left">
              {(sec.items || []).map((it, idx) => (
                <div
                  key={idx}
                  style={{ backgroundColor: surfaceHex, borderColor: borderHex }}
                  className="p-5 rounded-2xl border space-y-2"
                >
                  {it.badge !== undefined && (
                    <InlineEditable
                      as="div"
                      value={it.badge}
                      isEditMode={isEditMode}
                      onFocusEdit={handleEditableFocus}
                      onChange={(val) => updateItemField(idx, 'badge', val)}
                      style={{ color: accentHex }}
                      className="text-[10px] font-mono font-bold uppercase"
                      placeholder="Card Badge"
                    />
                  )}
                  <InlineEditable
                    as="h3"
                    value={it.title}
                    isEditMode={isEditMode}
                    onFocusEdit={handleEditableFocus}
                    onChange={(val) => updateItemField(idx, 'title', val)}
                    style={{ color: textHex }}
                    className="text-xs font-bold"
                    placeholder="Card Title"
                  />
                  <InlineEditable
                    as="p"
                    value={it.description}
                    isEditMode={isEditMode}
                    onFocusEdit={handleEditableFocus}
                    onChange={(val) => updateItemField(idx, 'description', val)}
                    style={{ color: mutedHex }}
                    className="text-xs leading-relaxed"
                    placeholder="Card Description"
                  />
                </div>
              ))}
            </div>
          </section>
        )}

        {sec.type === 'optin_form' && (
          <section
            id="optin-form"
            style={{
              paddingTop: `${(sec.spacingY || 16) * 3.5}px`,
              paddingBottom: `${(sec.spacingY || 16) * 3.5}px`,
            }}
            className="px-6 max-w-5xl mx-auto text-center"
          >
            <div
              style={{ backgroundColor: surfaceHex, borderColor: borderHex }}
              className="max-w-3xl mx-auto border rounded-3xl overflow-hidden grid grid-cols-1 md:grid-cols-12"
            >
              {sec.imageUrl && (
                <div className="md:col-span-5 relative min-h-[220px]">
                  <img
                    src={sec.imageUrl}
                    alt={sec.headline || 'Lead Offer'}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className={cn('p-8 space-y-5', sec.imageUrl ? 'md:col-span-7 text-left' : 'md:col-span-12')}>
                {sec.badge !== undefined && (
                  <InlineEditable
                    as="div"
                    value={sec.badge || ''}
                    isEditMode={isEditMode}
                    onFocusEdit={handleEditableFocus}
                    onChange={(val) => onUpdateSectionField(sec.id, 'badge', val)}
                    style={{ color: accentHex }}
                    className="text-[11px] font-mono font-bold uppercase tracking-wider"
                    placeholder="Form Eyebrow"
                  />
                )}
                <InlineEditable
                  as="h2"
                  value={sec.headline || ''}
                  isEditMode={isEditMode}
                  onFocusEdit={handleEditableFocus}
                  onChange={(val) => onUpdateSectionField(sec.id, 'headline', val)}
                  style={{ color: textHex }}
                  className={cn(sectionHeadingClass, 'font-extrabold')}
                  placeholder="Form Headline"
                />
                <InlineEditable
                  as="p"
                  value={sec.subheadline || ''}
                  isEditMode={isEditMode}
                  onFocusEdit={handleEditableFocus}
                  onChange={(val) => onUpdateSectionField(sec.id, 'subheadline', val)}
                  style={{ color: mutedHex }}
                  className="text-xs sm:text-sm"
                  placeholder="Form Subheadline"
                />

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (isEditMode) return;
                    if (!optinName.trim() || !optinEmail.includes('@')) {
                      toast.error('Please enter your name and a valid email address.');
                      return;
                    }
                    toast.success('Registration confirmed! Advancing to next funnel step.');
                    handleInternalNavigation(sec.primaryCtaHref);
                  }}
                  className="space-y-3 pt-1 text-left"
                >
                  <div>
                    <InlineEditable
                      as="div"
                      value={sec.formNameLabel || 'Full Name'}
                      isEditMode={isEditMode}
                      onFocusEdit={handleEditableFocus}
                      onChange={(val) => onUpdateSectionField(sec.id, 'formNameLabel', val)}
                      style={{ color: mutedHex }}
                      className="text-[11px] font-medium block mb-1"
                      placeholder="Name Label"
                    />
                    <input
                      type="text"
                      value={optinName}
                      onChange={(e) => setOptinName(e.target.value)}
                      placeholder="Enter your name"
                      style={{ backgroundColor: innerBoxHex, borderColor: borderHex, color: textHex }}
                      className="w-full p-2.5 rounded-xl border text-xs focus:outline-none"
                    />
                  </div>
                  <div>
                    <InlineEditable
                      as="div"
                      value={sec.formEmailLabel || 'Work Email'}
                      isEditMode={isEditMode}
                      onFocusEdit={handleEditableFocus}
                      onChange={(val) => onUpdateSectionField(sec.id, 'formEmailLabel', val)}
                      style={{ color: mutedHex }}
                      className="text-[11px] font-medium block mb-1"
                      placeholder="Email Label"
                    />
                    <input
                      type="email"
                      value={optinEmail}
                      onChange={(e) => setOptinEmail(e.target.value)}
                      placeholder="name@company.com"
                      style={{ backgroundColor: innerBoxHex, borderColor: borderHex, color: textHex }}
                      className="w-full p-2.5 rounded-xl border text-xs focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    style={{ backgroundColor: accentHex, color: accentTextHex }}
                    className={cn(
                      'w-full py-3 rounded-xl font-bold text-xs transition-opacity hover:opacity-90 flex items-center justify-center gap-1.5 cursor-pointer',
                      btnAnimClass
                    )}
                  >
                    <InlineEditable
                      as="span"
                      value={sec.primaryCtaText || 'GET INSTANT ACCESS'}
                      isEditMode={isEditMode}
                      onFocusEdit={handleEditableFocus}
                      onChange={(val) => onUpdateSectionField(sec.id, 'primaryCtaText', val)}
                      placeholder="Submit CTA"
                    />
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </form>

                {sec.items && sec.items.length > 0 && (
                  <div className="pt-4 border-t space-y-2 text-left" style={{ borderColor: borderHex }}>
                    {sec.items.map((it, idx) => (
                      <div key={idx} className="flex items-start gap-2 text-xs">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <div className="space-x-1">
                          <InlineEditable
                            as="span"
                            value={it.title}
                            isEditMode={isEditMode}
                            onFocusEdit={handleEditableFocus}
                            onChange={(val) => updateItemField(idx, 'title', val)}
                            style={{ color: textHex }}
                            className="font-bold"
                            placeholder="Bullet Title"
                          />
                          <span style={{ color: mutedHex }}>:</span>
                          <InlineEditable
                            as="span"
                            value={it.description}
                            isEditMode={isEditMode}
                            onFocusEdit={handleEditableFocus}
                            onChange={(val) => updateItemField(idx, 'description', val)}
                            style={{ color: mutedHex }}
                            placeholder="Bullet Description"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {sec.type === 'checkout_form' && (
          <section
            style={{
              paddingTop: `${(sec.spacingY || 16) * 3.5}px`,
              paddingBottom: `${(sec.spacingY || 16) * 3.5}px`,
            }}
            className="px-6 max-w-4xl mx-auto"
          >
            <div
              style={{ backgroundColor: surfaceHex, borderColor: borderHex }}
              className="grid grid-cols-1 md:grid-cols-2 gap-8 border p-8 rounded-3xl"
            >
              <div className="space-y-4 text-left">
                {sec.imageUrl && (
                  <div className="rounded-xl overflow-hidden border h-32" style={{ borderColor: borderHex }}>
                    <img src={sec.imageUrl} alt={sec.headline || 'Checkout Offer'} className="w-full h-full object-cover" />
                  </div>
                )}
                <InlineEditable
                  as="div"
                  value={sec.badge || 'ORDER SUMMARY'}
                  isEditMode={isEditMode}
                  onFocusEdit={handleEditableFocus}
                  onChange={(val) => onUpdateSectionField(sec.id, 'badge', val)}
                  style={{ color: accentHex }}
                  className="text-[10px] font-mono font-bold uppercase"
                  placeholder="Checkout Eyebrow"
                />
                <InlineEditable
                  as="h3"
                  value={sec.headline || ''}
                  isEditMode={isEditMode}
                  onFocusEdit={handleEditableFocus}
                  onChange={(val) => onUpdateSectionField(sec.id, 'headline', val)}
                  style={{ color: textHex }}
                  className="text-2xl font-black"
                  placeholder="Checkout Headline"
                />
                <InlineEditable
                  as="p"
                  value={sec.subheadline || ''}
                  isEditMode={isEditMode}
                  onFocusEdit={handleEditableFocus}
                  onChange={(val) => onUpdateSectionField(sec.id, 'subheadline', val)}
                  style={{ color: mutedHex }}
                  className="text-xs"
                  placeholder="Checkout Subheadline"
                />

                <div className="space-y-3 pt-2">
                  {(sec.items || []).map((it, idx) => (
                    <div
                      key={idx}
                      style={{ backgroundColor: innerBoxHex, borderColor: borderHex }}
                      className="p-3.5 rounded-xl border flex justify-between items-center text-xs gap-2"
                    >
                      <div className="min-w-0">
                        <InlineEditable
                          as="div"
                          value={it.title}
                          isEditMode={isEditMode}
                          onFocusEdit={handleEditableFocus}
                          onChange={(val) => updateItemField(idx, 'title', val)}
                          style={{ color: textHex }}
                          className="font-bold"
                          placeholder="Line Item Title"
                        />
                        <InlineEditable
                          as="div"
                          value={it.description}
                          isEditMode={isEditMode}
                          onFocusEdit={handleEditableFocus}
                          onChange={(val) => updateItemField(idx, 'description', val)}
                          style={{ color: mutedHex }}
                          className="text-[11px]"
                          placeholder="Line Item Description"
                        />
                      </div>
                      <InlineEditable
                        as="span"
                        value={it.price || context.pricePoint}
                        isEditMode={isEditMode}
                        onFocusEdit={handleEditableFocus}
                        onChange={(val) => updateItemField(idx, 'price', val)}
                        style={{ color: accentHex }}
                        className="font-mono font-bold ml-2 tabular-nums shrink-0"
                        placeholder="Price"
                      />
                    </div>
                  ))}
                </div>

                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-xs text-emerald-500">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <InlineEditable
                    as="span"
                    value={sec.guaranteeText || context.guarantee}
                    isEditMode={isEditMode}
                    onFocusEdit={handleEditableFocus}
                    onChange={(val) => onUpdateSectionField(sec.id, 'guaranteeText', val)}
                    placeholder="Guarantee Note"
                  />
                </div>
              </div>

              <div
                style={{ backgroundColor: innerBoxHex, borderColor: borderHex }}
                className="p-6 rounded-2xl border space-y-4 text-left"
              >
                <div
                  style={{ borderColor: borderHex }}
                  className="flex justify-between items-center pb-2 border-b text-xs"
                >
                  <span className="font-bold flex items-center gap-1.5" style={{ color: textHex }}>
                    <CreditCard className="w-4 h-4 text-blue-500" />
                    <span>Payment Details</span>
                  </span>
                  <span className="font-mono text-[10px]" style={{ color: mutedHex }}>
                    256-Bit SSL
                  </span>
                </div>
                <div className="space-y-2.5 text-xs">
                  <div>
                    <label className="block mb-1 text-[11px]" style={{ color: mutedHex }}>
                      Card Number
                    </label>
                    <input
                      type="text"
                      placeholder="•••• •••• •••• 4242"
                      style={{ backgroundColor: surfaceHex, borderColor: borderHex, color: textHex }}
                      className="w-full p-2.5 rounded-lg border font-mono"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block mb-1 text-[11px]" style={{ color: mutedHex }}>
                        Expiry
                      </label>
                      <input
                        type="text"
                        placeholder="MM / YY"
                        style={{ backgroundColor: surfaceHex, borderColor: borderHex, color: textHex }}
                        className="w-full p-2.5 rounded-lg border font-mono"
                      />
                    </div>
                    <div>
                      <label className="block mb-1 text-[11px]" style={{ color: mutedHex }}>
                        CVC
                      </label>
                      <input
                        type="text"
                        placeholder="•••"
                        style={{ backgroundColor: surfaceHex, borderColor: borderHex, color: textHex }}
                        className="w-full p-2.5 rounded-lg border font-mono"
                      />
                    </div>
                  </div>
                  {sec.paymentProvider && sec.paymentProvider !== 'internal' ? (
                    <div className="space-y-2.5 pt-2">
                      {(sec.paymentProvider === 'paystack' ||
                        sec.paymentProvider === 'paystack_and_paypal') &&
                        sec.paystackUrl &&
                        renderActionControl({
                          href: sec.paystackUrl,
                          newTab: sec.primaryCtaNewTab !== false,
                          style: { backgroundColor: '#00C3F7', color: '#041E2B' },
                          className:
                            'w-full py-3 rounded-xl font-extrabold text-xs transition-opacity hover:opacity-90 flex items-center justify-center gap-2 cursor-pointer',
                          children: (
                            <>
                              <CreditCard className="w-3.5 h-3.5 shrink-0" />
                              <span>Pay Securely with Paystack</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </>
                          ),
                        })}
                      {(sec.paymentProvider === 'paypal' ||
                        sec.paymentProvider === 'paystack_and_paypal') &&
                        sec.paypalUrl &&
                        renderActionControl({
                          href: sec.paypalUrl,
                          newTab: sec.primaryCtaNewTab !== false,
                          style: { backgroundColor: '#FFC439', color: '#003087' },
                          className:
                            'w-full py-3 rounded-xl font-extrabold text-xs transition-opacity hover:opacity-90 flex items-center justify-center gap-2 cursor-pointer',
                          children: (
                            <>
                              <CreditCard className="w-3.5 h-3.5 shrink-0" />
                              <span>Checkout with PayPal</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </>
                          ),
                        })}
                      {sec.paymentProvider === 'custom_url' &&
                        sec.destinationUrl &&
                        renderActionControl({
                          href: sec.destinationUrl,
                          newTab: sec.primaryCtaNewTab !== false,
                          style: { backgroundColor: accentHex, color: accentTextHex },
                          className:
                            'w-full py-3 rounded-xl font-extrabold text-xs transition-opacity hover:opacity-90 flex items-center justify-center gap-2 cursor-pointer',
                          children: (
                            <>
                              <span>{sec.primaryCtaText || 'Proceed to Checkout'}</span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            </>
                          ),
                        })}
                      <p className="text-[10px] text-center" style={{ color: mutedHex }}>
                        Hosted checkout opens via your connected payment provider URL.
                      </p>
                    </div>
                  ) : (
                    renderActionControl({
                      href: sec.primaryCtaHref,
                      newTab: sec.primaryCtaNewTab,
                      onInternalClick: () => {
                        toast.success('Order preview verified! Advancing to next step.');
                        handleInternalNavigation(sec.primaryCtaHref);
                      },
                      style: { backgroundColor: accentHex, color: accentTextHex },
                      className:
                        'w-full mt-2 py-3 rounded-xl font-bold text-xs transition-opacity hover:opacity-90 flex items-center justify-center gap-1.5 cursor-pointer',
                      children: (
                        <InlineEditable
                          as="span"
                          value={sec.primaryCtaText || 'COMPLETE ORDER'}
                          isEditMode={isEditMode}
                          onFocusEdit={handleEditableFocus}
                          onChange={(val) => onUpdateSectionField(sec.id, 'primaryCtaText', val)}
                          placeholder="Checkout CTA"
                        />
                      ),
                    })
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {sec.type === 'upsell_offer' && (
          <section
            style={{
              paddingTop: `${(sec.spacingY || 16) * 3.5}px`,
              paddingBottom: `${(sec.spacingY || 16) * 3.5}px`,
            }}
            className="px-6 max-w-4xl mx-auto text-center"
          >
            <div
              style={{ backgroundColor: surfaceHex, borderColor: accentHex }}
              className="max-w-2xl mx-auto border p-8 sm:p-10 rounded-3xl space-y-6"
            >
              {sec.imageUrl && (
                <div className="rounded-2xl overflow-hidden border h-44" style={{ borderColor: borderHex }}>
                  <img src={sec.imageUrl} alt={sec.headline || 'Upsell Offer'} className="w-full h-full object-cover" />
                </div>
              )}
              {sec.badge !== undefined && (
                <InlineEditable
                  as="div"
                  value={sec.badge || ''}
                  isEditMode={isEditMode}
                  onFocusEdit={handleEditableFocus}
                  onChange={(val) => onUpdateSectionField(sec.id, 'badge', val)}
                  style={{ color: accentHex }}
                  className="text-xs font-mono font-bold uppercase tracking-wider"
                  placeholder="Upsell Badge"
                />
              )}
              <InlineEditable
                as="h2"
                value={sec.headline || ''}
                isEditMode={isEditMode}
                onFocusEdit={handleEditableFocus}
                onChange={(val) => onUpdateSectionField(sec.id, 'headline', val)}
                style={{ color: textHex }}
                className={cn(sectionHeadingClass, 'font-black')}
                placeholder="Upsell Headline"
              />
              <InlineEditable
                as="p"
                value={sec.subheadline || ''}
                isEditMode={isEditMode}
                onFocusEdit={handleEditableFocus}
                onChange={(val) => onUpdateSectionField(sec.id, 'subheadline', val)}
                style={{ color: mutedHex }}
                className="text-sm max-w-lg mx-auto"
                placeholder="Upsell Subheadline"
              />

              <div className="space-y-3 pt-2 text-left">
                {(sec.items || []).map((it, idx) => (
                  <div
                    key={idx}
                    style={{ backgroundColor: innerBoxHex, borderColor: borderHex }}
                    className="p-4 rounded-xl border space-y-1"
                  >
                    <div className="font-bold text-xs flex items-center gap-2" style={{ color: textHex }}>
                      <Star className="w-3.5 h-3.5 shrink-0" style={{ color: accentHex, fill: accentHex }} />
                      <InlineEditable
                        as="span"
                        value={it.title}
                        isEditMode={isEditMode}
                        onFocusEdit={handleEditableFocus}
                        onChange={(val) => updateItemField(idx, 'title', val)}
                        placeholder="Upsell Benefit Title"
                      />
                    </div>
                    <InlineEditable
                      as="div"
                      value={it.description}
                      isEditMode={isEditMode}
                      onFocusEdit={handleEditableFocus}
                      onChange={(val) => updateItemField(idx, 'description', val)}
                      style={{ color: mutedHex }}
                      className="text-xs pl-5"
                      placeholder="Upsell Benefit Description"
                    />
                  </div>
                ))}
              </div>

              <div className="pt-2 space-y-3">
                {renderActionControl({
                  href: sec.primaryCtaHref,
                  newTab: sec.primaryCtaNewTab,
                  onInternalClick: () => {
                    toast.success('Upgrade selected! Advancing to Resource Delivery.');
                    handleInternalNavigation(sec.primaryCtaHref);
                  },
                  style: { backgroundColor: accentHex, color: accentTextHex },
                  className:
                    'w-full py-3.5 rounded-xl font-bold text-xs transition-opacity hover:opacity-90 cursor-pointer flex items-center justify-center',
                  children: (
                    <InlineEditable
                      as="span"
                      value={sec.primaryCtaText || 'YES! UPGRADE MY ORDER'}
                      isEditMode={isEditMode}
                      onFocusEdit={handleEditableFocus}
                      onChange={(val) => onUpdateSectionField(sec.id, 'primaryCtaText', val)}
                      placeholder="Accept Upsell CTA"
                    />
                  ),
                })}
                {renderActionControl({
                  href: sec.secondaryCtaHref,
                  newTab: sec.secondaryCtaNewTab,
                  style: { color: mutedHex },
                  className:
                    'text-xs hover:opacity-80 transition-opacity underline cursor-pointer block mx-auto',
                  children: (
                    <InlineEditable
                      as="span"
                      value={sec.secondaryCtaText || 'No thanks, continue to delivery'}
                      isEditMode={isEditMode}
                      onFocusEdit={handleEditableFocus}
                      onChange={(val) => onUpdateSectionField(sec.id, 'secondaryCtaText', val)}
                      placeholder="Decline Link Text"
                    />
                  ),
                })}
              </div>
            </div>
          </section>
        )}

        {sec.type === 'webinar_registration' && (
          <section
            id="webinar-register"
            style={{
              paddingTop: `${(sec.spacingY || 18) * 3.2}px`,
              paddingBottom: `${(sec.spacingY || 18) * 3.2}px`,
            }}
            className="px-6 sm:px-10 max-w-6xl mx-auto"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Column: Schedule, Hook, Presenter, Secrets */}
              <div className="lg:col-span-7 space-y-5 text-left">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono font-bold uppercase tracking-wider">
                  <InlineEditable
                    as="span"
                    value={sec.badge || 'LIVE TRAINING BRIEFING'}
                    isEditMode={isEditMode}
                    onFocusEdit={handleEditableFocus}
                    onChange={(val) => onUpdateSectionField(sec.id, 'badge', val)}
                    style={{ color: accentHex }}
                    placeholder="Event Badge"
                  />
                  <span style={{ color: mutedHex }}>·</span>
                  <span className="inline-flex items-center gap-1" style={{ color: mutedHex }}>
                    <Calendar className="w-3.5 h-3.5" style={{ color: accentHex }} />
                    <InlineEditable
                      as="span"
                      value={sec.eventDateText || 'This Thursday · Live Broadcast'}
                      isEditMode={isEditMode}
                      onFocusEdit={handleEditableFocus}
                      onChange={(val) => onUpdateSectionField(sec.id, 'eventDateText', val)}
                      placeholder="Event Date"
                    />
                  </span>
                  <span style={{ color: mutedHex }}>·</span>
                  <span className="inline-flex items-center gap-1 tabular-nums" style={{ color: mutedHex }}>
                    <Clock className="w-3.5 h-3.5" style={{ color: accentHex }} />
                    <InlineEditable
                      as="span"
                      value={sec.eventTimeText || '2:00 PM EST'}
                      isEditMode={isEditMode}
                      onFocusEdit={handleEditableFocus}
                      onChange={(val) => onUpdateSectionField(sec.id, 'eventTimeText', val)}
                      placeholder="Event Time"
                    />
                  </span>
                </div>

                <InlineEditable
                  as="h1"
                  value={sec.headline || `Live ${brandTitle} Masterclass`}
                  isEditMode={isEditMode}
                  onFocusEdit={handleEditableFocus}
                  onChange={(val) => onUpdateSectionField(sec.id, 'headline', val)}
                  style={{ color: textHex }}
                  className={cn(heroHeadingClass, 'font-black tracking-tight leading-[1.08]')}
                  placeholder="Webinar Headline"
                />

                <InlineEditable
                  as="p"
                  value={sec.subheadline || ''}
                  isEditMode={isEditMode}
                  onFocusEdit={handleEditableFocus}
                  onChange={(val) => onUpdateSectionField(sec.id, 'subheadline', val)}
                  style={{ color: mutedHex }}
                  className="text-sm sm:text-base leading-relaxed max-w-2xl"
                  placeholder="Webinar Subheadline"
                />

                {/* Presenter Line */}
                <div
                  style={{ backgroundColor: surfaceHex, borderColor: borderHex }}
                  className="p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div
                      style={{ backgroundColor: accentHex, color: accentTextHex }}
                      className="w-9 h-9 rounded-lg flex items-center justify-center font-black text-xs shrink-0"
                    >
                      {(sec.presenterName || brandTitle).slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <InlineEditable
                        as="div"
                        value={sec.presenterName || `${brandTitle} Lead Strategist`}
                        isEditMode={isEditMode}
                        onFocusEdit={handleEditableFocus}
                        onChange={(val) => onUpdateSectionField(sec.id, 'presenterName', val)}
                        style={{ color: textHex }}
                        className="text-xs font-bold"
                        placeholder="Host Name"
                      />
                      <InlineEditable
                        as="div"
                        value={sec.presenterTitle || `Principal Architect · ${context.industryNiche}`}
                        isEditMode={isEditMode}
                        onFocusEdit={handleEditableFocus}
                        onChange={(val) => onUpdateSectionField(sec.id, 'presenterTitle', val)}
                        style={{ color: mutedHex }}
                        className="text-[11px]"
                        placeholder="Host Role"
                      />
                    </div>
                  </div>
                  <InlineEditable
                    as="span"
                    value={sec.durationText || '45 Min + Live Q&A'}
                    isEditMode={isEditMode}
                    onFocusEdit={handleEditableFocus}
                    onChange={(val) => onUpdateSectionField(sec.id, 'durationText', val)}
                    style={{ color: accentHex }}
                    className="text-[11px] font-mono font-bold tabular-nums"
                    placeholder="Duration"
                  />
                </div>

                {/* 3 Training Secrets */}
                {sec.items && sec.items.length > 0 && (
                  <div className="space-y-2.5 pt-2">
                    <div className="text-[11px] font-mono font-bold uppercase tracking-wider" style={{ color: mutedHex }}>
                      What We Will Cover Inside the Session
                    </div>
                    {sec.items.map((it, idx) => (
                      <div
                        key={idx}
                        style={{ backgroundColor: surfaceHex, borderColor: borderHex }}
                        className="p-3.5 rounded-xl border flex gap-3"
                      >
                        <span
                          style={{ color: accentHex }}
                          className="font-mono text-[11px] font-bold shrink-0 pt-0.5 tabular-nums"
                        >
                          {it.badge || `0${idx + 1}`}
                        </span>
                        <div className="min-w-0">
                          <InlineEditable
                            as="div"
                            value={it.title}
                            isEditMode={isEditMode}
                            onFocusEdit={handleEditableFocus}
                            onChange={(val) => updateItemField(idx, 'title', val)}
                            style={{ color: textHex }}
                            className="text-xs font-bold mb-0.5"
                            placeholder="Agenda Topic"
                          />
                          <InlineEditable
                            as="p"
                            value={it.description}
                            isEditMode={isEditMode}
                            onFocusEdit={handleEditableFocus}
                            onChange={(val) => updateItemField(idx, 'description', val)}
                            style={{ color: mutedHex }}
                            className="text-xs leading-relaxed"
                            placeholder="Agenda Outcome"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Right Column: Visual Stage Card + Live Seat Registration Form */}
              <div className="lg:col-span-5">
                <div
                  style={{ backgroundColor: surfaceHex, borderColor: borderHex }}
                  className="rounded-2xl border overflow-hidden shadow-2xl"
                >
                  {sec.imageUrl && (
                    <div className="relative h-48 bg-slate-900">
                      <img
                        src={sec.imageUrl}
                        alt={sec.headline || 'Webinar Stage'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div
                        className="absolute inset-x-0 bottom-0 p-3 text-left text-[11px] font-mono text-white flex items-center justify-between"
                        style={{
                          background: 'linear-gradient(to top, rgba(6,8,15,0.9), transparent)',
                        }}
                      >
                        <span className="font-bold">FREE SEAT RESERVATION</span>
                        <span style={{ color: accentHex }}>{sec.eventTimeText || '2:00 PM EST'}</span>
                      </div>
                    </div>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (isEditMode) return;
                      if (!optinName.trim() || !optinEmail.includes('@')) {
                        toast.error('Please enter your name and valid email to reserve your seat.');
                        return;
                      }
                      toast.success('Seat reserved! Proceeding to confirmation & calendar pass.');
                      handleInternalNavigation(sec.primaryCtaHref);
                    }}
                    className="p-6 space-y-3.5 text-left"
                  >
                    <div className="space-y-1">
                      <div className="text-sm font-extrabold" style={{ color: textHex }}>
                        Reserve Your Live Broadcast Pass
                      </div>
                      <p className="text-[11px]" style={{ color: mutedHex }}>
                        Direct calendar pass & replay link delivered immediately upon signup.
                      </p>
                    </div>

                    <div>
                      <InlineEditable
                        as="div"
                        value={sec.formNameLabel || 'Full Name'}
                        isEditMode={isEditMode}
                        onFocusEdit={handleEditableFocus}
                        onChange={(val) => onUpdateSectionField(sec.id, 'formNameLabel', val)}
                        style={{ color: mutedHex }}
                        className="text-[11px] font-semibold mb-1"
                        placeholder="Name Label"
                      />
                      <input
                        type="text"
                        value={optinName}
                        onChange={(e) => setOptinName(e.target.value)}
                        placeholder="Enter your full name"
                        style={{ backgroundColor: innerBoxHex, borderColor: borderHex, color: textHex }}
                        className="w-full p-2.5 rounded-xl border text-xs focus:outline-none"
                      />
                    </div>

                    <div>
                      <InlineEditable
                        as="div"
                        value={sec.formEmailLabel || 'Work Email'}
                        isEditMode={isEditMode}
                        onFocusEdit={handleEditableFocus}
                        onChange={(val) => onUpdateSectionField(sec.id, 'formEmailLabel', val)}
                        style={{ color: mutedHex }}
                        className="text-[11px] font-semibold mb-1"
                        placeholder="Email Label"
                      />
                      <input
                        type="email"
                        value={optinEmail}
                        onChange={(e) => setOptinEmail(e.target.value)}
                        placeholder="name@company.com"
                        style={{ backgroundColor: innerBoxHex, borderColor: borderHex, color: textHex }}
                        className="w-full p-2.5 rounded-xl border text-xs focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      style={{ backgroundColor: accentHex, color: accentTextHex }}
                      className={cn(
                        'w-full py-3.5 rounded-xl font-bold text-xs transition-opacity hover:opacity-90 flex items-center justify-center gap-2 cursor-pointer',
                        btnAnimClass
                      )}
                    >
                      <InlineEditable
                        as="span"
                        value={sec.primaryCtaText || 'Reserve My Live Seat'}
                        isEditMode={isEditMode}
                        onFocusEdit={handleEditableFocus}
                        onChange={(val) => onUpdateSectionField(sec.id, 'primaryCtaText', val)}
                        placeholder="Reserve CTA"
                      />
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </section>
        )}

        {sec.type === 'webinar_confirmation' && (
          <section
            style={{
              paddingTop: `${(sec.spacingY || 18) * 3.2}px`,
              paddingBottom: `${(sec.spacingY || 18) * 3.2}px`,
            }}
            className="px-6 max-w-5xl mx-auto"
          >
            <div
              style={{ backgroundColor: surfaceHex, borderColor: borderHex }}
              className="rounded-3xl border overflow-hidden"
            >
              <div className="p-6 sm:p-10 space-y-6 text-left">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-5" style={{ borderColor: borderHex }}>
                  <div className="flex items-center gap-2.5 text-xs font-mono font-bold uppercase tracking-wider" style={{ color: '#10B981' }}>
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <InlineEditable
                      as="span"
                      value={sec.badge || 'SEAT RESERVED · CALENDAR PASS ISSUED'}
                      isEditMode={isEditMode}
                      onFocusEdit={handleEditableFocus}
                      onChange={(val) => onUpdateSectionField(sec.id, 'badge', val)}
                      placeholder="Confirmation Badge"
                    />
                  </div>
                  <span className="text-[11px] font-mono tabular-nums" style={{ color: mutedHex }}>
                    {sec.eventDateText || 'This Thursday'} · {sec.eventTimeText || '2:00 PM EST'}
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-7 space-y-4">
                    <InlineEditable
                      as="h1"
                      value={sec.headline || `You Are Registered for ${brandTitle}`}
                      isEditMode={isEditMode}
                      onFocusEdit={handleEditableFocus}
                      onChange={(val) => onUpdateSectionField(sec.id, 'headline', val)}
                      style={{ color: textHex }}
                      className={cn(sectionHeadingClass, 'font-black tracking-tight leading-[1.1]')}
                      placeholder="Confirmation Headline"
                    />
                    <InlineEditable
                      as="p"
                      value={sec.subheadline || ''}
                      isEditMode={isEditMode}
                      onFocusEdit={handleEditableFocus}
                      onChange={(val) => onUpdateSectionField(sec.id, 'subheadline', val)}
                      style={{ color: mutedHex }}
                      className="text-sm leading-relaxed"
                      placeholder="Confirmation Instructions"
                    />

                    {/* Action Row: Add to Calendar (.ics) + Meeting URL + Replay CTA */}
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (isEditMode) return;
                          downloadWebinarCalendarIcs({
                            title: sec.headline || `${brandTitle} Live Briefing`,
                            description: sec.calendarNote || sec.subheadline || 'Live session',
                            locationUrl: sec.meetingAccessUrl || sec.destinationUrl,
                          });
                          toast.success('Calendar invite (.ics) downloaded!');
                        }}
                        style={{ backgroundColor: accentHex, color: accentTextHex }}
                        className={cn(
                          'px-5 py-3 rounded-xl text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-opacity hover:opacity-90',
                          btnAnimClass
                        )}
                      >
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span>Download Calendar Invite (.ics)</span>
                      </button>

                      {(sec.meetingAccessUrl || sec.destinationUrl) &&
                        renderActionControl({
                          href: sec.meetingAccessUrl || sec.destinationUrl,
                          newTab: true,
                          style: { backgroundColor: innerBoxHex, borderColor: borderHex, color: textHex },
                          className:
                            'px-5 py-3 rounded-xl text-xs font-bold border inline-flex items-center gap-2 hover:opacity-90 cursor-pointer',
                          children: (
                            <>
                              <Video className="w-3.5 h-3.5 shrink-0" />
                              <span>Open Broadcast / Access Link</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </>
                          ),
                        })}

                      {renderActionControl({
                        href: sec.primaryCtaHref,
                        newTab: sec.primaryCtaNewTab,
                        style: { backgroundColor: innerBoxHex, borderColor: borderHex, color: textHex },
                        className:
                          'px-5 py-3 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer',
                        children: (
                          <>
                            <InlineEditable
                              as="span"
                              value={sec.primaryCtaText || 'Watch Pre-Session Replay'}
                              isEditMode={isEditMode}
                              onFocusEdit={handleEditableFocus}
                              onChange={(val) => onUpdateSectionField(sec.id, 'primaryCtaText', val)}
                              placeholder="Next Step CTA"
                            />
                            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                          </>
                        ),
                      })}
                    </div>
                  </div>

                  <div className="lg:col-span-5">
                    {sec.imageUrl && (
                      <div className="rounded-2xl overflow-hidden border h-52" style={{ borderColor: borderHex }}>
                        <img
                          src={sec.imageUrl}
                          alt={sec.headline || 'Session Confirmation'}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Readiness Steps */}
                {sec.items && sec.items.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t" style={{ borderColor: borderHex }}>
                    {sec.items.map((it, idx) => (
                      <div
                        key={idx}
                        style={{ backgroundColor: innerBoxHex, borderColor: borderHex }}
                        className="p-4 rounded-xl border space-y-1.5"
                      >
                        <div className="text-[10px] font-mono font-bold uppercase" style={{ color: accentHex }}>
                          {it.badge || `STEP 0${idx + 1}`}
                        </div>
                        <InlineEditable
                          as="div"
                          value={it.title}
                          isEditMode={isEditMode}
                          onFocusEdit={handleEditableFocus}
                          onChange={(val) => updateItemField(idx, 'title', val)}
                          style={{ color: textHex }}
                          className="text-xs font-bold"
                          placeholder="Prep Step"
                        />
                        <InlineEditable
                          as="p"
                          value={it.description}
                          isEditMode={isEditMode}
                          onFocusEdit={handleEditableFocus}
                          onChange={(val) => updateItemField(idx, 'description', val)}
                          style={{ color: mutedHex }}
                          className="text-xs leading-relaxed"
                          placeholder="Prep Details"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {sec.type === 'webinar_replay' && (() => {
          const embedInfo = getSafeVideoEmbedUrl(sec.videoUrl);
          return (
            <section
              style={{
                paddingTop: `${(sec.spacingY || 18) * 3.2}px`,
                paddingBottom: `${(sec.spacingY || 18) * 3.2}px`,
              }}
              className="px-6 max-w-6xl mx-auto"
            >
              <div className="space-y-6">
                {/* Replay Header */}
                <div className={cn('space-y-2.5', alignClass)}>
                  <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-mono font-bold uppercase tracking-wider">
                    <InlineEditable
                      as="span"
                      value={sec.badge || 'ENCORE REPLAY AVAILABLE'}
                      isEditMode={isEditMode}
                      onFocusEdit={handleEditableFocus}
                      onChange={(val) => onUpdateSectionField(sec.id, 'badge', val)}
                      style={{ color: accentHex }}
                      placeholder="Replay Badge"
                    />
                    {sec.replayExpiresText && (
                      <>
                        <span style={{ color: mutedHex }}>·</span>
                        <InlineEditable
                          as="span"
                          value={sec.replayExpiresText}
                          isEditMode={isEditMode}
                          onFocusEdit={handleEditableFocus}
                          onChange={(val) => onUpdateSectionField(sec.id, 'replayExpiresText', val)}
                          style={{ color: mutedHex }}
                          placeholder="Availability Window"
                        />
                      </>
                    )}
                    {sec.durationText && (
                      <>
                        <span style={{ color: mutedHex }}>·</span>
                        <span style={{ color: mutedHex }} className="tabular-nums">{sec.durationText}</span>
                      </>
                    )}
                  </div>

                  <InlineEditable
                    as="h1"
                    value={sec.headline || `${brandTitle} Encore Replay`}
                    isEditMode={isEditMode}
                    onFocusEdit={handleEditableFocus}
                    onChange={(val) => onUpdateSectionField(sec.id, 'headline', val)}
                    style={{ color: textHex }}
                    className={cn(heroHeadingClass, 'font-black tracking-tight leading-[1.08]')}
                    placeholder="Replay Headline"
                  />

                  <InlineEditable
                    as="p"
                    value={sec.subheadline || ''}
                    isEditMode={isEditMode}
                    onFocusEdit={handleEditableFocus}
                    onChange={(val) => onUpdateSectionField(sec.id, 'subheadline', val)}
                    style={{ color: mutedHex }}
                    className={cn(
                      'text-sm max-w-2xl leading-relaxed',
                      textAlign === 'center' && 'mx-auto',
                      textAlign === 'right' && 'ml-auto'
                    )}
                    placeholder="Replay Subheadline"
                  />
                </div>

                {/* 16:9 Cinema Video Frame */}
                <div
                  style={{ backgroundColor: surfaceHex, borderColor: borderHex }}
                  className="rounded-2xl border overflow-hidden shadow-2xl"
                >
                  <div className="aspect-video w-full bg-[#050811] relative">
                    {embedInfo.kind === 'iframe' ? (
                      <iframe
                        src={embedInfo.src}
                        title={sec.headline || 'Webinar Replay'}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="w-full h-full border-0"
                      />
                    ) : embedInfo.kind === 'video' ? (
                      <video
                        src={embedInfo.src}
                        poster={sec.imageUrl}
                        controls
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full relative flex items-center justify-center">
                        {sec.imageUrl && (
                          <img
                            src={sec.imageUrl}
                            alt={sec.headline || 'Replay Screening'}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover opacity-70"
                          />
                        )}
                        <div className="absolute inset-0 bg-slate-950/45 flex flex-col items-center justify-center p-6 text-center space-y-3">
                          <button
                            type="button"
                            onClick={() => {
                              if (isEditMode) return;
                              toast.info('Add your YouTube, Vimeo, or MP4 replay URL in the Block Inspector.');
                            }}
                            style={{ backgroundColor: accentHex, color: accentTextHex }}
                            className="w-16 h-16 rounded-full flex items-center justify-center shadow-2xl hover:scale-105 transition-transform cursor-pointer"
                            aria-label="Play replay preview"
                          >
                            <Play className="w-6 h-6 fill-current ml-0.5" />
                          </button>
                          <div className="text-xs font-mono uppercase tracking-wider text-white/90">
                            Replay Screening Theater · {sec.durationText || '46:18 Full HD'}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Direct Conversion Bar Below Video */}
                  <div
                    style={{ backgroundColor: surfaceHex, borderColor: borderHex }}
                    className="p-4 sm:p-5 border-t flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="text-left">
                      <div className="text-xs font-bold" style={{ color: textHex }}>
                        Ready to claim {context.coreOffer}?
                      </div>
                      <div className="text-[11px]" style={{ color: mutedHex }}>
                        {sec.guaranteeText || context.guarantee}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {(sec.paymentProvider === 'paystack' || sec.paymentProvider === 'paystack_and_paypal') &&
                        sec.paystackUrl &&
                        renderActionControl({
                          href: sec.paystackUrl,
                          newTab: sec.primaryCtaNewTab !== false,
                          style: { backgroundColor: '#00C3F7', color: '#041E2B' },
                          className: 'px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer',
                          children: (
                            <>
                              <span>Pay with Paystack</span>
                              <ExternalLink className="w-3 h-3" />
                            </>
                          ),
                        })}
                      {(sec.paymentProvider === 'paypal' || sec.paymentProvider === 'paystack_and_paypal') &&
                        sec.paypalUrl &&
                        renderActionControl({
                          href: sec.paypalUrl,
                          newTab: sec.primaryCtaNewTab !== false,
                          style: { backgroundColor: '#FFC439', color: '#003087' },
                          className: 'px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer',
                          children: (
                            <>
                              <span>Pay with PayPal</span>
                              <ExternalLink className="w-3 h-3" />
                            </>
                          ),
                        })}
                      {sec.paymentProvider !== 'paystack' &&
                        sec.paymentProvider !== 'paypal' &&
                        sec.paymentProvider !== 'paystack_and_paypal' &&
                        renderActionControl({
                          href:
                            sec.paymentProvider === 'custom_url' && sec.destinationUrl
                              ? sec.destinationUrl
                              : sec.primaryCtaHref,
                          newTab: sec.primaryCtaNewTab,
                          style: { backgroundColor: accentHex, color: accentTextHex },
                          className: 'px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer',
                          children: (
                            <>
                              <InlineEditable
                                as="span"
                                value={sec.primaryCtaText || `Claim Offer (${context.pricePoint})`}
                                isEditMode={isEditMode}
                                onFocusEdit={handleEditableFocus}
                                onChange={(val) => onUpdateSectionField(sec.id, 'primaryCtaText', val)}
                                placeholder="Replay CTA"
                              />
                              <ArrowRight className="w-3.5 h-3.5" />
                            </>
                          ),
                        })}
                    </div>
                  </div>
                </div>

                {/* Timestamped Key Chapters */}
                {sec.items && sec.items.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-left">
                    {sec.items.map((it, idx) => (
                      <div
                        key={idx}
                        style={{ backgroundColor: surfaceHex, borderColor: borderHex }}
                        className="p-4 rounded-xl border space-y-1.5"
                      >
                        <InlineEditable
                          as="div"
                          value={it.badge || `${idx * 12}:00`}
                          isEditMode={isEditMode}
                          onFocusEdit={handleEditableFocus}
                          onChange={(val) => updateItemField(idx, 'badge', val)}
                          style={{ color: accentHex }}
                          className="text-[11px] font-mono font-bold tabular-nums"
                          placeholder="00:00"
                        />
                        <InlineEditable
                          as="div"
                          value={it.title}
                          isEditMode={isEditMode}
                          onFocusEdit={handleEditableFocus}
                          onChange={(val) => updateItemField(idx, 'title', val)}
                          style={{ color: textHex }}
                          className="text-xs font-bold"
                          placeholder="Chapter Title"
                        />
                        <InlineEditable
                          as="p"
                          value={it.description}
                          isEditMode={isEditMode}
                          onFocusEdit={handleEditableFocus}
                          onChange={(val) => updateItemField(idx, 'description', val)}
                          style={{ color: mutedHex }}
                          className="text-[11px] leading-relaxed"
                          placeholder="Chapter Takeaway"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          );
        })()}

        {sec.type === 'product_offer' && (
          <section
            id="product-offer"
            style={{
              paddingTop: `${(sec.spacingY || 18) * 3.2}px`,
              paddingBottom: `${(sec.spacingY || 18) * 3.2}px`,
            }}
            className="px-6 max-w-6xl mx-auto"
          >
            <div
              style={{ backgroundColor: surfaceHex, borderColor: borderHex }}
              className="rounded-3xl border p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start text-left"
            >
              {/* Left Offer Deliverables Stack */}
              <div className="lg:col-span-7 space-y-4">
                <InlineEditable
                  as="div"
                  value={sec.badge || `FLAGSHIP OFFER · ${context.pricePoint}`}
                  isEditMode={isEditMode}
                  onFocusEdit={handleEditableFocus}
                  onChange={(val) => onUpdateSectionField(sec.id, 'badge', val)}
                  style={{ color: accentHex }}
                  className="text-[11px] font-mono font-bold uppercase tracking-wider"
                  placeholder="Offer Badge"
                />

                <InlineEditable
                  as="h2"
                  value={sec.headline || `Everything Included in ${context.coreOffer}`}
                  isEditMode={isEditMode}
                  onFocusEdit={handleEditableFocus}
                  onChange={(val) => onUpdateSectionField(sec.id, 'headline', val)}
                  style={{ color: textHex }}
                  className={cn(sectionHeadingClass, 'font-black tracking-tight')}
                  placeholder="Offer Stack Headline"
                />

                <InlineEditable
                  as="p"
                  value={sec.subheadline || ''}
                  isEditMode={isEditMode}
                  onFocusEdit={handleEditableFocus}
                  onChange={(val) => onUpdateSectionField(sec.id, 'subheadline', val)}
                  style={{ color: mutedHex }}
                  className="text-xs sm:text-sm leading-relaxed"
                  placeholder="Offer Stack Subheadline"
                />

                <div className="space-y-2.5 pt-2">
                  {(sec.items || []).map((it, idx) => (
                    <div
                      key={idx}
                      style={{ backgroundColor: innerBoxHex, borderColor: borderHex }}
                      className="p-4 rounded-xl border flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <InlineEditable
                            as="div"
                            value={it.title}
                            isEditMode={isEditMode}
                            onFocusEdit={handleEditableFocus}
                            onChange={(val) => updateItemField(idx, 'title', val)}
                            style={{ color: textHex }}
                            className="text-xs font-bold"
                            placeholder="Included Item"
                          />
                          <InlineEditable
                            as="p"
                            value={it.description}
                            isEditMode={isEditMode}
                            onFocusEdit={handleEditableFocus}
                            onChange={(val) => updateItemField(idx, 'description', val)}
                            style={{ color: mutedHex }}
                            className="text-[11px] leading-relaxed"
                            placeholder="Item Details"
                          />
                        </div>
                      </div>
                      <InlineEditable
                        as="span"
                        value={it.price || 'Included'}
                        isEditMode={isEditMode}
                        onFocusEdit={handleEditableFocus}
                        onChange={(val) => updateItemField(idx, 'price', val)}
                        style={{ color: accentHex }}
                        className="text-xs font-mono font-bold tabular-nums shrink-0"
                        placeholder="Value"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Right Price & Direct Paystack / PayPal / Destination Card */}
              <div className="lg:col-span-5">
                <div
                  style={{ backgroundColor: innerBoxHex, borderColor: accentHex }}
                  className="rounded-2xl border p-6 space-y-5 shadow-xl"
                >
                  {sec.imageUrl && (
                    <div className="rounded-xl overflow-hidden border h-40" style={{ borderColor: borderHex }}>
                      <img
                        src={sec.imageUrl}
                        alt={sec.headline || 'Product Bundle'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <div className="space-y-1 border-b pb-4" style={{ borderColor: borderHex }}>
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-3xl font-black font-mono tabular-nums" style={{ color: textHex }}>
                        {context.pricePoint}
                      </span>
                      {sec.compareAtPrice && (
                        <InlineEditable
                          as="span"
                          value={sec.compareAtPrice}
                          isEditMode={isEditMode}
                          onFocusEdit={handleEditableFocus}
                          onChange={(val) => onUpdateSectionField(sec.id, 'compareAtPrice', val)}
                          style={{ color: mutedHex }}
                          className="text-sm font-mono line-through tabular-nums"
                          placeholder="$497"
                        />
                      )}
                    </div>
                    <div className="text-[11px]" style={{ color: mutedHex }}>
                      Instant access to {context.coreOffer}
                    </div>
                  </div>

                  {/* Dynamic Payment Buttons */}
                  <div className="space-y-2.5">
                    {(!sec.paymentProvider || sec.paymentProvider === 'internal') &&
                      renderActionControl({
                        href: sec.primaryCtaHref,
                        newTab: sec.primaryCtaNewTab,
                        style: { backgroundColor: accentHex, color: accentTextHex },
                        className:
                          'w-full py-3.5 rounded-xl font-bold text-xs flex items-center justify-center gap-2 hover:opacity-90 cursor-pointer',
                        children: (
                          <>
                            <InlineEditable
                              as="span"
                              value={sec.primaryCtaText || `Get Instant Access — ${context.pricePoint}`}
                              isEditMode={isEditMode}
                              onFocusEdit={handleEditableFocus}
                              onChange={(val) => onUpdateSectionField(sec.id, 'primaryCtaText', val)}
                              placeholder="Buy CTA"
                            />
                            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                          </>
                        ),
                      })}

                    {(sec.paymentProvider === 'paystack' || sec.paymentProvider === 'paystack_and_paypal') &&
                      renderActionControl({
                        href: sec.paystackUrl || sec.primaryCtaHref,
                        newTab: sec.primaryCtaNewTab !== false,
                        style: { backgroundColor: '#00C3F7', color: '#041E2B' },
                        className:
                          'w-full py-3.5 rounded-xl font-extrabold text-xs flex items-center justify-center gap-2 hover:opacity-90 cursor-pointer',
                        children: (
                          <>
                            <CreditCard className="w-3.5 h-3.5 shrink-0" />
                            <span>Pay with Paystack</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </>
                        ),
                      })}

                    {(sec.paymentProvider === 'paypal' || sec.paymentProvider === 'paystack_and_paypal') &&
                      renderActionControl({
                        href: sec.paypalUrl || sec.primaryCtaHref,
                        newTab: sec.primaryCtaNewTab !== false,
                        style: { backgroundColor: '#FFC439', color: '#003087' },
                        className:
                          'w-full py-3.5 rounded-xl font-extrabold text-xs flex items-center justify-center gap-2 hover:opacity-90 cursor-pointer',
                        children: (
                          <>
                            <CreditCard className="w-3.5 h-3.5 shrink-0" />
                            <span>Checkout with PayPal</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </>
                        ),
                      })}

                    {sec.paymentProvider === 'custom_url' &&
                      renderActionControl({
                        href: sec.destinationUrl || sec.primaryCtaHref,
                        newTab: sec.primaryCtaNewTab !== false,
                        style: { backgroundColor: accentHex, color: accentTextHex },
                        className:
                          'w-full py-3.5 rounded-xl font-extrabold text-xs flex items-center justify-center gap-2 hover:opacity-90 cursor-pointer',
                        children: (
                          <>
                            <InlineEditable
                              as="span"
                              value={sec.primaryCtaText || `Get Instant Access — ${context.pricePoint}`}
                              isEditMode={isEditMode}
                              onFocusEdit={handleEditableFocus}
                              onChange={(val) => onUpdateSectionField(sec.id, 'primaryCtaText', val)}
                              placeholder="Custom Link CTA"
                            />
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          </>
                        ),
                      })}
                  </div>

                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-xs text-emerald-500">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <InlineEditable
                      as="span"
                      value={sec.guaranteeText || context.guarantee}
                      isEditMode={isEditMode}
                      onFocusEdit={handleEditableFocus}
                      onChange={(val) => onUpdateSectionField(sec.id, 'guaranteeText', val)}
                      placeholder="Guarantee Note"
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {sec.type === 'testimonials' && (
          <section
            id="testimonials"
            style={{
              paddingTop: `${(sec.spacingY || 16) * 3.5}px`,
              paddingBottom: `${(sec.spacingY || 16) * 3.5}px`,
            }}
            className="px-6 max-w-5xl mx-auto"
          >
            <div className={cn('space-y-2.5 mb-10', alignClass)}>
              {sec.badge !== undefined && (
                <InlineEditable
                  as="div"
                  value={sec.badge || ''}
                  isEditMode={isEditMode}
                  onFocusEdit={handleEditableFocus}
                  onChange={(val) => onUpdateSectionField(sec.id, 'badge', val)}
                  style={{ color: accentHex }}
                  className="text-[11px] font-mono font-bold uppercase tracking-widest"
                  placeholder="Proof Eyebrow"
                />
              )}
              <InlineEditable
                as="h2"
                value={sec.headline || ''}
                isEditMode={isEditMode}
                onFocusEdit={handleEditableFocus}
                onChange={(val) => onUpdateSectionField(sec.id, 'headline', val)}
                style={{ color: textHex }}
                className={cn(sectionHeadingClass, 'font-extrabold')}
                placeholder="Proof Headline"
              />
              <InlineEditable
                as="p"
                value={sec.subheadline || ''}
                isEditMode={isEditMode}
                onFocusEdit={handleEditableFocus}
                onChange={(val) => onUpdateSectionField(sec.id, 'subheadline', val)}
                style={{ color: mutedHex }}
                className={cn(
                  'text-xs sm:text-sm max-w-xl',
                  textAlign === 'center' && 'mx-auto',
                  textAlign === 'right' && 'ml-auto'
                )}
                placeholder="Proof Subheadline"
              />
            </div>

            <div className={cn('grid grid-cols-1 gap-6', sec.imageUrl ? 'md:grid-cols-3' : 'md:grid-cols-2')}>
              {sec.imageUrl && (
                <div
                  className="rounded-2xl overflow-hidden border min-h-[220px]"
                  style={{ borderColor: borderHex, backgroundColor: surfaceHex }}
                >
                  <img
                    src={sec.imageUrl}
                    alt={sec.headline || 'Client Story'}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              {(sec.items || []).map((it, idx) => (
                <div
                  key={idx}
                  style={{ backgroundColor: surfaceHex, borderColor: borderHex }}
                  className="p-6 rounded-2xl border space-y-3 text-left flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex text-xs" style={{ color: accentHex }}>
                      ★★★★★
                    </div>
                    <InlineEditable
                      as="p"
                      value={it.description}
                      isEditMode={isEditMode}
                      onFocusEdit={handleEditableFocus}
                      onChange={(val) => updateItemField(idx, 'description', val)}
                      style={{ color: textHex }}
                      className="text-xs leading-relaxed"
                      placeholder="Testimonial Quote"
                    />
                  </div>
                  <div className="pt-2 border-t" style={{ borderColor: borderHex }}>
                    <InlineEditable
                      as="div"
                      value={it.title}
                      isEditMode={isEditMode}
                      onFocusEdit={handleEditableFocus}
                      onChange={(val) => updateItemField(idx, 'title', val)}
                      style={{ color: textHex }}
                      className="text-xs font-bold"
                      placeholder="Author Name"
                    />
                    {it.badge !== undefined && (
                      <InlineEditable
                        as="div"
                        value={it.badge}
                        isEditMode={isEditMode}
                        onFocusEdit={handleEditableFocus}
                        onChange={(val) => updateItemField(idx, 'badge', val)}
                        style={{ color: mutedHex }}
                        className="text-[11px]"
                        placeholder="Author Role"
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {sec.type === 'faq' && (
          <section
            id="faq"
            style={{
              paddingTop: `${(sec.spacingY || 16) * 3.5}px`,
              paddingBottom: `${(sec.spacingY || 16) * 3.5}px`,
            }}
            className="px-6 max-w-4xl mx-auto text-left"
          >
            <div className={cn('space-y-2.5 mb-10', alignClass)}>
              {sec.badge !== undefined && (
                <InlineEditable
                  as="div"
                  value={sec.badge || ''}
                  isEditMode={isEditMode}
                  onFocusEdit={handleEditableFocus}
                  onChange={(val) => onUpdateSectionField(sec.id, 'badge', val)}
                  style={{ color: accentHex }}
                  className="text-[11px] font-mono font-bold uppercase tracking-widest"
                  placeholder="FAQ Eyebrow"
                />
              )}
              <InlineEditable
                as="h2"
                value={sec.headline || ''}
                isEditMode={isEditMode}
                onFocusEdit={handleEditableFocus}
                onChange={(val) => onUpdateSectionField(sec.id, 'headline', val)}
                style={{ color: textHex }}
                className={cn(sectionHeadingClass, 'font-extrabold')}
                placeholder="FAQ Headline"
              />
              <InlineEditable
                as="p"
                value={sec.subheadline || ''}
                isEditMode={isEditMode}
                onFocusEdit={handleEditableFocus}
                onChange={(val) => onUpdateSectionField(sec.id, 'subheadline', val)}
                style={{ color: mutedHex }}
                className={cn(
                  'text-xs sm:text-sm max-w-xl',
                  textAlign === 'center' && 'mx-auto',
                  textAlign === 'right' && 'ml-auto'
                )}
                placeholder="FAQ Subheadline"
              />
            </div>
            <div className="space-y-3">
              {(sec.items || []).map((it, idx) => (
                <details
                  key={idx}
                  style={{ backgroundColor: surfaceHex, borderColor: borderHex }}
                  className="p-4 rounded-xl border group"
                  open={isEditMode || idx === 0}
                >
                  <summary
                    style={{ color: textHex }}
                    className="flex justify-between items-center text-xs font-bold cursor-pointer select-none"
                  >
                    <InlineEditable
                      as="span"
                      value={it.title}
                      isEditMode={isEditMode}
                      onFocusEdit={handleEditableFocus}
                      onChange={(val) => updateItemField(idx, 'title', val)}
                      placeholder="FAQ Question"
                    />
                    <span
                      style={{ color: mutedHex }}
                      className="group-open:rotate-180 transition-transform ml-2 shrink-0"
                    >
                      ▼
                    </span>
                  </summary>
                  <InlineEditable
                    as="p"
                    value={it.description}
                    isEditMode={isEditMode}
                    onFocusEdit={handleEditableFocus}
                    onChange={(val) => updateItemField(idx, 'description', val)}
                    style={{ color: mutedHex, borderColor: borderHex }}
                    className="text-xs mt-2.5 pt-2.5 border-t leading-relaxed"
                    placeholder="FAQ Answer"
                  />
                </details>
              ))}
            </div>
          </section>
        )}

        {sec.type === 'cta' && (
          <section
            style={{
              paddingTop: `${(sec.spacingY || 16) * 3.5}px`,
              paddingBottom: `${(sec.spacingY || 16) * 3.5}px`,
            }}
            className="px-6 max-w-5xl mx-auto"
          >
            <div
              style={{
                backgroundColor: sec.bgImageUrl ? 'rgba(11, 15, 26, 0.72)' : surfaceHex,
                borderColor: accentHex,
              }}
              className={cn('p-8 sm:p-12 rounded-3xl border space-y-5 backdrop-blur-xs', alignClass)}
            >
              {sec.badge !== undefined && (
                <InlineEditable
                  as="div"
                  value={sec.badge || ''}
                  isEditMode={isEditMode}
                  onFocusEdit={handleEditableFocus}
                  onChange={(val) => onUpdateSectionField(sec.id, 'badge', val)}
                  style={{ color: accentHex }}
                  className="text-xs font-mono font-bold uppercase tracking-widest"
                  placeholder="CTA Eyebrow"
                />
              )}
              <InlineEditable
                as="h2"
                value={sec.headline || ''}
                isEditMode={isEditMode}
                onFocusEdit={handleEditableFocus}
                onChange={(val) => onUpdateSectionField(sec.id, 'headline', val)}
                style={{ color: textHex }}
                className={cn(sectionHeadingClass, 'font-black')}
                placeholder="CTA Headline"
              />
              <InlineEditable
                as="p"
                value={sec.subheadline || ''}
                isEditMode={isEditMode}
                onFocusEdit={handleEditableFocus}
                onChange={(val) => onUpdateSectionField(sec.id, 'subheadline', val)}
                style={{ color: mutedHex }}
                className={cn(
                  'text-xs sm:text-sm max-w-xl',
                  textAlign === 'center' && 'mx-auto',
                  textAlign === 'right' && 'ml-auto'
                )}
                placeholder="CTA Subheadline"
              />
              <div className="pt-2">
                {renderActionControl({
                  href: sec.primaryCtaHref,
                  newTab: sec.primaryCtaNewTab,
                  style: { backgroundColor: accentHex, color: accentTextHex },
                  className:
                    'px-8 py-3.5 rounded-xl text-xs font-bold transition-opacity hover:opacity-90 cursor-pointer whitespace-nowrap inline-flex items-center gap-2',
                  children: (
                    <>
                      <InlineEditable
                        as="span"
                        value={sec.primaryCtaText || context.primaryCta}
                        isEditMode={isEditMode}
                        onFocusEdit={handleEditableFocus}
                        onChange={(val) => onUpdateSectionField(sec.id, 'primaryCtaText', val)}
                        placeholder="CTA Button Label"
                      />
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </>
                  ),
                })}
              </div>
            </div>
          </section>
        )}

        {sec.type === 'footer' && (
          <footer className="p-6 text-center text-xs space-y-2.5">
            <InlineEditable
              as="p"
              value={sec.headline || `${brandTitle} © ${new Date().getFullYear()}. All Rights Reserved.`}
              isEditMode={isEditMode}
              onFocusEdit={handleEditableFocus}
              onChange={(val) => onUpdateSectionField(sec.id, 'headline', val)}
              style={{ color: mutedHex }}
              placeholder="Footer Copyright Line"
            />
            <div
              className="flex flex-wrap items-center justify-center gap-4 text-[11px]"
              style={{ color: mutedHex }}
            >
              {footerLinks.map((lnk, idx) => (
                <InlineEditable
                  key={idx}
                  as="span"
                  value={lnk}
                  isEditMode={isEditMode}
                  onFocusEdit={handleEditableFocus}
                  onChange={(val) => {
                    const next = [...footerLinks];
                    next[idx] = val;
                    onUpdateSectionField(sec.id, 'footerLinks', next);
                  }}
                  placeholder={`Footer link ${idx + 1}`}
                />
              ))}
            </div>
          </footer>
        )}
      </div>
    </div>
  );
};
