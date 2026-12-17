import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import React from 'react';
import { act, create } from 'react-test-renderer';
import ts from 'typescript';
import { calculateAccepted, validateInspectionBox, pendingBoxKey } from '../src/lib/inspectionBox.ts';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const source = new URL('../src/app/(protected)/detalles-inspeccion/_components/SerialNumbersInput.tsx', import.meta.url);
const nativeRequire = createRequire(source);
const controls = new Proxy({}, { get: (_, name) => name === '__esModule' ? true : ({ children, ...props }) => React.createElement(String(name), props, children) });
const mockedRequire = (name) => {
  if (name === 'react' || name === 'react/jsx-runtime') return nativeRequire(name);
  if (name === 'lucide-react' || name.startsWith('@/components/ui/')) return controls;
  if (name.endsWith('/inspectionBox')) return { calculateAccepted, validateInspectionBox };
  if (name.includes('/actions/detalles-inspeccion.actions')) return {};
  return nativeRequire(name);
};
const compiled = { exports: {} };
runInNewContext(ts.transpileModule(readFileSync(source, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
}).outputText, { exports: compiled.exports, require: mockedRequire });

test('editing a pending box keeps its identity and updates accepted pieces', async () => {
  const original = { client_id: 'box-1', serial_number: '', lot_number: 'LOTE', inspected_pieces: 10, rejected_pieces: 2, accepted_pieces: 8, reworked_pieces: 0 };
  let updated;
  let root;
  await act(async () => { root = create(React.createElement(compiled.exports.SerialNumbersInput, { inspectionDetailId: null, pendingValues: [original], onPendingValuesChange: (value) => { updated = value; } })); });
  const inputs = root.root.findAllByType('Input');
  const pendingRejected = inputs.find((input) => input.props.value === 2 && input.props.type === 'number');
  assert.ok(pendingRejected);
  await act(async () => pendingRejected.props.onChange({ target: { value: '3' } }));
  assert.equal(updated[0].client_id, original.client_id);
  assert.equal(pendingBoxKey(updated[0]), pendingBoxKey(original));
  assert.equal(updated[0].accepted_pieces, 7);
  await act(async () => root.unmount());
});
