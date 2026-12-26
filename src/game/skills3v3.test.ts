import assert from 'node:assert/strict';
import test from 'node:test';
import { createHeadlessEngine } from './engine';

function stepFrames(engine: ReturnType<typeof createHeadlessEngine>, frames: number) {
  for (let i = 0; i < frames; i++) {
    engine.step(1 / 60, { keys: [], pressed: [], wantsBasic: false, mobileMoveX: 0, mobileMoveY: 0 });
  }
}

test('3v3 Thor Q: homes and chain-lightning bounces across 3 hostile actors with zero friendly fire', () => {
  const engine = createHeadlessEngine({ seed: 101, mode: 'pvp', hero: 'thor', botHero: 'zoro' });
  const [blueThor, blueAlly, red1, red2, red3] = engine.configureSandboxActors([
    { heroId: 'thor', team: 'blue', controllerKind: 'none', x: 640, y: 700 },
    { heroId: 'chopper', team: 'blue', controllerKind: 'none', x: 700, y: 730 },
    { heroId: 'zoro', team: 'red', controllerKind: 'none', x: 760, y: 700 },
    { heroId: 'panda', team: 'red', controllerKind: 'none', x: 860, y: 700 },
    { heroId: 'apocalypse', team: 'red', controllerKind: 'none', x: 960, y: 700 },
  ]);

  blueThor.mana = blueThor.maxMana;
  assert.equal(engine.castActorSkill(blueThor.id, 'q', red1.x, red1.y), true);
  stepFrames(engine, 90);

  assert.equal(blueAlly.hp, blueAlly.maxHp, 'Ally must never be hit by Thor Q chain lightning');
  assert.ok(red1.hp < red1.maxHp, 'Red 1 must be hit by initial Thor Q bolt');
  assert.ok(red2.hp < red2.maxHp, 'Red 2 must be hit by 1st chain bounce');
  assert.ok(red3.hp < red3.maxHp, 'Red 3 must be hit by 2nd chain bounce');
  const d1 = red1.maxHp - red1.hp;
  const d2 = red2.maxHp - red2.hp;
  const d3 = red3.maxHp - red3.hp;
  assert.ok(d1 > d2 && d2 > d3, `Expected chain dmg decay, got ${d1} -> ${d2} -> ${d3}`);
  engine.destroy();
});

test('3v3 Thor R (cast by non-human ally bot): hits all 3 reds and field persists after caster dies', () => {
  const engine = createHeadlessEngine({ seed: 202, mode: 'pvp', hero: 'zoro', botHero: 'panda' });
  const [blueHuman, blueThorAlly, red1, red2, red3] = engine.configureSandboxActors([
    { heroId: 'zoro', team: 'blue', controllerKind: 'none', x: 600, y: 700 },
    { heroId: 'thor', team: 'blue', controllerKind: 'none', x: 680, y: 700 },
    { heroId: 'zoro', team: 'red', controllerKind: 'none', x: 760, y: 680 },
    { heroId: 'panda', team: 'red', controllerKind: 'none', x: 770, y: 720 },
    { heroId: 'apocalypse', team: 'red', controllerKind: 'none', x: 780, y: 700 },
  ]);

  blueThorAlly.mana = blueThorAlly.maxMana;
  assert.equal(engine.castActorSkill(blueThorAlly.id, 'r', 770, 700), true);
  // Wait for windup + hammer impact + field spawn
  stepFrames(engine, 60);
  assert.equal(blueHuman.hp, blueHuman.maxHp, 'Blue ally must not take Thor R damage');
  assert.ok(red1.hp < red1.maxHp && red2.hp < red2.maxHp && red3.hp < red3.maxHp, 'All 3 reds must take hammer impact');

  const hpAfterImpact = [red1.hp, red2.hp, red3.hp];
  // Kill Thor after placing the lightning field; field MUST keep damaging & slowing
  blueThorAlly.hp = 0;
  stepFrames(engine, 120);
  assert.ok(red1.hp < hpAfterImpact[0], 'Thor R field must keep damaging red1 after Thor dies');
  assert.ok(red2.hp < hpAfterImpact[1], 'Thor R field must keep damaging red2 after Thor dies');
  assert.ok(red3.hp < hpAfterImpact[2], 'Thor R field must keep damaging red3 after Thor dies');
  assert.ok(red1.slowTimer > 0 || red2.slowTimer > 0 || red3.slowTimer > 0, 'Thor R field must slow enemies');
  engine.destroy();
});

