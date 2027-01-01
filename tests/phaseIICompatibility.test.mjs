import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import postcss from 'postcss';
import { hasAnyRole } from '../src/utils/access.ts';
import { balanceView, connectionResult, credentialStatus, fundingEligibility, merchantApproved, passiveState } from '../src/utils/integrationStatus.ts';
import { credentialPatch, metadataPatch } from '../src/utils/configurationEdits.ts';
import { isFinancialRestriction, requestMessage, retryRead } from '../src/utils/requestErrors.ts';
import { runPaymentReturn } from '../src/utils/paymentReturn.ts';

const css = postcss.parse(readFileSync(new URL('../src/styles/index.css', import.meta.url), 'utf8'));
const luminance = rgb => rgb.split(' ').reduce((total, n, index) => {
    const c = Number(n) / 255;
    return total + [0.2126, 0.7152, 0.0722][index] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
}, 0);

for (const mode of ['light', 'dark']) test(`${mode}: theme ink, status, actions and input boundaries meet contrast floors`, () => {
    const colors = { white: '255 255 255' };
    css.walkRules(rule => {
        if (rule.selector === ':root' || (mode === 'dark' && rule.selector === '.dark')) {
            rule.walkDecls(/^--/, declaration => { colors[declaration.prop.slice(2)] = declaration.value; });
        }
    });
    function check(a, b, floor = 4.5) {
        const [lo, hi] = [a, b].map(k => luminance(colors[k])).sort((x,y) => x-y);
        assert.ok((hi + 0.05) / (lo + 0.05) >= floor, `${a} on ${b}`);
    }
    for (const surface of ['surface','bg-slate-50','bg-slate-100','bg-slate-200']) {
        for (const ink of ['muted','text-brand-navy','text-slate-700','text-slate-900']) check(ink,surface);
        check('focus',surface,3);
        check('control',surface,3);
    }
    for (const tone of ['success','warning','danger','info','accent']) {
        check(tone,`${tone}-surface`);
        check(tone,'surface');
        check('white',`${tone}-solid`);
        check('white',`${tone}-strong`);
    }
});

test('only the exact deployment restriction is policy; it never terminates or retries funding', async () => {
    const data = { code: 'STAGING_FINANCIAL_OPERATIONS_DISABLED' };
    const blocked = { response: { status: 403, data } };
    assert.equal(isFinancialRestriction(blocked),true);
    assert.equal(isFinancialRestriction({response:{status:401,data}}), false);
    assert.equal(isFinancialRestriction({response:{status:403,data:{code:'ONBOARDING_INCOMPLETE'}}}), false);
    assert.match(requestMessage(blocked), /disabled in staging/);
    let calls = 0;
    const events = [];
    await runPaymentReturn('monnify','?paymentReference=retained',{
        verify: async () => { calls++; throw blocked; }, delayMs: 0, confirmDelayMs: 0,
        onPending: ref => events.push(ref), onTerminal: () => assert.fail('not a transaction verdict'),
        navigate: path => events.push(path),
    });
    assert.equal(calls,1);
    assert.deepEqual(events,['retained','/app/wallet']);
});

test('retry only transport errors once; reject unsafe provider messages', () => {
    for (const status of [400,401,403,409,422,429,500,503]) {
        const error = {response:{status,data:{message:'Authorization: Bearer private-detail'}}};
        assert.equal(retryRead(0,error),false);
        assert.doesNotMatch(requestMessage(error),/private-detail/);
    }
    assert.equal(retryRead(0,{code:'ERR_NETWORK'}),true);
    assert.equal(retryRead(1,{code:'ERR_NETWORK'}),false);
    assert.equal(retryRead(0,{code:'ERR_CANCELED'}),false);
});

test('role checking honors both server role sources and fails closed', () => {
    for (const user of [null,{}, {role:'admin'}, {roles:['admin']}, {roles:'superAdmin'}]) {
        assert.equal(hasAnyRole(user,['superAdmin']),false);
    }
    assert.equal(hasAnyRole({role:'superAdmin',roles:[]},['superAdmin']),true);
    assert.equal(hasAnyRole({role:'admin',roles:['superAdmin']},['superAdmin']),true);
});

test('approval predating checkout expiry survives; activation, isolation, and runtime funding are independent', () => {
    const gateway = { _id:'g', code:'monnify', environment:'test', status:'inactive', metadata:{
        checkoutValidation:{status:'verified',expiresAt:'2026-01-02'},
        customerFundingEligibility:{status:'eligible',gatewayId:'g',environment:'test',verifiedAt:'2026-01-01'},
    }};
    const now = Date.parse('2026-02-01');
    const list = [{code:'monnify',environment:'test'}];
    assert.equal(merchantApproved(gateway,now),true);
    assert.equal(fundingEligibility(gateway,list),false);
    gateway.status='active';
    assert.equal(fundingEligibility(gateway,null),null);
    assert.equal(fundingEligibility(gateway,[{code:'monnify',environment:'live'}]),false);
    assert.equal(fundingEligibility(gateway,list),true);
    gateway.metadata.customerFundingEligibility.verifiedAt='2026-01-02';
    assert.equal(merchantApproved(gateway,now),false);
    gateway.metadata.administrativeSandboxOnly=true;
    assert.equal(fundingEligibility(gateway,list),false);
});

test('reachability, local decryptability, authentication and functionality are distinct', () => {
    assert.equal(credentialStatus(true,false),'Configured · unreadable');
    assert.equal(connectionResult({success:true,reachable:true,functional:true,authenticated:null},true).passed,false);
    assert.match(connectionResult({success:false,reachable:true,authenticated:false}).label,/access denied/);
    assert.match(connectionResult({mode:'ping',reachable:true}).label,/Reachable only/);
    assert.equal(connectionResult({success:true,reachable:true,authenticated:true,functional:true},true).passed,true);
    for (const status of ['stale','unverified','unhealthy','unconfigured','restricted_in_staging',undefined]) {
        assert.notEqual(passiveState(status),'Operational');
    }
});

test('zero is measured only with evidence, and only an explicit fresh response is verified', () => {
    const checked = {balance:0,balanceStatus:'fresh',lastBalanceCheck:'2026-01-01'};
    assert.equal(balanceView(checked,true).value,'₦0.00');
    assert.equal(balanceView(checked,true).verified,true);
    assert.equal(balanceView(checked).verified,false);
    assert.equal(balanceView({...checked,balanceStatus:'stale'},true).verified,false);
    for(const invalid of [{balance:null},{balance:NaN},{lastBalanceCheck:null},{balanceStatus:'unavailable'}]) {
        assert.equal(balanceView({...checked,...invalid}, true).value,'Unavailable');
    }
});

test('write-only fields and minimal patches protect saved keys and unprojected metadata', () => {
    assert.deepEqual(credentialPatch({publicKey:'',apiKey:' ',secretKey:' new-value '}),{secretKey:'new-value'});
    for (const placeholder of ['••••1234','********','[REDACTED]','unavailable','xxxxxx1234','{{secretKey}}','Not Configured']) {
        assert.equal(credentialPatch({webhookSecret:placeholder}),null);
    }
    const saved = {balanceBody:{email:'example@example.test'},authHeaderValue:'Token {{apiKey}}',queryFieldMap:{request_id:'ref'},verifyUrl:'/verify'};
    const patch = metadataPatch({balanceBody:saved.balanceBody,verifyUrl:'/other'},saved);
    assert.deepEqual(patch,{verifyUrl:'/other'});
    assert.deepEqual({...saved,...patch},{...saved,verifyUrl:'/other'});
});
