const NAIRA_AMOUNT = String.raw`(?:\d{1,3}(?:,\d{3})+|\d{2,})(?:\.\d{1,2})?`;
const CURRENCY_PREFIX = String.raw`(?:₦\s*|NGN\s*|N(?=\s*\d{2,})\s*)`;

export const formatCablePackageLabel = (name: unknown) => String(name || '')
    .replace(new RegExp(String.raw`\(\s*${CURRENCY_PREFIX}${NAIRA_AMOUNT}\s*\)`, 'gi'), ' ')
    .replace(new RegExp(String.raw`(^|[\s([{/,:;-])${CURRENCY_PREFIX}${NAIRA_AMOUNT}(?=$|[\s)\]}\/:;-])`, 'gi'), '$1')
    .replace(/\s+([),;/])/g, '$1')
    .replace(/(?:\s+[-|:]\s*)+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
