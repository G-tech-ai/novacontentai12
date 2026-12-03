import React from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileText,
  Layers,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import { cn } from '../../lib/utils';
import type {
  FunnelPageLayoutVariant,
  LandingPageConfig,
  LeadForm,
  PublicFunnel,
  ThankYouPageConfig
} from '../../types/funnel';

export interface FunnelPageTemplateViewProps {
  mode: 'public' | 'preview';
  businessName: string;
  slug: string;
  funnelId: string;
  brandPrimary: string;
  landingPage: LandingPageConfig;
  thankYouPage: ThankYouPageConfig;
  leadForm: LeadForm | PublicFunnel['formConfig'];
  leadMagnetSummary: {
    id: string;
    title: string;
    subtitle?: string;
    format: string;
    deliveryMethod: 'hosted_workbook' | 'external_url';
    externalUrl?: string;
  };
  // Mode & layout helpers
  isThankYou?: boolean;
  previewDevice?: 'desktop' | 'tablet' | 'mobile';
  isDraftPreviewBanner?: boolean;
  // Visitor personalized values
  visitorName?: string;
  welcomeEmailNote?: string | null;
  // Interactive form handlers (used in public mode)
  formValues?: Record<string, string>;
  onFormValueChange?: (name: string, value: string) => void;
  consentChecked?: boolean;
  onConsentChange?: (checked: boolean) => void;
  onFieldFocus?: () => void;
  onSubmit?: (e: React.FormEvent) => void;
  submitting?: boolean;
  submitError?: string | null;
  onMagnetDownloadClick?: () => void;
  onConversionCtaClick?: () => void;
  conversionRecording?: boolean;
  conversionDone?: boolean;
}

