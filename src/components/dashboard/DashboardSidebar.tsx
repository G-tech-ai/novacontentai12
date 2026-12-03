import React from 'react';
import {
  Target,
  Palette,
  Globe,
  Wand2,
  FileText,
  Users,
  Kanban,
  Settings,
  Megaphone,
  ChevronRight,
  LogOut,
  ChevronLeft,
  Shield,
  Ticket,
  Briefcase,
  Sparkles,
  X,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { BusinessProfile } from '../../types/business';
import { useBrandContext } from '../../contexts/BrandContext';
import { useAuth } from '../../contexts/AuthContext';
import { Logo } from '../ui/Logo';
import { AppSumoTierBadge } from './AppSumoTierBadge';

interface DashboardSidebarProps {
  isDark?: boolean;
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  profile: BusinessProfile | null;
  onLogout: () => void;
  onUpgradeClick?: () => void;
  onRedeemCodeClick?: () => void;
  credits?: number;
  userEmail?: string | null;
  isCollapsed?: boolean;
  setIsCollapsed?: (collapsed: boolean) => void;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

export const DashboardSidebar: React.FC<DashboardSidebarProps> = ({
  isDark = false,
  currentTab,
  setCurrentTab,
  profile,
  onLogout,
  onUpgradeClick,
  onRedeemCodeClick,
  credits = 0,
  userEmail,
  isCollapsed = false,
  setIsCollapsed,
  isMobileOpen = false,
  onCloseMobile,
}) => {
  const { blueprint } = useBrandContext();
  const { appsumoTier } = useAuth();

  const brandDisplayName = blueprint?.businessName || profile?.businessName || 'My Workspace';
  const userInitials = brandDisplayName
    .split(' ')
    .filter(Boolean)
    .map((n: string) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'NC';

  const navGroups: NavGroup[] = [
    {
      heading: 'Workspace',
      items: [
        { id: 'dashboard', label: 'AI Co-Founder', icon: Sparkles },
        { id: 'my_businesses', label: 'My Businesses', icon: Briefcase },
      ],
    },
    {
      heading: 'Create Studios',
      items: [
        { id: 'foundation', label: 'Business Foundation', icon: Target },
        { id: 'brandkit', label: 'Brand Identity', icon: Palette },
        { id: 'campaign_studio', label: 'Campaign Studio', icon: Megaphone },
        { id: 'page_architect', label: 'Page Architect', icon: Globe },
        { id: 'nova_design', label: 'Creative Studio', icon: Wand2 },
        { id: 'copywriting', label: 'Copywriting Studio', icon: FileText },
      ],
    },
    {
      heading: 'Growth & Account',
      items: [
        { id: 'leads', label: 'Lead Discovery', icon: Users },
        { id: 'crm', label: 'CRM Pipeline', icon: Kanban },
        { id: 'settings', label: 'Settings & Licensing', icon: Settings },
      ],
    },
  ];

  const isItemActive = (id: string) => {
    if (currentTab === id) return true;
    if (id === 'dashboard' && ['overview', 'home', 'quick_launch', 'co_founder'].includes(currentTab)) return true;
    if (id === 'foundation' && ['blueprint', 'stage1_blueprint'].includes(currentTab)) return true;
    if (id === 'brandkit' && ['stage2_brandkit', 'brand_kit'].includes(currentTab)) return true;
    if (id === 'nova_design' && ['creative', 'creative_studio'].includes(currentTab)) return true;
    return false;
  };

  const handleNavSelect = (id: string) => {
    setCurrentTab(id);
    onCloseMobile?.();
  };

  const isSuperAdmin =
    Boolean(userEmail) &&
    userEmail!.trim().toLowerCase() === 'reachekdave124@gmail.com';

  const sidebarContent = (forceExpanded: boolean) => {
    const collapsed = forceExpanded ? false : isCollapsed;

    return (
      <div
        className={cn(
          'h-full flex flex-col select-none transition-all duration-200 text-left border-r shrink-0',
          collapsed ? 'w-[76px]' : 'w-64',
          isDark
            ? 'bg-[#09090b] border-zinc-800 text-zinc-100'
            : 'bg-white border-[#E8E4DC] text-[#17191D]'
        )}
      >
        {/* Brand Header + Collapse / Expand Control */}
        <div
          className={cn(
            'px-4 border-b flex items-center justify-between gap-2 shrink-0 h-14',
            isDark ? 'border-zinc-800' : 'border-[#E8E4DC]',
            collapsed && 'px-2 justify-center flex-col gap-1 h-auto py-3'
          )}
        >
          <Logo collapsed={collapsed} isDark={isDark} />

          {setIsCollapsed && !forceExpanded && (
            <button
              type="button"
              onClick={() => setIsCollapsed(!isCollapsed)}
              className={cn(
                'p-1.5 rounded-full transition-colors cursor-pointer shrink-0',
                isDark
                  ? 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                  : 'text-[#777A80] hover:text-[#17191D] hover:bg-[#F8F7F4]'
              )}
              title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
              aria-label={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            >
              {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            </button>
          )}

          {forceExpanded && onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className={cn(
                'p-1.5 rounded-full transition-colors cursor-pointer',
                isDark
                  ? 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                  : 'text-[#777A80] hover:text-[#17191D] hover:bg-[#F8F7F4]'
              )}
              aria-label="Close navigation drawer"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Grouped Navigation Items */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5 custom-scrollbar">
          {navGroups.map((group) => (
            <div key={group.heading} className="space-y-1">
              {!collapsed && (
                <div
                  className={cn(
                    'px-3 pb-1 text-[11px] font-semibold tracking-wide',
                    isDark ? 'text-zinc-500' : 'text-[#777A80]'
                  )}
                >
                  {group.heading}
                </div>
              )}

              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isItemActive(item.id);

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavSelect(item.id)}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      'w-full flex items-center justify-between rounded-xl text-[13px] font-medium transition-all text-left cursor-pointer group',
                      collapsed ? 'justify-center h-10 px-0' : 'px-3 h-9.5',
                      active
                        ? isDark
                          ? 'bg-zinc-800 text-white font-semibold'
                          : 'bg-[#17191D] text-white font-semibold shadow-[0_8px_18px_-8px_rgba(23,25,29,0.35)]'
                        : isDark
                        ? 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/60'
                        : 'text-[#52545A] hover:text-[#17191D] hover:bg-[#F8F7F4]'
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        size={16}
                        className={cn(
                          'shrink-0 transition-colors',
                          active
                            ? 'text-[#FF9B35]'
                            : isDark
                            ? 'text-zinc-400 group-hover:text-zinc-100'
                            : 'text-[#777A80] group-hover:text-[#17191D]'
                        )}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </div>
                    {!collapsed && active && (
                      <span className="w-1.5 h-1.5 rounded-full bg-nc-gradient shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          ))}

          {/* Admin Portal */}
          {isSuperAdmin && (
            <div className={cn('pt-3 border-t', isDark ? 'border-zinc-800' : 'border-[#E8E4DC]')}>
              <button
                type="button"
                onClick={() => handleNavSelect('admin_portal')}
                title={collapsed ? 'Admin Portal' : undefined}
                className={cn(
                  'w-full flex items-center justify-between rounded-xl text-[13px] font-medium transition-colors cursor-pointer',
                  collapsed ? 'justify-center h-10 px-0' : 'px-3 h-9.5',
                  currentTab === 'admin_portal'
                    ? 'bg-nc-gradient text-white font-semibold'
                    : isDark
                    ? 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                    : 'text-[#52545A] hover:text-[#17191D] hover:bg-[#F8F7F4]'
                )}
              >
                <div className="flex items-center gap-2.5">
                  <Shield size={16} className={currentTab === 'admin_portal' ? 'text-white' : 'text-[#FF9B35]'} />
                  {!collapsed && <span>Admin Portal</span>}
                </div>
              </button>
            </div>
          )}
        </div>

        {/* Sidebar Footer */}
        {collapsed ? (
          <div
            className={cn(
              'p-2.5 border-t flex flex-col items-center gap-2 shrink-0',
              isDark ? 'border-zinc-800' : 'border-[#E8E4DC]'
            )}
          >
            {onRedeemCodeClick && (
              <button
                type="button"
                onClick={onRedeemCodeClick}
                title={`AI Credits: ${credits.toLocaleString()} — Manage License`}
                className={cn(
                  'w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer',
                  isDark
                    ? 'bg-zinc-900 hover:bg-zinc-800 text-[#FF9B35] border border-zinc-800'
                    : 'bg-[#F8F7F4] hover:bg-[#EFECE4] text-[#17191D] border border-[#E8E4DC]'
                )}
              >
                <Ticket size={16} />
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              title="Sign Out"
              aria-label="Sign Out"
              className="w-10 h-10 rounded-full flex items-center justify-center text-[#777A80] hover:text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer"
            >
              <LogOut size={16} />
            </button>
          </div>
        ) : (
          <div
            className={cn(
              'p-3.5 border-t space-y-3 shrink-0',
              isDark ? 'border-zinc-800 bg-[#09090b]' : 'border-[#E8E4DC] bg-[#F8F7F4]/60'
            )}
          >
            {/* Credits & License Card */}
            <div
              className={cn(
                'p-3.5 rounded-2xl border space-y-2.5',
                isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-[#E8E4DC]'
              )}
            >
              {appsumoTier !== 'None' && (
                <div className="pb-1">
                  <AppSumoTierBadge tier={appsumoTier} isDark={isDark} compact className="w-full justify-center" />
                </div>
              )}
              <div className="flex justify-between items-center text-xs">
                <span className={isDark ? 'text-zinc-400' : 'text-[#777A80]'}>AI Credits</span>
                <span className={cn('font-mono font-bold tabular-nums', isDark ? 'text-white' : 'text-[#17191D]')}>
                  {credits.toLocaleString()}
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onCloseMobile?.();
                    onRedeemCodeClick ? onRedeemCodeClick() : onUpgradeClick?.();
                  }}
                  className={cn(
                    'flex-1 py-2 px-3 text-xs font-semibold rounded-full transition-colors cursor-pointer text-center flex items-center justify-center gap-1.5 whitespace-nowrap',
                    isDark
                      ? 'bg-white text-[#17191D] hover:bg-zinc-200'
                      : 'bg-[#17191D] hover:bg-[#2A2D33] text-white'
                  )}
                >
                  <Ticket size={12} className="text-[#FF9B35]" />
                  <span>License &amp; Plans</span>
                </button>
              </div>
            </div>

            {/* Account Row */}
            <div className="flex items-center justify-between pt-0.5 px-0.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#17191D] flex items-center justify-center font-bold text-xs text-white shrink-0">
                  {userInitials}
                </div>
                <div className="text-left min-w-0">
                  <div className={cn('text-xs font-semibold truncate leading-tight', isDark ? 'text-zinc-100' : 'text-[#17191D]')}>
                    {brandDisplayName}
                  </div>
                  <span className={cn('text-[11px] block truncate', isDark ? 'text-zinc-500' : 'text-[#777A80]')}>
                    {userEmail || 'Signed in'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="p-1.5 rounded-full text-[#777A80] hover:text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOut size={15} />
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      <aside className="hidden lg:block h-full shrink-0">{sidebarContent(false)}</aside>

      {isMobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation"
        >
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full max-w-[85vw]">{sidebarContent(true)}</aside>
        </div>
      )}
    </>
  );
};
