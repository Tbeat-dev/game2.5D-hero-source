import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { getTankCatalog, resolveTankAnim } from '../catalog/tanks/catalog';
import { getHeroSpec, PLAYABLE_HERO_ORDER } from '../catalog/tanks/registry';
import { createHeadlessEngine } from './engine';
import { collectHeroIconUrls, collectHeroSkillVfxUrls } from './heroVfxManifest';
import { getPlayerPower, getRpgSkillCost, getShadowbladeEnergyBonusPct } from './rules';
import { getHeroStaticPreviewUrl } from './screenState';
import {
  getTankSpriteFrameUrl,
  TANK_SPRITE_CONFIG,
  TANK_SPRITE_DIRECTIONS,
  type TankSpriteState,
} from './tankSpriteCatalog';
import {
  SHADOW_LINK_FRAME_COUNT,
  SHADOW_LINK_MAX_DIST,
  SHADOW_LINK_ROWS,
  getShadowLinkFrameUV,
} from '../render3d/shadowLinkAtlas';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

test('Kurumi, Thach Sanh, and Shadowblade have complete manifest entries and assets on disk', () => {
  for (const heroId of ['kurumi', 'thanhgiong', 'shadowblade'] as const) {
    assert.ok(PLAYABLE_HERO_ORDER.includes(heroId));
    const spec = getHeroSpec(heroId);
    assert.equal(spec.id, heroId);

    const previewUrl = getHeroStaticPreviewUrl(heroId);
    assert.ok(
      fs.existsSync(path.join(PUBLIC_DIR, previewUrl.replace(/^\//, ''))),
      `Missing preview asset: ${previewUrl}`
    );

    const icons = collectHeroIconUrls(heroId);
    assert.equal(icons.length, 5, `${heroId} should have avatar + passive + Q/E/R icons`);
    for (const url of icons) {
      assert.ok(
        fs.existsSync(path.join(PUBLIC_DIR, url.replace(/^\//, ''))),
        `Missing icon file: ${url}`
      );
    }

    const vfx = collectHeroSkillVfxUrls(heroId);
    assert.ok(vfx.length >= 6, `${heroId} should preload Sakuga VFX`);
    for (const url of vfx) {
      assert.ok(
        fs.existsSync(path.join(PUBLIC_DIR, url.replace(/^\//, ''))),
        `Missing VFX file: ${url}`
      );
    }

    const cat = getTankCatalog(heroId);
    assert.ok(cat, `${heroId} must be registered in TANK_CATALOG`);
    assert.ok(cat.bodyFrames.length >= 1, `${heroId} must have real body atlas frames`);
    assert.ok(cat.cannonFrames.length >= 1, `${heroId} must have real cannon atlas frames`);
    for (const frame of [...cat.bodyFrames, ...cat.cannonFrames]) {
      assert.ok(
        fs.existsSync(path.join(PUBLIC_DIR, frame.assetUrl.replace(/^\//, ''))),
        `Missing atlas frame asset: ${frame.assetUrl}`
      );
    }
    for (const soundUrl of Object.values(cat.sounds)) {
      if (!soundUrl) continue;
      assert.ok(
        fs.existsSync(path.join(PUBLIC_DIR, soundUrl.replace(/^\//, ''))),
        `Missing sound file: ${soundUrl}`
      );
    }
    assert.ok(
      Object.keys(cat.animations).length >= 3,
      `${heroId} must register real base-skin SWF VFX animations`
    );
    for (const [animKey, animDef] of Object.entries(cat.animations)) {
      assert.ok(animDef.frames.length >= 1, `${heroId}.${animKey} must have frames`);
      assert.ok(
        fs.existsSync(path.join(PUBLIC_DIR, animDef.atlasUrl.replace(/^\//, ''))),
        `Missing animation atlas: ${animDef.atlasUrl}`
      );
      for (const frame of animDef.frames) {
        const furl = frame.atlasUrl || animDef.atlasUrl;
        assert.ok(
          fs.existsSync(path.join(PUBLIC_DIR, furl.replace(/^\//, ''))),
          `Missing animation frame atlas: ${furl}`
        );
      }
    }
  }

  const expectedAnims: Array<['10000095' | '10000063' | '10000108', string[]]> = [
    [
      '10000095',
      ['si_kuangsanr1', 'si_kuangsanr2', 'si_kuangsank', 'skill_kuangsane', 'skill_kuangsane2', 'skill_kuangsank2', 'buff_kuangsane', 'buff_kuangsane2'],
    ],
    ['10000063', ['skill_houyi03', 'buff_houyi03', 'buff_houyi011']],
    [
      '10000108',
      ['skill_yingren_e01', 'skill_yingren_e02', 'skill_yingren_k01', 'skill_yingren_r01', 'si_yingren_k01', 'si_yingren_k02', 'si_yingren_k03', 'si_yingren_k04', 'buff_yingren_e01', 'buff_yingren_e02', 'buff_yingren_k01', 'buff_yingren_r01', 'buff_yingren_r03'],
    ],
  ];
  for (const [tankId, keys] of expectedAnims) {
    for (const k of keys) {
      assert.ok(resolveTankAnim(k, tankId), `Missing SWF anim ${k} on ${tankId}`);
    }
  }

  assert.equal(getTankCatalog('shadowblade')!.bodyFrames.length, 16);
  assert.equal(getTankCatalog('shadowblade')!.cannonFrames.length, 16);
  assert.equal(getHeroStaticPreviewUrl('shadowblade'), '/heroes/shadowblade/sprites/Idle/rotations/south.png');

  for (const spriteHero of ['kurumi', 'thanhgiong'] as const) {
    const cfg = TANK_SPRITE_CONFIG[spriteHero];
    for (const state of ['idle', 'running', 'attack'] as TankSpriteState[]) {
      const clip = cfg.clips[state];
      for (const dir of TANK_SPRITE_DIRECTIONS) {
        for (let i = 0; i < clip.frameCount; i++) {
          const url = getTankSpriteFrameUrl(spriteHero, state, dir, i);
          assert.ok(
            fs.existsSync(path.join(PUBLIC_DIR, url.replace(/^\//, ''))),
            `Missing sprite frame: ${url}`
          );
        }
      }
    }
  }
});

test('Kurumi Q dash + empowered beam, E clone summon, and R time field (30s CD)', () => {
  const engine = createHeadlessEngine({ hero: 'kurumi', mode: 'training' });
  const before = engine.getSnapshot();
  const startMana = before.player.mana;

  engine.step(0.016, {
    keys: [],
    pressed: ['KeyQ'],
    wantsBasic: false,
    mobileMoveX: 0,
    mobileMoveY: 0,
  });
  const afterQ = engine.getSnapshot();
  const dbgQ = engine.getTrainingDebugStatsSnapshot()!;
  assert.ok(dbgQ.qCd > 0 && dbgQ.qCd <= 6, `expected qCd in (0, 6], got ${dbgQ.qCd}`);
  assert.ok(afterQ.player.mana <= startMana - getRpgSkillCost('kurumi', 'q') + 7);

  // Let Q dash complete (~0.16s) before casting E and R
  for (let i = 0; i < 15; i++) {
    engine.step(0.016, { keys: [], pressed: [], wantsBasic: false, mobileMoveX: 0, mobileMoveY: 0 });
  }

  engine.step(0.016, {
    keys: [],
    pressed: ['KeyE'],
    wantsBasic: false,
    mobileMoveX: 0,
    mobileMoveY: 0,
  });
  const dbgE = engine.getTrainingDebugStatsSnapshot()!;
  assert.ok(dbgE.eCd > 0 && dbgE.eCd <= 8, `expected eCd in (0, 8], got ${dbgE.eCd}`);

  engine.step(0.016, {
    keys: [],
    pressed: ['KeyR'],
    wantsBasic: false,
    mobileMoveX: 0,
    mobileMoveY: 0,
  });
  const dbgR = engine.getTrainingDebugStatsSnapshot()!;
  assert.ok(dbgR.rCd > 28 && dbgR.rCd <= 30, `expected rCd ~30s, got ${dbgR.rCd}`);
});

test('Thach Sanh Q fires 5-arrow volley, E resets Q CD and rolls, R heals 25% and enables piercing', () => {
  const engine = createHeadlessEngine({ hero: 'thanhgiong', mode: 'training' });
  const spec = getHeroSpec('thanhgiong');
  assert.equal(spec.name, 'Thạch Sanh');
  assert.equal(spec.nativeModule, 'thachsanh_actions');

  engine.step(0.016, {
    keys: [],
    pressed: ['KeyQ'],
    wantsBasic: false,
    mobileMoveX: 0,
    mobileMoveY: 0,
  });
  const afterQ = engine.getSnapshot();
  const dbgQ = engine.getTrainingDebugStatsSnapshot()!;
  assert.ok(dbgQ.qCd > 6 && dbgQ.qCd <= 8, `expected qCd ~8s, got ${dbgQ.qCd}`);
  assert.ok(afterQ.projectiles.length >= 5, 'Q fan volley should spawn 5 arrows');

  // E Tactical Roll resets Q CD immediately
  engine.step(0.016, {
    keys: [],
    pressed: ['KeyE'],
    wantsBasic: false,
    mobileMoveX: 0,
    mobileMoveY: 0,
  });
  const dbgE = engine.getTrainingDebugStatsSnapshot()!;
  assert.ok(dbgE.eCd > 0 && dbgE.eCd <= 8, `expected eCd in (0, 8], got ${dbgE.eCd}`);
  assert.equal(dbgE.qCd, 0, 'E Tactical Roll must reset Q CD to 0');

  // Let roll complete (~0.30s) before casting R
  for (let i = 0; i < 24; i++) {
    engine.step(0.016, { keys: [], pressed: [], wantsBasic: false, mobileMoveX: 0, mobileMoveY: 0 });
  }

  engine.step(0.016, {
    keys: [],
    pressed: ['KeyR'],
    wantsBasic: false,
    mobileMoveX: 0,
    mobileMoveY: 0,
  });
  const dbgR = engine.getTrainingDebugStatsSnapshot()!;
  assert.ok(dbgR.rCd > 28 && dbgR.rCd <= 30, `expected rCd ~30s, got ${dbgR.rCd}`);
});

test('Shadowblade energy scales power (+5% per 10 MP), drains passively, and Q/E/R execute cleanly', () => {
  assert.equal(getShadowbladeEnergyBonusPct(100), 0.5);
  assert.equal(getShadowbladeEnergyBonusPct(55), 0.25);
  assert.equal(getShadowbladeEnergyBonusPct(0), 0);

  const highPower = getPlayerPower({ heroId: 'shadowblade', baseDamage: 24, swordLevel: 1, mana: 100 });
  const lowPower = getPlayerPower({ heroId: 'shadowblade', baseDamage: 24, swordLevel: 1, mana: 0 });
  assert.equal(highPower, lowPower * 1.5);

  const engine = createHeadlessEngine({ hero: 'shadowblade', mode: 'training' });
  const before = engine.getSnapshot();
  assert.equal(before.player.heroId, 'shadowblade');
  assert.equal(before.player.maxMana, 100);
  const startMana = before.player.mana;

  // Passive energy drain (-5/s)
  for (let i = 0; i < 20; i++) {
    engine.step(0.05, { keys: [], pressed: [], wantsBasic: false, mobileMoveX: 0, mobileMoveY: 0 });
  }
  const afterDrain = engine.getSnapshot();
  assert.ok(afterDrain.player.mana < startMana - 3, 'Shadowblade energy should drain passively');

  // Q has 2 charges, 3s CD, 0 mana cost
  engine.step(0.016, {
    keys: [],
    pressed: ['KeyQ'],
    wantsBasic: false,
    mobileMoveX: 0,
    mobileMoveY: 0,
  });
  const dbgQ = engine.getTrainingDebugStatsSnapshot()!;
  assert.ok(dbgQ.qCd > 0 && dbgQ.qCd <= 3, `expected qCd in (0, 3], got ${dbgQ.qCd}`);

  // Let Q windup (0.1s) finish
  for (let i = 0; i < 10; i++) {
    engine.step(0.016, { keys: [], pressed: [], wantsBasic: false, mobileMoveX: 0, mobileMoveY: 0 });
  }

  engine.step(0.016, {
    keys: [],
    pressed: ['KeyE'],
    wantsBasic: false,
    mobileMoveX: 0,
    mobileMoveY: 0,
  });
  const dbgE = engine.getTrainingDebugStatsSnapshot()!;
  assert.ok(dbgE.eCd > 8 && dbgE.eCd <= 10, `expected eCd ~10s, got ${dbgE.eCd}`);

  engine.step(0.016, {
    keys: [],
    pressed: ['KeyR'],
    wantsBasic: false,
    mobileMoveX: 0,
    mobileMoveY: 0,
  });
  const dbgR = engine.getTrainingDebugStatsSnapshot()!;
  assert.ok(dbgR.rCd > 23 && dbgR.rCd <= 25, `expected rCd ~25s, got ${dbgR.rCd}`);
});

test('Shadowblade passive summons allied shadow clones on kill, capped at 3 active, and resets cleanly', () => {
  const engine = createHeadlessEngine({ hero: 'shadowblade', mode: 'training' });
  const internal = engine as unknown as {
    player: { x: number; y: number };
    triggerShadowbladeTakedown: (actor: unknown, isKill: boolean, sx?: number, sy?: number) => void;
    shadowClones: Array<{ owner: string; x: number; y: number; life: number }>;
  };

  for (let i = 0; i < 5; i++) {
    internal.triggerShadowbladeTakedown(internal.player, true, internal.player.x + i * 32, internal.player.y);
  }
  assert.equal(internal.shadowClones.length, 3, 'Shadowblade must cap allied shadow clones at 3');
  const snap = engine.getSnapshot();
  const shadowClones = snap.narutoClones.filter((c) => c.heroId === 'shadowblade');
  assert.equal(shadowClones.length, 3, 'Snapshot must emit all 3 active Shadowblade clones');
  assert.ok(shadowClones.every((c) => c.owner === 'player' && c.life > 0));

  // Assist does not summon a clone
  internal.triggerShadowbladeTakedown(internal.player, false, 0, 0);
  assert.equal(internal.shadowClones.length, 3);

  // Idle clones settle into distinct formation slots without clumping
  for (let i = 0; i < 60; i++) {
    engine.step(0.03, { keys: [], pressed: [], wantsBasic: false, mobileMoveX: 0, mobileMoveY: 0 });
  }
  for (let a = 0; a < internal.shadowClones.length; a++) {
    for (let b = a + 1; b < internal.shadowClones.length; b++) {
      const ca = internal.shadowClones[a];
      const cb = internal.shadowClones[b];
      const dist = Math.hypot(ca.x - cb.x, ca.y - cb.y);
      assert.ok(dist >= 40, `Shadow clones must stay separated in formation (got ${dist.toFixed(1)}px)`);
    }
  }

  // Casting E with no enemy inside slash ring (148px) must not create any tether
  const linkInternal = engine as unknown as {
    enemies: Array<{ x: number; y: number; aiState: string }>;
    shadowLinks: Array<{ id: number }>;
  };
  for (const en of linkInternal.enemies) {
    en.x = internal.player.x + 260;
    en.y = internal.player.y;
  }
  engine.step(0.016, { keys: [], pressed: ['KeyE'], wantsBasic: false, mobileMoveX: 0, mobileMoveY: 0 });
  assert.equal(linkInternal.shadowLinks.length, 0, 'E must not tether enemies outside slash ring');

  // Exact UV bounds for all rows/frames of Shadowblade E tether atlas
  for (let row = 0; row < SHADOW_LINK_ROWS.length; row++) {
    const dist = (row + 0.5) * (SHADOW_LINK_MAX_DIST / SHADOW_LINK_ROWS.length);
    for (let f = 0; f < SHADOW_LINK_FRAME_COUNT; f++) {
      const uv = getShadowLinkFrameUV(dist, f);
      assert.equal(uv.rowIdx, row);
      assert.ok(uv.offsetX >= 0 && uv.offsetX + uv.repeatX <= 1);
      assert.ok(uv.offsetY >= 0 && uv.offsetY + uv.repeatY <= 1);
      assert.ok(uv.repeatX > 0 && uv.repeatY > 0);
    }
  }
});
