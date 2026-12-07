import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { BrandProvider, useBrandContext } from './contexts/BrandContext';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import { LandingPage } from './pages/LandingPage';
import { AuthSplitView } from './components/auth/AuthSplitView';
import AboutUs from './pages/AboutUs';
import { BlogPage } from './pages/BlogPage';
import { LegalPage } from './pages/LegalPage';
import { AppSumoCallbackPage } from './pages/AppSumoCallbackPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';
import { PublicFunnelPage } from './pages/PublicFunnelPage';
import { PublicWebinarPage } from './pages/PublicWebinarPage';
import { DashboardSidebar } from './components/dashboard/DashboardSidebar';
import { BusinessLaunchpadView } from './components/dashboard/BusinessLaunchpadView';
import { BusinessFoundationView } from './components/dashboard/BusinessFoundationView';
import { BrandIdentityView } from './components/dashboard/BrandIdentityView';
import { PageArchitectView } from './components/dashboard/PageArchitectView';
import { CopywritingStudioView } from './components/dashboard/CopywritingStudioView';
import { LeadGeneratorView } from './components/dashboard/LeadGeneratorView';
import { CrmDealsView } from './components/dashboard/CrmDealsView';
import { CampaignStudioView } from './components/dashboard/CampaignStudioView';
import { SettingsView } from './components/dashboard/SettingsView';
import { NovaDesignView } from './components/dashboard/NovaDesignView';
import { AiCoFounderWorkspace } from './components/dashboard/AiCoFounderWorkspace';
import { MyBusinessesView } from './components/dashboard/MyBusinessesView';
import { BusinessProject } from './types/coFounder';
import { FoundationQuestionnaireView } from './components/onboarding/FoundationQuestionnaireView';
import { AuthModal } from './components/auth/AuthModal';
import { RedeemCodeModal } from './components/auth/RedeemCodeModal';
import { AdminPortalView } from './components/admin/AdminPortalView';
import { Logo } from './components/ui/Logo';
import { Zap, ArrowLeft, Sun, Moon, Mail, RefreshCw, CheckCircle2, Menu } from 'lucide-react';
import { cn } from './lib/utils';
import { safeStorage } from './utils/safeStorage';
import {
  subscribeUserProjects,
  saveProjectToCloud,
  deleteProjectFromCloud
} from './services/workspaceSyncService';

