import React from 'react';
import { CreativeDesignVariant, CreativeAspectRatio } from '../../../types/creativeEngine';
import { Check, ArrowRight, Star, ShieldCheck } from 'lucide-react';

interface CreativeVariationRendererProps {
  variant: CreativeDesignVariant;
  aspectRatio: CreativeAspectRatio;
  brandLogoUrl?: string;
}

export const CreativeVariationRenderer: React.FC<CreativeVariationRendererProps> = ({
  variant,
  aspectRatio,
  brandLogoUrl
}) => {
  const palette = variant.palette || {
    primary: '#111827',
    secondary: '#f97316',
    accent: '#ea580c',
    bg: '#090d16',
    text: '#ffffff'
  };

  const getAspectClass = () => {
    switch (aspectRatio) {
      case '9:16':
        return 'aspect-[9/16]';
      case '16:9':
        return 'aspect-[16/9]';
      case '4:5':
        return 'aspect-[4/5]';
      case '1:1':
      default:
        return 'aspect-square';
    }
  };

  return (
    <div
      className={`w-full ${getAspectClass()} relative overflow-hidden flex flex-col justify-between p-6 select-none shadow-2xl transition-all`}
      style={{
        background: variant.images?.overlayGradient || `linear-gradient(135deg, ${palette.primary} 0%, ${palette.bg} 100%)`,
        color: palette.text
      }}
    >
      {/* Background Graphic Accents */}
      <div 
        className="absolute -top-24 -right-24 w-72 h-72 rounded-full blur-3xl opacity-30 pointer-events-none"
        style={{ backgroundColor: palette.secondary }}
      />
      <div 
        className="absolute -bottom-24 -left-24 w-60 h-60 rounded-full blur-3xl opacity-20 pointer-events-none"
        style={{ backgroundColor: palette.accent }}
      />

      {/* Optional Background Image */}
      {variant.images?.heroUrl && (
        <div 
          className="absolute inset-0 bg-cover bg-center opacity-15 mix-blend-luminosity pointer-events-none"
          style={{ backgroundImage: `url(${variant.images.heroUrl})` }}
        />
      )}

      {/* Top Header Row */}
      <div className="relative z-10 flex items-center justify-between gap-3">
        {brandLogoUrl ? (
          <img
            src={brandLogoUrl}
            alt="Brand"
            referrerPolicy="no-referrer"
            className="h-7 w-auto object-contain rounded"
          />
        ) : (
          <div className="flex items-center gap-2">
            <div 
              className="w-7 h-7 rounded-lg flex items-center justify-center font-black text-xs text-white shadow-sm"
              style={{ backgroundColor: palette.secondary }}
            >
              NC
            </div>
            <span className="font-bold text-xs tracking-wider uppercase opacity-90">
              NovaContent<span style={{ color: palette.secondary }}>AI</span>
            </span>
          </div>
        )}

        {variant.badge?.text && (
          <span
            className="text-[10px] font-bold px-2.5 py-1 rounded uppercase tracking-wider backdrop-blur-md shadow-xs flex items-center gap-1"
            style={{
              backgroundColor: `${palette.secondary}22`,
              color: palette.secondary,
              border: `1px solid ${palette.secondary}44`
            }}
          >
            <ShieldCheck className="w-3 h-3" />
            {variant.badge.text}
          </span>
        )}
      </div>

      {/* Middle Body: Headline & Subhead */}
      <div className="relative z-10 my-auto py-4 space-y-3">
        {variant.headline?.prefix && (
          <div 
            className="text-[11px] font-bold uppercase tracking-widest"
            style={{ color: palette.secondary }}
          >
            {variant.headline.prefix}
          </div>
        )}

        <h3 className="text-xl sm:text-2xl font-black tracking-tight leading-tight">
          {variant.headline?.mainText || variant.title}
          {variant.headline?.focusScriptWord && (
            <span 
              className="block font-black underline decoration-2 decoration-wavy mt-0.5"
              style={{ color: palette.secondary }}
            >
              {variant.headline.focusScriptWord}
            </span>
          )}
        </h3>

        {variant.subhead && (
          <p className="text-xs sm:text-sm font-medium opacity-85 leading-relaxed max-w-[90%]">
            {variant.subhead}
          </p>
        )}

        {/* Bullets */}
        {variant.bulletPoints && variant.bulletPoints.length > 0 && (
          <ul className="space-y-1.5 pt-1">
            {variant.bulletPoints.slice(0, 3).map((bullet, idx) => (
              <li key={idx} className="flex items-center gap-2 text-xs font-semibold">
                <span 
                  className="w-4 h-4 rounded-full flex items-center justify-center shrink-0 shadow-xs"
                  style={{ backgroundColor: `${palette.secondary}33`, color: palette.secondary }}
                >
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                </span>
                <span className="line-clamp-1">{bullet}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Footer Row: CTA Button & Trust Indicator */}
      <div className="relative z-10 pt-2 flex items-center justify-between gap-4">
        <div
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider shadow-lg transition-transform hover:scale-[1.02]"
          style={{
            backgroundColor: palette.secondary,
            color: '#ffffff'
          }}
        >
          <span>{variant.ctaButton?.text || 'Get Started Now'}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </div>

        {variant.meta?.urgencyTag ? (
          <span className="text-[11px] font-mono font-bold opacity-80 text-right">
            {variant.meta.urgencyTag}
          </span>
        ) : (
          <div className="flex items-center gap-1 text-[11px] font-medium opacity-75">
            <div className="flex text-amber-400">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-3 h-3 fill-current" />
              ))}
            </div>
            <span>5.0</span>
          </div>
        )}
      </div>
    </div>
  );
};