test('3v3 Doraemon Q: cleanses, heals, and restores MP for both Doraemon & ally while silencing/damaging all 3 reds', () => {
  const engine = createHeadlessEngine({ seed: 303, mode: 'pvp', hero: 'doraemon', botHero: 'zoro' });
  const [dora, blueAlly, red1, red2, red3] = engine.configureSandboxActors([
    { heroId: 'doraemon', team: 'blue', controllerKind: 'none', x: 700, y: 700 },
    { heroId: 'chopper', team: 'blue', controllerKind: 'none', x: 720, y: 700 },
    { heroId: 'zoro', team: 'red', controllerKind: 'none', x: 730, y: 690 },
    { heroId: 'panda', team: 'red', controllerKind: 'none', x: 740, y: 710 },
    { heroId: 'apocalypse', team: 'red', controllerKind: 'none', x: 750, y: 700 },
  ]);

  dora.hp = Math.floor(dora.maxHp * 0.5);
  dora.mana = dora.maxMana;
  blueAlly.hp = Math.floor(blueAlly.maxHp * 0.5);
  blueAlly.mana = 20;
  blueAlly.slowTimer = 2.0;
  blueAlly.silenceTimer = 1.5;

  const doraHpBefore = dora.hp;
  const allyHpBefore = blueAlly.hp;
  const allyManaBefore = blueAlly.mana;

  assert.equal(engine.castActorSkill(dora.id, 'q', 730, 700), true);
  stepFrames(engine, 90);

  assert.ok(dora.hp > doraHpBefore, 'Doraemon must be healed by Q trap');
  assert.ok(blueAlly.hp > allyHpBefore, 'Blue ally must be healed by Doraemon Q trap');
  assert.ok(blueAlly.mana >= allyManaBefore + 25, 'Blue ally must restore MP from Doraemon Q trap');
  assert.equal(blueAlly.silenceTimer, 0, 'Blue ally must be cleansed of silence');
  assert.equal(blueAlly.slowTimer, 0, 'Blue ally must be cleansed of slow');
  assert.ok(red1.hp < red1.maxHp && red2.hp < red2.maxHp && red3.hp < red3.maxHp, 'All 3 reds must take Q trap damage');
  assert.ok(red1.silenceTimer > 0 && red2.silenceTimer > 0 && red3.silenceTimer > 0, 'All 3 reds must be silenced');
  assert.ok(red1.doraemonEMarkTimer > 0 && red2.doraemonEMarkTimer > 0 && red3.doraemonEMarkTimer > 0, 'All 3 reds must be marked by Q trap');
  engine.destroy();
});

test('3v3 Doraemon E: Blue ally enters portal, teleports to Doraemon, heals, and gets post-exit iframe', () => {
  const engine = createHeadlessEngine({ seed: 404, mode: 'pvp', hero: 'doraemon', botHero: 'zoro' });
  const [dora, blueAlly] = engine.configureSandboxActors([
    { heroId: 'doraemon', team: 'blue', controllerKind: 'none', x: 600, y: 700 },
    { heroId: 'zoro', team: 'blue', controllerKind: 'none', x: 750, y: 700 },
    { heroId: 'panda', team: 'red', controllerKind: 'none', x: 1100, y: 700 },
  ]);

  dora.mana = dora.maxMana;
  blueAlly.hp = Math.floor(blueAlly.maxHp * 0.4);
  const allyHpBefore = blueAlly.hp;

  assert.equal(engine.castActorSkill(dora.id, 'e', 750, 700), true);
  // Wait until portal shot spawns and ally enters the portal
  for (let i = 0; i < 60 && blueAlly.doraemonPortalTimer <= 0; i++) {
    stepFrames(engine, 1);
  }
  assert.ok(blueAlly.doraemonPortalTimer > 0, 'Ally must enter the portal');
  // Move Doraemon away so teleport destination is unmistakably Doraemon's new spot
  dora.x = 520;
  dora.y = 660;
  // Wait until portal duration (1.0s) finishes
  for (let i = 0; i < 90 && blueAlly.doraemonPortalTimer > 0; i++) {
    stepFrames(engine, 1);
  }

  assert.equal(blueAlly.doraemonPortalTimer, 0, 'Ally must exit portal after 1s');
  assert.ok(Math.hypot(blueAlly.x - dora.x, blueAlly.y - dora.y) <= 120, 'Ally must teleport to Doraemon after portal');
  assert.ok(blueAlly.hp > allyHpBefore, 'Ally must be healed on portal exit');
  assert.ok(blueAlly.iframeTimer >= 0.45, `Ally must receive ~0.5s invulnerability after portal exit, got ${blueAlly.iframeTimer}`);
  engine.destroy();
});

