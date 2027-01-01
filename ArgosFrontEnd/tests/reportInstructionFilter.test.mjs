import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import React from 'react';
import { act, create } from 'react-test-renderer';
import ts from 'typescript';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const nativeRequire = createRequire(import.meta.url);
const controls = new Proxy({}, { get: (_, name) => name === '__esModule' ? true : ({ children, ...props }) => React.createElement(String(name), props, children) });

function load(path, require, globals = {}) {
  const source = readFileSync(new URL(path, import.meta.url), 'utf8');
  const compiled = { exports: {} };
  runInNewContext(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText, { exports: compiled.exports, require, URLSearchParams, ...globals });
  return compiled.exports;
}

test('the instruction filter is visible when empty and clears without reverting a typed search', async () => {
  const params = new URLSearchParams('work_instruction_id=42&limit=20&page=3');
  const navigations = [];
  const timers = new Set();
  const router = { replace: (url) => navigations.push(url) };
  const navigation = {
    useRouter: () => router,
    useSearchParams: () => params,
    usePathname: () => '/reportes-inspeccion',
  };
  const urlState = load('../src/lib/useUrlState.ts', (name) => name === 'next/navigation' ? navigation : nativeRequire(name));
  const ReportsTable = load('../src/app/(protected)/reportes-inspeccion/_components/ReportsTable.tsx', (name) => {
    if (name === 'next/navigation') return navigation;
    if (name === '@/lib/useUrlState') return urlState;
    if (name.startsWith('@/components/ui/') || name === 'lucide-react') return controls;
    if (name === '@/contexts/users/userContext') return { useUser: () => ({ user: { roles: ['Manager'] } }) };
    if (name === '@/lib/constants/roles') return { isInspectorOnly: () => false };
    if (name === '@/lib/dateTimeUtils' || name.endsWith('/reportes-inspeccion.actions')) return {};
    if (name === '@/components/layout/PageContainer') return ({ children }) => children;
    if (name === './ReportModal' || name === 'next/link') return () => null;
    return nativeRequire(name);
  }, {
    setTimeout: (callback) => { timers.add(callback); return callback; },
    clearTimeout: (handle) => timers.delete(handle),
  }).default;

  let view;
  try {
    await act(async () => { view = create(React.createElement(ReportsTable, { initialData: { reports: [], total: 0 } })); });
    assert.match(JSON.stringify(view.toJSON()), /Instrucción de trabajo #.*42/);
    assert.equal(view.root.findByType('td').children.join(''), 'No hay reportes para esta instrucción');
    const search = view.root.findByType('Input');
    await act(async () => search.props.onChange({ target: { value: 'Pieza' } }));
    assert.equal(timers.size, 1);
    const clear = view.root.findAllByType('Button').find((item) => item.props.children === 'Quitar filtro de instrucción');
    await act(async () => clear.props.onClick());
    assert.deepEqual(navigations, ['/reportes-inspeccion?limit=20&search=Pieza']);
    assert.equal(timers.size, 0);
  } finally {
    if (view) await act(async () => view.unmount());
  }
});
