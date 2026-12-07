import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { Mail, CheckCircle2, RotateCw, ArrowRight, RefreshCw, AlertCircle, ShieldCheck } from 'lucide-react';

interface EmailVerificationStepProps {
  email: string;
  onVerified: () => void;
  onContinueLater?: () => void;
  compact?: boolean;
}

export const EmailVerificationStep: React.FC<EmailVerificationStepProps> = ({
  email,
  onVerified,
  onContinueLater,
  compact = false
}) => {
  const {
    sendVerificationEmail,
    verifyEmailOwnership,
    checkEmailVerificationStatus,
    verificationDeliveryInfo
  } = useAuth();

  const [code, setCode] = useState('');
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = setInterval(() => {
      setCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSec]);

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    const cleaned = code.trim();
    if (!cleaned || cleaned.length < 6) {
      setErrorMsg('Please enter the 6-digit verification code from your email.');
      return;
    }

    setIsVerifyingCode(true);
    try {
      const result = await verifyEmailOwnership({ code: cleaned, email });
      if (result.success) {
        setStatusMsg(result.message || 'Email ownership verified!');
        setTimeout(() => onVerified(), 400);
      } else {
        setErrorMsg(result.message || 'Invalid or expired verification code.');
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to verify code.');
    } finally {
      setIsVerifyingCode(false);
    }
  };

  const handleCheckStatus = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setIsCheckingStatus(true);
    try {
      const verified = await checkEmailVerificationStatus();
      if (verified) {
        setStatusMsg('Email ownership confirmed!');
        setTimeout(() => onVerified(), 350);
      } else {
        setErrorMsg('Not verified yet. Please check your inbox—including your Spam or Junk folder—and click the verification link or enter your 6-digit code.');
      }
    } finally {
      setIsCheckingStatus(false);
    }
  };

  const handleResend = async () => {
    if (cooldownSec > 0 || isResending) return;
    setErrorMsg(null);
    setStatusMsg(null);
    setIsResending(true);
    try {
      const res = await sendVerificationEmail({ email });
      if (res.emailSent) {
        setStatusMsg(`Verification email resent to ${email}. Please check your inbox as well as your Spam or Junk folder.`);
      } else {
        setStatusMsg(res.message);
      }
      setCooldownSec(30);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not resend verification email.');
    } finally {
      setIsResending(false);
    }
  };

  const deliveryMessage = verificationDeliveryInfo?.message;
  const emailSent = verificationDeliveryInfo?.sent;

  return (
    <div className={compact ? 'space-y-4 text-left' : 'space-y-5 text-left'}>
      <div className="flex items-start gap-3.5 p-4 rounded-2xl bg-[#FFF5EC] border border-[#FF9B35]/30">
        <div className="w-10 h-10 rounded-full bg-nc-gradient text-white flex items-center justify-center shrink-0 shadow-xs">
          <Mail className="w-5 h-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#FF9B35]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Verify Account Ownership</span>
          </div>
          <h3 className="text-base font-extrabold text-[#17191D] mt-0.5">
            Verify your email — check inbox, Spam, or Junk
          </h3>
          <p className="text-xs text-[#52545A] leading-relaxed mt-1">
            {emailSent !== false ? (
              <>
                We sent a verification notification to{' '}
                <span className="font-bold text-[#17191D] break-all">{email}</span>.
                Click the verification link in that email or enter the 6-digit code below.{' '}
                <strong className="font-semibold text-[#17191D]">
                  If you don&apos;t see it in your inbox within a minute, please check your Spam or Junk folder.
                </strong>
              </>
            ) : (
              deliveryMessage || `Verification is pending for ${email}. Please check your inbox, Spam, or Junk folder.`
            )}
          </p>
        </div>
      </div>

      {emailSent !== false && (
        <div className="p-3 rounded-xl bg-[#F8F7F4] border border-[#E8E4DC] text-[11px] text-[#52545A] flex items-start gap-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#FF9B35]" />
          <span>
            <strong className="font-semibold text-[#17191D]">Tip:</strong> Verification emails can sometimes be filtered into <strong className="font-semibold text-[#17191D]">Spam</strong> or <strong className="font-semibold text-[#17191D]">Junk</strong>. If found there, mark it as &quot;Not spam&quot; so you can click the link directly.
          </span>
        </div>
      )}

      {emailSent === false && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <span>
            No active outbound email provider was detected on this server. To dispatch real verification links automatically, enable Email/Password sign-in in Firebase Console (Authentication → Sign-in method) and add this domain under Authorized domains, or configure <code>RESEND_API_KEY</code> / <code>SMTP_*</code> environment variables.
          </span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
          {errorMsg}
        </div>
      )}

      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      <form onSubmit={handleVerifyCode} className="space-y-3">
        <div>
          <label className="block text-[11px] font-bold text-[#17191D] uppercase tracking-wider mb-1.5">
            6-DIGIT VERIFICATION CODE (IF PROVIDED IN EMAIL)
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              inputMode="numeric"
              maxLength={10}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\s+/g, ''))}
              placeholder="e.g. 482910"
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-[#E8E4DC] text-sm font-mono tracking-[0.2em] text-[#17191D] placeholder-[#777A80]/50 focus:outline-hidden focus:border-[#FF9B35]"
            />
            <button
              type="submit"
              disabled={isVerifyingCode || !code.trim()}
              className="px-5 py-2.5 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {isVerifyingCode ? (
                <RotateCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <>
                  <span>Verify Code</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      <div className="space-y-2.5 pt-1">
        <button
          type="button"
          onClick={handleCheckStatus}
          disabled={isCheckingStatus}
          className="w-full py-3 px-5 rounded-full font-bold text-xs bg-[#17191D] hover:bg-[#2a2d35] text-white flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
        >
          {isCheckingStatus ? (
            <>
              <RotateCw className="w-3.5 h-3.5 animate-spin" />
              <span>Checking verification status...</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>I Clicked the Verification Link — Continue</span>
            </>
          )}
        </button>

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={handleResend}
            disabled={isResending || cooldownSec > 0}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF9B35] hover:text-[#F36D78] disabled:text-[#777A80] cursor-pointer disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isResending ? 'animate-spin' : ''}`} />
            <span>
              {cooldownSec > 0
                ? `Resend available in ${cooldownSec}s`
                : isResending
                  ? 'Sending...'
                  : 'Resend Verification Email'}
            </span>
          </button>

          {onContinueLater && (
            <button
              type="button"
              onClick={onContinueLater}
              className="text-xs font-semibold text-[#777A80] hover:text-[#17191D] underline cursor-pointer"
            >
              Continue for now
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
