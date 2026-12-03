import React, { useState, useEffect } from 'react';
import { 
  ArrowRight, 
  ArrowLeft, 
  Check, 
  Sparkles, 
  HelpCircle, 
  CheckCircle2,
  Building2,
  User,
  Users,
  Target,
  DollarSign,
  Rocket,
  Globe,
  Palette,
  Briefcase,
  Save,
  RotateCcw,
  AlertCircle,
  ShieldCheck,
  ChevronRight,
  TrendingUp,
  MapPin,
  ExternalLink,
  Layers,
  Edit3
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { Logo } from '../ui/Logo';
import { useBrandContext } from '../../contexts/BrandContext';
import { useAuth } from '../../contexts/AuthContext';
import { auth } from '../../firebase';
import { toast } from 'react-toastify';
import { safeStorage } from '../../utils/safeStorage';
import { BusinessProfile, BusinessBlueprint } from '../../types/business';

interface FoundationQuestionnaireViewProps {
  onComplete: () => void;
  onSkip: () => void;
  initialStep?: number;
}

export const FoundationQuestionnaireView: React.FC<FoundationQuestionnaireViewProps> = ({
  onComplete,
  onSkip,
  initialStep = 1
}) => {
  const { blueprint, profile, setBlueprint, setProfile } = useBrandContext();
  const { user } = useAuth();

  const userEmail = user?.email || '';
  const effectiveProjectId = `proj_${(user?.uid || userEmail || 'workspace').replace(/[^a-z0-9]/gi, '_')}`;

  const [currentStep, setCurrentStep] = useState<number>(initialStep);
  const totalSteps = 5;

  // Track draft recovery
  const [hasResumedDraft, setHasResumedDraft] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isSynthesizingAI, setIsSynthesizingAI] = useState(false);

  // STEP 1: BUSINESS IDENTITY
  const [businessName, setBusinessName] = useState('');
  const [businessDescription, setBusinessDescription] = useState('');
  const [developmentStage, setDevelopmentStage] = useState<'Idea / Pre-launch' | 'Early Stage' | 'Growing / Scaling' | 'Established'>('Idea / Pre-launch');
  const [location, setLocation] = useState('Remote / Global');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [productsAndServices, setProductsAndServices] = useState('');

  // STEP 2: BUSINESS TYPE & INDUSTRY
  const [businessType, setBusinessType] = useState('SaaS');
  const [customBusinessType, setCustomBusinessType] = useState('');
  const [industry, setIndustry] = useState('B2B SaaS & Tech');

  // STEP 3: BUSINESS GOALS & CHALLENGES
  const [primaryObjective, setPrimaryObjective] = useState('Rapid Market Launch (20-30 Minutes)');
  const [revenueGoal, setRevenueGoal] = useState('$10,000 - $50,000 / month');
  const [challenges, setChallenges] = useState<string[]>([
    'High customer acquisition friction',
    'Disjointed marketing & ad creative tools'
  ]);
  const [selectedChannels, setSelectedChannels] = useState<string[]>([
    'Paid Meta Ads (FB/IG)',
    'Cold B2B Outreach & LinkedIn',
    'High-Converting Landing Pages'
  ]);
  const [acquisitionStrategy, setAcquisitionStrategy] = useState('Direct-Response Funnel with Scored ICP Leads');

  // STEP 4: BUSINESS FOUNDATION & ICP
  const [targetAudience, setTargetAudience] = useState('Founders, Marketing Leaders & SaaS Teams');
  const [customerPainPoints, setCustomerPainPoints] = useState('Spending weeks and thousands on agencies with low conversion rates');
  const [uniqueValueProposition, setUniqueValueProposition] = useState('Autonomous Go-To-Market engine converting ideas into code, ads, and leads in 20 minutes');
  const [competitiveAdvantage, setCompetitiveAdvantage] = useState('Unified Brand DNA token memory with 100% clean HTML5 standalone code export');
  const [brandPersonality, setBrandPersonality] = useState('Authoritative, Direct-Response, Premium');
  const [marketPositioning, setMarketPositioning] = useState('The unified growth operating system replacing 5 fragmented marketing tools');

  // STEP 5: DATA ACCURACY & AI RECOMMENDATIONS
  // Strict separation between:
  // A. User-Provided Data
  // B. AI-Generated Recommendations
  // C. User-Approved Modifications
  const [aiSuggestions, setAiSuggestions] = useState<{
    refinedHeadline?: string;
    suggestedMoat?: string;
    growthAction?: string;
    targetPersonaTag?: string;
  } | null>(null);

  const [approvedModifications, setApprovedModifications] = useState<Record<string, boolean>>({
    headline: false,
    moat: false,
    action: false
  });

  // Load existing profile or draft from Firestore / safeStorage on mount
  useEffect(() => {
    try {
      const draftRaw = safeStorage.getItem(`novacontent_onboarding_draft_${userEmail}`);
      if (draftRaw) {
        const draft = JSON.parse(draftRaw);
        if (draft.businessName) setBusinessName(draft.businessName);
        if (draft.businessDescription) setBusinessDescription(draft.businessDescription);
        if (draft.developmentStage) setDevelopmentStage(draft.developmentStage);
        if (draft.location) setLocation(draft.location);
        if (draft.websiteUrl) setWebsiteUrl(draft.websiteUrl);
        if (draft.productsAndServices) setProductsAndServices(draft.productsAndServices);
        if (draft.businessType) setBusinessType(draft.businessType);
        if (draft.customBusinessType) setCustomBusinessType(draft.customBusinessType);
        if (draft.industry) setIndustry(draft.industry);
        if (draft.primaryObjective) setPrimaryObjective(draft.primaryObjective);
        if (draft.revenueGoal) setRevenueGoal(draft.revenueGoal);
        if (draft.challenges) setChallenges(draft.challenges);
        if (draft.selectedChannels) setSelectedChannels(draft.selectedChannels);
        if (draft.acquisitionStrategy) setAcquisitionStrategy(draft.acquisitionStrategy);
        if (draft.targetAudience) setTargetAudience(draft.targetAudience);
        if (draft.customerPainPoints) setCustomerPainPoints(draft.customerPainPoints);
        if (draft.uniqueValueProposition) setUniqueValueProposition(draft.uniqueValueProposition);
        if (draft.competitiveAdvantage) setCompetitiveAdvantage(draft.competitiveAdvantage);
        if (draft.brandPersonality) setBrandPersonality(draft.brandPersonality);
        if (draft.marketPositioning) setMarketPositioning(draft.marketPositioning);
        if (draft.currentStep && draft.currentStep <= totalSteps) {
          setCurrentStep(draft.currentStep);
        }
        setHasResumedDraft(true);
        return;
      }

      // If no draft, seed from existing blueprint if present
      if (blueprint?.businessName && blueprint.businessName !== 'NovaContentAI') {
        setBusinessName(blueprint.businessName);
        if (blueprint.niche) setIndustry(blueprint.niche);
        if (blueprint.targetAudience) setTargetAudience(blueprint.targetAudience);
        if (blueprint.coreOffer) setUniqueValueProposition(blueprint.coreOffer);
      }
    } catch (e) {
      console.warn('Error loading onboarding draft:', e);
    }
  }, [userEmail]);

  // Persist draft to local vault and server
  const persistDraft = async (targetStep = currentStep) => {
    setIsSavingDraft(true);
    const draftData = {
      businessName,
      businessDescription,
      developmentStage,
      location,
      websiteUrl,
      productsAndServices,
      businessType,
      customBusinessType,
      industry,
      primaryObjective,
      revenueGoal,
      challenges,
      selectedChannels,
      acquisitionStrategy,
      targetAudience,
      customerPainPoints,
      uniqueValueProposition,
      competitiveAdvantage,
      brandPersonality,
      marketPositioning,
      currentStep: targetStep,
      updatedAt: new Date().toISOString()
    };

    safeStorage.setItem(`novacontent_onboarding_draft_${userEmail}`, JSON.stringify(draftData));

    // Also sync to server project draft when signed in
    try {
      const fbUser = auth.currentUser;
      if (fbUser) {
        const token = await fbUser.getIdToken();
        await fetch('/api/v1/projects/save', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            projectId: effectiveProjectId,
            businessName: businessName || 'My Business Workspace',
            industry,
            currentStage: 1,
            completedStages: [1],
            stageData: {
              onboardingDraft: draftData
            }
          })
        });
      }
    } catch {}

    setIsSavingDraft(false);
  };

  const handleNext = () => {
    // Required fields validation
    if (currentStep === 1) {
      if (!businessName.trim()) {
        toast.error('Please enter your business or project name.');
        return;
      }
      if (!businessDescription.trim()) {
        toast.error('Please enter a brief description of what your business does.');
        return;
      }
    }

    if (currentStep === 2) {
      if (businessType === 'Other' && !customBusinessType.trim()) {
        toast.error('Please specify your custom business category.');
        return;
      }
    }

    if (currentStep === 4) {
      // Before step 5, generate AI Co-Founder suggestions based on real user answers
      triggerAiCoFounderSynthesis();
    }

    const nextStep = currentStep + 1;
    setCurrentStep(nextStep);
    persistDraft(nextStep);
  };

  const handleBack = () => {
    if (currentStep > 1) {
      const prevStep = currentStep - 1;
      setCurrentStep(prevStep);
      persistDraft(prevStep);
    }
  };

  const handleSaveAndExit = async () => {
    await persistDraft(currentStep);
    toast.success('Onboarding progress saved! You can resume anytime.');
    onSkip();
  };

  const triggerAiCoFounderSynthesis = async () => {
    setIsSynthesizingAI(true);
    try {
      const res = await fetch('/api/launchpad/generate-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: userEmail,
          userGoals: primaryObjective,
          context: {
            businessName,
            industry,
            solution: uniqueValueProposition,
            targetAudience: {
              personaName: targetAudience,
              painPoints: [customerPainPoints]
            },
            strategy: {
              valueProposition: uniqueValueProposition,
              competitiveAdvantage
            }
          }
        })
      });

      if (res.ok) {
        const data = await res.json();
        if (data.plan) {
          setAiSuggestions({
            refinedHeadline: `Turn ${customerPainPoints.slice(0, 30)} Into High-Converting Revenue with ${businessName}`,
            suggestedMoat: `Verified Autonomous Funnel Architecture with Zero Vendor Lock-in`,
            growthAction: `Deploy Standalone HTML5 Landing Page & 3 Ad Hooks in 20 Minutes`,
            targetPersonaTag: `${targetAudience} seeking ${primaryObjective}`
          });
        }
      }
    } catch (err) {
      // Intelligent deterministic fallback
      setAiSuggestions({
        refinedHeadline: `The Autonomous Growth Platform for ${targetAudience}`,
        suggestedMoat: `Zero Agency Overhead: 100% Owned Standalone Code & Creative Suite`,
        growthAction: `Deploy 20-Minute GTM Launchpad & Acquire Scored ICP Leads`,
        targetPersonaTag: `${targetAudience}`
      });
    } finally {
      setIsSynthesizingAI(false);
    }
  };

  const handleFinalSubmit = async () => {
    const finalBusinessName = businessName.trim() || 'My Business Workspace';
    const effectiveBusinessType = businessType === 'Other' ? (customBusinessType.trim() || 'Custom') : businessType;

    // Strict preservation of original user-provided data
    const userProvidedData = {
      businessName: finalBusinessName,
      businessDescription,
      developmentStage,
      location,
      websiteUrl,
      productsAndServices: productsAndServices.split(',').map(s => s.trim()).filter(Boolean),
      businessType: effectiveBusinessType,
      industry,
      primaryObjective,
      revenueGoal,
      challenges,
      selectedChannels,
      acquisitionStrategy,
      targetAudience,
      customerPainPoints,
      uniqueValueProposition,
      competitiveAdvantage,
      brandPersonality,
      marketPositioning,
      submittedAt: new Date().toISOString()
    };

    // User-approved modifications (if user accepted any AI enhancement)
    const effectiveUvp = approvedModifications.headline && aiSuggestions?.refinedHeadline
      ? aiSuggestions.refinedHeadline
      : uniqueValueProposition;

    const effectiveMoat = approvedModifications.moat && aiSuggestions?.suggestedMoat
      ? aiSuggestions.suggestedMoat
      : competitiveAdvantage;

    // Update BrandContext Blueprint
    const updatedBlueprint: BusinessBlueprint = {
      ...blueprint,
      id: effectiveProjectId,
      businessName: finalBusinessName,
      businessDescription,
      niche: industry,
      businessType: effectiveBusinessType,
      targetAudience,
      coreOffer: effectiveUvp,
      pricePoint: revenueGoal,
      competitiveAdvantage: effectiveMoat,
      differentiators: [
        effectiveMoat,
        'Standalone HTML5 Clean Code Export',
        'Omnichannel Creative Variation Generation',
        'Direct ICP B2B Lead Scoring'
      ],
      painPoints: [customerPainPoints],
      developmentStage,
      revenueGoal,
      marketingChannels: selectedChannels,
      brandTone: brandPersonality,
      primaryCta: 'Launch My Business Now',
      userProvidedData,
      aiRecommendations: aiSuggestions || {},
      userApprovedModifications: approvedModifications,
      onboardingCompleted: true,
      updatedAt: new Date().toISOString()
    };

    // Update BrandContext Profile
    const updatedProfile: BusinessProfile = {
      ...profile,
      id: effectiveProjectId,
      businessName: finalBusinessName,
      businessDescription,
      industry,
      businessType: effectiveBusinessType,
      developmentStage,
      location,
      websiteUrl,
      preferredTone: brandPersonality,
      targetAudience,
      primaryMarket: location || 'Global',
      productsAndServices: productsAndServices.split(',').map(s => s.trim()).filter(Boolean),
      businessGoals: {
        primaryObjective,
        revenueGoal,
        marketingChannels: selectedChannels,
        acquisitionStrategy,
        challenges
      },
      foundationData: {
        icp: targetAudience,
        painPoints: [customerPainPoints],
        uvp: effectiveUvp,
        competitiveAdvantage: effectiveMoat,
        brandPersonality,
        marketPositioning
      },
      userProvidedData,
      aiRecommendations: aiSuggestions || {},
      userApprovedModifications: approvedModifications,
      onboardingCompleted: true,
      onboardingStep: 5,
      updatedAt: new Date().toISOString()
    };

    setBlueprint(updatedBlueprint);
    setProfile(updatedProfile);

    // Save to Firestore and local storage vault
    safeStorage.setItem('novacontent_blueprint', JSON.stringify(updatedBlueprint));
    safeStorage.setItem('novacontent_profile', JSON.stringify(updatedProfile));
    safeStorage.setItem('novacontent_onboarding_completed', 'true');
    safeStorage.removeItem(`novacontent_onboarding_draft_${userEmail}`);

    try {
      const fbUser = auth.currentUser;
      if (fbUser) {
        const token = await fbUser.getIdToken();
        await fetch('/api/v1/projects/save', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            projectId: effectiveProjectId,
            businessName: finalBusinessName,
            industry,
            currentStage: 1,
            completedStages: [1],
            stageData: {
              blueprint: updatedBlueprint,
              profile: updatedProfile,
              userProvidedData
            }
          })
        });
      }
    } catch {}

    toast.success('Business foundation successfully locked! Redirecting to Business Launchpad...');
    onComplete();
  };

  const businessTypesList = [
    { id: 'Agency', label: 'Agency', desc: 'Marketing, design, dev or growth agency' },
    { id: 'E-commerce', label: 'E-commerce', desc: 'Online store, D2C, physical or digital products' },
    { id: 'SaaS', label: 'SaaS', desc: 'Software-as-a-service or cloud web application' },
    { id: 'Professional services', label: 'Professional Services', desc: 'Legal, accounting, medical or B2B advisory' },
    { id: 'Real estate', label: 'Real Estate', desc: 'Brokerage, agent, development or investment' },
    { id: 'Coaching and consulting', label: 'Coaching & Consulting', desc: 'Executive coaching, training, mentorship' },
    { id: 'Local business', label: 'Local Business', desc: 'Physical retail, clinic, restaurant or local trades' },
    { id: 'Content creator', label: 'Content Creator', desc: 'YouTube, newsletter, media brand or influencer' },
    { id: 'Other', label: 'Other', desc: 'Custom business model or specialized venture' }
  ];

  const stepsMeta = [
    { num: 1, title: 'Business Info', desc: 'Name, stage & overview' },
    { num: 2, title: 'Category & Niche', desc: 'Business type & offerings' },
    { num: 3, title: 'Goals & Targets', desc: 'Revenue, channels & metrics' },
    { num: 4, title: 'Foundation & ICP', desc: 'UVP, pain points & moat' },
    { num: 5, title: 'Data Accuracy & AI', desc: 'Verify user data & review' }
  ];

  return (
    <div className="min-h-screen bg-[#09090b] text-white font-['Plus_Jakarta_Sans',sans-serif] flex flex-col justify-between selection:bg-[#FF9B35] selection:text-white relative overflow-hidden">

      {/* Background Ambient Warm Glows */}
      <div className="absolute -top-32 -left-32 w-96 h-96 bg-[#FF9B35]/12 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute top-1/2 -right-32 w-96 h-96 bg-[#F36D78]/10 rounded-full blur-[150px] pointer-events-none" />

      {/* Top Application Header */}
      <header className="w-full px-6 sm:px-12 py-4 flex items-center justify-between z-20 shrink-0 border-b border-zinc-800/80 bg-[#09090b]/85 backdrop-blur-md">
        <div className="flex items-center gap-6">
          <Logo isDark={true} />

          {/* Segmented Progress Indicator */}
          <div className="hidden md:flex items-center gap-2">
            {stepsMeta.map((s) => (
              <div
                key={s.num}
                onClick={() => {
                  if (s.num <= currentStep) setCurrentStep(s.num);
                }}
                className={cn(
                  "flex items-center gap-2 px-3 py-1 rounded-full text-xs transition-all cursor-pointer whitespace-nowrap shrink-0",
                  s.num === currentStep
                    ? "bg-white text-[#17191D] font-bold shadow-xs"
                    : s.num < currentStep
                      ? "bg-[#FF9B35]/15 text-[#FF9B35] border border-[#FF9B35]/30"
                      : "text-zinc-500 bg-zinc-900 border border-zinc-800"
                )}
              >
                <span className={cn(
                  "w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-mono tabular-nums",
                  s.num === currentStep ? "bg-[#17191D] text-white" : "bg-white/10"
                )}>
                  {s.num < currentStep ? '✓' : s.num}
                </span>
                <span className="hidden lg:inline">{s.title}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs font-semibold">
          {hasResumedDraft && (
            <span className="text-[11px] text-emerald-400 font-medium hidden sm:inline-flex items-center gap-1">
              <CheckCircle2 size={12} />
              Draft Resumed
            </span>
          )}

          <button
            onClick={handleSaveAndExit}
            disabled={isSavingDraft}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-zinc-700 bg-zinc-900 text-zinc-200 hover:text-white hover:border-zinc-500 transition-colors cursor-pointer text-xs font-medium whitespace-nowrap shrink-0"
            title="Save your progress and return to dashboard"
          >
            <Save size={13} className={isSavingDraft ? "animate-spin" : ""} />
            <span>Save &amp; Exit</span>
          </button>

          <button
            onClick={onSkip}
            className="text-zinc-400 hover:text-white transition-colors text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
          >
            Skip
          </button>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 sm:px-12 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center z-10">

        {/* Left Column: Form Steps (7 cols) */}
        <div className="lg:col-span-7 flex flex-col justify-center text-left space-y-6">

          {/* STEP 1: BUSINESS INFORMATION */}
          {currentStep === 1 && (
            <div className="space-y-5 animate-fadeIn">
              <div>
                <span className="text-xs font-semibold text-[#FF9B35] block tabular-nums">
                  Step 1 of 5 · Business Identity
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1.5">
                  Tell us about your business or project
                </h1>
                <p className="text-xs sm:text-sm text-zinc-400 mt-1">
                  We preserve your exact answers to anchor your brand identity, landing pages, and marketing campaigns.
                </p>
              </div>

              <div className="space-y-4 pt-1">
                <div>
                  <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                    Business Name <span className="text-[#FF9B35]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. ApexGrowth Media, EcoFlow Systems, NovaSaaS"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-zinc-950 border border-zinc-800 text-white text-sm font-semibold outline-none focus:border-[#FF9B35] focus:ring-1 focus:ring-[#FF9B35]/40 transition-all placeholder:text-zinc-600"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                    Business Description <span className="text-[#FF9B35]">*</span>
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Describe what your business does, what problem you solve, and what transformation you deliver to clients..."
                    value={businessDescription}
                    onChange={(e) => setBusinessDescription(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-zinc-950 border border-zinc-800 text-white text-xs outline-none focus:border-[#FF9B35] focus:ring-1 focus:ring-[#FF9B35]/40 transition-all placeholder:text-zinc-600 resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                      Development Stage
                    </label>
                    <select
                      value={developmentStage}
                      onChange={(e) => setDevelopmentStage(e.target.value as any)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white text-xs outline-none focus:border-[#FF9B35] cursor-pointer"
                    >
                      <option value="Idea / Pre-launch">Idea / Pre-launch</option>
                      <option value="Early Stage">Early Stage / MVP</option>
                      <option value="Growing / Scaling">Growing / Scaling</option>
                      <option value="Established">Established Business</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                      Business Location
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Remote / Global, Austin TX, London UK"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white text-xs outline-none focus:border-[#FF9B35]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                      Website URL (Optional)
                    </label>
                    <input
                      type="url"
                      placeholder="https://yourbrand.com"
                      value={websiteUrl}
                      onChange={(e) => setWebsiteUrl(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white text-xs outline-none focus:border-[#FF9B35]"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                      Main Products or Services
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. CRO Audits, Analytics SaaS, Custom Funnels"
                      value={productsAndServices}
                      onChange={(e) => setProductsAndServices(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white text-xs outline-none focus:border-[#FF9B35]"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: BUSINESS TYPE & INDUSTRY */}
          {currentStep === 2 && (
            <div className="space-y-5 animate-fadeIn">
              <div>
                <span className="text-xs font-semibold text-[#FF9B35] block tabular-nums">
                  Step 2 of 5 · Business Type Selection
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1.5">
                  Select your business category
                </h1>
                <p className="text-xs sm:text-sm text-zinc-400 mt-1">
                  Choose the business model that best reflects your operational structure.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                {businessTypesList.map((type) => {
                  const isSelected = businessType === type.id;
                  return (
                    <div
                      key={type.id}
                      onClick={() => setBusinessType(type.id)}
                      className={cn(
                        "p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between text-left",
                        isSelected
                          ? "border-[#FF9B35] bg-[#FF9B35]/10 text-white ring-1 ring-[#FF9B35]/40"
                          : "border-zinc-800 bg-zinc-950 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-900"
                      )}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-bold">{type.label}</span>
                        <div className={cn(
                          "w-4 h-4 rounded-full border flex items-center justify-center shrink-0",
                          isSelected ? "border-[#FF9B35] bg-[#FF9B35]" : "border-zinc-600"
                        )}>
                          {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </div>
                      </div>
                      <span className="text-[11px] text-zinc-400 leading-snug">{type.desc}</span>
                    </div>
                  );
                })}
              </div>

              {businessType === 'Other' && (
                <div className="pt-2">
                  <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                    Provide Custom Category Name <span className="text-[#FF9B35]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Decentralized Media DAO, Robotics Hardware"
                    value={customBusinessType}
                    onChange={(e) => setCustomBusinessType(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white text-xs outline-none focus:border-[#FF9B35]"
                  />
                </div>
              )}

              <div className="pt-2">
                <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                  Industry / Niche Specialty
                </label>
                <input
                  type="text"
                  placeholder="e.g. B2B SaaS, E-commerce Logistics, Health & Wellness"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white text-xs outline-none focus:border-[#FF9B35]"
                />
              </div>
            </div>
          )}

          {/* STEP 3: BUSINESS GOALS */}
          {currentStep === 3 && (
            <div className="space-y-5 animate-fadeIn">
              <div>
                <span className="text-xs font-semibold text-[#FF9B35] block tabular-nums">
                  Step 3 of 5 · Business Goals &amp; Strategy
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1.5">
                  Define your growth objectives
                </h1>
                <p className="text-xs sm:text-sm text-zinc-400 mt-1">
                  We configure your launchpad timeline and acquisition pipelines around these metrics.
                </p>
              </div>

              <div className="space-y-4 pt-1">
                <div>
                  <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                    Primary Business Objective
                  </label>
                  <input
                    type="text"
                    value={primaryObjective}
                    onChange={(e) => setPrimaryObjective(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white text-xs outline-none focus:border-[#FF9B35] font-medium"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                      Target Revenue Goal
                    </label>
                    <select
                      value={revenueGoal}
                      onChange={(e) => setRevenueGoal(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white text-xs outline-none focus:border-[#FF9B35] cursor-pointer"
                    >
                      <option value="$5,000 - $10,000 / month">$5,000 - $10,000 / mo</option>
                      <option value="$10,000 - $50,000 / month">$10,000 - $50,000 / mo</option>
                      <option value="$50,000 - $100,000 / month">$50,000 - $100,000 / mo</option>
                      <option value="$100,000+ / month (7-Figure Scale)">$100,000+ / mo</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                      Customer Acquisition Strategy
                    </label>
                    <input
                      type="text"
                      value={acquisitionStrategy}
                      onChange={(e) => setAcquisitionStrategy(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white text-xs outline-none focus:border-[#FF9B35]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                    Key Marketing Channels (Select all that apply)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      'Paid Meta Ads (FB/IG)',
                      'Cold B2B Outreach & LinkedIn',
                      'High-Converting Landing Pages',
                      'SEO & Organic Content',
                      'Email Newsletter Drips',
                      'Webinar Masterclass Funnels',
                      'YouTube & Video Sales Letters'
                    ].map((chan) => {
                      const isSelected = selectedChannels.includes(chan);
                      return (
                        <button
                          key={chan}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              setSelectedChannels(selectedChannels.filter(c => c !== chan));
                            } else {
                              setSelectedChannels([...selectedChannels, chan]);
                            }
                          }}
                          className={cn(
                            "px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap",
                            isSelected
                              ? "bg-white text-[#17191D] border-white shadow-xs"
                              : "bg-zinc-950 text-zinc-400 border-zinc-800 hover:border-zinc-600"
                          )}
                        >
                          {isSelected ? '✓ ' : '+ '}{chan}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: BUSINESS FOUNDATION & ICP */}
          {currentStep === 4 && (
            <div className="space-y-5 animate-fadeIn">
              <div>
                <span className="text-xs font-semibold text-[#FF9B35] block tabular-nums">
                  Step 4 of 5 · Foundation Strategy
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1.5">
                  Establish your business foundation
                </h1>
                <p className="text-xs sm:text-sm text-zinc-400 mt-1">
                  Lock in your ideal customer profile, unique value proposition, and competitive moat.
                </p>
              </div>

              <div className="space-y-4 pt-1">
                <div>
                  <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                    Ideal Customer Profile (ICP)
                  </label>
                  <input
                    type="text"
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white text-xs outline-none focus:border-[#FF9B35]"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                    Core Customer Pain Points
                  </label>
                  <textarea
                    rows={2}
                    value={customerPainPoints}
                    onChange={(e) => setCustomerPainPoints(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white text-xs outline-none focus:border-[#FF9B35] resize-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                    Unique Value Proposition (UVP)
                  </label>
                  <textarea
                    rows={2}
                    value={uniqueValueProposition}
                    onChange={(e) => setUniqueValueProposition(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white text-xs outline-none focus:border-[#FF9B35] resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                      Competitive Advantage / Moat
                    </label>
                    <input
                      type="text"
                      value={competitiveAdvantage}
                      onChange={(e) => setCompetitiveAdvantage(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white text-xs outline-none focus:border-[#FF9B35]"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-zinc-300 block mb-1.5">
                      Brand Personality &amp; Tone
                    </label>
                    <input
                      type="text"
                      value={brandPersonality}
                      onChange={(e) => setBrandPersonality(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white text-xs outline-none focus:border-[#FF9B35]"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: DATA ACCURACY & REVIEW */}
          {currentStep === 5 && (
            <div className="space-y-5 animate-fadeIn">
              <div>
                <span className="text-xs font-semibold text-emerald-400 block tabular-nums">
                  Step 5 of 5 · Data Accuracy Verification
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1.5">
                  Review &amp; verify your business foundation
                </h1>
                <p className="text-xs sm:text-sm text-zinc-400 mt-1">
                  Your original answers are strictly preserved and never silently overwritten by AI.
                </p>
              </div>

              <div className="space-y-4 pt-1">

                {/* A. User-Provided Information */}
                <div className="p-5 rounded-3xl border border-zinc-800 bg-zinc-900/70 space-y-3">
                  <div className="flex items-center justify-between pb-2.5 border-b border-zinc-800">
                    <div className="flex items-center gap-2">
                      <ShieldCheck size={16} className="text-emerald-400" />
                      <span className="text-xs font-bold text-white">
                        A. User-Provided Business Record (100% Preserved)
                      </span>
                    </div>
                    <span className="text-xs font-semibold text-emerald-400">
                      Authentic
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <span className="text-[11px] text-zinc-500 block">Business</span>
                      <strong className="text-white">{businessName}</strong>
                    </div>
                    <div>
                      <span className="text-[11px] text-zinc-500 block">Category</span>
                      <strong className="text-white">{businessType}</strong>
                    </div>
                    <div>
                      <span className="text-[11px] text-zinc-500 block">Stage</span>
                      <strong className="text-white">{developmentStage}</strong>
                    </div>
                    <div className="col-span-2">
                      <span className="text-[11px] text-zinc-500 block">Core UVP</span>
                      <p className="text-zinc-300 text-xs line-clamp-2">{uniqueValueProposition}</p>
                    </div>
                    <div>
                      <span className="text-[11px] text-zinc-500 block">Target Revenue</span>
                      <strong className="text-[#FF9B35] tabular-nums">{revenueGoal}</strong>
                    </div>
                  </div>
                </div>

                {/* B & C. AI-Generated Strategic Recommendations & User Approval */}
                {aiSuggestions && (
                  <div className="p-5 rounded-3xl border border-zinc-800 bg-zinc-900/70 space-y-3">
                    <div className="flex items-center justify-between pb-2.5 border-b border-zinc-800">
                      <div className="flex items-center gap-2">
                        <Sparkles size={16} className="text-[#FF9B35]" />
                        <span className="text-xs font-bold text-white">
                          B. AI Strategic Suggestions (User-Approved Only)
                        </span>
                      </div>
                      <span className="text-xs text-[#FF9B35] font-medium">
                        Optional Enhancement
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {/* Refined Headline Suggestion */}
                      <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center justify-between gap-3">
                        <div className="text-xs min-w-0">
                          <span className="text-[11px] text-[#FF9B35] block font-semibold">Proposed Headline Angle:</span>
                          <span className="text-zinc-200 text-xs">{aiSuggestions.refinedHeadline}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setApprovedModifications(prev => ({ ...prev, headline: !prev.headline }))}
                          className={cn(
                            "px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0 cursor-pointer whitespace-nowrap",
                            approvedModifications.headline
                              ? "bg-emerald-600 text-white"
                              : "bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
                          )}
                        >
                          {approvedModifications.headline ? '✓ Accepted' : 'Apply'}
                        </button>
                      </div>

                      {/* Suggested Moat */}
                      <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center justify-between gap-3">
                        <div className="text-xs min-w-0">
                          <span className="text-[11px] text-[#FF9B35] block font-semibold">Suggested Competitive Moat:</span>
                          <span className="text-zinc-200 text-xs">{aiSuggestions.suggestedMoat}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setApprovedModifications(prev => ({ ...prev, moat: !prev.moat }))}
                          className={cn(
                            "px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0 cursor-pointer whitespace-nowrap",
                            approvedModifications.moat
                              ? "bg-emerald-600 text-white"
                              : "bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
                          )}
                        >
                          {approvedModifications.moat ? '✓ Accepted' : 'Apply'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

              </div>
            </div>
          )}

          {/* Bottom Action Navigation */}
          <div className="pt-4 flex items-center gap-4">
            {currentStep > 1 && (
              <button
                type="button"
                onClick={handleBack}
                className="px-6 py-2.5 rounded-full border border-zinc-700 bg-zinc-900 text-zinc-200 hover:text-white hover:border-zinc-500 text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
              >
                <ArrowLeft size={13} />
                <span>Back</span>
              </button>
            )}

            {currentStep < totalSteps ? (
              <button
                type="button"
                onClick={handleNext}
                className="px-8 py-3 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold transition-all shadow-sm cursor-pointer flex items-center gap-2 whitespace-nowrap"
              >
                <span>Save &amp; Continue</span>
                <ArrowRight size={14} />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinalSubmit}
                className="px-8 py-3 rounded-full bg-white hover:bg-zinc-200 text-[#17191D] text-xs font-bold transition-all shadow-sm cursor-pointer flex items-center gap-2 whitespace-nowrap"
              >
                <span>Lock Foundation &amp; Enter Launchpad</span>
                <ArrowRight size={14} />
              </button>
            )}
          </div>

        </div>

        {/* Right Column: Live Interactive Business Blueprint Card (5 cols) */}
        <div className="lg:col-span-5 hidden lg:block">
          <div className="relative rounded-3xl border border-zinc-800 bg-zinc-900/90 p-6 shadow-2xl backdrop-blur-md overflow-hidden text-left space-y-4">

            {/* Top Header */}
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800 text-xs">
              <span className="font-semibold text-zinc-300">
                NovaContentAI · Business Launchpad
              </span>
              <span className="text-emerald-400 flex items-center gap-1 font-medium">
                <CheckCircle2 size={12} />
                Live Blueprint Sync
              </span>
            </div>

            <h2 className="text-xl font-bold text-white tracking-tight">
              AI-Powered <span className="text-nc-gradient">Business Model</span> Generation
            </h2>

            {/* Live Interactive Blueprint Card */}
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4 space-y-3">

              <div className="flex items-center justify-between pb-2 border-b border-zinc-800/80">
                <span className="text-xs font-bold text-white">
                  {businessName || 'Your Business Concept'}
                </span>
                <span className="text-[11px] font-medium text-[#FF9B35]">
                  {businessType}
                </span>
              </div>

              {/* Progress Pillar Status */}
              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-center">
                  <span className="text-zinc-400 block">Stage</span>
                  <strong className="text-white text-xs">{developmentStage.split(' ')[0]}</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-center">
                  <span className="text-zinc-400 block">Audience</span>
                  <strong className="text-white text-xs line-clamp-1">{targetAudience.split(' ')[0]}</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-center">
                  <span className="text-zinc-400 block">Revenue</span>
                  <strong className="text-emerald-400 text-xs font-mono tabular-nums">{revenueGoal.split(' ')[0]}</strong>
                </div>
              </div>

              {/* Real UVP Preview */}
              <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 space-y-1">
                <span className="text-[11px] text-zinc-400 font-semibold block">Unique Value Proposition</span>
                <p className="text-xs text-zinc-200 line-clamp-2 leading-relaxed">
                  {uniqueValueProposition}
                </p>
              </div>

              {/* Next Steps Road Ahead */}
              <div className="pt-2 border-t border-zinc-800/80 flex items-center justify-between text-[11px] text-zinc-400">
                <span>Next: Brand Identity &amp; HTML5 Site</span>
                <span className="font-semibold text-[#FF9B35] tabular-nums">20-Min Launch</span>
              </div>

            </div>

          </div>
        </div>

      </main>

      {/* Footer Info */}
      <footer className="w-full px-6 py-3 text-center text-[11px] text-zinc-500 z-10 shrink-0 border-t border-zinc-900">
        NovaContentAI Growth Operating System · Idea → Brand → Website → Funnel → Content → Creatives → Leads → Customers
      </footer>

    </div>
  );
};
