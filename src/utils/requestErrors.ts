export const restrictionMessage = 'Financial operations are disabled in staging. You can still view your records.';

type Failure = { code?: string; response?: { status?: number; data?: { code?: string; message?: unknown } } };

export function isFinancialRestriction(error: unknown) {
    const response = (error as Failure)?.response;
    return response?.status === 403 && response.data?.code === 'STAGING_FINANCIAL_OPERATIONS_DISABLED';
}

export function retryRead(attempt: number, error: unknown) {
    const { response, code } = (error || {}) as Failure;
    return attempt < 1 && !response && code === 'ERR_NETWORK';
}

// Keep machine-readable outcome fields intact. Do not interpolate server HTML,
// Axios configs, provider payloads or credential material into notifications.
export function requestMessage(error: unknown) {
    const { response, code } = (error || {}) as Failure;
    const status = response?.status;
    if (isFinancialRestriction(error)) return restrictionMessage;
    if (code === 'ERR_CANCELED') return 'Request cancelled.';
    if (code === 'ECONNABORTED' || code === 'ETIMEDOUT') return 'Request timeout. Check your records before retrying.';
    if (!response) return 'Connection unavailable. Check your records before retrying.';
    if (status === 429) return 'Too many requests. Please wait before trying again.';
    if (status === 401 && response?.data?.message === 'Account is disabled') return 'This account is disabled. Contact support.';
    if (status === 401) return 'Authentication failed. Check your credentials or sign in again.';
    if (status === 403 && !response.data?.code) return 'You do not have permission to perform this action.';
    if (status && status >= 500) return 'Service unavailable. Check your records before retrying.';
    const message = response.data?.message;
    if (typeof message === 'string' && message.trim() && message.length <= 350 &&
        !/[<>\r\n{}]|https?:|bearer\s|basic\s|(?:sk_|pk_|mk_test|flwseck|flwpubk)|(?:secret|api.?key|token|password|pin)\s*[:=]|[\w-]{40,}/i.test(message)) return message;
    if (status === 400 || status === 422) return 'Check the submitted details and try again.';
    if (status === 403) return 'This operation is not permitted.';
    return 'The service could not confirm this request. Check your records before retrying.';
}
