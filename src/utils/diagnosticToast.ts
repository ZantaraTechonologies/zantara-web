import { toast } from 'react-hot-toast';
import { isFinancialRestriction } from './requestErrors';
import type { connectionResult } from './integrationStatus';

// Reuse the loading ID. An HTTP 200 or a successful ping alone is not proof
// of authentication. Only show the locally interpreted result, never the response.
export function reportConnection(id: string, name: string, result: ReturnType<typeof connectionResult>) {
    const message = `${name}: ${result.label}`;
    if (result.passed) return toast.success(message, { id });
    if (result.reachabilityOnly) {
        return toast(message, { id, icon: '⚠️' });
    }
    return toast.error(message, { id });
}

export function reportDiagnosticFailure(id: string, error: unknown, fallback: string) {
    const failure = error as { code?: string };
    if (isFinancialRestriction(error) || failure?.code === 'ERR_CANCELED') return toast.remove(id);
    if (failure?.code === 'ERR_NETWORK') return toast.error('Connection unavailable. Check your network.', { id });
    return toast.error(fallback, { id });
}
