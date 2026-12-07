import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { User, Mail, Shield, Zap, LogOut, CheckCircle2, Ticket, AlertCircle, RefreshCw } from 'lucide-react';
import { toast } from 'react-toastify';
import { cn } from '../lib/utils';

export const UserProfile: React.FC<{ isDark?: boolean }> = ({ isDark = false }) => {
  const {
    user,
    emailVerified,
    logout,
    credits,
    plan,
    openRedeemModal,
    sendVerificationEmail,
    checkEmailVerificationStatus
  } = useAuth();
  const [isSending, setIsSending] = useState(false);
  const [isChecking, setIsChecking] = useState(false);

  const isGoogle = user?.provider === 'google.com';
  const isVerified = isGoogle || emailVerified;
  const displayName = user?.displayName || user?.email?.split('@')[0] || 'Account Member';
  const initials = displayName.slice(0, 2).toUpperCase();
  const isSuperAdmin =
    user?.email?.trim().toLowerCase() === 'reachekdave124@gmail.com';

  const handleResendVerification = async () => {
    if (!user?.email) return;
    setIsSending(true);
    try {
      const res = await sendVerificationEmail({ email: user.email });
      if (res.emailSent) {
        toast.success(
          `Verification email sent to ${user.email}. Please check your inbox—and also check your Spam or Junk folder.`,
          { autoClose: 8000 }
        );
      } else {
        toast.info(res.message, { autoClose: 8000 });
      }
    } finally {
      setIsSending(false);
    }
  };

  const handleCheckStatus = async () => {
    setIsChecking(true);
    try {
      const verified = await checkEmailVerificationStatus();
      if (verified) {
        toast.success('Email ownership confirmed!');
      } else {
        toast.info('Email is not verified yet. Please check your inbox, Spam, or Junk folder for the verification link.');
      }
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div
      className={cn(
        'rounded-3xl border p-6 space-y-6 text-left transition-colors',
        isDark
          ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
          : 'bg-white border-[#E8E4DC] text-[#17191D] shadow-xs'
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt={displayName}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-full border border-[#E8E4DC] dark:border-zinc-700 object-cover"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-nc-gradient text-white flex items-center justify-center font-bold text-lg shrink-0">
              {initials}
            </div>
          )}
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className={cn('text-lg font-bold', isDark ? 'text-white' : 'text-zinc-900')}>
                {displayName}
              </h3>
              {isVerified ? (
                <span
                  className={cn(
                    'inline-flex items-center gap-1 text-xs font-semibold',
                    isDark ? 'text-emerald-400' : 'text-emerald-700'
                  )}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {isGoogle ? 'Google Verified' : 'Email Verified'}
                </span>
              ) : (
                <span
                  className={cn(
                    'inline-flex items-center gap-1 text-xs font-semibold',
                    isDark ? 'text-amber-300' : 'text-amber-700'
                  )}
                >
                  <AlertCircle className="w-3.5 h-3.5" />
                  Verification Pending
                </span>
              )}
              {isSuperAdmin && (
                <span
                  className={cn(
                    'inline-flex items-center gap-1 text-xs font-semibold',
                    isDark ? 'text-amber-300' : 'text-amber-700'
                  )}
                >
                  <Shield className="w-3.5 h-3.5" />
                  Admin
                </span>
              )}
            </div>
            <div className={cn('flex items-center gap-1.5 text-sm', isDark ? 'text-zinc-400' : 'text-zinc-600')}>
              <Mail className="w-3.5 h-3.5 shrink-0" />
              <span>{user?.email || 'Not signed in'}</span>
            </div>
          </div>
        </div>

        {user && !isVerified && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={isSending}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50',
                isDark
                  ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border-amber-500/30'
                  : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-200'
              )}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSending ? 'animate-spin' : ''}`} />
              <span>{isSending ? 'Sending...' : 'Send Verification Email'}</span>
            </button>
            <button
              type="button"
              onClick={handleCheckStatus}
              disabled={isChecking}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50',
                isDark
                  ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border-zinc-700'
                  : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-800 border-zinc-200'
              )}
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              <span>{isChecking ? 'Checking...' : 'Check Status'}</span>
            </button>
          </div>
        )}
      </div>

      <div
        className={cn(
          'grid grid-cols-1 sm:grid-cols-3 gap-4 pt-5 border-t',
          isDark ? 'border-zinc-800' : 'border-[#E8E4DC]'
        )}
      >
        <div
          className={cn(
            'p-4 rounded-2xl border',
            isDark ? 'bg-zinc-950/70 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]'
          )}
        >
          <div className={cn('flex items-center gap-2 text-xs mb-1', isDark ? 'text-zinc-400' : 'text-[#777A80]')}>
            <Zap className="w-3.5 h-3.5 text-[#FF9B35]" />
            <span>Available AI Credits</span>
          </div>
          <div className={cn('text-xl font-bold font-mono tabular-nums', isDark ? 'text-[#FF9B35]' : 'text-[#17191D]')}>
            {credits.toLocaleString()}
          </div>
        </div>

        <div
          className={cn(
            'p-4 rounded-2xl border',
            isDark ? 'bg-zinc-950/70 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]'
          )}
        >
          <div className={cn('flex items-center gap-2 text-xs mb-1', isDark ? 'text-zinc-400' : 'text-[#777A80]')}>
            <Shield className="w-3.5 h-3.5 text-[#FF9B35]" />
            <span>Active Plan</span>
          </div>
          <div className={cn('text-base font-bold truncate', isDark ? 'text-white' : 'text-[#17191D]')} title={plan}>
            {plan}
          </div>
        </div>

        <div
          className={cn(
            'p-4 rounded-2xl border',
            isDark ? 'bg-zinc-950/70 border-zinc-800' : 'bg-[#F8F7F4] border-[#E8E4DC]'
          )}
        >
          <div className={cn('flex items-center gap-2 text-xs mb-1', isDark ? 'text-zinc-400' : 'text-[#777A80]')}>
            <User className="w-3.5 h-3.5 text-[#FF9B35]" />
            <span>Authentication</span>
          </div>
          <div className={cn('text-base font-bold', isDark ? 'text-white' : 'text-[#17191D]')}>
            {isGoogle ? 'Google SSO' : isVerified ? 'Email Verified' : 'Email Unverified'}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={() => openRedeemModal('redeem')}
          className={cn(
            'inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0',
            isDark ? 'bg-white hover:bg-zinc-200 text-[#17191D]' : 'bg-[#17191D] hover:bg-[#2a2d35] text-white'
          )}
        >
          <Ticket className="w-3.5 h-3.5" />
          <span>Manage AppSumo License &amp; Plan</span>
        </button>

        <button
          type="button"
          onClick={logout}
          className={cn(
            'inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0',
            isDark
              ? 'text-rose-400 bg-rose-500/10 hover:bg-rose-500/20 border-rose-500/20'
              : 'text-rose-700 bg-rose-50 hover:bg-rose-100 border-rose-200'
          )}
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
};
