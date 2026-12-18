import test from 'node:test';
import assert from 'node:assert/strict';
import { guardHistoryTraversal } from '../src/lib/guardHistoryTraversal.ts';

test('guards only cancelable same-document traversals and removes its listener', () => {
  const navigation = new EventTarget();
  let dirty = true;
  let accept = false;
  let prompts = 0;
  const stop = guardHistoryTraversal(navigation, () => dirty, () => { prompts++; return accept; });
  const navigate = (type, cancelable, sameDocument) => {
    const event = new Event('navigate', { cancelable });
    Object.assign(event, { navigationType: type, destination: { sameDocument } });
    navigation.dispatchEvent(event);
    return event.defaultPrevented;
  };
  assert.equal(navigate('traverse', true, true), true);
  accept = true;
  assert.equal(navigate('traverse', true, true), false);
  assert.equal(navigate('traverse', false, true), false);
  assert.equal(navigate('traverse', true, false), false);
  assert.equal(navigate('push', true, true), false);
  dirty = false;
  assert.equal(navigate('traverse', true, true), false);
  assert.equal(prompts, 2);
  stop();
  dirty = true;
  assert.equal(navigate('traverse', true, true), false);
  assert.equal(prompts, 2);
  assert.doesNotThrow(() => guardHistoryTraversal(undefined, () => true, () => false)());
});
