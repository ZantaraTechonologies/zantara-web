import { after, afterEach, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost/' });
const container = dom.window.document.getElementById('root');
const globals = {
    window: dom.window, document: dom.window.document, sessionStorage: dom.window.sessionStorage,
    MutationObserver: dom.window.MutationObserver, IS_REACT_ACT_ENVIRONMENT: true,
    matchMedia: () => ({ matches: false }),
    // Queue React's browser scheduler without keeping Node message ports open.
    MessageChannel: class {
        port1 = { onmessage: null };
        port2 = { postMessage: data => setTimeout(() => this.port1.onmessage?.({data}), 0) };
    },
};
const previous = new Map(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
let ui;
before(async () => {
    Object.assign(globalThis, globals);
    window.matchMedia = globals.matchMedia;
    const result = await build({
        stdin: {
            resolveDir: fileURLToPath(new URL('..', import.meta.url)), loader: 'tsx',
            contents: `
                import { StrictMode, act } from 'react';
                import { createRoot } from 'react-dom/client';
                import { toast } from 'react-hot-toast';
                import { AppToaster } from './src/components/feedback/AppToaster';
                import { FinancialNotice } from './src/components/feedback/FinancialNotice';
                import { useFinancialRestriction } from './src/store/financialPolicy';
                export { connectionResult } from './src/utils/integrationStatus';
                export { reportConnection, reportDiagnosticFailure } from './src/utils/diagnosticToast';
                export { restrictionMessage } from './src/utils/requestErrors';
                export { toast, act, useFinancialRestriction };
                const root = createRoot(document.getElementById('root'));
                export const render = page => act(async () => root.render(<StrictMode>
                    <main key={page}>{page}<FinancialNotice /></main><AppToaster />
                </StrictMode>));
                export const unmount = () => act(async () => root.unmount());
            `,
        },
        bundle: true, platform: 'browser', format: 'esm', write: false, jsx: 'automatic',
        define: { 'process.env.NODE_ENV': '"test"' },
    });
    ui = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].contents).toString('base64')}`);
});

afterEach(async () => {
    await ui.act(async () => { ui.toast.remove(); ui.useFinancialRestriction.setState(false); });
});
after(async () => {
    await ui?.unmount();
    dom.window.close();
    for (const [name, descriptor] of previous) {
        if (descriptor) Object.defineProperty(globalThis, name, descriptor);
        else delete globalThis[name];
    }
});

const notices = () => [...container.querySelectorAll('[data-rht-toaster] [role]')].map(el => el.textContent);

test('one session-expiry notice survives page changes and can be dismissed', async () => {
    sessionStorage.setItem('zantara:session-expired', '1');
    await ui.render('login');
    assert.equal(sessionStorage.getItem('zantara:session-expired'), null);
    await ui.render('admin');
    assert.equal(notices().length, 1);
    assert.match(notices()[0], /session has expired/);
    await ui.act(async () => container.querySelector('[aria-label="Dismiss notification"]').click());
    assert.deepEqual(notices(), []);
});

test('replayed errors collapse without losing unrelated feedback or distinct named operations', async () => {
    await ui.render('customer');
    await ui.act(async () => {
        ui.toast.error('Check the highlighted fields');
        ui.toast.error('Check the highlighted fields');
        ui.toast('Review pending');
        ui.toast.success('Saved', { id: 'settings-A' });
        ui.toast.success('Saved', { id: 'settings-B' });
    });
    assert.deepEqual(notices().sort(), ['Check the highlighted fields', 'Review pending', 'Saved', 'Saved']);
    assert.equal(container.querySelectorAll('[role=alert]').length, 1);
});

test('a successful HTTP probe replaces loading without implying authentication on a ping', async () => {
    await ui.render('diagnostics');
    const id = 'provider-test-1';
    await ui.act(async () => { ui.toast.loading('Testing…', { id }); });
    assert.deepEqual(notices(), ['Testing…']);
    await ui.act(async () => {
        ui.reportConnection(id, 'Provider', ui.connectionResult({mode:'ping', reachable:true, authenticated:null}));
    });
    assert.deepEqual(notices(), ['Provider: Reachable only · authentication unverified']);
    await ui.act(async () => {
        ui.reportConnection(id, 'Gateway', ui.connectionResult({success:false, reachable:true, authenticated:false}, true));
    });
    assert.match(container.querySelector('[role=alert]').textContent, /access denied/);
    await ui.act(async () => {
        ui.reportConnection(id, 'Gateway', ui.connectionResult({success:true, reachable:true, authenticated:true, functional:true}, true));
    });
    assert.deepEqual(notices(), ['Gateway: Functional · authenticated']);
});

test('staging restrictions keep one banner, clear progress and allow later network errors', async () => {
    await ui.render('providers');
    const id = 'balance-check';
    await ui.act(async () => {
        ui.useFinancialRestriction.setState(true);
        ui.toast.loading('Checking…', { id });
        const blocked = {response:{status:403,data:{code:'STAGING_FINANCIAL_OPERATIONS_DISABLED'}}};
        ui.reportDiagnosticFailure(id, blocked, 'Unexpected error');
        ui.toast.error(ui.restrictionMessage);
        ui.toast.error(ui.restrictionMessage);
    });
    assert.equal(container.querySelector('main [role=status]').textContent, ui.restrictionMessage);
    assert.deepEqual(notices(), []);
    await ui.act(async () => { ui.reportDiagnosticFailure(id, {code:'ERR_NETWORK'}, 'Unavailable'); });
    assert.deepEqual(notices(), ['Connection unavailable. Check your network.']);
});
