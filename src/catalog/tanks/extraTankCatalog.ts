import type { SpriteSheetFrameSpec, TankCatalogEntry } from './catalog';
import {
  KURUMI_ANIMATIONS,
  SHADOWBLADE_ANIMATIONS,
  THACHSANH_ANIMATIONS,
} from './extraTankAnims';

const SHADOWBLADE_BODY_URL =
  '/heroes/shadowblade/assets/runtime/html5/assets_m4/054b5db5094acc43350e_body_0.png';
const SHADOWBLADE_CANNON_URL =
  '/heroes/shadowblade/assets/runtime/html5/assets_m4/fa2c5a1903f4f6f6e3eb_cannon_0.png';
export const SHADOWBLADE_SHADOW_URL =
  '/heroes/shadowblade/assets/runtime/html5/assets_m4/054b5db5094acc43350e_shadow_0.png';

const KURUMI_BODY_URL =
  '/heroes/kurumi/assets/runtime/html5/assets_m6/aca62a5470d245948448_body_0.png';
const KURUMI_CANNON_URL =
  '/heroes/kurumi/assets/runtime/html5/assets_m6/e8e8d1a1e20839bedcce_cannon_0.png';

const THACHSANH_BODY_URL =
  '/heroes/thach_sanh/assets/runtime/html5/assets_m6/3a4d82a75abc9225f0b7_body_0.png';
const THACHSANH_CANNON_URL =
  '/heroes/thach_sanh/assets/runtime/html5/assets_m6/b0d7e5ceb92cb4b25322_cannon_0.png';

function buildGridFrames(
  assetUrl: string,
  frameCount: number,
  cols: number,
  cellW: number,
  cellH: number,
  frameW: number,
  frameH: number,
  originX = 1,
  originY = 1
): SpriteSheetFrameSpec[] {
  const frames: SpriteSheetFrameSpec[] = [];
  for (let i = 0; i < frameCount; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    frames.push({
      assetUrl,
      sx: originX + col * cellW,
      sy: originY + row * cellH,
      w: frameW,
      h: frameH,
      offsetX: -Math.round(frameW / 2),
      offsetY: -Math.round(frameH / 2),
      sourceFrame: i,
    });
  }
  return frames;
}

export const SHADOWBLADE_BODY_FRAMES = buildGridFrames(
  SHADOWBLADE_BODY_URL,
  16,
  5,
  92,
  124,
  90,
  122,
  1,
  1
);

export const SHADOWBLADE_CANNON_FRAMES = buildGridFrames(
  SHADOWBLADE_CANNON_URL,
  16,
  6,
  42,
  63,
  40,
  61,
  1,
  1
);

export const EXTRA_TANK_CATALOG_DATA: Record<
  '10000095' | '10000063' | '10000108',
  TankCatalogEntry