export const FunnelPageTemplateView: React.FC<FunnelPageTemplateViewProps> = ({
  mode,
  businessName,
  slug,
  funnelId,
  brandPrimary,
  landingPage: lp,
  thankYouPage: ty,
  leadForm: form,
  leadMagnetSummary,
  isThankYou = false,
  previewDevice = 'desktop',
  isDraftPreviewBanner = false,
  visitorName = '',
  welcomeEmailNote = null,
  formValues = {},
  onFormValueChange,
  consentChecked = true,
  onConsentChange,
  onFieldFocus,
  onSubmit,
  submitting = false,
  submitError = null,
  onMagnetDownloadClick,
  onConversionCtaClick,
  conversionRecording = false,
  conversionDone = false
}) => {
  const layout: FunnelPageLayoutVariant = lp.layoutVariant || 'split_hero_form';
  const accent = brandPrimary || '#4F46E5';
  const isDesktopGrid = mode === 'public' || previewDevice === 'desktop';
  const isTabletOrUp = mode === 'public' || previewDevice !== 'mobile';

  const leadMagnetDownloadHref =
    leadMagnetSummary.deliveryMethod === 'external_url' && leadMagnetSummary.externalUrl
      ? leadMagnetSummary.externalUrl
      : `/api/funnels/download/${funnelId}`;

  // Shared Interactive or Preview Form Renderer
  const renderCaptureForm = (surface: 'light' | 'dark' | 'bordered' = 'light') => {
    const isDarkCard = surface === 'dark';
    const cardClasses =
      surface === 'dark'
        ? 'bg-zinc-950 border border-zinc-800 text-white'
        : surface === 'bordered'
        ? 'bg-white border-2 border-slate-900 text-slate-900 shadow-lg'
        : 'bg-white border border-slate-200/90 text-slate-900 shadow-xl';

    const labelClass = isDarkCard ? 'text-zinc-300' : 'text-slate-700';
    const inputClass = isDarkCard
      ? 'bg-zinc-900 border-zinc-700 text-white placeholder:text-zinc-500 focus:ring-indigo-400'
      : 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 focus:ring-indigo-500';
    const subtextClass = isDarkCard ? 'text-zinc-400' : 'text-slate-500';

    const fields = form.fields || [];

    return (
      <div className={cn('rounded-2xl p-6 sm:p-7', cardClasses)}>
        <div className="mb-5">
          <h2 className="text-lg sm:text-xl font-black tracking-tight">{form.title}</h2>
          {form.subtitle && <p className={cn('text-xs mt-1 leading-relaxed', subtextClass)}>{form.subtitle}</p>}
        </div>

        {submitError && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        <form
          onSubmit={(e) => {
            if (mode === 'preview') {
              e.preventDefault();
              return;
            }
            onSubmit?.(e);
          }}
          className="space-y-3.5"
        >
          {fields.map((fld) => (
            <div key={fld.id}>
              <label className={cn('block text-xs font-bold mb-1.5', labelClass)}>
                {fld.label}
                {fld.required && <span className="text-rose-500 ml-0.5">*</span>}
              </label>

              {mode === 'preview' ? (
                <div
                  className={cn(
                    'w-full px-3 py-2 rounded-xl border text-xs flex items-center',
                    fld.type === 'textarea' ? 'h-16 items-start pt-2' : 'h-9',
                    isDarkCard
                      ? 'bg-zinc-900 border-zinc-700 text-zinc-400'
                      : 'bg-slate-50 border-slate-200 text-slate-400'
                  )}
                >
                  {fld.placeholder || fld.label}
                </div>
              ) : fld.type === 'textarea' ? (
                <textarea
                  rows={3}
                  required={fld.required}
                  placeholder={fld.placeholder}
                  value={formValues[fld.name] || ''}
                  onFocus={onFieldFocus}
                  onChange={(e) => onFormValueChange?.(fld.name, e.target.value)}
                  className={cn(
                    'w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2',
                    inputClass
                  )}
                />
              ) : fld.type === 'select' ? (
                <select
                  required={fld.required}
                  value={formValues[fld.name] || ''}
                  onFocus={onFieldFocus}
                  onChange={(e) => onFormValueChange?.(fld.name, e.target.value)}
                  className={cn(
                    'w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2',
                    inputClass
                  )}
                >
                  <option value="">Select an option...</option>
                  {(fld.options || []).map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={fld.type}
                  required={fld.required}
                  placeholder={fld.placeholder}
                  value={formValues[fld.name] || ''}
                  onFocus={onFieldFocus}
                  onChange={(e) => onFormValueChange?.(fld.name, e.target.value)}
                  className={cn(
                    'w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:ring-2',
                    inputClass
                  )}
                />
              )}
            </div>
          ))}

          {form.requireConsent && (
            <label className={cn('flex items-start gap-2.5 text-xs cursor-pointer pt-1', subtextClass)}>
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => mode === 'public' && onConsentChange?.(e.target.checked)}
                readOnly={mode === 'preview'}
                className="mt-0.5 rounded border-slate-300"
              />
              <span>{form.consentLabel || 'Yes, send me this resource and updates.'}</span>
            </label>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 px-6 rounded-xl text-white font-black text-sm shadow-lg transition-all hover:opacity-95 cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
            style={{ backgroundColor: accent }}
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Unlocking Access...</span>
              </>
            ) : (
              <>
                <span>{form.submitButtonText || lp.heroCtaText}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>

          {form.privacyNote && (
            <div className={cn('flex items-center justify-center gap-1.5 text-[11px] pt-1', subtextClass)}>
              <Lock className="w-3 h-3" />
              <span>{form.privacyNote}</span>
            </div>
          )}
        </form>
      </div>
    );
  };

  // ==================== THANK YOU DELIVERY VIEW ====================
  if (isThankYou) {
    const isDarkSurface = layout === 'saas_spotlight';
    const isWarmSurface = layout === 'vip_luxury_concierge';

    return (
      <div
        className={cn(
          mode === 'public' ? 'min-h-screen' : 'rounded-2xl overflow-hidden',
          isDarkSurface
            ? 'bg-zinc-950 text-white'
            : isWarmSurface
            ? 'bg-[#FAF7F2] text-stone-900'
            : 'bg-slate-50 text-slate-900'
        )}
      >
        {isDraftPreviewBanner && mode === 'public' && (
          <div className="bg-amber-500 text-white text-xs font-bold text-center py-2 px-4">
            DRAFT PREVIEW MODE — Submissions & conversions here test the workflow cleanly
          </div>
        )}

        <header
          className={cn(
            'border-b px-6 py-4',
            isDarkSurface
              ? 'bg-zinc-900/90 border-zinc-800'
              : isWarmSurface
              ? 'bg-[#FAF7F2] border-stone-200'
              : 'bg-white border-slate-200'
          )}
        >
          <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
            <span className="font-black text-base tracking-tight">{businessName}</span>
            <span
              className={cn(
                'inline-flex items-center gap-1.5 text-xs font-bold',
                isDarkSurface ? 'text-emerald-400' : 'text-emerald-700'
              )}
            >
              <CheckCircle2 className="w-4 h-4" />
              Confirmed Access
            </span>
          </div>
        </header>

        <main className="max-w-4xl mx-auto px-6 py-10 space-y-8">
          <section
            className={cn(
              'rounded-2xl p-8 sm:p-10 text-center border shadow-sm',
              isDarkSurface
                ? 'bg-zinc-900 border-zinc-800'
                : 'bg-white border-slate-200'
            )}
          >
            <div
              className="inline-block px-3 py-1 rounded-md text-[11px] font-extrabold uppercase tracking-wider text-white mb-4"
              style={{ backgroundColor: accent }}
            >
              {ty.badgeText}
            </div>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight mb-3">
              {visitorName ? `${visitorName}, ${ty.headline}` : ty.headline}
            </h1>
            <p className={cn('text-sm sm:text-base max-w-2xl mx-auto mb-6', isDarkSurface ? 'text-zinc-300' : 'text-slate-600')}>
              {ty.subheadline}
            </p>

            {welcomeEmailNote && (
              <div className="max-w-xl mx-auto mb-6 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 font-medium">
                {welcomeEmailNote}
              </div>
            )}

            <div
              className={cn(
                'max-w-xl mx-auto p-5 rounded-2xl border mb-6 text-left',
                isDarkSurface ? 'bg-zinc-950 border-zinc-800' : 'bg-slate-50 border-slate-200'
              )}
            >
              <div className="flex items-start gap-4">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: accent }}
                >
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <div className={cn('text-[11px] font-bold uppercase tracking-wider', isDarkSurface ? 'text-zinc-400' : 'text-slate-500')}>
                    {leadMagnetSummary.format}
                  </div>
                  <h2 className="text-base sm:text-lg font-extrabold mt-0.5">{leadMagnetSummary.title}</h2>
                  <p className={cn('text-xs mt-1', isDarkSurface ? 'text-zinc-400' : 'text-slate-600')}>
                    {ty.deliveryInstructions}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              {mode === 'public' ? (
                <a
                  href={leadMagnetDownloadHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onMagnetDownloadClick}
                  className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl text-white font-bold text-sm shadow-lg transition-transform hover:scale-[1.01]"
                  style={{ backgroundColor: accent }}
                >
                  <Download className="w-4 h-4" />
                  <span>{ty.downloadButtonText}</span>
                </a>
              ) : (
                <span
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-white font-bold text-sm"
                  style={{ backgroundColor: accent }}
                >
                  <Download className="w-4 h-4" />
                  <span>{ty.downloadButtonText}</span>
                </span>
              )}

              {mode === 'public' && leadMagnetSummary.deliveryMethod === 'hosted_workbook' && (
                <a
                  href={`/api/funnels/download/${funnelId}?download=1`}
                  onClick={onMagnetDownloadClick}
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-sm transition-colors"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Save File Copy</span>
                </a>
              )}
            </div>
          </section>

          <section className="bg-slate-900 text-white rounded-2xl p-8 sm:p-10 shadow-xl border border-slate-800">
            <div className={cn('flex gap-8 justify-between', isTabletOrUp ? 'flex-row items-center' : 'flex-col')}>
              <div className="space-y-3 max-w-xl">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                  <Sparkles className="w-3.5 h-3.5" />
                  NEXT STEP RECOMMENDATION
                </span>
                <h2 className="text-2xl font-black tracking-tight">{ty.nextStepTitle}</h2>
                <p className="text-sm text-slate-300 leading-relaxed">{ty.nextStepDescription}</p>
                {ty.videoOrBookingNote && <p className="text-xs text-slate-400">{ty.videoOrBookingNote}</p>}
              </div>

              <div className="shrink-0 flex flex-col items-stretch sm:items-end gap-3">
                {conversionDone ? (
                  <div className="px-6 py-4 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-sm font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    <span>
                      Offer Claimed ({ty.nextStepOfferName} — ${ty.nextStepPrice})!
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => mode === 'public' && onConversionCtaClick?.()}
                    disabled={conversionRecording}
                    className="px-7 py-4 rounded-xl text-white font-black text-sm shadow-lg transition-transform hover:scale-[1.02] cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
                    style={{ backgroundColor: accent }}
                  >
                    {conversionRecording ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <span>{ty.nextStepCtaText}</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </section>
        </main>
      </div>
    );
  }

  // Shared Pain Points & FAQ Band (styled dynamically for dark/warm/light)
  const renderBottomFaqAndProofBand = (variant: 'light' | 'warm' | 'slate') => {
    const bgClass =
      variant === 'warm'
        ? 'bg-[#F3EFE6] border-t border-stone-200 text-stone-900'
        : variant === 'slate'
        ? 'bg-slate-100 border-t border-slate-200 text-slate-900'
        : 'bg-slate-50 border-t border-slate-200 text-slate-900';

    return (
      <section className={cn('py-12 px-6', bgClass)}>
        <div className={cn('max-w-6xl mx-auto grid gap-8', isTabletOrUp ? 'grid-cols-2' : 'grid-cols-1')}>
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-7">
            <h3 className="text-base sm:text-lg font-black text-slate-900 mb-4">{lp.painPointsTitle}</h3>
            <ul className="space-y-3">
              {(lp.painPoints || []).map((p, idx) => (
                <li key={idx} className="text-xs sm:text-sm text-slate-600 flex items-start gap-2.5">
                  <span className="font-mono text-[11px] font-black text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded tabular-nums shrink-0 mt-0.5">
                    0{idx + 1}
                  </span>
                  <span>{p}</span>
                </li>
              ))}
            </ul>
            {lp.testimonialQuote && (
              <blockquote className="mt-6 pt-5 border-t border-slate-100 text-xs sm:text-sm italic text-slate-700">
                {lp.testimonialQuote}
                {lp.testimonialAuthor && (
                  <footer className="mt-2 text-xs font-bold not-italic text-slate-500">
                    — {lp.testimonialAuthor}
                  </footer>
                )}
              </blockquote>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-7">
            <h3 className="text-base sm:text-lg font-black text-slate-900 mb-4">Frequently Asked Questions</h3>
            <div className="space-y-4">
              {(lp.faqItems || []).map((faq, idx) => (
                <div key={idx} className="border-b border-slate-100 last:border-b-0 pb-3 last:pb-0">
                  <div className="text-xs sm:text-sm font-bold text-slate-900 mb-1">{faq.question}</div>
                  <p className="text-xs text-slate-600 leading-relaxed">{faq.answer}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  };

  // ==================== TEMPLATE 2: DIAGNOSTIC SCORECARD ====================
  if (layout === 'diagnostic_scorecard') {
    const pillars = (lp.bulletBenefits || []).slice(0, 3);
    return (
      <div className={cn(mode === 'public' ? 'min-h-screen' : 'rounded-2xl overflow-hidden', 'bg-slate-50 text-slate-900')}>
        {isDraftPreviewBanner && mode === 'public' && (
          <div className="bg-amber-500 text-white text-xs font-bold text-center py-2 px-4">
            DRAFT PREVIEW MODE — Publish this funnel to make it live at /f/{slug}
          </div>
        )}
        <header className="bg-white border-b border-slate-200 px-6 py-4">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <div
                className="w-7 h-7 rounded-md flex items-center justify-center text-white text-xs font-black"
                style={{ backgroundColor: accent }}
              >
                <ClipboardCheck className="w-4 h-4" />
              </div>
              <span className="font-black text-base tracking-tight">{businessName}</span>
            </div>
            <div className="text-xs font-semibold text-slate-500">Diagnostic Audit Series</div>
          </div>
        </header>

        <section className="max-w-6xl mx-auto px-6 pt-10 pb-14 space-y-10">
          <div className="max-w-3xl space-y-4">
            <div
              className="inline-block px-3 py-1 rounded-md text-[11px] font-extrabold uppercase tracking-wider text-white"
              style={{ backgroundColor: accent }}
            >
              {lp.badgeText}
            </div>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 leading-[1.08]">
              {lp.headline}
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed">{lp.subheadline}</p>
          </div>

          {/* 3-Pillar Scorecard Benchmark Strip */}
          {pillars.length > 0 && (
            <div className={cn('grid gap-4', isTabletOrUp ? 'grid-cols-3' : 'grid-cols-1')}>
              {pillars.map((pillar, i) => (
                <div key={i} className="bg-white rounded-xl border border-slate-200 p-4 space-y-1.5">
                  <div className="text-[11px] font-mono font-bold uppercase tracking-wider tabular-nums" style={{ color: accent }}>
                    PILLAR 0{i + 1}
                  </div>
                  <div className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">{pillar}</div>
                </div>
              ))}
            </div>
          )}

          {/* Asymmetric Diagnostic Ledger + Qualification Form */}
          <div className={cn('grid gap-8 items-start', isDesktopGrid ? 'grid-cols-12' : 'grid-cols-1')}>
            <div className={cn(isDesktopGrid ? 'col-span-7' : '', 'space-y-6')}>
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h2 className="text-sm font-black uppercase tracking-wider text-slate-800">
                    Inside {leadMagnetSummary.title}
                  </h2>
                  <span className="text-xs font-mono text-slate-500">{leadMagnetSummary.format}</span>
                </div>
                <div className="space-y-3">
                  {(lp.bulletBenefits || []).map((b, idx) => (
                    <div key={idx} className="flex items-start gap-3 pb-2.5 border-b border-slate-100 last:border-b-0 last:pb-0">
                      <span
                        className="w-5 h-5 rounded-md flex items-center justify-center text-white text-[11px] font-bold tabular-nums shrink-0 mt-0.5"
                        style={{ backgroundColor: accent }}
                      >
                        {idx + 1}
                      </span>
                      <span className="text-xs sm:text-sm text-slate-700 font-medium">{b}</span>
                    </div>
                  ))}
                </div>
              </div>

              {(lp.trustSignals || []).length > 0 && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 font-medium">
                  {lp.trustSignals.map((sig, idx) => (
                    <span key={idx} className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{sig}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className={cn(isDesktopGrid ? 'col-span-5' : '')}>{renderCaptureForm('bordered')}</div>
          </div>
        </section>

        {renderBottomFaqAndProofBand('light')}
        <footer className="py-7 px-6 border-t border-slate-200 bg-white text-center text-xs text-slate-400">
          {lp.footerText}
        </footer>
      </div>
    );
  }

  // ==================== TEMPLATE 3: DARK OBSIDIAN SAAS SPOTLIGHT ====================
  if (layout === 'saas_spotlight') {
    return (
      <div className={cn(mode === 'public' ? 'min-h-screen' : 'rounded-2xl overflow-hidden', 'bg-white text-slate-900')}>
        {isDraftPreviewBanner && mode === 'public' && (
          <div className="bg-amber-500 text-white text-xs font-bold text-center py-2 px-4">
            DRAFT PREVIEW MODE — Publish this funnel to make it live at /f/{slug}
          </div>
        )}

        {/* Obsidian Product Spotlight Hero Band */}
        <div className="bg-zinc-950 text-white border-t-4" style={{ borderTopColor: accent }}>
          <header className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between border-b border-zinc-800/80">
            <span className="font-black text-base tracking-tight text-white">{businessName}</span>
            <span className="text-xs font-mono text-zinc-400">{leadMagnetSummary.format}</span>
          </header>

          <section className="max-w-5xl mx-auto px-6 py-12 sm:py-16 text-center space-y-5">
            <span
              className="inline-block px-3.5 py-1 rounded-md text-[11px] font-extrabold uppercase tracking-widest text-white"
              style={{ backgroundColor: accent }}
            >
              {lp.badgeText}
            </span>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-[1.08]">
              {lp.headline}
            </h1>
            <p className="text-sm sm:text-lg text-zinc-300 max-w-2xl mx-auto leading-relaxed">
              {lp.subheadline}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pt-2 text-xs text-zinc-400">
              {(lp.trustSignals || []).map((t, i) => (
                <span key={i} className="inline-flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{t}</span>
                </span>
              ))}
            </div>
          </section>
        </div>

        {/* Modular Bento Benefit Strip + Integrated Opt-In Dock */}
        <section className="max-w-6xl mx-auto px-6 py-12 space-y-10">
          <div className={cn('grid gap-4', isTabletOrUp ? 'grid-cols-3' : 'grid-cols-1')}>
            {(lp.bulletBenefits || []).slice(0, 3).map((b, i) => (
              <div key={i} className="p-5 rounded-2xl border border-slate-200 bg-slate-50 space-y-2">
                <div className="flex items-center justify-between">
                  <Layers className="w-4 h-4" style={{ color: accent }} />
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">0{i + 1}</span>
                </div>
                <div className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">{b}</div>
              </div>
            ))}
          </div>

          <div className={cn('grid gap-8 items-center rounded-3xl border border-slate-200 bg-slate-50 p-6 sm:p-10', isDesktopGrid ? 'grid-cols-12' : 'grid-cols-1')}>
            <div className={cn(isDesktopGrid ? 'col-span-6' : '', 'space-y-4')}>
              <div className="text-xs font-extrabold uppercase tracking-wider" style={{ color: accent }}>
                INCLUDED TOOLKIT DELIVERABLE
              </div>
              <h2 className="text-2xl font-black text-slate-900">{leadMagnetSummary.title}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {leadMagnetSummary.subtitle || lp.subheadline}
              </p>
              <ul className="space-y-2 pt-2">
                {(lp.bulletBenefits || []).map((b, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700">
                    <Check className="w-4 h-4 shrink-0 mt-0.5" style={{ color: accent }} />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className={cn(isDesktopGrid ? 'col-span-6' : '')}>{renderCaptureForm('light')}</div>
          </div>
        </section>

        {renderBottomFaqAndProofBand('light')}
        <footer className="py-7 px-6 border-t border-slate-200 bg-zinc-950 text-center text-xs text-zinc-400">
          {lp.footerText}
        </footer>
      </div>
    );
  }

  // ==================== TEMPLATE 4: WORKSHOP CURRICULUM FRAME ====================
  if (layout === 'workshop_minimal') {
    return (
      <div className={cn(mode === 'public' ? 'min-h-screen' : 'rounded-2xl overflow-hidden', 'bg-slate-100 text-slate-900')}>
        {isDraftPreviewBanner && mode === 'public' && (
          <div className="bg-amber-500 text-white text-xs font-bold text-center py-2 px-4">
            DRAFT PREVIEW MODE — Publish this funnel to make it live at /f/{slug}
          </div>
        )}

        <header className="bg-slate-900 text-white px-6 py-4 border-b border-slate-800">
          <div className="max-w-4xl mx-auto flex items-center justify-between">
            <span className="font-black text-base tracking-tight">{businessName}</span>
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-300">
              <BookOpen className="w-3.5 h-3.5" />
              Workshop Companion
            </span>
          </div>
        </header>

        <section className="bg-slate-900 text-white px-6 py-12 text-center">
          <div className="max-w-3xl mx-auto space-y-4">
            <span
              className="inline-block px-3 py-1 rounded-md text-[11px] font-extrabold uppercase tracking-wider text-white"
              style={{ backgroundColor: accent }}
            >
              {lp.badgeText}
            </span>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight leading-[1.1]">{lp.headline}</h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">{lp.subheadline}</p>
          </div>
        </section>

        {/* Single-Column Curriculum + Anchored Capture Frame */}
        <main className="max-w-3xl mx-auto px-6 py-10 space-y-8">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-black text-slate-900">Workbook Syllabus Overview</h2>
              <span className="text-xs font-mono text-slate-500">{leadMagnetSummary.format}</span>
            </div>
            <div className="space-y-3">
              {(lp.bulletBenefits || []).map((item, idx) => (
                <div key={idx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-3">
                  <span
                    className="font-mono text-xs font-black px-2 py-0.5 rounded text-white tabular-nums shrink-0"
                    style={{ backgroundColor: accent }}
                  >
                    M{idx + 1}
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-slate-800">{item}</span>
                </div>
              ))}
            </div>
          </div>

          {renderCaptureForm('bordered')}
        </main>

        {renderBottomFaqAndProofBand('slate')}
        <footer className="py-7 px-6 border-t border-slate-200 bg-white text-center text-xs text-slate-400">
          {lp.footerText}
        </footer>
      </div>
    );
  }

  // ==================== TEMPLATE 5: VIP LUXURY CONCIERGE ====================
  if (layout === 'vip_luxury_concierge') {
    return (
      <div className={cn(mode === 'public' ? 'min-h-screen' : 'rounded-2xl overflow-hidden', 'bg-[#FAF7F2] text-stone-900')}>
        {isDraftPreviewBanner && mode === 'public' && (
          <div className="bg-amber-500 text-white text-xs font-bold text-center py-2 px-4">
            DRAFT PREVIEW MODE — Publish this funnel to make it live at /f/{slug}
          </div>
        )}

        <header className="border-b border-stone-300/70 px-6 py-4 bg-[#FAF7F2]">
          <div className="max-w-6xl mx-auto flex items-center justify-between">
            <span className="font-black text-lg tracking-tight text-stone-900">{businessName}</span>
            <div className="flex items-center gap-2 text-xs font-semibold text-stone-600">
              <Award className="w-4 h-4" style={{ color: accent }} />
              <span>Private Client Guide</span>
            </div>
          </div>
        </header>

        <section className={cn('max-w-6xl mx-auto px-6 py-12 lg:py-16 grid gap-10 items-start', isDesktopGrid ? 'grid-cols-12' : 'grid-cols-1')}>
          <div className={cn(isDesktopGrid ? 'col-span-7' : '', 'space-y-6')}>
            <div
              className="inline-block px-3 py-1 rounded-md text-[11px] font-extrabold uppercase tracking-widest text-white"
              style={{ backgroundColor: accent }}
            >
              {lp.badgeText}
            </div>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-stone-900 leading-[1.08]">
              {lp.headline}
            </h1>
            <p className="text-base sm:text-lg text-stone-600 leading-relaxed">{lp.subheadline}</p>

            <div className="pt-2 space-y-3 border-t border-stone-300/60">
              <div className="text-xs font-extrabold uppercase tracking-wider text-stone-500 pt-2">
                Prepared Dossier Contents — {leadMagnetSummary.title}
              </div>
              {(lp.bulletBenefits || []).map((b, idx) => (
                <div key={idx} className="flex items-start gap-3">
                  <Check className="w-4 h-4 shrink-0 mt-0.5" style={{ color: accent }} />
                  <span className="text-sm text-stone-800 font-medium">{b}</span>
                </div>
              ))}
            </div>

            {lp.testimonialQuote && (
              <blockquote className="p-5 rounded-2xl bg-white border border-stone-200 font-serif italic text-stone-700 text-sm sm:text-base leading-relaxed">
                {lp.testimonialQuote}
                {lp.testimonialAuthor && (
                  <footer className="mt-2 font-sans text-xs font-bold not-italic text-stone-500">
                    — {lp.testimonialAuthor}
                  </footer>
                )}
              </blockquote>
            )}
          </div>

          <div className={cn(isDesktopGrid ? 'col-span-5' : '')}>{renderCaptureForm('dark')}</div>
        </section>

        {renderBottomFaqAndProofBand('warm')}
        <footer className="py-7 px-6 border-t border-stone-300/70 bg-[#FAF7F2] text-center text-xs text-stone-500">
          {lp.footerText}
        </footer>
      </div>
    );
  }

  // ==================== TEMPLATE 1 (DEFAULT): AUTHORITY SPLIT HERO + ELEVATED FORM ====================
  return (
    <div className={cn(mode === 'public' ? 'min-h-screen' : 'rounded-2xl overflow-hidden', 'bg-white text-slate-900')}>
      {isDraftPreviewBanner && mode === 'public' && (
        <div className="bg-amber-500 text-white text-xs font-bold text-center py-2 px-4">
          DRAFT PREVIEW MODE — Publish this funnel from Campaign Builder to make it live at /f/{slug}
        </div>
      )}

      <header className="border-b border-slate-100 px-6 py-4 bg-white/95 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <span className="font-black text-lg tracking-tight text-slate-900">{businessName}</span>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Instant Digital Delivery</span>
          </div>
        </div>
      </header>

      <section className={cn('max-w-6xl mx-auto px-6 py-12 lg:py-16 grid gap-10 items-start', isDesktopGrid ? 'grid-cols-12' : 'grid-cols-1')}>
        <div className={cn(isDesktopGrid ? 'col-span-7' : '', 'space-y-6')}>
          <span
            className="inline-block px-3.5 py-1 rounded-md text-xs font-extrabold uppercase tracking-wider text-white"
            style={{ backgroundColor: accent }}
          >
            {lp.badgeText}
          </span>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 leading-[1.1]">
            {lp.headline}
          </h1>

          <p className="text-base sm:text-lg text-slate-600 leading-relaxed">{lp.subheadline}</p>

          <div className="pt-2 space-y-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              What You Will Unlock Inside {leadMagnetSummary.title}
            </div>
            {(lp.bulletBenefits || []).map((b, idx) => (
              <div key={idx} className="flex items-start gap-3">
                <div
                  className="w-5 h-5 rounded-md flex items-center justify-center text-white shrink-0 mt-0.5"
                  style={{ backgroundColor: accent }}
                >
                  <Check className="w-3 h-3" />
                </div>
                <span className="text-sm sm:text-base text-slate-700 font-medium">{b}</span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 border-t border-slate-100 text-xs font-semibold text-slate-500">
            {(lp.trustSignals || []).map((t, i) => (
              <span key={i} className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>{t}</span>
              </span>
            ))}
          </div>
        </div>

        <div className={cn(isDesktopGrid ? 'col-span-5' : '')}>{renderCaptureForm('light')}</div>
      </section>

      {renderBottomFaqAndProofBand('light')}

      <footer className="py-8 px-6 border-t border-slate-200 text-center text-xs text-slate-400">
        {lp.footerText}
      </footer>
    </div>
  );
};
