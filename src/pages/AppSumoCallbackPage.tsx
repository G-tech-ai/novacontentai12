import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  ShieldCheck,
  Mail,
  Lock,
  User as UserIcon
} from 'lucide-react';
import { Logo } from '../components/ui/Logo';
import { useAuth } from '../contexts/AuthContext';
import { auth } from '../firebase';
import {
  normalizeAppSumoTier,
  redirectToAppSumoAuthorize,
  getAppSumoRedirectUri,
  getAppSumoBackendBaseUrl,
  AppSumoTier
} from '../utils/appsumoLicensing';

type ExchangeStatus = 'loading' | 'needs_auth' | 'success' | 'error' | 'ready';

interface ExchangeDetails {
  message: string;
  tier?: AppSumoTier;
  plan?: string;
  credits?: number;
  creditsGranted?: number;
  monthlyAllowance?: number;
  nextResetAt?: string;
  licenseKey?: string;
}

interface AppSumoCallbackPageProps {
  onReturnToDashboard?: () => void;
  onReturnHome?: () => void;
}

export const AppSumoCallbackPage: React.FC<AppSumoCallbackPageProps> = ({
  onReturnToDashboard,
  onReturnHome,
}) => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, firebaseUser, appsumoTier, loginWithGoogle, loginWithEmail, signup, refreshUserProfile } = useAuth();

  const [status, setStatus] = useState<ExchangeStatus>('loading');
  const [details, setDetails] = useState<ExchangeDetails>({
    message: 'Verifying your AppSumo authorization code...',
  });
  const [pendingToken, setPendingToken] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'signup' | 'signin'>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [isSubmittingAuth, setIsSubmittingAuth] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const hasProcessedRef = useRef(false);
  const hasClaimedPendingRef = useRef(false);

  const code = searchParams.get('code')?.trim() || '';
  const oauthError = searchParams.get('error')?.trim() || '';
  const oauthErrorDescription = searchParams.get('error_description')?.trim() || '';

  useEffect(() => {
    if (hasProcessedRef.current) return;
    hasProcessedRef.current = true;

    const processExchange = async () => {
      if (oauthError) {
        setStatus('error');
        setDetails({
          message:
            oauthErrorDescription ||
            `AppSumo authorization did not complete (${oauthError}). Please try activating your license again.`,
        });
        return;
      }

      if (!code) {
        setStatus('ready');
        setDetails({
          message:
            'AppSumo OAuth callback endpoint is active and ready. Click "Activate AppSumo License" below to connect your AppSumo purchase.',
        });
        return;
      }

      const backendUrl = getAppSumoBackendBaseUrl();
      const redirectUri = getAppSumoRedirectUri();

      setStatus('loading');
      setDetails({
        message: 'Exchanging AppSumo authorization code with NovaContentAI licensing service...',
      });

      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        const activeFbUser = auth.currentUser;
        if (activeFbUser) {
          try {
            const idToken = await activeFbUser.getIdToken();
            if (idToken) {
              headers.Authorization = `Bearer ${idToken}`;
            }
          } catch {}
        }

        const response = await fetch(`${backendUrl}/api/appsumo/exchange`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            code,
            redirectUri,
            email: activeFbUser?.email || user?.email,
          }),
        });

        const payload = await response.json().catch(() => ({} as Record<string, any>));

        if (!response.ok || payload?.error) {
          setStatus('error');
          setDetails({
            message:
              payload?.error ||
              payload?.message ||
              `License exchange returned HTTP ${response.status}. The authorization code may have expired or already been used.`,
          });
          return;
        }

        const resolvedTier = normalizeAppSumoTier(payload?.appsumoTier ?? payload?.tier);

        if (payload?.requiresAuth && payload?.pendingToken) {
          setPendingToken(payload.pendingToken);
          setStatus('needs_auth');
          setDetails({
            message:
              payload.message ||
              'Your AppSumo license is verified. Create or sign in to your NovaContentAI account below to link it and unlock your monthly recurring credits.',
            tier: resolvedTier !== 'None' ? resolvedTier : undefined,
            plan: payload?.plan,
            creditsGranted: typeof payload?.creditsGranted === 'number' ? payload.creditsGranted : undefined,
            monthlyAllowance: typeof payload?.monthlyAllowance === 'number' ? payload.monthlyAllowance : undefined,
            nextResetAt: typeof payload?.nextResetAt === 'string' ? payload.nextResetAt : undefined,
            licenseKey: payload?.licenseKey,
          });
          return;
        }

        await refreshUserProfile();
        setStatus('success');
        setDetails({
          message:
            payload?.message ||
            'Your AppSumo Lifetime Deal license has been verified and linked to your NovaContentAI account.',
          tier: resolvedTier !== 'None' ? resolvedTier : appsumoTier !== 'None' ? appsumoTier : undefined,
          plan: payload?.plan,
          credits: typeof payload?.credits === 'number' ? payload.credits : undefined,
          creditsGranted: typeof payload?.creditsGranted === 'number' ? payload.creditsGranted : undefined,
          monthlyAllowance: typeof payload?.monthlyAllowance === 'number' ? payload.monthlyAllowance : undefined,
          nextResetAt: typeof payload?.nextResetAt === 'string' ? payload.nextResetAt : undefined,
          licenseKey: payload?.licenseKey,
        });
      } catch (err: unknown) {
        const errMessage =
          err instanceof Error
            ? err.message
            : 'Unable to reach the AppSumo exchange service.';
        setStatus('error');
        setDetails({
          message: `Connection error during AppSumo license exchange: ${errMessage}`,
        });
      }
    };

    processExchange();
  }, [code, oauthError, oauthErrorDescription]);

  // Automatically claim pending AppSumo license once the buyer signs in or signs up with Firebase Auth
  useEffect(() => {
    const activeFbUser = auth.currentUser || firebaseUser;
    if (status !== 'needs_auth' || !pendingToken || !activeFbUser?.uid || hasClaimedPendingRef.current) {
      return;
    }
    hasClaimedPendingRef.current = true;

    const claimPending = async () => {
      const backendUrl = getAppSumoBackendBaseUrl();
      setStatus('loading');
      setDetails((prev) => ({
        ...prev,
        message: `Linking your ${prev.plan || 'AppSumo Lifetime'} license to ${activeFbUser.email || user?.email || 'your account'}...`,
      }));

      try {
        const idToken = await activeFbUser.getIdToken();
        const response = await fetch(`${backendUrl}/api/appsumo/claim-pending`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            pendingToken,
            email: activeFbUser.email || user?.email,
          }),
        });

        const payload = await response.json().catch(() => ({} as Record<string, any>));
        if (!response.ok || payload?.error) {
          hasClaimedPendingRef.current = false;
          setStatus('error');
          setDetails({
            message: payload?.error || 'Could not link AppSumo license to your account.',
          });
          return;
        }

        const resolvedTier = normalizeAppSumoTier(payload?.appsumoTier ?? payload?.tier);
        await refreshUserProfile();
        setPendingToken(null);
        setStatus('success');
        setDetails({
          message: payload?.message || 'Your AppSumo Lifetime Deal is now active on your account.',
          tier: resolvedTier !== 'None' ? resolvedTier : undefined,
          plan: payload?.plan,
          credits: typeof payload?.credits === 'number' ? payload.credits : undefined,
          creditsGranted: typeof payload?.creditsGranted === 'number' ? payload.creditsGranted : undefined,
          monthlyAllowance: typeof payload?.monthlyAllowance === 'number' ? payload.monthlyAllowance : undefined,
          nextResetAt: typeof payload?.nextResetAt === 'string' ? payload.nextResetAt : undefined,
          licenseKey: payload?.licenseKey,
        });
      } catch (err: unknown) {
        hasClaimedPendingRef.current = false;
        setStatus('error');
        setDetails({
          message: err instanceof Error ? err.message : 'Failed to complete license binding.',
        });
      }
    };

    claimPending();
  }, [status, pendingToken, firebaseUser?.uid, user?.uid, user?.email, refreshUserProfile]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!email.trim() || !password.trim()) {
      setAuthError('Please enter your email address and password.');
      return;
    }
    setIsSubmittingAuth(true);
    try {
      const ok =
        authMode === 'signup'
          ? await signup(email.trim(), password, displayName.trim() || undefined, true)
          : await loginWithEmail(email.trim(), password, true);
      if (!ok) {
        setAuthError('Authentication did not complete. Please verify your details and try again.');
      }
    } finally {
      setIsSubmittingAuth(false);
    }
  };

  const handleGoDashboard = () => {
    if (onReturnToDashboard) {
      onReturnToDashboard();
    } else {
      navigate('/');
    }
  };

  const handleGoHome = () => {
    if (onReturnHome) {
      onReturnHome();
    } else {
      navigate('/');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#17191D] flex flex-col justify-between relative overflow-hidden selection:bg-[#FF9B35]/20 selection:text-[#17191D] font-sans">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[640px] h-[360px] rounded-full bg-[#FF9B35]/10 blur-[120px]" />
        <div className="absolute bottom-0 right-0 w-[420px] h-[320px] rounded-full bg-[#F36D78]/10 blur-[120px]" />
      </div>

      {/* Top Header */}
      <header className="relative z-10 border-b border-[#E8E4DC] bg-white/85 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <button
            type="button"
            onClick={handleGoHome}
            className="cursor-pointer flex items-center"
          >
            <Logo />
          </button>

          <button
            type="button"
            onClick={handleGoDashboard}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white hover:bg-[#F2EFE9] border border-[#E8E4DC] text-xs font-semibold text-[#52545A] hover:text-[#17191D] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Dashboard</span>
          </button>
        </div>
      </header>

      {/* Main Centered Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-lg rounded-3xl bg-white border border-[#E8E4DC] shadow-[0_12px_40px_rgba(23,25,29,0.06)] p-7 sm:p-8 space-y-6 text-left relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-nc-gradient" />

          {/* Status Header */}
          <div className="flex items-start gap-4">
            <div className="shrink-0">
              {status === 'loading' && (
                <div className="w-12 h-12 rounded-2xl bg-[#FFF5EC] border border-[#FAD8B8] flex items-center justify-center">
                  <Loader2 className="w-6 h-6 text-[#FF9B35] animate-spin" />
                </div>
              )}
              {status === 'success' && (
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                </div>
              )}
              {(status === 'needs_auth' || status === 'ready') && (
                <div className="w-12 h-12 rounded-2xl bg-[#FFF5EC] border border-[#FAD8B8] flex items-center justify-center">
                  <ShieldCheck className="w-6 h-6 text-[#FF9B35]" />
                </div>
              )}
              {status === 'error' && (
                <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center">
                  <AlertCircle className="w-6 h-6 text-rose-600" />
                </div>
              )}
            </div>

            <div className="space-y-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FFF5EC] border border-[#FAD8B8] text-[10px] font-bold uppercase tracking-wider text-[#C8640A]">
                <Award className="w-3 h-3 text-[#FF9B35]" />
                <span>AppSumo Licensing</span>
              </div>
              <h1 className="text-xl font-bold text-[#17191D] tracking-tight">
                {status === 'loading' && 'Activating AppSumo License...'}
                {status === 'needs_auth' && 'Finish Account Setup to Activate'}
                {status === 'ready' && 'AppSumo Licensing Ready'}
                {status === 'success' && 'AppSumo License Activated'}
                {status === 'error' && 'Activation Could Not Complete'}
              </h1>
            </div>
          </div>

          {/* Status Message Box */}
          <div className="p-4 rounded-2xl bg-[#F8F7F4] border border-[#E8E4DC] space-y-3">
            <p className="text-xs sm:text-sm text-[#52545A] leading-relaxed">
              {details.message}
            </p>

            {(details.tier || details.plan || details.credits !== undefined || details.creditsGranted !== undefined) && (
              <div className="pt-3 border-t border-[#E8E4DC] grid grid-cols-2 gap-3 text-xs">
                {details.tier && (
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-[#777A80] block">
                      License Tier
                    </span>
                    <span className="font-bold text-[#C8640A]">{details.tier}</span>
                  </div>
                )}
                {details.plan && (
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-[#777A80] block">
                      Plan
                    </span>
                    <span className="font-bold text-[#17191D]">{details.plan}</span>
                  </div>
                )}
                {details.credits !== undefined ? (
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-[#777A80] block">
                      Credits Balance
                    </span>
                    <span className="font-mono font-bold text-emerald-700 tabular-nums">
                      {details.credits.toLocaleString()}
                      {details.monthlyAllowance ? ` (${details.monthlyAllowance.toLocaleString()}/mo)` : ''}
                    </span>
                  </div>
                ) : details.creditsGranted !== undefined ? (
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-[#777A80] block">
                      Monthly Allowance
                    </span>
                    <span className="font-mono font-bold text-emerald-700 tabular-nums">
                      +{details.creditsGranted.toLocaleString()} / mo
                    </span>
                  </div>
                ) : null}
                {details.nextResetAt && (
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-[#777A80] block">
                      Next Monthly Reset
                    </span>
                    <span className="font-mono text-[#52545A]">
                      {new Date(details.nextResetAt).toLocaleDateString()}
                    </span>
                  </div>
                )}
                {details.licenseKey && (
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-[#777A80] block">
                      License Key
                    </span>
                    <span className="font-mono text-[#52545A]">{details.licenseKey}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Inline Account Registration / Sign-In for Unauthenticated AppSumo Buyers */}
          {status === 'needs_auth' && (
            <div className="space-y-4 pt-1">
              <div className="flex p-1 rounded-full bg-[#F2EFE9] border border-[#E8E4DC]">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signup');
                    setAuthError(null);
                  }}
                  className={`flex-1 py-2 text-xs font-bold rounded-full transition-colors cursor-pointer ${
                    authMode === 'signup' ? 'bg-[#17191D] text-white shadow-xs' : 'text-[#52545A] hover:text-[#17191D]'
                  }`}
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signin');
                    setAuthError(null);
                  }}
                  className={`flex-1 py-2 text-xs font-bold rounded-full transition-colors cursor-pointer ${
                    authMode === 'signin' ? 'bg-[#17191D] text-white shadow-xs' : 'text-[#52545A] hover:text-[#17191D]'
                  }`}
                >
                  Sign In to Existing
                </button>
              </div>

              <button
                type="button"
                onClick={() => loginWithGoogle()}
                className="w-full py-2.5 px-4 rounded-full bg-[#F8F7F4] hover:bg-[#F2EFE9] border border-[#E8E4DC] text-[#17191D] text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Continue with Google</span>
              </button>

              <div className="relative flex items-center justify-center text-[10px] uppercase tracking-wider text-[#777A80]">
                <span className="border-t border-[#E8E4DC] w-full" />
                <span className="px-3 bg-white shrink-0">or use email</span>
                <span className="border-t border-[#E8E4DC] w-full" />
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-3">
                {authMode === 'signup' && (
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-[#777A80] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Full Name"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E8E4DC] text-xs text-[#17191D] placeholder:text-[#777A80] focus:outline-none focus:border-[#FF9B35]"
                    />
                  </div>
                )}

                <div className="relative">
                  <Mail className="w-4 h-4 text-[#777A80] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email address"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E8E4DC] text-xs text-[#17191D] placeholder:text-[#777A80] focus:outline-none focus:border-[#FF9B35]"
                  />
                </div>

                <div className="relative">
                  <Lock className="w-4 h-4 text-[#777A80] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password (min. 6 characters)"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#F8F7F4] border border-[#E8E4DC] text-xs text-[#17191D] placeholder:text-[#777A80] focus:outline-none focus:border-[#FF9B35]"
                  />
                </div>

                {authError && (
                  <p className="text-xs text-rose-600">{authError}</p>
                )}

                <button
                  type="submit"
                  disabled={isSubmittingAuth}
                  className="w-full py-3 px-4 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shadow-xs"
                >
                  {isSubmittingAuth ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <span>{authMode === 'signup' ? 'Create Account & Activate License' : 'Sign In & Activate License'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </form>
            </div>
          )}

          {/* Actions */}
          {status !== 'needs_auth' && (
            <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
              {(status === 'error' || status === 'ready') && (
                <button
                  type="button"
                  onClick={redirectToAppSumoAuthorize}
                  className="w-full sm:flex-1 py-2.5 px-5 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{status === 'ready' ? 'Activate AppSumo License' : 'Retry AppSumo Connection'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleGoDashboard}
                className="w-full sm:flex-1 py-2.5 px-5 rounded-full bg-[#17191D] hover:bg-[#2a2d35] text-white text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Go to Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </main>

      <footer className="relative z-10 border-t border-[#E8E4DC] bg-white/60 py-5 px-6 text-center text-[11px] text-[#777A80]">
        NovaContentAI · AppSumo Licensing Verification
      </footer>
    </div>
  );
};
