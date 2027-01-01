import { useQuery } from '@tanstack/react-query';
import { getSystemStatus } from '../../services/admin/adminBusinessService';
import { privateQueryKey } from '../../app/queryClient';
import { usePrivateQueryContext } from '../usePrivateQueryContext';

export function useSystemStatus(enabled: boolean) {
    const { userId, isAuthenticated } = usePrivateQueryContext();
    return useQuery({
        queryKey: privateQueryKey(userId, 'system-status'),
        enabled: enabled && isAuthenticated,
        retry: false,
        queryFn: async () => {
            const data = await getSystemStatus();
            if (data?.success !== true || !data.status || data.details?.liveProbePerformed !== false) {
                throw new Error('Passive status unavailable');
            }
            return data;
        },
    });
}
