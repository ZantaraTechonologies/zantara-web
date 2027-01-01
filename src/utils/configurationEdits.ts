// Credentials are write-only. Never treat a server display value as input.
export function maskedCredential(value: string) {
    return /[•●…]|\*{2,}|\.{3,}|x{4,}|(?:^|[^a-z])(?:redacted|masked|unavailable|hidden|configured|unchanged)(?:$|[^a-z])|\{\{.*\}\}/i.test(value.trim());
}

export function credentialPatch(values: Record<string, string>) {
    const entries = Object.entries(values).map(([key, value]) => [key, value.trim()]);
    if (entries.some(([, value]) => maskedCredential(value))) return null;
    return Object.fromEntries(entries.filter(([, value]) => value !== ''));
}

// The backend merges top-level metadata keys. Never round-trip the filtered
// projection or defaults into hidden, legacy or concurrently edited fields.
export function metadataPatch(compiled: Record<string, unknown>, initial: Record<string, unknown>) {
    return Object.fromEntries(Object.entries(compiled).filter(([key, value]) =>
        JSON.stringify(value) !== JSON.stringify(initial[key])));
}
