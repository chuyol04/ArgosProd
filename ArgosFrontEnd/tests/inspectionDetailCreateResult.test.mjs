import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const source = new URL('../src/app/(protected)/detalles-inspeccion/actions/detalles-inspeccion.actions.ts', import.meta.url);
const nativeRequire = createRequire(source);
let response;
let failCache = false;
const compiled = { exports: {} };
runInNewContext(ts.transpileModule(readFileSync(source, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
  exports: compiled.exports,
  require: (name) => name === 'next/headers' ? { cookies: async () => ({ get: () => ({ value: 'test' }) }) } : name === 'next/cache' ? { revalidatePath: () => { if (failCache) throw Error('cache'); } } : nativeRequire(name),
  process: { env: { EXPRESS_BASE_URL: 'http://localhost' } },
  fetch: async () => { if (response instanceof Error) throw response; return response; },
  console: { error() {} },
});

test('create distinguishes rejection, uncertainty and confirmed save with cache failure', async () => {
  response = { ok: false, status: 400, json: async () => ({ success: false, motive: 'Inválido' }) };
  assert.equal((await compiled.exports.createInspectionDetail({})).uncertain, false);
  response = new Error('network');
  assert.equal((await compiled.exports.createInspectionDetail({})).uncertain, true);
  response = { ok: true, status: 200, json: async () => { throw Error('bad JSON'); } };
  assert.equal((await compiled.exports.createInspectionDetail({})).uncertain, true);
  response = { ok: false, status: 500, json: async () => ({ success: false }) };
  assert.equal((await compiled.exports.createInspectionDetail({})).uncertain, true);
  response = { ok: true, status: 200, json: async () => ({ success: true, id: 9, serial_numbers: [] }) };
  failCache = true;
  const saved = await compiled.exports.createInspectionDetail({});
  assert.equal(saved.success, true);
  assert.equal(saved.id, 9);
});
