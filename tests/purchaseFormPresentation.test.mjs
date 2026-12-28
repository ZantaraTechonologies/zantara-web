import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { formatCablePackageLabel } from '../src/utils/cablePackagePresentation.ts';
import { normalizeNigerianPhoneForForm } from '../src/utils/phoneValidation.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = relative => readFileSync(join(root, relative), 'utf8');

test('cable labels remove currency-marked provider prices and preserve package numbers', () => {
    assert.equal(formatCablePackageLabel('DStv Compact 101 - N19,800'), 'DStv Compact 101');
    assert.equal(formatCablePackageLabel('GOtv Jolli (₦3,950) - 30 Days'), 'GOtv Jolli - 30 Days');
    assert.equal(formatCablePackageLabel('Startimes Nova NGN 1,700 | Package 42'), 'Startimes Nova | Package 42');
    assert.equal(formatCablePackageLabel('Package 120 - Decoder 42'), 'Package 120 - Decoder 42');
    assert.equal(formatCablePackageLabel('Showmax Plan N1 Mobile'), 'Showmax Plan N1 Mobile');
});

test('cable UI uses cleaned labels but displays the authoritative variation selling price', () => {
    const page = read('src/pages/user/UserBuyCablePage.tsx');
    assert.match(page, /formatCablePackageLabel\(plan\.name\)/);
    assert.match(page, /formatCablePackageLabel\(selectedPlan\.name\)/);
    assert.match(page, /Number\(plan\.variation_amount\)\.toLocaleString\(\)/);
    assert.match(page, /const finalAmount = previewPricing\?\.data\?\.salePrice \|\| 0/);
    assert.equal(page.includes('>{plan.name}<'), false);
});

test('registered Nigerian numbers normalize only supported canonical forms', () => {
    assert.equal(normalizeNigerianPhoneForForm('08012345678'), '08012345678');
    assert.equal(normalizeNigerianPhoneForForm('2348012345678'), '08012345678');
    assert.equal(normalizeNigerianPhoneForForm('+2348012345678'), '08012345678');
    assert.equal(normalizeNigerianPhoneForForm('+15550000000'), '');
    assert.equal(normalizeNigerianPhoneForForm('2346012345678'), '');
    assert.equal(normalizeNigerianPhoneForForm('0801234567'), '');
});

test('airtime and data autofill only untouched empty local form state', () => {
    for (const pagePath of [
        'src/pages/user/UserBuyAirtimePage.tsx',
        'src/pages/user/UserBuyDataPage.tsx',
    ]) {
        const page = read(pagePath);
        assert.match(page, /const phoneEditedRef = useRef\(false\)/);
        assert.match(page, /if \(!phoneEditedRef\.current && !phone && registeredPhone\) setPhone\(registeredPhone\)/);
        assert.match(page, /phoneEditedRef\.current = true/);
        assert.match(page, /normalizeNigerianPhoneForForm\(user\?\.phone \|\| user\?\.phoneNumber\)/);
    }
});
