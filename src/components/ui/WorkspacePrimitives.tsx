import React from 'react';
import { ArrowRight } from 'lucide-react';
import { cn } from '../../lib/utils';

interface WorkspaceHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  isDark?: boolean;
  className?: string;
}

export const WorkspaceHeader: React.FC<WorkspaceHeaderProps> = ({
  eyebrow,
  title,
  description,
  icon,
  actions,
  isDark = false,
  className,
}) => (
  <div
    className={cn(
      'rounded-2xl border p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors',
      isDark
        ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
        : 'bg-white border-[#E8E4DC] text-[#17191D] shadow-[0_4px_24px_-12px_rgba(23,25,29,0.06)]',
      className
    )}
  >
    <div className="space-y-1.5 text-left min-w-0">
      <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#FF9B35]">
        {icon}
        <span>{eyebrow}</span>
      </div>
      <h1
        className={cn(
          'text-2xl sm:text-[28px] font-bold tracking-tight leading-tight',
          isDark ? 'text-white' : 'text-[#17191D]'
        )}
      >
        {title}
      </h1>
      <p
        className={cn(
          'text-xs sm:text-[13px] leading-relaxed max-w-2xl',
          isDark ? 'text-zinc-400' : 'text-[#777A80]'
        )}
      >
        {description}
      </p>
    </div>

    {actions && (
      <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>
    )}
  </div>
);

interface WorkspaceCardProps {
  children: React.ReactNode;
  isDark?: boolean;
  className?: string;
}

export const WorkspaceCard: React.FC<WorkspaceCardProps> = ({
  children,
  isDark = false,
  className,
}) => (
  <div
    className={cn(
      'rounded-2xl border transition-colors',
      isDark
        ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
        : 'bg-white border-[#E8E4DC] text-[#17191D] shadow-[0_4px_24px_-12px_rgba(23,25,29,0.05)]',
      className
    )}
  >
    {children}
  </div>
);

interface PillButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'gradient';
  showArrow?: boolean;
  isDark?: boolean;
}

export const PillButton: React.FC<PillButtonProps> = ({
  variant = 'primary',
  showArrow = false,
  isDark = false,
  className,
  children,
  ...props
}) => (
  <button
    {...props}
    className={cn(
      'inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed',
      variant === 'primary' &&
        (isDark
          ? 'bg-white text-[#17191D] hover:bg-zinc-200'
          : 'bg-[#17191D] text-white hover:bg-[#2A2D33] shadow-[0_10px_24px_-10px_rgba(23,25,29,0.38)]'),
      variant === 'gradient' &&
        'bg-nc-gradient text-white hover:opacity-95 shadow-[0_10px_24px_-10px_rgba(243,109,120,0.45)]',
      variant === 'secondary' &&
        (isDark
          ? 'bg-zinc-900 border border-zinc-700 text-zinc-200 hover:bg-zinc-800'
          : 'bg-white border border-[#E8E4DC] text-[#17191D] hover:bg-[#F8F7F4]'),
      className
    )}
  >
    <span>{children}</span>
    {showArrow && <ArrowRight className="w-4 h-4 shrink-0" />}
  </button>
);

export const WorkspaceSkeleton: React.FC<{ isDark?: boolean; rows?: number }> = ({
  isDark = false,
  rows = 3,
}) => (
  <div className="space-y-4 animate-pulse">
    {Array.from({ length: rows }).map((_, i) => (
      <div
        key={i}
        className={cn(
          'h-24 rounded-2xl border',
          isDark ? 'bg-zinc-900/60 border-zinc-800' : 'bg-white border-[#E8E4DC]'
        )}
      />
    ))}
  </div>
);

interface WorkspaceEmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  isDark?: boolean;
}

export const WorkspaceEmptyState: React.FC<WorkspaceEmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  isDark = false,
}) => (
  <div
    className={cn(
      'rounded-2xl border p-10 sm:p-12 text-center flex flex-col items-center justify-center space-y-4',
      isDark ? 'bg-zinc-900/70 border-zinc-800 text-zinc-100' : 'bg-white border-[#E8E4DC] text-[#17191D]'
    )}
  >
    <div
      className={cn(
        'w-12 h-12 rounded-2xl flex items-center justify-center',
        isDark ? 'bg-zinc-800 text-[#FF9B35]' : 'bg-[#F8F7F4] border border-[#E8E4DC] text-[#FF9B35]'
      )}
    >
      {icon}
    </div>
    <div className="space-y-1.5 max-w-md">
      <h3 className="text-base font-bold">{title}</h3>
      <p className={cn('text-xs sm:text-sm leading-relaxed', isDark ? 'text-zinc-400' : 'text-[#777A80]')}>
        {description}
      </p>
    </div>
    {action && <div className="pt-1">{action}</div>}
  </div>
);
