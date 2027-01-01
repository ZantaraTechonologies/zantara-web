import { useSystemStatus } from '../../hooks/admin/useSystemStatus';
import { displayDate, passiveState } from '../../utils/integrationStatus';

export function StatusPage() {
    const { data, isError, isFetching, refetch } = useSystemStatus(true);
    return (
        <section className="space-y-4 p-5">
            <h1 className="text-xl font-semibold">System Status</h1>
            <p className="text-muted">Passive snapshot · {displayDate(data?.status.timestamp) || 'Time unavailable'}. No external tests performed.</p>
            <button className="rounded-xl px-4 py-2 bg-brand-emerald text-white" disabled={isFetching} onClick={() => refetch()}>
                {isFetching ? 'Loading…' : 'Refresh snapshot'}
            </button>
            {isError ? <p role="alert" className="text-danger">Status unavailable. Check your connection and access.</p> : data && (
                <dl className="grid gap-4 sm:grid-cols-2">
                    {[
                        ['Server', 'server'], ['Database', 'database'], ['VTPass', 'vtpass'],
                        ['Paystack', 'paystack'], ['Financial operations', 'financialOperations'],
                    ].map(([label, key]) => {
                        const checked = displayDate(data.details[`${key}CheckedAt`]);
                        return <div key={key} className="bg-surface border border-slate-200 rounded-2xl p-4 shadow-sm">
                            <dt className="font-bold text-heading">{label}</dt>
                            <dd>{passiveState(data.status[key])}</dd>
                            {checked && <dd className="text-muted text-xs">Last recorded check: {checked}</dd>}
                        </div>;
                    })}
                </dl>
            )}
        </section>
    );
}
