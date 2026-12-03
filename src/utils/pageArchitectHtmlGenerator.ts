import { FunnelStep, SectionData } from '../components/dashboard/PageArchitectView';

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
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6;
}

function buildSectionStyleAttr(sec: SectionData, borderHex: string): string {
  const styles: string[] = [];
  if (sec.bgColor) styles.push(`background-color:${escapeHtml(sec.bgColor)}`);
  if (sec.textColor) styles.push(`color:${escapeHtml(sec.textColor)}`);
  if (sec.fontFamily) styles.push(`font-family:${escapeHtml(sec.fontFamily)}`);
  if (sec.textAlign) styles.push(`text-align:${escapeHtml(sec.textAlign)}`);
  styles.push(`border-color:${escapeHtml(borderHex)}`);
  if (sec.bgImageUrl) {
    const opacity = (sec.bgOverlayOpacity ?? 65) / 100;
    styles.push(
      `background-image:linear-gradient(rgba(6,8,15,${opacity}),rgba(6,8,15,${opacity})),url('${escapeHtml(sec.bgImageUrl)}')`
    );
    styles.push('background-size:cover');
    styles.push('background-position:center');
  }
  if (sec.animation && sec.animation !== 'none' && sec.animation !== 'float-subtle') {
    styles.push(`animation-duration:${sec.animationDuration || 650}ms`);
    if (sec.animationDelay) styles.push(`animation-delay:${sec.animationDelay}ms`);
  }
  return styles.length ? ` style="${styles.join(';')}"` : '';
}

function buildSectionAnimClass(sec: SectionData): string {
  if (!sec.animation || sec.animation === 'none') return '';
  return ` pa-anim-${escapeHtml(sec.animation)}`;
}

function buildBtnAnimClass(sec: SectionData): string {
  if (!sec.buttonAnimation || sec.buttonAnimation === 'none') return '';
  return ` pa-btn-${escapeHtml(sec.buttonAnimation)}`;
}

function buildAccentBtnStyleAttr(sec: SectionData): string {
  const styles: string[] = [];
  if (sec.accentColor) styles.push(`background-color:${escapeHtml(sec.accentColor)}`);
  if (sec.accentTextColor) styles.push(`color:${escapeHtml(sec.accentTextColor)}`);
  return styles.length ? ` style="${styles.join(';')}"` : '';
}

function buildMutedStyleAttr(mutedHex: string): string {
  return ` style="color:${escapeHtml(mutedHex)}"`;
}

function normalizeExportHref(href: string | undefined, fallback: string): string {
  const trimmed = (href || '').trim();
  if (!trimmed) return fallback;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return fallback;
  if (/^www\./i.test(trimmed)) return `https://${trimmed}`;
  return trimmed;
}

function buildTargetAttr(newTab?: boolean): string {
  return newTab ? ' target="_blank" rel="noopener noreferrer"' : '';
}

function resolveHtmlVideoEmbed(rawUrl?: string): { kind: 'iframe' | 'video' | 'none'; src: string } {
  const url = (rawUrl || '').trim();
  if (!url || /^(javascript|data|vbscript):/i.test(url)) return { kind: 'none', src: '' };
  const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{6,})/);
  if (ytMatch) return { kind: 'iframe', src: `https://www.youtube.com/embed/${ytMatch[1]}?rel=0` };
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch) return { kind: 'iframe', src: `https://player.vimeo.com/video/${vimeoMatch[1]}` };
  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) return { kind: 'video', src: url };
  if (/^https?:\/\//i.test(url)) return { kind: 'iframe', src: url };
  return { kind: 'none', src: '' };
}

function mapNavLabelToAnchor(label: string, idx: number): string {
  const lower = label.toLowerCase();
  if (lower.includes('faq') || lower.includes('question')) return '#faq';
  if (lower.includes('proof') || lower.includes('review') || lower.includes('story') || lower.includes('case')) {
    return '#testimonials';
  }
  if (lower.includes('capab') || lower.includes('feat') || lower.includes('deliver') || lower.includes('module')) {
    return '#features';
  }
  if (lower.includes('arch') || lower.includes('how') || lower.includes('work') || lower.includes('show')) {
    return '#showcase';
  }
  const fallbackAnchors = ['#showcase', '#features', '#testimonials', '#faq'];
  return fallbackAnchors[idx % fallbackAnchors.length];
}

function getHeroHeadingSizeClass(size?: SectionData['headingSize']): string {
  switch (size) {
    case 'sm':
      return 'text-3xl sm:text-4xl';
    case 'md':
      return 'text-3xl sm:text-5xl';
    case 'xl':
      return 'text-4xl sm:text-6xl';
    default:
      return 'text-4xl sm:text-5xl';
  }
}

function getSectionHeadingSizeClass(size?: SectionData['headingSize']): string {
  switch (size) {
    case 'sm':
      return 'text-xl sm:text-2xl';
    case 'md':
      return 'text-2xl sm:text-3xl';
    case 'xl':
      return 'text-3xl sm:text-4xl';
    default:
      return 'text-2xl sm:text-3xl';
  }
}

/**
 * Generates clean, standalone, semantic HTML5 + Tailwind CSS for a funnel page.
 * Preserves light/dark surface contrast fidelity, typography, SEO metadata,
 * split/centered hero variants, and live backend lead capture forms.
 */