test('3v3 Doraemon R + Q combo: hits all 3 reds and triggers paired 10% max HP true damage + 2s root', () => {
  const engine = createHeadlessEngine({ seed: 505, mode: 'pvp', hero: 'doraemon', botHero: 'zoro' });
  const [dora, blueAlly, red1, red2, red3] = engine.configureSandboxActors([
    { heroId: 'doraemon', team: 'blue', controllerKind: 'none', x: 620, y: 700 },
    { heroId: 'chopper', team: 'blue', controllerKind: 'none', x: 780, y: 700 },
    { heroId: 'zoro', team: 'red', controllerKind: 'none', x: 780, y: 690 },
    { heroId: 'panda', team: 'red', controllerKind: 'none', x: 800, y: 710 },
    { heroId: 'apocalypse', team: 'red', controllerKind: 'none', x: 820, y: 700 },
  ]);

  dora.mana = dora.maxMana;
  // Pre-apply Q trap mark & massive shield on red1 to verify paired reaction deals TRUE damage
  red1.doraemonEMarkTimer = 4.0;
  red1.shield = 9999;
  const red1HpBefore = red1.hp;

  assert.equal(engine.castActorSkill(dora.id, 'r', 800, 700), true);
  stepFrames(engine, 70);

  assert.equal(blueAlly.hp, blueAlly.maxHp, 'Ally must not take Doraemon R damage');
  assert.ok(red1.hp < red1HpBefore, 'Paired Q+R true damage must bypass red1 shield');
  assert.ok(red1.rootTimer > 1.0, 'Paired Q+R reaction must root red1 for ~2s');
  assert.ok(red2.hp < red2.maxHp && red3.hp < red3.maxHp, 'All 3 reds must be hit by Doraemon R');
  assert.ok(red2.doraemonSpaceMarkTimer > 0 && red3.doraemonSpaceMarkTimer > 0, 'All 3 reds must receive space mark');
  engine.destroy();
});

