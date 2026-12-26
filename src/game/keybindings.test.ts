import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_KEY_BINDINGS,
  formatKeyCodeLabel,
  KEYBIND_ORDER,
  rebindKeyAction,
  sanitizeKeyBindings,
} from './keybindings';

test('rebindKeyAction swaps conflicting keys without leaving duplicates', () => {
  const swapped = rebindKeyAction(DEFAULT_KEY_BINDINGS, 'skillQ', 'KeyE');
  assert.equal(swapped.skillQ, 'KeyE');
  assert.equal(swapped.skillE, 'KeyQ');
  const unique = new Set(KEYBIND_ORDER.map((a) => swapped[a]));
  assert.equal(unique.size, KEYBIND_ORDER.length);
});

test('sanitizeKeyBindings resolves duplicates and malformed payloads safely', () => {
  const cleaned = sanitizeKeyBindings({
    skillQ: 'KeyX',
    skillE: 'KeyX',
    skillR: '',
  });
  assert.equal(cleaned.skillQ, 'KeyX');
  assert.notEqual(cleaned.skillE, 'KeyX');
  assert.ok(cleaned.skillR.length > 0);
  const unique = new Set(KEYBIND_ORDER.map((a) => cleaned[a]));
  assert.equal(unique.size, KEYBIND_ORDER.length);

  assert.deepEqual(sanitizeKeyBindings(null), DEFAULT_KEY_BINDINGS);
});

test('formatKeyCodeLabel produces readable key labels', () => {
  assert.equal(formatKeyCodeLabel('KeyQ'), 'Q');
  assert.equal(formatKeyCodeLabel('Space'), 'SPACE');
  assert.equal(formatKeyCodeLabel('ArrowUp'), '↑');
  assert.equal(formatKeyCodeLabel('Digit1'), '1');
});
