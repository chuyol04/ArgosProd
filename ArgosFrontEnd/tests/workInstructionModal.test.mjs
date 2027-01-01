import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import React from 'react';
import { act, create } from 'react-test-renderer';
import ts from 'typescript';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const source = new URL('../src/app/(protected)/instrucciones-trabajo/_components/WorkInstructionModal.tsx', import.meta.url);
const nativeRequire = createRequire(source);
const controls = new Proxy({}, { get: (_, name) => name === '__esModule' ? true : ({ children, ...props }) => React.createElement(String(name), props, children) });
const actions = {
  fetchServicesForSelect: async () => [{ id: 1, name: 'Servicio', client_name: 'Cliente' }],
  fetchPartsForSelect: async () => [],
  fetchUsersForSelect: async () => [{ id: 2, name: 'Inspector' }],
};
const mockedRequire = (name) => {
  if (name === 'react' || name === 'react/jsx-runtime') return nativeRequire(name);
  if (name.startsWith('@/components/ui/')) return controls;
  if (name.endsWith('/instrucciones-trabajo.actions')) return actions;
  if (name.endsWith('/incidents.actions')) return { fetchDefects: async () => [{ id: 3, name: 'Defecto' }] };
  if (name.endsWith('/defects.actions')) return {};
  if (name.endsWith('/fileUpload')) return { uploadFile: async () => 'media-1' };
  if (name === './WorkInstructionFiles') return { WorkInstructionFiles: controls.WorkInstructionFiles };
  return nativeRequire(name);
};
const compiled = { exports: {} };
runInNewContext(ts.transpileModule(readFileSync(source, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText, { exports: compiled.exports, require: mockedRequire });

test('partial creation identifies unconfirmed items and opens the saved instruction', async () => {
  const calls = [];
  actions.createWorkInstruction = async () => { calls.push(['create']); return { success: true, id: 27 }; };
  actions.updateWorkInstructionCollaborators = async (id, ids) => { calls.push(['collaborators', id, ...ids]); return { success: false }; };
  actions.updateWorkInstructionDefects = async (id, ids) => { calls.push(['defects', id, ...ids]); return { success: true }; };
  actions.addWorkInstructionEvidence = async (id, media) => { calls.push(['document', id, media]); return { success: false }; };
  let edited;
  let closed = false;
  let view;
  await act(async () => {
    view = create(React.createElement(compiled.exports.default, {
      open: true, defaultServiceId: 1,
      onOpenChange: () => { closed = true; },
      onEditCreatedInstruction: (id) => { edited = id; },
    }));
  });
  try {
    const input = (id) => view.root.findAllByType('Input').find((item) => item.props.id === id);
    const checkbox = (id) => view.root.findAllByType('Checkbox').find((item) => item.props.id === id);
    await act(async () => {
      input('part_name').props.onChange({ target: { value: 'Pieza' } });
      input('start_date').props.onChange({ target: { value: '2026-12-31' } });
      input('inspection_rate_per_hour').props.onChange({ target: { value: '120' } });
      checkbox('user-2').props.onCheckedChange(true);
      checkbox('defect-3').props.onCheckedChange(true);
      view.root.findByType('WorkInstructionFiles').props.onQueuedMainFileChange({ name: 'IT.pdf' });
    });
    await act(async () => view.root.findByType('form').props.onSubmit({ preventDefault() {} }));
    assert.deepEqual(calls, [['create'], ['collaborators', 27, 2], ['defects', 27, 3], ['document', 27, 'media-1']]);
    assert.equal(closed, false);
    const alert = view.root.findByProps({ role: 'alert' });
    assert.match(JSON.stringify(alert.findAllByType('p').map((item) => item.children)), /#.*27/);
    assert.deepEqual(alert.findAllByType('li').map((item) => item.children.join('')), ['Colaboradores', 'Documento: IT.pdf']);
    assert.equal(view.root.findAllByType('form').length, 0);
    await act(async () => view.root.findAllByType('Button').find((item) => item.props.children === 'Abrir instrucción').props.onClick());
    assert.equal(edited, 27);
    assert.equal(calls.filter(([kind]) => kind === 'create').length, 1);
  } finally {
    await act(async () => view.unmount());
  }
});