export function generatePageHtml(
  page: FunnelStep,
  sections: SectionData[],
  brandTitle: string,
  allPages: FunnelStep[] = []
): string {
  const visibleSections = sections.filter((s) => s.visible !== false);
  const nextStep =
    allPages[allPages.findIndex((p) => p.id === page.id) + 1] ||
    allPages[allPages.length - 1];
  const nextUrl = nextStep
    ? nextStep.slug === '/'
      ? 'index.html'
      : `${nextStep.id}.html`
    : 'thank-you.html';

  const pageBg = visibleSections[0]?.bgColor || '#06080F';
  const pageIsLight = isLightHex(pageBg);
  const pageText = visibleSections[0]?.textColor || (pageIsLight ? '#0F172A' : '#F4F4F5');
  const pageFont = visibleSections[0]?.fontFamily || `'Plus Jakarta Sans', system-ui, -apple-system, sans-serif`;

  const seoTitle = page.seoTitle?.trim() || `${brandTitle} — ${page.name}`;
  const seoDesc =
    page.seoDescription?.trim() ||
    page.goal?.trim() ||
    `${brandTitle} interactive landing page.`;

  // Optional strictly validated analytics IDs
  const safeGa4 = page.ga4Id && /^G-[A-Z0-9]{6,16}$/i.test(page.ga4Id.trim()) ? page.ga4Id.trim() : '';
  const safePixel = page.metaPixelId && /^\d{8,20}$/.test(page.metaPixelId.trim()) ? page.metaPixelId.trim() : '';

  const analyticsSnippet = [
    safeGa4
      ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${escapeHtml(safeGa4)}"></script>
  <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${escapeHtml(safeGa4)}');</script>`
      : '',
    safePixel
      ? `<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${escapeHtml(safePixel)}');fbq('track','PageView');</script>`
      : '',
  ]
    .filter(Boolean)
    .join('\n  ');

  const sectionsHtml = visibleSections
    .map((sec) => {
      const bgHex = sec.bgColor || (sec.type === 'footer' ? (pageIsLight ? '#F8FAFC' : '#040508') : '#06080F');
      const lightSurface = isLightHex(bgHex) && !sec.bgImageUrl;
      const surfaceHex = sec.surfaceColor || (lightSurface ? '#F8FAFC' : '#0B0F1A');
      const innerBoxHex = lightSurface ? '#FFFFFF' : '#06080F';
      const borderHex = lightSurface ? '#E2E8F0' : '#1E293B';
      const textHex = sec.textColor || (lightSurface ? '#0F172A' : '#FFFFFF');
      const mutedHex = sec.mutedTextColor || (lightSurface ? '#475569' : '#94A3B8');
      const accentHex = sec.accentColor || '#FBBF24';

      const secStyle = buildSectionStyleAttr(
        { ...sec, bgColor: bgHex, textColor: textHex },
        borderHex
      );
      const secAnim = buildSectionAnimClass(sec);
      const btnAnim = buildBtnAnimClass(sec);
      const surfaceCardStyle = ` style="background-color:${escapeHtml(surfaceHex)};border-color:${escapeHtml(borderHex)}"`;
      const innerCardStyle = ` style="background-color:${escapeHtml(innerBoxHex)};border-color:${escapeHtml(borderHex)};color:${escapeHtml(textHex)}"`;
      const btnStyle = buildAccentBtnStyleAttr(sec);
      const mutedStyle = buildMutedStyleAttr(mutedHex);
      const accentTextStyle = ` style="color:${escapeHtml(accentHex)}"`;

      const primaryHref = escapeHtml(normalizeExportHref(sec.primaryCtaHref, nextUrl));
      const primaryTarget = buildTargetAttr(sec.primaryCtaNewTab);
      const secondaryHref = escapeHtml(normalizeExportHref(sec.secondaryCtaHref, '#showcase'));
      const secondaryTarget = buildTargetAttr(sec.secondaryCtaNewTab);

      const textAlign = sec.textAlign || (sec.type === 'checkout_form' ? 'left' : 'center');
      const alignWrapClass =
        textAlign === 'left'
          ? 'text-left'
          : textAlign === 'right'
          ? 'text-right'
          : 'text-center';
      const flexJustifyClass =
        textAlign === 'left'
          ? 'justify-start'
          : textAlign === 'right'
          ? 'justify-end'
          : 'justify-center';
      const subMarginClass =
        textAlign === 'center' ? 'mx-auto' : textAlign === 'right' ? 'ml-auto' : '';
      const padY = Math.round((sec.spacingY || 18) * 3.2);

      switch (sec.type) {
        case 'navbar': {
          const links =
            sec.navLinks && sec.navLinks.length > 0
              ? sec.navLinks
              : ['Architecture', 'Capabilities', 'Proof', 'FAQ'];
          const logoMarkup = sec.logoUrl
            ? `<img src="${escapeHtml(sec.logoUrl)}" alt="${escapeHtml(sec.headline || brandTitle)}" class="h-8 w-8 rounded-lg object-contain bg-white/10 p-0.5" />`
            : `<div${btnStyle} class="w-8 h-8 rounded-lg bg-amber-400 flex items-center justify-center font-bold text-zinc-950 text-sm">${escapeHtml((sec.headline || brandTitle).slice(0, 2).toUpperCase())}</div>`;
          return `
    <!-- NAVBAR SECTION -->
    <header${secStyle} class="border-b backdrop-blur sticky top-0 z-50${secAnim}">
      <div class="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          ${logoMarkup}
          <span class="font-extrabold tracking-tight text-sm">${escapeHtml(sec.headline || brandTitle)}</span>
        </div>
        <nav${mutedStyle} class="hidden md:flex items-center gap-6 text-xs font-medium">
          ${links
            .map(
              (l, idx) =>
                `<a href="${mapNavLabelToAnchor(l, idx)}" class="hover:opacity-80 transition-opacity">${escapeHtml(l)}</a>`
            )
            .join('\n          ')}
        </nav>
        <a href="${primaryHref}"${primaryTarget}${btnStyle} class="px-4 py-2 rounded-lg text-xs font-bold bg-amber-400 text-zinc-950 hover:opacity-90 transition-all whitespace-nowrap${btnAnim}">
          ${escapeHtml(sec.primaryCtaText || 'Get Started')}
        </a>
      </div>
    </header>`;
        }

        case 'hero': {
          const isSplit = sec.layoutVariant === 'split' && Boolean(sec.imageUrl);
          const heroH1Class = getHeroHeadingSizeClass(sec.headingSize);
          if (isSplit) {
            return `
    <!-- HERO SPLIT SECTION -->
    <section${secStyle} style="padding-top:${padY}px;padding-bottom:${padY}px;background-color:${escapeHtml(bgHex)};color:${escapeHtml(textHex)};border-color:${escapeHtml(borderHex)};${sec.fontFamily ? `font-family:${escapeHtml(sec.fontFamily)};` : ''}" class="relative px-6 sm:px-12 border-b overflow-hidden${secAnim}">
      <div class="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <div class="lg:col-span-6 flex flex-col justify-center space-y-6 text-left">
          ${sec.badge ? `<div${accentTextStyle} class="text-xs font-mono font-bold uppercase tracking-widest">${escapeHtml(sec.badge)}</div>` : ''}
          <h1 class="${heroH1Class} font-black tracking-tight leading-[1.08]">
            ${escapeHtml(sec.headline || `Welcome to ${brandTitle}`)}
          </h1>
          <p${mutedStyle} class="text-base sm:text-lg max-w-xl leading-relaxed">
            ${escapeHtml(sec.subheadline || '')}
          </p>
          <div class="flex flex-wrap items-center gap-3 pt-2">
            <a href="${primaryHref}"${primaryTarget}${btnStyle} class="px-7 py-3.5 rounded-xl text-sm font-bold bg-amber-400 text-zinc-950 hover:opacity-90 transition-all whitespace-nowrap${btnAnim}">
              ${escapeHtml(sec.primaryCtaText || 'Get Started')}
            </a>
            ${
              sec.secondaryCtaText
                ? `<a href="${secondaryHref}"${secondaryTarget}${surfaceCardStyle} class="px-6 py-3.5 rounded-xl text-sm font-semibold border hover:opacity-90 transition-colors whitespace-nowrap${btnAnim}">${escapeHtml(sec.secondaryCtaText)}</a>`
                : ''
            }
          </div>
        </div>
        <div class="lg:col-span-6">
          <div style="border-color:${escapeHtml(borderHex)}" class="h-full min-h-[320px] rounded-2xl overflow-hidden border shadow-2xl">
            <img src="${escapeHtml(sec.imageUrl || '')}" alt="Hero Showcase" class="w-full h-full object-cover" loading="lazy" />
          </div>
        </div>
      </div>
    </section>`;
          }

          return `
    <!-- HERO SECTION -->
    <section${secStyle} class="relative px-6 sm:px-12 border-b overflow-hidden ${alignWrapClass}${secAnim}" style="padding-top:${padY}px;padding-bottom:${padY}px;background-color:${escapeHtml(bgHex)};color:${escapeHtml(textHex)};border-color:${escapeHtml(borderHex)};${sec.fontFamily ? `font-family:${escapeHtml(sec.fontFamily)};` : ''}${sec.bgImageUrl ? `background-image:linear-gradient(rgba(6,8,15,${(sec.bgOverlayOpacity ?? 65) / 100}),rgba(6,8,15,${(sec.bgOverlayOpacity ?? 65) / 100})),url('${escapeHtml(sec.bgImageUrl)}');background-size:cover;background-position:center;` : ''}">
      <div class="max-w-5xl mx-auto space-y-6">
        ${
          sec.badge
            ? `<div${accentTextStyle} class="text-xs font-mono font-bold uppercase tracking-widest">${escapeHtml(sec.badge)}</div>`
            : ''
        }
        <h1 class="${heroH1Class} font-black tracking-tight leading-[1.08] max-w-4xl ${subMarginClass}">
          ${escapeHtml(sec.headline || `Welcome to ${brandTitle}`)}
        </h1>
        <p${mutedStyle} class="text-base sm:text-lg max-w-2xl ${subMarginClass} font-normal leading-relaxed">
          ${escapeHtml(sec.subheadline || '')}
        </p>
        <div class="flex flex-wrap items-center ${flexJustifyClass} gap-3 pt-3">
          <a href="${primaryHref}"${primaryTarget}${btnStyle} class="px-8 py-4 rounded-xl text-sm font-bold text-zinc-950 bg-amber-400 hover:opacity-90 shadow-xl transition-all whitespace-nowrap${btnAnim}">
            ${escapeHtml(sec.primaryCtaText || 'Claim Instant Access')}
          </a>
          ${
            sec.secondaryCtaText
              ? `<a href="${secondaryHref}"${secondaryTarget}${surfaceCardStyle} class="px-6 py-4 rounded-xl text-sm font-semibold border hover:opacity-90 transition-colors whitespace-nowrap${btnAnim}">${escapeHtml(sec.secondaryCtaText)}</a>`
              : ''
          }
        </div>
        ${
          sec.imageUrl
            ? `<div class="pt-10 max-w-4xl mx-auto"><div style="border-color:${escapeHtml(borderHex)}" class="rounded-2xl overflow-hidden border shadow-2xl"><img src="${escapeHtml(sec.imageUrl)}" alt="Hero Preview" class="w-full h-auto object-cover max-h-[480px]" loading="lazy" /></div></div>`
            : ''
        }
      </div>
    </section>`;
        }

        case 'optin_form':
          return `
    <!-- OPTIN FORM SECTION -->
    <section id="optin-form"${secStyle} class="py-16 px-6 border-b ${alignWrapClass}${secAnim}">
      <div${surfaceCardStyle} class="max-w-3xl mx-auto border rounded-3xl overflow-hidden grid grid-cols-1 ${sec.imageUrl ? 'md:grid-cols-12' : ''}">
        ${sec.imageUrl ? `<div class="md:col-span-5"><img src="${escapeHtml(sec.imageUrl)}" alt="Offer Preview" class="w-full h-full object-cover min-h-[220px]" loading="lazy" /></div>` : ''}
        <div class="${sec.imageUrl ? 'md:col-span-7 text-left' : ''} p-8 space-y-5">
          ${sec.badge ? `<div${accentTextStyle} class="text-xs font-mono font-bold uppercase tracking-wider">${escapeHtml(sec.badge)}</div>` : ''}
          <h2 class="text-2xl sm:text-3xl font-extrabold">${escapeHtml(sec.headline || 'Get Instant Access')}</h2>
          <p${mutedStyle} class="text-xs sm:text-sm">${escapeHtml(sec.subheadline || '')}</p>
          <form action="${primaryHref}" data-nova-lead-form="true" data-nova-site-slug="" data-nova-page-path="${escapeHtml(page.slug || '/')}" data-nova-next="${primaryHref}" class="space-y-3 pt-2 text-left">
            <div>
              <label${mutedStyle} class="block text-[11px] font-medium mb-1">${escapeHtml(sec.formNameLabel || 'Full Name')}</label>
              <input name="name" type="text" placeholder="Enter your name"${innerCardStyle} class="w-full p-3 rounded-xl border text-xs" required />
            </div>
            <div>
              <label${mutedStyle} class="block text-[11px] font-medium mb-1">${escapeHtml(sec.formEmailLabel || 'Work Email')}</label>
              <input name="email" type="email" placeholder="name@company.com"${innerCardStyle} class="w-full p-3 rounded-xl border text-xs" required />
            </div>
            <button type="submit"${btnStyle} class="w-full py-3.5 rounded-xl font-bold text-xs text-zinc-950 bg-amber-400 hover:opacity-90 transition-colors cursor-pointer${btnAnim}">
              ${escapeHtml(sec.primaryCtaText || 'Get Instant Access')}
            </button>
            <div data-nova-status class="hidden text-xs font-semibold text-emerald-500 pt-1"></div>
          </form>
        </div>
      </div>
    </section>`;

        case 'checkout_form': {
          const payProvider = sec.paymentProvider || 'internal';
          const paystackHref = escapeHtml(normalizeExportHref(sec.paystackUrl, primaryHref));
          const paypalHref = escapeHtml(normalizeExportHref(sec.paypalUrl, primaryHref));
          const destHref = escapeHtml(normalizeExportHref(sec.destinationUrl, primaryHref));
          const useExternalCheckout = payProvider !== 'internal';
          return `
    <!-- CHECKOUT FORM SECTION -->
    <section${secStyle} class="py-16 px-6 border-b${secAnim}">
      <div${surfaceCardStyle} class="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-8 border p-8 rounded-3xl">
        <div class="space-y-4">
          ${sec.imageUrl ? `<div style="border-color:${escapeHtml(borderHex)}" class="rounded-xl overflow-hidden border h-32"><img src="${escapeHtml(sec.imageUrl)}" alt="Checkout" class="w-full h-full object-cover" loading="lazy" /></div>` : ''}
          ${sec.badge ? `<div${accentTextStyle} class="text-[10px] font-mono font-bold uppercase">${escapeHtml(sec.badge)}</div>` : ''}
          <h2 class="text-2xl font-black">${escapeHtml(sec.headline || 'Complete Your Order')}</h2>
          <p${mutedStyle} class="text-xs">${escapeHtml(sec.subheadline || '')}</p>
          <div class="space-y-2.5 pt-2">
            ${(sec.items || [])
              .map(
                (item) => `
            <div${innerCardStyle} class="p-3.5 rounded-xl border flex justify-between items-center text-xs">
              <div>
                <div class="font-bold">${escapeHtml(item.title)}</div>
                <div${mutedStyle} class="text-[11px]">${escapeHtml(item.description)}</div>
              </div>
              <span${accentTextStyle} class="font-mono font-bold ml-2 tabular-nums">${escapeHtml(item.price || '$97')}</span>
            </div>`
              )
              .join('')}
          </div>
          ${sec.guaranteeText ? `<div class="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-500">${escapeHtml(sec.guaranteeText)}</div>` : ''}
        </div>
        <div${innerCardStyle} class="p-6 rounded-2xl border space-y-4 text-xs flex flex-col justify-center">
          ${
            useExternalCheckout
              ? `<div style="border-color:${escapeHtml(borderHex)}" class="font-bold pb-2 border-b">Express Secure Payment</div>
                 <p${mutedStyle} class="text-xs leading-relaxed">Proceed directly to our encrypted hosted checkout to complete your order and receive immediate onboarding access.</p>
                 ${
                   (payProvider === 'paystack' || payProvider === 'paystack_and_paypal') && sec.paystackUrl
                     ? `<a href="${paystackHref}" target="_blank" rel="noopener noreferrer" style="background-color:#00C3F7;color:#041E2B" class="block w-full py-3.5 rounded-xl font-extrabold text-xs text-center hover:opacity-90${btnAnim}">Pay Securely with Paystack</a>`
                     : ''
                 }
                 ${
                   (payProvider === 'paypal' || payProvider === 'paystack_and_paypal') && sec.paypalUrl
                     ? `<a href="${paypalHref}" target="_blank" rel="noopener noreferrer" style="background-color:#FFC439;color:#003087" class="block w-full py-3.5 rounded-xl font-extrabold text-xs text-center hover:opacity-90${btnAnim}">Checkout with PayPal</a>`
                     : ''
                 }
                 ${
                   payProvider === 'custom_url' && sec.destinationUrl
                     ? `<a href="${destHref}"${primaryTarget}${btnStyle} class="block w-full py-3.5 rounded-xl font-extrabold text-xs text-center hover:opacity-90${btnAnim}">${escapeHtml(sec.primaryCtaText || 'Proceed to Checkout')}</a>`
                     : ''
                 }`
              : `<form action="${primaryHref}" data-nova-lead-form="true" data-nova-site-slug="" data-nova-page-path="${escapeHtml(page.slug || '/checkout')}" data-nova-next="${primaryHref}" class="space-y-3 text-xs">
                  <div style="border-color:${escapeHtml(borderHex)}" class="font-bold pb-2 border-b">Order Registration & Reservation</div>
                  <input name="name" type="text" placeholder="Full Name"${innerCardStyle} class="w-full p-2.5 rounded-lg border" required />
                  <input name="email" type="email" placeholder="Billing Email"${innerCardStyle} class="w-full p-2.5 rounded-lg border" required />
                  <input name="company" type="text" placeholder="Company (Optional)"${innerCardStyle} class="w-full p-2.5 rounded-lg border" />
                  <button type="submit"${btnStyle} class="w-full py-3 rounded-xl font-bold text-xs text-zinc-950 bg-amber-400 hover:opacity-90 transition-colors cursor-pointer${btnAnim}">
                    ${escapeHtml(sec.primaryCtaText || 'Complete Order')}
                  </button>
                  <div data-nova-status class="hidden text-xs font-semibold text-emerald-500 pt-1"></div>
                </form>`
          }
        </div>
      </div>
    </section>`;
        }

        case 'webinar_registration':
          return `
    <!-- WEBINAR REGISTRATION SECTION -->
    <section id="webinar-register"${secStyle} class="py-16 px-6 border-b${secAnim}">
      <div class="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div class="lg:col-span-7 space-y-5 text-left">
          <div class="flex flex-wrap items-center gap-3 text-[11px] font-mono font-bold uppercase tracking-wider">
            ${sec.badge ? `<span${accentTextStyle}>${escapeHtml(sec.badge)}</span>` : ''}
            <span${mutedStyle}>· ${escapeHtml(sec.eventDateText || 'This Thursday')} · ${escapeHtml(sec.eventTimeText || '2:00 PM EST')}</span>
          </div>
          <h1 class="text-3xl sm:text-5xl font-black tracking-tight leading-[1.08]">${escapeHtml(sec.headline || `Live ${brandTitle} Training`)}</h1>
          <p${mutedStyle} class="text-base leading-relaxed max-w-2xl">${escapeHtml(sec.subheadline || '')}</p>
          <div${surfaceCardStyle} class="p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3">
            <div>
              <div class="text-xs font-bold">${escapeHtml(sec.presenterName || `${brandTitle} Strategy Team`)}</div>
              <div${mutedStyle} class="text-[11px]">${escapeHtml(sec.presenterTitle || 'Principal Host')}</div>
            </div>
            <span${accentTextStyle} class="text-[11px] font-mono font-bold">${escapeHtml(sec.durationText || '45 Min + Live Q&A')}</span>
          </div>
          <div class="space-y-2.5 pt-2">
            ${(sec.items || [])
              .map(
                (item, idx) => `
            <div${surfaceCardStyle} class="p-3.5 rounded-xl border flex gap-3">
              <span${accentTextStyle} class="font-mono text-[11px] font-bold tabular-nums">${escapeHtml(item.badge || `0${idx + 1}`)}</span>
              <div>
                <div class="text-xs font-bold">${escapeHtml(item.title)}</div>
                <p${mutedStyle} class="text-xs mt-0.5">${escapeHtml(item.description)}</p>
              </div>
            </div>`
              )
              .join('')}
          </div>
        </div>
        <div class="lg:col-span-5">
          <div${surfaceCardStyle} class="rounded-2xl border overflow-hidden shadow-2xl">
            ${sec.imageUrl ? `<img src="${escapeHtml(sec.imageUrl)}" alt="Webinar" class="w-full h-48 object-cover" loading="lazy" />` : ''}
            <form action="${primaryHref}" data-nova-lead-form="true" data-nova-site-slug="" data-nova-page-path="${escapeHtml(page.slug || '/')}" data-nova-next="${primaryHref}" class="p-6 space-y-3.5 text-left">
              <div class="text-sm font-extrabold">Reserve Your Live Broadcast Pass</div>
              <div>
                <label${mutedStyle} class="block text-[11px] font-semibold mb-1">${escapeHtml(sec.formNameLabel || 'Full Name')}</label>
                <input name="name" type="text" placeholder="Enter your full name"${innerCardStyle} class="w-full p-2.5 rounded-xl border text-xs" required />
              </div>
              <div>
                <label${mutedStyle} class="block text-[11px] font-semibold mb-1">${escapeHtml(sec.formEmailLabel || 'Work Email')}</label>
                <input name="email" type="email" placeholder="name@company.com"${innerCardStyle} class="w-full p-2.5 rounded-xl border text-xs" required />
              </div>
              <button type="submit"${btnStyle} class="w-full py-3.5 rounded-xl font-bold text-xs text-zinc-950 bg-amber-400 hover:opacity-90 cursor-pointer${btnAnim}">
                ${escapeHtml(sec.primaryCtaText || 'Reserve My Live Seat')}
              </button>
              <div data-nova-status class="hidden text-xs font-semibold text-emerald-500 pt-1"></div>
            </form>
          </div>
        </div>
      </div>
    </section>`;

        case 'webinar_confirmation': {
          const accessHref = escapeHtml(normalizeExportHref(sec.meetingAccessUrl || sec.destinationUrl, ''));
          return `
    <!-- WEBINAR CONFIRMATION SECTION -->
    <section${secStyle} class="py-16 px-6 border-b${secAnim}">
      <div${surfaceCardStyle} class="max-w-5xl mx-auto rounded-3xl border p-8 space-y-6">
        <div style="border-color:${escapeHtml(borderHex)}" class="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
          <span class="text-xs font-mono font-bold uppercase tracking-wider text-emerald-500">${escapeHtml(sec.badge || 'SEAT RESERVED')}</span>
          <span${mutedStyle} class="text-[11px] font-mono tabular-nums">${escapeHtml(sec.eventDateText || 'This Thursday')} · ${escapeHtml(sec.eventTimeText || '2:00 PM EST')}</span>
        </div>
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div class="lg:col-span-7 space-y-4 text-left">
            <h1 class="text-2xl sm:text-4xl font-black">${escapeHtml(sec.headline || 'You Are Registered')}</h1>
            <p${mutedStyle} class="text-sm leading-relaxed">${escapeHtml(sec.subheadline || '')}</p>
            <div class="flex flex-wrap items-center gap-3 pt-2">
              <button type="button" data-nova-ics-title="${escapeHtml(sec.headline || `${brandTitle} Live Training`)}" data-nova-ics-desc="${escapeHtml(sec.calendarNote || sec.subheadline || 'Live Session')}"${btnStyle} class="px-5 py-3 rounded-xl text-xs font-bold bg-amber-400 text-zinc-950 hover:opacity-90 cursor-pointer${btnAnim}">
                Download Calendar Invite (.ics)
              </button>
              ${accessHref && accessHref !== '#' ? `<a href="${accessHref}" target="_blank" rel="noopener noreferrer"${innerCardStyle} class="px-5 py-3 rounded-xl text-xs font-bold border hover:opacity-90">Open Broadcast Link</a>` : ''}
              <a href="${primaryHref}"${primaryTarget}${innerCardStyle} class="px-5 py-3 rounded-xl text-xs font-semibold border hover:opacity-90">${escapeHtml(sec.primaryCtaText || 'Next Step')}</a>
            </div>
          </div>
          ${sec.imageUrl ? `<div class="lg:col-span-5"><img src="${escapeHtml(sec.imageUrl)}" alt="Confirmation" class="w-full h-52 object-cover rounded-2xl border" loading="lazy" /></div>` : ''}
        </div>
        <div style="border-color:${escapeHtml(borderHex)}" class="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t text-left">
          ${(sec.items || [])
            .map(
              (item, idx) => `
          <div${innerCardStyle} class="p-4 rounded-xl border space-y-1">
            <div${accentTextStyle} class="text-[10px] font-mono font-bold uppercase">${escapeHtml(item.badge || `STEP 0${idx + 1}`)}</div>
            <div class="text-xs font-bold">${escapeHtml(item.title)}</div>
            <p${mutedStyle} class="text-xs leading-relaxed">${escapeHtml(item.description)}</p>
          </div>`
            )
            .join('')}
        </div>
      </div>
    </section>`;
        }

        case 'webinar_replay': {
          const embedInfo = resolveHtmlVideoEmbed(sec.videoUrl);
          const payProvider = sec.paymentProvider || 'internal';
          const paystackHref = escapeHtml(normalizeExportHref(sec.paystackUrl, primaryHref));
          const paypalHref = escapeHtml(normalizeExportHref(sec.paypalUrl, primaryHref));
          const destHref = escapeHtml(normalizeExportHref(sec.destinationUrl, primaryHref));
          const actionHref =
            payProvider === 'custom_url' && sec.destinationUrl ? destHref : primaryHref;
          const videoMarkup =
            embedInfo.kind === 'iframe'
              ? `<iframe src="${escapeHtml(embedInfo.src)}" title="Webinar Replay" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen class="w-full h-full border-0"></iframe>`
              : embedInfo.kind === 'video'
              ? `<video src="${escapeHtml(embedInfo.src)}" poster="${escapeHtml(sec.imageUrl || '')}" controls class="w-full h-full object-cover"></video>`
              : `<div class="w-full h-full relative flex items-center justify-center bg-slate-950">${sec.imageUrl ? `<img src="${escapeHtml(sec.imageUrl)}" alt="Replay" class="w-full h-full object-cover opacity-75" loading="lazy" />` : ''}<div class="absolute inset-0 flex items-center justify-center bg-slate-950/40"><a href="#product-offer"${btnStyle} class="px-6 py-3 rounded-xl font-bold text-xs text-zinc-950 bg-amber-400">Watch Training & Claim Offer</a></div></div>`;
          return `
    <!-- WEBINAR REPLAY SECTION -->
    <section${secStyle} class="py-16 px-6 border-b${secAnim}">
      <div class="max-w-6xl mx-auto space-y-6">
        <div class="space-y-2.5 ${alignWrapClass}">
          <div class="text-[11px] font-mono font-bold uppercase tracking-wider">
            <span${accentTextStyle}>${escapeHtml(sec.badge || 'ENCORE REPLAY')}</span>
            ${sec.replayExpiresText ? `<span${mutedStyle}> · ${escapeHtml(sec.replayExpiresText)}</span>` : ''}
          </div>
          <h1 class="text-3xl sm:text-5xl font-black">${escapeHtml(sec.headline || 'Encore Replay Briefing')}</h1>
          <p${mutedStyle} class="text-sm max-w-2xl ${subMarginClass}">${escapeHtml(sec.subheadline || '')}</p>
        </div>
        <div${surfaceCardStyle} class="rounded-2xl border overflow-hidden shadow-2xl">
          <div class="aspect-video w-full bg-black">${videoMarkup}</div>
          <div style="border-color:${escapeHtml(borderHex)}" class="p-4 sm:p-5 border-t flex flex-wrap items-center justify-between gap-3">
            <div class="text-left">
              <div class="text-xs font-bold">${escapeHtml(sec.visualTag || 'Session Action Offer')}</div>
              <div${mutedStyle} class="text-[11px]">${escapeHtml(sec.guaranteeText || '')}</div>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              ${(payProvider === 'paystack' || payProvider === 'paystack_and_paypal') && sec.paystackUrl ? `<a href="${paystackHref}" target="_blank" rel="noopener noreferrer" style="background-color:#00C3F7;color:#041E2B" class="px-4 py-2.5 rounded-xl text-xs font-extrabold">Pay with Paystack</a>` : ''}
              ${(payProvider === 'paypal' || payProvider === 'paystack_and_paypal') && sec.paypalUrl ? `<a href="${paypalHref}" target="_blank" rel="noopener noreferrer" style="background-color:#FFC439;color:#003087" class="px-4 py-2.5 rounded-xl text-xs font-extrabold">Pay with PayPal</a>` : ''}
              ${payProvider !== 'paystack' && payProvider !== 'paypal' && payProvider !== 'paystack_and_paypal' ? `<a href="${actionHref}"${primaryTarget}${btnStyle} class="px-5 py-2.5 rounded-xl text-xs font-bold bg-amber-400 text-zinc-950${btnAnim}">${escapeHtml(sec.primaryCtaText || 'Claim Offer')}</a>` : ''}
            </div>
          </div>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-left">
          ${(sec.items || [])
            .map(
              (item, idx) => `
          <div${surfaceCardStyle} class="p-4 rounded-xl border space-y-1">
            <div${accentTextStyle} class="text-[11px] font-mono font-bold tabular-nums">${escapeHtml(item.badge || `${idx * 12}:00`)}</div>
            <div class="text-xs font-bold">${escapeHtml(item.title)}</div>
            <p${mutedStyle} class="text-[11px] leading-relaxed">${escapeHtml(item.description)}</p>
          </div>`
            )
            .join('')}
        </div>
      </div>
    </section>`;
        }

        case 'product_offer': {
          const payProvider = sec.paymentProvider || 'internal';
          const paystackHref = escapeHtml(normalizeExportHref(sec.paystackUrl, primaryHref));
          const paypalHref = escapeHtml(normalizeExportHref(sec.paypalUrl, primaryHref));
          const destHref = escapeHtml(normalizeExportHref(sec.destinationUrl, primaryHref));
          return `
    <!-- PRODUCT OFFER STACK SECTION -->
    <section id="product-offer"${secStyle} class="py-16 px-6 border-b${secAnim}">
      <div${surfaceCardStyle} class="max-w-6xl mx-auto rounded-3xl border p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start text-left">
        <div class="lg:col-span-7 space-y-4">
          ${sec.badge ? `<div${accentTextStyle} class="text-[11px] font-mono font-bold uppercase tracking-wider">${escapeHtml(sec.badge)}</div>` : ''}
          <h2 class="text-2xl sm:text-4xl font-black">${escapeHtml(sec.headline || 'Complete Product Offer')}</h2>
          <p${mutedStyle} class="text-sm leading-relaxed">${escapeHtml(sec.subheadline || '')}</p>
          <div class="space-y-2.5 pt-2">
            ${(sec.items || [])
              .map(
                (item) => `
            <div${innerCardStyle} class="p-4 rounded-xl border flex items-start justify-between gap-3">
              <div>
                <div class="text-xs font-bold">${escapeHtml(item.title)}</div>
                <div${mutedStyle} class="text-[11px] mt-0.5">${escapeHtml(item.description)}</div>
              </div>
              <span${accentTextStyle} class="text-xs font-mono font-bold tabular-nums shrink-0">${escapeHtml(item.price || 'Included')}</span>
            </div>`
              )
              .join('')}
          </div>
        </div>
        <div class="lg:col-span-5">
          <div${innerCardStyle} style="border-color:${escapeHtml(accentHex)};background-color:${escapeHtml(innerBoxHex)};color:${escapeHtml(textHex)}" class="rounded-2xl border p-6 space-y-4 shadow-xl">
            ${sec.imageUrl ? `<img src="${escapeHtml(sec.imageUrl)}" alt="Offer Bundle" class="w-full h-40 object-cover rounded-xl border" loading="lazy" />` : ''}
            ${sec.compareAtPrice ? `<div${mutedStyle} class="text-xs font-mono line-through tabular-nums">${escapeHtml(sec.compareAtPrice)}</div>` : ''}
            <div class="space-y-2.5">
              ${payProvider === 'internal' ? `<a href="${primaryHref}"${primaryTarget}${btnStyle} class="block w-full py-3.5 rounded-xl font-bold text-xs text-center bg-amber-400 text-zinc-950${btnAnim}">${escapeHtml(sec.primaryCtaText || 'Get Instant Access')}</a>` : ''}
              ${(payProvider === 'paystack' || payProvider === 'paystack_and_paypal') ? `<a href="${paystackHref}" target="_blank" rel="noopener noreferrer" style="background-color:#00C3F7;color:#041E2B" class="block w-full py-3.5 rounded-xl font-extrabold text-xs text-center">Pay with Paystack</a>` : ''}
              ${(payProvider === 'paypal' || payProvider === 'paystack_and_paypal') ? `<a href="${paypalHref}" target="_blank" rel="noopener noreferrer" style="background-color:#FFC439;color:#003087" class="block w-full py-3.5 rounded-xl font-extrabold text-xs text-center">Checkout with PayPal</a>` : ''}
              ${payProvider === 'custom_url' ? `<a href="${destHref}" target="_blank" rel="noopener noreferrer"${btnStyle} class="block w-full py-3.5 rounded-xl font-extrabold text-xs text-center bg-amber-400 text-zinc-950">${escapeHtml(sec.primaryCtaText || 'Get Instant Access')}</a>` : ''}
            </div>
            ${sec.guaranteeText ? `<div class="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-500">${escapeHtml(sec.guaranteeText)}</div>` : ''}
          </div>
        </div>
      </div>
    </section>`;
        }

        case 'upsell_offer':
          return `
    <!-- UPSELL OFFER SECTION -->
    <section${secStyle} class="py-16 px-6 border-b ${alignWrapClass}${secAnim}">
      <div${surfaceCardStyle} class="max-w-2xl mx-auto border p-8 sm:p-10 rounded-3xl space-y-6">
        ${sec.imageUrl ? `<div style="border-color:${escapeHtml(borderHex)}" class="rounded-2xl overflow-hidden border h-44"><img src="${escapeHtml(sec.imageUrl)}" alt="Upgrade Preview" class="w-full h-full object-cover" loading="lazy" /></div>` : ''}
        ${sec.badge ? `<div${accentTextStyle} class="text-xs font-mono font-bold uppercase">${escapeHtml(sec.badge)}</div>` : ''}
        <h2 class="text-2xl sm:text-4xl font-black">${escapeHtml(sec.headline || 'Special Upgrade Offer')}</h2>
        <p${mutedStyle} class="text-sm max-w-lg ${subMarginClass}">${escapeHtml(sec.subheadline || '')}</p>
        <div class="space-y-2.5 text-left">
          ${(sec.items || [])
            .map(
              (item) => `
          <div${innerCardStyle} class="p-4 rounded-xl border">
            <div class="font-bold text-xs">${escapeHtml(item.title)}</div>
            <div${mutedStyle} class="text-xs mt-1">${escapeHtml(item.description)}</div>
          </div>`
            )
            .join('')}
        </div>
        <div class="space-y-3 pt-2">
          <a href="${primaryHref}"${primaryTarget}${btnStyle} class="block w-full py-3.5 rounded-xl font-bold text-xs text-zinc-950 bg-amber-400 hover:opacity-90 text-center${btnAnim}">
            ${escapeHtml(sec.primaryCtaText || 'Yes! Upgrade My Order')}
          </a>
          ${sec.secondaryCtaText ? `<a href="${escapeHtml(normalizeExportHref(sec.secondaryCtaHref, nextUrl))}"${secondaryTarget}${mutedStyle} class="block text-xs hover:opacity-80 underline text-center">${escapeHtml(sec.secondaryCtaText)}</a>` : ''}
        </div>
      </div>
    </section>`;

        case 'showcase': {
          const headingCls = getSectionHeadingSizeClass(sec.headingSize);
          return `
    <!-- SHOWCASE SECTION -->
    <section id="showcase"${secStyle} class="py-20 px-6 border-b${secAnim}">
      <div class="max-w-6xl mx-auto">
        <div class="space-y-3 mb-12 ${alignWrapClass}">
          ${sec.badge ? `<span${accentTextStyle} class="text-xs font-mono font-bold uppercase tracking-widest">${escapeHtml(sec.badge)}</span>` : ''}
          <h2 class="${headingCls} font-extrabold">${escapeHtml(sec.headline || 'Showcase & Blueprint')}</h2>
          <p${mutedStyle} class="text-sm max-w-xl ${subMarginClass}">${escapeHtml(sec.subheadline || '')}</p>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-8 items-center text-left">
          ${sec.imageUrl ? `<div style="border-color:${escapeHtml(borderHex)}" class="rounded-2xl overflow-hidden border shadow-xl"><img src="${escapeHtml(sec.imageUrl)}" alt="Showcase" class="w-full h-80 object-cover" loading="lazy" /></div>` : ''}
          <div class="space-y-4">
            ${(sec.items || [])
              .map(
                (item, idx) => `
            <div${surfaceCardStyle} class="p-4 rounded-xl border flex gap-3.5">
              <div${accentTextStyle} class="font-mono text-xs font-bold tabular-nums pt-0.5">${String(idx + 1).padStart(2, '0')}</div>
              <div>
                <h3 class="text-sm font-bold mb-1">${escapeHtml(item.title)}</h3>
                <p${mutedStyle} class="text-xs leading-relaxed">${escapeHtml(item.description)}</p>
              </div>
            </div>`
              )
              .join('')}
          </div>
        </div>
      </div>
    </section>`;
        }

        case 'amenities': {
          const headingCls = getSectionHeadingSizeClass(sec.headingSize);
          return `
    <!-- FEATURE BENTO GRID -->
    <section id="features"${secStyle} class="py-20 px-6 border-b${secAnim}">
      <div class="max-w-6xl mx-auto">
        <div class="space-y-3 mb-12 ${alignWrapClass}">
          ${sec.badge ? `<span${accentTextStyle} class="text-xs font-mono font-bold uppercase tracking-widest">${escapeHtml(sec.badge)}</span>` : ''}
          <h2 class="${headingCls} font-extrabold">${escapeHtml(sec.headline || 'Core Capabilities')}</h2>
          <p${mutedStyle} class="text-sm max-w-xl ${subMarginClass}">${escapeHtml(sec.subheadline || '')}</p>
        </div>
        ${sec.imageUrl ? `<div style="border-color:${escapeHtml(borderHex)}" class="mb-8 rounded-2xl overflow-hidden border max-h-72"><img src="${escapeHtml(sec.imageUrl)}" alt="Brand Visual" class="w-full h-64 object-cover" loading="lazy" /></div>` : ''}
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-left">
          ${(sec.items || [])
            .map(
              (item) => `
          <div${surfaceCardStyle} class="p-5 rounded-2xl border space-y-2">
            ${item.badge ? `<div${accentTextStyle} class="text-[10px] font-mono font-bold uppercase">${escapeHtml(item.badge)}</div>` : ''}
            <h3 class="text-sm font-bold">${escapeHtml(item.title)}</h3>
            <p${mutedStyle} class="text-xs leading-relaxed">${escapeHtml(item.description)}</p>
          </div>`
            )
            .join('')}
        </div>
      </div>
    </section>`;
        }

        case 'testimonials': {
          const headingCls = getSectionHeadingSizeClass(sec.headingSize);
          return `
    <!-- TESTIMONIALS SECTION -->
    <section id="testimonials"${secStyle} class="py-20 px-6 border-b${secAnim}">
      <div class="max-w-5xl mx-auto">
        <div class="space-y-3 mb-12 ${alignWrapClass}">
          ${sec.badge ? `<span${accentTextStyle} class="text-xs font-mono font-bold uppercase tracking-widest">${escapeHtml(sec.badge)}</span>` : ''}
          <h2 class="${headingCls} font-extrabold">${escapeHtml(sec.headline || 'Client Proof')}</h2>
          <p${mutedStyle} class="text-sm max-w-xl ${subMarginClass}">${escapeHtml(sec.subheadline || '')}</p>
        </div>
        <div class="grid grid-cols-1 ${sec.imageUrl ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-6 text-left">
          ${sec.imageUrl ? `<div style="border-color:${escapeHtml(borderHex)}" class="rounded-2xl overflow-hidden border"><img src="${escapeHtml(sec.imageUrl)}" alt="Client Story" class="w-full h-full object-cover min-h-[220px]" loading="lazy" /></div>` : ''}
          ${(sec.items || [])
            .map(
              (item) => `
          <div${surfaceCardStyle} class="p-6 rounded-2xl border flex flex-col justify-between space-y-4">
            <div class="space-y-3">
              <div${accentTextStyle} class="flex text-xs">★★★★★</div>
              <p class="text-sm leading-relaxed">${escapeHtml(item.description)}</p>
            </div>
            <div style="border-color:${escapeHtml(borderHex)}" class="pt-3 border-t">
              <div class="text-xs font-bold">${escapeHtml(item.title)}</div>
              ${item.badge ? `<div${mutedStyle} class="text-[11px]">${escapeHtml(item.badge)}</div>` : ''}
            </div>
          </div>`
            )
            .join('')}
        </div>
      </div>
    </section>`;
        }

        case 'faq': {
          const headingCls = getSectionHeadingSizeClass(sec.headingSize);
          return `
    <!-- FAQ ACCORDION SECTION -->
    <section id="faq"${secStyle} class="py-20 px-6 border-b${secAnim}">
      <div class="max-w-4xl mx-auto">
        <div class="space-y-3 mb-12 ${alignWrapClass}">
          ${sec.badge ? `<span${accentTextStyle} class="text-xs font-mono font-bold uppercase tracking-widest">${escapeHtml(sec.badge)}</span>` : ''}
          <h2 class="${headingCls} font-extrabold">${escapeHtml(sec.headline || 'Frequently Asked Questions')}</h2>
          <p${mutedStyle} class="text-sm max-w-xl ${subMarginClass}">${escapeHtml(sec.subheadline || '')}</p>
        </div>
        <div class="space-y-3 text-left">
          ${(sec.items || [])
            .map(
              (item, idx) => `
          <details${surfaceCardStyle} class="p-4 rounded-xl border group" ${idx === 0 ? 'open' : ''}>
            <summary class="flex justify-between items-center text-xs sm:text-sm font-bold cursor-pointer select-none">
              <span>${escapeHtml(item.title)}</span>
              <span class="group-open:rotate-180 transition-transform ml-3">▼</span>
            </summary>
            <p${mutedStyle} style="border-color:${escapeHtml(borderHex)};color:${escapeHtml(mutedHex)}" class="text-xs mt-3 pt-3 border-t leading-relaxed">${escapeHtml(item.description)}</p>
          </details>`
            )
            .join('')}
        </div>
      </div>
    </section>`;
        }

        case 'cta': {
          const headingCls = getHeroHeadingSizeClass(sec.headingSize);
          return `
    <!-- CTA BANNER -->
    <section${secStyle} class="py-20 px-6 ${alignWrapClass}${secAnim}">
      <div style="background-color:${escapeHtml(sec.bgImageUrl ? 'rgba(11,15,26,0.78)' : surfaceHex)};border-color:${escapeHtml(accentHex)}" class="max-w-5xl mx-auto p-10 sm:p-14 rounded-3xl backdrop-blur border space-y-6">
        ${sec.badge ? `<div${accentTextStyle} class="text-xs font-mono font-bold uppercase tracking-widest">${escapeHtml(sec.badge)}</div>` : ''}
        <h2 class="${headingCls} font-black tracking-tight">${escapeHtml(sec.headline || 'Ready to Launch?')}</h2>
        <p${mutedStyle} class="text-sm sm:text-base max-w-xl ${subMarginClass}">${escapeHtml(sec.subheadline || '')}</p>
        <div class="pt-2">
          <a href="${primaryHref}"${primaryTarget}${btnStyle} class="inline-block px-8 py-4 rounded-xl text-sm font-bold text-zinc-950 bg-amber-400 hover:opacity-90 shadow-xl transition-all${btnAnim}">
            ${escapeHtml(sec.primaryCtaText || 'Get Started Today')}
          </a>
        </div>
      </div>
    </section>`;
        }

        case 'footer': {
          const footerLinks =
            sec.footerLinks && sec.footerLinks.length > 0
              ? sec.footerLinks
              : ['Privacy Policy', 'Terms of Service', 'Support'];
          return `
    <!-- FOOTER -->
    <footer${secStyle} class="p-8 border-t text-center text-xs space-y-2">
      <p${mutedStyle}>${escapeHtml(sec.headline || `${brandTitle} © ${new Date().getFullYear()}. All Rights Reserved.`)}</p>
      <div${mutedStyle} class="flex items-center justify-center gap-4 text-[11px]">
        ${footerLinks.map((l) => `<a href="#" class="hover:underline">${escapeHtml(l)}</a>`).join('<span>•</span>')}
      </div>
    </footer>`;
        }

        default:
          return `
    <!-- SECTION ${escapeHtml(sec.id)} -->
    <section${secStyle} class="py-12 px-6 max-w-5xl mx-auto border-b${secAnim}">
      <h2 class="text-2xl font-bold mb-2">${escapeHtml(sec.headline || sec.name)}</h2>
      <p${mutedStyle} class="text-sm">${escapeHtml(sec.subheadline || '')}</p>
    </section>`;
      }
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en" class="scroll-smooth">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(seoTitle)}</title>
  <meta name="description" content="${escapeHtml(seoDesc)}">
  <meta property="og:title" content="${escapeHtml(seoTitle)}">
  <meta property="og:description" content="${escapeHtml(seoDesc)}">
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;700&family=Manrope:wght@400;600;800&family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800;900&family=Space+Grotesk:wght@500;700&display=swap" rel="stylesheet">
  ${analyticsSnippet}
  <style>
    body {
      font-family: ${pageFont};
      background-color: ${escapeHtml(pageBg)};
      color: ${escapeHtml(pageText)};
    }
    @keyframes paFadeIn { from { opacity: 0; } to { opacity: 1; } }
    @keyframes paFadeUp { from { opacity: 0; transform: translateY(28px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes paFadeDown { from { opacity: 0; transform: translateY(-28px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes paSlideLeft { from { opacity: 0; transform: translateX(36px); } to { opacity: 1; transform: translateX(0); } }
    @keyframes paSlideRight { from { opacity: 0; transform: translateX(-36px); } to { opacity: 1; transform: translateX(0); } }
    @keyframes paZoomIn { from { opacity: 0; transform: scale(0.94); } to { opacity: 1; transform: scale(1); } }
    @keyframes paFloatSubtle { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
    @keyframes paBtnPulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.03); } }
    .pa-anim-fade-in { animation: paFadeIn 650ms cubic-bezier(0.16, 1, 0.3, 1) both; }
    .pa-anim-fade-up { animation: paFadeUp 650ms cubic-bezier(0.16, 1, 0.3, 1) both; }
    .pa-anim-fade-down { animation: paFadeDown 650ms cubic-bezier(0.16, 1, 0.3, 1) both; }
    .pa-anim-slide-left { animation: paSlideLeft 650ms cubic-bezier(0.16, 1, 0.3, 1) both; }
    .pa-anim-slide-right { animation: paSlideRight 650ms cubic-bezier(0.16, 1, 0.3, 1) both; }
    .pa-anim-zoom-in { animation: paZoomIn 650ms cubic-bezier(0.16, 1, 0.3, 1) both; }
    .pa-anim-float-subtle { animation: paFloatSubtle 4.5s ease-in-out infinite; }
    .pa-btn-lift { transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1), opacity 180ms ease; }
    .pa-btn-lift:hover { transform: translateY(-3px); }
    .pa-btn-scale { transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1), opacity 180ms ease; }
    .pa-btn-scale:hover { transform: scale(1.045); }
    .pa-btn-glow { transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 200ms ease, opacity 180ms ease; }
    .pa-btn-glow:hover { transform: translateY(-2px); box-shadow: 0 0 22px rgba(251, 191, 36, 0.45); }
    .pa-btn-pulse { animation: paBtnPulse 2.4s ease-in-out infinite; }
    @media (prefers-reduced-motion: reduce) {
      [class*="pa-anim-"], .pa-btn-pulse { animation: none !important; transform: none !important; }
    }
  </style>
</head>
<body class="min-h-screen antialiased">
${sectionsHtml}
<script>
(function(){
  var forms = document.querySelectorAll('form[data-nova-lead-form="true"]');
  forms.forEach(function(form){
    form.addEventListener('submit', function(e){
      var slug = form.getAttribute('data-nova-site-slug') || '';
      if (!slug) return;
      e.preventDefault();
      var nameInput = form.querySelector('input[name="name"]');
      var emailInput = form.querySelector('input[name="email"]');
      var companyInput = form.querySelector('input[name="company"]');
      var btn = form.querySelector('button[type="submit"]');
      var statusEl = form.querySelector('[data-nova-status]');
      var nextHref = form.getAttribute('data-nova-next') || form.getAttribute('action') || '';
      if (btn) btn.disabled = true;
      fetch('/api/domains/public/lead', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteSlug: slug,
          pagePath: form.getAttribute('data-nova-page-path') || '/',
          name: nameInput ? nameInput.value : 'Visitor',
          email: emailInput ? emailInput.value : '',
          company: companyInput ? companyInput.value : undefined
        })
      }).then(function(r){ return r.json(); }).then(function(data){
        if (statusEl) {
          statusEl.textContent = data && data.success ? 'Confirmed! Redirecting...' : (data.error || 'Submitted.');
          statusEl.classList.remove('hidden');
        }
        if (nextHref && nextHref !== '#') {
          setTimeout(function(){ window.location.href = nextHref; }, 450);
        }
      }).catch(function(){
        if (nextHref && nextHref !== '#') window.location.href = nextHref;
      }).finally(function(){
        if (btn) btn.disabled = false;
      });
    });
  });

  var icsBtns = document.querySelectorAll('button[data-nova-ics-title]');
  icsBtns.forEach(function(btn){
    btn.addEventListener('click', function(){
      var title = btn.getAttribute('data-nova-ics-title') || 'Live Training';
      var desc = btn.getAttribute('data-nova-ics-desc') || 'Live Broadcast';
      var start = new Date(Date.now() + 48 * 3600 * 1000);
      var end = new Date(start.getTime() + 45 * 60 * 1000);
      var fmt = function(d){ return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z'); };
      var ics = [
        'BEGIN:VCALENDAR','VERSION:2.0','BEGIN:VEVENT',
        'DTSTART:' + fmt(start), 'DTEND:' + fmt(end),
        'SUMMARY:' + title, 'DESCRIPTION:' + desc,
        'END:VEVENT','END:VCALENDAR'
      ].join('\\r\\n');
      var blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'webinar-session-invite.ics';
      a.click();
      URL.revokeObjectURL(url);
    });
  });
})();
</script>
</body>
</html>`;
}

function escapeHtml(str: string): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
