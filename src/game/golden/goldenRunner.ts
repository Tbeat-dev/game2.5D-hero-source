import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PLAYABLE_HERO_ORDER } from '../../catalog/tanks/registry';
import { createHeadlessEngine, type GameWorldSnapshot } from '../engine';
import type { GameMode, HeroId, HUDState } from '../types';

export const GOLDEN_SEED = 20261222;
export const GOLDEN_DT = 1 / 60;
export const GOLDEN_MODES: readonly GameMode[] = ['pvp', 'training'];
export const GOLDEN_DIR = path.resolve(process.cwd(), 'tests/golden');

export interface GoldenCheckpoint {
  frame: number;
  phase: GameWorldSnapshot['phase'];
  wave: number;
  kills: number;
  enemiesRemaining: number;
  player: {
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    mana: number;
    maxMana: number;
    shield: number;
    level: number;
    xp: number;
    qCd: number;
    eCd: number;
    rCd: number;
    qCharges: number;
    eCharges: number;
    rCharges: number;
  };
  bot: {
    x: number;
    y: number;
    hp: number;
    mana: number;
    shield: number;
  } | null;
  aliveEnemies: number;
  enemyKinds: Record<string, number>;
  enemyTotalHp: number;
  damageDealtProxy: number;
  projectileCount: number;
  zoneCount: number;
  zoneKinds: Record<string, number>;
}

export interface GoldenRecord {
  version: 1;
  mode: GameMode;
  hero: HeroId;
  botHero: HeroId;
  seed: number;
  dt: number;
  checkpoints: GoldenCheckpoint[];
  hash: string;
}

function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

