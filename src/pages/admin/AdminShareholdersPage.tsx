import React, { useState } from 'react';
import { 
    Users, 
    TrendingUp, 
    Banknote, 
    ArrowUpRight, 
    ShieldCheck, 
    AlertCircle, 
    Search,
    ChevronRight,
    CheckCircle2,
    XCircle,
    Info,
    RefreshCw,
    PieChart,
    LogOut,
    BarChart3,
    Clock,
    Activity
} from 'lucide-react';
import { 
    useAdminShareholderOverview, 
    useAdminShareholders, 
    useAdminPendingExits, 
    useAdminProcessExit,
    useAdminPendingDividendWithdrawals,
    useAdminProcessDividendWithdrawal,
    useAdminTriggerManualPayout
} from '../../hooks/admin/useAdminInvestment';
import { useWalletStore } from '../../store/wallet/walletStore';
import { format } from 'date-fns';
import { toast } from 'react-hot-toast';
import { ListSkeleton } from '../../components/feedback/Skeletons';

import { useFinancialRestriction } from '../../store/financialPolicy';
import { isFinancialRestriction } from '../../utils/requestErrors';

const AdminShareholdersPage: React.FC = () => {
    const restricted = useFinancialRestriction();
    const { currency } = useWalletStore();
    const [activeTab, setActiveTab] = useState<'overview' | 'exits' | 'withdrawals'>('overview');
    const [search, setSearch] = useState('');

    const { data: overview, isLoading: overviewLoading } = useAdminShareholderOverview();
    const { data: shareholdersRes, isLoading: shareholdersLoading } = useAdminShareholders(1, 50);
    const { data: pendingExits, isLoading: exitsLoading } = useAdminPendingExits();
    const { data: pendingWithdrawals, isLoading: withdrawalsLoading } = useAdminPendingDividendWithdrawals();

    const { mutate: processExit, isPending: processingExit } = useAdminProcessExit();
    const { mutate: processWithdrawal, isPending: processingWithdrawal } = useAdminProcessDividendWithdrawal();
    const { mutate: triggerPayout, isPending: triggeringPayout } = useAdminTriggerManualPayout();

    const handleTriggerPayout = () => {
        if (!window.confirm('Are you sure you want to run the shareholder dividend distribution for last month? This will credit all eligible shareholders immediately.')) return;
        
        triggerPayout(undefined, {
            onSuccess: (res: any) => {
                if (res.data.success) {
                    toast.success(res.data.message);
                } else {
                    toast(res.data.message || 'Distribution not confirmed.', { icon: '⚠️', duration: 5000 });
                }
            },
            onError: (err: any) => { if (!isFinancialRestriction(err)) toast.error(err.message || 'Distribution not confirmed'); }
        });
    };

    const handleProcessExit = (id: string, action: 'approved' | 'rejected') => {
        const note = window.prompt(`Enter admin note for ${action}:`);
        processExit({ id, action, adminNote: note || '' }, {
            onSuccess: () => toast.success(`Exit request ${action}`),
            onError: (err: any) => { if (!isFinancialRestriction(err)) toast.error(err.message || 'Action not confirmed'); }
        });
    };

    const handleProcessWithdrawal = (id: string, action: 'approved' | 'rejected') => {
        const note = window.prompt(`Enter admin note for ${action}:`);
        processWithdrawal({ id, action, adminNote: note || '' }, {
            onSuccess: () => toast.success(`Withdrawal ${action}`),
            onError: (err: any) => { if (!isFinancialRestriction(err)) toast.error(err.message || 'Action not confirmed'); }
        });
    };

    // Filter shareholders based on search
    const filteredShareholders = shareholdersRes?.data?.filter((u: any) => 
        u.name?.toLowerCase().includes(search.toLowerCase()) || 
        u.phone?.includes(search)
    ) || [];

    if (overviewLoading) return <div className="p-10"><ListSkeleton count={5} /></div>;

    return (
        <div className="space-y-6 animate-in fade-in duration-700">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                    <h1 className="text-3xl font-black text-slate-900 tracking-tighter">Shareholders</h1>
                    <p className="text-slate-500 text-[10px] font-black tracking-[0.2em] mt-1 uppercase">Share Purchases, Share Exit Requests, Shareholder Dividends & Dividend Payouts</p>
                </div>

                <div className="flex gap-4">
                    <button 
                        onClick={handleTriggerPayout}
                        disabled={restricted || triggeringPayout}
                        className="bg-emerald-500 text-slate-950 px-5 py-3 rounded-2xl font-black text-[10px] uppercase tracking-widest hover:bg-emerald-400 transition-all flex items-center gap-2 shadow-xl shadow-emerald-500/20 active:scale-95 disabled:opacity-50"
                    >
                        <RefreshCw size={16} className={triggeringPayout ? 'animate-spin' : ''} />
                        Run Dividend Distribution
                    </button>
                </div>
            </div>

            {/* Stats Overview */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {[
                    { label: "Total Shareholders", value: overview?.totalShareholders || 0, icon: Users, color: "emerald", tooltip: "The count of unique users who currently hold active shares in the platform." },
                    { label: "Shares Issued", value: overview?.totalSharesIssued || 0, icon: PieChart, color: "blue", tooltip: "Total shares currently held by shareholders." },
                    { label: "Shareholder Dividends", value: `${currency}${(overview?.totalDividendsPaid || 0).toLocaleString()}`, icon: Banknote, color: "amber", tooltip: "Cumulative dividends distributed to shareholders since the platform launch." },
                    { label: "Shareholder Dividend Allocation", value: `${overview?.settings?.investorAllocationPercent || 20}%`, icon: TrendingUp, color: "emerald", tooltip: "The percentage of net service profits allocated to shareholder dividends." },
                ].map((stat, idx) => (
                    <div key={idx} className="bg-surface border border-slate-200 p-5 rounded-2xl shadow-sm relative group">
                        <div className="flex items-center justify-between mb-2">
                            <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{stat.label}</p>
                            <div className="group/tip">
                                <Info size={14} className="text-slate-400 hover:text-emerald-500 cursor-help transition-colors" />
                                <div className="absolute top-2 right-2 w-64 bg-slate-950 text-white p-4 rounded-2xl text-[11px] font-medium opacity-0 group-hover/tip:opacity-100 transition-opacity z-50 pointer-events-none shadow-2xl leading-relaxed">
                                    {stat.tooltip}
                                </div>
                            </div>
                        </div>
                        <div className="flex items-end justify-between">
                            <h4 className="text-3xl font-black text-slate-900 tracking-tighter">{stat.value}</h4>
                            <div className={`w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-500`}>
                                <stat.icon size={20} />
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Controller Bar */}
            <div className="flex flex-col lg:flex-row items-center gap-6">
                {/* Tabs */}
                <div className="flex bg-slate-100 p-1 rounded-2xl overflow-x-auto no-scrollbar shrink-0">
                    {[
                        { id: 'overview', label: 'Shareholders', icon: Users },
                        { id: 'exits', label: 'Share Exit Requests', count: overview?.pendingExitRequests, icon: LogOut },
                        { id: 'withdrawals', label: 'Payout Requests', count: overview?.pendingWithdrawals, icon: Banknote }
                    ].map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id as any)}
                            className={`px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all relative flex items-center gap-2 whitespace-nowrap ${activeTab === tab.id ? 'bg-surface text-slate-900 shadow-lg' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            <tab.icon size={14} />
                            {tab.label}
                            {tab.count > 0 && <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[8px] px-1.5 py-0.5 rounded-full animate-pulse border border-rose-500">{tab.count}</span>}
                        </button>
                    ))}
                </div>

                {/* Search */}
                <div className="relative flex-1 w-full">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-600" size={16} />
                    <input 
                        type="text" 
                        placeholder="Search shareholders by name or phone..."
                        className="w-full h-14 bg-surface border border-slate-200 rounded-2xl pl-12 pr-6 text-sm text-slate-900 font-medium outline-none focus:border-slate-400 transition-all placeholder:text-slate-400 font-bold"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
            </div>

            {/* Content Areas */}
            <div className="bg-surface border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
                {activeTab === 'overview' && (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse min-w-[700px]">
                            <thead>
                                <tr className="bg-slate-50/80 border-b border-slate-100">
                                    <th className="text-left px-4 py-3 text-[9px] font-black text-slate-400 uppercase tracking-[0.15em]">Shareholder</th>
                                    <th className="text-left px-4 py-3 text-[9px] font-black text-slate-400 uppercase tracking-[0.15em]">Shares Held</th>
                                    <th className="text-left px-4 py-3 text-[9px] font-black text-slate-400 uppercase tracking-[0.15em]">Dividend Balances</th>
                                    <th className="text-right px-4 py-3 text-[9px] font-black text-slate-400 uppercase tracking-[0.15em]">Share Purchases</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredShareholders.length > 0 ? (
                                    filteredShareholders.map((user: any) => (
                                        <tr key={user._id} className="group hover:bg-slate-50/60 transition-all">
                                            <td className="py-6 px-8">
                                                <div className="flex items-center gap-4">
                                                    <div className="w-10 h-10 rounded-xl bg-slate-100 border border-emerald-500/20 flex items-center justify-center font-black text-xs text-emerald-600">
                                                        {user.name?.substring(0, 2).toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-bold text-slate-900 tracking-tight">{user.name}</p>
                                                        <p className="text-[10px] text-slate-600 font-bold uppercase tracking-widest leading-none mt-1">{user.phone}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="py-6 px-8">
                                                <div className="space-y-1">
                                                    <p className="text-sm font-black text-emerald-500">{user.sharesOwned} Shares</p>
                                                    {user.frozenShares > 0 && <p className="text-xs text-warning font-black uppercase tracking-widest">{user.frozenShares} in Share Exit Request</p>}
                                                </div>
                                            </td>
                                            <td className="py-6 px-8">
                                                <div className="space-y-1">
                                                    <p className="text-xs font-black text-slate-900 tracking-tighter tabular-nums">Dividend Balance: {currency}{user.dividendBalance.toLocaleString()}</p>
                                                    <p className="text-[9px] text-slate-600 font-bold uppercase tracking-widest">Total Dividends Received: {currency}{user.totalDividendsEarned.toLocaleString()}</p>
                                                </div>
                                            </td>
                                            <td className="py-6 px-8 text-right">
                                                <p className="text-[10px] font-black text-slate-500 uppercase tracking-tighter">{user.firstSharePurchasedAt ? format(new Date(user.firstSharePurchasedAt), 'MMM dd, yyyy') : 'N/A'}</p>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={4} className="py-20 text-center">
                                            <Activity className="mx-auto text-slate-400 mb-4 animate-pulse" size={48} />
                                            <p className="text-[10px] font-black text-slate-600 uppercase tracking-widest">No matching shareholders found</p>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                )}

                {activeTab === 'exits' && (
                    <div className="p-6">
                        {pendingExits?.length > 0 ? (
                            <div className="space-y-4">
                                {pendingExits.map((req: any) => (
                                    <div key={req._id} className="bg-surface border border-slate-200 rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between gap-6 hover:border-amber-500/20 transition-all group">
                                        <div className="flex items-center gap-6">
                                            <div className="w-16 h-16 rounded-3xl bg-amber-500/5 border border-amber-500/10 flex items-center justify-center text-amber-500 shrink-0">
                                                <LogOut size={32} />
                                            </div>
                                            <div className="space-y-2">
                                                <h5 className="font-black text-slate-900 text-xl tracking-tighter">{req.userId?.name}</h5>
                                                <div className="flex flex-wrap items-center gap-3 text-[10px] font-black text-slate-500 uppercase tracking-widest">
                                                    <span className="bg-slate-100 px-3 py-1 rounded-lg">Shares in Exit Request: <span className="text-slate-900">{req.sharesRequested} Shares</span></span>
                                                    <span className="bg-slate-100 px-3 py-1 rounded-lg">Net Share Exit Amount: <span className="text-slate-900">{currency}{req.netAmount.toLocaleString()}</span></span>
                                                </div>
                                                <div className="flex items-center gap-2 mt-2">
                                                <Clock size={12} className="text-warning" />
                                                <span className="text-xs font-bold text-warning uppercase tracking-tighter">Minimum Holding Period Ended: {format(new Date(req.lockExpiresAt), 'MMM dd, yyyy')}</span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-3">
                                            <button 
                                                onClick={() => handleProcessExit(req._id, 'rejected')}
                                                disabled={restricted || processingExit}
                                                className="px-6 py-4 rounded-2xl bg-surface border border-slate-200 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-rose-500 hover:border-rose-500/20 transition-all active:scale-95"
                                            >
                                                Deny Request
                                            </button>
                                            <button 
                                                onClick={() => handleProcessExit(req._id, 'approved')}
                                                disabled={restricted || processingExit}
                                                className="px-6 py-4 rounded-2xl bg-emerald-500 text-slate-950 text-[10px] font-black uppercase tracking-widest hover:bg-emerald-400 transition-all shadow-xl shadow-emerald-500/20 active:scale-95"
                                            >
                                                Approve Share Exit
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="py-20 text-center space-y-4">
                                <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-400">
                                    <ShieldCheck size={40} />
                                </div>
                                <p className="text-[10px] font-black text-slate-600 uppercase tracking-widest">No pending Share Exit Requests</p>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'withdrawals' && (
                    <div className="p-6">
                        {pendingWithdrawals?.length > 0 ? (
                            <div className="space-y-4">
                                {pendingWithdrawals.map((req: any) => (
                                    <div key={req._id} className="bg-surface border border-slate-200 rounded-2xl p-6 flex flex-col md:flex-row items-center justify-between gap-6 hover:border-emerald-500/20 transition-all group">
                                        <div className="flex items-center gap-6">
                                            <div className="w-16 h-16 rounded-3xl bg-emerald-500/5 border border-emerald-500/10 flex items-center justify-center text-emerald-500 shrink-0">
                                                <Banknote size={32} />
                                            </div>
                                            <div className="space-y-2">
                                                <h5 className="font-black text-slate-900 text-xl tracking-tighter">{req.userId?.name}</h5>
                                                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest bg-slate-100 px-4 py-1.5 rounded-lg inline-block">
                                                    Target: <span className="text-slate-900">{req.bankName}</span> • <span className="text-slate-900">{req.accountNumber}</span> 
                                                </p>
                                                <p className="text-xl font-black text-emerald-500 tracking-tighter uppercase mt-2">
                                                    {req.source === 'referral' ? 'Referral Commission Payout' : 'Dividend Payout'}: {currency}{req.netAmount.toLocaleString()} <span className="text-[10px] text-slate-600 font-bold ml-2">({req.source === 'referral' ? 'Referral Commission Payout Fee' : 'Dividend Payout Fee'}: {currency}{req.feeCharged})</span>
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-3">
                                            <button 
                                                onClick={() => handleProcessWithdrawal(req._id, 'rejected')}
                                                disabled={restricted || processingWithdrawal}
                                                className="px-6 py-4 rounded-2xl bg-surface border border-slate-200 text-[10px] font-black uppercase tracking-widest text-slate-500 hover:text-rose-500 hover:border-rose-500/20 transition-all active:scale-95"
                                            >
                                                Void Payout
                                            </button>
                                            <button 
                                                onClick={() => handleProcessWithdrawal(req._id, 'approved')}
                                                disabled={restricted || processingWithdrawal}
                                                className="px-6 py-4 rounded-2xl bg-emerald-500 text-slate-950 text-[10px] font-black uppercase tracking-widest hover:bg-emerald-400 transition-all shadow-xl shadow-emerald-500/20 active:scale-95"
                                            >
                                                Mark as Sent
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="py-20 text-center space-y-4">
                                <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-400">
                                    <Banknote size={40} />
                                </div>
                                <p className="text-[10px] font-black text-slate-600 uppercase tracking-widest">No pending Dividend or Referral Commission Payouts</p>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Info Message */}
            <div className="bg-surface border border-slate-200 rounded-2xl p-6 flex items-start gap-6 shadow-sm relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-[0.03] text-emerald-500 group-hover:scale-110 transition-transform duration-1000">
                    <ShieldCheck size={120} />
                </div>
                <div className="p-4 bg-emerald-500/10 rounded-2xl shrink-0 border border-emerald-500/20 shadow-inner">
                    <ShieldCheck className="text-emerald-500" size={24} />
                </div>
                <div className="space-y-3 relative z-10">
                    <h4 className="font-black text-slate-900 text-lg tracking-tight uppercase">SuperAdmin Governance Protocol</h4>
                    <p className="text-[11px] text-slate-500 font-bold leading-relaxed uppercase tracking-widest max-w-2xl">
                        Share Exit Requests and dividend or referral commission payouts require explicit verification. Manual dividend distributions should only be run in coordination with your monthly financial audit.
                        Ensure all bank transfers are confirmed before clicking "Mark as Sent".
                    </p>
                </div>
            </div>
        </div>
    );
};

export default AdminShareholdersPage;
