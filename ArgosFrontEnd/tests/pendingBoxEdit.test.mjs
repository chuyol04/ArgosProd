import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import React from 'react';
import { act, create } from 'react-test-renderer';
import ts from 'typescript';
import { calculateAccepted, sumInspectionBoxes, validateInspectionBox, pendingBoxKey } from '../src/lib/inspectionBox.ts';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const source = new URL('../src/app/(protected)/detalles-inspeccion/_components/PendingBoxes.tsx', import.meta.url);
const nativeRequire = createRequire(source);
const controls = new Proxy({}, { get: (_, name) => name === '__esModule' ? true : ({ children, ...props }) => React.createElement(String(name), props, children) });
const mockedRequire = (name) => {
  if (name === 'react' || name === 'react/jsx-runtime') return nativeRequire(name);
  if (name.startsWith('@/components/ui/')) return controls;
  if (name.endsWith('/inspectionBox')) return { calculateAccepted, sumInspectionBoxes, validateInspectionBox };
  return nativeRequire(name);
};
const compiled = { exports: {} };
let confirmResult = true;
const window = { confirm: () => confirmResult, matchMedia: () => ({ matches: false }) };
runInNewContext(ts.transpileModule(readFileSync(source, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText, { exports: compiled.exports, require: mockedRequire, window, crypto: { randomUUID: () => 'new-box' } });
const original = { client_id: 'box-1', serial_number: '', lot_number: 'LOTE', inspected_pieces: 10, rejected_pieces: 2, accepted_pieces: 8, reworked_pieces: 0 };
const setup = async (overrides = {}) => {
  const changes = [];
  const props = { boxes: [original], onChange: (value) => changes.push(value), onDirtyChange: () => {}, canRemove: () => true, disabled: false, ...overrides };
  let root;
  await act(async () => { root = create(React.createElement(compiled.exports.PendingBoxes, props)); });
  return { root, changes };
};
const text = (root) => JSON.stringify(root.toJSON());

test('editing a pending box keeps its identity and updates accepted pieces', async () => {
  const { root, changes } = await setup();
  await act(async () => root.root.findByType('button').props.onClick());
  const input = root.root.findAllByType('Input').find((item) => item.props['aria-label'] === 'Rechazadas');
  await act(async () => input.props.onChange({ target: { value: '3' } }));
  await act(async () => root.root.findAllByType('Button').find((item) => item.props.children === 'Actualizar caja').props.onClick());
  assert.equal(changes[0][0].client_id, original.client_id);
  assert.equal(pendingBoxKey(changes[0][0]), pendingBoxKey(original));
  assert.equal(changes[0][0].accepted_pieces, 7);
  await act(async () => root.unmount());
});

test('switching boxes preserves the draft when the user cancels', async () => {
  const { root } = await setup();
  const input = root.root.findAllByType('Input').find((item) => item.props['aria-label'] === 'Número de lote');
  await act(async () => input.props.onChange({ target: { value: 'NUEVO' } }));
  await act(async () => root.root.findByType('button').props.onClick());
  await act(async () => root.root.findAllByType('Button').find((item) => item.props.children === 'Seguir editando').props.onClick());
  assert.equal(root.root.findAllByType('Input').find((item) => item.props['aria-label'] === 'Número de lote').props.value, 'NUEVO');
  confirmResult = true;
  await act(async () => root.unmount());
});

test('switching can retain a valid new draft or stay when it is invalid', async () => {
  const { root, changes } = await setup();
  const lot = root.root.findAllByType('Input').find((item) => item.props['aria-label'] === 'Número de lote');
  await act(async () => lot.props.onChange({ target: { value: 'OTRO' } }));
  await act(async () => root.root.findByType('button').props.onClick());
  await act(async () => root.root.findAllByType('Button').find((item) => item.props.children === 'Conservar y cambiar').props.onClick());
  assert.equal(changes[0][1].client_id, 'new-box');
  assert.equal(root.root.findAllByType('Input').find((item) => item.props['aria-label'] === 'Número de lote').props.value, 'LOTE');
  await act(async () => root.unmount());
  const second = await setup();
  const invalid = second.root.root.findAllByType('Input').find((item) => item.props['aria-label'] === 'Inspeccionadas');
  await act(async () => invalid.props.onChange({ target: { value: '-1' } }));
  await act(async () => second.root.root.findByType('button').props.onClick());
  await act(async () => second.root.root.findAllByType('Button').find((item) => item.props.children === 'Conservar y cambiar').props.onClick());
  assert.match(text(second.root), /serie o un lote|cantidades/i);
  assert.equal(second.changes.length, 0);
  await act(async () => second.root.unmount());
});

test('a box with pending defects cannot be removed', async () => {
  const { root, changes } = await setup({ canRemove: () => false });
  await act(async () => root.root.findAllByType('Button').find((item) => item.props['aria-label'] === 'Eliminar caja 1').props.onClick());
  assert.match(text(root), /tiene defectos pendientes/);
  assert.equal(changes.length, 0);
  await act(async () => root.unmount());
});

test('adding a lot-only box with counters keeps repeated lots distinct', async () => {
  const selected = [];
  const { root, changes } = await setup({ onActiveBoxChange: (key) => selected.push(key) });
  const lot = root.root.findAllByType('Input').find((item) => item.props['aria-label'] === 'Número de lote');
  await act(async () => lot.props.onChange({ target: { value: 'LOTE' } }));
  await act(async () => root.root.findAllByType('Button').find((item) => item.props['aria-label'] === 'Aumentar Inspeccionadas').props.onClick());
  await act(async () => root.root.findAllByType('Button').find((item) => item.props.children === 'Agregar caja y continuar').props.onClick());
  assert.equal(changes[0].length, 2);
  assert.equal(changes[0][1].client_id, 'new-box');
  assert.equal(changes[0][1].accepted_pieces, 1);
  assert.equal(selected.at(-1), 'new-box');
  await act(async () => root.unmount());
});

test('duplicate serials and more than 20 boxes are rejected', async () => {
  const first = { ...original, serial_number: 'SERIE' };
  const { root, changes } = await setup({ boxes: [first] });
  const input = root.root.findAllByType('Input').find((item) => item.props['aria-label'] === 'Número de serie');
  await act(async () => input.props.onChange({ target: { value: ' serie ' } }));
  await act(async () => root.root.findAllByType('Button').find((item) => item.props.children === 'Agregar caja y continuar').props.onClick());
  assert.match(text(root), /serie ya fue agregado/);
  assert.equal(changes.length, 0);
  await act(async () => root.unmount());
  const limit = await setup({ boxes: Array.from({ length: 20 }, (_, i) => ({ ...original, client_id: String(i) })) });
  const lot = limit.root.root.findAllByType('Input').find((item) => item.props['aria-label'] === 'Número de lote');
  await act(async () => lot.props.onChange({ target: { value: 'OTRO' } }));
  await act(async () => limit.root.root.findAllByType('Button').find((item) => item.props.children === 'Agregar caja y continuar').props.onClick());
  assert.match(text(limit.root), /máximo de 20 cajas/);
  assert.equal(limit.changes.length, 0);
  await act(async () => limit.root.unmount());
});
