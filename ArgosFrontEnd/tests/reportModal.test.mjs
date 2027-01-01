import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import React from 'react';
import { act, create } from 'react-test-renderer';
import ts from 'typescript';
import { formatDateDisplay, toDateInputValue } from '../src/lib/dateTimeUtils.ts';
import { isInspectorOnly, isManagerOrAbove } from '../src/lib/constants/roles.ts';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const source = new URL('../src/app/(protected)/reportes-inspeccion/_components/ReportModal.tsx', import.meta.url);
const nativeRequire = createRequire(source);
const controls = new Proxy({}, { get: (_, name) => name === '__esModule' ? true : ({ children, ...props }) => React.createElement(String(name), props, children) });
const actions = {};
const router = { push() {} };
let roles = ['Inspector'];
const mockedRequire = (name) => {
  if (name === 'react' || name === 'react/jsx-runtime') return nativeRequire(name);
  if (name === 'next/navigation') return { useRouter: () => router };
  if (name === 'next/link') return { __esModule: true, default: controls.Link };
  if (name === 'lucide-react') return controls;
  if (name.includes('/actions/reportes-inspeccion.actions')) return actions;
  if (name.endsWith('/dateTimeUtils')) return { toDateInputValue, formatDateDisplay };
  if (name.endsWith('/userContext')) return { useUser: () => ({ user: { roles } }) };
  if (name.endsWith('/constants/roles')) return { isInspectorOnly, isManagerOrAbove };
  if (name.startsWith('@/components/ui/')) return controls;
  return nativeRequire(name);
};
const compiled = { exports: {} };
runInNewContext(ts.transpileModule(readFileSync(source, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText, { exports: compiled.exports, require: mockedRequire });
const ReportModal = compiled.exports.default;
const wait = () => new Promise((resolve) => setImmediate(resolve));
const deferred = () => { let resolve; let reject; const promise = new Promise((res, rej) => { resolve = res; reject = rej; }); return { promise, resolve, reject }; };
const report = (id, inspections = []) => ({ success: true, data: { report: { id, work_instruction_id: 1, start_date: '2026-12-01', client_name: 'Cliente', part_name: 'Pieza', service_name: 'Servicio' }, inspections } });
const option = { id: 1, start_date: '2026-12-01', inspection_mode: 'rate', part_name: 'Pieza', client_name: 'Cliente', service_name: 'Servicio' };
const props = (id = 1, mode = 'view') => ({ reportId: id, mode, open: true, onOpenChange() {} });
const textOf = (root) => JSON.stringify(root.toJSON());
const setup = async (p = props()) => { let root; await act(async () => { root = create(React.createElement(ReportModal, p)); await wait(); }); return root; };
const clean = async (root) => act(async () => root.unmount());

test('failed initial load hides captures and edit actions; retry loads the requested report', async () => {
  for (const mode of ['view', 'edit']) {
    let attempts = 0;
    actions.fetchWorkInstructionsForSelect = async () => ({ options: [option] });
    actions.getInspectionReportDetails = async () => ++attempts === 1 ? { success: false, status: 503, error: 'Fallo temporal' } : report(1);
    const root = await setup(props(1, mode));
    assert.match(textOf(root), /Fallo temporal/);
    assert.doesNotMatch(textOf(root), /Capturas del reporte|Agregar captura|Guardar cambios|Exportar Excel/);
    await act(async () => { root.root.findAllByType('Button').find((button) => button.props.children === 'Reintentar').props.onClick(); await wait(); });
    assert.match(textOf(root), /Capturas del reporte/);
    assert.match(textOf(root), /Este reporte aún no tiene capturas/);
    await clean(root);
  }
});

test('a late response cannot replace the newly requested report', async () => {
  const first = deferred();
  actions.fetchWorkInstructionsForSelect = async () => ({ options: [option] });
  actions.getInspectionReportDetails = (id) => id === 1 ? first.promise : Promise.resolve(report(2, [{ id: 42, serial_numbers: [], inspector_name: 'Inspector', inspection_date: '2026-12-01', shift: '1' }]));
  const root = await setup();
  await act(async () => { root.update(React.createElement(ReportModal, props(2))); await wait(); });
  await act(async () => { first.resolve(report(1)); await wait(); });
  assert.match(textOf(root), /1 detalle registrado/);
  assert.doesNotMatch(textOf(root), /Este reporte aún no tiene capturas/);
  await clean(root);
});

test('closing a loading report and opening create ignores the late report response', async () => {
  const pending = deferred();
  actions.getInspectionReportDetails = () => pending.promise;
  actions.fetchWorkInstructionsForSelect = async () => ({ options: [option] });
  const root = await setup();
  await act(async () => { root.update(React.createElement(ReportModal, { ...props(), open: false })); await wait(); });
  await act(async () => { root.update(React.createElement(ReportModal, props(null, 'create'))); await wait(); });
  const verifyCreate = () => {
    assert.doesNotMatch(textOf(root), /Cargando reporte/);
    assert.match(textOf(root), /Selecciona una instrucción/);
    const createButton = root.root.findAllByType('Button').find((button) => button.props['aria-busy'] !== undefined);
    assert.ok(createButton);
    assert.equal(createButton.props.disabled, false);
  };
  verifyCreate();
  await act(async () => { pending.resolve(report(1)); await wait(); });
  verifyCreate();
  assert.doesNotMatch(textOf(root), /Capturas del reporte/);
  await clean(root);
});

test('instruction transport rejection ends loading and retry succeeds', async () => {
  let attempts = 0;
  actions.fetchWorkInstructionsForSelect = async () => { if (++attempts === 1) throw new Error('offline'); return { options: [option] }; };
  const root = await setup(props(null, 'create'));
  assert.match(textOf(root), /No fue posible cargar las instrucciones/);
  const retry = root.root.findAllByType('Button').find((button) => React.Children.toArray(button.props.children).includes('Reintentar'));
  await act(async () => { retry.props.onClick(); await wait(); });
  assert.doesNotMatch(textOf(root), /No fue posible cargar las instrucciones/);
  assert.match(textOf(root), /Selecciona una instrucción/);
  await clean(root);
});

test('closing the modal discards a late instruction response', async () => {
  const old = deferred();
  let attempts = 0;
  actions.fetchWorkInstructionsForSelect = () => ++attempts === 1 ? old.promise : Promise.resolve({ options: [option] });
  const root = await setup(props(null, 'create'));
  await act(async () => { root.update(React.createElement(ReportModal, { ...props(null, 'create'), open: false })); await wait(); });
  await act(async () => { root.update(React.createElement(ReportModal, props(null, 'create'))); await wait(); });
  await act(async () => { old.resolve({ options: [{ ...option, part_name: 'Dato anterior' }] }); await wait(); });
  assert.match(textOf(root), /Pieza/);
  assert.doesNotMatch(textOf(root), /Dato anterior/);
  await clean(root);
});

test('saving failure preserves edit fields and loaded captures', async () => {
  actions.fetchWorkInstructionsForSelect = async () => ({ options: [option] });
  actions.getInspectionReportDetails = async () => report(1);
  actions.updateInspectionReport = async () => ({ success: false, error: 'No se guardó' });
  const root = await setup(props(1, 'edit'));
  await act(async () => { root.root.findByProps({ id: 'startDate' }).props.onChange({ target: { value: '2026-12-02' } }); });
  const save = root.root.findAllByType('Button').find((button) => button.props.children === 'Guardar cambios');
  await act(async () => { save.props.onClick(); await wait(); });
  assert.match(textOf(root), /No se guardó/);
  assert.equal(root.root.findByProps({ id: 'startDate' }).props.value, '2026-12-02');
  assert.match(textOf(root), /Capturas del reporte/);
  await clean(root);
});

test('supervisors can find and open a capture by its data within the selected report', async () => {
  const opened = [];
  const push = router.push;
  router.push = (path) => opened.push(path);
  roles = ['Manager'];
  actions.getInspectionReportDetails = async (id) => report(id, [
    { id: 42, serial_numbers: [{ serial_number: 'XA-790', lot_number: 'LOTE-8' }], inspector_name: 'María Ruiz', inspection_date: '2026-12-30', shift: '2' },
    { id: 57, serial_numbers: [], lot_number: 'HIST-1', inspector_name: 'Andrés Pérez', inspection_date: '2026-12-31', shift: '1' },
  ]);
  const root = await setup();
  const changeSearch = (value) => act(async () => root.root.findByProps({ id: 'report-capture-search' }).props.onChange({ target: { value } }));
  const displayedDetails = () => root.root.findAllByType('button').map((button) => button.findAllByType('p')[0].children.join(''));
  try {
    for (const query of ['maria', 'turno 2', '2026-12-30', 'detalle #42', 'xa-790', 'lote-8']) {
      await changeSearch(query);
      assert.deepEqual(displayedDetails(), ['Detalle #42']);
    }
    assert.match(textOf(root), /Serie XA-790 · Lote LOTE-8/);
    await act(async () => root.root.findByType('button').props.onClick());
    assert.deepEqual(opened, ['/detalles-inspeccion/42']);

    await changeSearch('31-dic-2026');
    assert.deepEqual(displayedDetails(), ['Detalle #57']);
    await changeSearch('hist-1');
    assert.match(textOf(root), /Lote HIST-1/);
    await changeSearch('inexistente');
    assert.match(textOf(root), /No hay capturas que coincidan con la búsqueda/);
    await act(async () => root.root.findAllByType('Button').find((button) => button.props.children === 'Limpiar búsqueda').props.onClick());
    assert.equal(root.root.findAllByType('button').length, 2);

    await changeSearch('inexistente');
    roles = ['Admin', 'Inspector'];
    await act(async () => { root.update(React.createElement(ReportModal, props(2))); await wait(); });
    assert.equal(root.root.findByProps({ id: 'report-capture-search' }).props.value, '');
    assert.equal(root.root.findAllByType('button').length, 2);

    roles = ['Inspector'];
    await act(async () => root.update(React.createElement(ReportModal, props(2))));
    assert.equal(root.root.findAllByProps({ id: 'report-capture-search' }).length, 0);
    assert.equal(root.root.findAllByType('button').length, 2);
  } finally {
    roles = ['Inspector'];
    router.push = push;
    await clean(root);
  }
});
