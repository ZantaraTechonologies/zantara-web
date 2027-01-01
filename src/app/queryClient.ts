import { QueryClient } from '@tanstack/react-query';
import { retryRead } from '../utils/requestErrors';

export const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            refetchOnWindowFocus: false,
            retry: retryRead,
            retryOnMount: false,
            staleTime: 30_000,
        },
        mutations: { retry: false },
    },
});

export const privateQueryKey = (identity: string | null | undefined, ...parts: unknown[]) => (
    ['private', identity || 'unresolved', ...parts] as const
);