> = {
  '10000095': {
    tankId: '10000095',
    name: 'Kurumi',
    nativeModule: 'kurumi_actions',
    avatarUrl: '/heroes/kurumi/icons/avatar.png',
    bodyFrames: buildGridFrames(KURUMI_BODY_URL, 1, 1, 150, 150, 148, 148, 7, 4),
    framesPerDirection: 1,
    ticksPerFrame: 2,
    nominalTickMs: 66,
    cannonFrames: buildGridFrames(KURUMI_CANNON_URL, 1, 1, 45, 63, 43, 61, 3, 7),
    cannonSize: 64,
    basicBullet: {
      url: '/heroes/kurumi/assets/source/zh_CN/tank/bullet/bullet_kuangsan01.png',
      frameWidth: 44,
      frameHeight: 141,
      frameCount: 6,
      fps: 18,
      renderWidth: 26,
      renderHeight: 54,
    },
    sounds: {
      basic: null,
      basicImpact: null,
      death: '/heroes/kurumi/assets/source/zh_CN/sound/death/deadtank2.mp3',
      q: null,
      e: null,
      eBuff: null,
      r: null,
      rProjectile: null,
    },
    skillBullets: {
      q: null,
      e: null,
      r: {
        url: '/heroes/kurumi/assets/source/zh_CN/tank/bullet/bullet_kuangsanr.png',
        frameWidth: 59,
        frameHeight: 161,
        frameCount: 6,
        fps: 18,
        renderWidth: 42,
        renderHeight: 84,
      },
      reflect: null,
    },
    animations: KURUMI_ANIMATIONS,
  },
  '10000063': {
    tankId: '10000063',
    name: 'Thạch Sanh',
    nativeModule: 'thachsanh_actions',
    avatarUrl: '/heroes/thanhgiong/icons/avatar.png',
    bodyFrames: buildGridFrames(THACHSANH_BODY_URL, 1, 1, 120, 120, 118, 114, 1, 1),
    framesPerDirection: 1,
    ticksPerFrame: 2,
    nominalTickMs: 66,
    cannonFrames: buildGridFrames(THACHSANH_CANNON_URL, 1, 1, 64, 64, 62, 62, 2, 2),
    cannonSize: 64,
    basicBullet: {
      url: '/heroes/thach_sanh/assets/source/zh_CN/tank/bullet/bullet_houyi01.png',
      frameWidth: 44,
      frameHeight: 99,
      frameCount: 5,
      fps: 18,
      renderWidth: 24,
      renderHeight: 48,
    },
    sounds: {
      basic: null,
      basicImpact: null,
      death: '/heroes/thach_sanh/assets/source/zh_CN/sound/death/deadtank2.mp3',
      q: '/heroes/thach_sanh/assets/source/zh_CN/sound/bullet/jinglingwangzi1.mp3',
      e: '/heroes/thach_sanh/assets/source/zh_CN/sound/bullet/guanyu2_1.mp3',
      eBuff: null,
      r: '/heroes/thach_sanh/assets/source/zh_CN/sound/bullet/senlinzhishi.mp3',
      rProjectile: '/heroes/thach_sanh/assets/source/zh_CN/sound/bullet/jinglingwangzi1.mp3',
    },
    skillBullets: {
      q: {
        url: '/heroes/thach_sanh/assets/source/zh_CN/tank/bullet/bullet_houyi02.png',
        frameWidth: 54,
        frameHeight: 108,
        frameCount: 5,
        fps: 18,
        renderWidth: 30,
        renderHeight: 54,
      },
      e: null,
      r: {
        url: '/heroes/thach_sanh/assets/source/zh_CN/tank/bullet/bullet_houyi03.png',
        frameWidth: 70,
        frameHeight: 140,
        frameCount: 5,
        fps: 18,
        renderWidth: 44,
        renderHeight: 84,
      },
      reflect: null,
    },
    animations: THACHSANH_ANIMATIONS,
  },
  '10000108': {
    tankId: '10000108',
    name: 'Shadowblade',
    nativeModule: 'shadowblade_actions',
    avatarUrl: '/heroes/shadowblade/assets/source/zh_CN/avatar/micro/yingren_small.png',
    bodyFrames: SHADOWBLADE_BODY_FRAMES,
    framesPerDirection: 16,
    ticksPerFrame: 2,
    nominalTickMs: 66,
    cannonFrames: SHADOWBLADE_CANNON_FRAMES,
    cannonSize: 64,
    basicBullet: {
      url: '/heroes/shadowblade/assets/source/zh_CN/tank/bullet/bullet_yingren_p.png',
      frameWidth: 70,
      frameHeight: 140,
      frameCount: 4,
      fps: 16,
      renderWidth: 32,
      renderHeight: 60,
    },
    sounds: {
      basic: null,
      basicImpact: null,
      death: '/heroes/shadowblade/assets/source/zh_CN/sound/death/deadtank2.mp3',
      q: '/heroes/shadowblade/assets/source/zh_CN/sound/bullet/anyingcike_e_01.mp3',
      e: '/heroes/shadowblade/assets/source/zh_CN/sound/bullet/anyingcike_e_02.mp3',
      eBuff: '/heroes/shadowblade/assets/source/zh_CN/sound/bullet/anyingcike_e_03.mp3',
      r: '/heroes/shadowblade/assets/source/zh_CN/sound/bullet/anyingcike_r.mp3',
      rProjectile: '/heroes/shadowblade/assets/source/zh_CN/sound/bullet/anyingcike_r_02.mp3',
    },
    skillBullets: {
      q: {
        url: '/heroes/shadowblade/assets/source/zh_CN/tank/bullet/bullet_yingren_e.png',
        frameWidth: 140,
        frameHeight: 200,
        frameCount: 4,
        fps: 16,
        renderWidth: 112,
        renderHeight: 160,
      },
      e: null,
      r: null,
      reflect: null,
    },
    animations: SHADOWBLADE_ANIMATIONS,
  },
};
