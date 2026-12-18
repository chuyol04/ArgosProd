import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import React from 'react';
import { act, create } from 'react-test-renderer';
import ts from 'typescript';
import { boxDefectQuantity, pendingBoxKey } from '../src/lib/inspectionBox.ts';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const source = new URL('../src/app/(protected)/detalles-inspeccion/_components/DefectsSection.tsx', import.meta.url);
const nativeRequire = createRequire(source);
let catalogResponse = { data: [{ id: 1, name: 'Defecto' }] };
let uploadedFile;
const controls = new Proxy({}, { get: (_, name) => name === '__esModule' ? true : ({ children, ...props }) => React.createElement(String(name), props, children) });
const mockedRequire = (name) => {
  if (name === 'react' || name === 'react/jsx-runtime') return nativeRequire(name);
  if (name === 'lucide-react' || name.startsWith('@/components/ui/')) return controls;
  if (name.endsWith('/userContext')) return { useUser: () => ({ user: { roles: ['Inspector'] } }) };
  if (name.endsWith('/inspectionBox')) return { boxDefectQuantity, pendingBoxKey };
  if (name.includes('/actions/incidents.actions')) return { fetchDefectsResult: async () => catalogResponse, createIncident: async () => ({ success: true }) };
  if (name.endsWith('/storage/deleteMedia')) return { deleteMediaIfExists: async () => {} };
  if (name.endsWith('/storage/fileUpload')) return { getFileCategory: () => 'image', uploadFile: async (file) => { uploadedFile = file; return 'media'; } };
  return nativeRequire(name);
};
const compiled = { exports: {} };
runInNewContext(ts.transpileModule(readFileSync(source, 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText, { exports: compiled.exports, require: mockedRequire, crypto: { randomUUID: () => 'defect-1' }, URL: { createObjectURL: () => 'blob:test', revokeObjectURL() {} }, alert: (message) => { throw new Error(message); } });

test('editing a pending box preserves defect and photo, and reports a mismatch', async () => {
  const box = { client_id: 'box-1', serial_number: '', lot_number: 'LOTE', inspected_pieces: 10, rejected_pieces: 2, accepted_pieces: 8, reworked_pieces: 0 };
  const ref = React.createRef();
  const props = { inspectionDetailId: null, workInstructionId: 1, pendingSerialBoxes: [box], activeBoxKey: 'box-1', ref };
  let root;
  await act(async () => { root = create(React.createElement(compiled.exports.DefectsSection, props)); await new Promise((resolve) => setImmediate(resolve)); });
  await act(async () => root.root.findAllByType('Select')[0].props.onValueChange('box-1'));
  await act(async () => root.root.findAllByType('button').find((button) => button.props.children === 'Defecto').props.onClick());
  await act(async () => root.root.findByProps({ id: 'quantity' }).props.onChange({ target: { value: '2' } }));
  const file = { name: 'foto.png', size: 10, type: 'image/png' };
  await act(async () => root.root.findAllByType('input').find((input) => input.props.type === 'file').props.onChange({ target: { files: [file], value: 'foto.png' } }));
  assert.equal(ref.current.hasUnconfirmedDefect(), true);
  assert.equal(ref.current.hasPendingDefectsForBox('box-1'), true);
  const second = { ...box, client_id: 'box-2', lot_number: 'OTRO' };
  await act(async () => root.update(React.createElement(compiled.exports.DefectsSection, { ...props, pendingSerialBoxes: [box, second], activeBoxKey: 'box-2' })));
  assert.equal(root.root.findAllByType('Select')[0].props.value, 'box-1');
  assert.equal(root.root.findAllByType('img').some((image) => image.props.src === 'blob:test'), true);
  const add = () => root.root.findAllByType('Button').find((button) => button.props.children === 'Agregar defecto');
  await act(async () => { await add().props.onClick(); });
  assert.equal(ref.current.hasPendingDefectsForBox('box-1'), true);
  assert.equal(ref.current.hasUnconfirmedDefect(), false);
  await act(async () => root.root.findByProps({ 'aria-label': 'Editar defecto Defecto' }).props.onClick());
  const replacement = { name: 'nueva.png', size: 10, type: 'image/png' };
  await act(async () => root.root.findAllByType('input').find((input) => input.props.type === 'file').props.onChange({ target: { files: [replacement], value: 'nueva.png' } }));
  assert.equal(ref.current.hasUnconfirmedDefect(), true);
  assert.equal(ref.current.hasPendingDefectsForBox('box-1'), true);
  await act(async () => { await root.root.findAllByType('Button').find(button => button.props.children === 'Guardar cambios').props.onClick(); });
  assert.equal(ref.current.hasUnconfirmedDefect(), false);
  await ref.current.commitPendingDefects(9, [{ id: 10, rejected_pieces: 2 }]);
  assert.equal(uploadedFile, replacement);
  assert.equal(root.root.findAllByType('img').some((image) => image.props.src === 'blob:test'), true);
  await act(async () => root.update(React.createElement(compiled.exports.DefectsSection, { ...props, pendingSerialBoxes: [{ ...box, rejected_pieces: 1, accepted_pieces: 9 }] })));
  assert.match(ref.current.validateDistribution(), /1 piezas rechazadas, pero 2 distribuidas/);
  assert.match(JSON.stringify(root.toJSON()), /Revisa los defectos de esa caja/);
  assert.equal(ref.current.hasPendingDefectsForBox('box-1'), true);
  assert.equal(root.root.findAllByType('img').some((image) => image.props.src === 'blob:test'), true);
  await act(async () => root.unmount());
});

test('inline catalog distinguishes failure from empty and finds accents after retry', async () => {
  catalogResponse = { data: [], error: 'No se pudieron cargar los defectos.' };
  const box = { client_id: 'box-1', serial_number: '', lot_number: 'LOTE', inspected_pieces: 10, rejected_pieces: 2, accepted_pieces: 8, reworked_pieces: 0 };
  const props = { inspectionDetailId: null, workInstructionId: 1, pendingSerialBoxes: [box], activeBoxKey: 'box-1' };
  let root;
  await act(async () => { root = create(React.createElement(compiled.exports.DefectsSection, props)); await new Promise((resolve) => setImmediate(resolve)); });
  assert.match(JSON.stringify(root.toJSON()), /No se pudieron cargar/);
  assert.doesNotMatch(JSON.stringify(root.toJSON()), /Pide a Admin o Manager/);
  catalogResponse = { data: [{ id: 2, name: 'Rayón profundo' }] };
  await act(async () => { await root.root.findAllByType('Button').find((button) => button.props.children === 'Reintentar').props.onClick(); await new Promise((resolve) => setImmediate(resolve)); });
  assert.equal(root.root.findAllByType('Select')[0].props.value, 'box-1');
  await act(async () => root.root.findByProps({ id: 'defect-search' }).props.onChange({ target: { value: 'rayon' } }));
  assert.equal(root.root.findAllByType('button').some((button) => button.props.children === 'Rayón profundo'), true);
  assert.doesNotMatch(JSON.stringify(root.toJSON()), /No se encontró el defecto/);
  await act(async () => root.unmount());
});

test('zero rejected pieces shows a compact state without a defect editor', async () => {
  catalogResponse = { data: [{ id: 1, name: 'Defecto' }] };
  const box = { client_id: 'box-1', serial_number: '', lot_number: 'LOTE', inspected_pieces: 10, rejected_pieces: 0, accepted_pieces: 10, reworked_pieces: 0 };
  const ref = React.createRef();
  let root;
  await act(async () => { root = create(React.createElement(compiled.exports.DefectsSection, { inspectionDetailId: null, workInstructionId: 1, pendingSerialBoxes: [box], activeBoxKey: 'box-1', ref })); await new Promise(resolve => setImmediate(resolve)); });
  assert.match(JSON.stringify(root.toJSON()), /Sin rechazos/);
  assert.equal(root.root.findAllByProps({ 'aria-label': 'Captura de defecto' }).length, 0);
  assert.equal(ref.current.hasUnconfirmedDefect(), false);
  await act(async () => root.unmount());
});
