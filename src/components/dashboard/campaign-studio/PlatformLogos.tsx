import React from 'react';
import { AdPlatformId } from '../../../types/campaign';
import { cn } from '../../../lib/utils';

export const FacebookLogoIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="11" fill="#1877F2" />
    <path
      d="M13.5 21v-7.5h2.4l.4-2.9h-2.8V8.8c0-.8.2-1.4 1.5-1.4h1.5V4.8c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.1H8.2v2.9h2.4V21h2.9z"
      fill="#FFFFFF"
    />
  </svg>
);

export const InstagramLogoIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="igLogoGrad" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#F58529" />
        <stop offset="50%" stopColor="#DD2A7B" />
        <stop offset="100%" stopColor="#515BD4" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="20" height="20" rx="6" fill="url(#igLogoGrad)" />
    <rect x="6" y="6" width="12" height="12" rx="3.5" fill="none" stroke="#FFFFFF" strokeWidth="1.8" />
    <circle cx="12" cy="12" r="3" fill="none" stroke="#FFFFFF" strokeWidth="1.8" />
    <circle cx="16.2" cy="7.8" r="1.1" fill="#FFFFFF" />
  </svg>
);

export const XLogoIcon: React.FC<{ className?: string; darkBg?: boolean }> = ({
  className = 'w-5 h-5',
  darkBg = true
}) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <rect x="1.5" y="1.5" width="21" height="21" rx="5.5" fill={darkBg ? '#0F172A' : '#18181B'} />
    <path
      d="M16.95 6H19.1l-4.7 5.37L19.93 18h-4.33l-3.39-4.44L8.32 18H6.17l5.03-5.75L5.89 6h4.44l3.06 4.05L16.95 6zm-.76 10.72h1.19L9.67 7.21H8.39l7.8 9.51z"
      fill="#FFFFFF"
    />
  </svg>
);

export const PlatformIcon: React.FC<{ platform: AdPlatformId; className?: string }> = ({
  platform,
  className = 'w-5 h-5'
}) => {
  if (platform === 'facebook') return <FacebookLogoIcon className={className} />;
  if (platform === 'instagram') return <InstagramLogoIcon className={className} />;
  return <XLogoIcon className={className} />;
};

export const PlatformLabelChip: React.FC<{
  platform: AdPlatformId;
  isDark?: boolean;
  compact?: boolean;
}> = ({ platform, isDark = false, compact = false }) => {
  const label = platform === 'facebook' ? 'Facebook' : platform === 'instagram' ? 'Instagram' : 'X (Twitter)';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg border font-medium whitespace-nowrap shrink-0',
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
        isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-200' : 'bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]'
      )}
    >
      <PlatformIcon platform={platform} className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
      <span>{label}</span>
    </span>
  );
};
