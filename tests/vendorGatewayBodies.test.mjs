import assert from 'node:assert/strict';
import test from 'node:test';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';
import { fileURLToPath } from 'node:url';

test('Admin gateway editor loads, validates, saves and explicitly clears per-endpoint JSON bodies', async t => {
    const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost/admin' });
    globalThis.window = dom.window;
    globalThis.document = dom.window.document;
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    // The browser React scheduler holds a MessagePort open after unmount in Node.
    const NativeChannel = globalThis.MessageChannel;
    const channels = [];
    globalThis.MessageChannel = class extends NativeChannel {
        constructor() {
            super();
            channels.push(this);
        }
    };
    let root;
    t.after(async () => {
        if (root) await act(async () => root.unmount());
        dom.window.close();
        delete globalThis.gatewayApi;
        globalThis.MessageChannel = NativeChannel;
        for (const channel of channels) {
            channel.port1.close();
            channel.port2.close();
        }
    });
    const metadata = {
        balanceMethod: 'POST', balanceUrl: '/v1/load/wallet-balance', balancePath: 'data.product.wallet',
        balanceBody: { email: 'previous@example.com' }, queryBody: { channel: 'web' }
    };
    const provider = { _id: '123', name: 'Autopilot', baseUrl: 'https://autopilotng.com/api/live',
        adapterType: 'universal', status: 'active', metadata };
    const saves = [];
    const errors = [];
    globalThis.gatewayApi = {
        get: async () => ({ data: { success: true, data: [provider] } }),
        put: async (url, payload) => { saves.push({ url, payload }); return {data: {success: true}}; },
        toast: { error: message => errors.push(message), success() {} }
    };

    const result = await build({
        stdin: {
            resolveDir: fileURLToPath(new URL('..', import.meta.url)),
            contents: `export {act, createElement} from 'react';
                export {createRoot} from 'react-dom/client';
                export {default as Editor} from './src/pages/admin/catalog/hub/VendorGatewaysTab.tsx';`
        },
        bundle: true, format: 'esm', write: false,
        define: { 'process.env.NODE_ENV': '"test"' },
        plugins: [{
            name: 'gateway-mocks',
            setup(builder) {
                builder.onResolve({ filter: /apiClient$|^react-hot-toast$|Skeletons$/ }, args => ({ path: args.path, namespace: 'mock' }));
                builder.onLoad({ filter: /.*/, namespace: 'mock' }, () => ({
                    contents: 'export default globalThis.gatewayApi; export const toast = globalThis.gatewayApi.toast, CardSkeleton = () => null;'
                }));
            }
        }]
    });
    const { act, createElement, createRoot, Editor } = await import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].contents).toString('base64')}`);
    root = createRoot(document.getElementById('root'));
    const edit = () => act(async () => document.querySelector('[title="Configure Gateway"]').click());
    const change = value => act(async () => {
        const field = document.getElementById('balanceBody');
        Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set.call(field, value);
        field.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
    const save = () => act(async () => {
        document.querySelector('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
    });

    await act(async () => root.render(createElement(Editor)));
    await edit();
    assert.deepEqual(JSON.parse(document.getElementById('balanceBody').value), metadata.balanceBody);
    assert.equal(document.getElementById('variationsBody').disabled, true);
    for (const invalid of ['{', '[]', '{"email":{"nested":true}}']) {
        await change(invalid);
        await save();
        assert.match(errors.at(-1), /Balance request body/);
    }
    assert.equal(saves.length, 0);
    await change('{"email":"registered@example.com"}');
    await save();
    assert.equal(saves[0].url, '/admin/providers/123');
    assert.equal(saves[0].payload.apiKey, undefined);
    assert.deepEqual(saves[0].payload.metadata.balanceBody, { email: 'registered@example.com' });
    // updateProvider merges the patch, so a concurrent queryBody change must survive.
    assert.deepEqual(Object.keys(saves[0].payload.metadata), ['balanceBody']);
    assert.deepEqual({ ...metadata, ...saves[0].payload.metadata }.queryBody, metadata.queryBody);
    assert.equal(saves[0].payload.metadata.variationsBody, undefined);
    await edit();
    await change('');
    await save();
    assert.equal(saves[1].payload.metadata.balanceBody, null);
});
