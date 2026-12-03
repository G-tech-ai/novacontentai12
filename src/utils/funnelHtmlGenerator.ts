import type { FunnelBundle, FunnelPageLayoutVariant, LandingPageConfig, ThankYouPageConfig } from '../types/funnel';
import type { PublishedSitePagePayload } from '../services/domainService';

function escapeHtml(raw?: string | number | null): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getLayoutThemeTokens(layout: FunnelPageLayoutVariant, accent: string) {
  switch (layout) {
    case 'saas_spotlight':
      return {
        bodyBg: '#FFFFFF',
        bodyText: '#0F172A',
        heroBg: '#09090B',
        heroText: '#FFFFFF',
        heroMuted: '#A1A1AA',
        formBg: '#FFFFFF',
        formText: '#0F172A',
        formBorder: '#E2E8F0',
        bandBg: '#F8FAFC',
        accent
      };
    case 'vip_luxury_concierge':
      return {
        bodyBg: '#FAF7F2',
        bodyText: '#1C1917',
        heroBg: '#FAF7F2',
        heroText: '#1C1917',
        heroMuted: '#57534E',
        formBg: '#111827',
        formText: '#FFFFFF',
        formBorder: '#27272A',
        bandBg: '#F3EFE6',
        accent
      };
    case 'workshop_minimal':
      return {
        bodyBg: '#F1F5F9',
        bodyText: '#0F172A',
        heroBg: '#0F172A',
        heroText: '#FFFFFF',
        heroMuted: '#CBD5E1',
        formBg: '#FFFFFF',
        formText: '#0F172A',
        formBorder: '#0F172A',
        bandBg: '#E2E8F0',
        accent
      };
    case 'diagnostic_scorecard':
      return {
        bodyBg: '#F8FAFC',
        bodyText: '#0F172A',
        heroBg: '#F8FAFC',
        heroText: '#0F172A',
        heroMuted: '#475569',
        formBg: '#FFFFFF',
        formText: '#0F172A',
        formBorder: '#0F172A',
        bandBg: '#F1F5F9',
        accent
      };
    case 'split_hero_form':
    default:
      return {
        bodyBg: '#FFFFFF',
        bodyText: '#0F172A',
        heroBg: '#FFFFFF',
        heroText: '#0F172A',
        heroMuted: '#475569',
        formBg: '#FFFFFF',
        formText: '#0F172A',
        formBorder: '#E2E8F0',
        bandBg: '#F8FAFC',
        accent
      };
  }
}

