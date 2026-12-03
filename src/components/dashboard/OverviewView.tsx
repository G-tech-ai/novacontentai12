import React from 'react';
import { 
  Users, 
  Palette, 
  Code, 
  TrendingUp, 
  ArrowRight, 
  CheckCircle2, 
  Sparkles, 
  Globe, 
  FileText, 
  Wand2, 
  Kanban, 
  ShieldCheck, 
  Rocket, 
  Clock, 
  ChevronRight, 
  Zap, 
  Target,
  UserCheck,
  AlertCircle
} from 'lucide-react';
import { useBrandContext } from '../../contexts/BrandContext';
import { useAuth } from '../../contexts/AuthContext';
import { cn } from '../../lib/utils';
import { safeStorage } from '../../utils/safeStorage';
import { Logo } from '../ui/Logo';

interface OverviewViewProps {
  isDark?: boolean;
  onNavigateTab: (tabId: string) => void;
  onOpenQuestionnaire?: () => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  isDark = false,
  onNavigateTab,
  onOpenQuestionnaire
}) => {
  const { blueprint, profile } = useBrandContext();
  const { user, credits } = useAuth();

  // Real data from Firestore / BrandContext
  const businessName = blueprint?.businessName || profile?.businessName;
  const industry = blueprint?.niche || profile?.industry;
  const targetAudience = blueprint?.targetAudience || profile?.targetAudience;
  const coreOffer = blueprint?.coreOffer;
  const pricePoint = blueprint?.pricePoint;

  const hasBusiness = Boolean(businessName && (industry || coreOffer));

  // Dynamic milestone validation based on real saved records
  const hasFoundation = Boolean(businessName && targetAudience && coreOffer);
  const hasBrandTokens = Boolean(blueprint?.brandColors?.primary || blueprint?.brandTone);
  const hasLandingPage = Boolean(safeStorage.getItem('novacontent_page_html'));
  const hasCreatives = Boolean(safeStorage.getItem('novacontent_creatives_exported'));
  const hasLeads = Boolean(safeStorage.getItem('novacontent_leads_saved'));

  // 20-30 min launch checklist items based on real progress
  const launchTasks = [
    { id: 'foundation', label: 'Lock Business Foundation & ICP', done: hasFoundation, tab: 'foundation' },
    { id: 'brandkit', label: 'Generate Brand Tokens & SVG Logo', done: hasBrandTokens, tab: 'brandkit' },
    { id: 'page_architect', label: 'Build Standalone HTML5 Landing Page', done: hasLandingPage, tab: 'page_architect' },
    { id: 'nova_design', label: 'Generate Multi-Format Ad Graphics', done: hasCreatives, tab: 'nova_design' },
    { id: 'leads', label: 'Qualify B2B Customer Leads', done: hasLeads, tab: 'leads' }
  ];

  const completedLaunchTasks = launchTasks.filter(t => t.done).length;
  const launchProgressPercent = Math.round((completedLaunchTasks / launchTasks.length) * 100);

  // Growth Recommendations linking to functional modules
  const recommendations = [
    {
      title: hasFoundation ? 'Review business foundation' : 'Complete your business foundation',
      desc: 'Define target audience, competitive moat, and core transformation offer.',
      tab: 'foundation',
      badge: 'Foundation',
      icon: Target,
      done: hasFoundation
    },
    {
      title: hasBrandTokens ? 'Inspect active brand tokens' : 'Establish your brand identity',
      desc: 'Lock in atomic color palette, typography hierarchy, and vector SVG logo.',
      tab: 'brandkit',
      badge: 'Brand Kit',
      icon: Palette,
      done: hasBrandTokens
    },
    {
      title: hasLandingPage ? 'Export updated landing page' : 'Create your business website',
      desc: 'Generate clean, standalone HTML5 & React code with zero vendor lock-in.',
      tab: 'page_architect',
      badge: 'Website',
      icon: Globe,
      done: hasLandingPage
    },
    {
      title: 'Generate marketing copy & hooks',
      desc: 'Formulate high-converting AIDA, PAS, and Hook-Story-Offer sales copy.',
      tab: 'copywriting',
      badge: 'Copywriting',
      icon: FileText,
      done: false
    },
    {
      title: 'Discover potential ICP customers',
      desc: 'Search, verify, and score high-intent B2B decision-makers matching your niche.',
      tab: 'leads',
      badge: 'Leads',
      icon: Users,
      done: hasLeads
    }
  ];

  // Quick Action Shortcuts
  const quickActions = [
    { label: 'Build my brand', tab: 'brandkit', icon: Palette, color: 'text-[#FF9B35] bg-[#FFF5EC]' },
    { label: 'Create my website', tab: 'page_architect', icon: Globe, color: 'text-[#17191D] bg-[#F2EFE9]' },
    { label: 'Generate marketing content', tab: 'copywriting', icon: FileText, color: 'text-[#F36D78] bg-[#FFF1F2]' },
    { label: 'Create advertising creatives', tab: 'nova_design', icon: Wand2, color: 'text-[#FF9B35] bg-[#FFF5EC]' },
    { label: 'Find new leads', tab: 'leads', icon: Users, color: 'text-emerald-700 bg-emerald-50' },
    { label: 'Manage customers', tab: 'crm', icon: Kanban, color: 'text-amber-700 bg-amber-50' }
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16 text-left">
      
      {/* 1. TOP WELCOME & METRIC STATUS BAR */}
      <div className={cn(
        "p-6 sm:p-7 rounded-3xl border transition-colors flex flex-col md:flex-row md:items-center justify-between gap-6",
        isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-[#E8E4DC] text-[#17191D] shadow-xs"
      )}>
        <div>
          <div className="flex items-center gap-3 mb-2">
            <Logo isDark={isDark} />
            <span className={cn("text-xs", isDark ? "text-zinc-600" : "text-[#D4CEC2]")}>·</span>
            <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1.5">
              <CheckCircle2 size={13} />
              Firestore Synced
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Welcome back, {user?.displayName || (user?.email ? user.email.split('@')[0] : 'Founder')}
          </h1>
          <p className={cn("text-xs mt-1", isDark ? "text-zinc-400" : "text-[#777A80]")}>
            {hasBusiness ? (
              <>
                Active Business: <strong className={isDark ? "text-zinc-200" : "text-[#17191D]"}>{businessName}</strong> ({industry || 'Growth Services'})
              </>
            ) : (
              'No active business profile configured yet. Get started in Business Foundation.'
            )}
          </p>
        </div>

        {/* Real Status Summary Tiles */}
        <div className="flex flex-wrap items-center gap-3">
          <div className={cn(
            "px-4 py-2.5 rounded-2xl border text-left",
            isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
          )}>
            <div className={cn("text-[10px] uppercase tracking-wider font-semibold", isDark ? "text-zinc-400" : "text-[#777A80]")}>Foundation</div>
            <div className={cn("text-xs font-bold flex items-center gap-1.5 mt-0.5", hasFoundation ? "text-emerald-600" : "text-amber-600")}>
              {hasFoundation ? <CheckCircle2 size={13} /> : <Clock size={13} />}
              <span>{hasFoundation ? 'Verified & Locked' : 'Pending Setup'}</span>
            </div>
          </div>

          <div className={cn(
            "px-4 py-2.5 rounded-2xl border text-left",
            isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
          )}>
            <div className={cn("text-[10px] uppercase tracking-wider font-semibold", isDark ? "text-zinc-400" : "text-[#777A80]")}>Brand Identity</div>
            <div className={cn("text-xs font-bold flex items-center gap-1.5 mt-0.5", hasBrandTokens ? "text-[#FF9B35]" : isDark ? "text-zinc-400" : "text-[#777A80]")}>
              <Palette size={13} />
              <span>{hasBrandTokens ? 'Tokens Active' : 'Not Generated'}</span>
            </div>
          </div>

          <div className={cn(
            "px-4 py-2.5 rounded-2xl border text-left",
            isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
          )}>
            <div className={cn("text-[10px] uppercase tracking-wider font-semibold", isDark ? "text-zinc-400" : "text-[#777A80]")}>Readiness</div>
            <div className="text-xs font-bold text-[#FF9B35] flex items-center gap-1.5 mt-0.5 tabular-nums">
              <Sparkles size={13} />
              <span>{launchProgressPercent}% Complete</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. REAL OPERATIONAL STATS CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'AI Credits Balance',
            value: credits.toLocaleString(),
            sub: 'Available for generations',
            icon: Zap,
            color: isDark ? 'text-[#FF9B35] bg-[#FF9B35]/15' : 'text-[#FF9B35] bg-[#FFF5EC]'
          },
          {
            label: 'Launch Completion',
            value: `${launchProgressPercent}%`,
            sub: `${completedLaunchTasks} of ${launchTasks.length} milestones complete`,
            icon: Rocket,
            color: isDark ? 'text-white bg-zinc-800' : 'text-[#17191D] bg-[#F2EFE9]'
          },
          {
            label: 'Brand Identity',
            value: hasBrandTokens ? 'Tokens Configured' : 'Setup Required',
            sub: hasBrandTokens ? 'Colors & SVG logo active' : 'Visit Brand Identity tab',
            icon: Palette,
            color: isDark ? 'text-[#F36D78] bg-[#F36D78]/15' : 'text-[#F36D78] bg-[#FFF1F2]'
          },
          {
            label: 'Workspace Connection',
            value: 'Firestore Live',
            sub: user?.email || 'Not signed in',
            icon: ShieldCheck,
            color: isDark ? 'text-emerald-400 bg-emerald-950/60' : 'text-emerald-700 bg-emerald-50'
          }
        ].map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <div
              key={idx}
              className={cn(
                "p-5 rounded-3xl border transition-all shadow-xs flex flex-col justify-between",
                isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
              )}
            >
              <div className="flex items-center justify-between mb-3">
                <div className={cn("w-10 h-10 rounded-2xl flex items-center justify-center font-bold", stat.color)}>
                  <Icon size={20} />
                </div>
                <span className={cn("text-[11px] font-semibold uppercase tracking-wider", isDark ? "text-zinc-500" : "text-[#777A80]")}>
                  Active
                </span>
              </div>
              <div>
                <div className={cn("text-xs font-semibold", isDark ? "text-zinc-400" : "text-[#777A80]")}>{stat.label}</div>
                <div className={cn("text-xl sm:text-2xl font-extrabold tracking-tight tabular-nums mt-0.5", isDark ? "text-white" : "text-[#17191D]")}>
                  {stat.value}
                </div>
                <div className={cn("text-[11px] mt-1 truncate", isDark ? "text-zinc-500" : "text-[#777A80]")}>{stat.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 3. BUSINESS LAUNCH SECTION: "Launch your business in 20–30 minutes" */}
      <div className={cn(
        "p-6 sm:p-7 rounded-3xl border transition-colors shadow-xs",
        isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
      )}>
        <div className={cn("flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
          <div>
            <div className="inline-flex items-center gap-2 text-[#FF9B35] font-bold text-xs uppercase tracking-wider mb-1.5">
              <Rocket size={15} />
              <span>Accelerated GTM Highway</span>
            </div>
            <h2 className={cn("text-xl sm:text-2xl font-extrabold tracking-tight", isDark ? "text-white" : "text-[#17191D]")}>
              Launch your business in 20–30 minutes.
            </h2>
            <p className={cn("text-xs mt-1 max-w-xl", isDark ? "text-zinc-400" : "text-[#777A80]")}>
              Complete your autonomous launch sequence: Formulate your value offer, produce standalone code, deploy ad graphics, and generate cold leads.
            </p>
          </div>

          <button
            onClick={() => onNavigateTab('launchpad')}
            className="flex items-center gap-2 px-5 py-3 rounded-full bg-nc-gradient hover:opacity-95 text-white font-semibold text-xs transition-all shadow-sm cursor-pointer shrink-0 whitespace-nowrap"
          >
            <span>Continue Business Setup</span>
            <ArrowRight size={14} />
          </button>
        </div>

        {/* Real Progress Bar & Milestone Checklist */}
        <div className="pt-6 space-y-4">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className={isDark ? "text-zinc-300" : "text-[#52545A]"}>Launch Setup Progress</span>
            <span className="tabular-nums text-[#FF9B35]">{launchProgressPercent}% Complete</span>
          </div>

          <div className={cn("w-full h-2.5 rounded-full overflow-hidden border p-0.5", isDark ? "bg-zinc-800 border-zinc-700" : "bg-[#F2EFE9] border-[#E8E4DC]")}>
            <div 
              className="h-full bg-nc-gradient rounded-full transition-all duration-500"
              style={{ width: `${Math.max(launchProgressPercent, 5)}%` }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2">
            {launchTasks.map((task, i) => (
              <button
                key={task.id}
                onClick={() => onNavigateTab(task.tab)}
                className={cn(
                  "p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between h-20",
                  task.done
                    ? isDark
                      ? "bg-emerald-950/20 border-emerald-800/40"
                      : "bg-emerald-50/60 border-emerald-200 hover:bg-emerald-50"
                    : isDark
                      ? "bg-zinc-950 border-zinc-800 hover:border-[#FF9B35]/50 hover:bg-zinc-900"
                      : "bg-[#F8F7F4] border-[#E8E4DC] hover:border-[#FF9B35]/50 hover:bg-[#FFF5EC]/60"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className={cn("text-[10px] font-semibold uppercase tracking-wider tabular-nums", isDark ? "text-zinc-400" : "text-[#777A80]")}>Step {i + 1}</span>
                  {task.done ? (
                    <CheckCircle2 size={14} className="text-emerald-600" />
                  ) : (
                    <Clock size={14} className="text-[#FF9B35]" />
                  )}
                </div>
                <span className={cn("text-xs font-bold line-clamp-1", isDark ? "text-zinc-200" : "text-[#17191D]")}>
                  {task.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 4. BUSINESS OVERVIEW CARD (Real Firestore & Blueprint Data) */}
      <div className={cn(
        "p-6 sm:p-7 rounded-3xl border transition-colors shadow-xs",
        isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
      )}>
        <div className={cn("flex flex-wrap items-center justify-between gap-4 pb-5 border-b mb-6", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
          <div className="flex items-center gap-3">
            <div className={cn("w-9 h-9 rounded-2xl flex items-center justify-center font-bold", isDark ? "bg-[#FF9B35]/15 text-[#FF9B35]" : "bg-[#FFF5EC] text-[#FF9B35]")}>
              <Target size={18} />
            </div>
            <div>
              <h3 className={cn("text-lg font-extrabold tracking-tight", isDark ? "text-white" : "text-[#17191D]")}>
                Business Profile & Foundation
              </h3>
              <p className={cn("text-xs", isDark ? "text-zinc-400" : "text-[#777A80]")}>Authenticated user workspace records stored in Firestore.</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {onOpenQuestionnaire && (
              <button
                onClick={onOpenQuestionnaire}
                className={cn(
                  "px-4 py-2 rounded-full border text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0",
                  isDark
                    ? "border-zinc-700 bg-zinc-950 text-zinc-200 hover:bg-zinc-800"
                    : "border-[#FF9B35]/30 bg-[#FFF5EC] text-[#17191D] hover:bg-[#FF9B35]/15"
                )}
              >
                <Sparkles size={13} className="text-[#FF9B35]" />
                <span>Questionnaire</span>
              </button>
            )}
            <button
              onClick={() => onNavigateTab('foundation')}
              className="text-xs font-semibold text-[#FF9B35] hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{hasBusiness ? 'Edit Foundation' : 'Configure Foundation'}</span>
              <ChevronRight size={13} />
            </button>
          </div>
        </div>

        {hasBusiness ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="space-y-1">
              <span className={cn("text-[10px] uppercase tracking-wider font-semibold", isDark ? "text-zinc-400" : "text-[#777A80]")}>Business Name</span>
              <div className={cn("text-sm font-bold", isDark ? "text-white" : "text-[#17191D]")}>{businessName}</div>
            </div>

            <div className="space-y-1">
              <span className={cn("text-[10px] uppercase tracking-wider font-semibold", isDark ? "text-zinc-400" : "text-[#777A80]")}>Industry / Niche</span>
              <div className={cn("text-sm font-bold", isDark ? "text-white" : "text-[#17191D]")}>{industry || 'Not specified'}</div>
            </div>

            <div className="space-y-1">
              <span className={cn("text-[10px] uppercase tracking-wider font-semibold", isDark ? "text-zinc-400" : "text-[#777A80]")}>Target Audience</span>
              <div className={cn("text-sm font-bold line-clamp-1", isDark ? "text-white" : "text-[#17191D]")}>
                {targetAudience || 'Not specified'}
              </div>
            </div>

            <div className="space-y-1">
              <span className={cn("text-[10px] uppercase tracking-wider font-semibold", isDark ? "text-zinc-400" : "text-[#777A80]")}>Pricing Architecture</span>
              <div className={cn("text-sm font-bold", isDark ? "text-white" : "text-[#17191D]")}>{pricePoint || 'Custom Pricing'}</div>
            </div>

            <div className="md:col-span-2 space-y-1">
              <span className={cn("text-[10px] uppercase tracking-wider font-semibold", isDark ? "text-zinc-400" : "text-[#777A80]")}>Core Value Proposition (UVP)</span>
              <div className={cn("text-xs leading-relaxed font-medium", isDark ? "text-zinc-300" : "text-[#52545A]")}>
                {coreOffer || 'Define your unique transformation offer in the Foundation tab.'}
              </div>
            </div>

            <div className="space-y-1">
              <span className={cn("text-[10px] uppercase tracking-wider font-semibold", isDark ? "text-zinc-400" : "text-[#777A80]")}>Website Status</span>
              <div className="text-xs font-bold text-emerald-600 flex items-center gap-1.5 mt-0.5">
                <CheckCircle2 size={13} />
                <span>{hasLandingPage ? 'HTML5 Page Generated' : 'Ready to Generate'}</span>
              </div>
            </div>

            <div className="space-y-1">
              <span className={cn("text-[10px] uppercase tracking-wider font-semibold", isDark ? "text-zinc-400" : "text-[#777A80]")}>Marketing Readiness</span>
              <div className="text-xs font-bold text-[#FF9B35] flex items-center gap-1.5 mt-0.5">
                <Sparkles size={13} />
                <span>{hasBrandTokens ? 'Tokens Synced' : 'Ready for Setup'}</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-8 text-center space-y-3">
            <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center mx-auto", isDark ? "bg-amber-950/60 text-amber-400" : "bg-[#FFF5EC] text-[#FF9B35]")}>
              <AlertCircle size={24} />
            </div>
            <h4 className={cn("text-sm font-bold", isDark ? "text-white" : "text-[#17191D]")}>
              No Business Profile Configured Yet
            </h4>
            <p className={cn("text-xs max-w-md mx-auto", isDark ? "text-zinc-400" : "text-[#777A80]")}>
              Define your business name, target ICP, and core offer in the Business Foundation module to generate tailored marketing assets.
            </p>
            <button
              onClick={() => onNavigateTab('foundation')}
              className={cn(
                "px-5 py-2.5 rounded-full font-semibold text-xs transition-all cursor-pointer inline-flex items-center gap-1.5",
                isDark ? "bg-white hover:bg-zinc-200 text-[#17191D]" : "bg-[#17191D] hover:bg-[#2a2d35] text-white"
              )}
            >
              <span>Configure Business Foundation</span>
              <ArrowRight size={13} />
            </button>
          </div>
        )}
      </div>

      {/* 5. GROWTH RECOMMENDATIONS & QUICK ACTIONS (2-Column Grid) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Growth Recommendations (7 cols) */}
        <div className={cn(
          "lg:col-span-7 p-6 rounded-3xl border transition-colors shadow-xs space-y-4",
          isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
        )}>
          <div className="flex items-center justify-between mb-2">
            <div>
              <h3 className={cn("text-base font-extrabold tracking-tight", isDark ? "text-white" : "text-[#17191D]")}>
                Intelligent Growth Recommendations
              </h3>
              <p className={cn("text-xs", isDark ? "text-zinc-400" : "text-[#777A80]")}>Contextual next actions based on your business progress.</p>
            </div>
          </div>

          <div className="space-y-2.5">
            {recommendations.map((rec, i) => {
              const Icon = rec.icon;
              return (
                <div
                  key={i}
                  onClick={() => onNavigateTab(rec.tab)}
                  className={cn(
                    "p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 group",
                    rec.done
                      ? isDark
                        ? "border-emerald-800/40 bg-emerald-950/20"
                        : "border-emerald-200 bg-emerald-50/40"
                      : isDark
                        ? "border-zinc-800 hover:border-[#FF9B35]/50 hover:bg-zinc-800/40"
                        : "border-[#E8E4DC] bg-[#F8F7F4]/60 hover:border-[#FF9B35]/50 hover:bg-[#FFF5EC]/60"
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={cn(
                      "w-8 h-8 rounded-xl flex items-center justify-center shrink-0",
                      rec.done
                        ? isDark ? "bg-emerald-950 text-emerald-400" : "bg-emerald-100 text-emerald-700"
                        : isDark ? "bg-[#FF9B35]/15 text-[#FF9B35]" : "bg-[#FFF5EC] text-[#FF9B35]"
                    )}>
                      <Icon size={16} />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h4 className={cn("text-xs font-bold group-hover:text-[#FF9B35] transition-colors truncate", isDark ? "text-white" : "text-[#17191D]")}>
                          {rec.title}
                        </h4>
                        {rec.done && (
                          <CheckCircle2 size={12} className="text-emerald-500 shrink-0" />
                        )}
                      </div>
                      <p className={cn("text-[11px] truncate mt-0.5", isDark ? "text-zinc-400" : "text-[#777A80]")}>{rec.desc}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className={cn(
                      "text-[11px] font-medium",
                      isDark ? "text-zinc-400" : "text-[#777A80]"
                    )}>
                      {rec.badge}
                    </span>
                    <ChevronRight size={14} className={cn("group-hover:translate-x-0.5 transition-transform", isDark ? "text-zinc-500" : "text-[#777A80]")} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Quick Actions Shortcuts (5 cols) */}
        <div className={cn(
          "lg:col-span-5 p-6 rounded-3xl border transition-colors shadow-xs space-y-4",
          isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
        )}>
          <div>
            <h3 className={cn("text-base font-extrabold tracking-tight", isDark ? "text-white" : "text-[#17191D]")}>
              Quick Actions
            </h3>
            <p className={cn("text-xs", isDark ? "text-zinc-400" : "text-[#777A80]")}>Direct shortcuts to your operational tool suites.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
            {quickActions.map((action, i) => {
              const Icon = action.icon;
              return (
                <button
                  key={i}
                  onClick={() => onNavigateTab(action.tab)}
                  className={cn(
                    "w-full p-3 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between group",
                    isDark
                      ? "border-zinc-800 hover:border-[#FF9B35]/50 hover:bg-zinc-800/40 text-white"
                      : "border-[#E8E4DC] bg-[#F8F7F4]/50 hover:border-[#FF9B35]/50 hover:bg-[#FFF5EC]/60 text-[#17191D]"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center font-bold", isDark ? "bg-zinc-800 text-[#FF9B35]" : action.color)}>
                      <Icon size={16} />
                    </div>
                    <span className="text-xs font-bold group-hover:text-[#FF9B35] transition-colors">
                      {action.label}
                    </span>
                  </div>
                  <ChevronRight size={14} className={cn("group-hover:translate-x-0.5 transition-transform", isDark ? "text-zinc-500" : "text-[#777A80]")} />
                </button>
              );
            })}
          </div>
        </div>

      </div>

    </div>
  );
};