function countByKey(items: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const k of items.sort()) {
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

export function getGoldenFilePath(mode: GameMode, hero: HeroId): string {
  return path.join(GOLDEN_DIR, `${mode}_${hero}.json`);
}

export function listGoldenScenarios(): Array<{ mode: GameMode; hero: HeroId }> {
  const list: Array<{ mode: GameMode; hero: HeroId }> = [];
  for (const mode of GOLDEN_MODES) {
    for (const hero of PLAYABLE_HERO_ORDER) {
      list.push({ mode, hero });
    }
  }
  return list;
}

function buildCheckpoint(
  frame: number,
  snap: GameWorldSnapshot,
  hud: HUDState | null,
  initialEnemyHpSum: number,
  initialBotHp: number
): GoldenCheckpoint {
  const aliveEnemies = snap.enemies.filter((e) => e.hp > 0);
  const enemyTotalHp = r2(aliveEnemies.reduce((sum, e) => sum + Math.max(0, e.hp), 0));
  const botDamage = snap.bot ? Math.max(0, initialBotHp - Math.max(0, snap.bot.hp)) : 0;
  const enemyDamage = Math.max(0, initialEnemyHpSum - enemyTotalHp);

  return {
    frame,
    phase: snap.phase,
    wave: snap.wave,
    kills: hud?.kills ?? 0,
    enemiesRemaining: hud?.enemiesRemaining ?? aliveEnemies.length,
    player: {
      x: r2(snap.player.x),
      y: r2(snap.player.y),
      hp: r2(snap.player.hp),
      maxHp: r2(snap.player.maxHp),
      mana: r2(snap.player.mana),
      maxMana: r2(snap.player.maxMana),
      shield: r2(snap.player.shield),
      level: snap.player.level ?? 1,
      xp: r2(snap.player.xp ?? 0),
      qCd: r2(hud?.qCd ?? 0),
      eCd: r2(hud?.eCd ?? 0),
      rCd: r2(hud?.rCd ?? 0),
      qCharges: hud?.qCharges ?? 0,
      eCharges: hud?.eCharges ?? 0,
      rCharges: hud?.rCharges ?? 0,
    },
    bot: snap.bot
      ? {
          x: r2(snap.bot.x),
          y: r2(snap.bot.y),
          hp: r2(snap.bot.hp),
          mana: r2(snap.bot.mana),
          shield: r2(snap.bot.shield),
        }
      : null,
    aliveEnemies: aliveEnemies.length,
    enemyKinds: countByKey(aliveEnemies.map((e) => e.kind)),
    enemyTotalHp,
    damageDealtProxy: r2(enemyDamage + botDamage),
    projectileCount: snap.projectiles.length,
    zoneCount: snap.zones.length,
    zoneKinds: countByKey(snap.zones.map((z) => z.kind)),
  };
}

export function runGoldenScenario(mode: GameMode, hero: HeroId): GoldenRecord {
  const botHero: HeroId = hero === 'apocalypse' ? 'zoro' : 'apocalypse';
  let latestHud: HUDState | null = null;
  const engine = createHeadlessEngine({
    seed: GOLDEN_SEED,
    mode,
    hero,
    botHero,
    onHudChange: (hud) => {
      latestHud = hud;
    },
  });

  const initialSnap = engine.getSnapshot();
  const initialEnemyHpSum = initialSnap.enemies.reduce((s, e) => s + Math.max(0, e.hp), 0);
  const initialBotHp = initialSnap.bot ? Math.max(0, initialSnap.bot.hp) : 0;

  const totalFrames = mode === 'pvp' ? 1200 : mode === 'training' ? 1200 : 900;
  const checkpointSet = new Set(
    mode === 'pvp'
      ? [60, 300, 420, 600, 900, 1199]
      : mode === 'training'
        ? [60, 300, 600, 900, 1199]
        : [60, 300, 420, 750, 899]
  );

  const qFrames = new Set(mode === 'training' ? [120, 720] : [300, 750]);
  const eFrames = new Set(mode === 'training' ? [180, 780] : [360, 780]);
  const rFrames = new Set(mode === 'training' ? [240, 840] : [420, 810]);
  const isRanged =
    hero === 'apocalypse' ||
    hero === 'chopper' ||
    hero === 'thor' ||
    hero === 'doraemon' ||
    hero === 'kurumi' ||
    hero === 'thanhgiong' ||
    hero === 'shadowblade';
  const engageDist = isRanged ? 150 : 75;

  const checkpoints: GoldenCheckpoint[] = [];
  for (let frame = 0; frame < totalFrames; frame++) {
    const snapNow = engine.getSnapshot();
    const target =
      mode === 'pvp'
        ? snapNow.bot && snapNow.bot.hp > 0
          ? snapNow.bot
          : null
        : snapNow.enemies
            .filter((e) => e.hp > 0)
            .sort((a, b) => a.maxHp - b.maxHp || a.id - b.id)[0] ?? null;

    if (frame < 60) {
      // Stand still for the first 60 frames
      engine.step(GOLDEN_DT, { keys: [], pressed: [], wantsBasic: false, mobileMoveX: 0, mobileMoveY: 0 });
    } else if (target) {
      const dx = target.x - snapNow.player.x;
      const dy = target.y - snapNow.player.y;
      const dist = Math.hypot(dx, dy);
      const pressed: string[] = [];
      if (qFrames.has(frame)) pressed.push('KeyQ');
      if (eFrames.has(frame)) pressed.push('KeyE');
      if (rFrames.has(frame)) pressed.push('KeyR');
      engine.step(GOLDEN_DT, {
        keys: [],
        pressed,
        aimX: target.x,
        aimY: target.y,
        wantsBasic: true,
        mobileMoveX: dist > engageDist ? dx / dist : 0,
        mobileMoveY: dist > engageDist ? dy / dist : 0,
      });
    } else {
      engine.step(GOLDEN_DT, { keys: [], pressed: [], wantsBasic: false, mobileMoveX: 0, mobileMoveY: 0 });
    }

    if (checkpointSet.has(frame)) {
      checkpoints.push(
        buildCheckpoint(frame, engine.getSnapshot(), latestHud, initialEnemyHpSum, initialBotHp)
      );
    }
  }

  engine.destroy();

  const hash = createHash('sha256').update(JSON.stringify(checkpoints)).digest('hex');
  return {
    version: 1,
    mode,
    hero,
    botHero,
    seed: GOLDEN_SEED,
    dt: GOLDEN_DT,
    checkpoints,
    hash,
  };
}

export function diffGolden(expected: GoldenRecord, actual: GoldenRecord): string[] {
  const diffs: string[] = [];
  if (expected.hash === actual.hash) return diffs;
  if (expected.checkpoints.length !== actual.checkpoints.length) {
    diffs.push(
      `checkpoint count mismatch: expected ${expected.checkpoints.length}, got ${actual.checkpoints.length}`
    );
  }
  const len = Math.min(expected.checkpoints.length, actual.checkpoints.length);
  for (let i = 0; i < len; i++) {
    const e = expected.checkpoints[i];
    const a = actual.checkpoints[i];
    if (JSON.stringify(e) === JSON.stringify(a)) continue;
    diffs.push(`frame ${e.frame}:`);
    for (const key of Object.keys(e) as Array<keyof GoldenCheckpoint>) {
      const ev = JSON.stringify(e[key]);
      const av = JSON.stringify(a[key]);
      if (ev !== av) {
        diffs.push(`  ${key}: expected=${ev} actual=${av}`);
      }
    }
  }
  return diffs;
}

export function writeGoldenRecord(record: GoldenRecord): void {
  fs.mkdirSync(GOLDEN_DIR, { recursive: true });
  fs.writeFileSync(getGoldenFilePath(record.mode, record.hero), JSON.stringify(record, null, 2) + '\n', 'utf8');
}

export function readGoldenRecord(mode: GameMode, hero: HeroId): GoldenRecord {
  const p = getGoldenFilePath(mode, hero);
  return JSON.parse(fs.readFileSync(p, 'utf8')) as GoldenRecord;
}
