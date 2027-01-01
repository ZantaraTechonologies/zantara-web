import React, { useState, useEffect, useMemo, useRef } from "react";
import PurchaseLayout from "../../layouts/user/PurchaseLayout";
import { Row, Input, SubmitButton } from "../../components/buy/Buy";
import * as vtuService from "../../services/vtu/vtuService";
import { useWalletStore } from "../../store/wallet/walletStore";
import { useAuthStore } from "../../store/auth/authStore";
import { useNavigate } from "react-router-dom";
import SecurePinModal from "../../components/modals/SecurePinModal";
import { useFinancialRestriction } from '../../store/financialPolicy';
import { isFinancialRestriction } from '../../utils/requestErrors';
import { toast } from "react-hot-toast";
import { Wifi, Phone, AlertCircle, Info, TriangleAlert } from "lucide-react";
import { ServiceSkeleton } from "../../components/feedback/Skeletons";
import apiClient from "../../services/api/apiClient";
import { detectNetwork, normalizeNigerianPhoneForForm } from "../../utils/phoneValidation";
import { createOwnedRouteState, getSessionIdentity } from "../../utils/sessionRouteState";
import { getVtuPurchasePresentation } from "../../utils/vtuPurchaseOutcome";
import mtnLogo from "../../assets/mtn.webp";
import airtelLogo from "../../assets/airtel.webp";
import gloLogo from "../../assets/glo.webp";
import mobile9Logo from "../../assets/9mobile.webp";

const NETWORK_ASSETS: Record<string, string> = {
    mtn: mtnLogo,
    airtel: airtelLogo,
    glo: gloLogo,
    '9mobile': mobile9Logo,
    etisalat: mobile9Logo,
};

const getNetworkAsset = (slug: string) => {
    const key = Object.keys(NETWORK_ASSETS).find(k => (slug || '').toLowerCase().includes(k));
    return key ? NETWORK_ASSETS[key] : null;
};

const PLAN_CATEGORIES = ["All", "Daily", "Weekly", "Monthly", "SME"] as const;

function categorizePlan(name: string): string {
    const n = name.toLowerCase();
    if (n.includes("sme") || n.includes("corporate") || n.includes("gifting")) return "SME";
    if (n.includes("daily") || n.includes("1 day") || n.includes("night") || n.includes("24 hrs") || n.includes("hrs")) return "Daily";
    if (n.includes("weekly") || n.includes("7 day") || n.includes("week") || n.includes("2 days") || n.includes("3 days") || n.includes("5 days")) return "Weekly";
    if (n.includes("monthly") || n.includes("30 day") || n.includes("month")) return "Monthly";
    return "Monthly"; 
}

const sortNetworks = (networks: any[]) => {
    const order = ['mtn', 'airtel', 'glo', '9mobile', 'etisalat'];
    return [...networks].sort((a, b) => {
        const slugA = (a.slug || a.name || '').toLowerCase();
        const slugB = (b.slug || b.name || '').toLowerCase();
        
        let indexA = order.findIndex(net => slugA.includes(net));
        let indexB = order.findIndex(net => slugB.includes(net));
        
        if (indexA === 4) indexA = 3; // Treat etisalat as 9mobile
        if (indexB === 4) indexB = 3;
        
        if (indexA === -1) indexA = 999;
        if (indexB === -1) indexB = 999;
        
        return indexA - indexB;
    });
};

