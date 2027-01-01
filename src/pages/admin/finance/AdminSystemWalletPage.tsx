import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { reportDiagnosticFailure } from '../../../utils/diagnosticToast';
import { CreditCard, ExternalLink, RefreshCcw, Wallet, Zap } from 'lucide-react';
import { getBusinessWallet } from '../../../services/admin/adminBusinessService';
import { displayDate, passiveState } from '../../../utils/integrationStatus';

interface Snapshot {
    platformBalance: number;
    reservedPayouts: number;
    operatingBuffer: number;
    gatewayBalance: number | null;
    gatewayStatus: string;
    apiVendorBalance: number | null;
    apiVendorStatus: string;
    lastBalanceCheck: string | null;
}

const money = (n: number | null) => typeof n === 'number' && Number.isFinite(n)
    ? `₦${n.toLocaleString('en-NG', { minimumFractionDigits: 2 })}` : 'Unavailable';

export default function AdminSystemWalletPage() {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(false);
    const [data, setData] = useState<Snapshot | null>(null);

    // /business/wallet performs external balance requests. Never prefetch it.
    const fetchWalletData = async () => {
        const id = toast.loading('Checking balances…', { id: 'system-balances' });
        setLoading(true);
        setError(false);
        setData(null);
        try {
            const response = await getBusinessWallet();
            if (response?.success !== true || !Number.isFinite(response.data?.platformBalance)
                || !Number.isFinite(response.data.reservedPayouts)) throw new Error();
            setData(response.data);
            const snapshot: Snapshot = response.data;
            if (snapshot.gatewayStatus === 'online' && snapshot.apiVendorStatus === 'online'
                && Number.isFinite(snapshot.gatewayBalance) && Number.isFinite(snapshot.apiVendorBalance) && displayDate(snapshot.lastBalanceCheck)) {
                toast.success('Gateway and provider balances verified.', { id });
            } else toast('Some balances could not be verified. Review the snapshot.', { id, icon: '⚠️' });
        } catch (error) {
            reportDiagnosticFailure(id, error, 'Wallet snapshot unavailable.');
            setError(true);
        } finally {
            setLoading(false);
        }
    };

    const gateway = data?.gatewayStatus === 'online' ? data.gatewayBalance : null;
    const checked = displayDate(data?.lastBalanceCheck);
    const vendor = checked && data && ['online', 'stale'].includes(data.apiVendorStatus) ? data.apiVendorBalance : null;
    const total = data?.apiVendorStatus === 'online' && typeof vendor === 'number' && typeof gateway === 'number'
        ? vendor + gateway : null;
    const ratio = data && data.platformBalance > 0 && total !== null ? total / data.platformBalance : null;
    const card = 'bg-surface border border-slate-100 p-6 rounded-3xl shadow-sm space-y-4';
    return <section className="space-y-5 pb-20">
        <div className="flex flex-wrap justify-between gap-4">
            <div>
                <h1 className="text-3xl font-black text-heading tracking-tighter">System Liquidity</h1>
                <p className="text-muted text-sm mt-2">Checking balances contacts Paystack and one active provider.</p>
            </div>
            <button disabled={loading} onClick={fetchWalletData} className="flex items-center gap-3 px-6 py-3 rounded-2xl bg-slate-100 text-body font-bold text-xs">
                <RefreshCcw size={16} /> {loading ? 'Checking…' : 'Check balances'}
            </button>
        </div>
        {error && <p role="alert" className="text-danger">Wallet snapshot unavailable.</p>}
        {data && <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <article className={card}>
                    <CreditCard className="text-info" />
                    <h2 className="text-lg font-bold">Paystack balance</h2>
                    <p className="text-2xl font-black text-heading">{money(gateway)}</p>
                    <p>{gateway != null ? 'Verified on request' : passiveState(data.gatewayStatus)}</p>
                </article>
                <article className={card}>
                    <Zap className="text-success" />
                    <h2 className="text-lg font-bold">Active provider balance</h2>
                    <p className="text-2xl font-black text-heading">{money(vendor)}</p>
                    <p>{vendor != null && data.apiVendorStatus === 'online' ? 'Verified on request' : passiveState(data.apiVendorStatus)}</p>
                    <p className="text-muted text-xs">Last successful check: {checked || 'None recorded'}</p>
                </article>
                <article className={card}>
                    <Wallet className="text-muted" />
                    <h2 className="text-lg font-bold">User wallets</h2>
                    <p className="text-2xl font-black text-heading">{money(data.platformBalance)}</p>
                    <p>Reserved: {money(data.reservedPayouts)}</p>
                    <p>Active float: {money(data.platformBalance - data.reservedPayouts)}</p>
                </article>
            </div>
            <div className="grid lg:grid-cols-4 gap-8">
                <article className={`${card} lg:col-span-3`}>
                    <h2 className="font-bold text-lg">Snapshot coverage: {ratio == null ? 'Unverified' : `${(100 * ratio).toFixed(1)}%`}</h2>
                    {ratio != null && <progress className="w-full accent-emerald-700" max={1} value={Math.max(0, Math.min(1, ratio))} aria-label="Snapshot coverage" />}
                    <p>Checked assets: {money(total)} · Operating buffer: {money(data.operatingBuffer)}</p>
                    <p className="text-sm text-muted">Coverage compares these two balances with user wallets. Both checks must succeed.</p>
                </article>
                <a href="https://dashboard.paystack.com" target="_blank" rel="noreferrer" className={`${card} text-info`}>Paystack Console <ExternalLink size={16} /></a>
            </div>
        </>}
    </section>;
}
