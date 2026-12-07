import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { ArrowRight, ShieldCheck, CheckCircle2, Lock, Mail, User, Eye, EyeOff, RotateCw, Check, Ticket, Sparkles } from 'lucide-react';
import { Logo } from '../ui/Logo';
import { safeStorage } from '../../utils/safeStorage';
import { ActivateAppSumoButton } from './ActivateAppSumoButton';
import { EmailVerificationStep } from './EmailVerificationStep';
import { auth } from '../../firebase';

interface AuthSplitViewProps {
  initialMode?: 'signin' | 'signup' | 'forgot';
  onSuccess: () => void;
  onBackToHome: () => void;
}

export const AuthSplitView: React.FC<AuthSplitViewProps> = ({ 
  initialMode = 'signin',
  onSuccess, 
  onBackToHome 
}) => {
  const { 
    loginWithGoogle, 
    loginWithEmail, 
    signup, 
    sendPasswordReset, 
    redeemCode, 
    loading,
    authError,
    clearAuthError,
    rememberMe,
    setRememberMe,
    rememberedEmail,
    emailVerified,
    pendingVerificationEmail,
    dismissVerificationPrompt
  } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [verifiedCodeInfo, setVerifiedCodeInfo] = useState<{ plan: string; credits: number; message: string } | null>(null);
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  const [showPromoInput, setShowPromoInput] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedEmailAuth, setSubmittedEmailAuth] = useState(false);
  const [pendingIdea, setPendingIdea] = useState<string>(() => {
    try {
      return safeStorage.getItem('novacontent_pending_idea') || safeStorage.getItem('novacontent_onboarding_draft_idea') || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (rememberedEmail) {
      setEmail(rememberedEmail);
    }
  }, [rememberedEmail]);

  useEffect(() => {
    if (submittedEmailAuth && emailVerified && !pendingVerificationEmail) {
      onSuccess();
    }
  }, [submittedEmailAuth, emailVerified, pendingVerificationEmail, onSuccess]);

  // Code verification handler
  const handleVerifyCode = async () => {
    if (!promoCode.trim()) {
      setErrorMessage('Please enter a redemption or license code.');
      return;
    }

    const fbUser = auth.currentUser;
    if (!fbUser) {
      setErrorMessage(null);
      setSuccessMessage(`Voucher "${promoCode.trim()}" queued — it will verify and activate automatically as soon as you sign in.`);
      return;
    }

    setIsVerifyingCode(true);
    setErrorMessage(null);
    try {
      const token = await fbUser.getIdToken();
      const res = await fetch('/api/verify-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ code: promoCode.trim() })
      });
      const data = await res.json();
      if (res.ok && data.valid) {
        setVerifiedCodeInfo({
          plan: data.plan,
          credits: data.credits,
          message: data.message
        });
        setSuccessMessage(`Valid code! ${data.plan} (${data.credits.toLocaleString()} credits) ready to activate.`);
      } else {
        setErrorMessage(data.error || data.message || 'Invalid redemption code.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error verifying license code.');
    } finally {
      setIsVerifyingCode(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    clearAuthError();

    if (!email || !email.includes('@')) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }

    if (mode === 'forgot') {
      setIsSubmitting(true);
      try {
        const ok = await sendPasswordReset(email);
        if (ok) {
          setSuccessMessage(`Password reset link dispatched to ${email}. Please check your inbox.`);
        }
      } catch (err: any) {
        setErrorMessage(err.message || 'Failed to send password reset');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!password || password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      let success = false;
      if (mode === 'signup') {
        success = await signup(email, password, fullName || undefined, rememberMe);
      } else {
        success = await loginWithEmail(email, password, rememberMe);
      }

      if (success) {
        if (promoCode.trim()) {
          await redeemCode(promoCode.trim());
        }
        setSubmittedEmailAuth(true);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to authenticate');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSSO = async () => {
    setErrorMessage(null);
    clearAuthError();
    setIsSubmitting(true);
    try {
      const success = await loginWithGoogle(email.includes('@') ? email : undefined);
      if (success) {
        if (promoCode.trim()) {
          await redeemCode(promoCode.trim());
        }
        onSuccess();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Google sign-in error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#17191D] flex flex-col justify-between selection:bg-[#FF9B35]/20 selection:text-[#17191D]">
      {/* Top Bar */}
      <header className="w-full border-b border-[#E8E4DC] bg-[#F8F7F4]/90 backdrop-blur-md px-6 py-4 flex items-center justify-between">
        <button onClick={onBackToHome} className="cursor-pointer">
          <Logo />
        </button>
        <div className="flex items-center gap-4">
          <button
            onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
            className="text-xs font-semibold text-[#17191D] hover:text-[#FF9B35] transition-colors cursor-pointer"
          >
            {mode === 'signin' ? 'Create an account' : 'Already have an account? Sign in'}
          </button>
          <button
            onClick={onBackToHome}
            className="text-xs font-semibold text-[#777A80] hover:text-[#17191D] transition-colors cursor-pointer"
          >
            Back to Homepage
          </button>
        </div>
      </header>

      {/* Main Split Content */}
      <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 flex-1 flex items-center justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 w-full items-start">
          
          {/* LEFT COLUMN: Clean White Auth Card */}
          <div className="lg:col-span-6 bg-white border border-[#E8E4DC] rounded-3xl p-8 sm:p-10 shadow-[0_24px_60px_-24px_rgba(23,25,29,0.12)] text-left relative overflow-hidden">
            {/* Top warm orange-to-coral accent border */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-nc-gradient" />

            {pendingVerificationEmail && !emailVerified ? (
              <EmailVerificationStep
                email={pendingVerificationEmail}
                onVerified={onSuccess}
                onContinueLater={() => {
                  dismissVerificationPrompt();
                  onSuccess();
                }}
              />
            ) : (
            <>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#FF9B35] mb-3">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Secure Cloud Authentication</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#17191D] tracking-tight mb-2">
              {mode === 'signin' && 'Sign in to NovaContentAI'}
              {mode === 'signup' && 'Create your Nova account'}
              {mode === 'forgot' && 'Reset your password'}
            </h1>
            <p className="text-xs sm:text-sm text-[#777A80] leading-relaxed mb-5">
              {mode === 'signin' && 'Access your business launchpad, persistent blueprints, and marketing campaigns.'}
              {mode === 'signup' && 'Get started with 300 free AI business credits and launch your autonomous growth pipeline.'}
              {mode === 'forgot' && 'Enter your registered email and we will dispatch a secure password reset link.'}
            </p>

            {/* Business Idea Prompt from Home Page */}
            {pendingIdea && (
              <div className="mb-5 p-3.5 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] flex items-start gap-2.5 text-left animate-in fade-in duration-200">
                <div className="w-6 h-6 rounded-lg bg-nc-gradient text-white flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                  <Sparkles size={13} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] font-bold text-[#FF9B35] uppercase tracking-wider">
                    Your Business Idea:
                  </div>
                  <p className="text-xs font-semibold text-[#17191D] truncate mt-0.5">
                    "{pendingIdea}"
                  </p>
                  <p className="text-[10px] text-[#777A80] mt-0.5">
                    {mode === 'signup' ? 'Create an account to start building this project immediately.' : 'Sign in to continue building this project.'}
                  </p>
                </div>
              </div>
            )}

            {/* Mode Tab Switcher */}
            {mode !== 'forgot' && (
              <div className="flex p-1 bg-[#F8F7F4] border border-[#E8E4DC] rounded-full mb-6 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => { setMode('signin'); setErrorMessage(null); setSuccessMessage(null); clearAuthError(); }}
                  className={`flex-1 py-2 rounded-full transition-all cursor-pointer ${
                    mode === 'signin'
                      ? 'bg-[#17191D] text-white shadow-xs font-semibold'
                      : 'text-[#777A80] hover:text-[#17191D]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => { setMode('signup'); setErrorMessage(null); setSuccessMessage(null); clearAuthError(); }}
                  className={`flex-1 py-2 rounded-full transition-all cursor-pointer ${
                    mode === 'signup'
                      ? 'bg-[#17191D] text-white shadow-xs font-semibold'
                      : 'text-[#777A80] hover:text-[#17191D]'
                  }`}
                >
                  Sign Up (Create Account)
                </button>
              </div>
            )}

            {/* Error / Success Banners */}
            {(errorMessage || authError) && (
              <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                {errorMessage || authError}
              </div>
            )}
            {successMessage && (
              <div className="mb-5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 font-medium flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{successMessage}</span>
              </div>
            )}

            {/* Google SSO Button */}
            <button
              type="button"
              onClick={handleGoogleSSO}
              disabled={loading || isSubmitting}
              className="w-full py-3.5 px-4 rounded-full font-semibold text-xs bg-white hover:bg-[#F8F7F4] text-[#17191D] border border-[#E8E4DC] shadow-2xs flex items-center justify-center gap-3 transition-all hover:border-[#17191D]/40 cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
              </svg>
              <span>Continue with Google</span>
            </button>

            {/* AppSumo OAuth Licensing */}
            <div className="mt-2.5">
              <ActivateAppSumoButton variant="obsidian" fullWidth />
            </div>

            {/* Divider */}
            <div className="relative flex items-center justify-center my-6">
              <div className="border-t border-[#E8E4DC] w-full" />
              <span className="bg-white px-3 text-[10px] text-[#777A80] font-semibold uppercase tracking-wider whitespace-nowrap">
                Or with email &amp; password
              </span>
              <div className="border-t border-[#E8E4DC] w-full" />
            </div>

            {/* Email / Password Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label className="block text-[11px] font-semibold text-[#17191D] uppercase tracking-wider mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Alex Johnson"
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E8E4DC] text-xs text-[#17191D] placeholder-[#777A80]/70 focus:outline-hidden focus:border-[#17191D] focus:bg-white transition-colors"
                    />
                    <User className="w-4 h-4 absolute left-3 top-3 text-[#777A80]" />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-[#17191D] uppercase tracking-wider mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    required
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E8E4DC] text-xs text-[#17191D] placeholder-[#777A80]/70 focus:outline-hidden focus:border-[#17191D] focus:bg-white transition-colors"
                  />
                  <Mail className="w-4 h-4 absolute left-3 top-3 text-[#777A80]" />
                </div>
              </div>

              {mode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-[11px] font-semibold text-[#17191D] uppercase tracking-wider">
                      Password
                    </label>
                    {mode === 'signin' && (
                      <button
                        type="button"
                        onClick={() => { setMode('forgot'); setErrorMessage(null); setSuccessMessage(null); }}
                        className="text-[11px] font-semibold text-[#FF9B35] hover:text-[#F36D78] cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      required
                      className="w-full pl-9 pr-10 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E8E4DC] text-xs text-[#17191D] placeholder-[#777A80]/70 focus:outline-hidden focus:border-[#17191D] focus:bg-white transition-colors"
                    />
                    <Lock className="w-4 h-4 absolute left-3 top-3 text-[#777A80]" />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3 text-[#777A80] hover:text-[#17191D] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {/* Remember Password Checkbox */}
              {mode !== 'forgot' && (
                <div className="flex items-center justify-between pt-0.5">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-3.5 h-3.5 rounded-sm border-[#E8E4DC] text-[#17191D] focus:ring-[#17191D] cursor-pointer accent-[#17191D]"
                    />
                    <span className="text-xs text-[#777A80]">
                      Remember password &amp; keep me signed in
                    </span>
                  </label>
                </div>
              )}

              {/* PROMINENT REDEMPTION / LICENSE CODE SPACE */}
              <div className="pt-2 border-t border-[#E8E4DC]">
                <div className="flex items-center justify-between mb-2">
                  <button
                    type="button"
                    onClick={() => setShowPromoInput(!showPromoInput)}
                    className="flex items-center gap-1.5 text-xs font-semibold text-[#17191D] hover:text-[#FF9B35] cursor-pointer"
                  >
                    <Ticket className="w-3.5 h-3.5 text-[#FF9B35]" />
                    <span>Have a DealMirror or Partner License Code?</span>
                  </button>
                  <span className="text-[10px] font-mono text-[#777A80] uppercase">OPTIONAL</span>
                </div>

                {(showPromoInput || promoCode) && (
                  <div className="p-3 bg-[#F8F7F4] border border-[#E8E4DC] rounded-xl space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={promoCode}
                        onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                        placeholder="e.g. DM-VIP-2026 or DEALMIRROR-25K"
                        className="flex-1 px-3 py-2 rounded-lg bg-white border border-[#E8E4DC] text-xs text-[#17191D] placeholder-[#777A80]/60 focus:outline-hidden focus:border-[#17191D] font-mono uppercase"
                      />
                      <button
                        type="button"
                        onClick={handleVerifyCode}
                        disabled={isVerifyingCode || !promoCode.trim()}
                        className="px-3.5 py-2 rounded-lg bg-white border border-[#E8E4DC] text-xs font-semibold text-[#17191D] hover:bg-[#F2EFE9] transition-colors cursor-pointer shadow-2xs disabled:opacity-50"
                      >
                        {isVerifyingCode ? 'Checking...' : 'Verify'}
                      </button>
                    </div>

                    {verifiedCodeInfo && (
                      <div className="text-[11px] text-emerald-700 bg-emerald-50 p-2 rounded-lg border border-emerald-200 font-medium flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>{verifiedCodeInfo.plan} ({verifiedCodeInfo.credits.toLocaleString()} Credits)</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={loading || isSubmitting}
                className="w-full py-3.5 px-5 rounded-full font-semibold text-xs sm:text-sm bg-[#17191D] hover:bg-[#2A2D33] text-white shadow-[0_10px_24px_-10px_rgba(23,25,29,0.42)] flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <RotateCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <span>
                      {mode === 'signin' && 'Sign In to Workspace'}
                      {mode === 'signup' && 'Create Account & Start Building'}
                      {mode === 'forgot' && 'Send Password Reset Email'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Back button if in forgot password mode */}
            {mode === 'forgot' && (
              <div className="mt-5 text-center">
                <button
                  type="button"
                  onClick={() => { setMode('signin'); setErrorMessage(null); setSuccessMessage(null); }}
                  className="text-xs font-semibold text-[#17191D] hover:text-[#FF9B35] cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>
            )}
            </>
            )}
          </div>

          {/* RIGHT COLUMN: Persistent Cloud Workspace Overview */}
          <div className="lg:col-span-6 space-y-6 text-left pt-2">
            <div>
              <div className="text-xs font-semibold text-[#FF9B35] mb-2">
                Persistent Cloud Workspace
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#17191D] tracking-tight leading-tight">
                One unified pipeline. All business deliverables automatically synced to your account.
              </h2>
            </div>

            {/* 4 Feature Items */}
            <div className="space-y-3">
              {[
                {
                  title: 'Conversational Business Co-Founder',
                  desc: 'Natural discovery dialogue that designs your business model, ICP, and pricing structure.'
                },
                {
                  title: 'Brand Identity & Vector Kits',
                  desc: 'Custom SVG logos, typography tokens, and high-converting color palettes.'
                },
                {
                  title: 'Standalone Page Architect',
                  desc: 'Production-ready code with responsive desktop, tablet, and mobile layouts.'
                },
                {
                  title: 'Campaign Studio & Creative Suite',
                  desc: 'Multi-aspect ratio ad creatives, high-converting social copy, and automated lead capture.'
                }
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl bg-white border border-[#E8E4DC] shadow-[0_6px_20px_-14px_rgba(23,25,29,0.08)] flex items-start gap-3.5"
                >
                  <div className="w-7 h-7 rounded-full bg-[#17191D] text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-[#17191D] mb-0.5">{item.title}</h3>
                    <p className="text-xs text-[#777A80] leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between text-xs text-[#777A80] pt-2 px-1">
              <span>Auto-saved to Firestore database</span>
              <span className="font-semibold text-[#17191D]">Pick up exactly where you left off</span>
            </div>
          </div>

        </div>
      </main>

      {/* Footer */}
      <footer className="w-full border-t border-[#E8E4DC] py-6 px-6 text-center text-xs text-[#777A80]">
        © {new Date().getFullYear()} NovaContentAI Inc. All rights reserved.
      </footer>
    </div>
  );
};