function buildLandingPageHtml(bundle: FunnelBundle): string {
  const { funnel, landingPage, leadMagnet, leadForm } = bundle;
  const lp = landingPage.config as LandingPageConfig;
  const layout: FunnelPageLayoutVariant = lp.layoutVariant || 'split_hero_form';
  const accent = funnel.brandColors?.primary || '#4F46E5';
  const t = getLayoutThemeTokens(layout, accent);

  const subdomainSlug = funnel.subdomainSlug || funnel.slug;

  const fieldsHtml = (leadForm.fields || [])
    .map((fld) => {
      const reqAttr = fld.required ? 'required' : '';
      const labelHtml = `<label class="nc-label" for="fld_${escapeHtml(fld.name)}">${escapeHtml(fld.label)}${
        fld.required ? ' <span style="color:#E11D48">*</span>' : ''
      }</label>`;

      if (fld.type === 'textarea') {
        return `<div class="nc-field">${labelHtml}<textarea id="fld_${escapeHtml(fld.name)}" name="${escapeHtml(
          fld.name
        )}" rows="3" placeholder="${escapeHtml(fld.placeholder || '')}" class="nc-input" ${reqAttr}></textarea></div>`;
      }
      if (fld.type === 'select') {
        const opts = (fld.options || [])
          .map((opt) => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`)
          .join('');
        return `<div class="nc-field">${labelHtml}<select id="fld_${escapeHtml(fld.name)}" name="${escapeHtml(
          fld.name
        )}" class="nc-input" ${reqAttr}><option value="">Select an option...</option>${opts}</select></div>`;
      }
      return `<div class="nc-field">${labelHtml}<input id="fld_${escapeHtml(fld.name)}" type="${escapeHtml(
        fld.type
      )}" name="${escapeHtml(fld.name)}" placeholder="${escapeHtml(
        fld.placeholder || ''
      )}" class="nc-input" ${reqAttr} /></div>`;
    })
    .join('\n');

  const benefitsHtml = (lp.bulletBenefits || [])
    .map(
      (b, idx) => `
      <li class="nc-benefit">
        <span class="nc-check">${layout === 'diagnostic_scorecard' ? idx + 1 : '&#10003;'}</span>
        <span>${escapeHtml(b)}</span>
      </li>`
    )
    .join('\n');

  const pillarsHtml =
    layout === 'diagnostic_scorecard' || layout === 'saas_spotlight'
      ? `<div class="nc-pillars">${(lp.bulletBenefits || [])
          .slice(0, 3)
          .map(
            (b, i) => `
          <div class="nc-pillar-card">
            <div class="nc-pillar-idx">0${i + 1}</div>
            <div class="nc-pillar-text">${escapeHtml(b)}</div>
          </div>`
          )
          .join('')}</div>`
      : '';

  const painPointsHtml = (lp.painPoints || [])
    .map(
      (p, idx) => `
      <li class="nc-pain-item">
        <span class="nc-pain-idx">0${idx + 1}</span>
        <span>${escapeHtml(p)}</span>
      </li>`
    )
    .join('\n');

  const faqHtml = (lp.faqItems || [])
    .map(
      (faq) => `
      <div class="nc-faq-item">
        <div class="nc-faq-q">${escapeHtml(faq.question)}</div>
        <p class="nc-faq-a">${escapeHtml(faq.answer)}</p>
      </div>`
    )
    .join('\n');

  const formCardHtml = `
    <div class="nc-form-card">
      <h2 class="nc-form-title">${escapeHtml(leadForm.title)}</h2>
      ${leadForm.subtitle ? `<p class="nc-form-sub">${escapeHtml(leadForm.subtitle)}</p>` : ''}
      <div id="nc-form-error" class="nc-error" style="display:none"></div>
      <form id="nc-funnel-form" class="nc-form">
        ${fieldsHtml}
        ${
          leadForm.requireConsent
            ? `<label class="nc-consent"><input type="checkbox" id="nc-consent" checked /> <span>${escapeHtml(
                leadForm.consentLabel || 'Yes, send me this resource and updates.'
              )}</span></label>`
            : ''
        }
        <button type="submit" id="nc-submit-btn" class="nc-submit">
          ${escapeHtml(leadForm.submitButtonText || lp.heroCtaText)} &rarr;
        </button>
        ${
          leadForm.privacyNote
            ? `<div class="nc-privacy">${escapeHtml(leadForm.privacyNote)}</div>`
            : ''
        }
      </form>
    </div>`;

  const mainHeroSection =
    layout === 'saas_spotlight' || layout === 'workshop_minimal'
      ? `
        <section class="nc-band-hero">
          <div class="nc-wrap nc-hero-center">
            <span class="nc-badge">${escapeHtml(lp.badgeText)}</span>
            <h1 class="nc-h1">${escapeHtml(lp.headline)}</h1>
            <p class="nc-sub">${escapeHtml(lp.subheadline)}</p>
          </div>
        </section>
        <section class="nc-wrap nc-sec">
          ${pillarsHtml}
          <div class="nc-grid-split" style="margin-top:32px">
            <div>
              <div class="nc-eyebrow">INSIDE ${escapeHtml(leadMagnet.title.toUpperCase())}</div>
              <ul class="nc-benefits">${benefitsHtml}</ul>
            </div>
            <div>${formCardHtml}</div>
          </div>
        </section>`
      : `
        <section class="nc-wrap nc-sec">
          ${
            layout === 'diagnostic_scorecard'
              ? `<div style="margin-bottom:32px">
                  <span class="nc-badge">${escapeHtml(lp.badgeText)}</span>
                  <h1 class="nc-h1" style="margin-top:14px">${escapeHtml(lp.headline)}</h1>
                  <p class="nc-sub" style="margin-top:12px">${escapeHtml(lp.subheadline)}</p>
                  <div style="margin-top:24px">${pillarsHtml}</div>
                </div>`
              : ''
          }
          <div class="nc-grid-split">
            <div>
              ${
                layout !== 'diagnostic_scorecard'
                  ? `<span class="nc-badge">${escapeHtml(lp.badgeText)}</span>
                     <h1 class="nc-h1" style="margin-top:14px">${escapeHtml(lp.headline)}</h1>
                     <p class="nc-sub" style="margin-top:14px">${escapeHtml(lp.subheadline)}</p>`
                  : ''
              }
              <div class="nc-eyebrow" style="margin-top:24px">WHAT YOU WILL UNLOCK INSIDE ${escapeHtml(
                leadMagnet.title.toUpperCase()
              )}</div>
              <ul class="nc-benefits">${benefitsHtml}</ul>
              ${
                lp.testimonialQuote
                  ? `<blockquote class="nc-quote">${escapeHtml(lp.testimonialQuote)}${
                      lp.testimonialAuthor
                        ? `<footer>— ${escapeHtml(lp.testimonialAuthor)}</footer>`
                        : ''
                    }</blockquote>`
                  : ''
              }
            </div>
            <div>${formCardHtml}</div>
          </div>
        </section>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(lp.headline)} | ${escapeHtml(funnel.businessName)}</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif; background: ${t.bodyBg}; color: ${t.bodyText}; line-height: 1.5; }
    .nc-wrap { max-width: 1120px; margin: 0 auto; padding: 0 24px; }
    .nc-header { border-bottom: 1px solid rgba(15,23,42,0.08); padding: 16px 0; background: ${t.heroBg}; color: ${t.heroText}; }
    .nc-header-inner { display: flex; align-items: center; justify-content: space-between; font-weight: 800; font-size: 16px; }
    .nc-band-hero { background: ${t.heroBg}; color: ${t.heroText}; padding: 56px 0; border-top: 4px solid ${t.accent}; }
    .nc-hero-center { text-align: center; max-width: 820px; }
    .nc-sec { padding: 48px 24px; }
    .nc-badge { display: inline-block; background: ${t.accent}; color: #FFFFFF; font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; padding: 6px 12px; border-radius: 6px; }
    .nc-h1 { font-size: clamp(28px, 4vw, 44px); font-weight: 900; letter-spacing: -0.02em; line-height: 1.1; margin: 16px 0 0; }
    .nc-sub { font-size: 17px; color: ${t.heroMuted}; line-height: 1.6; margin: 14px 0 0; }
    .nc-grid-split { display: grid; grid-template-columns: 1.15fr 0.85fr; gap: 40px; align-items: start; }
    @media (max-width: 860px) { .nc-grid-split { grid-template-columns: 1fr; } }
    .nc-pillars { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
    @media (max-width: 720px) { .nc-pillars { grid-template-columns: 1fr; } }
    .nc-pillar-card { background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 12px; padding: 18px; color: #0F172A; }
    .nc-pillar-idx { font-family: monospace; font-size: 11px; font-weight: 800; color: ${t.accent}; margin-bottom: 6px; }
    .nc-pillar-text { font-size: 14px; font-weight: 700; }
    .nc-eyebrow { font-size: 11px; font-weight: 800; letter-spacing: 0.08em; color: #64748B; margin-bottom: 12px; }
    .nc-benefits { list-style: none; padding: 0; margin: 0; display: grid; gap: 12px; }
    .nc-benefit { display: flex; align-items: flex-start; gap: 10px; font-size: 15px; font-weight: 500; }
    .nc-check { width: 20px; height: 20px; border-radius: 6px; background: ${t.accent}; color: #FFFFFF; display: inline-flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 800; flex-shrink: 0; margin-top: 2px; }
    .nc-quote { margin: 24px 0 0; padding: 18px; background: rgba(255,255,255,0.85); border: 1px solid rgba(15,23,42,0.1); border-radius: 12px; font-style: italic; font-size: 14px; color: #334155; }
    .nc-quote footer { margin-top: 8px; font-style: normal; font-weight: 700; font-size: 12px; color: #64748B; }
    .nc-form-card { background: ${t.formBg}; color: ${t.formText}; border: 2px solid ${t.formBorder}; border-radius: 20px; padding: 28px; box-shadow: 0 20px 35px -15px rgba(15,23,42,0.15); }
    .nc-form-title { font-size: 20px; font-weight: 900; margin: 0; }
    .nc-form-sub { font-size: 13px; opacity: 0.75; margin: 6px 0 0; }
    .nc-form { margin-top: 20px; display: grid; gap: 14px; }
    .nc-label { display: block; font-size: 12px; font-weight: 700; margin-bottom: 6px; }
    .nc-input { width: 100%; padding: 10px 12px; border-radius: 10px; border: 1px solid #CBD5E1; font-size: 14px; background: #FFFFFF; color: #0F172A; }
    .nc-consent { display: flex; align-items: flex-start; gap: 8px; font-size: 12px; opacity: 0.8; cursor: pointer; }
    .nc-submit { width: 100%; padding: 14px 20px; border: 0; border-radius: 12px; background: ${t.accent}; color: #FFFFFF; font-size: 14px; font-weight: 900; cursor: pointer; }
    .nc-privacy { text-align: center; font-size: 11px; opacity: 0.65; }
    .nc-error { background: #FEF2F2; border: 1px solid #FECACA; color: #B91C1C; padding: 10px 12px; border-radius: 10px; font-size: 12px; font-weight: 600; margin-top: 14px; }
    .nc-band-faq { background: ${t.bandBg}; border-top: 1px solid rgba(15,23,42,0.08); padding: 48px 0; }
    .nc-two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; }
    @media (max-width: 800px) { .nc-two-col { grid-template-columns: 1fr; } }
    .nc-card { background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 16px; padding: 24px; color: #0F172A; }
    .nc-pain-list { list-style: none; padding: 0; margin: 0; display: grid; gap: 12px; }
    .nc-pain-item { display: flex; align-items: flex-start; gap: 10px; font-size: 14px; color: #475569; }
    .nc-pain-idx { font-family: monospace; font-size: 11px; font-weight: 800; background: #FEF3C7; color: #92400E; padding: 2px 6px; border-radius: 4px; }
    .nc-faq-item { border-bottom: 1px solid #F1F5F9; padding-bottom: 12px; margin-bottom: 12px; }
    .nc-faq-item:last-child { border-bottom: 0; padding-bottom: 0; margin-bottom: 0; }
    .nc-faq-q { font-size: 14px; font-weight: 700; margin-bottom: 4px; }
    .nc-faq-a { font-size: 13px; color: #64748B; margin: 0; }
    .nc-footer { padding: 28px 24px; text-align: center; font-size: 12px; color: #64748B; border-top: 1px solid rgba(15,23,42,0.08); }
  </style>
</head>
<body>
  <header class="nc-header">
    <div class="nc-wrap nc-header-inner">
      <span>${escapeHtml(funnel.businessName)}</span>
      <span style="font-size:12px;font-weight:600;opacity:0.75">Instant Digital Delivery</span>
    </div>
  </header>

  ${mainHeroSection}

  <section class="nc-band-faq">
    <div class="nc-wrap nc-two-col">
      <div class="nc-card">
        <h3 style="margin:0 0 16px;font-size:18px;font-weight:900">${escapeHtml(lp.painPointsTitle)}</h3>
        <ul class="nc-pain-list">${painPointsHtml}</ul>
      </div>
      <div class="nc-card">
        <h3 style="margin:0 0 16px;font-size:18px;font-weight:900">Frequently Asked Questions</h3>
        ${faqHtml}
      </div>
    </div>
  </section>

  <footer class="nc-footer">${escapeHtml(lp.footerText)}</footer>

  <script>
    (function() {
      var funnelSlug = ${JSON.stringify(funnel.slug)};
      var siteSlug = ${JSON.stringify(subdomainSlug)};
      var form = document.getElementById('nc-funnel-form');
      var errEl = document.getElementById('nc-form-error');
      var btn = document.getElementById('nc-submit-btn');

      var params = new URLSearchParams(window.location.search);
      fetch('/api/funnels/public/' + encodeURIComponent(funnelSlug) + '/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventType: 'page_view',
          utmSource: params.get('utm_source') || 'direct',
          utmMedium: params.get('utm_medium') || '',
          utmCampaign: params.get('utm_campaign') || ''
        })
      }).catch(function(){});

      if (!form) return;
      form.addEventListener('submit', async function(e) {
        e.preventDefault();
        if (errEl) errEl.style.display = 'none';
        if (btn) { btn.disabled = true; btn.textContent = 'Unlocking Access...'; }

        var fd = new FormData(form);
        var answers = {};
        fd.forEach(function(v, k) { answers[k] = String(v || '').trim(); });
        var firstName = answers.firstName || answers.name || answers.fullName || 'Visitor';
        var email = answers.email || '';

        try {
          var res = await fetch('/api/funnels/public/' + encodeURIComponent(funnelSlug) + '/submit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              firstName: firstName,
              lastName: answers.lastName || '',
              email: email,
              phone: answers.phone || '',
              company: answers.company || '',
              answers: answers,
              utmSource: params.get('utm_source') || 'direct',
              utmMedium: params.get('utm_medium') || '',
              utmCampaign: params.get('utm_campaign') || ''
            })
          });
          var json = await res.json();
          if (!res.ok || !json.success) {
            throw new Error(json.error || 'Could not submit form.');
          }

          fetch('/api/domains/public/lead', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              siteSlug: siteSlug,
              pagePath: '/',
              name: (firstName + ' ' + (answers.lastName || '')).trim(),
              email: email,
              phone: answers.phone || '',
              company: answers.company || ''
            })
          }).catch(function(){});

          var basePrefix = window.location.pathname.indexOf('/site/') === 0 ? '/site/' + encodeURIComponent(siteSlug) : '';
          var tyQuery = new URLSearchParams({
            leadId: (json.lead && json.lead.id) || '',
            name: firstName,
            email: email
          }).toString();
          window.location.href = basePrefix + '/thank-you?' + tyQuery;
        } catch (err) {
          if (errEl) {
            errEl.textContent = (err && err.message) || 'Submission error. Please check your details.';
            errEl.style.display = 'block';
          }
          if (btn) { btn.disabled = false; btn.textContent = ${JSON.stringify(leadForm.submitButtonText || lp.heroCtaText)}; }
        }
      });
    })();
  </script>
</body>
</html>`;
}