const UserBuyDataPage: React.FC = () => {
    const { balance, currency, fetchBalance } = useWalletStore();
    const { user } = useAuthStore();
    const navigate = useNavigate();

    // BATCH 3.2: Identity-Driven Logic (Kept)
    const [identities, setIdentities] = useState<any[]>([]);
    const [selectedIdentity, setSelectedIdentity] = useState<any | null>(null);
    const [identitiesLoading, setIdentitiesLoading] = useState(true);

    const [phone, setPhone] = useState("");
    const phoneEditedRef = useRef(false);
    const [plans, setPlans] = useState<any[]>([]);
    const [planId, setPlanId] = useState("");
    const [fetchingPlans, setFetchingPlans] = useState(false);
    const [purchasePlan, setPurchasePlan] = useState<any>(null);
    const [activeTab, setActiveTab] = useState<string>("All");
    const restricted = useFinancialRestriction();
    const [showPinModal, setShowPinModal] = useState(false);
    const [pinError, setPinError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const [previewPricing, setPreviewPricing] = useState<any>(null);
    const [previewLoading, setPreviewLoading] = useState(false);
    const [previewError, setPreviewError] = useState(false);

    useEffect(() => {
        const loadIdentities = async () => {
            setIdentitiesLoading(true);
            try {
                const res = await apiClient.get('/services/identities?category=data');
                let list = res.data.data || [];
                list = sortNetworks(list);
                setIdentities(list);
                if (list.length > 0) {
                    setSelectedIdentity(list[0]);
                }
            } catch (err) {
                toast.error("Failed to load providers");
            } finally {
                setIdentitiesLoading(false);
            }
        };
        loadIdentities();
    }, []);

    useEffect(() => {
        if (!selectedIdentity) return;
        const loadPlans = async () => {
            setFetchingPlans(true);
            setPlanId("");
            try {
                const res = await vtuService.fetchDataPlans(selectedIdentity.slug);
                const fetchedPlans = res.data?.variations || (Array.isArray(res.data) ? res.data : []);
                setPlans(fetchedPlans);
            } catch (err) {
                toast.error("Could not load plans.");
            } finally {
                setFetchingPlans(false);
            }
        };
        loadPlans();
    }, [selectedIdentity]);

    const registeredPhone = normalizeNigerianPhoneForForm(user?.phone || user?.phoneNumber);

    useEffect(() => {
        if (!phoneEditedRef.current && !phone && registeredPhone) setPhone(registeredPhone);
    }, [phone, registeredPhone]);

    const handlePhoneChange = (val: string) => {
        phoneEditedRef.current = true;
        setFormError(null);
        const cleanVal = val.replace(/\D/g, '').slice(0, 11);
        setPhone(cleanVal);
    };

    const filteredPlans = useMemo(() => {
        if (activeTab === "All") return plans;
        return plans.filter(p => categorizePlan(p.name || "") === activeTab);
    }, [plans, activeTab]);

    const currentPlan = useMemo(() => {
        const p = plans.find(p => p.variation_code === planId);
        if (p) setPurchasePlan(p);
        return p;
    }, [plans, planId]);
    
    const originalAmount = Number(currentPlan?.variation_amount || 0);
    const finalAmount = previewPricing?.data?.salePrice || 0;
    const insufficient = finalAmount > balance && originalAmount > 0;

    useEffect(() => {
        if (currentPlan && currentPlan.variation_code) {
            const fetchPreview = async () => {
                setPreviewLoading(true);
                setPreviewPricing(null);
                setPreviewError(false);
                try {
                    const amount = Number(currentPlan.variation_amount) || 0;
                    const res = await vtuService.previewPrice(undefined, amount, currentPlan.variation_code);
                    if (res && res.success) {
                        setPreviewPricing(res);
                    } else {
                        setPreviewError(true);
                    }
                } catch (e) {
                    setPreviewError(true);
                } finally {
                    setPreviewLoading(false);
                }
            };
            fetchPreview();
        } else {
            setPreviewPricing(null);
            setPreviewError(false);
        }
    }, [currentPlan]);

    const detectedNetwork = detectNetwork(phone);
    const isMismatch = detectedNetwork && selectedIdentity && !selectedIdentity.name.toLowerCase().includes(detectedNetwork.toLowerCase());
    const [showMismatch, setShowMismatch] = useState(false);

    const handleInitiate = (e: React.FormEvent) => {
        e.preventDefault();
        if (!phone || phone.length < 11) {
            toast.error("Enter a valid phone number");
            return;
        }
        if (!planId) {
            toast.error("Please select a data plan");
            return;
        }
        if (insufficient) {
            toast.error("Insufficient wallet balance");
            return;
        }

        if (isMismatch) {
            setShowMismatch(true);
            return;
        }

        setShowPinModal(true);
    };

    const handleConfirmMismatch = () => {
        setShowMismatch(false);
        setShowPinModal(true);
    };

    const handleConfirm = async (pin: string) => {
        if (loading) return;
        setLoading(true);
        setPinError(null);
        try {
            const res = await vtuService.buyData({ 
                serviceID: selectedIdentity.slug, 
                variation_code: purchasePlan.variation_code, 
                amount: Number(purchasePlan.variation_amount), 
                phone, 
                pin, 
                expectedPrice: finalAmount 
            });
            const result = getVtuPurchasePresentation(res, 'Data purchase successful.', 'Purchase failed.');
            if (result.status === 'failed') {
                setPinError(result.message);
                toast.error(result.message);
                return;
            }
            if (result.status === 'pending') void fetchBalance();
            else await fetchBalance();
            setShowPinModal(false);
            navigate('/app/services/status', { 
                state: createOwnedRouteState(getSessionIdentity(user), {
                    status: result.status,
                    message: result.message,
                    transaction: { 
                        service: `${selectedIdentity?.name || 'Data'}`, 
                        amount: Number(purchasePlan.variation_amount), 
                        target: phone, 
                        reference: result.reference,
                        timestamp: new Date().toLocaleTimeString() 
                    } 
                })
            });
        } catch (err: any) {
            if (isFinancialRestriction(err)) return setShowPinModal(false);
            const isTimeout = err.code === 'ECONNABORTED' || (err.message && err.message.toLowerCase().includes('timeout'));
            if (isTimeout) {
                setShowPinModal(false);
                navigate('/app/services/status', { 
                    state: createOwnedRouteState(getSessionIdentity(user), {
                        status: 'timeout', 
                        message: 'This transaction is taking longer than expected. We are still processing it.', 
                        transaction: { 
                            service: `${selectedIdentity?.name || 'Data'}`, 
                            amount: Number(purchasePlan.variation_amount), 
                            target: phone, 
                            reference: 'PENDING_VERIFICATION', 
                            timestamp: new Date().toLocaleTimeString() 
                        } 
                    })
                });
                return;
            }
            setPinError(err.response?.data?.message || "Purchase failed.");
            toast.error(err.response?.data?.message || "Purchase failed.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <PurchaseLayout title="Buy Data" subtitle="Secure high-speed bandwidth delivered instantly.">
            <form onSubmit={handleInitiate}>
                <div className="flex flex-col lg:flex-row gap-8">
                    {/* LEFT */}
                    <div className="flex-1 space-y-6">
                        {formError && (
                            <div className="bg-red-50 border border-red-100 p-4 rounded-2xl flex items-start gap-3 text-red-700">
                                <AlertCircle size={20} className="shrink-0 mt-0.5" />
                                <div>
                                    <p className="text-sm font-bold">Transaction Error</p>
                                    <p className="text-xs font-medium opacity-90">{formError}</p>
                                </div>
                            </div>
                        )}

                        {/* Network Icons (Initial Styling Reinstated) */}
                        <div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Network Provider</p>
                            <div className="flex gap-3 flex-wrap">
                                {identitiesLoading ? (
                                    <div className="flex gap-3">
                                        {Array(4).fill(0).map((_, i) => <div key={i} className="w-24 h-24 bg-slate-100 rounded-2xl animate-pulse" />)}
                                    </div>
                                ) : identities.map(net => (
                                    <button key={net._id} type="button" onClick={() => setSelectedIdentity(net)}
                                        className={`relative overflow-hidden flex flex-col items-center justify-center gap-2 p-3 w-24 h-24 rounded-2xl font-bold text-sm transition-all border-2 ${
                                            selectedIdentity?._id === net._id
                                                ? 'bg-emerald-50 border-emerald-500 shadow-lg scale-105 text-emerald-900'
                                                : 'bg-surface text-slate-600 border-slate-100 hover:border-slate-200 hover:bg-slate-50'
                                        }`}>
                                        {getNetworkAsset(net.slug) ? (
                                            <img src={getNetworkAsset(net.slug) as string} alt={net.name} className="w-10 h-10 object-contain rounded-full bg-surface shadow-sm" />
                                        ) : net.brandId?.logoUrl ? (
                                            <img src={net.brandId.logoUrl} alt={net.name} className="w-10 h-10 object-contain rounded-full bg-surface shadow-sm" />
                                        ) : (
                                            <div className={`w-10 h-10 rounded-full flex items-center justify-center font-black text-lg ${selectedIdentity?._id === net._id ? 'bg-emerald-200 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>
                                                {net.name.substring(0, 2).toUpperCase()}
                                            </div>
                                        )}
                                        <span className="text-[11px] text-center leading-tight truncate w-full">{net.name}</span>
                                        {selectedIdentity?._id === net._id && (
                                            <div className="absolute top-2 right-2 w-2 h-2 bg-emerald-500 rounded-full shadow-sm shadow-emerald-500/50 animate-pulse"></div>
                                        )}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Phone */}
                        <Row label="Mobile Number">
                            <div className="space-y-2">
                                <div className="relative">
                                    <Phone size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <Input placeholder="08012345678" value={phone}
                                        onChange={(e: any) => handlePhoneChange(e.target.value)}
                                        className="pl-12" required maxLength={11} type="tel" />
                                </div>
                                {isMismatch && (
                                    <p className="text-xs text-amber-600 font-bold flex items-center gap-1.5 mt-2 bg-amber-50 p-2 rounded-lg border border-amber-200">
                                        <TriangleAlert size={14} />
                                        Looks like an {detectedNetwork} number.
                                    </p>
                                )}
                                {registeredPhone && !isMismatch && (
                                    <button type="button" onClick={() => setPhone(registeredPhone)}
                                        className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest hover:text-emerald-700 flex items-center gap-1.5 mt-2">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse inline-block"></span>
                                        Use my registered number
                                    </button>
                                )}
                            </div>
                        </Row>

                        {/* Plan Selection */}
                        <div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Data Plan</p>
                            {fetchingPlans ? (
                                <div className="h-10 bg-slate-100 rounded-xl animate-pulse" />
                            ) : (
                                <>
                                    <div className="flex gap-2 mb-3 flex-wrap">
                                        {PLAN_CATEGORIES.map(tab => (
                                            <button key={tab} type="button" onClick={() => { setActiveTab(tab); setPlanId(""); }}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                                    activeTab === tab
                                                        ? 'bg-brand-emerald text-white shadow-sm'
                                                        : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                                                }`}>
                                                {tab}
                                            </button>
                                        ))}
                                    </div>

                                    {filteredPlans.length === 0 ? (
                                        <p className="text-xs text-slate-400 font-medium py-4 text-center border border-dashed border-slate-200 rounded-xl">
                                            No {activeTab} plans available
                                        </p>
                                    ) : (
                                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1 custom-scrollbar">
                                            {filteredPlans.map((plan: any) => (
                                                <button key={plan.variation_code} type="button"
                                                    onClick={() => plan.variation_amount > 0 && setPlanId(plan.variation_code)}
                                                    disabled={plan.variation_amount <= 0}
                                                    className={`text-left p-3 rounded-xl border-2 transition-all text-xs ${
                                                        plan.variation_amount <= 0
                                                            ? 'border-slate-100 bg-slate-50 opacity-60 cursor-not-allowed'
                                                            : planId === plan.variation_code
                                                                ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                                                                : 'border-slate-100 bg-slate-50 text-slate-700 hover:border-slate-200'
                                                    }`}>
                                                    <p className="font-bold leading-tight line-clamp-2">{plan.name}</p>
                                                    <p className="font-extrabold text-sm mt-1">
                                                        {plan.variation_amount > 0 
                                                            ? `${currency}${Number(plan.variation_amount).toLocaleString()}`
                                                            : 'Pricing Pending'
                                                        }
                                                    </p>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </>
                            )}
                        </div>

                        <div className="p-4 bg-slate-50 rounded-2xl flex gap-3 items-start border border-slate-100">
                            <Info size={16} className="text-slate-400 shrink-0 mt-0.5" />
                            <p className="text-[10px] text-slate-400 font-medium leading-relaxed">
                                Data delivered within 60 seconds. Ensure the recipient number is correct — purchases are irreversible.
                            </p>
                        </div>
                    </div>

                    {/* RIGHT: Summary */}
                    <div className="lg:w-72 space-y-4">
                        <div className="bg-slate-50 border border-slate-100 rounded-2xl p-6 space-y-4 sticky top-4">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Order Summary</p>

                            <div className="bg-surface border border-slate-100 p-4 rounded-xl flex items-center justify-center font-bold text-slate-900">
                                {selectedIdentity?.name || '—'}
                            </div>

                            <div className="space-y-2 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Recipient</span>
                                    <span className="font-bold text-slate-900 font-mono">{phone || '—'}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Plan</span>
                                    <span className="font-bold text-slate-900 text-right max-w-[120px] leading-tight">{currentPlan?.name || '—'}</span>
                                </div>
                                {previewPricing?.data?.savings > 0 && (
                                    <div className="flex justify-between">
                                        <span className="text-slate-500">Discount</span>
                                        <span className="font-bold text-emerald-600">-{currency}{previewPricing.data.savings.toLocaleString()}</span>
                                    </div>
                                )}
                                
                                <div className="border-t border-slate-200 pt-2 flex justify-between items-center">
                                    <span className="font-bold text-slate-700">Total</span>
                                    <div className="text-right">
                                        {previewLoading ? (
                                             <div className="w-16 h-5 bg-slate-200 animate-pulse rounded"></div>
                                        ) : previewError ? (
                                             <span className="text-xs text-red-500 font-bold">Unavailable</span>
                                        ) : (
                                            <span className="font-extrabold text-slate-900">{currency}{finalAmount.toLocaleString()}</span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="border-t border-slate-100 pt-3 space-y-1">
                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Wallet Balance</p>
                                <p className={`text-base font-extrabold ${insufficient ? 'text-red-500' : 'text-slate-900'}`}>
                                    {currency}{balance.toLocaleString()}
                                </p>
                            </div>

                            <SubmitButton loading={loading} disabled={restricted || loading || insufficient || fetchingPlans || !planId || !phone || previewLoading || previewError}>
                                Pay {finalAmount > 0 ? `${currency}${finalAmount.toLocaleString()}` : ''}
                            </SubmitButton>
                        </div>
                    </div>
                </div>
            </form>

            {showMismatch && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 animate-in fade-in">
                    <div className="bg-surface rounded-3xl w-full max-w-md p-6 space-y-6 shadow-2xl animate-in zoom-in-95">
                        <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <TriangleAlert size={32} className="text-amber-500" />
                        </div>
                        <div className="text-center space-y-2">
                            <h3 className="text-xl font-bold text-slate-900">Network Mismatch</h3>
                            <p className="text-slate-500 text-sm leading-relaxed">
                                This number <span className="font-bold text-slate-700">{phone}</span> appears to belong to <span className="font-bold text-amber-600">{detectedNetwork}</span>, but you selected <span className="font-bold text-slate-900">{selectedIdentity?.name}</span>.
                            </p>
                            <p className="text-xs text-slate-400 font-medium">Do you want to continue with this purchase?</p>
                        </div>
                        <div className="flex gap-3">
                            <button 
                                type="button"
                                onClick={() => setShowMismatch(false)}
                                className="flex-1 py-3 px-4 bg-slate-100 text-slate-700 rounded-xl font-bold text-sm hover:bg-slate-200 transition-colors"
                            >
                                Cancel
                            </button>
                            <button 
                                type="button"
                                onClick={handleConfirmMismatch}
                                className="flex-1 py-3 px-4 bg-amber-500 text-white rounded-xl font-bold text-sm hover:bg-amber-600 transition-colors shadow-lg shadow-amber-500/20"
                            >
                                Yes, Continue
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <SecurePinModal
                isOpen={showPinModal}
                onClose={() => { setShowPinModal(false); setPinError(null); }}
                onConfirm={handleConfirm}
                loading={loading}
                error={pinError}
                title={`Verify ${selectedIdentity?.name} Data`}
            />
        </PurchaseLayout>
    );
};

export default UserBuyDataPage;
