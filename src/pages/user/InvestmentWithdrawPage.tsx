import React, { useState } from 'react';
import { 
    ArrowLeft, 
    Building2, 
    CheckCircle2, 
    ShieldCheck,
    Lock,
    Plus,
    Info,
    AlertCircle
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useWalletStore } from '../../store/wallet/walletStore';
import { useInvestmentSummary, useRequestDividendWithdrawal } from '../../hooks/useInvestment';
import { toast } from 'react-hot-toast';
import SecurePinModal from '../../components/modals/SecurePinModal';

import { useFinancialRestriction } from '../../store/financialPolicy';
import { isFinancialRestriction } from '../../utils/requestErrors';

const InvestmentWithdrawPage: React.FC = () => {
    const restricted = useFinancialRestriction();
    const navigate = useNavigate();
    const [step, setStep] = useState(1);
    const [amount, setAmount] = useState('');
    const [source, setSource] = useState<'dividend' | 'referral'>('dividend');
    const [selectedBank, setSelectedBank] = useState<string | null>(null);
    const [isPinModalOpen, setIsPinModalOpen] = useState(false);
    const [withdrawalRes, setWithdrawalRes] = useState<any>(null);

    const { data: summary, isLoading: summaryLoading } = useInvestmentSummary();
    const { mutate: withdraw, isPending: submitting } = useRequestDividendWithdrawal();
    const { currency, linkedAccounts, fetchLinkedAccounts } = useWalletStore();

    React.useEffect(() => {
        fetchLinkedAccounts();
    }, []);

    const handleWithdraw = (pin: string) => {
        const bank = linkedAccounts.find(a => a._id === selectedBank);
        if (!bank) return toast.error('Please select a bank');

        const payload = {
            amount: Number(amount),
            bankName: bank.bankName,
            accountNumber: bank.accountNumber,
            accountName: bank.accountName,
            source,
            pin
        };

        withdraw(payload, {
            onSuccess: (res) => {
                setWithdrawalRes(res.data.data);
                setStep(3);
                setIsPinModalOpen(false);
            },
            onError: (err: any) => {
                if (!isFinancialRestriction(err)) toast.error(err.response?.data?.message || 'Payout request failed');
                setIsPinModalOpen(false);
            }
        });
    };

    if (summaryLoading) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500"></div>
            </div>
        );
    }

    const balance = source === 'referral' ? (summary?.referralBalance || 0) : (summary?.dividendBalance || 0);
    const feePercent = summary?.settings?.dividendWithdrawalFee || 0;
    const fee = Number(amount) * (feePercent / 100);
    const netAmount = Number(amount) - fee;
    const payoutName = source === 'referral' ? 'Referral Commission Payout' : 'Dividend Payout';
    const sourceBalanceName = source === 'referral' ? 'Referral Commission Balance' : 'Dividend Balance';

    return (
        <div className="max-w-4xl mx-auto p-4 sm:p-6 lg:p-6 space-y-6 animate-in slide-in-from-bottom-8 duration-700">
            {/* Header */}
            <div className="flex items-center gap-6">
                <button onClick={() => navigate(-1)} className="p-4 bg-surface border border-slate-100 rounded-2xl hover:bg-slate-50 transition-colors shadow-sm">
                    <ArrowLeft size={20} className="text-slate-900" />
                </button>
                <div>
                    <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{payoutName}</h1>
                    <p className="text-slate-500 font-medium text-sm">Request a bank payout from your {sourceBalanceName}.</p>
                </div>
            </div>

            {step === 1 && (
                <div className="space-y-6">
                    {/* Balance Preview */}
                    <div className="flex flex-col sm:flex-row items-center gap-6 justify-center">
                        <div className="flex items-center gap-2 p-1.5 bg-slate-50 rounded-2xl border border-slate-100">
                            <button 
                                onClick={() => { setSource('dividend'); setAmount(''); }}
                                className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${source === 'dividend' ? 'bg-brand-emerald text-white' : 'text-slate-400 hover:text-slate-900'}`}
                            >
                                Dividends
                            </button>
                            <button 
                                onClick={() => { setSource('referral'); setAmount(''); }}
                                className={`px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${source === 'referral' ? 'bg-amber-500 text-white' : 'text-slate-400 hover:text-slate-900'}`}
                            >
                                Referral Commissions
                            </button>
                        </div>
                        <div className="bg-surface rounded-2xl px-6 py-3 border border-slate-100 text-center shadow-sm">
                            <p className={`text-[10px] font-bold uppercase tracking-[0.3em] ${source === 'referral' ? 'text-amber-500' : 'text-emerald-500'}`}>{sourceBalanceName}</p>
                            <h2 className="text-4xl font-black tracking-tighter text-slate-900">{currency} {balance.toLocaleString()}</h2>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-6">
                            <div className="flex items-center justify-between px-1">
                                <label className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-400 ml-2">Payout Amount ({currency})</label>
                                <button 
                                    onClick={() => setAmount(balance.toString())}
                                    className="text-[10px] font-black text-emerald-500 uppercase tracking-widest hover:text-emerald-600 transition-colors"
                                >
                                    [ Use Full Balance ]
                                </button>
                            </div>
                            <div className="relative group">
                                <input 
                                    type="number" 
                                    placeholder="0.00"
                                    value={amount}
                                    onChange={(e) => setAmount(e.target.value)}
                                    className="w-full bg-surface border-2 border-slate-100 rounded-2xl p-6 text-3xl font-black text-slate-900 focus:border-emerald-500 outline-none transition-all placeholder:text-slate-100"
                                />
                                {Number(amount) > 0 && (
                                        <div className="absolute right-6 top-1/2 -translate-y-1/2 text-right">
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Fee ({feePercent}%)</p>
                                            <p className="text-sm font-black text-red-500">-{currency}{fee.toLocaleString()}</p>
                                        </div>
                                    )}
                                </div>

                            {Number(amount) > 0 && (
                                <div className="bg-emerald-50 rounded-2xl p-6 border border-emerald-100/50 flex justify-between items-center animate-in fade-in zoom-in duration-300">
                                    <div className="space-y-1">
                                        <p className="text-xs font-black text-success uppercase tracking-widest">Estimated Payout</p>
                                        <p className="text-2xl font-black text-emerald-600">{currency}{netAmount.toLocaleString()}</p>
                                    </div>
                                    <ShieldCheck className="text-emerald-300" size={32} />
                                </div>
                            )}

                            <div className="flex items-start gap-3 p-4 bg-slate-50 rounded-xl">
                                <Info size={16} className="text-slate-400 shrink-0 mt-0.5" />
                                <p className="text-[10px] leading-relaxed text-slate-400 font-medium italic">
                                    Dividend and referral commission payouts are subject to manual review. Processing times may vary.
                                </p>
                            </div>
                        </div>

                        <div className="space-y-6">
                            <div className="flex items-center justify-between px-2">
                                <h3 className="font-black text-slate-900 uppercase tracking-widest text-xs">Destination Bank</h3>
                                <button onClick={() => navigate('/app/wallet/linked-accounts')} className="text-emerald-500 font-bold text-[10px] uppercase tracking-widest flex items-center gap-2 hover:text-emerald-600 transition-colors">
                                    <Plus size={14} />
                                    <span>Add Bank</span>
                                </button>
                            </div>

                            <div className="grid grid-cols-1 gap-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                                {linkedAccounts.length > 0 ? (
                                    linkedAccounts.map((acc) => (
                                        <button 
                                            key={acc._id}
                                            onClick={() => setSelectedBank(acc._id)}
                                            className={`flex items-center justify-between p-5 rounded-2xl border-2 transition-all group group relative transition-all duration-300 ${selectedBank === acc._id ? 'border-emerald-500 bg-emerald-50/50 scale-[1.02] shadow-lg shadow-emerald-500/5' : 'border-slate-50 bg-surface hover:border-slate-200'}`}
                                        >
                                            <div className="flex items-center gap-4">
                                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors ${selectedBank === acc._id ? 'bg-emerald-500 text-white' : 'bg-slate-50 text-slate-400'}`}>
                                                    <Building2 size={24} />
                                                </div>
                                                <div className="text-left">
                                                    <p className="font-black text-slate-900 text-sm">{acc.bankName}</p>
                                                    <p className="text-[10px] text-slate-400 font-bold tracking-widest uppercase">{acc.accountName} • {acc.accountNumber.replace(/.(?=.{4})/g, '*')}</p>
                                                </div>
                                            </div>
                                            {selectedBank === acc._id && <CheckCircle2 className="text-emerald-500" size={20} />}
                                        </button>
                                    ))
                                ) : (
                                    <button 
                                        onClick={() => navigate('/app/wallet/linked-accounts')}
                                        className="w-full py-12 border-2 border-dashed border-slate-200 rounded-[2rem] flex flex-col items-center gap-3 hover:bg-slate-50 transition-all text-slate-400 group"
                                    >
                                        <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center group-hover:scale-110 transition-transform">
                                            <Plus size={32} />
                                        </div>
                                        <span className="font-black text-[10px] uppercase tracking-widest">Link a Bank Account</span>
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    <button 
                        disabled={restricted || !amount || !selectedBank || Number(amount) <= 0 || Number(amount) > balance}
                        onClick={() => setIsPinModalOpen(true)}
                        className={`w-full text-white py-6 rounded-[1.5rem] font-black uppercase tracking-widest text-xs transition-all shadow-btn disabled:opacity-20 disabled:pointer-events-none active:scale-[0.98] ${source === 'referral' ? 'bg-amber-600 hover:bg-amber-500 shadow-amber-200' : 'bg-brand-emerald hover:bg-brand-emerald-600'}`}
                    >
                        {Number(amount) > balance ? `Insufficient ${sourceBalanceName}` : `Confirm ${payoutName}`}
                    </button>
                </div>
            )}

            {step === 3 && (
                <div className="max-w-md mx-auto bg-surface border border-slate-100 rounded-3xl p-6 space-y-6 shadow-2xl text-center animate-in zoom-in duration-500">
                    <div className="w-24 h-24 bg-emerald-50 rounded-full flex items-center justify-center text-emerald-500 mx-auto ring-8 ring-emerald-50/50">
                        <CheckCircle2 size={48} />
                    </div>
                    
                    <div className="space-y-2">
                        <h2 className="text-2xl font-black text-slate-900 tracking-tight">Request Submitted</h2>
                        <p className="text-slate-500 font-medium text-sm">Your {payoutName.toLowerCase()} of {currency}{Number(amount).toLocaleString()} is being reviewed. You'll be notified once approved.</p>
                    </div>

                    <div className="bg-slate-50 p-6 rounded-[2rem] space-y-4">
                        <div className="flex justify-between text-[10px] font-black text-slate-400 uppercase tracking-widest">
                            <span>Status</span>
                            <span className="text-emerald-600">PENDING REVIEW</span>
                        </div>
                        <div className="flex justify-between text-[10px] font-black text-slate-400 uppercase tracking-widest border-t border-slate-100 pt-4">
                            <span>Reference</span>
                            <span className="text-slate-900">{withdrawalRes?.refId || 'N/A'}</span>
                        </div>
                    </div>

                    <button 
                        onClick={() => navigate('/app/investments')}
                        className="w-full bg-brand-emerald text-white py-5 rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-brand-emerald-600 transition-all shadow-btn active:scale-95"
                    >
                        Back to My Zantara Shares
                    </button>
                </div>
            )}

            <SecurePinModal 
                isOpen={isPinModalOpen} 
                onClose={() => setIsPinModalOpen(false)} 
                onConfirm={handleWithdraw}
                loading={submitting}
                title={`${payoutName} Authorization`}
            />
        </div>
    );
};

export default InvestmentWithdrawPage;
