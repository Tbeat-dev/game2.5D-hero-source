import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { getTankCatalog } from '../catalog/tanks/catalog';
import { PLAYABLE_HERO_ORDER } from '../catalog/tanks/registry';
import { ZORO_ANIMATIONS, ZORO_SKINS } from '../catalog/zoroCatalog';
import {
  auditAllPlayableHeroesVfxCoverage,
  collectHeroSkillVfxUrls,
  collectMatchVfxManifest,
  collectPresentHeroIds,
  HERO_SPECIAL_VFX_URLS,
} from './heroVfxManifest';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

test('Golden Rule: EVERY playable hero covers 100% of combo, basic-attack, Sakuga, and catalog VFX URLs', () => {
  const reports = auditAllPlayableHeroesVfxCoverage();
  assert.equal(reports.length, PLAYABLE_HERO_ORDER.length);

  for (const report of reports) {
    assert.deepEqual(
      report.missingAtlasKeys,
      [],
      `Hero "${report.heroId}" is missing preloaded atlas keys: ${report.missingAtlasKeys.join(', ')}`
    );
    assert.ok(
      report.vfxUrls.length > 0,
      `Hero "${report.heroId}" must preload at least 1 VFX asset`
    );
    assert.ok(
      report.iconUrls.length >= 4,
      `Hero "${report.heroId}" must preload avatar + skill icons`
    );

    // Confirm special VFX textures are included
    const specials = HERO_SPECIAL_VFX_URLS[report.heroId] ?? [];
    for (const url of specials) {
      assert.ok(
        report.vfxUrls.includes(url),
        `Hero "${report.heroId}" missing special VFX ${url}`
      );
    }

    // Confirm catalog bullets and animations are included
    if (report.heroId === 'zoro') {
      const skin = ZORO_SKINS['593'];
      assert.ok(report.vfxUrls.includes(skin.bullet1Url));
      assert.ok(report.vfxUrls.includes(skin.bullet2Url));
      assert.ok(report.vfxUrls.includes(skin.bullet3Url));
      for (const anim of Object.values(ZORO_ANIMATIONS)) {
        if (anim.atlasUrl) assert.ok(report.vfxUrls.includes(anim.atlasUrl));
      }
    } else {
      const entry = getTankCatalog(report.heroId);
      if (entry) {
        assert.ok(report.vfxUrls.includes(entry.basicBullet.url));
        for (const sb of Object.values(entry.skillBullets)) {
          if (sb?.url) assert.ok(report.vfxUrls.includes(sb.url));
        }
        for (const anim of Object.values(entry.animations)) {
          if (anim.atlasUrl) assert.ok(report.vfxUrls.includes(anim.atlasUrl));
        }
      }
    }
  }
});

test('Golden Rule: collectMatchVfxManifest includes EVERY hero present (PvE, PvP, extraHeroIds) and excludes absent heroes', () => {
  const presentPvE = collectPresentHeroIds({
    heroId: 'luffy',
    mode: 'training',
    botHeroId: 'naruto',
  });
  assert.deepEqual(presentPvE, ['luffy']);

  const presentPvP = collectPresentHeroIds({
    heroId: 'luffy',
    mode: 'pvp',
    botHeroId: 'kakashi',
  });
  assert.deepEqual(presentPvP, ['luffy', 'kakashi']);

  const presentExtra = collectPresentHeroIds({
    heroId: 'zoro',
    mode: 'pvp',
    botHeroId: 'sasuke',
    extraHeroIds: ['doraemon', 'zoro'],
  });
  assert.deepEqual(presentExtra, ['zoro', 'sasuke', 'doraemon']);

  const manifest = collectMatchVfxManifest({
    heroId: 'luffy',
    mode: 'pvp',
    botHeroId: 'doraemon',
  });
  assert.deepEqual(manifest.heroIds, ['luffy', 'doraemon']);
  // Shared VFX included
  assert.ok(manifest.sharedVfxUrls.length > 0);
  for (const url of manifest.sharedVfxUrls) {
    assert.ok(manifest.vfxUrls.includes(url));
  }
  // Both present heroes fully covered
  assert.ok(manifest.vfxUrls.includes('/heroes/luffy/vfx/luffy_cloud_atlas.png'));
  assert.ok(manifest.vfxUrls.includes('/assets/aistudio/image_e6348153.png'));
  assert.ok(manifest.vfxUrls.includes('/vfx/sakuga/thunder_impact_02.png'));
  assert.ok(manifest.vfxUrls.includes('/vfx/sakuga/rock_impact_01.png'));
  assert.ok(manifest.vfxUrls.includes('/heroes/doraemon/vfx/lanpangzi03_body.png'));
  assert.ok(manifest.vfxUrls.includes('/heroes/doraemon/vfx/lanpangzi03_cannon.png'));
  // Absent hero VFX excluded
  assert.ok(!manifest.vfxUrls.some((u) => u.includes('/sasuke/')));
  // Deduplicated
  assert.equal(manifest.vfxUrls.length, new Set(manifest.vfxUrls).size);
  assert.equal(manifest.iconUrls.length, new Set(manifest.iconUrls).size);
});

test('Golden Rule: every preloaded hero VFX URL resolves to a real file in public/', () => {
  const checked = new Set<string>();
  for (const heroId of PLAYABLE_HERO_ORDER) {
    for (const url of collectHeroSkillVfxUrls(heroId)) {
      if (checked.has(url)) continue;
      checked.add(url);
      const absPath = path.join(PUBLIC_DIR, url.replace(/^\//, ''));
      assert.ok(
        fs.existsSync(absPath),
        `Hero "${heroId}" references missing VFX file on disk: ${url} (${absPath})`
      );
    }
  }
});
