import React from 'react';
import { Award, ArrowRight } from 'lucide-react';
import { redirectToAppSumoAuthorize } from '../../utils/appsumoLicensing';
import { cn } from '../../lib/utils';

interface ActivateAppSumoButtonProps {
  variant?: 'obsidian' | 'light' | 'amber' | 'compact';
  className?: string;
  fullWidth?: boolean;
}

export const ActivateAppSumoButton: React.FC<ActivateAppSumoButtonProps> = ({
  variant = 'obsidian',
  className,
  fullWidth = false,
}) => {
  const baseStyles =
    'inline-flex items-center justify-center gap-2 font-semibold transition-all cursor-pointer select-none whitespace-nowrap shrink-0';

  const variantStyles: Record<NonNullable<ActivateAppSumoButtonProps['variant']>, string> = {
    obsidian:
      'px-5 py-2.5 rounded-full text-xs bg-[#17191D] hover:bg-[#262930] text-[#FF9B35] border border-[#FF9B35]/35 hover:border-[#FF9B35]/70 shadow-xs',
    light:
      'px-5 py-2.5 rounded-full text-xs bg-[#F8F7F4] hover:bg-[#F2EFE9] text-[#17191D] border border-[#E8E4DC] hover:border-[#FF9B35]/50 shadow-2xs',
    amber:
      'px-5 py-2.5 rounded-full text-xs bg-nc-gradient hover:opacity-95 text-white shadow-sm',
    compact:
      'px-3.5 py-1.5 rounded-full text-[11px] bg-[#FF9B35]/10 hover:bg-[#FF9B35]/20 text-[#FF9B35] border border-[#FF9B35]/30',
  };

  return (
    <button
      type="button"
      onClick={redirectToAppSumoAuthorize}
      className={cn(
        baseStyles,
        variantStyles[variant],
        fullWidth && 'w-full',
        className
      )}
    >
      <Award className={cn('w-4 h-4 shrink-0', variant === 'amber' ? 'text-white' : 'text-[#FF9B35]')} />
      <span>Activate AppSumo License</span>
      <ArrowRight className="w-3.5 h-3.5 shrink-0 opacity-80" />
    </button>
  );
};
