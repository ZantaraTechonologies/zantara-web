import { useEffect, useLayoutEffect } from 'react';
import { CircleAlert, CircleCheck, Info, Loader2, TriangleAlert, X } from 'lucide-react';
import { Toaster, resolveValue, toast, useToasterStore } from 'react-hot-toast';
import { restrictionMessage } from '../../utils/requestErrors';
import { useFinancialRestriction } from '../../store/financialPolicy';

const variants = {
    success: { Icon: CircleCheck, color: 'text-success' },
    error: { Icon: CircleAlert, color: 'text-danger' },
    warning: { Icon: TriangleAlert, color: 'text-warning' },
    blank: { Icon: Info, color: 'text-info' },
    loading: { Icon: Loader2, color: 'text-info motion-safe:animate-spin' },
};

export function AppToaster() {
    const { toasts } = useToasterStore();
    useLayoutEffect(() => {
        // Replayed effects can issue the same notice twice. Keep the newest
        // automatic toast; named operations own their own loading/result IDs.
        const newest = new Map<string, number>();
        for (const item of toasts) {
            if (!item.visible || typeof item.message !== 'string') continue;
            if (item.message === restrictionMessage && useFinancialRestriction.getState()) {
                toast.remove(item.id); // FinancialNotice owns the persistent policy message.
                continue;
            }
            if (item.type === 'loading' || !/^\d+$/.test(item.id)) continue;
            const key = `${item.type}:${item.message}`;
            const previous = newest.get(key);
            if (previous !== undefined && Math.abs(previous - item.createdAt) < 500) toast.remove(item.id);
            else newest.set(key, item.createdAt);
        }
    }, [toasts]);

    useEffect(() => {
        // A session expiry redirects with a full page load. Consume the flag once.
        try {
            if (sessionStorage.getItem('zantara:session-expired') === '1') {
                sessionStorage.removeItem('zantara:session-expired');
                toast.error('Your session has expired. Please sign in again.', { id: 'session-expired' });
            }
        } catch { /* Storage may be disabled. */ }
    }, []);

    return (
        <Toaster position="top-right" containerStyle={{ zIndex: 10000, top: 'max(16px, env(safe-area-inset-top))' }}
            toastOptions={{ success: { duration: 4000 }, error: { duration: 6000 }, blank: { duration: 5000 }, loading: { duration: 30000 } }}>
            {item => {
                if (!item.visible) return null;
                const variant = item.type === 'blank' && item.icon === '⚠️' ? 'warning' : item.type === 'custom' ? 'blank' : item.type;
                const { Icon, color } = variants[variant];
                return (
                    <div className="pointer-events-auto flex min-w-0 max-w-full items-center gap-3 rounded-xl border border-[rgb(var(--control))] bg-surface py-3 pl-4 pr-2 text-sm font-medium text-slate-900 shadow-lg sm:max-w-sm">
                        <Icon aria-hidden="true" size={20} className={`shrink-0 ${color}`} />
                        <span role={variant === 'error' ? 'alert' : 'status'} aria-atomic="true" className="min-w-0 whitespace-pre-line [overflow-wrap:anywhere]">
                            {resolveValue(item.message, item)}
                        </span>
                        <button type="button" aria-label="Dismiss notification" onClick={() => toast.dismiss(item.id)}
                            className="shrink-0 rounded-lg p-2 text-muted hover:bg-slate-100 hover:text-heading">
                            <X size={16} aria-hidden="true" />
                        </button>
                    </div>
                );
            }}
        </Toaster>
    );
}