const MainAppContent: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, emailVerified, credits, plan, logout, openAuthModal, openRedeemModal, loginWithGoogle, sendVerificationEmail, checkEmailVerificationStatus } = useAuth();
  const { blueprint, setBlueprint, profile, setProfile } = useBrandContext();
  const [isResendingVerification, setIsResendingVerification] = useState(false);
  const [isCheckingVerification, setIsCheckingVerification] = useState(false);

  const [currentView, setCurrentView] = useState<'landing' | 'auth' | 'signin' | 'signup' | 'questionnaire' | 'dashboard' | 'about' | 'blog' | 'privacy' | 'terms'>('landing');
  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('appsumo_activated') === 'true') {
      setCurrentView('dashboard');
      navigate('/', { replace: true });
    }
  }, [location.search, navigate]);

  // Multi-business projects state
  const [projects, setProjects] = useState<BusinessProject[]>(() => {
    try {
      const saved = safeStorage.getItem('novacontent_cofounder_projects');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      {
        id: 'proj_default',
        name: blueprint?.businessName || 'My Workspace',
        industry: blueprint?.niche || 'Digital Products & Services',
        tagline: blueprint?.coreOffer || 'Active campaign workspace',
        currentStage: 1,
        completedDeliverablesCount: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    ];
  });

  const [activeProjectId, setActiveProjectId] = useState<string>(() => {
    try {
      const saved = safeStorage.getItem('novacontent_active_project_id');
      if (saved) return saved;
    } catch {}
    return 'proj_default';
  });

  // Live Firestore sync for multi-business projects
  useEffect(() => {
    if (!user?.uid) return;
    const unsubscribe = subscribeUserProjects(user.uid, (cloudProjects) => {
      if (cloudProjects.length > 0) {
        setProjects(cloudProjects);
        setActiveProjectId((prev) =>
          cloudProjects.some((p) => p.id === prev) ? prev : cloudProjects[0].id
        );
      }
    });
    return () => unsubscribe();
  }, [user?.uid]);

  useEffect(() => {
    try {
      safeStorage.setItem('novacontent_cofounder_projects', JSON.stringify(projects));
    } catch {}
  }, [projects]);

  useEffect(() => {
    try {
      safeStorage.setItem('novacontent_active_project_id', activeProjectId);
    } catch {}
  }, [activeProjectId]);

  // Theme state: defaults to white (light mode) as requested, with instant toggle to dark mode
  const [isDarkTheme, setIsDarkTheme] = useState<boolean>(() => {
    try {
      const saved = safeStorage.getItem('novacontent_theme');
      return saved === 'dark'; // Defaults to false (white background dashboard)
    } catch {
      return false;
    }
  });

  const toggleTheme = () => {
    setIsDarkTheme(prev => {
      const next = !prev;
      safeStorage.setItem('novacontent_theme', next ? 'dark' : 'light');
      return next;
    });
  };

  const normalizedPath = location.pathname.replace(/\/+$/, '');
  const funnelMatch = normalizedPath.match(/^\/f\/([a-zA-Z0-9_-]+)(\/thank-you)?$/);
  if (funnelMatch) {
    return (
      <PublicFunnelPage
        slug={funnelMatch[1]}
        isThankYou={Boolean(funnelMatch[2])}
      />
    );
  }

  const webinarMatch = normalizedPath.match(/^\/w\/([a-zA-Z0-9_-]+)(\/confirmation|\/replay)?$/);
  if (webinarMatch) {
    const suffix = webinarMatch[2];
    const mode =
      suffix === '/confirmation' ? 'confirmation' : suffix === '/replay' ? 'replay' : 'register';
    return <PublicWebinarPage slug={webinarMatch[1]} mode={mode} />;
  }

  if (normalizedPath === '/privacy' || normalizedPath === '/terms') {
    const legalMode = normalizedPath === '/privacy' ? 'privacy' : 'terms';
    return (
      <>
        <LegalPage
          mode={legalMode}
          onBackToHome={() => {
            setCurrentView('landing');
            navigate('/', { replace: true });
          }}
          onSwitchMode={(nextMode) => {
            navigate(nextMode === 'privacy' ? '/privacy' : '/terms');
          }}
          onEnterDashboard={() => {
            setCurrentView('dashboard');
            navigate('/', { replace: true });
          }}
        />
        <AuthModal />
      </>
    );
  }

  if (normalizedPath === '/appsumo/callback') {
    return (
      <>
        <AppSumoCallbackPage
          onReturnToDashboard={() => {
            setCurrentView('dashboard');
            navigate('/', { replace: true });
          }}
          onReturnHome={() => {
            setCurrentView('landing');
            navigate('/', { replace: true });
          }}
        />
        <AuthModal />
      </>
    );
  }

  const rootSearchParams = new URLSearchParams(location.search);
  const actionMode = rootSearchParams.get('mode');
  const hasEmailVerifyParams =
    normalizedPath === '/verify-email' ||
    actionMode === 'verifyEmail' ||
    (Boolean(rootSearchParams.get('oobCode')) && actionMode !== 'resetPassword');

  if (hasEmailVerifyParams) {
    return (
      <>
        <VerifyEmailPage
          onReturnToDashboard={() => {
            setCurrentView('dashboard');
            navigate('/', { replace: true });
          }}
          onReturnHome={() => {
            setCurrentView('landing');
            navigate('/', { replace: true });
          }}
        />
        <AuthModal />
      </>
    );
  }

  // If in about view
  if (currentView === 'about') {
    return (
      <div className="min-h-screen bg-[#F8F7F4] text-[#17191D]">
        <header className="border-b border-[#E8E4DC] px-5 py-4 bg-[#F8F7F4]/90 backdrop-blur-md flex items-center justify-between max-w-7xl mx-auto">
          <button
            onClick={() => setCurrentView('landing')}
            className="flex items-center gap-2 text-xs font-semibold text-[#777A80] hover:text-[#17191D] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </button>
          <Logo />
          <button
            onClick={() => setCurrentView('dashboard')}
            className="px-5 py-2 rounded-full text-xs font-semibold bg-[#17191D] text-white hover:bg-[#2A2D33] transition-all cursor-pointer"
          >
            Open Workspace
          </button>
        </header>
        <AboutUs />
        <AuthModal />
      </div>
    );
  }

  // Dedicated Sign In Page
  if (currentView === 'signin' || currentView === 'auth') {
    return (
      <>
        <AuthSplitView
          initialMode="signin"
          onSuccess={() => setCurrentView('dashboard')}
          onBackToHome={() => setCurrentView('landing')}
        />
        <AuthModal />
      </>
    );
  }

  // Dedicated Sign Up Page
  if (currentView === 'signup') {
    return (
      <>
        <AuthSplitView
          initialMode="signup"
          onSuccess={() => setCurrentView('dashboard')}
          onBackToHome={() => setCurrentView('landing')}
        />
        <AuthModal />
      </>
    );
  }

  // If in Foundation Questionnaire View
  if (currentView === 'questionnaire') {
    return (
      <>
        <FoundationQuestionnaireView
          onComplete={() => {
            setCurrentTab('dashboard');
            setCurrentView('dashboard');
          }}
          onSkip={() => setCurrentView('dashboard')}
        />
        <AuthModal />
      </>
    );
  }

  // If in Blog view
  if (currentView === 'blog') {
    return (
      <>
        <BlogPage
          onBackToHome={() => setCurrentView('landing')}
          onEnterDashboard={() => setCurrentView('dashboard')}
          onOpenAuth={(tab) => {
            if (tab === 'signup') setCurrentView('signup');
            else setCurrentView('signin');
          }}
        />
        <AuthModal />
      </>
    );
  }

  // If in dedicated Privacy Policy or Terms of Service view
  if (currentView === 'privacy' || currentView === 'terms') {
    return (
      <>
        <LegalPage
          mode={currentView}
          onBackToHome={() => setCurrentView('landing')}
          onSwitchMode={(nextMode) => setCurrentView(nextMode)}
          onEnterDashboard={() => setCurrentView('dashboard')}
        />
        <AuthModal />
      </>
    );
  }

  // If in landing view
  if (currentView === 'landing') {
    return (
      <>
        <LandingPage
          onEnterDashboard={() => {
            setCurrentView('dashboard');
          }}
          onOpenAuth={(tab) => {
            if (tab === 'signup') setCurrentView('signup');
            else setCurrentView('signin');
          }}
          onNavigateAbout={() => setCurrentView('about')}
          onNavigateBlog={() => setCurrentView('blog')}
          onNavigatePrivacy={() => setCurrentView('privacy')}
          onNavigateTerms={() => setCurrentView('terms')}
        />
        <AuthModal />
      </>
    );
  }

  // Gate Dashboard strictly behind Authentication (prevents anonymous access & admin leaks)
  if (!user) {
    return (
      <>
        <AuthSplitView
          initialMode="signin"
          onSuccess={() => setCurrentView('dashboard')}
          onBackToHome={() => setCurrentView('landing')}
        />
        <AuthModal />
      </>
    );
  }

  const headerDisplayName = user.displayName || user.email?.split('@')[0] || 'Account';
  const headerInitials = headerDisplayName.slice(0, 2).toUpperCase();

  // Dashboard View: Warm Studio Ivory Light by default, Crisp Obsidian Dark on toggle
  return (
    <div className={cn(
      "flex h-screen overflow-hidden font-['Plus_Jakarta_Sans',sans-serif] transition-colors duration-200",
      isDarkTheme ? "dark bg-[#09090b] text-zinc-100" : "bg-[#F8F7F4] text-[#17191D]"
    )}>
      {/* Sidebar (Desktop + Mobile Slide-Over Drawer) */}
      <DashboardSidebar
        isDark={isDarkTheme}
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        profile={profile}
        onLogout={() => {
          logout();
          setCurrentView('landing');
        }}
        onUpgradeClick={() => openRedeemModal('monthly')}
        onRedeemCodeClick={() => openRedeemModal('redeem')}
        credits={credits}
        userEmail={user.email || null}
        isCollapsed={isSidebarCollapsed}
        setIsCollapsed={setIsSidebarCollapsed}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Workspace Header */}
        <header className={cn(
          "h-14 border-b px-4 sm:px-6 flex items-center justify-between shrink-0 transition-colors backdrop-blur-md",
          isDarkTheme
            ? "border-zinc-800/80 bg-[#09090b]/90 text-white"
            : "border-[#E8E4DC] bg-white/95 text-[#17191D]"
        )}>
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              aria-label="Open workspace navigation"
              className={cn(
                "lg:hidden p-2 rounded-full border transition-colors cursor-pointer shrink-0",
                isDarkTheme
                  ? "border-zinc-800 text-zinc-300 hover:bg-zinc-800"
                  : "border-[#E8E4DC] text-[#17191D] hover:bg-[#F8F7F4]"
              )}
            >
              <Menu className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCurrentView('landing')}
              className={cn(
                "flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0",
                isDarkTheme ? "text-zinc-400 hover:text-white" : "text-[#777A80] hover:text-[#17191D]"
              )}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Exit to Home</span>
            </button>
            <span className={cn("hidden sm:inline", isDarkTheme ? "text-zinc-700" : "text-[#E8E4DC]")}>/</span>
            <span className={cn("text-xs font-bold truncate", isDarkTheme ? "text-zinc-200" : "text-[#17191D]")}>
              {blueprint?.businessName || 'My Workspace'}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Quick Studio Switcher */}
            <label htmlFor="workspace-studio-jump" className="sr-only">
              Switch Studio
            </label>
            <select
              id="workspace-studio-jump"
              value={currentTab}
              onChange={(e) => setCurrentTab(e.target.value)}
              className={cn(
                "hidden sm:block rounded-full border px-3 py-1.5 text-xs font-medium outline-none cursor-pointer transition-colors",
                isDarkTheme
                  ? "bg-zinc-900 border-zinc-800 text-zinc-200 hover:border-zinc-700"
                  : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D] hover:bg-[#F2EFE9]"
              )}
            >
              <option value="dashboard">AI Co-Founder</option>
              <option value="my_businesses">My Businesses</option>
              <option value="foundation">Business Foundation</option>
              <option value="brandkit">Brand Identity</option>
              <option value="campaign_studio">Campaign Studio</option>
              <option value="page_architect">Page Architect</option>
              <option value="nova_design">Creative Studio</option>
              <option value="copywriting">Copywriting Studio</option>
              <option value="leads">Lead Discovery</option>
              <option value="crm">CRM Pipeline</option>
              <option value="settings">Settings &amp; Licensing</option>
            </select>

            {/* Theme Switcher Toggle (Light <-> Dark) */}
            <button
              type="button"
              onClick={toggleTheme}
              title={isDarkTheme ? "Switch to Light Workspace" : "Switch to Dark Workspace"}
              className={cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer",
                isDarkTheme
                  ? "bg-zinc-900 border-zinc-700 text-[#FF9B35] hover:bg-zinc-800"
                  : "bg-white border-[#E8E4DC] text-[#17191D] hover:bg-[#F8F7F4]"
              )}
            >
              {isDarkTheme ? (
                <>
                  <Sun className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline text-[11px]">Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-[#777A80]" />
                  <span className="hidden sm:inline text-[11px]">Dark</span>
                </>
              )}
            </button>

            {/* Credit Balance Button */}
            <button
              type="button"
              onClick={() => openRedeemModal('redeem')}
              title="Manage AI credits or activate an AppSumo license"
              className={cn(
                "flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-mono font-semibold tabular-nums transition-colors cursor-pointer whitespace-nowrap",
                isDarkTheme
                  ? "bg-zinc-900 border-zinc-700 text-[#FF9B35] hover:bg-zinc-800"
                  : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D] hover:bg-[#F2EFE9]"
              )}
            >
              <Zap className="w-3.5 h-3.5 text-[#FF9B35]" />
              <span>{credits.toLocaleString()} Credits</span>
            </button>

            {/* Signed-In User Summary */}
            <div className={cn("hidden md:flex items-center gap-2.5 pl-2.5 border-l", isDarkTheme ? "border-zinc-800" : "border-[#E8E4DC]")}>
              <div className="w-7 h-7 rounded-full bg-[#17191D] flex items-center justify-center text-xs font-bold text-white shrink-0">
                {headerInitials}
              </div>
              <div className="flex flex-col text-left">
                <span className={cn("text-xs font-semibold leading-none", isDarkTheme ? "text-white" : "text-[#17191D]")}>
                  {headerDisplayName}
                </span>
                <span className={cn("text-[10px] leading-none mt-0.5", isDarkTheme ? "text-zinc-400" : "text-[#777A80]")}>
                  {user.email}
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Unverified Email Ownership Banner */}
        {user && user.provider === 'password' && !emailVerified && (
          <div className={cn(
            "px-6 py-2.5 border-b flex flex-wrap items-center justify-between gap-3 text-xs shrink-0",
            isDarkTheme
              ? "bg-amber-950/40 border-amber-500/30 text-amber-200"
              : "bg-[#FFF8F1] border-[#FF9B35]/30 text-[#17191D]"
          )}>
            <div className="flex items-center gap-2 min-w-0">
              <Mail className="w-4 h-4 shrink-0 text-[#FF9B35]" />
              <span className="truncate">
                Verify ownership of <strong className="font-bold">{user.email}</strong> — check your inbox (and Spam or Junk folder) for the verification link or code.
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isResendingVerification}
                onClick={async () => {
                  setIsResendingVerification(true);
                  try {
                    await sendVerificationEmail({ email: user.email });
                  } finally {
                    setIsResendingVerification(false);
                  }
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-semibold border transition-colors cursor-pointer disabled:opacity-50",
                  isDarkTheme
                    ? "bg-amber-500/20 border-amber-500/40 text-amber-200 hover:bg-amber-500/30"
                    : "bg-white border-[#E8E4DC] text-[#17191D] hover:bg-[#F8F7F4]"
                )}
              >
                <RefreshCw className={`w-3 h-3 ${isResendingVerification ? 'animate-spin' : ''}`} />
                <span>{isResendingVerification ? 'Sending...' : 'Resend Email'}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate(`/verify-email?email=${encodeURIComponent(user.email)}`)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full font-semibold bg-[#17191D] hover:bg-[#2A2D33] text-white cursor-pointer"
              >
                <span>Enter Code</span>
              </button>
              <button
                type="button"
                disabled={isCheckingVerification}
                onClick={async () => {
                  setIsCheckingVerification(true);
                  try {
                    await checkEmailVerificationStatus();
                  } finally {
                    setIsCheckingVerification(false);
                  }
                }}
                className={cn(
                  "inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-semibold cursor-pointer disabled:opacity-50",
                  isDarkTheme ? "text-amber-300 hover:text-white" : "text-[#52545A] hover:text-[#17191D]"
                )}
              >
                <CheckCircle2 className="w-3 h-3" />
                <span>{isCheckingVerification ? 'Checking...' : "I've Verified"}</span>
              </button>
            </div>
          </div>
        )}

        {/* View Router - Conversational AI Co-Founder + All Business Modules */}
        <main className={cn(
          "flex-1 min-w-0 overflow-hidden flex flex-col",
          (currentTab === 'dashboard' || currentTab === 'page_architect' || currentTab === 'nova_design' || currentTab === 'creative' || currentTab === 'creative_studio') ? "p-0" : "overflow-y-auto p-6 sm:p-8"
        )}>
          {(() => {
            switch (currentTab) {
              case 'dashboard':
              case 'overview':
              case 'home':
              case 'quick_launch':
              case 'co_founder':
                return (
                  <AiCoFounderWorkspace
                    isDark={isDarkTheme}
                    onNavigateTab={setCurrentTab}
                  />
                );

              case 'my_businesses':
                return (
                  <MyBusinessesView
                    projects={projects}
                    activeProjectId={activeProjectId}
                    onSelectProject={(id) => {
                      setActiveProjectId(id);
                      const selected = projects.find(p => p.id === id);
                      if (selected) {
                        setBlueprint({
                          ...(blueprint || {} as any),
                          businessName: selected.name,
                          niche: selected.industry
                        });
                      }
                      setCurrentTab('dashboard');
                    }}
                    onCreateNewProject={(name, industry) => {
                      const newProj: BusinessProject = {
                        id: `proj_${Date.now()}`,
                        name: name.trim() || 'My Workspace',
                        industry: industry.trim() || 'Digital Products & Services',
                        tagline: 'Campaign workspace',
                        currentStage: 1,
                        completedDeliverablesCount: 0,
                        createdAt: new Date().toISOString(),
                        updatedAt: new Date().toISOString()
                      };
                      setProjects(prev => [newProj, ...prev]);
                      setActiveProjectId(newProj.id);
                      if (user?.uid) {
                        saveProjectToCloud(user.uid, newProj).catch(() => {});
                      }
                      setBlueprint({
                        ...(blueprint || {} as any),
                        businessName: newProj.name,
                        niche: newProj.industry
                      });
                      setCurrentTab('dashboard');
                    }}
                    onDeleteProject={(id) => {
                      setProjects(prev => {
                        const remaining = prev.filter(p => p.id !== id);
                        if (activeProjectId === id && remaining.length > 0) {
                          setActiveProjectId(remaining[0].id);
                        }
                        return remaining;
                      });
                      if (user?.uid) {
                        deleteProjectFromCloud(user.uid, id).catch(() => {});
                      }
                    }}
                    onNavigateToCoFounder={() => setCurrentTab('dashboard')}
                    isDark={isDarkTheme}
                  />
                );

              case 'launchpad':
                return (
                  <BusinessLaunchpadView
                    isDark={isDarkTheme}
                    onNavigateTab={setCurrentTab}
                    onOpenQuestionnaire={() => setCurrentView('questionnaire')}
                  />
                );

              case 'foundation':
              case 'blueprint':
              case 'stage1_blueprint':
                return <BusinessFoundationView isDark={isDarkTheme} />;

              case 'brandkit':
              case 'stage2_brandkit':
                return <BrandIdentityView isDark={isDarkTheme} onNavigateTab={setCurrentTab} />;

              case 'page_architect':
                return <PageArchitectView isDark={isDarkTheme} />;

              case 'nova_design':
              case 'creative':
              case 'creative_studio':
                return <NovaDesignView isDark={isDarkTheme} />;

              case 'copywriting':
                return <CopywritingStudioView isDark={isDarkTheme} onNavigateTab={setCurrentTab} />;

              case 'leads':
                return <LeadGeneratorView isDark={isDarkTheme} onPushToCrm={() => setCurrentTab('crm')} />;

              case 'crm':
                return <CrmDealsView isDark={isDarkTheme} />;

              case 'campaign_studio':
                return <CampaignStudioView isDark={isDarkTheme} onNavigateTab={setCurrentTab} />;

              case 'settings':
                return (
                  <SettingsView
                    isDark={isDarkTheme}
                    profile={profile}
                    blueprint={blueprint}
                    onSaveProfile={setProfile}
                  />
                );

              case 'admin_portal':
              case 'admin':
              case 'admin_vault':
                return (
                  <AdminPortalView
                    isDark={isDarkTheme}
                    onNavigateTab={setCurrentTab}
                  />
                );

              default:
                return (
                  <AiCoFounderWorkspace
                    isDark={isDarkTheme}
                    onNavigateTab={setCurrentTab}
                  />
                );
            }
          })()}
        </main>
      </div>

      <AuthModal />
      <RedeemCodeModal />
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <BrandProvider>
        <MainAppContent />
        <ToastContainer
          position="bottom-right"
          theme="light"
          autoClose={3500}
          hideProgressBar={false}
          newestOnTop
          closeOnClick
          pauseOnHover
        />
      </BrandProvider>
    </AuthProvider>
  );
}
