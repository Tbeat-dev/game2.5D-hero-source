import assert from 'node:assert/strict';
import test from 'node:test';
import { formatUiLogReport, UI_LOG_CAPACITY, UiLogBuffer } from './uiLog';

test('UiLogBuffer enforces 200-entry ring capacity and notifies subscribers', () => {
  const buf = new UiLogBuffer(UI_LOG_CAPACITY);
  const received: string[] = [];
  const unsub = buf.subscribe((entry) => received.push(entry.action));

  for (let i = 0; i < 225; i++) {
    buf.push({
      screen: 'lobby',
      action: `act-${i}`,
      state: 'mode=pve',
      level: 'event',
    });
  }

  assert.equal(buf.size(), 200);
  const entries = buf.getEntries();
  assert.equal(entries[0].action, 'act-25');
  assert.equal(entries[199].action, 'act-224');
  assert.equal(received.length, 225);

  unsub();
  buf.push({ screen: 'select', action: 'after-unsub', state: '', level: 'warn' });
  assert.equal(received.length, 225);
  assert.equal(buf.getEntries()[199].action, 'after-unsub');
});

test('formatUiLogReport includes version, viewport, userAgent, and entries without leaking network calls', () => {
  const buf = new UiLogBuffer(10);
  buf.push({
    ts: '2026-12-22T00:00:00.000Z',
    screen: 'ingame',
    action: 'console.error',
    state: 'mode=pvp,hero=zoro',
    level: 'error',
    message: 'boom',
  });
  const text = formatUiLogReport(buf.getEntries(), {
    version: 'abc1234',
    viewport: { width: 1280, height: 720 },
    userAgent: 'TestAgent/1.0',
  });
  assert.match(text, /Version: abc1234/);
  assert.match(text, /Viewport: 1280x720/);
  assert.match(text, /UserAgent: TestAgent\/1\.0/);
  assert.match(text, /\[ERROR\] \[ingame\] console\.error.*boom/);
});
