import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { X, ArrowRight, RotateCw, Eye, EyeOff, Lock, Mail, User, ShieldCheck, Check, Ticket } from 'lucide-react';
import { ActivateAppSumoButton } from './ActivateAppSumoButton';
import { EmailVerificationStep } from './EmailVerificationStep';
import { auth } from '../../firebase';

export const AuthModal: React.FC = () => {
  const { 
    isAuthModalOpen, 
    closeAuthModal, 
    loginWithGoogle, 
    loginWithEmail, 
    signup, 
    sendPasswordReset,
    redeemCode,
    loading, 
    authError,
    clearAuthError,
    authModalInitialTab,
    rememberMe,
    setRememberMe,
    rememberedEmail,
    emailVerified,
    pendingVerificationEmail,
    dismissVerificationPrompt
  } = useAuth();

  const [activeTab, setActiveTab] = useState<'signin' | 'signup' | 'forgot'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [showPromoInput, setShowPromoInput] = useState(false);
  const [verifiedPromo, setVerifiedPromo] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  useEffect(() => {
    if (isAuthModalOpen) {
      setActiveTab(authModalInitialTab || 'signin');
      setErrorNotice(null);
      setSuccessNotice(null);
      clearAuthError();
      if (rememberedEmail) {
        setEmail(rememberedEmail);
      }
    }
  }, [isAuthModalOpen, authModalInitialTab, rememberedEmail, clearAuthError]);

  if (!isAuthModalOpen) return null;

  const handleVerifyCode = async () => {
    if (!promoCode.trim()) return;
    setErrorNotice(null);
    const fbUser = auth.currentUser;
    if (!fbUser) {
      setSuccessNotice(`Voucher "${promoCode.trim()}" queued — it will be verified and redeemed automatically after you sign in.`);
      return;
    }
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
        setVerifiedPromo(data.plan);
        setSuccessNotice(`Valid code: ${data.plan} (${data.credits.toLocaleString()} credits)`);
      } else {
        setErrorNotice(data.error || data.message || 'Invalid code.');
      }
    } catch {
      setErrorNotice('Error checking code.');
    }
  };

  const handleGoogleSignIn = async () => {
    setIsSubmitting(true);
    setErrorNotice(null);
    clearAuthError();
    try {
      const ok = await loginWithGoogle(email.includes('@') ? email : undefined);
      if (ok) {
        if (promoCode.trim()) {
          await redeemCode(promoCode.trim());
        }
        closeAuthModal();
      }
    } catch (err: any) {
      setErrorNotice(err.message || 'Google sign-in encountered an issue.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorNotice(null);
    setSuccessNotice(null);
    clearAuthError();

    if (!email || !email.includes('@')) {
      setErrorNotice('Please enter a valid email address.');
      return;
    }

    if (activeTab === 'forgot') {
      setIsSubmitting(true);
      try {
        const sent = await sendPasswordReset(email);
        if (sent) {
          setSuccessNotice(`Password reset instructions sent to ${email}`);
        }
      } catch (err: any) {
        setErrorNotice(err.message || 'Failed to dispatch reset email.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!password || password.length < 6) {
      setErrorNotice('Password must be at least 6 characters long.');
      return;
    }

    setIsSubmitting(true);
    try {
      let ok = false;
      if (activeTab === 'signup') {
        ok = await signup(email, password, fullName || undefined, rememberMe);
      } else {
        ok = await loginWithEmail(email, password, rememberMe);
      }

      if (ok) {
        if (promoCode.trim()) {
          await redeemCode(promoCode.trim());
        }
      }
    } catch (err: any) {
      setErrorNotice(err.message || 'Authentication failed. Please verify credentials.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const showVerificationStep = Boolean(pendingVerificationEmail && !emailVerified);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
      <div 
        className="relative w-full max-w-md bg-white border border-[#E8E4DC] rounded-3xl shadow-2xl p-6 sm:p-7 text-left overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Warm orange-to-coral accent highlight on top edge */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-nc-gradient" />

        {/* Close Button */}
        <button
          onClick={closeAuthModal}
          className="absolute top-4 right-4 p-1.5 text-[#777A80] hover:text-[#17191D] rounded-full hover:bg-[#F8F7F4] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Top Header Badge */}
        {!showVerificationStep && (
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-9 h-9 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] flex items-center justify-center text-[#FF9B35]">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[#17191D]">
              {activeTab === 'signin' && 'Sign in to Nova'}
              {activeTab === 'signup' && 'Create Your Nova Account'}
              {activeTab === 'forgot' && 'Reset Your Password'}
            </h3>
            <p className="text-[11px] text-[#777A80]">
              {activeTab === 'signin' && 'Sign in to access your business launchpad & workspace.'}
              {activeTab === 'signup' && 'Get started with 300 free AI business credits.'}
              {activeTab === 'forgot' && 'We will send you a secure link to reset your password.'}
            </p>
          </div>
        </div>
        )}

        {showVerificationStep && pendingVerificationEmail ? (
          <EmailVerificationStep
            email={pendingVerificationEmail}
            compact
            onVerified={closeAuthModal}
            onContinueLater={() => {
              dismissVerificationPrompt();
              closeAuthModal();
            }}
          />
        ) : (
        <>

        {/* Tab Switcher (Sign In vs Sign Up) */}
        {activeTab !== 'forgot' && (
          <div className="flex p-1 bg-[#F8F7F4] border border-[#E8E4DC] rounded-full mb-4 text-xs font-semibold">
            <button
              type="button"
              onClick={() => { setActiveTab('signin'); setErrorNotice(null); clearAuthError(); }}
              className={`flex-1 py-1.5 rounded-full transition-all cursor-pointer ${
                activeTab === 'signin'
                  ? 'bg-[#17191D] text-white shadow-xs'
                  : 'text-[#777A80] hover:text-[#17191D]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab('signup'); setErrorNotice(null); clearAuthError(); }}
              className={`flex-1 py-1.5 rounded-full transition-all cursor-pointer ${
                activeTab === 'signup'
                  ? 'bg-[#17191D] text-white shadow-xs'
                  : 'text-[#777A80] hover:text-[#17191D]'
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        {/* Google SSO Button */}
        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={isSubmitting || loading}
          className="w-full py-2.5 px-3 rounded-full border border-[#E8E4DC] bg-white hover:bg-[#F8F7F4] text-[#17191D] text-xs font-semibold flex items-center justify-center gap-2.5 transition-all shadow-2xs cursor-pointer group"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
          </svg>
          <span>Continue with Google</span>
        </button>

        <div className="mt-2">
          <ActivateAppSumoButton variant="obsidian" fullWidth />
        </div>

        {/* Divider: OR EMAIL */}
        <div className="relative flex items-center justify-center my-4">
          <div className="border-t border-[#E8E4DC] w-full" />
          <span className="bg-white px-3 text-[10px] text-[#777A80] font-semibold uppercase tracking-wider whitespace-nowrap">
            Or with email
          </span>
          <div className="border-t border-[#E8E4DC] w-full" />
        </div>

        {/* Notifications */}
        {(errorNotice || authError) && (
          <div className="mb-3 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-600 font-medium">
            {errorNotice || authError}
          </div>
        )}
        {successNotice && (
          <div className="mb-3 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 font-medium flex items-center gap-2">
            <Check className="w-3.5 h-3.5" />
            <span>{successNotice}</span>
          </div>
        )}

        {/* Email & Password Form */}
        <form onSubmit={handleSubmit} className="space-y-3">
          {activeTab === 'signup' && (
            <div>
              <label className="block text-[11px] font-semibold text-[#17191D] uppercase tracking-wider mb-1">
                Full Name
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Alex Johnson"
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F8F7F4] border border-[#E8E4DC] text-xs text-[#17191D] placeholder-[#777A80]/70 focus:outline-hidden focus:border-[#17191D] focus:bg-white transition-colors"
                />
                <User className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#777A80]" />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold text-[#17191D] uppercase tracking-wider mb-1">
              Email Address
            </label>
            <div className="relative">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                required
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#F8F7F4] border border-[#E8E4DC] text-xs text-[#17191D] placeholder-[#777A80]/70 focus:outline-hidden focus:border-[#17191D] focus:bg-white transition-colors"
              />
              <Mail className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#777A80]" />
            </div>
          </div>

          {activeTab !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-semibold text-[#17191D] uppercase tracking-wider">
                  Password
                </label>
                {activeTab === 'signin' && (
                  <button
                    type="button"
                    onClick={() => { setActiveTab('forgot'); setErrorNotice(null); }}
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
                  className="w-full pl-9 pr-9 py-2 rounded-xl bg-[#F8F7F4] border border-[#E8E4DC] text-xs text-[#17191D] placeholder-[#777A80]/70 focus:outline-hidden focus:border-[#17191D] focus:bg-white transition-colors"
                />
                <Lock className="w-3.5 h-3.5 absolute left-3 top-2.5 text-[#777A80]" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-2.5 text-[#777A80] hover:text-[#17191D] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          )}

          {/* Remember Password Checkbox */}
          {activeTab !== 'forgot' && (
            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-3.5 h-3.5 rounded-sm border-[#E8E4DC] text-[#17191D] focus:ring-[#17191D] cursor-pointer accent-[#17191D]"
                />
                <span className="text-xs text-[#777A80]">
                  Remember password &amp; device
                </span>
              </label>
            </div>
          )}

          {/* REDEMPTION CODE SPACE IN MODAL */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowPromoInput(!showPromoInput)}
              className="flex items-center gap-1.5 text-[11px] font-semibold text-[#17191D] hover:text-[#FF9B35] cursor-pointer"
            >
              <Ticket className="w-3 h-3 text-[#FF9B35]" />
              <span>Have a DealMirror or license voucher?</span>
            </button>

            {(showPromoInput || promoCode) && (
              <div className="mt-2 flex gap-1.5">
                <input
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                  placeholder="e.g. DM-VIP-2026"
                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#E8E4DC] text-xs font-mono uppercase focus:outline-hidden focus:border-[#17191D]"
                />
                <button
                  type="button"
                  onClick={handleVerifyCode}
                  className="px-2.5 py-1.5 rounded-lg bg-[#F8F7F4] border border-[#E8E4DC] text-[11px] font-semibold text-[#17191D] hover:bg-[#F2EFE9] cursor-pointer"
                >
                  Verify
                </button>
              </div>
            )}
            {verifiedPromo && (
              <span className="block text-[10px] text-emerald-600 font-bold mt-1">
                ✓ Code activated: {verifiedPromo}
              </span>
            )}
          </div>

          {/* Submit CTA */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting || loading}
              className="w-full py-2.5 px-4 rounded-full text-xs font-semibold bg-[#17191D] hover:bg-[#2A2D33] text-white shadow-[0_10px_24px_-10px_rgba(23,25,29,0.42)] flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <RotateCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  <span>
                    {activeTab === 'signin' && 'Sign In to Workspace'}
                    {activeTab === 'signup' && 'Create Free Account'}
                    {activeTab === 'forgot' && 'Send Reset Instructions'}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </form>

        {/* Back to sign in if in forgot mode */}
        {activeTab === 'forgot' && (
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => { setActiveTab('signin'); setErrorNotice(null); setSuccessNotice(null); }}
              className="text-xs font-semibold text-[#17191D] hover:text-[#FF9B35] cursor-pointer"
            >
              Back to Sign In
            </button>
          </div>
        )}

        {/* Bottom Switch between Sign In and Sign Up */}
        {activeTab !== 'forgot' && (
          <div className="mt-4 pt-3 border-t border-[#E8E4DC] text-center text-xs text-[#777A80]">
            {activeTab === 'signin' ? (
              <span>
                Don't have an account?{' '}
                <button
                  type="button"
                  onClick={() => { setActiveTab('signup'); setErrorNotice(null); clearAuthError(); }}
                  className="font-semibold text-[#17191D] hover:text-[#FF9B35] cursor-pointer"
                >
                  Create one now
                </button>
              </span>
            ) : (
              <span>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => { setActiveTab('signin'); setErrorNotice(null); clearAuthError(); }}
                  className="font-semibold text-[#17191D] hover:text-[#FF9B35] cursor-pointer"
                >
                  Sign in
                </button>
              </span>
            )}
          </div>
        )}
        </>
        )}
      </div>
    </div>
  );
};
