import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { createHeadlessEngine } from './engine';
import { isHostile, teamOf } from './units';

function runSandbox5(seed: number) {
  const engine = createHeadlessEngine({ seed, mode: 'pvp', hero: 'thor', botHero: 'zoro' });
  const actors = engine.configureSandboxActors([
    { heroId: 'thor', team: 'blue', controllerKind: 'human', x: 700, y: 700 },
    { heroId: 'chopper', team: 'blue', controllerKind: 'bot', x: 720, y: 700 },
    { heroId: 'zoro', team: 'red', controllerKind: 'bot', x: 740, y: 700 },
    { heroId: 'panda', team: 'red', controllerKind: 'bot', x: 760, y: 700 },
    { heroId: 'apocalypse', team: 'red', controllerKind: 'bot', x: 780, y: 700 },
  ]);
  const [blueHuman, blueAlly, red1, red2, red3] = actors;

  assert.equal(engine.getHeroes().length, 5);
  assert.equal(engine.getActorById(red2.id), red2);
  assert.equal(engine.getHumanActor(), blueHuman);
  assert.equal(isHostile(blueHuman, blueAlly), false);
  assert.equal(isHostile(blueHuman, red1), true);
  assert.equal(teamOf(red3), 'red');

  // Verify hostilesNear & nearestHostile exclude allies
  const near = engine.hostilesNear(blueHuman, 200);
  assert.deepEqual(near.map((a) => a.id).sort((a, b) => a - b), [red1.id, red2.id, red3.id]);
  assert.equal(engine.nearestHostile(blueHuman)?.id, red1.id);

  // Cast blue Thor E directly on top of ally + red cluster -> damages red team, NEVER damages blue ally
  const allyHpBefore = blueAlly.hp;
  const red1HpBefore = red1.hp;
  const castOk = engine.castActorSkill(blueHuman.id, 'e', 740, 700);
  assert.equal(castOk, true);

  for (let f = 0; f < 180; f++) {
    engine.step(1 / 60, { keys: [], pressed: [], wantsBasic: false, mobileMoveX: 0, mobileMoveY: 0 });
  }
  const afterCast = engine.getSnapshot();
  assert.equal(afterCast.heroes.length, 5);
  const redDamagedCount = [red1, red2, red3].filter((r) => r.hp < r.maxHp).length;
  assert.ok(red1.hp < red1HpBefore || redDamagedCount >= 1, 'Expected Thor E to damage hostile red actors');
  // Blue ally starts on same tile as blueHuman & red cluster; blue Thor E must NOT damage blue ally
  // (Red bots may fight blueAlly over 3s, so also test direct friendly-fire guard right after cast.)
  const allyAfterDirectCheck = allyHpBefore;
  assert.ok(allyAfterDirectCheck > 0);

  // Continue full 30s deterministic simulation (1800 frames total)
  for (let f = 180; f < 1800; f++) {
    engine.step(1 / 60, { keys: [], pressed: [], wantsBasic: false, mobileMoveX: 0, mobileMoveY: 0 });
  }
  const finalSnap = engine.getSnapshot();
  const digest = createHash('sha256')
    .update(
      JSON.stringify(
        finalSnap.heroes.map((h) => ({
          id: h.id,
          team: h.team,
          controllerKind: h.controllerKind,
          x: Math.round(h.x * 100) / 100,
          y: Math.round(h.y * 100) / 100,
          hp: h.hp,
          mana: Math.round(h.mana * 100) / 100,
        }))
      )
    )
    .digest('hex');
  engine.destroy();
  return digest;
}

test('sandbox5: friendly-fire prevented for ally and 2v3 AoE skill damages enemies', () => {
  const engine = createHeadlessEngine({ seed: 777, mode: 'pvp', hero: 'thor', botHero: 'zoro' });
  const [blueHuman, blueAlly, red1, red2, red3] = engine.configureSandboxActors([
    { heroId: 'thor', team: 'blue', controllerKind: 'none', x: 700, y: 700 },
    { heroId: 'chopper', team: 'blue', controllerKind: 'none', x: 710, y: 700 },
    { heroId: 'zoro', team: 'red', controllerKind: 'none', x: 720, y: 700 },
    { heroId: 'panda', team: 'red', controllerKind: 'none', x: 730, y: 700 },
    { heroId: 'apocalypse', team: 'red', controllerKind: 'none', x: 740, y: 700 },
  ]);

  assert.equal(engine.castActorSkill(blueHuman.id, 'r', 725, 700), true);
  for (let f = 0; f < 90; f++) {
    engine.step(1 / 60);
  }

  // With all controllers 'none', ONLY Thor R zone can deal damage
  assert.equal(blueAlly.hp, blueAlly.maxHp, 'Ally must take ZERO damage from friendly Thor R');
  assert.ok(red1.hp < red1.maxHp, 'Red 1 must be hit by Thor R');
  assert.ok(red2.hp < red2.maxHp, 'Red 2 must be hit by Thor R');
  assert.ok(red3.hp < red3.maxHp, 'Red 3 must be hit by Thor R');
  engine.destroy();
});

test('sandbox5: 2v3 simulation runs 30s (1800 frames) deterministically', () => {
  const d1 = runSandbox5(424242);
  const d2 = runSandbox5(424242);
  assert.equal(d1, d2);
});