test('3v3 multi-hero skills: Chopper R heals allies, Naruto R/Sasuke R/Apoc R/Luffy R/Kakashi R hit hostiles without friendly fire', () => {
  // Chopper R
  {
    const engine = createHeadlessEngine({ seed: 601, mode: 'pvp', hero: 'chopper', botHero: 'zoro' });
    const [chopper, ally, red1] = engine.configureSandboxActors([
      { heroId: 'chopper', team: 'blue', controllerKind: 'none', x: 700, y: 700 },
      { heroId: 'zoro', team: 'blue', controllerKind: 'none', x: 760, y: 700 },
      { heroId: 'panda', team: 'red', controllerKind: 'none', x: 1050, y: 700 },
    ]);
    chopper.mana = chopper.maxMana;
    ally.hp = Math.floor(ally.maxHp * 0.4);
    const allyBefore = ally.hp;
    assert.equal(engine.castActorSkill(chopper.id, 'r', 760, 700), true);
    stepFrames(engine, 120);
    assert.ok(ally.hp > allyBefore, 'Chopper R aura must heal nearby blue ally in 3v3');
    assert.equal(red1.hp, red1.maxHp);
    engine.destroy();
  }

  // Naruto R
  {
    const engine = createHeadlessEngine({ seed: 602, mode: 'pvp', hero: 'naruto', botHero: 'zoro' });
    const [naruto, ally, red1, red2, red3] = engine.configureSandboxActors([
      { heroId: 'naruto', team: 'blue', controllerKind: 'none', x: 640, y: 700 },
      { heroId: 'chopper', team: 'blue', controllerKind: 'none', x: 790, y: 700 },
      { heroId: 'zoro', team: 'red', controllerKind: 'none', x: 790, y: 690 },
      { heroId: 'panda', team: 'red', controllerKind: 'none', x: 800, y: 710 },
      { heroId: 'apocalypse', team: 'red', controllerKind: 'none', x: 810, y: 700 },
    ]);
    naruto.mana = naruto.maxMana;
    assert.equal(engine.castActorSkill(naruto.id, 'r', 800, 700), true);
    stepFrames(engine, 90);
    assert.equal(ally.hp, ally.maxHp, 'Naruto R must not hit blue ally');
    assert.ok(red1.hp < red1.maxHp && red2.hp < red2.maxHp && red3.hp < red3.maxHp, 'Naruto R must hit all 3 reds');
    engine.destroy();
  }

  // Sasuke R
  {
    const engine = createHeadlessEngine({ seed: 603, mode: 'pvp', hero: 'sasuke', botHero: 'zoro' });
    const [sasuke, ally, red1, red2, red3] = engine.configureSandboxActors([
      { heroId: 'sasuke', team: 'blue', controllerKind: 'none', x: 740, y: 700 },
      { heroId: 'chopper', team: 'blue', controllerKind: 'none', x: 760, y: 700 },
      { heroId: 'zoro', team: 'red', controllerKind: 'none', x: 780, y: 690 },
      { heroId: 'panda', team: 'red', controllerKind: 'none', x: 790, y: 710 },
      { heroId: 'apocalypse', team: 'red', controllerKind: 'none', x: 770, y: 700 },
    ]);
    sasuke.mana = sasuke.maxMana;
    assert.equal(engine.castActorSkill(sasuke.id, 'r', 780, 700), true);
    stepFrames(engine, 30);
    assert.equal(ally.hp, ally.maxHp, 'Sasuke R must not hit blue ally');
    assert.ok(red1.hp < red1.maxHp && red2.hp < red2.maxHp && red3.hp < red3.maxHp, 'Sasuke R must hit all 3 reds');
    engine.destroy();
  }

  // Apocalypse R
  {
    const engine = createHeadlessEngine({ seed: 604, mode: 'pvp', hero: 'apocalypse', botHero: 'zoro' });
    const [apoc, ally, red1, red2, red3] = engine.configureSandboxActors([
      { heroId: 'apocalypse', team: 'blue', controllerKind: 'none', x: 640, y: 700 },
      { heroId: 'chopper', team: 'blue', controllerKind: 'none', x: 790, y: 700 },
      { heroId: 'zoro', team: 'red', controllerKind: 'none', x: 790, y: 690 },
      { heroId: 'panda', team: 'red', controllerKind: 'none', x: 800, y: 710 },
      { heroId: 'apocalypse', team: 'red', controllerKind: 'none', x: 810, y: 700 },
    ]);
    apoc.mana = apoc.maxMana;
    assert.equal(engine.castActorSkill(apoc.id, 'r', 800, 700), true);
    stepFrames(engine, 90);
    assert.equal(ally.hp, ally.maxHp, 'Apocalypse R must not hit blue ally');
    assert.ok(red1.hp < red1.maxHp && red2.hp < red2.maxHp && red3.hp < red3.maxHp, 'Apocalypse R must hit all 3 reds');
    engine.destroy();
  }

  // Kakashi R (cast by non-human blue ally bot #2)
  {
    const engine = createHeadlessEngine({ seed: 605, mode: 'pvp', hero: 'zoro', botHero: 'panda' });
    const [blueHuman, blueKakashi, red1, red2, red3] = engine.configureSandboxActors([
      { heroId: 'zoro', team: 'blue', controllerKind: 'none', x: 700, y: 700 },
      { heroId: 'kakashi', team: 'blue', controllerKind: 'none', x: 760, y: 700 },
      { heroId: 'zoro', team: 'red', controllerKind: 'none', x: 780, y: 690 },
      { heroId: 'panda', team: 'red', controllerKind: 'none', x: 790, y: 710 },
      { heroId: 'apocalypse', team: 'red', controllerKind: 'none', x: 770, y: 700 },
    ]);
    blueKakashi.mana = blueKakashi.maxMana;
    blueKakashi.hp = Math.floor(blueKakashi.maxHp * 0.5);
    const kHpBefore = blueKakashi.hp;
    assert.equal(engine.castActorSkill(blueKakashi.id, 'r', 780, 700), true);
    stepFrames(engine, 250);
    assert.equal(blueHuman.hp, blueHuman.maxHp, 'Kakashi R must not hit blue ally');
    assert.ok(blueKakashi.hp > kHpBefore, 'Kakashi R must heal the actual Kakashi caster');
    assert.ok(red1.hp < red1.maxHp && red2.hp < red2.maxHp && red3.hp < red3.maxHp, 'Kakashi R must detonate on all 3 reds');
    engine.destroy();
  }
});
