import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Loader2
} from 'lucide-react';
import { PublicFunnel } from '../types/funnel';
import {
  fetchPublicFunnelBySlug,
  recordVisitorOrOwnerConversion,
  submitPublicCaptureForm,
  trackPublicEvent
} from '../services/funnelService';
import { FunnelPageTemplateView } from '../components/dashboard/FunnelPageTemplateView';

interface PublicFunnelPageProps {
  slug: string;
  isThankYou: boolean;
}

export const PublicFunnelPage: React.FC<PublicFunnelPageProps> = ({ slug, isThankYou }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const searchParams = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const isPreview = searchParams.get('preview') === 'true';
  const utmSource = searchParams.get('utm_source') || 'direct';
  const utmMedium = searchParams.get('utm_medium') || '';
  const utmCampaign = searchParams.get('utm_campaign') || '';
  const visitorLeadId = searchParams.get('leadId') || undefined;
  const visitorName = searchParams.get('name') || '';
  const visitorEmail = searchParams.get('email') || '';

  const [funnel, setFunnel] = useState<PublicFunnel | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Form inputs state
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [consentChecked, setConsentChecked] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Thank You page conversion confirmation
  const [welcomeEmailNote, setWelcomeEmailNote] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(`funnel_email_status_${slug}`);
    } catch {
      return null;
    }
  });
  const [conversionRecording, setConversionRecording] = useState(false);
  const [conversionDone, setConversionDone] = useState(false);

  const trackedViewRef = useRef<string>('');
  const trackedFormStartRef = useRef(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    fetchPublicFunnelBySlug(slug, isPreview)
      .then((pub) => {
        if (!active) return;
        if (!pub) {
          setLoadError('This funnel page does not exist or has not been published yet.');
        } else {
          setFunnel(pub);
        }
      })
      .catch(() => {
        if (active) setLoadError('Unable to load funnel page.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, isPreview]);

  // Track initial view (landing page_view or thank_you_view)
  useEffect(() => {
    if (!funnel) return;
    const viewKey = `${funnel.funnelId}_${isThankYou ? 'ty' : 'lp'}`;
    if (trackedViewRef.current === viewKey) return;
    trackedViewRef.current = viewKey;
    trackPublicEvent({
      slug: funnel.slug,
      funnelId: funnel.funnelId,
      userId: funnel.userId,
      eventType: isThankYou ? 'thank_you_view' : 'page_view',
      leadId: visitorLeadId,
      utmSource,
      utmMedium,
      utmCampaign,
      preview: isPreview
    });
  }, [funnel, isThankYou, visitorLeadId, utmSource, utmMedium, utmCampaign, isPreview]);

  const handleFieldFocus = () => {
    if (!funnel || trackedFormStartRef.current) return;
    trackedFormStartRef.current = true;
    trackPublicEvent({
      slug: funnel.slug,
      funnelId: funnel.funnelId,
      userId: funnel.userId,
      eventType: 'form_start',
      utmSource,
      utmMedium,
      utmCampaign,
      preview: isPreview
    });
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!funnel) return;
    setSubmitError(null);

    const fields = funnel.formConfig.fields || [];
    for (const fld of fields) {
      const val = (formValues[fld.name] || '').trim();
      if (fld.required && !val) {
        setSubmitError(`Please enter ${fld.label}.`);
        return;
      }
      if (fld.type === 'email' && val && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        setSubmitError('Please enter a valid email address.');
        return;
      }
    }

    if (funnel.formConfig.requireConsent && !consentChecked) {
      setSubmitError('Please confirm consent to receive this resource.');
      return;
    }

    const firstName =
      (formValues.firstName || formValues.name || formValues.fullName || 'Visitor').trim();
    const email = (formValues.email || '').trim();

    if (!email) {
      setSubmitError('Email address is required.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitPublicCaptureForm({
        publicFunnel: funnel,
        firstName,
        lastName: formValues.lastName || '',
        email,
        phone: formValues.phone || '',
        company: formValues.company || '',
        answers: formValues,
        utmSource,
        utmMedium,
        utmCampaign,
        preview: isPreview
      });

      if (!result.success || !result.lead) {
        setSubmitError(result.error || 'Could not submit form. Please try again.');
        return;
      }

      try {
        const emailStatusMsg =
          result.welcomeEmail?.status === 'sent'
            ? `A welcome email with your download link was sent to ${email}.`
            : result.welcomeEmail?.status === 'unconfigured'
            ? 'Instant download unlocked below (automated email delivery requires SMTP/Resend setup by the page owner).'
            : 'Your resource has been unlocked below.';
        sessionStorage.setItem(`funnel_email_status_${slug}`, emailStatusMsg);
        setWelcomeEmailNote(emailStatusMsg);
      } catch {}

      const tyQuery = new URLSearchParams({
        leadId: result.lead.id,
        name: result.lead.firstName,
        email: result.lead.email,
        ...(utmSource ? { utm_source: utmSource } : {}),
        ...(isPreview ? { preview: 'true' } : {})
      }).toString();

      navigate(`/f/${funnel.slug}/thank-you?${tyQuery}`);
    } catch (err: any) {
      setSubmitError(err?.message || 'Submission error occurred.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMagnetDownloadClick = () => {
    if (!funnel) return;
    trackPublicEvent({
      slug: funnel.slug,
      funnelId: funnel.funnelId,
      userId: funnel.userId,
      eventType: 'lead_magnet_download',
      leadId: visitorLeadId,
      utmSource,
      utmMedium,
      utmCampaign,
      preview: isPreview
    });
  };

  const handleConversionCtaClick = async () => {
    if (!funnel) return;
    setConversionRecording(true);
    try {
      await trackPublicEvent({
        slug: funnel.slug,
        funnelId: funnel.funnelId,
        userId: funnel.userId,
        eventType: 'cta_click',
        leadId: visitorLeadId,
        utmSource,
        utmMedium,
        utmCampaign,
        preview: isPreview
      });

      await recordVisitorOrOwnerConversion({
        mode: 'visitor',
        slug: funnel.slug,
        funnelId: funnel.funnelId,
        userId: funnel.userId,
        leadId: visitorLeadId,
        leadEmail: visitorEmail || undefined,
        offerName: funnel.thankYouPage.nextStepOfferName || 'Fast-Action Offer',
        eventType: 'sale',
        amount: Number(funnel.thankYouPage.nextStepPrice) || 0,
        utmSource,
        funnelName: funnel.businessName,
        preview: isPreview
      });
      setConversionDone(true);
    } finally {
      setConversionRecording(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-slate-600 text-sm font-semibold">
          <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
          <span>Loading funnel experience...</span>
        </div>
      </div>
    );
  }

  if (loadError || !funnel) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900 mb-2">Funnel Unavailable</h1>
          <p className="text-sm text-slate-600 mb-6">{loadError || 'Page not found.'}</p>
          <a
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-black transition-colors"
          >
            Return to Home
          </a>
        </div>
      </div>
    );
  }

  const brandPrimary = funnel.landingPage?.brandColors?.primary || '#5555E8';

  return (
    <FunnelPageTemplateView
      mode="public"
      businessName={funnel.businessName}
      slug={funnel.slug}
      funnelId={funnel.funnelId}
      brandPrimary={brandPrimary}
      landingPage={funnel.landingPage}
      thankYouPage={funnel.thankYouPage}
      leadForm={funnel.formConfig}
      leadMagnetSummary={funnel.leadMagnetSummary}
      isThankYou={isThankYou}
      isDraftPreviewBanner={isPreview}
      visitorName={visitorName}
      welcomeEmailNote={welcomeEmailNote}
      formValues={formValues}
      onFormValueChange={(name, val) => setFormValues((prev) => ({ ...prev, [name]: val }))}
      consentChecked={consentChecked}
      onConsentChange={setConsentChecked}
      onFieldFocus={handleFieldFocus}
      onSubmit={handleFormSubmit}
      submitting={submitting}
      submitError={submitError}
      onMagnetDownloadClick={handleMagnetDownloadClick}
      onConversionCtaClick={handleConversionCtaClick}
      conversionRecording={conversionRecording}
      conversionDone={conversionDone}
    />
  );
};
