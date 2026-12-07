import React, { useEffect, useState, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Logo } from '../components/ui/Logo';
import { CheckCircle2, AlertTriangle, RotateCw, ArrowRight, Mail, RefreshCw } from 'lucide-react';

interface VerifyEmailPageProps {
  onReturnToDashboard: () => void;
  onReturnHome: () => void;
}

export const VerifyEmailPage: React.FC<VerifyEmailPageProps> = ({
  onReturnToDashboard,
  onReturnHome
}) => {
  const location = useLocation();
  const { user, verifyEmailOwnership, sendVerificationEmail } = useAuth();

  const searchParams = new URLSearchParams(location.search);
  const oobCode = searchParams.get('oobCode') || '';
  const token = searchParams.get('token') || '';
  const codeParam = searchParams.get('code') || '';
  const emailParam = searchParams.get('email') || user?.email || '';

  const [status, setStatus] = useState<'verifying' | 'verified' | 'manual' | 'error'>(() =>
    (oobCode || token || codeParam) ? 'verifying' : 'manual'
  );
  const [message, setMessage] = useState<string>('');
  const [verifiedEmail, setVerifiedEmail] = useState<string>(emailParam);
  const [manualCode, setManualCode] = useState<string>('');
  const [manualEmail, setManualEmail] = useState<string>(emailParam);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);

  const attemptedRef = useRef(false);

  useEffect(() => {
    if (attemptedRef.current) return;
    if (!oobCode && !token && !codeParam) return;
    attemptedRef.current = true;

    const runVerification = async () => {
      setStatus('verifying');
      const result = await verifyEmailOwnership({
        oobCode: oobCode || undefined,
        token: token || undefined,
        code: codeParam || undefined,
        email: emailParam || undefined
      });
      if (result.success) {
        if (result.email) setVerifiedEmail(result.email);
        setMessage(result.message || 'Your email ownership has been verified.');
        setStatus('verified');
      } else {
        setMessage(result.message || 'Verification link is invalid or expired.');
        setStatus('error');
      }
    };

    runVerification();
  }, [oobCode, token, codeParam, emailParam, verifyEmailOwnership]);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    setIsSubmitting(true);
    try {
      const result = await verifyEmailOwnership({
        code: manualCode.trim(),
        email: manualEmail.trim() || undefined
      });
      if (result.success) {
        if (result.email) setVerifiedEmail(result.email);
        setMessage(result.message);
        setStatus('verified');
      } else {
        setMessage(result.message);
        setStatus('error');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    const targetEmail = (manualEmail || verifiedEmail || user?.email || '').trim();
    if (!targetEmail) return;
    setIsResending(true);
    try {
      const res = await sendVerificationEmail({ email: targetEmail });
      setMessage(res.message);
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#17191D] flex flex-col justify-between font-sans">
      <header className="w-full border-b border-[#E8E4DC] bg-white/95 backdrop-blur-md px-6 py-4 flex items-center justify-between">
        <button onClick={onReturnHome} className="cursor-pointer">
          <Logo />
        </button>
        <button
          onClick={onReturnHome}
          className="text-xs font-semibold text-[#52545A] hover:text-[#17191D] transition-colors cursor-pointer"
        >
          Back to Homepage
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md bg-white border border-[#E8E4DC] rounded-3xl p-8 shadow-[0_8px_32px_rgba(23,25,29,0.06)] relative overflow-hidden text-left">
          <div className="absolute top-0 left-0 right-0 h-1 bg-nc-gradient" />

          {status === 'verifying' && (
            <div className="py-8 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FFF5EC] border border-[#FAD8B8] text-[#FF9B35] flex items-center justify-center">
                <RotateCw className="w-7 h-7 animate-spin" />
              </div>
              <h1 className="text-xl font-bold text-[#17191D] tracking-tight">
                Verifying your email ownership...
              </h1>
              <p className="text-xs text-[#52545A]">
                Please wait a moment while we confirm your verification token.
              </p>
            </div>
          )}

          {status === 'verified' && (
            <div className="py-4 text-center space-y-5">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-[#17191D] tracking-tight">
                  Email Verified
                </h1>
                <p className="text-xs text-[#52545A] mt-2 leading-relaxed">
                  {verifiedEmail
                    ? `Ownership of ${verifiedEmail} is confirmed.`
                    : message || 'Ownership of your email address is confirmed.'}
                </p>
              </div>
              <button
                onClick={onReturnToDashboard}
                className="w-full py-3.5 px-5 rounded-full bg-[#17191D] hover:bg-[#2a2d35] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
              >
                <span>Open NovaContentAI Workspace</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {(status === 'manual' || status === 'error') && (
            <div className="space-y-5">
              <div className="flex items-start gap-3">
                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
                  status === 'error'
                    ? 'bg-rose-50 text-rose-600 border-rose-200'
                    : 'bg-[#FFF5EC] text-[#FF9B35] border-[#FAD8B8]'
                }`}>
                  {status === 'error' ? <AlertTriangle className="w-5 h-5" /> : <Mail className="w-5 h-5" />}
                </div>
                <div>
                  <h1 className="text-xl font-bold text-[#17191D] tracking-tight">
                    {status === 'error' ? 'Verification Link Issue' : 'Verify Your Email'}
                  </h1>
                  <p className="text-xs text-[#52545A] mt-1 leading-relaxed">
                    {message || 'Enter your email address and the verification link or 6-digit code from your email. Be sure to check your Spam or Junk folder if you do not see it in your inbox.'}
                  </p>
                </div>
              </div>

              <form onSubmit={handleManualSubmit} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#17191D] uppercase tracking-wider mb-1">
                    EMAIL ADDRESS
                  </label>
                  <input
                    type="email"
                    required
                    value={manualEmail}
                    onChange={(e) => setManualEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E8E4DC] text-xs text-[#17191D] placeholder-[#777A80] focus:outline-hidden focus:border-[#FF9B35]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#17191D] uppercase tracking-wider mb-1">
                    6-DIGIT VERIFICATION CODE
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value.replace(/\s+/g, ''))}
                    placeholder="e.g. 482910"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E8E4DC] text-sm font-mono tracking-[0.2em] text-[#17191D] placeholder-[#777A80] focus:outline-hidden focus:border-[#FF9B35]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 px-4 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-all shadow-xs"
                >
                  {isSubmitting ? <RotateCw className="w-4 h-4 animate-spin" /> : <span>Verify Email Ownership</span>}
                </button>
              </form>

              <div className="flex items-center justify-between pt-2 border-t border-[#E8E4DC]">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={isResending || !manualEmail.trim()}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C8640A] hover:underline cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isResending ? 'animate-spin' : ''}`} />
                  <span>{isResending ? 'Sending...' : 'Resend Verification Email'}</span>
                </button>
                <button
                  type="button"
                  onClick={onReturnToDashboard}
                  className="text-xs font-semibold text-[#52545A] hover:text-[#17191D] cursor-pointer"
                >
                  Go to Workspace
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="w-full border-t border-[#E8E4DC] bg-white/60 py-5 px-6 text-center text-xs text-[#777A80]">
        © {new Date().getFullYear()} NovaContentAI Inc.
      </footer>
    </div>
  );
};
