import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import React from 'react';
import { act, create } from 'react-test-renderer';
import ts from 'typescript';
import * as boxUtils from '../src/lib/inspectionBox.ts';
import * as dateUtils from '../src/lib/dateTimeUtils.ts';
import * as historyGuard from '../src/lib/guardHistoryTraversal.ts';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const source = new URL('../src/app/(protected)/detalles-inspeccion/_components/InspectionDetailForm.tsx', import.meta.url);
const nativeRequire = createRequire(source);
const controls = new Proxy({}, { get: (_, name) => name === '__esModule' ? true : ({ children, ...props }) => React.createElement(String(name), props, children) });
const PendingBoxes = (props) => React.createElement('PendingBoxes', props);
let defectFailures = [];
let createCount = 0;
const DefectsSection = React.forwardRef((props, ref) => {
  React.useImperativeHandle(ref, () => ({ validateDistribution: () => null, hasPendingDefectsForBox: () => false, commitPendingDefects: async () => defectFailures }));
  return React.createElement('DefectsSection', props);
});
const listeners = new Map();
let confirmResult = false;
let submitted;
let confirmCount = 0;
let successfulSave = false;
let destination;
const navigation = new EventTarget();
const window = { navigation, addEventListener: (key, cb) => listeners.set(key, cb), removeEventListener: (key) => listeners.delete(key), confirm: () => { confirmCount++; return confirmResult; }, location: { origin: 'http://localhost', href: 'http://localhost/detalle' }, matchMedia: () => ({ matches: true }) };
const back = (cancelable = true) => {
  const event = new Event('navigate', { cancelable });
  Object.assign(event, { navigationType: 'traverse', destination: { sameDocument: true } });
  navigation.dispatchEvent(event);
  return event;
};
const document = { addEventListener() {}, removeEventListener() {} };
const mockedRequire = (name) => {
  if (name === 'react' || name === 'react/jsx-runtime') return nativeRequire(name);
  if (name === 'next/navigation') return { useRouter: () => ({ back() {}, push(value) { destination = value; }, refresh() {} }) };
  if (name === 'lucide-react' || name.startsWith('@/components/ui/')) return controls;
  if (name.endsWith('/userContext')) return { useUser: () => ({ user: { id: 1, name: 'Prueba', roles: ['Inspector'] } }) };
  if (name.endsWith('/inspectionBox')) return boxUtils;
  if (name.endsWith('/dateTimeUtils')) return dateUtils;
  if (name.endsWith('/guardHistoryTraversal')) return historyGuard;
  if (name.endsWith('/clientScope')) return { CLIENT_SCOPE_CHANGE_EVENT: 'argos:before-client-change' };
  if (name.includes('/actions/detalles-inspeccion.actions')) return { fetchInspectorsForSelect: async () => [], createInspectionDetail: async (data) => { submitted = data; createCount++; return successfulSave ? { success: true, id: 9, serial_numbers: [] } : { success: false, error: 'Prueba' }; } };
  if (name === './DefectsSection') return { DefectsSection };
  if (name === './PendingBoxes') return { PendingBoxes };
  if (name === './SerialNumbersInput') return { SerialNumbersInput: () => null };
  return nativeRequire(name);
};
const compiled = { exports: {} };
runInNewContext(ts.transpileModule(readFileSync(source, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText, { exports: compiled.exports, require: mockedRequire, window, document });
const metric = (root, label) => {
  const node = root.root.findAllByType('p').find((item) => item.children.join('') === label);
  assert.ok(node, label);
  return node.parent.findAllByType('p')[1].children.join('');
};

test('parent recomputes four totals, rate and defect warning on add, edit and removal', async () => {
  let root;
  const report = { id: 1, work_instruction_id: 1, inspection_mode: 'rate', inspection_rate_per_hour: 60, part_name: 'Pieza', client_name: 'Cliente', service_name: 'Servicio' };
  await act(async () => { root = create(React.createElement(compiled.exports.default, { initialMode: 'create', reportId: 1, inspectors: [], reports: [report] })); await new Promise((resolve) => setImmediate(resolve)); });
  const a = { client_id: 'a', serial_number: 'A', lot_number: '', inspected_pieces: 100, rejected_pieces: 4, accepted_pieces: 96, reworked_pieces: 3 };
  const b = { client_id: 'b', serial_number: 'B', lot_number: '', inspected_pieces: 20, rejected_pieces: 1, accepted_pieces: 19, reworked_pieces: 2 };
  const setBoxes = async (boxes) => act(async () => root.root.findByType('PendingBoxes').props.onChange(boxes));
  await setBoxes([a, b]);
  confirmResult = false;
  assert.equal(back().defaultPrevented, true);
  confirmResult = true;
  assert.equal(back().defaultPrevented, false);
  const goBack = root.root.findAllByType('Button').find((button) => button.props['aria-label'] === 'Volver a reportes');
  await act(async () => goBack.props.onClick());
  assert.equal(destination, '/reportes-inspeccion');
  // A no-op or failed router transition must not leave a permanent bypass.
  confirmResult = false;
  assert.equal(back().defaultPrevented, true);
  assert.equal(root.root.findByType('DefectsSection').props.rejectedPieces, 5);
  assert.equal(metric(root, 'Piezas inspeccionadas'), '120');
  assert.equal(metric(root, 'Horas estimadas'), '2.00 horas');
  await act(async () => root.root.findByType('DefectsSection').props.onTotalQuantityChange(5));
  assert.doesNotMatch(JSON.stringify(root.toJSON()), /no coincide con las piezas/);
  const totals = boxUtils.sumInspectionBoxes(root.root.findByType('PendingBoxes').props.boxes);
  assert.deepEqual(totals, { inspected_pieces: 120, accepted_pieces: 115, rejected_pieces: 5, reworked_pieces: 5 });
  const inputs = root.root.findAllByType('Input');
  const shift = inputs.find((input) => input.props.type === 'number');
  const dates = inputs.filter((input) => input.props.type === 'date');
  const times = inputs.filter((input) => input.props.type === 'time');
  await act(async () => {
    shift.props.onChange({ target: { value: '1' } });
    for (const input of dates) input.props.onChange({ target: { value: '2026-12-01' } });
    times[0].props.onChange({ target: { value: '08:00' } });
    times[1].props.onChange({ target: { value: '16:00' } });
  });
  const save = () => root.root.findAllByType('Button').find((button) => React.Children.toArray(button.props.children).includes('Guardar detalle'));
  await act(async () => { save().props.onClick(); await new Promise((resolve) => setImmediate(resolve)); });
  assert.deepEqual([submitted.inspected_pieces, submitted.rejected_pieces, submitted.accepted_pieces, submitted.reworked_pieces], [120, 5, 115, 5]);
  await setBoxes([{ ...a, inspected_pieces: 40, accepted_pieces: 36 }, b]);
  assert.equal(metric(root, 'Piezas inspeccionadas'), '60');
  assert.equal(metric(root, 'Horas estimadas'), '1.00 horas');
  await act(async () => { save().props.onClick(); await new Promise((resolve) => setImmediate(resolve)); });
  assert.deepEqual([submitted.inspected_pieces, submitted.rejected_pieces, submitted.accepted_pieces, submitted.reworked_pieces], [60, 5, 55, 5]);
  await setBoxes([b]);
  assert.equal(root.root.findByType('DefectsSection').props.rejectedPieces, 1);
  assert.equal(metric(root, 'Horas estimadas'), '0.33 horas');
  await act(async () => root.root.findByType('DefectsSection').props.onTotalQuantityChange(1));
  await act(async () => { save().props.onClick(); await new Promise((resolve) => setImmediate(resolve)); });
  assert.deepEqual([submitted.inspected_pieces, submitted.rejected_pieces, submitted.accepted_pieces, submitted.reworked_pieces], [20, 1, 19, 2]);
  successfulSave = true;
  confirmCount = 0;
  await act(async () => { save().props.onClick(); await new Promise((resolve) => setImmediate(resolve)); });
  assert.equal(destination, '/home');
  assert.equal(confirmCount, 0);
  // If the router does not navigate, the still-mounted form remains guarded.
  confirmResult = false;
  assert.equal(back().defaultPrevented, true);
  assert.equal(confirmCount, 1);
  successfulSave = false;
  confirmResult = false;
  const cancel = { defaultPrevented: false, detail: { discardPending: false }, preventDefault() { this.defaultPrevented = true; } };
  listeners.get('argos:before-client-change')(cancel);
  assert.equal(cancel.defaultPrevented, true);
  assert.equal(cancel.detail.discardPending, false);
  confirmResult = true;
  const accept = { defaultPrevented: false, detail: { discardPending: false }, preventDefault() { this.defaultPrevented = true; } };
  listeners.get('argos:before-client-change')(accept);
  assert.equal(accept.defaultPrevented, false);
  assert.equal(accept.detail.discardPending, true);
  await act(async () => root.unmount());
});


test('partial save identifies the existing detail and never creates it again', async () => {
  successfulSave = true;
  defectFailures = ['Golpe — caja 1, cantidad 2'];
  createCount = 0;
  let root;
  const report = { id: 1, work_instruction_id: 1, inspection_mode: 'full_time' };
  await act(async () => { root = create(React.createElement(compiled.exports.default, { initialMode: 'create', reportId: 1, inspectors: [], reports: [report] })); await new Promise(resolve => setImmediate(resolve)); });
  await act(async () => root.root.findByType('PendingBoxes').props.onChange([{ client_id: 'a', serial_number: 'A', lot_number: '', inspected_pieces: 3, rejected_pieces: 2, accepted_pieces: 1, reworked_pieces: 0 }]));
  const inputs = root.root.findAllByType('Input');
  await act(async () => {
    inputs.find(input => input.props.type === 'number').props.onChange({ target: { value: '1' } });
    inputs.filter(input => input.props.type === 'date').forEach(input => input.props.onChange({ target: { value: '2026-12-01' } }));
    const times = inputs.filter(input => input.props.type === 'time');
    times[0].props.onChange({ target: { value: '22:00' } });
    times[1].props.onChange({ target: { value: '06:00' } });
  });
  assert.match(JSON.stringify(root.toJSON()), /termina al día siguiente/);
  assert.match(JSON.stringify(root.toJSON()), /8 horas trabajadas/);
  const save = root.root.findAllByType('Button').find(button => React.Children.toArray(button.props.children).includes('Guardar detalle'));
  await act(async () => { save.props.onClick(); await new Promise(resolve => setImmediate(resolve)); });
  assert.equal(createCount, 1);
  assert.match(JSON.stringify(root.toJSON()), /Guardado parcial/);
  assert.match(JSON.stringify(root.toJSON()), /Golpe — caja 1, cantidad 2/);
  assert.match(JSON.stringify(root.toJSON()), /comprueba qué defectos/);
  assert.equal(root.root.findAllByType('Button').some(button => React.Children.toArray(button.props.children).includes('Guardar detalle')), false);
  await act(async () => root.root.findByType('Button').props.onClick());
  assert.equal(destination, '/detalles-inspeccion/9');
  assert.equal(createCount, 1);
  await act(async () => root.unmount());
  defectFailures = [];
  successfulSave = false;
});