function buildThankYouPageHtml(bundle: FunnelBundle): string {
  const { funnel, thankYouPage, leadMagnet } = bundle;
  const ty = thankYouPage.config as ThankYouPageConfig;
  const accent = funnel.brandColors?.primary || '#4F46E5';
  const downloadHref =
    leadMagnet.deliveryMethod === 'external_url' && leadMagnet.externalUrl
      ? leadMagnet.externalUrl
      : `/api/funnels/download/${funnel.id}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(ty.headline)} | ${escapeHtml(funnel.businessName)}</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif; background: #F8FAFC; color: #0F172A; line-height: 1.5; }
    .nc-wrap { max-width: 860px; margin: 0 auto; padding: 0 24px; }
    .nc-header { background: #FFFFFF; border-bottom: 1px solid #E2E8F0; padding: 16px 0; }
    .nc-card { background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 20px; padding: 40px 28px; text-align: center; margin-top: 36px; }
    .nc-badge { display: inline-block; background: ${accent}; color: #FFFFFF; font-size: 11px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; padding: 6px 12px; border-radius: 6px; }
    .nc-btn { display: inline-block; padding: 14px 26px; border-radius: 12px; background: ${accent}; color: #FFFFFF; font-weight: 800; font-size: 14px; text-decoration: none; cursor: pointer; border: 0; }
    .nc-offer { background: #0F172A; color: #FFFFFF; border-radius: 20px; padding: 36px 28px; margin: 28px 0 48px; }
  </style>
</head>
<body>
  <header class="nc-header">
    <div class="nc-wrap" style="display:flex;align-items:center;justify-content:space-between;font-weight:800;">
      <span>${escapeHtml(funnel.businessName)}</span>
      <span style="color:#047857;font-size:12px;">&#10003; Confirmed Access</span>
    </div>
  </header>
  <main class="nc-wrap">
    <section class="nc-card">
      <span class="nc-badge">${escapeHtml(ty.badgeText)}</span>
      <h1 id="nc-ty-headline" style="font-size:32px;font-weight:900;margin:16px 0 10px">${escapeHtml(ty.headline)}</h1>
      <p style="color:#475569;max-width:600px;margin:0 auto 24px">${escapeHtml(ty.subheadline)}</p>
      <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:14px;padding:18px;text-align:left;max-width:560px;margin:0 auto 24px;">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748B">${escapeHtml(leadMagnet.format)}</div>
        <div style="font-size:17px;font-weight:800;margin-top:4px">${escapeHtml(leadMagnet.title)}</div>
        <div style="font-size:12px;color:#475569;margin-top:4px">${escapeHtml(ty.deliveryInstructions)}</div>
      </div>
      <a href="${escapeHtml(downloadHref)}" target="_blank" rel="noopener noreferrer" class="nc-btn">${escapeHtml(ty.downloadButtonText)}</a>
    </section>

    <section class="nc-offer">
      <div style="font-size:11px;font-weight:800;letter-spacing:0.08em;color:#FCD34D">NEXT STEP RECOMMENDATION</div>
      <h2 style="font-size:24px;font-weight:900;margin:8px 0">${escapeHtml(ty.nextStepTitle)}</h2>
      <p style="font-size:14px;color:#CBD5E1;margin:0 0 20px">${escapeHtml(ty.nextStepDescription)}</p>
      <button type="button" id="nc-claim-offer" class="nc-btn">${escapeHtml(ty.nextStepCtaText)} &rarr;</button>
      <div id="nc-claim-done" style="display:none;margin-top:12px;color:#6EE7B7;font-weight:700;font-size:14px;">
        Offer Claimed (${escapeHtml(ty.nextStepOfferName)} — $${Number(ty.nextStepPrice || 0)})! Priority confirmation recorded.
      </div>
    </section>
  </main>
  <script>
    (function() {
      var params = new URLSearchParams(window.location.search);
      var name = params.get('name');
      if (name) {
        var h = document.getElementById('nc-ty-headline');
        if (h) h.textContent = name + ', ' + h.textContent;
      }
      var claimBtn = document.getElementById('nc-claim-offer');
      if (claimBtn) {
        claimBtn.addEventListener('click', function() {
          claimBtn.disabled = true;
          fetch('/api/funnels/public/' + encodeURIComponent(${JSON.stringify(funnel.slug)}) + '/conversion', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              leadId: params.get('leadId') || undefined,
              leadEmail: params.get('email') || undefined,
              offerName: ${JSON.stringify(ty.nextStepOfferName || 'VIP Offer')},
              eventType: 'sale',
              amount: ${Number(ty.nextStepPrice) || 0},
              recordedBy: 'visitor'
            })
          }).finally(function() {
            claimBtn.style.display = 'none';
            var done = document.getElementById('nc-claim-done');
            if (done) done.style.display = 'block';
          });
        });
      }
    })();
  </script>
</body>
</html>`;
}

export function compileFunnelDomainPages(bundle: FunnelBundle): PublishedSitePagePayload[] {
  return [
    {
      id: `${bundle.funnel.id}_page_root`,
      path: '/',
      title: (bundle.landingPage.config as LandingPageConfig).headline || bundle.funnel.name,
      html: buildLandingPageHtml(bundle)
    },
    {
      id: `${bundle.funnel.id}_page_thank_you`,
      path: '/thank-you',
      title: `Thank You | ${bundle.funnel.businessName}`,
      html: buildThankYouPageHtml(bundle)
    }
  ];
}
