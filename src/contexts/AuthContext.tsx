import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { toast } from 'react-toastify';
import { safeStorage } from '../utils/safeStorage';
import { 
  auth, 
  db, 
  googleProvider,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut, 
  sendPasswordResetEmail, 
  sendEmailVerification,
  applyActionCode,
  reload,
  updateProfile,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  serverTimestamp,
  FirebaseUser,
  OperationType,
  handleFirestoreError
} from '../firebase';
import { AppSumoTier, normalizeAppSumoTier } from '../utils/appsumoLicensing';

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  provider?: string;
  emailVerified?: boolean;
}

export interface VerificationDeliveryInfo {
  sent: boolean;
  via: string[];
  message: string;
  sentAt?: string;
}

export type CreditResetType = 'monthly_recurring' | 'trial_one_time' | 'one_time';

interface AuthContextType {
  user: AuthUser | null;
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  emailVerified: boolean;
  pendingVerificationEmail: string | null;
  verificationDeliveryInfo: VerificationDeliveryInfo | null;
  credits: number;
  plan: string;
  appsumoTier: AppSumoTier;
  monthlyAllowance: number | null;
  nextCreditResetAt: string | null;
  creditResetType: CreditResetType;
  refreshUserProfile: () => Promise<void>;
  rememberMe: boolean;
  rememberedEmail: string;
  setRememberMe: (remember: boolean) => void;
  loginWithGoogle: (emailOverride?: string) => Promise<boolean>;
  loginWithEmail: (email: string, pass: string, remember?: boolean) => Promise<boolean>;
  signup: (email: string, pass: string, name?: string, remember?: boolean) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<boolean>;
  sendVerificationEmail: (opts?: { email?: string; name?: string; uid?: string }) => Promise<{ success: boolean; emailSent: boolean; deliveredVia: string[]; message: string }>;
  verifyEmailOwnership: (params: { oobCode?: string; code?: string; token?: string; email?: string }) => Promise<{ success: boolean; email?: string; message: string }>;
  checkEmailVerificationStatus: () => Promise<boolean>;
  dismissVerificationPrompt: () => void;
  logout: () => Promise<void>;
  deductCredits: (amount: number | string, actionName?: string) => Promise<boolean>;
  syncCreditsBalance: (nextBalance: number) => void;
  redeemCode: (code: string) => Promise<{ success: boolean; credits?: number; plan?: string; message?: string }>;
  subscribePlan: (planId: string, billingPeriod?: 'monthly' | 'lifetime', options?: { planName?: string; credits?: number; price?: number }) => Promise<{ success: boolean; plan?: string; credits?: number; message?: string }>;
  isAuthModalOpen: boolean;
  authModalInitialTab: 'signin' | 'signup' | 'forgot';
  openAuthModal: (tab?: 'signin' | 'signup' | 'forgot') => void;
  closeAuthModal: () => void;
  isRedeemModalOpen: boolean;
  redeemModalInitialTab: 'monthly' | 'redeem';
  openRedeemModal: (tab?: 'monthly' | 'redeem') => void;
  closeRedeemModal: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const LOCAL_STORAGE_USER_KEY = 'novacontent_user';
const LOCAL_STORAGE_CREDITS_KEY = 'novacontent_credits';
const LOCAL_STORAGE_PLAN_KEY = 'novacontent_plan';
const LOCAL_STORAGE_APPSUMO_TIER_KEY = 'novacontent_appsumo_tier';
const LOCAL_STORAGE_REMEMBER_EMAIL_KEY = 'novacontent_remember_email';
const LOCAL_STORAGE_REMEMBER_FLAG_KEY = 'novacontent_remember_flag';

const CREDIT_COST_MAP: Record<string, number> = {
  stage1_blueprint: 5,
  blueprint: 5,
  blueprint_gen: 5,
  idea: 5,
  business_launchpad: 5,
  co_founder: 1,
  co_founder_chat: 1,
  deliverables: 5,
  stage2_brandkit: 5,
  brandkit: 5,
  brandkit_gen: 5,
  logo_vector: 5,
  svg_logo: 5,
  stage3_html: 10,
  website: 10,
  landing_page: 10,
  page_architect: 10,
  page_architect_generate: 10,
  page_architect_chat: 1,
  page_architect_ai_edit: 2,
  html_copilot_edit: 2,
  products: 5,
  product_create: 5,
  product_description: 1,
  stage4_adcreatives: 5,
  ad_creatives: 5,
  image_gen: 5,
  image_edit: 3,
  stage5_socialcopy: 3,
  social_copy: 3,
  copywriting: 3,
  copywriting_suite: 3,
  copy_edit: 1,
  funnel_ai_stage: 3,
  webinar_ai_strategy: 5,
  webinar_ai_section: 3,
  webinar_ai_slide: 1,
  stage6_leads: 5,
  leads: 5,
  lead_scraper: 5,
  lead_discovery: 5,
  email_outreach: 2,
  campaign_strategy: 5
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Remember password / email settings
  const [rememberMe, setRememberMeState] = useState<boolean>(() => {
    try {
      const saved = safeStorage.getItem(LOCAL_STORAGE_REMEMBER_FLAG_KEY);
      return saved !== null ? saved === 'true' : true;
    } catch {
      return true;
    }
  });

  const [rememberedEmail, setRememberedEmail] = useState<string>(() => {
    try {
      return safeStorage.getItem(LOCAL_STORAGE_REMEMBER_EMAIL_KEY) || '';
    } catch {
      return '';
    }
  });

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);

  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const saved = safeStorage.getItem(LOCAL_STORAGE_USER_KEY);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Failed to parse saved user:', e);
    }
    return null;
  });

  const [credits, setCredits] = useState<number>(() => {
    try {
      const saved = safeStorage.getItem(LOCAL_STORAGE_CREDITS_KEY);
      if (saved !== null) {
        const parsed = parseInt(saved, 10);
        if (!Number.isNaN(parsed) && parsed >= 0) return parsed;
      }
    } catch {}
    return 300;
  });

  const creditsRef = useRef<number>(credits);
  const deductionQueueRef = useRef<Promise<unknown>>(Promise.resolve());

  const applyCommittedCredits = useCallback((nextBalance: number) => {
    const safeBalance = Math.max(0, Math.round(Number(nextBalance) || 0));
    creditsRef.current = safeBalance;
    setCredits(safeBalance);
    safeStorage.setItem(LOCAL_STORAGE_CREDITS_KEY, safeBalance.toString());
  }, []);

  const getBearerHeaders = useCallback(async (requireSession = false): Promise<Record<string, string> | null> => {
    const currentFbUser = auth.currentUser;
    if (!currentFbUser) {
      return requireSession ? null : { 'Content-Type': 'application/json' };
    }
    try {
      const idToken = await currentFbUser.getIdToken();
      if (!idToken) {
        return requireSession ? null : { 'Content-Type': 'application/json' };
      }
      return {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`
      };
    } catch {
      return requireSession ? null : { 'Content-Type': 'application/json' };
    }
  }, []);

  const [plan, setPlan] = useState<string>(() => {
    try {
      return safeStorage.getItem(LOCAL_STORAGE_PLAN_KEY) || 'Starter Free (300 Credits)';
    } catch {
      return 'Starter Free (300 Credits)';
    }
  });

  const [appsumoTier, setAppsumoTier] = useState<AppSumoTier>(() => {
    try {
      return normalizeAppSumoTier(safeStorage.getItem(LOCAL_STORAGE_APPSUMO_TIER_KEY));
    } catch {
      return 'None';
    }
  });

  const [monthlyAllowance, setMonthlyAllowance] = useState<number | null>(null);
  const [nextCreditResetAt, setNextCreditResetAt] = useState<string | null>(null);
  const [creditResetType, setCreditResetType] = useState<CreditResetType>('trial_one_time');

  const applyCreditCycleMeta = useCallback((meta: {
    creditResetType?: string | null;
    monthlyCreditAllowance?: number | null;
    monthlyAllowance?: number | null;
    nextMonthlyResetAt?: string | null;
    nextResetAt?: string | null;
    plan?: string | null;
  }) => {
    const allowance = typeof meta.monthlyCreditAllowance === 'number'
      ? meta.monthlyCreditAllowance
      : (typeof meta.monthlyAllowance === 'number' ? meta.monthlyAllowance : null);
    const nextReset = meta.nextMonthlyResetAt ?? meta.nextResetAt ?? null;
    if (allowance && allowance > 0) {
      setMonthlyAllowance(allowance);
    } else if (meta.creditResetType && meta.creditResetType !== 'monthly_recurring') {
      setMonthlyAllowance(null);
    }
    if (nextReset !== undefined) {
      setNextCreditResetAt(nextReset);
    }
    if (meta.creditResetType === 'monthly_recurring') {
      setCreditResetType('monthly_recurring');
    } else if (meta.creditResetType === 'one_time' || meta.creditResetType === 'trial_one_time') {
      setCreditResetType(meta.creditResetType);
    } else if (meta.plan) {
      setCreditResetType(meta.plan.toLowerCase().includes('free') ? 'trial_one_time' : 'one_time');
    }
  }, []);

  const [loading, setLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);
  const [verificationDeliveryInfo, setVerificationDeliveryInfo] = useState<VerificationDeliveryInfo | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isRedeemModalOpen, setIsRedeemModalOpen] = useState<boolean>(false);
  const [redeemModalInitialTab, setRedeemModalInitialTab] = useState<'monthly' | 'redeem'>('monthly');
  const [authModalInitialTab, setAuthModalInitialTab] = useState<'signin' | 'signup' | 'forgot'>('signin');

  // Handle rememberMe toggling
  const setRememberMe = (remember: boolean) => {
    setRememberMeState(remember);
    safeStorage.setItem(LOCAL_STORAGE_REMEMBER_FLAG_KEY, remember ? 'true' : 'false');
    setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence).catch(() => {});
    if (!remember) {
      safeStorage.removeItem(LOCAL_STORAGE_REMEMBER_EMAIL_KEY);
    } else if (user?.email) {
      safeStorage.setItem(LOCAL_STORAGE_REMEMBER_EMAIL_KEY, user.email);
      setRememberedEmail(user.email);
    }
  };

  // Sync Firebase Auth persistence without breaking synchronous user-gesture popups
  useEffect(() => {
    setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence).catch(() => {});
  }, [rememberMe]);

  // Handle Google OAuth redirect fallback completion (standalone browser / mobile)
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const redirectRes = await getRedirectResult(auth);
        if (!mounted || !redirectRes?.user) return;
        const fbU = redirectRes.user;
        const displayName = fbU.displayName || (fbU.email ? fbU.email.split('@')[0] : 'User');
        setUser({
          uid: fbU.uid,
          email: fbU.email || '',
          displayName,
          photoURL: fbU.photoURL || '',
          provider: 'google.com',
          emailVerified: true
        });
        setPendingVerificationEmail(null);
        setVerificationDeliveryInfo(null);
        setAuthError(null);
        setIsAuthModalOpen(false);
        toast.success(`Welcome back, ${displayName}! Signed in with Google.`);
      } catch (err: any) {
        if (!mounted) return;
        const code = err?.code || '';
        if (code && code !== 'auth/no-current-user') {
          const msg = code === 'auth/unauthorized-domain'
            ? `Domain "${window.location.hostname}" is not authorized for Google Sign-In. Add it in Firebase Console → Authentication → Settings → Authorized domains.`
            : (err?.message || 'Google sign-in redirect could not be completed.');
          setAuthError(msg);
          toast.error(msg, { autoClose: 8000 });
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Sync user changes to safeStorage
  useEffect(() => {
    if (user) {
      safeStorage.setItem(LOCAL_STORAGE_USER_KEY, JSON.stringify(user));
      if (rememberMe && user.email) {
        safeStorage.setItem(LOCAL_STORAGE_REMEMBER_EMAIL_KEY, user.email);
        setRememberedEmail(user.email);
      }
    } else {
      safeStorage.removeItem(LOCAL_STORAGE_USER_KEY);
    }
  }, [user, rememberMe]);

  // Keep creditsRef and safeStorage synchronized with credits state
  useEffect(() => {
    creditsRef.current = credits;
    safeStorage.setItem(LOCAL_STORAGE_CREDITS_KEY, credits.toString());
  }, [credits]);

  // Subscribe to real Firebase Auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      setAuthReady(true);
      if (fbUser) {
        const providerId = fbUser.providerData?.[0]?.providerId || 'firebase';
        const isGoogleProvider = fbUser.providerData?.some(p => p.providerId === 'google.com');
        let resolvedVerified = Boolean(fbUser.emailVerified || isGoogleProvider);

        const authedUser: AuthUser = {
          uid: fbUser.uid,
          email: fbUser.email || '',
          displayName: fbUser.displayName || (fbUser.email ? fbUser.email.split('@')[0] : 'User'),
          photoURL: fbUser.photoURL || '',
          provider: providerId,
          emailVerified: resolvedVerified
        };
        setUser(authedUser);

        // Fetch non-privileged profile & read-only entitlement mirror from Firestore
        const userDocPath = `users/${fbUser.uid}`;
        try {
          const userDocRef = doc(db, 'users', fbUser.uid);
          const docSnap = await getDoc(userDocRef);
          if (docSnap.exists()) {
            const data = docSnap.data();
            if (data.emailVerified === true && !resolvedVerified) {
              resolvedVerified = true;
              setUser(prev => prev ? { ...prev, emailVerified: true } : prev);
            } else if (resolvedVerified && data.emailVerified !== true) {
              setDoc(userDocRef, {
                emailVerified: true,
                verificationStatus: 'verified',
                verifiedAt: serverTimestamp(),
                updatedAt: serverTimestamp()
              }, { merge: true }).catch(() => {});
            }
            if (data.credits !== undefined && typeof data.credits === 'number') {
              applyCommittedCredits(data.credits);
            }
            if (data.plan) {
              setPlan(data.plan);
              safeStorage.setItem(LOCAL_STORAGE_PLAN_KEY, data.plan);
            }
            const asMeta = data.marketplaces?.appsumo;
            const resolvedTier: AppSumoTier = asMeta?.active === false
              ? 'None'
              : normalizeAppSumoTier(asMeta?.tier ?? data.appsumoTier);
            setAppsumoTier(resolvedTier);
            safeStorage.setItem(LOCAL_STORAGE_APPSUMO_TIER_KEY, resolvedTier);
            applyCreditCycleMeta({
              creditResetType: data.creditResetType ?? asMeta?.creditResetType,
              monthlyCreditAllowance: data.monthlyCreditAllowance ?? asMeta?.monthlyAllowance,
              nextMonthlyResetAt: data.nextMonthlyResetAt ?? asMeta?.nextResetAt,
              plan: data.plan
            });
          } else {
            // Safe initial profile creation (only non-privileged profile fields; server provisions credits/plan)
            await setDoc(userDocRef, {
              uid: fbUser.uid,
              email: fbUser.email || '',
              displayName: authedUser.displayName,
              ...(authedUser.photoURL ? { photoURL: authedUser.photoURL } : {}),
              provider: providerId,
              emailVerified: resolvedVerified,
              verificationStatus: resolvedVerified ? 'verified' : 'pending',
              createdAt: serverTimestamp(),
              lastLoginAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            }, { merge: true });
          }
        } catch (fsErr: any) {
          if (fsErr?.code === 'permission-denied') {
            try {
              handleFirestoreError(fsErr, OperationType.GET, userDocPath);
            } catch (formattedErr) {
              console.warn('[AUTH] Firestore user profile sync permission note:', (formattedErr as Error).message);
            }
          } else {
            console.warn('[AUTH] Firestore user profile sync note:', fsErr);
          }
        }
      } else {
        setUser(null);
        setAppsumoTier('None');
        setMonthlyAllowance(null);
        setNextCreditResetAt(null);
        setCreditResetType('trial_one_time');
        safeStorage.removeItem(LOCAL_STORAGE_USER_KEY);
        safeStorage.removeItem(LOCAL_STORAGE_APPSUMO_TIER_KEY);
      }
    });

    return () => unsubscribe();
  }, [applyCommittedCredits, applyCreditCycleMeta]);

  // Real-time Firestore credit & AppSumo tier listener only when auth is ready and Firebase user is authenticated
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || !user?.uid || firebaseUser.uid !== user.uid) return;
    const userDocPath = `users/${firebaseUser.uid}`;
    try {
      const userDocRef = doc(db, 'users', firebaseUser.uid);
      const unsub = onSnapshot(userDocRef, (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data.emailVerified === true) {
            setUser(prev => (prev && !prev.emailVerified ? { ...prev, emailVerified: true } : prev));
            setPendingVerificationEmail(null);
          }
          if (data.credits !== undefined && typeof data.credits === 'number') {
            applyCommittedCredits(data.credits);
          }
          if (data.plan) {
            setPlan(data.plan);
            safeStorage.setItem(LOCAL_STORAGE_PLAN_KEY, data.plan);
          }
          const asMeta = data.marketplaces?.appsumo;
          const resolvedTier: AppSumoTier = asMeta?.active === false
            ? 'None'
            : normalizeAppSumoTier(asMeta?.tier ?? data.appsumoTier);
          setAppsumoTier(resolvedTier);
          safeStorage.setItem(LOCAL_STORAGE_APPSUMO_TIER_KEY, resolvedTier);
          applyCreditCycleMeta({
            creditResetType: data.creditResetType ?? asMeta?.creditResetType,
            monthlyCreditAllowance: data.monthlyCreditAllowance ?? asMeta?.monthlyAllowance,
            nextMonthlyResetAt: data.nextMonthlyResetAt ?? asMeta?.nextResetAt,
            plan: data.plan
          });
        }
      }, (err: any) => {
        if (err?.code === 'permission-denied') {
          try {
            handleFirestoreError(err, OperationType.GET, userDocPath);
          } catch (formattedErr) {
            console.warn('[AUTH] Firestore listener permission note:', (formattedErr as Error).message);
          }
        } else {
          console.warn('[AUTH] Firestore listener note:', err?.message || err);
        }
      });
      return () => unsub();
    } catch {}
  }, [authReady, firebaseUser?.uid, user?.uid, applyCommittedCredits, applyCreditCycleMeta]);

  // Sync authoritative wallet, monthly reset cycle, and AppSumo tier from server on boot / user switch
  useEffect(() => {
    if (!authReady || !firebaseUser?.uid || !user?.uid || firebaseUser.uid !== user.uid) return;
    let cancelled = false;

    (async () => {
      try {
        const idToken = await firebaseUser.getIdToken();
        if (!idToken || cancelled) return;

        const res = await fetch('/api/user/credits', {
          headers: { Authorization: `Bearer ${idToken}` }
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (cancelled || !data) return;

        if (typeof data.credits === 'number') {
          applyCommittedCredits(data.credits);
        }
        if (data.plan) {
          setPlan(data.plan);
          safeStorage.setItem(LOCAL_STORAGE_PLAN_KEY, data.plan);
        }
        if (data.appsumoTier !== undefined) {
          const resolved = normalizeAppSumoTier(data.appsumoTier);
          setAppsumoTier(resolved);
          safeStorage.setItem(LOCAL_STORAGE_APPSUMO_TIER_KEY, resolved);
        }
        applyCreditCycleMeta(data);
      } catch {}
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser, user?.uid, applyCommittedCredits, applyCreditCycleMeta]);

  const refreshUserProfile = async () => {
    const currentFbUser = auth.currentUser;
    if (!currentFbUser) return;
    try {
      const idToken = await currentFbUser.getIdToken();
      if (!idToken) return;
      const authHeaders = { Authorization: `Bearer ${idToken}` };

      const [entitlementRes, creditsRes] = await Promise.all([
        fetch('/api/appsumo/user-entitlement', { headers: authHeaders }).catch(() => null),
        fetch('/api/user/credits', { headers: authHeaders }).catch(() => null)
      ]);

      if (creditsRes && creditsRes.ok) {
        const cData = await creditsRes.json();
        if (typeof cData.credits === 'number') {
          applyCommittedCredits(cData.credits);
        }
        if (cData.plan) {
          setPlan(cData.plan);
          safeStorage.setItem(LOCAL_STORAGE_PLAN_KEY, cData.plan);
        }
        if (cData.appsumoTier !== undefined) {
          const resolved = normalizeAppSumoTier(cData.appsumoTier);
          setAppsumoTier(resolved);
          safeStorage.setItem(LOCAL_STORAGE_APPSUMO_TIER_KEY, resolved);
        }
        applyCreditCycleMeta(cData);
      }

      if (entitlementRes && entitlementRes.ok) {
        const data = await entitlementRes.json();
        if (typeof data.totalCredits === 'number' && (!creditsRes || !creditsRes.ok)) {
          applyCommittedCredits(data.totalCredits);
        }
        const resolved = normalizeAppSumoTier(data.appsumoTier ?? data.marketplaces?.appSumo?.appsumoTier ?? data.marketplaces?.appSumo?.tier);
        setAppsumoTier(resolved);
        safeStorage.setItem(LOCAL_STORAGE_APPSUMO_TIER_KEY, resolved);
        applyCreditCycleMeta(data);
      }
    } catch (err) {
      console.warn('[AUTH] Refresh profile notice:', err);
    }
  };

  // Sign In with Google
  const loginWithGoogle = async (emailOverride?: string): Promise<boolean> => {
    setLoading(true);
    setAuthError(null);
    const targetEmail = (emailOverride && emailOverride.includes('@'))
      ? emailOverride.trim()
      : (user?.email || '');

    try {
      // IMPORTANT: Call signInWithPopup immediately inside the click handler (no preceding await)
      // so Safari/Chrome keep the synchronous user gesture token and do not block the popup.
      let fbAuthedUser: FirebaseUser | null = null;
      let popupErrCode = '';
      let popupErrMessage = '';
      try {
        const result = await signInWithPopup(auth, googleProvider);
        if (result?.user) {
          fbAuthedUser = result.user;
        }
      } catch (popupErr: any) {
        popupErrCode = popupErr?.code || '';
        popupErrMessage = popupErr?.message || '';
        console.warn('[AUTH] Google popup notice:', popupErrCode || popupErrMessage);

        // Fallback to redirect flow outside iframes when popups are blocked or unsupported
        const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
        if (
          !isInIframe &&
          (popupErrCode === 'auth/popup-blocked' || popupErrCode === 'auth/operation-not-supported-in-this-environment')
        ) {
          try {
            toast.info('Redirecting to Google Sign-In...', { autoClose: 3000 });
            await signInWithRedirect(auth, googleProvider);
            return false;
          } catch (redirectErr: any) {
            popupErrCode = redirectErr?.code || popupErrCode;
            popupErrMessage = redirectErr?.message || popupErrMessage;
          }
        }
      }

      if (!fbAuthedUser) {
        const hostname = typeof window !== 'undefined' ? window.location.hostname : '';
        let friendlyMsg = 'Google sign-in could not be completed. Please try again.';
        if (popupErrCode === 'auth/popup-blocked') {
          friendlyMsg = 'Google sign-in popup was blocked by your browser. Please allow popups for this site and click "Continue with Google" again.';
        } else if (popupErrCode === 'auth/popup-closed-by-user' || popupErrCode === 'auth/cancelled-popup-request') {
          friendlyMsg = 'Google sign-in popup was closed before completing.';
        } else if (popupErrCode === 'auth/unauthorized-domain') {
          friendlyMsg = `Google Sign-In is not enabled for "${hostname}" yet. Add "${hostname}" in Firebase Console → Authentication → Settings → Authorized domains.`;
        } else if (popupErrCode === 'auth/operation-not-allowed') {
          friendlyMsg = 'Google Sign-In provider is not enabled yet. Enable Google under Firebase Console → Authentication → Sign-in method.';
        } else if (popupErrCode === 'auth/account-exists-with-different-credential') {
          friendlyMsg = 'An account already exists with this email using password sign-in. Sign in with your email and password instead.';
        } else if (popupErrCode === 'auth/network-request-failed') {
          friendlyMsg = 'Network error while connecting to Google Sign-In. Please check your connection and try again.';
        } else if (popupErrMessage) {
          friendlyMsg = popupErrMessage;
        }
        setAuthError(friendlyMsg);
        toast.error(friendlyMsg, { autoClose: 8000 });
        return false;
      }

      const fallbackName = fbAuthedUser.email
        ? fbAuthedUser.email.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
        : (targetEmail ? targetEmail.split('@')[0] : 'User');

      const authedUser: AuthUser = {
        uid: fbAuthedUser.uid,
        email: fbAuthedUser.email || targetEmail,
        displayName: fbAuthedUser.displayName || fallbackName,
        photoURL: fbAuthedUser.photoURL || '',
        provider: 'google.com',
        emailVerified: true
      };

      setUser(authedUser);
      setAuthError(null);
      setPendingVerificationEmail(null);
      setVerificationDeliveryInfo(null);
      if (rememberMe && authedUser.email) {
        safeStorage.setItem(LOCAL_STORAGE_REMEMBER_EMAIL_KEY, authedUser.email);
        setRememberedEmail(authedUser.email);
      }

      // Safe non-privileged Firestore profile sync (avoid createdAt on existing docs to satisfy rules)
      try {
        const userDocRef = doc(db, 'users', authedUser.uid);
        const existingSnap = await getDoc(userDocRef);
        const baseFields = {
          uid: authedUser.uid,
          email: authedUser.email,
          displayName: authedUser.displayName,
          ...(authedUser.photoURL ? { photoURL: authedUser.photoURL } : {}),
          emailVerified: true,
          verificationStatus: 'verified',
          provider: 'google.com',
          lastLoginAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        };
        if (!existingSnap.exists()) {
          await setDoc(userDocRef, { ...baseFields, createdAt: serverTimestamp() }, { merge: true }).catch(async () => {
            await setDoc(userDocRef, baseFields, { merge: true }).catch(() => {});
          });
        } else {
          await setDoc(userDocRef, baseFields, { merge: true });
        }
      } catch {}

      await refreshUserProfile();
      setIsAuthModalOpen(false);
      toast.success(`Welcome, ${authedUser.displayName}! Signed in with Google.`);
      return true;
    } catch (err: any) {
      console.warn('[AUTH] Google sign in notice:', err);
      const msg = err?.message || 'Failed to sign in with Google';
      setAuthError(msg);
      toast.error(msg, { autoClose: 8000 });
      return false;
    } finally {
      setLoading(false);
    }
  };

  // Internal helper: send verification email via Firebase Auth + server mailer (SMTP/Resend)
  const dispatchVerificationEmail = useCallback(async (opts?: {
    fbUser?: FirebaseUser | null;
    email?: string;
    name?: string;
    uid?: string;
  }): Promise<{ success: boolean; emailSent: boolean; deliveredVia: string[]; message: string }> => {
    const activeFbUser = opts?.fbUser ?? auth.currentUser;
    const cleanEmail = (opts?.email || activeFbUser?.email || user?.email || pendingVerificationEmail || '').trim().toLowerCase();
    const cleanName = (opts?.name || activeFbUser?.displayName || user?.displayName || cleanEmail.split('@')[0] || 'Creator').trim();
    const resolvedUid = opts?.uid || activeFbUser?.uid || user?.uid;

    if (!cleanEmail || !cleanEmail.includes('@')) {
      return {
        success: false,
        emailSent: false,
        deliveredVia: [],
        message: 'A valid email address is required to send a verification email.'
      };
    }

    let firebaseEmailSent = false;
    let idToken: string | undefined;

    if (activeFbUser && !activeFbUser.emailVerified) {
      try {
        await sendEmailVerification(activeFbUser, {
          url: `${window.location.origin}/verify-email`,
          handleCodeInApp: false
        });
        firebaseEmailSent = true;
      } catch (fbErr: any) {
        console.warn('[AUTH] Firebase sendEmailVerification with continueUrl notice:', fbErr?.code || fbErr?.message);
        // Fallback without custom continueUrl if domain is not yet allowlisted in Firebase
        try {
          await sendEmailVerification(activeFbUser);
          firebaseEmailSent = true;
        } catch (fallbackErr: any) {
          console.warn('[AUTH] Firebase sendEmailVerification fallback notice:', fallbackErr?.code || fallbackErr?.message);
        }
      }

      try {
        idToken = await activeFbUser.getIdToken();
      } catch {}
    }

    let serverData: any = null;
    try {
      const resp = await fetch('/api/auth/send-verification-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(idToken ? { Authorization: `Bearer ${idToken}` } : {})
        },
        body: JSON.stringify({
          email: cleanEmail,
          name: cleanName,
          uid: resolvedUid,
          origin: window.location.origin,
          idToken,
          firebaseEmailSent
        })
      });
      if (resp.ok) {
        serverData = await resp.json();
      }
    } catch (err) {
      console.warn('[AUTH] Server send-verification-email notice:', err);
    }

    const deliveredVia: string[] = Array.isArray(serverData?.deliveredVia)
      ? serverData.deliveredVia
      : (firebaseEmailSent ? ['firebase_auth'] : []);
    const emailSent = Boolean(serverData?.emailSent || firebaseEmailSent);
    const message = emailSent
      ? `Verification email sent to ${cleanEmail}. Please check your inbox—and also check your Spam or Junk folder.`
      : (serverData?.message || `Verification pending for ${cleanEmail}. Please check your inbox, Spam, or Junk folder, or ensure Email/Password auth is enabled in Firebase Console.`);

    setVerificationDeliveryInfo({
      sent: emailSent,
      via: deliveredVia,
      message,
      sentAt: new Date().toISOString()
    });

    return {
      success: true,
      emailSent,
      deliveredVia,
      message
    };
  }, [user?.email, user?.displayName, user?.uid, pendingVerificationEmail]);

  const sendVerificationEmail = useCallback(async (opts?: { email?: string; name?: string; uid?: string }) => {
    return await dispatchVerificationEmail({
      fbUser: auth.currentUser,
      email: opts?.email,
      name: opts?.name,
      uid: opts?.uid
    });
  }, [dispatchVerificationEmail]);

  const checkEmailVerificationStatus = useCallback(async (): Promise<boolean> => {
    try {
      if (auth.currentUser) {
        try {
          await reload(auth.currentUser);
        } catch {}

        if (auth.currentUser.emailVerified) {
          const freshIdToken = await auth.currentUser.getIdToken(true).catch(() => undefined);
          if (freshIdToken) {
            await fetch('/api/auth/verify-email', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                idToken: freshIdToken,
                email: auth.currentUser.email,
                uid: auth.currentUser.uid
              })
            }).catch(() => {});
          }
          try {
            await setDoc(doc(db, 'users', auth.currentUser.uid), {
              emailVerified: true,
              verificationStatus: 'verified',
              verifiedAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            }, { merge: true });
          } catch {}

          setUser(prev => prev ? { ...prev, emailVerified: true } : prev);
          setPendingVerificationEmail(null);
          return true;
        }
      }

      const checkEmail = (user?.email || pendingVerificationEmail || '').trim().toLowerCase();
      const checkUid = auth.currentUser?.uid || user?.uid || '';
      if (checkEmail || checkUid) {
        const resp = await fetch(`/api/auth/verification-status?email=${encodeURIComponent(checkEmail)}&uid=${encodeURIComponent(checkUid)}`);
        if (resp.ok) {
          const data = await resp.json();
          if (data.emailVerified === true) {
            setUser(prev => prev ? { ...prev, emailVerified: true } : prev);
            setPendingVerificationEmail(null);
            return true;
          }
        }
      }
    } catch (err) {
      console.warn('[AUTH] checkEmailVerificationStatus notice:', err);
    }
    return false;
  }, [user?.email, user?.uid, pendingVerificationEmail]);

  const verifyEmailOwnership = useCallback(async (params: {
    oobCode?: string;
    code?: string;
    token?: string;
    email?: string;
  }): Promise<{ success: boolean; email?: string; message: string }> => {
    const cleanEmail = (params.email || user?.email || pendingVerificationEmail || '').trim().toLowerCase();
    let appliedClientOob = false;
    let idToken: string | undefined;

    if (params.oobCode && params.oobCode.trim()) {
      try {
        await applyActionCode(auth, params.oobCode.trim());
        appliedClientOob = true;
        if (auth.currentUser) {
          await reload(auth.currentUser).catch(() => {});
          idToken = await auth.currentUser.getIdToken(true).catch(() => undefined);
        }
      } catch (oobErr: any) {
        console.warn('[AUTH] applyActionCode notice:', oobErr?.code || oobErr?.message);
      }
    }

    try {
      const resp = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          oobCode: params.oobCode?.trim(),
          code: params.code?.trim(),
          token: params.token?.trim(),
          email: cleanEmail || undefined,
          uid: auth.currentUser?.uid || user?.uid,
          idToken
        })
      });
      const data = await resp.json().catch(() => ({}));

      if ((resp.ok && data.success) || appliedClientOob) {
        const verifiedEmail = (data.email || cleanEmail || auth.currentUser?.email || '').toLowerCase();
        if (auth.currentUser) {
          try {
            await reload(auth.currentUser);
            await setDoc(doc(db, 'users', auth.currentUser.uid), {
              emailVerified: true,
              verificationStatus: 'verified',
              verifiedAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            }, { merge: true });
          } catch {}
        }

        setUser(prev => {
          if (!prev) return prev;
          if (!verifiedEmail || prev.email.toLowerCase() === verifiedEmail) {
            return { ...prev, emailVerified: true };
          }
          return prev;
        });
        setPendingVerificationEmail(null);
        toast.success('Email ownership verified! Your account is now confirmed.');
        return {
          success: true,
          email: verifiedEmail || undefined,
          message: data.message || 'Email ownership verified successfully!'
        };
      }

      return {
        success: false,
        message: data.error || 'Invalid or expired verification code or link.'
      };
    } catch (err: any) {
      return {
        success: false,
        message: err?.message || 'Network error while verifying email ownership.'
      };
    }
  }, [user?.email, user?.uid, pendingVerificationEmail]);

  const dismissVerificationPrompt = useCallback(() => {
    setPendingVerificationEmail(null);
  }, []);

  // Sign In with Email and Password
  const loginWithEmail = async (email: string, pass: string, remember = true): Promise<boolean> => {
    setLoading(true);
    const cleanEmail = email.trim().toLowerCase();
    try {
      try {
        await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
      } catch (pErr) {
        console.warn('[AUTH] Persistence setting error:', pErr);
      }

      let authedUser: AuthUser | null = null;
      let activeFbUser: FirebaseUser | null = null;

      try {
        const userCredential = await signInWithEmailAndPassword(auth, cleanEmail, pass);
        const fbU = userCredential.user;
        try {
          await reload(fbU);
        } catch {}
        activeFbUser = fbU;
        authedUser = {
          uid: fbU.uid,
          email: fbU.email || cleanEmail,
          displayName: fbU.displayName || cleanEmail.split('@')[0],
          provider: 'password',
          emailVerified: Boolean(fbU.emailVerified)
        };
      } catch (fbErr: any) {
        const code = fbErr?.code || '';
        if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
          toast.error('Invalid email or password. Please try again or click "Forgot Password".');
        } else if (code === 'auth/user-not-found') {
          toast.error('No account found for this email. Please sign up first.');
        } else if (code === 'auth/too-many-requests') {
          toast.error('Too many sign-in attempts. Please wait a moment and try again.');
        } else if (code === 'auth/invalid-email') {
          toast.error('Please enter a valid email address.');
        } else {
          toast.error(fbErr?.message || 'Unable to sign in with email and password.');
        }
        return false;
      }

      if (authedUser && activeFbUser) {
        let isVerified = Boolean(authedUser.emailVerified);
        if (!isVerified) {
          try {
            const stRes = await fetch(`/api/auth/verification-status?email=${encodeURIComponent(cleanEmail)}&uid=${encodeURIComponent(authedUser.uid)}`);
            if (stRes.ok) {
              const stData = await stRes.json();
              if (stData.emailVerified === true) {
                isVerified = true;
              }
            }
          } catch {}
        }
        authedUser.emailVerified = isVerified;

        setUser(authedUser);
        if (remember) {
          safeStorage.setItem(LOCAL_STORAGE_REMEMBER_EMAIL_KEY, cleanEmail);
          setRememberedEmail(cleanEmail);
        }

        try {
          const userDocRef = doc(db, 'users', authedUser.uid);
          const existingSnap = await getDoc(userDocRef);
          await setDoc(userDocRef, {
            uid: authedUser.uid,
            email: cleanEmail,
            displayName: authedUser.displayName,
            emailVerified: isVerified,
            verificationStatus: isVerified ? 'verified' : 'pending',
            provider: 'password',
            ...(!existingSnap.exists() ? { createdAt: serverTimestamp() } : {}),
            lastLoginAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          }, { merge: true });
        } catch {}

        await refreshUserProfile();

        if (!isVerified) {
          setPendingVerificationEmail(cleanEmail);
          const sendRes = await dispatchVerificationEmail({
            fbUser: activeFbUser,
            email: cleanEmail,
            name: authedUser.displayName,
            uid: authedUser.uid
          });
          if (sendRes.emailSent) {
            toast.info(
              `Verification email sent to ${cleanEmail}. Please check your inbox—and also check your Spam or Junk folder.`,
              { autoClose: 8000 }
            );
          } else {
            toast.info(
              `Signed in as ${cleanEmail}. Email verification is pending—please check your inbox, Spam, or Junk folder.`,
              { autoClose: 8000 }
            );
          }
        } else {
          setPendingVerificationEmail(null);
          setVerificationDeliveryInfo(null);
          setIsAuthModalOpen(false);
          toast.success(`Signed in as ${cleanEmail}`);
        }
        return true;
      }

      return false;
    } catch (err: any) {
      toast.error(err.message || 'Failed to sign in');
      return false;
    } finally {
      setLoading(false);
    }
  };

  // Sign Up / Register with Email, Password & Name
  const signup = async (email: string, pass: string, name?: string, remember = true): Promise<boolean> => {
    setLoading(true);
    setAuthError(null);
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = (name || cleanEmail.split('@')[0]).trim();
    try {
      try {
        await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
      } catch (pErr) {
        console.warn('[AUTH] Persistence setting error:', pErr);
      }

      let authedUser: AuthUser | null = null;
      let activeFbUser: FirebaseUser | null = null;

      try {
        const userCredential = await createUserWithEmailAndPassword(auth, cleanEmail, pass);
        const fbU = userCredential.user;
        if (cleanName) {
          await updateProfile(fbU, { displayName: cleanName });
        }
        activeFbUser = fbU;
        authedUser = {
          uid: fbU.uid,
          email: fbU.email || cleanEmail,
          displayName: cleanName,
          provider: 'password',
          emailVerified: Boolean(fbU.emailVerified)
        };
      } catch (fbErr: any) {
        if (fbErr.code === 'auth/email-already-in-use') {
          return await loginWithEmail(cleanEmail, pass, remember);
        }
        if (fbErr.code === 'auth/weak-password') {
          toast.error('Password should be at least 6 characters.');
        } else if (fbErr.code === 'auth/invalid-email') {
          toast.error('Please enter a valid email address.');
        } else {
          toast.error(fbErr?.message || 'Unable to create account.');
        }
        return false;
      }

      if (authedUser && activeFbUser) {
        setUser(authedUser);
        if (remember) {
          safeStorage.setItem(LOCAL_STORAGE_REMEMBER_EMAIL_KEY, cleanEmail);
          setRememberedEmail(cleanEmail);
        }

        // Send verification email immediately upon signup while syncing profile
        const verificationPromise = !authedUser.emailVerified
          ? (() => {
              setPendingVerificationEmail(cleanEmail);
              return dispatchVerificationEmail({
                fbUser: activeFbUser,
                email: cleanEmail,
                name: cleanName,
                uid: authedUser.uid
              });
            })()
          : Promise.resolve(null);

        // Write ONLY non-privileged profile fields; server provisions starter 300 credits & plan
        try {
          const userDocRef = doc(db, 'users', authedUser.uid);
          const existingSnap = await getDoc(userDocRef);
          const baseFields = {
            uid: authedUser.uid,
            email: cleanEmail,
            displayName: cleanName,
            emailVerified: Boolean(authedUser.emailVerified),
            verificationStatus: authedUser.emailVerified ? 'verified' : 'pending',
            provider: 'password',
            lastLoginAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          };
          if (!existingSnap.exists()) {
            await setDoc(userDocRef, { ...baseFields, createdAt: serverTimestamp() }, { merge: true }).catch(async () => {
              await setDoc(userDocRef, baseFields, { merge: true }).catch(() => {});
            });
          } else {
            await setDoc(userDocRef, baseFields, { merge: true });
          }
        } catch (fsErr) {
          console.warn('[AUTH] Firestore user profile provision note:', fsErr);
        }

        const [sendRes] = await Promise.all([
          verificationPromise,
          refreshUserProfile()
        ]);

        if (!authedUser.emailVerified && sendRes) {
          if (sendRes.emailSent) {
            toast.success(
              `Account created! A verification email has been sent to ${cleanEmail}. Please check your inbox—and also check your Spam or Junk folder.`,
              { autoClose: 9000 }
            );
          } else {
            toast.info(
              `Account created for ${cleanEmail}! Please verify your email—check your inbox, Spam, or Junk folder for your verification link or code.`,
              { autoClose: 9000 }
            );
          }
        } else {
          setPendingVerificationEmail(null);
          setIsAuthModalOpen(false);
          toast.success(`Account created successfully! Welcome to NovaContentAI.`);
        }
        return true;
      }
      return false;
    } catch (err: any) {
      toast.error(err.message || 'Failed to create account');
      return false;
    } finally {
      setLoading(false);
    }
  };

  // Password Reset / Forgot Password
  const sendPasswordReset = async (email: string): Promise<boolean> => {
    setLoading(true);
    const cleanEmail = email.trim().toLowerCase();
    try {
      let sent = false;
      // 1. Try Firebase Auth client SDK
      try {
        await sendPasswordResetEmail(auth, cleanEmail);
        sent = true;
      } catch (fbErr: any) {
        console.warn('[AUTH] Client sendPasswordResetEmail note:', fbErr?.message);
      }

      // 2. Also call backend endpoint for guaranteed delivery
      try {
        const resp = await fetch('/api/auth/send-password-reset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail })
        });
        if (resp.ok) {
          sent = true;
        }
      } catch (serverErr) {
        console.warn('[AUTH] Server send-password-reset note:', serverErr);
      }

      if (sent) {
        toast.success(`Password reset link sent to ${cleanEmail}. Please check your inbox.`);
        return true;
      } else {
        toast.info(`If an account exists for ${cleanEmail}, password reset instructions have been dispatched.`);
        return true;
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to send password reset');
      return false;
    } finally {
      setLoading(false);
    }
  };

  // Log Out
  const logout = async () => {
    try {
      await signOut(auth);
    } catch (e) {
      console.warn('[AUTH] SignOut note:', e);
    }
    setUser(null);
    setFirebaseUser(null);
    setPendingVerificationEmail(null);
    setVerificationDeliveryInfo(null);
    setAppsumoTier('None');
    setMonthlyAllowance(null);
    setNextCreditResetAt(null);
    setCreditResetType('trial_one_time');
    safeStorage.removeItem(LOCAL_STORAGE_USER_KEY);
    safeStorage.removeItem(LOCAL_STORAGE_APPSUMO_TIER_KEY);
    toast.info('You have signed out.');
  };

  const deductCredits = (amount: number | string, actionName?: string): Promise<boolean> => {
    const cost = typeof amount === 'number'
      ? Math.max(1, Math.round(amount))
      : (CREDIT_COST_MAP[amount] ?? 5);
    const resolvedAction = actionName || (typeof amount === 'string' ? amount : 'credit_deduction');

    const runSerializedDeduction = async (): Promise<boolean> => {
      const headers = await getBearerHeaders(true);
      if (!headers || !auth.currentUser) {
        toast.error('Please sign in to use AI credits.');
        openAuthModal('signin');
        return false;
      }

      const idempotencyKey = `wallet:${auth.currentUser.uid}:${Date.now()}:${Math.random().toString(36).slice(2, 10)}`;

      try {
        const res = await fetch('/api/deduct-credits', {
          method: 'POST',
          keepalive: true,
          headers: {
            ...headers,
            'X-Idempotency-Key': idempotencyKey
          },
          body: JSON.stringify({
            operationKey: resolvedAction,
            type: typeof amount === 'string' ? amount : resolvedAction,
            action: resolvedAction,
            idempotencyKey
          })
        });

        const data = await res.json().catch(() => ({}));

        if (res.status === 401) {
          toast.error('Your session expired. Please sign in again.');
          openAuthModal('signin');
          return false;
        }

        if (res.status === 402 || data?.error === 'INSUFFICIENT_CREDITS') {
          const available = typeof data?.available === 'number' ? data.available : creditsRef.current;
          applyCommittedCredits(available);
          toast.error(data?.message || `Insufficient AI credits! Action requires ${cost} credits, but you currently have ${available} remaining. Activate an AppSumo license or upgrade your plan.`);
          return false;
        }

        if (res.ok && data?.success && typeof data?.remainingCredits === 'number') {
          applyCommittedCredits(data.remainingCredits);
          return true;
        }

        toast.error(data?.message || data?.error || 'Unable to process credit deduction. Please try again.');
        return false;
      } catch (err: any) {
        console.error('[CREDITS] Server deduction failed:', err);
        toast.error('Network error while verifying AI credits. Please try again.');
        return false;
      }
    };

    const next = deductionQueueRef.current.then(runSerializedDeduction, runSerializedDeduction);
    deductionQueueRef.current = next.catch(() => false);
    return next;
  };

  const redeemCode = async (code: string): Promise<{ success: boolean; credits?: number; plan?: string; message?: string }> => {
    if (!code || !code.trim()) {
      toast.error('Please enter a valid redemption or license code.');
      return { success: false, message: 'Code is required' };
    }

    const cleanCode = code.trim().toUpperCase();
    const headers = await getBearerHeaders(true);
    if (!headers || !auth.currentUser) {
      toast.error('Please sign in first to redeem a license code.');
      openAuthModal('signin');
      return { success: false, message: 'Authentication required' };
    }

    try {
      const response = await fetch('/api/redeem-code', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          code: cleanCode
        })
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok && data.success) {
        if (typeof data.balance === 'number') {
          applyCommittedCredits(data.balance);
        }
        if (data.plan) {
          setPlan(data.plan);
          safeStorage.setItem(LOCAL_STORAGE_PLAN_KEY, data.plan);
        }

        await refreshUserProfile();
        toast.success(data.message || `🎉 Voucher activated! ${data.creditsGranted?.toLocaleString()} credits added to ${data.plan}!`);
        setIsRedeemModalOpen(false);
        return { success: true, credits: data.creditsGranted, plan: data.plan, message: data.message };
      } else {
        const errMsg = data.message || data.error || 'Failed to redeem voucher code.';
        toast.error(errMsg);
        return { success: false, message: errMsg };
      }
    } catch (err: any) {
      const errMsg = err?.message || 'Network error while redeeming voucher code.';
      toast.error(errMsg);
      return { success: false, message: errMsg };
    }
  };

  const subscribePlan = async (
    planId: string, 
    billingPeriod: 'monthly' | 'lifetime' = 'monthly', 
    options?: { planName?: string; credits?: number; price?: number }
  ): Promise<{ success: boolean; plan?: string; credits?: number; message?: string }> => {
    try {
      const headers = await getBearerHeaders(true);
      if (!headers || !auth.currentUser) {
        toast.error('Please sign in first to manage your workspace plan.');
        openAuthModal('signin');
        return { success: false, message: 'Authentication required' };
      }
      const isMonthly = billingPeriod === 'monthly';
      const effectivePlanName = options?.planName || (isMonthly
        ? (planId.includes('starter') ? 'Starter Monthly ($29/mo)' : planId.includes('growth') ? 'Growth Monthly ($79/mo)' : 'Agency Monthly ($149/mo)')
        : (planId.includes('starter') ? 'Starter Lifetime (Tier 1)' : planId.includes('growth') ? 'Growth Lifetime (Tier 2)' : 'Agency Lifetime (Tier 3)')
      );
      const effectiveCredits = options?.credits || (isMonthly
        ? (planId.includes('starter') ? 2500 : planId.includes('growth') ? 12000 : 35000)
        : (planId.includes('starter') ? 5000 : planId.includes('growth') ? 15000 : 35000)
      );

      const response = await fetch('/api/subscribe-plan', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          planId,
          billingPeriod,
          planName: effectivePlanName,
          credits: effectiveCredits,
          price: options?.price
        })
      });

      const data = await response.json().catch(() => ({}));
      if (response.ok && data.success) {
        const newBalance = typeof data.credits === 'number' ? data.credits : effectiveCredits;
        applyCommittedCredits(newBalance);
        const grantedPlan = data.plan || effectivePlanName;
        setPlan(grantedPlan);
        safeStorage.setItem(LOCAL_STORAGE_PLAN_KEY, grantedPlan);
        applyCreditCycleMeta({
          creditResetType: data.creditResetType || 'monthly_recurring',
          monthlyCreditAllowance: data.monthlyAllowance ?? effectiveCredits,
          nextMonthlyResetAt: data.nextResetAt ?? null,
          plan: grantedPlan
        });

        await refreshUserProfile();
        toast.success(data.message || `🎉 Successfully subscribed to ${grantedPlan}!`);
        setIsRedeemModalOpen(false);
        return { success: true, plan: grantedPlan, credits: newBalance, message: data.message };
      } else {
        const errMsg = data.message || data.error || 'Failed to update subscription.';
        toast.error(errMsg);
        return { success: false, message: errMsg };
      }
    } catch (err: any) {
      const errMsg = err?.message || 'Network error while processing subscription.';
      toast.error(errMsg);
      return { success: false, message: errMsg };
    }
  };

  const openAuthModal = (tab: 'signin' | 'signup' | 'forgot' = 'signin') => {
    const safeTab = (tab === 'signin' || tab === 'signup' || tab === 'forgot') ? tab : 'signin';
    setAuthModalInitialTab(safeTab);
    setIsAuthModalOpen(true);
  };
  const closeAuthModal = () => setIsAuthModalOpen(false);

  const openRedeemModal = (tab: 'monthly' | 'redeem' = 'monthly') => {
    const safeTab = (tab === 'monthly' || tab === 'redeem') ? tab : 'monthly';
    setRedeemModalInitialTab(safeTab);
    setIsRedeemModalOpen(true);
  };
  const closeRedeemModal = () => setIsRedeemModalOpen(false);

  const emailVerified = Boolean(
    user?.provider === 'google.com' ||
    user?.emailVerified ||
    firebaseUser?.emailVerified
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        loading,
        authError,
        clearAuthError: () => setAuthError(null),
        emailVerified,
        pendingVerificationEmail,
        verificationDeliveryInfo,
        credits,
        plan,
        appsumoTier,
        monthlyAllowance,
        nextCreditResetAt,
        creditResetType,
        refreshUserProfile,
        rememberMe,
        rememberedEmail,
        setRememberMe,
        loginWithGoogle,
        loginWithEmail,
        signup,
        sendPasswordReset,
        sendVerificationEmail,
        verifyEmailOwnership,
        checkEmailVerificationStatus,
        dismissVerificationPrompt,
        logout,
        deductCredits,
        syncCreditsBalance: applyCommittedCredits,
        redeemCode,
        subscribePlan,
        isAuthModalOpen,
        authModalInitialTab,
        openAuthModal,
        closeAuthModal,
        isRedeemModalOpen,
        redeemModalInitialTab,
        openRedeemModal,
        closeRedeemModal
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
