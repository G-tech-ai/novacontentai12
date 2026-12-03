import React from 'react';
import { ArrowRight, Check, Quote, ShieldCheck, TrendingUp } from 'lucide-react';
import {
  AD_FORMAT_SPECS,
  AdAspectRatio,
  CreativeConcept,
} from '../../../services/adCreativeService';
import { cn } from '../../../lib/utils';

interface AdCanvasCardProps {
  concept: CreativeConcept;
  formatOverride?: AdAspectRatio;
  businessName: string;
  logoUrl?: string;
  forwardRef?: React.Ref<HTMLDivElement>;
  scale?: number;
}

function isLightBackground(hex?: string): boolean {
  const clean = (hex || '').replace('#', '').trim();
  if (clean.length !== 3 && clean.length !== 6) return false;
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return false;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.65;
}

export const AdCanvasCard: React.FC<AdCanvasCardProps> = ({
  concept,
  formatOverride,
  businessName,
  logoUrl,
  forwardRef,
}) => {
  const format = formatOverride || concept.format || '1:1';
  const spec = AD_FORMAT_SPECS[format] || AD_FORMAT_SPECS['1:1'];
  const isWide = format === '1.91:1' || format === '16:9';
  const isTall = format === '9:16' || format === '2:3';
  const styleType = concept.styleType || 'full_bleed';
  const safeScrim = Math.min(92, Math.max(25, Number(concept.scrimDarkness ?? 72))) / 100;

  const surfaceBg = concept.palette.bg || '#090D16';
  const isLightTheme = isLightBackground(surfaceBg);
  const inkColor = concept.palette.text || (isLightTheme ? '#0F172A' : '#FFFFFF');
  const subtleBorder = isLightTheme ? 'rgba(15,23,42,0.14)' : 'rgba(255,255,255,0.13)';
  const subtlePanelBg = isLightTheme ? 'rgba(15,23,42,0.04)' : 'rgba(255,255,255,0.045)';

  const headlineClass = isWide
    ? 'text-lg sm:text-xl leading-[1.12]'
    : isTall
    ? 'text-2xl sm:text-[26px] leading-[1.08]'
    : 'text-xl sm:text-2xl leading-[1.1]';

  const padClass = isWide ? 'p-5' : isTall ? 'p-7' : 'p-6';

  const renderBrandLockup = (compact = false) => (
    <div className="flex items-center gap-2 min-w-0">
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={businessName}
          referrerPolicy="no-referrer"
          className={cn('w-auto object-contain rounded', compact ? 'h-5 max-w-[80px]' : 'h-6 max-w-[96px]')}
        />
      ) : (
        <span
          className={cn(
            'rounded-md font-black flex items-center justify-center shrink-0 text-white',
            compact ? 'w-6 h-6 text-[10px]' : 'w-7 h-7 text-[11px]'
          )}
          style={{ backgroundColor: concept.palette.primary }}
        >
          {businessName.slice(0, 2).toUpperCase()}
        </span>
      )}
      <span
        className={cn(
          'font-bold tracking-wider uppercase truncate',
          compact ? 'text-[11px]' : 'text-xs'
        )}
      >
        {businessName}
      </span>
    </div>
  );

  // TEMPLATE 1: SPLIT EDITORIAL
  if (styleType === 'split_editorial') {
    return (
      <div
        ref={forwardRef}
        style={{
          width: `${spec.previewWidth}px`,
          height: `${spec.previewHeight}px`,
          backgroundColor: surfaceBg,
          color: inkColor,
        }}
        className="relative overflow-hidden rounded-xl border border-white/10 shadow-2xl flex select-none"
      >
        <div
          className={cn(
            'relative z-10 flex flex-col justify-between min-w-0',
            isWide ? 'w-[58%] h-full' : isTall ? 'w-full h-[64%] mt-auto' : 'w-[58%] h-full',
            padClass
          )}
          style={{ backgroundColor: surfaceBg }}
        >
          <div className="flex items-center justify-between gap-2">
            {renderBrandLockup(true)}
            {concept.badgeText && (
              <span
                className="px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider shrink-0 border tabular-nums"
                style={{
                  backgroundColor: `${concept.palette.primary}1F`,
                  borderColor: `${concept.palette.primary}66`,
                  color: inkColor,
                }}
              >
                {concept.badgeText}
              </span>
            )}
          </div>

          <div className="my-auto space-y-2 py-2">
            {concept.eyebrow && (
              <p
                className="text-[10px] font-bold uppercase tracking-[0.14em] truncate"
                style={{ color: concept.palette.primary }}
              >
                {concept.eyebrow}
              </p>
            )}
            <h2 className={cn('font-black tracking-tight', headlineClass)}>
              {concept.headline}
            </h2>
            <p className="text-xs opacity-80 leading-relaxed line-clamp-3">
              {concept.subheadline}
            </p>
            {!isWide && concept.proofPoints && concept.proofPoints.length > 0 && (
              <ul className="space-y-1 pt-1">
                {concept.proofPoints.slice(0, 3).map((pt, i) => (
                  <li key={i} className="flex items-center gap-1.5 text-[11px] font-medium opacity-90">
                    <Check
                      className="w-3 h-3 shrink-0"
                      style={{ color: concept.palette.primary }}
                    />
                    <span className="truncate">{pt}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="pt-1 flex items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[11px] font-bold text-white shadow-md whitespace-nowrap"
              style={{ backgroundColor: concept.palette.primary }}
            >
              <span>{concept.ctaText}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </div>

        <div
          className={cn(
            'relative overflow-hidden bg-zinc-900',
            isWide ? 'w-[42%] h-full' : isTall ? 'w-full h-[36%]' : 'w-[42%] h-full'
          )}
          style={isTall ? { position: 'absolute', top: 0, left: 0, right: 0 } : undefined}
        >
          {concept.bgImageUrl ? (
            <img
              src={concept.bgImageUrl}
              alt={concept.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <div
              className="w-full h-full"
              style={{
                background: `linear-gradient(135deg, ${concept.palette.primary} 0%, ${concept.palette.accent} 100%)`,
              }}
            />
          )}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundColor: surfaceBg,
              opacity: Math.max(0.12, safeScrim - 0.48),
            }}
          />
        </div>
      </div>
    );
  }

  // TEMPLATE 4: KPI METRIC PROOF CARD
  if (styleType === 'metric_proof_card') {
    const heroMetricText = concept.badgeText || '3.4X ROI';
    const compactMetric = heroMetricText.length > 18;
    return (
      <div
        ref={forwardRef}
        style={{
          width: `${spec.previewWidth}px`,
          height: `${spec.previewHeight}px`,
          backgroundColor: surfaceBg,
          color: inkColor,
        }}
        className={cn(
          'relative overflow-hidden rounded-xl border border-white/10 shadow-2xl flex flex-col justify-between select-none',
          padClass
        )}
      >
        {/* Subtle technical grid pattern overlay */}
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.07]"
          style={{
            backgroundImage: `linear-gradient(${subtleBorder} 1px, transparent 1px), linear-gradient(90deg, ${subtleBorder} 1px, transparent 1px)`,
            backgroundSize: '28px 28px',
          }}
        />
        <div
          className="absolute -right-14 -top-14 w-52 h-52 rounded-full pointer-events-none opacity-20 blur-2xl"
          style={{ backgroundColor: concept.palette.primary }}
        />

        {/* Header Strip */}
        <div
          className="relative z-10 flex items-center justify-between gap-2 pb-2.5"
          style={{ borderBottom: `1px solid ${subtleBorder}` }}
        >
          {renderBrandLockup(true)}
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-widest shrink-0 border"
            style={{
              borderColor: `${concept.palette.primary}55`,
              backgroundColor: `${concept.palette.primary}18`,
              color: concept.palette.primary,
            }}
          >
            <TrendingUp className="w-3 h-3" />
            <span>Verified Proof</span>
          </span>
        </div>

        {/* Center Body: KPI Spotlight + Media Thumbnail Frame + Headline */}
        <div className={cn('relative z-10 my-auto flex flex-col justify-center', isWide ? 'gap-2 py-1.5' : 'gap-3 py-2')}>
          <div
            className="rounded-lg p-3 flex items-center justify-between gap-3 border"
            style={{
              backgroundColor: subtlePanelBg,
              borderColor: subtleBorder,
            }}
          >
            <div className="min-w-0">
              {concept.eyebrow && (
                <p
                  className="text-[9px] font-bold uppercase tracking-[0.14em] truncate"
                  style={{ color: concept.palette.primary }}
                >
                  {concept.eyebrow}
                </p>
              )}
              <div
                className={cn(
                  'font-black tracking-tight tabular-nums leading-none mt-1 truncate',
                  compactMetric ? 'text-base sm:text-lg' : isWide ? 'text-xl' : 'text-2xl sm:text-[28px]'
                )}
              >
                {heroMetricText}
              </div>
            </div>
            {concept.bgImageUrl && (
              <div
                className={cn(
                  'rounded-md overflow-hidden shrink-0 border',
                  isWide ? 'w-20 h-11' : 'w-16 h-12'
                )}
                style={{ borderColor: subtleBorder }}
              >
                <img
                  src={concept.bgImageUrl}
                  alt={concept.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>

          <h2 className={cn('font-black tracking-tight', isWide ? 'text-base sm:text-lg leading-[1.12]' : headlineClass)}>
            {concept.headline}
          </h2>

          <p
            className={cn(
              'text-xs opacity-80 leading-relaxed font-medium',
              isWide ? 'line-clamp-1' : 'line-clamp-2'
            )}
          >
            {concept.subheadline}
          </p>

          {!isWide && concept.proofPoints && concept.proofPoints.length > 0 && (
            <div className="grid grid-cols-1 gap-1.5 pt-0.5">
              {concept.proofPoints.slice(0, isTall ? 3 : 2).map((pt, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2 px-2.5 py-1.5 rounded-md border text-[11px] font-semibold"
                  style={{
                    backgroundColor: subtlePanelBg,
                    borderColor: subtleBorder,
                  }}
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" style={{ color: concept.palette.primary }} />
                  <span className="truncate">{pt}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer CTA + Dims */}
        <div
          className="relative z-10 flex items-center justify-between gap-3 pt-2.5"
          style={{ borderTop: `1px solid ${subtleBorder}` }}
        >
          <span
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-bold text-xs text-white shadow-md whitespace-nowrap"
            style={{ backgroundColor: concept.palette.primary }}
          >
            <span>{concept.ctaText}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
          <span className="text-[10px] font-mono opacity-60 tabular-nums shrink-0">
            {spec.pixelDims}
          </span>
        </div>
      </div>
    );
  }

  // TEMPLATE 5: SOCIAL PROOF / TESTIMONIAL SPOTLIGHT
  if (styleType === 'testimonial_spotlight') {
    return (
      <div
        ref={forwardRef}
        style={{
          width: `${spec.previewWidth}px`,
          height: `${spec.previewHeight}px`,
          backgroundColor: surfaceBg,
          color: inkColor,
        }}
        className={cn(
          'relative overflow-hidden rounded-xl border border-white/10 shadow-2xl flex select-none',
          isWide ? 'flex-row' : 'flex-col justify-between',
          padClass,
          isWide ? 'gap-4' : 'gap-3'
        )}
      >
        {/* Framed Media Window */}
        <div
          className={cn(
            'relative overflow-hidden rounded-lg border shrink-0',
            isWide
              ? 'w-[38%] h-full'
              : isTall
              ? 'w-full h-[34%]'
              : 'w-full h-[36%]'
          )}
          style={{ borderColor: subtleBorder }}
        >
          {concept.bgImageUrl ? (
            <img
              src={concept.bgImageUrl}
              alt={concept.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <div
              className="w-full h-full"
              style={{
                background: `linear-gradient(135deg, ${concept.palette.primary} 0%, ${concept.palette.accent} 100%)`,
              }}
            />
          )}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: `linear-gradient(180deg, transparent 35%, rgba(6,8,15,${Math.min(0.85, safeScrim)}) 100%)`,
            }}
          />
          <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 text-white">
            <span className="text-[9px] font-bold uppercase tracking-wider truncate opacity-95">
              {concept.eyebrow || businessName}
            </span>
            {concept.badgeText && (
              <span
                className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider shrink-0 tabular-nums"
                style={{ backgroundColor: concept.palette.primary }}
              >
                {concept.badgeText}
              </span>
            )}
          </div>
        </div>

        {/* Social Proof Content Column */}
        <div className="relative z-10 flex-1 min-w-0 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            {renderBrandLockup(true)}
            <Quote className="w-4 h-4 shrink-0 opacity-75" style={{ color: concept.palette.primary }} />
          </div>

          <div className={cn('my-auto space-y-2', isWide ? 'py-1' : 'py-1.5')}>
            <h2
              className={cn(
                'font-extrabold tracking-tight',
                isWide
                  ? 'text-[15px] leading-[1.16] line-clamp-3'
                  : isTall
                  ? 'text-xl leading-[1.12] line-clamp-4'
                  : 'text-[17px] leading-[1.14] line-clamp-3'
              )}
            >
              {concept.headline}
            </h2>

            <p
              className={cn(
                'text-[11px] opacity-80 leading-relaxed font-medium',
                isWide ? 'line-clamp-2' : 'line-clamp-2'
              )}
            >
              {concept.subheadline}
            </p>

            {!isWide && concept.proofPoints && concept.proofPoints.length > 0 && (
              <ul className="space-y-1 pt-0.5">
                {concept.proofPoints.slice(0, 2).map((pt, i) => (
                  <li key={i} className="flex items-center gap-1.5 text-[11px] font-semibold opacity-90">
                    <Check className="w-3 h-3 shrink-0" style={{ color: concept.palette.primary }} />
                    <span className="truncate">{pt}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1">
            <span
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg font-bold text-[11px] text-white shadow-md whitespace-nowrap"
              style={{ backgroundColor: concept.palette.primary }}
            >
              <span>{concept.ctaText}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
            <span className="text-[10px] font-mono opacity-60 tabular-nums shrink-0">
              {spec.pixelDims}
            </span>
          </div>
        </div>
      </div>
    );
  }

  // TEMPLATES 2 & 3: BOLD FULL-BLEED & MINIMAL AUTHORITY
  const forceWhiteOverlay = styleType === 'full_bleed' || !isLightTheme;

  return (
    <div
      ref={forwardRef}
      style={{
        width: `${spec.previewWidth}px`,
        height: `${spec.previewHeight}px`,
        backgroundColor: surfaceBg,
        color: forceWhiteOverlay ? '#FFFFFF' : inkColor,
      }}
      className={cn(
        'relative overflow-hidden rounded-xl border border-white/10 shadow-2xl flex flex-col justify-between select-none',
        padClass
      )}
    >
      {concept.bgImageUrl ? (
        <img
          src={concept.bgImageUrl}
          alt={concept.title}
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover pointer-events-none"
        />
      ) : (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `linear-gradient(135deg, ${surfaceBg} 0%, ${concept.palette.primary}33 100%)`,
          }}
        />
      )}

      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            styleType === 'minimal_authority' && isLightTheme
              ? `linear-gradient(180deg, ${surfaceBg}E6 0%, ${surfaceBg}F5 100%)`
              : styleType === 'minimal_authority'
              ? `linear-gradient(180deg, rgba(6,8,15,${safeScrim}) 0%, rgba(6,8,15,${Math.min(0.96, safeScrim + 0.14)}) 100%)`
              : `linear-gradient(135deg, rgba(6,8,15,${Math.min(0.95, safeScrim + 0.12)}) 0%, rgba(6,8,15,${Math.max(0.28, safeScrim - 0.18)}) 100%)`,
        }}
      />

      <div
        className="relative z-10 flex items-center justify-between gap-2 pb-2"
        style={
          styleType === 'minimal_authority'
            ? { borderBottom: `1px solid ${forceWhiteOverlay ? 'rgba(255,255,255,0.14)' : subtleBorder}` }
            : undefined
        }
      >
        {renderBrandLockup(false)}

        {concept.badgeText && (
          <span
            className="px-2.5 py-1 rounded text-[10px] font-bold uppercase tracking-wider shrink-0 border tabular-nums"
            style={{
              backgroundColor: forceWhiteOverlay ? 'rgba(15,23,42,0.72)' : subtlePanelBg,
              borderColor: `${concept.palette.primary}88`,
              color: forceWhiteOverlay ? '#FFFFFF' : inkColor,
            }}
          >
            {concept.badgeText}
          </span>
        )}
      </div>

      <div className="relative z-10 my-auto py-2 space-y-2.5">
        {concept.eyebrow && (
          <p
            className="text-[10px] font-bold uppercase tracking-[0.16em]"
            style={{ color: concept.palette.primary }}
          >
            {concept.eyebrow}
          </p>
        )}

        <h2
          className={cn(
            'font-black tracking-tight drop-shadow-sm',
            forceWhiteOverlay ? 'text-white' : '',
            headlineClass
          )}
        >
          {concept.headline}
        </h2>

        <p
          className={cn(
            'text-xs sm:text-[13px] leading-relaxed font-medium',
            forceWhiteOverlay ? 'text-zinc-200' : 'opacity-85',
            isWide ? 'line-clamp-2' : 'line-clamp-3'
          )}
        >
          {concept.subheadline}
        </p>

        {!isWide && concept.proofPoints && concept.proofPoints.length > 0 && (
          <ul className="space-y-1 pt-0.5">
            {concept.proofPoints.slice(0, 3).map((pt, i) => (
              <li
                key={i}
                className={cn(
                  'flex items-center gap-1.5 text-[11px] font-medium',
                  forceWhiteOverlay ? 'text-zinc-100' : ''
                )}
              >
                <Check className="w-3 h-3 shrink-0" style={{ color: concept.palette.primary }} />
                <span className="truncate">{pt}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="relative z-10 flex items-center justify-between gap-3 pt-1">
        <span
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg font-bold text-xs text-white shadow-lg whitespace-nowrap"
          style={{ backgroundColor: concept.palette.primary }}
        >
          <span>{concept.ctaText}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </span>

        <span
          className={cn(
            'text-[10px] font-mono tabular-nums shrink-0',
            forceWhiteOverlay ? 'text-zinc-300/90' : 'opacity-65'
          )}
        >
          {spec.pixelDims}
        </span>
      </div>
    </div>
  );
};
