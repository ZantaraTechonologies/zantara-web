import axios from 'axios';
import { isFinancialRestriction, requestMessage } from '../../utils/requestErrors';
import { useFinancialRestriction } from '../../store/financialPolicy';
import { useAuthStore } from '../../store/auth/authStore.js';
import {
    captureSessionRequest,
    getSessionRequestSignal,
    isSessionRequestCurrent,
    reloadForExternalSession
} from '../../app/sessionLifecycle';

// Runtime environment detection
const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
const configuredBaseURL = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '');
const baseURL = isLocal ? 'http://localhost:8000' : configuredBaseURL;
if (!baseURL) throw new Error('VITE_API_BASE_URL is required outside local development');

const API = axios.create({
    baseURL: `${baseURL}/api`,
});

API.interceptors.request.use((config) => {
    const storedToken = localStorage.getItem('token') || sessionStorage.getItem('token');
    const sessionToken = useAuthStore.getState().token;
    const explicitAuthorization = config.headers?.get?.('Authorization')
        || config.headers?.Authorization
        || config.headers?.authorization;
    if (!explicitAuthorization && sessionToken !== storedToken) {
        reloadForExternalSession();
        throw new axios.CanceledError('Session credentials changed');
    }
    const token = sessionToken;
    if (token && !explicitAuthorization) config.headers.Authorization = `Bearer ${token}`;
    const authorization = explicitAuthorization || (token ? `Bearer ${token}` : null);
    const requestToken = typeof authorization === 'string'
        ? authorization.replace(/^Bearer\s+/i, '')
        : token;
    if (requestToken) {
        config.__sessionContext = captureSessionRequest(requestToken);
        if (!config.signal) config.signal = getSessionRequestSignal();
    }
    return config;
});

API.interceptors.response.use(
    (response) => {
        if (response.config?.url === '/admin/system/status' && response.data?.success === true &&
            response.data?.status?.financialOperations === 'restricted_in_staging' &&
            isSessionRequestCurrent(response.config.__sessionContext)) {
            useFinancialRestriction.setState(true);
        }
        return response;
    },
    (error) => {
        const { setMaintenanceMode, setNoInternet } = useAuthStore.getState();
        const requestIsCurrent = isSessionRequestCurrent(error.config?.__sessionContext);

        if (axios.isCancel(error)) return Promise.reject(error);
        if (requestIsCurrent && isFinancialRestriction(error)) useFinancialRestriction.setState(true);
        const authenticatedRequest = requestIsCurrent && !!error.config?.__sessionContext;
        const message = error.response?.data?.message;
        if (authenticatedRequest && (error.response?.status === 401 || (error.response?.status === 403 &&
            ['Invalid or expired token', 'Account is disabled'].includes(message)))) {
            useAuthStore.getState().clearAuth();
            try {
                sessionStorage.setItem('zantara:session-expired', '1');
            } catch { /* Continue to sign-in if storage is unavailable. */ }
            window.location.href = window.location.pathname?.startsWith('/admin') ? '/admin/login' : '/login';
        }

        if (error.response?.status === 403 && requestIsCurrent) {
            const authoritativeOnboarding = error.response.data?.data?.onboarding;
            if (authoritativeOnboarding) {
                useAuthStore.getState().setOnboarding(authoritativeOnboarding);
            }
            if (error.response.data?.code === 'ONBOARDING_INCOMPLETE') {
                if (!authoritativeOnboarding) useAuthStore.getState().setOnboardingFailure(
                    'ONBOARDING_INCOMPLETE',
                    message || 'Complete onboarding before accessing this resource.'
                );
            }
        }

        if (
            requestIsCurrent && error.response?.status === 503 &&
            error.response?.data?.code === 'SYSTEM_MAINTENANCE'
        ) {
            setMaintenanceMode(true);
        }

        if (
            error.response?.status === 503 &&
            ['ONBOARDING_STATE_UNAVAILABLE', 'ONBOARDING_DEPENDENCY_UNAVAILABLE', 'ONBOARDING_CONFIGURATION_INVALID'].includes(error.response?.data?.code) &&
            requestIsCurrent
        ) {
            useAuthStore.getState().setOnboardingFailure(
                error.response.data.code,
                error.response.data.message || 'Onboarding is temporarily unavailable.',
                error.response.data?.data?.onboarding || null
            );
        }

        if (error.response?.status === 428 && requestIsCurrent) {
            // Guarded financial/service action blocked pending legal acceptance.
            const { setLegalActionBlocked } = useAuthStore.getState();
            setLegalActionBlocked(true);
        }

        const isTimeout = error.code === 'ECONNABORTED' || (error.message && error.message.toLowerCase().includes('timeout'));
        const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;

        // Only trigger global NoInternetPage on genuine network/offline drop, NEVER on request timeout
        if (requestIsCurrent && !error.response && isOffline && !isTimeout) {
            setNoInternet(true);
        }

        const safe = error.config?.url === '/auth/login' && error.code === 'ERR_NETWORK'
            ? 'Connection unavailable. Check your network and sign in again.'
            : requestMessage(error);
        error.message = safe;
        if (error.response) {
            const body = error.response.data;
            error.response.data = body && typeof body === 'object' && !Array.isArray(body)
                ? { ...body, message: safe } : { message: safe };
        }
        // Avoid retaining submitted credentials and authorization headers with
        // rejected Axios objects in React Query or component error state.
        for (const config of [error.config, error.response?.config]) {
            if (config) {
                delete config.data;
                delete config.headers;
                delete config.__sessionContext;
            }
        }
        return Promise.reject(error);
    }
);

export default API;
