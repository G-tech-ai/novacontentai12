import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Globe,
  HelpCircle,
  Loader2,
  Lock,
  PlayCircle,
  Share2,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Video
} from 'lucide-react';
import { PublicWebinar } from '../types/webinar';
import {
  fetchPublicConfirmationAccess,
  fetchPublicWebinarBySlug,
  recordWebinarConversionApi,
  submitPublicWebinarRegistration,
  trackPublicWebinarEvent
} from '../services/webinarService';

interface PublicWebinarPageProps {
  slug: string;
  mode: 'register' | 'confirmation' | 'replay';
}

const COMMON_TIMEZONES = [
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Africa/Lagos',
  'Asia/Dubai',
  'Asia/Singapore',
  'Australia/Sydney',
  'UTC'
];

export const PublicWebinarPage: React.FC<PublicWebinarPageProps> = ({ slug, mode }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const searchParams = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const isPreview = searchParams.get('preview') === 'true';
  const utmSource = searchParams.get('utm_source') || 'direct';
  const utmMedium = searchParams.get('utm_medium') || '';
  const utmCampaign = searchParams.get('utm_campaign') || '';
  const regId = searchParams.get('regId') || undefined;
  const regName = searchParams.get('name') || '';
  const regEmail = searchParams.get('email') || '';

  const [webinar, setWebinar] = useState<PublicWebinar | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [visitorTimezone, setVisitorTimezone] = useState<string>(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York';
    } catch {
      return 'America/New_York';
    }
  });

  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [consentChecked, setConsentChecked] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [duplicateUrl, setDuplicateUrl] = useState<string | null>(null);

  const [confirmationAccess, setConfirmationAccess] = useState<{
    accessUrl: string;
    passcode?: string;
    meetingId?: string;
    joinInstructions?: string;
    platform?: string;
    hostName?: string;
  } | null>(null);

  const [emailStatusNote, setEmailStatusNote] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(`webinar_email_status_${slug}`);
    } catch {
      return null;
    }
  });

  const [countdownText, setCountdownText] = useState<string>('');
  const [ctaLoading, setCtaLoading] = useState(false);
  const [ctaRecordedNote, setCtaRecordedNote] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);

  const trackedViewRef = useRef<string>('');
  const trackedStartRef = useRef(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    fetchPublicWebinarBySlug(slug, isPreview)
      .then((pub) => {
        if (!active) return;
        if (!pub) {
          setLoadError('This webinar page does not exist or has not been published yet.');
        } else {
          setWebinar(pub);
        }
      })
      .catch(() => {
        if (active) setLoadError('Unable to load webinar page.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, isPreview]);

  useEffect(() => {
    if (!webinar || mode !== 'confirmation') return;
    fetchPublicConfirmationAccess(slug, regId, isPreview).then((acc) => {
      if (acc) setConfirmationAccess(acc);
    });
  }, [webinar, mode, slug, regId, isPreview]);

  useEffect(() => {
    if (!webinar) return;
    const eventType =
      mode === 'confirmation'
        ? 'confirmation_view'
        : mode === 'replay'
        ? 'replay_view'
        : 'registration_page_view';
    const trackKey = `${webinar.webinarId}_${eventType}_${isPreview ? 'prev' : 'live'}`;
    if (trackedViewRef.current === trackKey) return;
    trackedViewRef.current = trackKey;
    trackPublicWebinarEvent(
      slug,
      { eventType, registrationId: regId, utmSource, utmMedium, utmCampaign, preview: isPreview },
      { webinarId: webinar.webinarId, userId: webinar.userId }
    );
  }, [webinar, mode, slug, regId, utmSource, utmMedium, utmCampaign, isPreview]);

  useEffect(() => {
    if (!webinar?.scheduledAt || mode !== 'confirmation') return;
    const targetMs = new Date(webinar.scheduledAt).getTime();
    if (Number.isNaN(targetMs)) return;

    const updateTimer = () => {
      const diff = targetMs - Date.now();
      if (diff <= 0) {
        setCountdownText('Session window open / Started');
        return;
      }
      const d = Math.floor(diff / (1000 * 60 * 60 * 24));
      const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const m = Math.floor((diff / (1000 * 60)) % 60);
      const s = Math.floor((diff / 1000) % 60);
      setCountdownText(`${d}d ${h}h ${m}m ${s}s`);
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [webinar?.scheduledAt, mode]);

  const formattedDateTime = useMemo(() => {
    if (!webinar?.scheduledAt) return 'Scheduled Session';
    const d = new Date(webinar.scheduledAt);
    if (Number.isNaN(d.getTime())) return webinar.scheduledAt;
    try {
      return d.toLocaleString('en-US', {
        timeZone: visitorTimezone || webinar.timezone || 'UTC',
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZoneName: 'short'
      });
    } catch {
      return d.toLocaleString();
    }
  }, [webinar?.scheduledAt, webinar?.timezone, visitorTimezone]);

  const googleCalendarUrl = useMemo(() => {
    if (!webinar) return '#';
    const start = new Date(webinar.scheduledAt);
    const safeStart = Number.isNaN(start.getTime()) ? new Date() : start;
    const safeEnd = new Date(safeStart.getTime() + (webinar.durationMinutes || 60) * 60000);
    const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    const details = `${webinar.description}\n\nJoin link: ${confirmationAccess?.accessUrl || window.location.href}`;
    const qs = new URLSearchParams({
      action: 'TEMPLATE',
      text: webinar.title,
      dates: `${fmt(safeStart)}/${fmt(safeEnd)}`,
      details,
      location: confirmationAccess?.accessUrl || webinar.platformPublic?.platform || 'Online Webinar'
    });
    return `https://calendar.google.com/calendar/render?${qs.toString()}`;
  }, [webinar, confirmationAccess]);

  const handleFieldFocus = () => {
    if (trackedStartRef.current || !webinar || mode !== 'register') return;
    trackedStartRef.current = true;
    trackPublicWebinarEvent(
      slug,
      { eventType: 'form_start', utmSource, utmMedium, utmCampaign, preview: isPreview },
      { webinarId: webinar.webinarId, userId: webinar.userId }
    );
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!webinar) return;
    setSubmitError(null);
    setDuplicateUrl(null);

    const fullName = (formValues.firstName || '').trim();
    const email = (formValues.email || '').trim();
    if (!fullName || !email) {
      setSubmitError('Please provide your name and a valid email address.');
      return;
    }
    if (webinar.registrationForm.requireConsent && !consentChecked) {
      setSubmitError('Please confirm consent to receive webinar joining details.');
      return;
    }

    const customAnswers: Record<string, string> = {};
    for (const f of webinar.registrationForm.fields) {
      if (!['firstName', 'lastName', 'email', 'phone', 'company'].includes(f.name) && formValues[f.name]) {
        customAnswers[f.label] = formValues[f.name];
      }
    }

    setSubmitting(true);
    try {
      const result = await submitPublicWebinarRegistration({
        publicWebinar: webinar,
        firstName: fullName,
        lastName: formValues.lastName,
        email,
        phone: formValues.phone,
        company: formValues.company,
        timezone: visitorTimezone,
        customAnswers,
        utmSource,
        utmMedium,
        utmCampaign,
        preview: isPreview
      });

      if (result.duplicate && result.confirmationUrl) {
        setSubmitError(result.error || 'You are already registered with this email address.');
        setDuplicateUrl(result.confirmationUrl);
        return;
      }

      if (!result.success) {
        setSubmitError(result.error || 'Could not complete registration.');
        return;
      }

      try {
        if (result.emailResult?.status === 'sent') {
          sessionStorage.setItem(
            `webinar_email_status_${slug}`,
            `Confirmation email dispatched via ${result.emailResult.provider}.`
          );
        } else {
          sessionStorage.setItem(
            `webinar_email_status_${slug}`,
            result.emailResult?.error ||
              'Registration saved. Email confirmation not sent because the host has not configured SMTP/Resend.'
          );
        }
      } catch {}

      if (result.confirmationUrl) {
        navigate(result.confirmationUrl);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleOfferCtaClick = async () => {
    if (!webinar) return;
    setCtaLoading(true);
    try {
      const dest = webinar.salesOffer.destinationType;
      const mappedEvent: 'cta_click' | 'booking' | 'enquiry' =
        dest === 'consultation_booking'
          ? 'booking'
          : dest === 'service_enquiry'
          ? 'enquiry'
          : 'cta_click';

      await trackPublicWebinarEvent(
        slug,
        { eventType: 'offer_cta_click', registrationId: regId, utmSource, utmMedium, utmCampaign, preview: isPreview },
        { webinarId: webinar.webinarId, userId: webinar.userId }
      );
      await recordWebinarConversionApi({
        mode: 'visitor',
        slug,
        webinarId: webinar.webinarId,
        webinarTitle: webinar.title,
        userId: webinar.userId,
        registrationId: regId,
        registrantEmail: regEmail || undefined,
        offerName: webinar.salesOffer.productOrServiceName || webinar.salesOffer.offerHeadline,
        eventType: mappedEvent,
        verifiedPurchase: false,
        amount: 0,
        utmSource,
        preview: isPreview
      });
      setCtaRecordedNote('Your interest has been logged for our team.');
      if (webinar.salesOffer.offerUrl?.trim()) {
        window.open(webinar.salesOffer.offerUrl.trim(), '_blank', 'noopener,noreferrer');
      }
    } finally {
      setCtaLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-zinc-500">
          <Loader2 className="w-8 h-8 animate-spin text-[#5555E8]" />
          <p className="text-sm font-medium">Loading webinar experience...</p>
        </div>
      </div>
    );
  }

  if (loadError || !webinar) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-zinc-200 rounded-3xl p-8 text-center shadow-sm space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 mx-auto flex items-center justify-center">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-black text-zinc-900">Webinar Unavailable</h1>
          <p className="text-sm text-zinc-500">{loadError || 'This webinar page could not be found.'}</p>
        </div>
      </div>
    );
  }

  const primary = webinar.brandColors?.primary || '#5555E8';
  const secondary = webinar.brandColors?.secondary || '#1E293B';
  const accent = webinar.brandColors?.accent || '#10B981';
  const isPreRecorded =
    webinar.format === 'evergreen' || webinar.format === 'on_demand' || webinar.format === 'automated';
  const rp = webinar.registrationPage;

  // ---------------- REPLAY PAGE (/w/:slug/replay) ----------------
  if (mode === 'replay') {
    const gated = webinar.replayPage.requireRegistrationForReplay && !regId && !isPreview;
    return (
      <div className="min-h-screen bg-zinc-50 text-zinc-900" style={{ fontFamily: webinar.brandColors?.bodyFont || 'Inter, sans-serif' }}>
        {isPreview && (
          <div className="bg-amber-500 text-white text-center py-2 px-4 text-xs font-bold">
            DRAFT PREVIEW MODE — Visitor replay events are isolated while testing
          </div>
        )}
        <header className="bg-white border-b border-zinc-200 py-4 px-6">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
            <div className="text-sm font-black tracking-tight" style={{ color: secondary }}>
              {webinar.businessName}
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold" style={{ backgroundColor: `${primary}15`, color: primary }}>
              {isPreRecorded ? 'Pre-Recorded Training Replay' : 'Recorded Session Replay'}
            </span>
          </div>
        </header>

        <main className="max-w-5xl mx-auto px-6 py-10 space-y-8">
          <div className="bg-white rounded-3xl border border-zinc-200 p-7 sm:p-10 shadow-sm space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
              <Video size={14} />
              <span>{webinar.replayPage.isPreRecordedNotice || 'Pre-Recorded Webinar Replay'}</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-zinc-900">
              {webinar.replayPage.replayHeadline || webinar.title}
            </h1>
            <p className="text-base text-zinc-600 max-w-3xl">
              {webinar.replayPage.replayDescription || webinar.description}
            </p>

            {gated ? (
              <div className="p-6 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-3">
                <p className="text-sm font-bold text-zinc-900">Registration Required to Unlock Replay</p>
                <p className="text-xs text-zinc-500">
                  Register on the webinar page to unlock this training recording immediately.
                </p>
                <button
                  onClick={() => navigate(`/w/${slug}`)}
                  style={{ backgroundColor: primary }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-bold cursor-pointer"
                >
                  <span>Register to Watch Replay</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            ) : webinar.replayPage.recordingUrl?.trim() ? (
              <div className="space-y-3">
                {webinar.replayPage.recordingUrl.includes('youtube.com') ||
                webinar.replayPage.recordingUrl.includes('youtu.be') ||
                webinar.replayPage.recordingUrl.includes('vimeo.com') ? (
                  <div className="aspect-video w-full rounded-2xl overflow-hidden border border-zinc-200 bg-black">
                    <iframe
                      title={webinar.title}
                      src={
                        webinar.replayPage.recordingUrl
                          .replace('watch?v=', 'embed/')
                          .replace('youtu.be/', 'www.youtube.com/embed/')
                      }
                      className="w-full h-full"
                      allowFullScreen
                    />
                  </div>
                ) : (
                  <div className="p-6 rounded-2xl border border-zinc-200 bg-zinc-50 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-bold text-zinc-900">Recording Video Ready</div>
                      <div className="text-xs text-zinc-500 break-all">{webinar.replayPage.recordingUrl}</div>
                    </div>
                    <a
                      href={webinar.replayPage.recordingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ backgroundColor: primary }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-xs font-bold"
                    >
                      <PlayCircle size={15} />
                      <span>Open Replay Video</span>
                    </a>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                No recording video URL has been published yet by {webinar.businessName}. Once the host adds a recording URL in the Replay tab, visitors can stream it here.
              </div>
            )}
          </div>

          {webinar.salesOffer.showOnReplay && (
            <div className="bg-white rounded-3xl border border-zinc-200 p-7 sm:p-10 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider" style={{ backgroundColor: `${accent}18`, color: accent }}>
                  Featured Webinar Offer
                </span>
                {webinar.salesOffer.priceDisplay && (
                  <span className="text-lg font-black text-zinc-900">{webinar.salesOffer.priceDisplay}</span>
                )}
              </div>
              <h2 className="text-2xl font-black text-zinc-900">{webinar.salesOffer.offerHeadline}</h2>
              <p className="text-sm text-zinc-600">{webinar.salesOffer.offerDescription}</p>
              {webinar.salesOffer.bonuses?.length > 0 && (
                <ul className="space-y-2">
                  {webinar.salesOffer.bonuses.map((b, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm text-zinc-700">
                      <CheckCircle2 size={16} style={{ color: accent }} />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  onClick={handleOfferCtaClick}
                  disabled={ctaLoading}
                  style={{ backgroundColor: primary }}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl text-white text-sm font-black shadow-md cursor-pointer"
                >
                  {ctaLoading ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />}
                  <span>{webinar.salesOffer.ctaText || webinar.replayPage.replayCtaText}</span>
                </button>
                {ctaRecordedNote && <span className="text-xs font-semibold text-emerald-700">{ctaRecordedNote}</span>}
              </div>
            </div>
          )}
        </main>
      </div>
    );
  }

  // ---------------- CONFIRMATION PAGE (/w/:slug/confirmation) ----------------
  if (mode === 'confirmation') {
    const cp = webinar.confirmationPage;
    const shareUrl = `${window.location.origin}/w/${slug}`;
    return (
      <div className="min-h-screen bg-zinc-50 text-zinc-900" style={{ fontFamily: webinar.brandColors?.bodyFont || 'Inter, sans-serif' }}>
        {isPreview && (
          <div className="bg-amber-500 text-white text-center py-2 px-4 text-xs font-bold">
            DRAFT PREVIEW CONFIRMATION PAGE
          </div>
        )}
        <header className="bg-white border-b border-zinc-200 py-4 px-6">
          <div className="max-w-4xl mx-auto flex items-center justify-between">
            <span className="text-sm font-black" style={{ color: secondary }}>{webinar.businessName}</span>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
              <CheckCircle2 size={14} />
              <span>Seat Reserved</span>
            </span>
          </div>
        </header>

        <main className="max-w-4xl mx-auto px-6 py-10 space-y-6">
          <div className="bg-white rounded-3xl border border-zinc-200 p-7 sm:p-10 shadow-sm space-y-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <CheckCircle2 size={26} />
              </div>
              <div className="space-y-1">
                <h1 className="text-2xl sm:text-3xl font-black text-zinc-900">
                  {regName ? `${regName}, ${cp.successHeadline}` : cp.successHeadline}
                </h1>
                <p className="text-sm text-zinc-600">{cp.successSubheadline}</p>
                {emailStatusNote && (
                  <p className="text-xs font-medium text-zinc-500 pt-1">{emailStatusNote}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-zinc-50 border border-zinc-200 rounded-2xl p-5">
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Webinar Session</div>
                <div className="text-sm font-black text-zinc-900">{webinar.title}</div>
                <div className="text-xs text-zinc-600 flex items-center gap-1.5">
                  <Calendar size={13} className="text-[#5555E8]" />
                  <span>{formattedDateTime}</span>
                </div>
                <div className="text-xs text-zinc-600 flex items-center gap-1.5">
                  <Clock size={13} className="text-[#5555E8]" />
                  <span>{webinar.durationMinutes} minutes • Hosted by {webinar.presenterName}</span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Your Timezone</div>
                <select
                  value={visitorTimezone}
                  onChange={(e) => setVisitorTimezone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-200 bg-white text-xs font-semibold text-zinc-800"
                >
                  {Array.from(new Set([visitorTimezone, webinar.timezone, ...COMMON_TIMEZONES].filter(Boolean))).map((tz) => (
                    <option key={tz} value={tz}>{tz}</option>
                  ))}
                </select>
                {cp.showCountdown && countdownText && (
                  <div className="text-xs font-bold text-[#5555E8]">Starts in: {countdownText}</div>
                )}
              </div>
            </div>

            {/* Calendar + Join Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-5 rounded-2xl border border-zinc-200 bg-white space-y-3">
                <div className="text-xs font-black text-zinc-900 uppercase tracking-wider">1. Add to Calendar</div>
                <p className="text-xs text-zinc-500">{cp.calendarNote}</p>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`/api/webinars/public/${encodeURIComponent(slug)}/calendar.ics${isPreview ? '?preview=true' : ''}`}
                    onClick={() =>
                      trackPublicWebinarEvent(
                        slug,
                        { eventType: 'add_to_calendar', registrationId: regId, utmSource, preview: isPreview },
                        { webinarId: webinar.webinarId, userId: webinar.userId }
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 text-white text-xs font-bold"
                  >
                    <Download size={13} />
                    <span>Download .ICS</span>
                  </a>
                  <a
                    href={googleCalendarUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackPublicWebinarEvent(
                        slug,
                        { eventType: 'add_to_calendar', registrationId: regId, utmSource, preview: isPreview },
                        { webinarId: webinar.webinarId, userId: webinar.userId }
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-200 hover:bg-zinc-50 text-zinc-800 text-xs font-bold"
                  >
                    <Calendar size={13} />
                    <span>Google Calendar</span>
                  </a>
                </div>
              </div>

              <div className="p-5 rounded-2xl border border-zinc-200 bg-white space-y-3">
                <div className="text-xs font-black text-zinc-900 uppercase tracking-wider">2. Webinar Room Access</div>
                <p className="text-xs text-zinc-500">
                  {confirmationAccess?.joinInstructions || webinar.platformPublic.joinInstructions}
                </p>
                {confirmationAccess?.meetingId && (
                  <div className="text-xs font-mono text-zinc-600">
                    Meeting ID: {confirmationAccess.meetingId}
                    {confirmationAccess.passcode ? ` • Passcode: ${confirmationAccess.passcode}` : ''}
                  </div>
                )}
                {confirmationAccess?.accessUrl ? (
                  <a
                    href={confirmationAccess.accessUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackPublicWebinarEvent(
                        slug,
                        { eventType: 'join_click', registrationId: regId, utmSource, preview: isPreview },
                        { webinarId: webinar.webinarId, userId: webinar.userId }
                      )
                    }
                    style={{ backgroundColor: primary }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-xs font-black shadow-xs"
                  >
                    <ExternalLink size={14} />
                    <span>{cp.joinButtonText || 'Join Webinar Room'}</span>
                  </a>
                ) : (
                  <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                    External webinar room link will appear here once added by the host.
                  </div>
                )}
              </div>
            </div>

            {cp.additionalResources?.length > 0 && (
              <div className="border-t border-zinc-200 pt-5 space-y-3">
                <div className="text-xs font-black uppercase tracking-wider text-zinc-500">
                  {cp.additionalResourcesTitle || 'Additional Preparation Resources'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {cp.additionalResources.map((res, i) => (
                    <div key={i} className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-1">
                      <div className="text-xs font-bold text-zinc-900">{res.title}</div>
                      {res.description && <div className="text-xs text-zinc-500">{res.description}</div>}
                      {res.url && (
                        <a
                          href={res.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#5555E8] pt-1"
                        >
                          <span>Open Resource</span>
                          <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {cp.showSocialShare && (
              <div className="border-t border-zinc-200 pt-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-bold text-zinc-600">
                  <Share2 size={14} />
                  <span>Invite a colleague to join this session:</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(shareUrl);
                      setCopiedShare(true);
                      setTimeout(() => setCopiedShare(false), 2000);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-zinc-200 text-xs font-bold hover:bg-zinc-50 cursor-pointer"
                  >
                    {copiedShare ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                    <span>{copiedShare ? 'Link Copied' : 'Copy Registration Link'}</span>
                  </button>
                  <a
                    href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-xl border border-zinc-200 text-xs font-bold hover:bg-zinc-50"
                  >
                    Share on LinkedIn
                  </a>
                </div>
              </div>
            )}
          </div>

          {webinar.salesOffer.showOnConfirmation && (
            <div className="bg-white rounded-3xl border border-zinc-200 p-7 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="space-y-1">
                <span className="text-[11px] font-extrabold uppercase tracking-wider" style={{ color: primary }}>
                  Optional Next Step
                </span>
                <h2 className="text-xl font-black text-zinc-900">{webinar.salesOffer.offerHeadline}</h2>
                <p className="text-xs text-zinc-600 max-w-xl">{webinar.salesOffer.offerDescription}</p>
              </div>
              <button
                onClick={handleOfferCtaClick}
                disabled={ctaLoading}
                style={{ backgroundColor: primary }}
                className="shrink-0 inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-white text-xs font-black cursor-pointer"
              >
                <span>{webinar.salesOffer.ctaText}</span>
                <ArrowRight size={14} />
              </button>
            </div>
          )}
        </main>
      </div>
    );
  }

  // ---------------- REGISTRATION LANDING PAGE (/w/:slug) ----------------
  return (
    <div className="min-h-screen bg-white text-zinc-900" style={{ fontFamily: webinar.brandColors?.bodyFont || 'Inter, sans-serif' }}>
      {isPreview && (
        <div className="bg-amber-500 text-white text-center py-2 px-4 text-xs font-bold">
          DRAFT PREVIEW MODE — Publish this webinar in Campaign Builder for live visitor traffic
        </div>
      )}

      {/* Top Navigation */}
      <header className="border-b border-zinc-100 py-4 px-6 bg-white/95 sticky top-0 z-20 backdrop-blur-xs">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center text-white font-black text-xs" style={{ backgroundColor: primary }}>
              {webinar.businessName.slice(0, 2).toUpperCase()}
            </div>
            <span className="text-sm font-black tracking-tight" style={{ color: secondary }}>
              {webinar.businessName}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500">
              <Calendar size={13} style={{ color: primary }} />
              <span>{formattedDateTime}</span>
            </span>
            <a
              href="#register-form"
              style={{ backgroundColor: primary }}
              className="px-4 py-2 rounded-xl text-white text-xs font-black shadow-xs"
            >
              {rp.heroCtaText || 'Reserve Seat'}
            </a>
          </div>
        </div>
      </header>

      {/* Hero + Form Two-Column Section */}
      <section className="max-w-6xl mx-auto px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider" style={{ backgroundColor: `${primary}14`, color: primary }}>
            <Sparkles size={13} />
            <span>{isPreRecorded ? `Pre-Recorded • ${rp.badgeText}` : rp.badgeText}</span>
          </div>

          <h1
            className="text-3xl sm:text-5xl font-black tracking-tight text-zinc-900 leading-tight"
            style={{ fontFamily: webinar.brandColors?.headingFont || 'Plus Jakarta Sans, sans-serif' }}
          >
            {rp.heroHeadline || webinar.title}
          </h1>

          <p className="text-base sm:text-lg text-zinc-600 leading-relaxed">{rp.heroDescription}</p>

          {rp.visibleSections?.details && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200/80 space-y-1">
                <div className="text-[11px] font-bold uppercase text-zinc-400">Date & Time</div>
                <div className="text-xs font-bold text-zinc-900">{formattedDateTime}</div>
              </div>
              <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200/80 space-y-1">
                <div className="text-[11px] font-bold uppercase text-zinc-400">Format & Length</div>
                <div className="text-xs font-bold text-zinc-900 capitalize">
                  {webinar.format.replace('_', ' ')} • {webinar.durationMinutes} min
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200/80 space-y-1">
                <div className="text-[11px] font-bold uppercase text-zinc-400">Hosted By</div>
                <div className="text-xs font-bold text-zinc-900">{rp.presenterName || webinar.presenterName}</div>
              </div>
            </div>
          )}

          {rp.visibleSections?.whatYouWillLearn && (
            <div className="space-y-4 pt-4">
              <h2 className="text-lg font-black text-zinc-900">{rp.learnSectionTitle || "What You'll Learn"}</h2>
              <div className="space-y-2.5">
                {(rp.learningOutcomes || []).map((item, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-3.5 rounded-2xl bg-zinc-50/80 border border-zinc-200/60">
                    <CheckCircle2 size={18} className="shrink-0 mt-0.5" style={{ color: accent }} />
                    <span className="text-sm font-medium text-zinc-800">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {rp.problemsAddressed?.length > 0 && (
            <div className="space-y-3 pt-2">
              <h3 className="text-sm font-black uppercase tracking-wider text-zinc-500">Problems We Solve</h3>
              <ul className="space-y-2">
                {rp.problemsAddressed.map((p, idx) => (
                  <li key={idx} className="flex items-center gap-2 text-sm text-zinc-600">
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: primary }} />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Registration Form Card */}
        <div id="register-form" className="lg:col-span-5 bg-white rounded-3xl border border-zinc-200 shadow-xl p-6 sm:p-8 space-y-5 sticky top-20">
          <div className="space-y-1">
            <h2 className="text-xl font-black text-zinc-900">{webinar.registrationForm.title}</h2>
            {webinar.registrationForm.subtitle && (
              <p className="text-xs text-zinc-500">{webinar.registrationForm.subtitle}</p>
            )}
          </div>

          <form onSubmit={handleRegisterSubmit} className="space-y-4">
            {webinar.registrationForm.fields.map((field) => (
              <div key={field.id} className="space-y-1">
                <label className="block text-xs font-bold text-zinc-700">
                  {field.label} {field.required && <span className="text-red-500">*</span>}
                </label>
                {field.type === 'select' ? (
                  <select
                    required={field.required}
                    value={formValues[field.name] || ''}
                    onFocus={handleFieldFocus}
                    onChange={(e) => setFormValues((prev) => ({ ...prev, [field.name]: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm text-zinc-900 outline-none focus:border-[#5555E8]"
                  >
                    <option value="">Select an option...</option>
                    {(field.options || []).map((opt) => (
                      <option key={opt} value={opt}>{opt}</option>
                    ))}
                  </select>
                ) : field.type === 'textarea' ? (
                  <textarea
                    rows={3}
                    required={field.required}
                    placeholder={field.placeholder}
                    value={formValues[field.name] || ''}
                    onFocus={handleFieldFocus}
                    onChange={(e) => setFormValues((prev) => ({ ...prev, [field.name]: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm text-zinc-900 outline-none focus:border-[#5555E8]"
                  />
                ) : (
                  <input
                    type={field.type}
                    required={field.required}
                    placeholder={field.placeholder}
                    value={formValues[field.name] || ''}
                    onFocus={handleFieldFocus}
                    onChange={(e) => setFormValues((prev) => ({ ...prev, [field.name]: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 bg-zinc-50 text-sm text-zinc-900 outline-none focus:border-[#5555E8]"
                  />
                )}
              </div>
            ))}

            <div className="space-y-1">
              <label className="block text-xs font-bold text-zinc-700">
                <span className="inline-flex items-center gap-1">
                  <Globe size={12} />
                  <span>Your Timezone</span>
                </span>
              </label>
              <select
                value={visitorTimezone}
                onChange={(e) => setVisitorTimezone(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-800"
              >
                {Array.from(new Set([visitorTimezone, webinar.timezone, ...COMMON_TIMEZONES].filter(Boolean))).map((tz) => (
                  <option key={tz} value={tz}>{tz}</option>
                ))}
              </select>
            </div>

            {webinar.registrationForm.requireConsent && (
              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-zinc-600">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-0.5 accent-[#5555E8]"
                />
                <span>{webinar.registrationForm.consentLabel}</span>
              </label>
            )}

            {submitError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 space-y-2">
                <div>{submitError}</div>
                {duplicateUrl && (
                  <button
                    type="button"
                    onClick={() => navigate(duplicateUrl)}
                    className="underline font-bold text-red-800 cursor-pointer"
                  >
                    Open my existing confirmation & joining link
                  </button>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              style={{ backgroundColor: primary }}
              className="w-full py-3.5 px-5 rounded-2xl text-white font-black text-sm shadow-md hover:opacity-95 transition-opacity flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <ArrowRight size={16} />}
              <span>{webinar.registrationForm.submitButtonText || rp.heroCtaText}</span>
            </button>

            <div className="flex items-center gap-2 text-[11px] text-zinc-400 justify-center pt-1">
              <Lock size={12} />
              <span>{rp.privacyNote}</span>
            </div>
          </form>
        </div>
      </section>

      {/* Presenter Section */}
      {rp.visibleSections?.presenter && (
        <section className="bg-zinc-50 border-y border-zinc-200/80 py-14 px-6">
          <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center gap-8">
            <div className="w-24 h-24 rounded-3xl bg-white border border-zinc-200 shadow-xs overflow-hidden flex items-center justify-center shrink-0">
              {rp.presenterImageUrl ? (
                <img src={rp.presenterImageUrl} alt={rp.presenterName} className="w-full h-full object-cover" />
              ) : (
                <UserCheck size={34} style={{ color: primary }} />
              )}
            </div>
            <div className="space-y-2 text-center md:text-left">
              <div className="text-xs font-extrabold uppercase tracking-wider" style={{ color: primary }}>
                Your Host & Presenter
              </div>
              <h2 className="text-2xl font-black text-zinc-900">{rp.presenterName}</h2>
              <p className="text-xs font-bold text-zinc-500">{rp.presenterTitle}</p>
              <p className="text-sm text-zinc-600 max-w-2xl">{rp.presenterBio}</p>
              {rp.presenterExpertise?.length > 0 && (
                <div className="flex flex-wrap gap-2 justify-center md:justify-start pt-2">
                  {rp.presenterExpertise.map((exp, i) => (
                    <span key={i} className="px-3 py-1 rounded-full bg-white border border-zinc-200 text-xs font-semibold text-zinc-700">
                      {exp}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Optional User-Supplied Social Proof */}
      {rp.visibleSections?.socialProof && rp.socialProofEnabled && rp.socialProofItems?.length > 0 && (
        <section className="max-w-5xl mx-auto px-6 py-14 space-y-6">
          <h2 className="text-2xl font-black text-center text-zinc-900">Verified Client Notes</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {rp.socialProofItems.map((item, idx) => (
              <div key={idx} className="p-6 rounded-3xl bg-zinc-50 border border-zinc-200 space-y-3">
                <p className="text-sm text-zinc-700 italic">“{item.quote}”</p>
                <div className="text-xs font-bold text-zinc-900">
                  {item.author}
                  {item.role ? <span className="text-zinc-500 font-normal"> — {item.role}</span> : null}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* FAQ Section */}
      {rp.visibleSections?.faq && rp.faqItems?.length > 0 && (
        <section className="max-w-4xl mx-auto px-6 py-14 space-y-6">
          <div className="flex items-center justify-center gap-2">
            <HelpCircle size={20} style={{ color: primary }} />
            <h2 className="text-2xl font-black text-zinc-900">Frequently Asked Questions</h2>
          </div>
          <div className="space-y-3">
            {rp.faqItems.map((faq, idx) => (
              <div key={idx} className="p-5 rounded-2xl bg-white border border-zinc-200 space-y-1.5">
                <h3 className="text-sm font-black text-zinc-900">{faq.question}</h3>
                <p className="text-xs text-zinc-600 leading-relaxed">{faq.answer}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Final CTA Banner */}
      {rp.visibleSections?.finalCta && (
        <section className="bg-zinc-900 text-white py-14 px-6">
          <div className="max-w-4xl mx-auto text-center space-y-4">
            <h2 className="text-2xl sm:text-3xl font-black">{rp.finalCtaHeadline}</h2>
            <p className="text-sm text-zinc-300">
              {formattedDateTime} • {webinar.durationMinutes} minutes
            </p>
            <a
              href="#register-form"
              style={{ backgroundColor: primary }}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-2xl text-white text-sm font-black shadow-lg"
            >
              <span>{rp.finalCtaButtonText || rp.heroCtaText}</span>
              <ArrowRight size={16} />
            </a>
          </div>
        </section>
      )}

      <footer className="border-t border-zinc-200 py-6 px-6 text-center text-xs text-zinc-400 flex items-center justify-center gap-2">
        <ShieldCheck size={14} />
        <span>Hosted by {webinar.businessName} • Encrypted Registration</span>
      </footer>
    </div>
  );
};
