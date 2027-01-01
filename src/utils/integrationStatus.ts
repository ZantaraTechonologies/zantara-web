type Probe = {
    success?: boolean;
    reachable?: boolean | null;
    authenticated?: boolean | null;
    functional?: boolean;
    mode?: string;
};

export function connectionResult(probe?: Probe, gateway = false) {
    const authenticated = probe?.authenticated;
    const passed = probe?.success === true && probe.reachable === true && probe.functional === true
        && authenticated !== false && (!gateway || authenticated === true) && probe.mode !== 'ping';
    const auth = authenticated === false ? 'access denied' : passed && authenticated === true
        ? 'authenticated' : 'authentication unverified';
    const reachabilityOnly = probe?.mode === 'ping' && probe.reachable === true && authenticated !== false;
    const outcome = passed ? 'Functional' : reachabilityOnly
        ? 'Reachable only' : probe?.reachable === true ? 'Reachable; check failed' : 'Check failed; reachability unknown';
    return { passed, reachabilityOnly, label: `${outcome} · ${auth}` };
}

export function credentialStatus(configured?: boolean, valid?: boolean) {
    if (configured !== true) return configured === false ? 'Not configured' : 'Unknown';
    return valid === false ? 'Configured · unreadable' : valid === true ? 'Configured · decryptable' : 'Configured';
}

export function displayDate(value?: string | null) {
    return value && Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleString() : null;
}

export function balanceView(data: { balance?: number | null; balanceStatus?: string; lastBalanceCheck?: string | null }, explicit = false) {
    const date = displayDate(data.lastBalanceCheck);
    const measured = date && typeof data.balance === 'number' && Number.isFinite(data.balance)
        && (data.balanceStatus === 'stale' || data.balanceStatus === 'fresh');
    const verified = !!measured && explicit && data.balanceStatus === 'fresh';
    return {
        verified,
        value: measured ? `₦${data.balance!.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : 'Unavailable',
        detail: !date ? 'No successful check recorded' : `${verified ? 'Verified on request' : 'Historical · stale'} · ${date}`,
    };
}

export function passiveState(status: unknown) {
    switch (status) {
        case 'online': return 'Operational';
        case 'offline': return 'Unavailable';
        case 'unavailable': return 'Unavailable';
        case 'unhealthy': return 'Unhealthy or inactive';
        case 'unconfigured': return 'Not configured';
        case 'stale': return 'Stale · historical check only';
        case 'restricted_in_staging': return 'Disabled in staging';
        default: return 'Unverified';
    }
}

type Method = { code: string; environment: string };
export function fundingEligibility(gateway: Method & { status: string; metadata?: { administrativeSandboxOnly?: boolean } }, methods: Method[] | null) {
    if (gateway.status !== 'active' || gateway.metadata?.administrativeSandboxOnly === true) return false;
    if (!methods) return null;
    return methods.some(method => method.code === gateway.code && method.environment === gateway.environment);
}

export function merchantApproved(gateway: { _id: string; environment: string; metadata?: {
    administrativeSandboxOnly?: boolean;
    customerFundingEligibility?: { status: string; gatewayId?: string; environment?: string; expiresAt?: string; verifiedAt?: string };
    checkoutValidation?: { status: string; expiresAt?: string; verifiedAt?: string };
} }, now: number) {
    const approval = gateway.metadata?.customerFundingEligibility;
    const checkout = gateway.metadata?.checkoutValidation;
    // Only a UI prerequisite. The server verifies the full binding (including
    // configuration version and transaction evidence not always serialized).
    return !gateway.metadata?.administrativeSandboxOnly && approval?.status === 'eligible'
        && approval.gatewayId === gateway._id && approval.environment === gateway.environment
        && checkout?.status === 'verified'
        && (!approval.expiresAt || Date.parse(approval.expiresAt) > now)
        && (!checkout.expiresAt || Date.parse(approval.verifiedAt || checkout.verifiedAt || '') < Date.parse(checkout.expiresAt));
}
