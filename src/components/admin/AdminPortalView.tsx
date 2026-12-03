import React, { useState, useEffect, useMemo } from 'react';
import { 
  Shield, 
  ShieldCheck, 
  Key, 
  CheckCircle2, 
  XCircle, 
  Search, 
  RefreshCw, 
  Plus, 
  Download, 
  Copy, 
  Check, 
  Database, 
  Layers, 
  Sparkles, 
  Trash2, 
  Filter, 
  Clock, 
  User, 
  ExternalLink,
  Lock,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { auth } from '../../firebase';
import { toast } from 'react-toastify';
import { cn } from '../../lib/utils';

export interface AdminCodeItem {
  code: string;
  status: 'unused' | 'used' | 'disabled' | 'expired';
  credits: number;
  partner: string;
  plan: string;
  maxRedemptions?: number;
  timesRedeemed?: number;
  createdAt?: string;
  redeemedAt?: string | null;
  redeemedBy?: string[];
  expiresAt?: string | null;
  createdBy?: string;
}

interface AdminPortalViewProps {
  isDark?: boolean;
  onNavigateTab?: (tab: string) => void;
}

export const AdminPortalView: React.FC<AdminPortalViewProps> = ({ isDark = false, onNavigateTab }) => {
  const { user, firebaseUser, openAuthModal } = useAuth();
  
  // Verify strict admin email authorization
  const adminEmail = user?.email?.trim().toLowerCase() || '';
  const isAuthorizedAdmin = adminEmail === 'reachekdave124@gmail.com' || adminEmail === 'reachekdave124@gmail';

  const getAdminHeaders = async (): Promise<Record<string, string>> => {
    const fbUser = auth.currentUser || firebaseUser;
    if (!fbUser) {
      throw new Error('Firebase Admin session required. Please sign in again.');
    }
    const token = await fbUser.getIdToken();
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    };
  };

  // Data states
  const [codes, setCodes] = useState<AdminCodeItem[]>([]);
  const [stats, setStats] = useState<{
    total: number;
    unused: number;
    used: number;
    totalRedeemedCredits: number;
    tierStats?: any;
  }>({
    total: 0,
    unused: 0,
    used: 0,
    totalRedeemedCredits: 0
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSyncingFirestore, setIsSyncingFirestore] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Filters & search
  const [activeTab, setActiveTab] = useState<'inventory' | 'audit_log'>('inventory');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unused' | 'used'>('all');
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Pagination
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(50);

  // Generation Modal State
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState<boolean>(false);
  const [genCount, setGenCount] = useState<number>(10);
  const [genPrefix, setGenPrefix] = useState<string>('DM-');
  const [genTier, setGenTier] = useState<string>('Starter Lifetime');
  const [genCredits, setGenCredits] = useState<number>(5000);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [lastGeneratedCodes, setLastGeneratedCodes] = useState<string[]>([]);

  // Audit Logs
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState<boolean>(false);

  // Fetch codes from server
  const fetchCodes = async () => {
    if (!isAuthorizedAdmin || !(auth.currentUser || firebaseUser)) return;
    setIsLoading(true);
    try {
      const headers = await getAdminHeaders();
      const response = await fetch('/api/admin/list-codes', {
        method: 'POST',
        headers,
        body: JSON.stringify({})
      });

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          toast.error('Access restricted to verified administrator reachekdave124@gmail.com');
          return;
        }
        throw new Error(`Failed to load codes (${response.status})`);
      }

      const data = await response.json();
      if (data.success && Array.isArray(data.codes)) {
        setCodes(data.codes);
        if (data.stats) {
          setStats(data.stats);
        }
      }
    } catch (err: any) {
      console.warn('[ADMIN] Fetch codes note:', err);
      toast.error(err.message || 'Error loading redemption codes');
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch audit logs
  const fetchAuditLogs = async () => {
    if (!isAuthorizedAdmin || !(auth.currentUser || firebaseUser)) return;
    setIsLoadingLogs(true);
    try {
      const headers = await getAdminHeaders();
      const response = await fetch('/api/admin/redemption-stats', {
        method: 'POST',
        headers,
        body: JSON.stringify({})
      });

      if (response.ok) {
        const data = await response.json();
        if (data.success && Array.isArray(data.logs)) {
          setAuditLogs(data.logs);
        }
      }
    } catch (err) {
      console.warn('[ADMIN] Audit logs note:', err);
    } finally {
      setIsLoadingLogs(false);
    }
  };

  useEffect(() => {
    if (isAuthorizedAdmin && (auth.currentUser || firebaseUser)) {
      fetchCodes();
      fetchAuditLogs();
    }
  }, [isAuthorizedAdmin, firebaseUser?.uid]);

  // Toggle code status: 'unused' <=> 'used'
  const handleToggleCodeStatus = async (code: string, currentStatus: string) => {
    const newStatus = currentStatus === 'used' ? 'unused' : 'used';
    try {
      const headers = await getAdminHeaders();
      const response = await fetch('/api/admin/update-code-status', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          code,
          status: newStatus
        })
      });

      if (response.ok) {
        toast.success(`Code ${code} marked as ${newStatus.toUpperCase()}`);
        
        // Optimistically update local codes list
        setCodes(prev => prev.map(c => {
          if (c.code === code) {
            return {
              ...c,
              status: newStatus as any,
              timesRedeemed: newStatus === 'used' ? 1 : 0,
              redeemedAt: newStatus === 'used' ? new Date().toISOString() : null,
              redeemedBy: newStatus === 'used' ? [adminEmail] : []
            };
          }
          return c;
        }));

        // Refresh stats
        setStats(prev => ({
          ...prev,
          unused: newStatus === 'used' ? prev.unused - 1 : prev.unused + 1,
          used: newStatus === 'used' ? prev.used + 1 : prev.used - 1
        }));
      } else {
        const errData = await response.json().catch(() => ({}));
        toast.error(errData.error || 'Failed to update code status');
      }
    } catch (err: any) {
      toast.error(err.message || 'Error updating status');
    }
  };

  // Delete code
  const handleDeleteCode = async (code: string) => {
    if (!window.confirm(`Are you sure you want to permanently delete code ${code}?`)) return;
    try {
      const headers = await getAdminHeaders();
      const response = await fetch('/api/admin/delete-code', {
        method: 'POST',
        headers,
        body: JSON.stringify({ code })
      });

      if (response.ok) {
        toast.success(`Code ${code} deleted.`);
        setCodes(prev => prev.filter(c => c.code !== code));
      } else {
        toast.error('Failed to delete code');
      }
    } catch (err: any) {
      toast.error(err.message || 'Error deleting code');
    }
  };

  // Sync all DealMirror codes to Firestore
  const handleSyncFirestore = async () => {
    setIsSyncingFirestore(true);
    try {
      const headers = await getAdminHeaders();
      const response = await fetch('/api/admin/sync-firestore', {
        method: 'POST',
        headers,
        body: JSON.stringify({})
      });

      if (response.ok) {
        const data = await response.json();
        toast.success(`Success! ${data.message || `Synchronized ${data.count} codes with Firestore!`}`);
        await fetchCodes();
      } else {
        const err = await response.json().catch(() => ({}));
        toast.error(err.error || 'Firestore synchronization failed');
      }
    } catch (err: any) {
      toast.error(err.message || 'Network error during Firestore synchronization');
    } finally {
      setIsSyncingFirestore(false);
    }
  };

  // Generate new codes
  const handleGenerateCodes = async () => {
    setIsGenerating(true);
    try {
      const headers = await getAdminHeaders();
      const response = await fetch('/api/admin/generate-codes', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          count: genCount,
          prefix: genPrefix,
          plan: genTier,
          credits: genCredits,
          validityMonths: 4
        })
      });

      if (response.ok) {
        const data = await response.json();
        toast.success(`Generated ${data.count} codes successfully!`);
        setLastGeneratedCodes(data.codes || []);
        await fetchCodes();
      } else {
        const err = await response.json().catch(() => ({}));
        toast.error(err.error || 'Generation failed');
      }
    } catch (err: any) {
      toast.error(err.message || 'Generation error');
    } finally {
      setIsGenerating(false);
    }
  };

  // Export filtered codes to CSV
  const handleExportCSV = () => {
    const dataToExport = filteredCodes;
    if (dataToExport.length === 0) {
      toast.info('No codes to export with current filters.');
      return;
    }

    const header = 'Code,Status,Plan,Credits,Partner,TimesRedeemed,RedeemedAt,RedeemedBy,CreatedAt\n';
    const rows = dataToExport.map(c => {
      const redeemedByStr = (c.redeemedBy || []).join(';');
      return `"${c.code}","${c.status}","${c.plan}","${c.credits}","${c.partner}","${c.timesRedeemed || 0}","${c.redeemedAt || ''}","${redeemedByStr}","${c.createdAt || ''}"`;
    }).join('\n');

    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `novacontent_codes_${statusFilter}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`Exported ${dataToExport.length} codes to CSV.`);
  };

  // 1-Click copy code
  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
    toast.success(`Copied ${code} to clipboard`);
  };

  // Filtered and searched codes
  const filteredCodes = useMemo(() => {
    return codes.filter(item => {
      // Status filter
      if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false;
      }

      // Tier filter
      if (tierFilter !== 'all') {
        const planLower = (item.plan || '').toLowerCase();
        if (tierFilter === 'starter' && !planLower.includes('starter') && item.credits !== 5000) return false;
        if (tierFilter === 'business' && !planLower.includes('business') && item.credits !== 15000 && item.credits !== 25000) return false;
        if (tierFilter === 'agency' && !planLower.includes('agency') && item.credits !== 35000 && item.credits !== 100000) return false;
      }

      // Search query
      if (searchQuery.trim().length > 0) {
        const q = searchQuery.trim().toUpperCase();
        const codeMatch = item.code.toUpperCase().includes(q);
        const planMatch = (item.plan || '').toUpperCase().includes(q);
        const partnerMatch = (item.partner || '').toUpperCase().includes(q);
        const userMatch = (item.redeemedBy || []).some(u => String(u).toUpperCase().includes(q));
        if (!codeMatch && !planMatch && !partnerMatch && !userMatch) {
          return false;
        }
      }

      return true;
    });
  }, [codes, statusFilter, tierFilter, searchQuery]);

  // Paginated codes
  const totalPages = Math.max(1, Math.ceil(filteredCodes.length / pageSize));
  const paginatedCodes = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredCodes.slice(start, start + pageSize);
  }, [filteredCodes, currentPage, pageSize]);

  // Reset to page 1 on filter/search change
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, tierFilter, searchQuery]);

  // UNAUTHORIZED LOCK SCREEN
  if (!isAuthorizedAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] p-6 text-center">
        <div className={cn(
          "w-20 h-20 rounded-3xl border flex items-center justify-center mb-6 shadow-xs",
          isDark
            ? "bg-rose-500/10 border-rose-500/30 text-rose-400"
            : "bg-rose-50 border-rose-200 text-rose-600"
        )}>
          <Lock className="w-9 h-9" />
        </div>
        <h2 className={cn("text-2xl font-bold tracking-tight mb-2", isDark ? "text-zinc-100" : "text-[#17191D]")}>
          Admin Portal Restricted
        </h2>
        <p className={cn("text-sm max-w-md mb-6 leading-relaxed", isDark ? "text-zinc-400" : "text-[#52545A]")}>
          This portal is reserved exclusively for the system administrator (<strong className={cn("font-semibold", isDark ? "text-zinc-100" : "text-[#17191D]")}>reachekdave124@gmail.com</strong>) to manage and monitor license vouchers.
        </p>

        <div className={cn(
          "p-4 rounded-2xl border text-xs font-mono max-w-sm w-full mb-6 text-left",
          isDark
            ? "bg-zinc-900 border-zinc-800 text-zinc-400"
            : "bg-[#F8F7F4] border-[#E8E4DC] text-[#52545A]"
        )}>
          <div className={cn("uppercase text-[10px] tracking-wider mb-1 font-bold", isDark ? "text-zinc-500" : "text-[#777A80]")}>
            Current Account
          </div>
          <div className={cn("font-semibold truncate", isDark ? "text-zinc-200" : "text-[#17191D]")}>
            {user?.email || 'Guest / Not Signed In'}
          </div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={() => onNavigateTab ? onNavigateTab('dashboard') : null}
            className={cn(
              "px-5 py-2.5 rounded-full border text-xs font-bold transition-colors cursor-pointer",
              isDark
                ? "border-zinc-800 bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
                : "border-[#E8E4DC] bg-white text-[#17191D] hover:bg-[#F2EFE9]"
            )}
          >
            Back to Dashboard
          </button>
          <button
            onClick={() => openAuthModal('signin')}
            className="px-5 py-2.5 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
          >
            Sign in as Admin
          </button>
        </div>
      </div>
    );
  }

  // AUTHORIZED ADMIN PORTAL VIEW
  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto">
      {/* Top Header Banner */}
      <div className={cn(
        "flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b",
        isDark ? "border-zinc-800" : "border-[#E8E4DC]"
      )}>
        <div>
          <div className={cn("flex items-center gap-2 mb-1.5 text-[11px]", isDark ? "text-zinc-400" : "text-[#777A80]")}>
            <span className={cn(
              "inline-flex items-center gap-1.5 font-bold",
              isDark ? "text-[#FF9B35]" : "text-[#C8640A]"
            )}>
              <ShieldCheck className="w-3.5 h-3.5" /> Super Admin Vault
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{adminEmail}</span>
          </div>
          <h1 className={cn("text-2xl sm:text-3xl font-bold tracking-tight", isDark ? "text-zinc-100" : "text-[#17191D]")}>
            DealMirror Redemption & License Vault
          </h1>
          <p className={cn("text-xs sm:text-sm mt-1", isDark ? "text-zinc-400" : "text-[#52545A]")}>
            Real-time management and tracking for all 1,500+ DealMirror lifetime codes, used vs unused status, and Firestore persistence.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={fetchCodes}
            disabled={isLoading}
            className={cn(
              "inline-flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs font-semibold transition-all cursor-pointer disabled:opacity-50",
              isDark
                ? "border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-200"
                : "border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]"
            )}
            title="Refresh code data from server and Firestore"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", isLoading && "animate-spin text-[#FF9B35]")} />
            <span>Refresh</span>
          </button>

          <button
            onClick={handleSyncFirestore}
            disabled={isSyncingFirestore}
            className={cn(
              "inline-flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs font-semibold transition-all cursor-pointer disabled:opacity-50",
              isDark
                ? "border-[#FF9B35]/30 bg-[#FF9B35]/10 hover:bg-[#FF9B35]/20 text-[#FF9B35]"
                : "border-[#FAD8B8] bg-[#FFF5EC] hover:bg-[#FFEAD6] text-[#C8640A]"
            )}
            title="Push all DealMirror codes to Firestore in batch chunks"
          >
            <Database className={cn("w-3.5 h-3.5", isSyncingFirestore && "animate-spin")} />
            <span>{isSyncingFirestore ? "Syncing Firestore..." : "Sync to Firestore"}</span>
          </button>

          <button
            onClick={() => setIsGenerateModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Generate Codes</span>
          </button>

          <button
            onClick={handleExportCSV}
            className={cn(
              "inline-flex items-center gap-1.5 px-4 py-2 rounded-full border text-xs font-semibold transition-all cursor-pointer",
              isDark
                ? "border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-200"
                : "border-[#E8E4DC] bg-white hover:bg-[#F2EFE9] text-[#17191D]"
            )}
            title="Download CSV export"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Codes */}
        <div className={cn(
          "p-5 rounded-3xl border shadow-2xs",
          isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
        )}>
          <div className={cn("flex items-center justify-between mb-2", isDark ? "text-zinc-400" : "text-[#52545A]")}>
            <span className="text-xs font-medium">Total Managed Codes</span>
            <div className={cn(
              "w-8 h-8 rounded-xl flex items-center justify-center",
              isDark ? "bg-zinc-950 text-zinc-200 border border-zinc-800" : "bg-[#F8F7F4] text-[#17191D] border border-[#E8E4DC]"
            )}>
              <Key className="w-4 h-4" />
            </div>
          </div>
          <div className={cn("text-2xl font-bold tabular-nums", isDark ? "text-zinc-100" : "text-[#17191D]")}>
            {stats.total.toLocaleString()}
          </div>
          <div className={cn("text-[11px] mt-1 flex items-center gap-1.5 tabular-nums", isDark ? "text-zinc-500" : "text-[#777A80]")}>
            <span>500 Starter</span>
            <span aria-hidden="true">·</span>
            <span>500 Biz</span>
            <span aria-hidden="true">·</span>
            <span>500 Agency</span>
          </div>
        </div>

        {/* Unused Codes */}
        <div className={cn(
          "p-5 rounded-3xl border shadow-2xs",
          isDark ? "bg-emerald-950/20 border-emerald-500/30" : "bg-emerald-50/50 border-emerald-200/80"
        )}>
          <div className={cn("flex items-center justify-between mb-2", isDark ? "text-emerald-400" : "text-emerald-700")}>
            <span className="text-xs font-bold">Unused / Available</span>
            <div className={cn(
              "w-8 h-8 rounded-xl flex items-center justify-center",
              isDark ? "bg-emerald-500/15 text-emerald-400" : "bg-emerald-100 text-emerald-700"
            )}>
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className={cn("text-2xl font-bold tabular-nums", isDark ? "text-emerald-400" : "text-emerald-700")}>
            {stats.unused.toLocaleString()}
          </div>
          <div className={cn("text-[11px] mt-1 tabular-nums", isDark ? "text-emerald-400/80" : "text-emerald-600/80")}>
            {stats.total > 0 ? `${Math.round((stats.unused / stats.total) * 100)}% available for new users` : '100% available'}
          </div>
        </div>

        {/* Used Codes */}
        <div className={cn(
          "p-5 rounded-3xl border shadow-2xs",
          isDark ? "bg-[#FF9B35]/10 border-[#FF9B35]/30" : "bg-[#FFF5EC] border-[#FAD8B8]"
        )}>
          <div className={cn("flex items-center justify-between mb-2", isDark ? "text-[#FF9B35]" : "text-[#C8640A]")}>
            <span className="text-xs font-bold">Redeemed / Used</span>
            <div className={cn(
              "w-8 h-8 rounded-xl flex items-center justify-center",
              isDark ? "bg-[#FF9B35]/20 text-[#FF9B35]" : "bg-white border border-[#FAD8B8] text-[#FF9B35]"
            )}>
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <div className={cn("text-2xl font-bold tabular-nums", isDark ? "text-zinc-100" : "text-[#17191D]")}>
            {stats.used.toLocaleString()}
          </div>
          <div className={cn("text-[11px] mt-1 tabular-nums", isDark ? "text-zinc-400" : "text-[#C8640A]/80")}>
            {stats.used > 0 ? `${stats.used} users successfully upgraded` : 'Zero used yet'}
          </div>
        </div>

        {/* Total Distributed Credits */}
        <div className={cn(
          "p-5 rounded-3xl border shadow-2xs",
          isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
        )}>
          <div className={cn("flex items-center justify-between mb-2", isDark ? "text-zinc-400" : "text-[#52545A]")}>
            <span className="text-xs font-bold">Credits Distributed</span>
            <div className={cn(
              "w-8 h-8 rounded-xl flex items-center justify-center",
              isDark ? "bg-[#FF9B35]/15 text-[#FF9B35]" : "bg-[#FFF5EC] border border-[#FAD8B8] text-[#FF9B35]"
            )}>
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className={cn("text-2xl font-bold tabular-nums", isDark ? "text-zinc-100" : "text-[#17191D]")}>
            {stats.totalRedeemedCredits.toLocaleString()}
          </div>
          <div className={cn("text-[11px] mt-1", isDark ? "text-zinc-500" : "text-[#777A80]")}>
            Granted to redeemed lifetime accounts
          </div>
        </div>
      </div>

      {/* Tabs Switcher: Inventory Table vs Audit Stream */}
      <div className={cn(
        "flex items-center justify-between border-b",
        isDark ? "border-zinc-800" : "border-[#E8E4DC]"
      )}>
        <div className="flex gap-2">
          <button
            onClick={() => setActiveTab('inventory')}
            className={cn(
              "pb-3 px-3 text-xs font-bold transition-all border-b-2 cursor-pointer tabular-nums",
              activeTab === 'inventory'
                ? isDark
                  ? "border-[#FF9B35] text-zinc-100"
                  : "border-[#FF9B35] text-[#17191D]"
                : isDark
                  ? "border-transparent text-zinc-400 hover:text-zinc-200"
                  : "border-transparent text-[#777A80] hover:text-[#17191D]"
            )}
          >
            Code Inventory ({filteredCodes.length.toLocaleString()})
          </button>
          <button
            onClick={() => setActiveTab('audit_log')}
            className={cn(
              "pb-3 px-3 text-xs font-bold transition-all border-b-2 cursor-pointer flex items-center gap-1.5",
              activeTab === 'audit_log'
                ? isDark
                  ? "border-[#FF9B35] text-zinc-100"
                  : "border-[#FF9B35] text-[#17191D]"
                : isDark
                  ? "border-transparent text-zinc-400 hover:text-zinc-200"
                  : "border-transparent text-[#777A80] hover:text-[#17191D]"
            )}
          >
            <span>Redemption Activity Log</span>
            {auditLogs.length > 0 && (
              <span className={cn(
                "px-2 py-0.5 rounded-full text-[10px] tabular-nums",
                isDark ? "bg-[#FF9B35]/20 text-[#FF9B35]" : "bg-[#FFF5EC] text-[#C8640A]"
              )}>
                {auditLogs.length}
              </span>
            )}
          </button>
        </div>

        <div className={cn("text-xs font-mono pb-2 hidden sm:block", isDark ? "text-zinc-500" : "text-[#777A80]")}>
          Admin: reachekdave124@gmail.com
        </div>
      </div>

      {/* TAB 1: CODE INVENTORY TABLE */}
      {activeTab === 'inventory' && (
        <div className="space-y-4">
          {/* Filters & Search Toolbar */}
          <div className={cn(
            "flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between p-3.5 rounded-2xl border shadow-2xs",
            isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
          )}>
            {/* Search Box */}
            <div className="relative flex-1 min-w-[240px]">
              <Search className={cn("w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2", isDark ? "text-zinc-500" : "text-[#777A80]")} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search code (e.g. DM-T3-), plan, or user email..."
                className={cn(
                  "w-full pl-9 pr-3.5 py-2 text-xs border rounded-xl focus:outline-none focus:border-[#FF9B35] transition-all font-mono",
                  isDark
                    ? "bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-500"
                    : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D] placeholder:text-[#777A80]"
                )}
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery('')}
                  className={cn("absolute right-3 top-1/2 -translate-y-1/2 text-xs cursor-pointer", isDark ? "text-zinc-400 hover:text-zinc-200" : "text-[#777A80] hover:text-[#17191D]")}
                >
                  Clear
                </button>
              )}
            </div>

            {/* Status Filter Buttons */}
            <div className={cn(
              "flex items-center gap-1 p-1 rounded-full border",
              isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
            )}>
              <button
                onClick={() => setStatusFilter('all')}
                className={cn(
                  "px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer tabular-nums",
                  statusFilter === 'all'
                    ? isDark ? "bg-white text-[#17191D] shadow-2xs" : "bg-[#17191D] text-white shadow-2xs"
                    : isDark ? "text-zinc-400 hover:text-zinc-200" : "text-[#52545A] hover:text-[#17191D]"
                )}
              >
                All ({codes.length})
              </button>
              <button
                onClick={() => setStatusFilter('unused')}
                className={cn(
                  "px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 tabular-nums",
                  statusFilter === 'unused'
                    ? isDark ? "bg-zinc-800 text-emerald-400 shadow-2xs" : "bg-white text-emerald-700 shadow-2xs"
                    : isDark ? "text-zinc-400 hover:text-emerald-400" : "text-[#52545A] hover:text-emerald-700"
                )}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Unused ({stats.unused})
              </button>
              <button
                onClick={() => setStatusFilter('used')}
                className={cn(
                  "px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 tabular-nums",
                  statusFilter === 'used'
                    ? isDark ? "bg-zinc-800 text-[#FF9B35] shadow-2xs" : "bg-white text-[#C8640A] shadow-2xs"
                    : isDark ? "text-zinc-400 hover:text-[#FF9B35]" : "text-[#52545A] hover:text-[#C8640A]"
                )}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#FF9B35]" />
                Used ({stats.used})
              </button>
            </div>

            {/* Tier Filter */}
            <div className="flex items-center gap-2">
              <select
                value={tierFilter}
                onChange={(e) => setTierFilter(e.target.value)}
                className={cn(
                  "text-xs border rounded-xl px-3 py-2 font-semibold focus:outline-none focus:border-[#FF9B35] cursor-pointer",
                  isDark ? "bg-zinc-950 border-zinc-800 text-zinc-200" : "bg-white border-[#E8E4DC] text-[#17191D]"
                )}
              >
                <option value="all">All Tiers (1,500+)</option>
                <option value="starter">Starter Lifetime (5,000)</option>
                <option value="business">Business Lifetime (15,000)</option>
                <option value="agency">Agency Lifetime (35,000)</option>
              </select>

              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className={cn(
                  "text-xs border rounded-xl px-2.5 py-2 font-mono focus:outline-none focus:border-[#FF9B35] cursor-pointer tabular-nums",
                  isDark ? "bg-zinc-950 border-zinc-800 text-zinc-300" : "bg-white border-[#E8E4DC] text-[#52545A]"
                )}
              >
                <option value="25">25 / page</option>
                <option value="50">50 / page</option>
                <option value="100">100 / page</option>
                <option value="200">200 / page</option>
              </select>
            </div>
          </div>

          {/* Table Container */}
          <div className={cn(
            "rounded-3xl border overflow-hidden shadow-2xs",
            isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
          )}>
            {isLoading ? (
              <div className={cn("py-20 flex flex-col items-center justify-center", isDark ? "text-zinc-400" : "text-[#777A80]")}>
                <RefreshCw className="w-8 h-8 animate-spin text-[#FF9B35] mb-3" />
                <p className={cn("text-sm font-medium", isDark ? "text-zinc-200" : "text-[#17191D]")}>Loading DealMirror License Vault...</p>
                <p className="text-xs mt-1">Indexing 1,500+ codes and checking live Firestore statuses</p>
              </div>
            ) : paginatedCodes.length === 0 ? (
              <div className={cn("py-16 text-center", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                <Key className={cn("w-10 h-10 mx-auto mb-3", isDark ? "text-zinc-700" : "text-[#D5CFC4]")} />
                <p className={cn("text-sm font-semibold", isDark ? "text-zinc-200" : "text-[#17191D]")}>No codes found matching criteria</p>
                <p className={cn("text-xs mt-1", isDark ? "text-zinc-500" : "text-[#777A80]")}>Try resetting the status filter or search query</p>
                <button
                  onClick={() => { setStatusFilter('all'); setTierFilter('all'); setSearchQuery(''); }}
                  className={cn(
                    "mt-4 px-4 py-1.5 rounded-full border text-xs font-bold cursor-pointer",
                    isDark ? "border-zinc-700 text-zinc-200 hover:bg-zinc-800" : "border-[#E8E4DC] text-[#17191D] hover:bg-[#F2EFE9]"
                  )}
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className={cn(
                      "border-b text-[11px] font-bold uppercase tracking-wider",
                      isDark
                        ? "border-zinc-800 bg-zinc-950/70 text-zinc-400"
                        : "border-[#E8E4DC] bg-[#F8F7F4] text-[#777A80]"
                    )}>
                      <th className="py-3 px-4">Code</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Plan & Credits</th>
                      <th className="py-3 px-4">Partner</th>
                      <th className="py-3 px-4">Redemption Details</th>
                      <th className="py-3 px-4 text-right">Quick Actions</th>
                    </tr>
                  </thead>
                  <tbody className={cn("divide-y text-xs", isDark ? "divide-zinc-800/80" : "divide-[#E8E4DC]/70")}>
                    {paginatedCodes.map((item) => {
                      const isUsed = item.status === 'used';

                      return (
                        <tr 
                          key={item.code} 
                          className={cn(
                            "transition-colors",
                            isDark
                              ? cn("hover:bg-zinc-800/40", isUsed ? "bg-[#FF9B35]/5" : "")
                              : cn("hover:bg-[#F8F7F4]", isUsed ? "bg-[#FFF5EC]/50" : "")
                          )}
                        >
                          {/* Code */}
                          <td className={cn("py-3 px-4 font-mono font-bold", isDark ? "text-zinc-100" : "text-[#17191D]")}>
                            <div className="flex items-center gap-2">
                              <span>{item.code}</span>
                              <button
                                onClick={() => handleCopyCode(item.code)}
                                className={cn(
                                  "p-1 rounded-md transition-colors cursor-pointer",
                                  isDark
                                    ? "text-zinc-500 hover:text-[#FF9B35] hover:bg-[#FF9B35]/10"
                                    : "text-[#777A80] hover:text-[#C8640A] hover:bg-[#FFF5EC]"
                                )}
                                title="Copy code"
                              >
                                {copiedCode === item.code ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </td>

                          {/* Status */}
                          <td className="py-3 px-4">
                            {isUsed ? (
                              <span className={cn(
                                "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border",
                                isDark
                                  ? "bg-[#FF9B35]/15 text-[#FF9B35] border-[#FF9B35]/30"
                                  : "bg-[#FFF5EC] text-[#C8640A] border-[#FAD8B8]"
                              )}>
                                <Sparkles className="w-3 h-3" />
                                Used / Redeemed
                              </span>
                            ) : (
                              <span className={cn(
                                "inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border",
                                isDark
                                  ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                                  : "bg-emerald-100 text-emerald-800 border-emerald-200"
                              )}>
                                <CheckCircle2 className="w-3 h-3" />
                                Unused / Available
                              </span>
                            )}
                          </td>

                          {/* Plan & Credits */}
                          <td className="py-3 px-4">
                            <div className={cn("font-semibold", isDark ? "text-zinc-200" : "text-[#17191D]")}>
                              {item.plan}
                            </div>
                            <div className={cn("text-[11px] font-mono tabular-nums", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                              +{item.credits.toLocaleString()} AI Credits
                            </div>
                          </td>

                          {/* Partner */}
                          <td className="py-3 px-4">
                            <span className={cn("text-[11px] font-medium", isDark ? "text-zinc-300" : "text-[#52545A]")}>
                              {item.partner || 'DealMirror'}
                            </span>
                          </td>

                          {/* Redemption Details */}
                          <td className={cn("py-3 px-4", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                            {isUsed ? (
                              <div className="space-y-0.5">
                                <div className={cn("flex items-center gap-1.5 font-medium", isDark ? "text-zinc-200" : "text-[#17191D]")}>
                                  <User className={cn("w-3 h-3", isDark ? "text-zinc-500" : "text-[#777A80]")} />
                                  <span className="truncate max-w-[180px]">
                                    {(item.redeemedBy && item.redeemedBy[0]) || 'User'}
                                  </span>
                                </div>
                                {item.redeemedAt && (
                                  <div className={cn("text-[10px] font-mono tabular-nums", isDark ? "text-zinc-500" : "text-[#777A80]")}>
                                    {new Date(item.redeemedAt).toLocaleString(undefined, {
                                      month: 'short',
                                      day: 'numeric',
                                      year: 'numeric',
                                      hour: '2-digit',
                                      minute: '2-digit'
                                    })}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className={cn("italic text-[11px]", isDark ? "text-zinc-500" : "text-[#777A80]")}>
                                Ready for single-use redemption
                              </span>
                            )}
                          </td>

                          {/* Quick Actions */}
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Toggle Used/Unused Button */}
                              <button
                                onClick={() => handleToggleCodeStatus(item.code, item.status)}
                                className={cn(
                                  "px-3 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer border",
                                  isUsed
                                    ? isDark
                                      ? "bg-zinc-950 hover:bg-emerald-500/15 text-zinc-300 hover:text-emerald-400 border-zinc-800"
                                      : "bg-[#F8F7F4] hover:bg-emerald-50 text-[#52545A] hover:text-emerald-700 border-[#E8E4DC]"
                                    : isDark
                                      ? "bg-zinc-950 hover:bg-[#FF9B35]/15 text-zinc-300 hover:text-[#FF9B35] border-zinc-800"
                                      : "bg-[#F8F7F4] hover:bg-[#FFF5EC] text-[#52545A] hover:text-[#C8640A] border-[#E8E4DC]"
                                )}
                                title={isUsed ? "Reset to Unused" : "Mark as Used"}
                              >
                                {isUsed ? "Reset Unused" : "Mark Used"}
                              </button>

                              {/* Delete button */}
                              <button
                                onClick={() => handleDeleteCode(item.code)}
                                className={cn(
                                  "p-1.5 rounded-full transition-colors cursor-pointer",
                                  isDark
                                    ? "text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10"
                                    : "text-[#777A80] hover:text-rose-600 hover:bg-rose-50"
                                )}
                                title="Delete code"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination Controls */}
            {!isLoading && filteredCodes.length > 0 && (
              <div className={cn(
                "p-4 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-xs tabular-nums",
                isDark ? "bg-zinc-950/60 border-zinc-800 text-zinc-400" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#52545A]"
              )}>
                <div>
                  Showing <strong className={isDark ? "text-zinc-100" : "text-[#17191D]"}>{((currentPage - 1) * pageSize) + 1}</strong> to{' '}
                  <strong className={isDark ? "text-zinc-100" : "text-[#17191D]"}>{Math.min(currentPage * pageSize, filteredCodes.length)}</strong> of{' '}
                  <strong className={isDark ? "text-zinc-100" : "text-[#17191D]"}>{filteredCodes.length.toLocaleString()}</strong> codes
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className={cn(
                      "p-1.5 rounded-full border disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer",
                      isDark ? "border-zinc-800 bg-zinc-900 text-zinc-200 hover:bg-zinc-800" : "border-[#E8E4DC] bg-white text-[#17191D] hover:bg-[#F2EFE9]"
                    )}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className={cn("px-3 font-mono font-bold tabular-nums", isDark ? "text-zinc-200" : "text-[#17191D]")}>
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className={cn(
                      "p-1.5 rounded-full border disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer",
                      isDark ? "border-zinc-800 bg-zinc-900 text-zinc-200 hover:bg-zinc-800" : "border-[#E8E4DC] bg-white text-[#17191D] hover:bg-[#F2EFE9]"
                    )}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: AUDIT LOGS */}
      {activeTab === 'audit_log' && (
        <div className={cn(
          "rounded-3xl border overflow-hidden shadow-2xs",
          isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
        )}>
          <div className={cn(
            "p-4 border-b flex items-center justify-between",
            isDark ? "border-zinc-800 bg-zinc-950/70" : "border-[#E8E4DC] bg-[#F8F7F4]"
          )}>
            <div>
              <h3 className={cn("text-sm font-bold", isDark ? "text-zinc-100" : "text-[#17191D]")}>Recent Voucher Redemptions</h3>
              <p className={cn("text-xs", isDark ? "text-zinc-400" : "text-[#52545A]")}>Immutable audit record of user plan upgrades from DealMirror vouchers</p>
            </div>
            <button
              onClick={fetchAuditLogs}
              disabled={isLoadingLogs}
              className={cn(
                "px-3.5 py-1.5 rounded-full border text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50",
                isDark ? "border-zinc-800 bg-zinc-900 text-zinc-200 hover:bg-zinc-800" : "border-[#E8E4DC] bg-white text-[#17191D] hover:bg-[#F2EFE9]"
              )}
            >
              <RefreshCw className={cn("w-3 h-3", isLoadingLogs && "animate-spin text-[#FF9B35]")} />
              <span>Refresh Log</span>
            </button>
          </div>

          {isLoadingLogs ? (
            <div className={cn("py-16 text-center", isDark ? "text-zinc-400" : "text-[#777A80]")}>
              <RefreshCw className="w-6 h-6 animate-spin text-[#FF9B35] mx-auto mb-2" />
              <p className={cn("text-xs font-semibold", isDark ? "text-zinc-300" : "text-[#52545A]")}>Loading audit history...</p>
            </div>
          ) : auditLogs.length === 0 ? (
            <div className={cn("py-16 text-center", isDark ? "text-zinc-400" : "text-[#52545A]")}>
              <Clock className={cn("w-8 h-8 mx-auto mb-2", isDark ? "text-zinc-700" : "text-[#D5CFC4]")} />
              <p className={cn("text-sm font-semibold", isDark ? "text-zinc-200" : "text-[#17191D]")}>No redemption records found</p>
              <p className={cn("text-xs mt-0.5", isDark ? "text-zinc-500" : "text-[#777A80]")}>When users redeem DealMirror vouchers, they will appear here</p>
            </div>
          ) : (
            <div className={cn("divide-y", isDark ? "divide-zinc-800" : "divide-[#E8E4DC]/70")}>
              {auditLogs.map((log, idx) => (
                <div key={log.id || idx} className={cn(
                  "p-4 flex items-center justify-between transition-colors",
                  isDark ? "hover:bg-zinc-800/40" : "hover:bg-[#F8F7F4]"
                )}>
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "w-9 h-9 rounded-xl flex items-center justify-center font-mono font-bold text-xs shrink-0 border",
                      isDark ? "bg-[#FF9B35]/15 text-[#FF9B35] border-[#FF9B35]/30" : "bg-[#FFF5EC] text-[#C8640A] border-[#FAD8B8]"
                    )}>
                      DM
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={cn("font-mono font-bold text-xs", isDark ? "text-zinc-100" : "text-[#17191D]")}>{log.code}</span>
                        <span className={cn(
                          "px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums",
                          isDark ? "bg-emerald-500/15 text-emerald-400" : "bg-emerald-100 text-emerald-800"
                        )}>
                          +{Number(log.creditsGranted || log.creditsAdded || 0).toLocaleString()} Credits
                        </span>
                      </div>
                      <div className={cn("text-xs flex items-center gap-2 mt-0.5", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                        <span className="font-semibold">{log.plan}</span>
                        <span aria-hidden="true">·</span>
                        <span className={isDark ? "text-zinc-500" : "text-[#777A80]"}>{log.userId || log.email}</span>
                      </div>
                    </div>
                  </div>

                  <div className={cn("text-right text-[11px] font-mono tabular-nums", isDark ? "text-zinc-500" : "text-[#777A80]")}>
                    {new Date(log.redeemedAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* GENERATE CODES MODAL */}
      {isGenerateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div 
            className={cn(
              "w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden p-6 text-left",
              isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-[#E8E4DC]"
            )}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={cn("flex items-center justify-between pb-4 border-b", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
              <div>
                <h3 className={cn("text-lg font-bold tracking-tight", isDark ? "text-zinc-100" : "text-[#17191D]")}>
                  Generate New License Codes
                </h3>
                <p className={cn("text-xs", isDark ? "text-zinc-400" : "text-[#52545A]")}>
                  Create new single-use vouchers saved to memory and Firestore
                </p>
              </div>
              <button
                onClick={() => setIsGenerateModalOpen(false)}
                className={cn(
                  "p-1.5 rounded-full cursor-pointer",
                  isDark ? "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800" : "text-[#777A80] hover:text-[#17191D] hover:bg-[#F2EFE9]"
                )}
              >
                ✕
              </button>
            </div>

            <div className="py-4 space-y-4 text-xs">
              {/* Quantity */}
              <div>
                <label className={cn("block font-bold mb-1.5", isDark ? "text-zinc-300" : "text-[#17191D]")}>
                  Quantity of Codes to Generate
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {[1, 5, 10, 50, 100].map(n => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setGenCount(n)}
                      className={cn(
                        "py-2 rounded-xl font-bold border transition-all cursor-pointer tabular-nums",
                        genCount === n
                          ? isDark
                            ? "bg-white text-[#17191D] border-white"
                            : "bg-[#17191D] text-white border-[#17191D]"
                          : isDark
                            ? "bg-zinc-950 text-zinc-300 border-zinc-800 hover:bg-zinc-800"
                            : "bg-white text-[#52545A] border-[#E8E4DC] hover:bg-[#F8F7F4]"
                      )}
                    >
                      {n} {n === 1 ? 'Code' : 'Codes'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Code Prefix */}
              <div>
                <label className={cn("block font-bold mb-1.5", isDark ? "text-zinc-300" : "text-[#17191D]")}>Prefix</label>
                <input
                  type="text"
                  value={genPrefix}
                  onChange={(e) => setGenPrefix(e.target.value.toUpperCase())}
                  placeholder="DM- or NOVA- or VIP-"
                  className={cn(
                    "w-full px-3.5 py-2 border rounded-xl font-mono focus:border-[#FF9B35] focus:outline-none",
                    isDark ? "bg-zinc-950 border-zinc-800 text-zinc-100" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
                  )}
                />
              </div>

              {/* Tier Selection */}
              <div>
                <label className={cn("block font-bold mb-1.5", isDark ? "text-zinc-300" : "text-[#17191D]")}>
                  Plan & Credit Tier
                </label>
                <select
                  value={genTier}
                  onChange={(e) => {
                    const t = e.target.value;
                    setGenTier(t);
                    if (t === 'Starter Lifetime') setGenCredits(5000);
                    else if (t === 'Business Lifetime') setGenCredits(15000);
                    else if (t === 'Agency Lifetime') setGenCredits(35000);
                  }}
                  className={cn(
                    "w-full px-3.5 py-2 border rounded-xl font-semibold focus:border-[#FF9B35] focus:outline-none cursor-pointer",
                    isDark ? "bg-zinc-950 border-zinc-800 text-zinc-100" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
                  )}
                >
                  <option value="Starter Lifetime">Starter Lifetime (5,000 Credits)</option>
                  <option value="Business Lifetime">Business Lifetime (15,000 Credits)</option>
                  <option value="Agency Lifetime">Agency Lifetime (35,000 Credits)</option>
                  <option value="Custom Plan">Custom Credits Allotment</option>
                </select>
              </div>

              {/* Credits Amount */}
              <div>
                <label className={cn("block font-bold mb-1.5", isDark ? "text-zinc-300" : "text-[#17191D]")}>
                  Credits Per Code
                </label>
                <input
                  type="number"
                  value={genCredits}
                  onChange={(e) => setGenCredits(Number(e.target.value))}
                  min={100}
                  step={500}
                  className={cn(
                    "w-full px-3.5 py-2 border rounded-xl font-mono tabular-nums focus:border-[#FF9B35] focus:outline-none",
                    isDark ? "bg-zinc-950 border-zinc-800 text-zinc-100" : "bg-[#F8F7F4] border-[#E8E4DC] text-[#17191D]"
                  )}
                />
              </div>

              {/* Generated Result display if any */}
              {lastGeneratedCodes.length > 0 && (
                <div className={cn(
                  "p-3.5 border rounded-2xl",
                  isDark ? "bg-zinc-950 border-zinc-800" : "bg-[#F8F7F4] border-[#E8E4DC]"
                )}>
                  <div className={cn("font-bold mb-1 tabular-nums", isDark ? "text-zinc-200" : "text-[#17191D]")}>
                    Last Generated ({lastGeneratedCodes.length}):
                  </div>
                  <div className={cn(
                    "max-h-24 overflow-y-auto font-mono text-[11px] space-y-1",
                    isDark ? "text-[#FF9B35]" : "text-[#C8640A]"
                  )}>
                    {lastGeneratedCodes.map(c => (
                      <div key={c} className="flex justify-between items-center">
                        <span>{c}</span>
                        <button 
                          onClick={() => handleCopyCode(c)} 
                          className={cn(
                            "text-[10px] cursor-pointer font-sans font-semibold",
                            isDark ? "text-zinc-400 hover:text-zinc-100" : "text-[#777A80] hover:text-[#17191D]"
                          )}
                        >
                          Copy
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className={cn("flex gap-2.5 justify-end pt-4 border-t", isDark ? "border-zinc-800" : "border-[#E8E4DC]")}>
              <button
                type="button"
                onClick={() => setIsGenerateModalOpen(false)}
                className={cn(
                  "px-4 py-2 rounded-full border text-xs font-bold cursor-pointer",
                  isDark ? "border-zinc-800 bg-zinc-950 text-zinc-300 hover:bg-zinc-800" : "border-[#E8E4DC] bg-white text-[#52545A] hover:bg-[#F2EFE9]"
                )}
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleGenerateCodes}
                disabled={isGenerating}
                className="px-5 py-2 rounded-full bg-nc-gradient hover:opacity-95 text-white text-xs font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50 flex items-center gap-1.5 tabular-nums"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Generating...</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Generate {genCount} Codes</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
