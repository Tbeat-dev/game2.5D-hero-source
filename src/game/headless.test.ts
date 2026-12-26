import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { createHeadlessEngine } from './engine';
import { ScriptedInputSource, type InputScriptEntry } from './platform';
import { createRng } from './rng';
import type { GameMode } from './types';

function hashSnapshot(snap: unknown): string {
  return createHash('sha256').update(JSON.stringify(snap)).digest('hex');
}

function buildScript(): InputScriptEntry[] {
  return [
    { frame: 0, keys: ['KeyD'], aim: { x: 1080, y: 720 } },
    { frame: 30, keys: ['KeyD', 'Space'], aim: { x: 1120, y: 700 } },
    { frame: 60, keys: [], press: ['KeyQ'], aim: { x: 1140, y: 700 } },
    { frame: 120, keys: ['KeyW', 'Space'], aim: { x: 1140, y: 660 } },
    { frame: 180, keys: [], press: ['KeyE'], aim: { x: 1160, y: 680 } },
    { frame: 240, keys: ['KeyS', 'Space'], aim: { x: 1100, y: 740 } },
    { frame: 300, keys: [], press: ['KeyR'], aim: { x: 1120, y: 720 } },
    { frame: 360, keys: ['Space'], aim: { x: 1100, y: 720 } },
    { frame: 480, keys: [], aim: { x: 1060, y: 720 } },
  ];
}

test('createRng is deterministic and supports getState/setState', () => {
  const a = createRng(42);
  const b = createRng(42);
  const seqA = [a.next(), a.next(), a.next(), a.range(10, 20), a.int(1, 6)];
  const seqB = [b.next(), b.next(), b.next(), b.range(10, 20), b.int(1, 6)];
  assert.deepEqual(seqA, seqB);

  const saved = a.getState();
  const next1 = a.next();
  const next2 = a.next();
  a.setState(saved);
  assert.equal(a.next(), next1);
  assert.equal(a.next(), next2);
});

for (const mode of ['pve', 'pvp', 'training'] as GameMode[]) {
  test(`headless engine runs 600 frames deterministically in '${mode}' mode`, () => {
    const dt = 1 / 60;
    const run = (seed: number) => {
      const engine = createHeadlessEngine({
        seed,
        mode,
        hero: 'apocalypse',
        botHero: 'apocalypse',
        input: new ScriptedInputSource(buildScript()),
      });
      const initialRng = engine.getRngState();
      let lastDigest = '';
      for (let f = 0; f < 600; f++) {
        const snapNow = engine.getSnapshot();
        const target =
          mode === 'pvp'
            ? snapNow.bot
            : snapNow.enemies.find((e) => e.hp > 0) ?? null;
        if (target) {
          const dx = target.x - snapNow.player.x;
          const dy = target.y - snapNow.player.y;
          const len = Math.hypot(dx, dy);
          engine.applyInputFrame({
            aimX: target.x,
            aimY: target.y,
            mobileMoveX: len > 130 ? dx / len : 0,
            mobileMoveY: len > 130 ? dy / len : 0,
            wantsBasic: true,
          });
        }
        engine.step(dt);
        if (f === 120 || f === 300 || f === 599) {
          lastDigest = `${lastDigest}:${hashSnapshot(engine.getSnapshot())}`;
        }
      }
      const snap = engine.getSnapshot();
      const rngState = engine.getRngState();
      engine.destroy();
      return {
        digest: hashSnapshot(snap),
        traceDigest: lastDigest,
        rngState,
        rngMoved: rngState !== initialRng,
        json: JSON.stringify(snap),
      };
    };

    const r1 = run(20261222);
    const r2 = run(20261222);
    assert.equal(r1.digest, r2.digest, `same seed must match byte-for-byte in ${mode}`);
    assert.equal(r1.traceDigest, r2.traceDigest, `checkpoints must match in ${mode}`);
    assert.equal(r1.json, r2.json);
    assert.equal(r1.rngState, r2.rngState);
    assert.equal(r1.rngMoved, true, `simulation rng should be exercised during combat in ${mode}`);

    const rDiff = run(99999991);
    assert.notEqual(
      r1.traceDigest,
      rDiff.traceDigest,
      `different seeds must produce different results in ${mode}`
    );
  });
}
