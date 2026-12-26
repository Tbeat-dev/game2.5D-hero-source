import assert from 'node:assert/strict';
import test from 'node:test';
import { isE2eHookEnabled, parseE2eSeed } from './e2eHook';

test('E2E hook is strictly disabled in production builds without VITE_E2E flag', () => {
  assert.equal(isE2eHookEnabled({ mode: 'production', search: '?e2e=1&seed=123' }), false);
  assert.equal(isE2eHookEnabled({ mode: 'production', viteE2e: '0', search: '?e2e=1' }), false);
  assert.equal(isE2eHookEnabled({ mode: 'production', viteE2e: undefined, search: '' }), false);
  assert.equal(isE2eHookEnabled({ mode: 'development', search: '?e2e=1' }), false);
});

test('E2E hook enables only with build flag + query param or MODE === test', () => {
  assert.equal(isE2eHookEnabled({ mode: 'development', viteE2e: '1', search: '' }), false);
  assert.equal(isE2eHookEnabled({ mode: 'development', viteE2e: '1', search: '?e2e=0' }), false);
  assert.equal(isE2eHookEnabled({ mode: 'development', viteE2e: '1', search: '?e2e=1' }), true);
  assert.equal(isE2eHookEnabled({ mode: 'production', viteE2e: 'true', search: '?e2e=1' }), true);
  assert.equal(isE2eHookEnabled({ mode: 'test', search: '' }), true);
});

test('parseE2eSeed parses valid seeds and rejects empty/invalid inputs', () => {
  assert.equal(parseE2eSeed('?e2e=1&seed=123'), 123);
  assert.equal(parseE2eSeed('?seed=0'), 0);
  assert.equal(parseE2eSeed('?seed=-42'), 42);
  assert.equal(parseE2eSeed('?seed='), null);
  assert.equal(parseE2eSeed('?seed=abc'), null);
  assert.equal(parseE2eSeed(''), null);
});
