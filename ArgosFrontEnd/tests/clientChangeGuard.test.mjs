import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import React from 'react';
import { act, create } from 'react-test-renderer';
import ts from 'typescript';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const source = new URL('../src/components/layout/Header.tsx', import.meta.url);
const nativeRequire = createRequire(source);
const controls = new Proxy({}, { get: (_, name) => name === '__esModule' ? true : ({ children, ...props }) => React.createElement(String(name), props, children) });
let cancel = true;
let destination;
const document = { cookie: '' };
class CustomEvent {
  constructor(type, options) { this.type = type; this.detail = options.detail; this.defaultPrevented = false; }
  preventDefault() { this.defaultPrevented = true; }
}
const window = { location: { protocol: 'http:', search: '', pathname: '/detalle', assign: (value) => { destination = value; } }, dispatchEvent: (event) => { if (cancel) event.preventDefault(); else event.detail.discardPending = true; return !event.defaultPrevented; } };
const mockedRequire = (name) => {
  if (name === 'react' || name === 'react/jsx-runtime') return nativeRequire(name);
  if (name === 'next/navigation') return { useRouter: () => ({ replace() {}, refresh() {} }) };
  if (name === 'next/image' || name === 'next/link') return { __esModule: true, default: controls.Link };
  if (name === 'lucide-react') return controls;
  if (name.endsWith('/userContext')) return { useUser: () => ({ user: { id: 1, name: 'Prueba', roles: ['Inspector'], client_options: [{ id: 2, name: 'Cliente' }] } }) };
  if (name.endsWith('/clientScope')) return { ACTIVE_CLIENT_COOKIE: 'active_client_id', CLIENT_SCOPE_CHANGE_EVENT: 'argos:before-client-change' };
  return nativeRequire(name);
};
const compiled = { exports: {} };
runInNewContext(ts.transpileModule(readFileSync(source, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText, { exports: compiled.exports, require: mockedRequire, window, document, CustomEvent });

test('client change does not mutate cookie on cancel; confirmed discard leaves capture', async () => {
  let root;
  await act(async () => { root = create(React.createElement(compiled.exports.default, { onMenuClick() {}, menuOpen: false })); });
  const select = root.root.findByType('select');
  await act(async () => select.props.onChange({ target: { value: '2' } }));
  assert.equal(document.cookie, '');
  assert.equal(select.props.value, 'all');
  assert.equal(destination, undefined);
  cancel = false;
  await act(async () => select.props.onChange({ target: { value: '2' } }));
  assert.match(document.cookie, /^active_client_id=2;/);
  assert.equal(destination, '/reportes-inspeccion');
  await act(async () => root.unmount());
});
