import React from 'react';
import { cn } from '../../lib/utils';

interface LogoProps {
  className?: string;
  collapsed?: boolean;
  isDark?: boolean;
}

export const Logo: React.FC<LogoProps> = ({ 
  className = '', 
  collapsed = false,
  isDark = false 
}) => {
  const logoSrc = "/assets/aistudio/scrnli_IUMNgoj493xggV_dc7d9a9a.png";

  if (collapsed) {
    return (
      <div 
        className={cn(
          "flex items-center justify-center w-9 h-8 rounded-lg bg-black text-white shadow-xs shrink-0 select-none",
          className
        )}
        title="NovaContent AI"
      >
        {/* Emblem from official NovaContent AI logo */}
        <div className="flex items-center gap-1 px-1">
          <div className="w-1.5 h-3.5 rounded-full bg-white" />
          <div className="w-2 h-2 rounded-full bg-[#16a34a]" />
        </div>
      </div>
    );
  }

  return (
    <div className={cn("flex items-center select-none", className)}>
      <div className={cn(
        "flex items-center transition-all",
        isDark && "bg-white/95 px-2.5 py-1 rounded-xl shadow-xs"
      )}>
        <img
          src={logoSrc}
          alt="NovaContent AI"
          className="h-6 sm:h-7 w-auto object-contain block"
          loading="eager"
        />
      </div>
    </div>
  );
};
