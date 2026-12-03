import React from 'react';
import { Award } from 'lucide-react';
import { AppSumoTier } from '../../utils/appsumoLicensing';
import { cn } from '../../lib/utils';

interface AppSumoTierBadgeProps {
  tier: AppSumoTier;
  isDark?: boolean;
  compact?: boolean;
  showWhenNone?: boolean;
  className?: string;
}

export const AppSumoTierBadge: React.FC<AppSumoTierBadgeProps> = ({
  tier,
  isDark = false,
  compact = false,
  showWhenNone = false,
  className,
}) => {
  if (tier === 'None' && !showWhenNone) {
    return null;
  }

  if (tier === 'None') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border font-semibold',
          compact ? 'px-2.5 py-0.5 text-[10px]' : 'px-3 py-1 text-xs',
          isDark
            ? 'bg-zinc-900 border-zinc-800 text-zinc-400'
            : 'bg-zinc-100 border-zinc-200 text-zinc-500',
          className
        )}
      >
        <Award className="w-3 h-3 text-zinc-500 shrink-0" />
        <span>AppSumo License: None</span>
      </span>
    );
  }

  return (
    <span
      title={`Active AppSumo Lifetime Deal (${tier})`}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-bold tracking-tight',
        compact ? 'px-2.5 py-0.5 text-[10px]' : 'px-3 py-1 text-xs',
        isDark
          ? 'bg-amber-500/15 border-amber-500/40 text-amber-300 shadow-xs shadow-amber-500/10'
          : 'bg-amber-50 border-amber-300 text-amber-900 shadow-2xs',
        className
      )}
    >
      <Award className={cn('shrink-0', compact ? 'w-3 h-3' : 'w-3.5 h-3.5', isDark ? 'text-amber-400' : 'text-amber-600')} />
      <span>AppSumo Lifetime Deal</span>
      <span
        className={cn(
          'rounded-full font-mono uppercase',
          compact ? 'px-1.5 py-0 text-[9px]' : 'px-2 py-0.5 text-[10px]',
          isDark ? 'bg-amber-400/20 text-amber-200' : 'bg-amber-200/70 text-amber-950'
        )}
      >
        {tier}
      </span>
    </span>
  );
};
