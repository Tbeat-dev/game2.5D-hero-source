import * as THREE from 'three';
import { resolveTankAnim, type TankAnimDef, type TankId } from '../catalog/tanks/catalog';
import {
  computeSakugaSlashLocalAlignRad,
  getSakugaAnimDef,
  getSakugaSpec,
  isSakugaSlashAnim,
} from './sakugaVfx';
import { getTextureLogicalSize } from './spriteLoader';

export const ATLAS_FX_MAX_QUADS = 64;

export type AtlasFxOrient = 'billboard' | 'ground' | 'alongSwing' | 'dirBillboard' | 'attached';
export type AtlasFxBlend = 'additive' | 'normal';
export type AtlasFxPhase = 'windup' | 'swing' | 'impact' | 'aftermath';

export interface AtlasFxOffsetMeters {
  forward?: number;
  right?: number;
  up?: number;
}

export interface AtlasFxOpacityCurve {
  start?: number;
  peak?: number;
  end?: number;
  fadeInRatio?: number;
  fadeOutRatio?: number;
}

export interface AtlasFxScaleCurve {
  start?: number;
  end?: number;
}

export interface AtlasFxLayerSpec {
  id?: string;
  phase: AtlasFxPhase;
  /**
   * Atlas key:
   * - `sakuga_*` (e.g. `sakuga_wind_slash_01`)
   * - `grid:line_atlas1_21ecefbd` | `grid:naruto_normal_bullet_blow` | `grid:naruto_shuriken_1` | `grid:naruto_shuriken_2` | `grid:zoro_combo_atlas` | `grid:kakashi_combo_atlas` | `grid:sasuke_susanoo_atlas` | `grid:sasuke_amaterasu_atlas`
   * - `catalog:<tankId>:<animName>` (e.g. `catalog:10000077:buff_suolong01`)
   */
  atlas: string;
  /** Optional explicit frame indices or inclusive `[start, end]` range */
  frames?: number[] | { start: number; end: number };
  fps: number;
  /** Size in 3D meters (preserves frame aspect ratio unless `[wMeters, hMeters]`) */
  scale: number | [number, number];
  offset?: AtlasFxOffsetMeters;
  orient: AtlasFxOrient;
  /** Sub-orientation when `orient === 'attached'` (defaults to `'billboard'`) */
  attachedMode?: 'billboard' | 'ground' | 'alongSwing' | 'dirBillboard';
  tint?: string;
  blend: AtlasFxBlend;
  delay?: number;
  loop?: boolean;
  /** Explicit lifetime in seconds (useful when looping or truncating) */
  duration?: number;
  opacity?: number | AtlasFxOpacityCurve;
  scaleOverTime?: AtlasFxScaleCurve;
  flipX?: boolean;
  flipY?: boolean;
  tiltRad?: number;
  angleOffsetRad?: number;
  spinSpeed?: number;
  renderOrder?: 'behindActor' | 'front';
}

export interface ActiveAtlasFx {
  id: number;
  owner: 'player' | 'bot';
  layer: AtlasFxLayerSpec;
  x: number;
  y: number;
  angle: number;
  elapsed: number;
  duration: number;
  attachToActor: boolean;
}

export interface AtlasFxSnapshotItem {
  id: number;
  owner: 'player' | 'bot';
  atlas: string;
  frames?: number[] | { start: number; end: number };
  fps: number;
  scaleW: number;
  scaleH: number;
  offsetForward: number;
  offsetRight: number;
  offsetUp: number;
  orient: AtlasFxOrient;
  attachedMode: 'billboard' | 'ground' | 'alongSwing' | 'dirBillboard';
  tint: string;
  blend: AtlasFxBlend;
  loop: boolean;
  elapsed: number;
  duration: number;
  opacityStart: number;
  opacityPeak: number;
  opacityEnd: number;
  fadeInRatio: number;
  fadeOutRatio: number;
  scaleStart: number;
  scaleEnd: number;
  flipX: boolean;
  flipY: boolean;
  tiltRad: number;
  angleOffsetRad: number;
  spinSpeed: number;
  renderOrder: number;
  x: number;
  y: number;
  angle: number;
  attachToActor: boolean;
}

export interface ResolvedAtlasFrame {
  atlasUrl: string;
  sx: number;
  sy: number;
  w: number;
  h: number;
  atlasW: number;
  atlasH: number;
  totalFrames: number;
  defaultFps: number;
}

interface UniformGridAtlasSpec {
  url: string;
  cols: number;
  rows: number;
  cellW: number;
  cellH: number;
  frames: number;
  fps: number;
  insetPx?: number;
}

const EXTRA_GRID_ATLASES: Record<string, UniformGridAtlasSpec> = {
  'grid:line_atlas1_21ecefbd': {
    url: '/assets/aistudio/line_atlas1_21ecefbd.png',
    cols: 4,
    rows: 3,
    cellW: 384,
    cellH: 341,
    frames: 12,
    fps: 24,
  },
  'grid:naruto_normal_bullet_blow': {
    url: '/heroes/naruto/vfx/normal_bullet_blow.png',
    cols: 6,
    rows: 1,
    cellW: 100,
    cellH: 100,
    frames: 6,
    fps: 32,
  },
  'grid:naruto_shuriken_1': {
    url: '/assets/aistudio/image_fac3c66f.png',
    cols: 4,
    rows: 4,
    cellW: 256,
    cellH: 256,
    // Exclude cell 15 (bottom-right) which contains a watermark
    frames: 15,
    fps: 12,
    insetPx: 1,
  },
  'grid:naruto_shuriken_2': {
    url: '/assets/aistudio/image_c9bbeef8.png',
    cols: 4,
    rows: 4,
    cellW: 256,
    cellH: 256,
    // Exclude cell 15 (bottom-right) which contains a watermark
    frames: 15,
    fps: 12,
    insetPx: 1,
  },
  'grid:zoro_combo_atlas': {
    url: '/assets/aistudio/image_5a2d7085.png',
    cols: 4,
    rows: 4,
    cellW: 256,
    cellH: 256,
    // Exclude cell 15 (bottom-right) which contains a watermark
    frames: 15,
    fps: 12,
    insetPx: 1,
  },
  'grid:kakashi_combo_atlas': {
    url: '/assets/aistudio/image_6798cc57.png',
    cols: 4,
    rows: 6,
    cellW: 208,
    cellH: 208,
    // Exclude cell 23 (bottom-right) which contains a watermark
    frames: 23,
    fps: 12,
    insetPx: 1,
  },
  'grid:sasuke_susanoo_atlas': {
    url: '/assets/aistudio/image_41338c8b.png',
    cols: 4,
    rows: 6,
    cellW: 208,
    cellH: 208,
    // Exclude cell 23 (bottom-right) which contains a watermark
    frames: 23,
    fps: 12,
    insetPx: 1,
  },
  'grid:sasuke_amaterasu_atlas': {
    url: '/assets/aistudio/image_61760867.png',
    cols: 4,
    rows: 6,
    cellW: 208,
    cellH: 208,
    // Exclude cell 23 (bottom-right) which contains a watermark
    frames: 23,
    fps: 12,
    insetPx: 1,
  },
  'grid:luffy_cloud_atlas': {
    url: '/heroes/luffy/vfx/luffy_cloud_atlas.png',
    cols: 4,
    rows: 6,
    cellW: 208,
    cellH: 208,
    // Exclude cell 23 (bottom-right, last sprite) which contains a watermark
    frames: 23,
    fps: 18,
    insetPx: 1,
  },
  'grid:luffy_basic_atlas': {
    url: '/assets/aistudio/image_e6348153.png',
    cols: 4,
    rows: 6,
    cellW: 208,
    cellH: 208,
    // Exclude cell 22 (empty) and cell 23 (bottom-right watermark)
    frames: 22,
    fps: 30,
    insetPx: 1,
  },
  // Uploaded 128x128 pixel-art slash sheets (5x2 grid, 640x256 RGBA)
  // color1: Lime/Green (Zoro) | color2: Crimson/Red (Panda) | color3: Purple/Violet (Sasuke)
  // color4: Gold/Orange (Naruto) | color5: Electric Blue/Cyan (Kakashi)
  'grid:pixel_slash_1_color1': { url: '/vfx/slash/128x128/Slash 1/color1/sprite-sheet.png', cols: 5, rows: 2, cellW: 128, cellH: 128, frames: 9, fps: 32, insetPx: 1 },
  'grid:pixel_slash_1_color2': { url: '/vfx/slash/128x128/Slash 1/color2/sprite-sheet.png', cols: 5, rows: 2, cellW: 128, cellH: 128, frames: 9, fps: 32, insetPx: 1 },
  'grid:pixel_slash_1_color3': { url: '/vfx/slash/128x128/Slash 1/color3/sprite-sheet.png', cols: 5, rows: 2, cellW: 128, cellH: 128, frames: 9, fps: 32, insetPx: 1 },
  'grid:pixel_slash_1_color4': { url: '/vfx/slash/128x128/Slash 1/color4/sprite-sheet.png', cols: 5, rows: 2, cellW: 128, cellH: 128, frames: 9, fps: 32, insetPx: 1 },
  'grid:pixel_slash_1_color5': { url: '/vfx/slash/128x128/Slash 1/color5/sprite-sheet.png', cols: 5, rows: 2, cellW: 128, cellH: 128, frames: 9, fps: 32, insetPx: 1 },
  'grid:pixel_slash_2_color1': { url: '/vfx/slash/128x128/Slash 2/color1/sprite-sheet.png', cols: 5, rows: 2, cellW: 128, cellH: 128, frames: 7, fps: 28, insetPx: 1 },
  'grid:pixel_slash_2_color2': { url: '/vfx/slash/128x128/Slash 2/color2/sprite-sheet.png', cols: 5, rows: 2, cellW: 128, cellH: 128, frames: 7, fps: 28, insetPx: 1 },
  'grid:pixel_slash_2_color3': { url: '/vfx/slash/128x128/Slash 2/color3/sprite-sheet.png', cols: 5, rows: 2, cellW: 128, cellH: 128, frames: 7, fps: 28, insetPx: 1 },
  'grid:pixel_slash_2_color4': { url: '/vfx/slash/128x128/Slash 2/color4/sprite-sheet.png', cols: 5, rows: 2, cellW: 128, cellH: 128, frames: 7, fps: 28, insetPx: 1 },
  'grid:pixel_slash_2_color5': { url: '/vfx/slash/128x128/Slash 2/color5/sprite-sheet.png', cols: 5, rows: 2, cellW: 128, cellH: 128, frames: 7, fps: 28, insetPx: 1 },
  'grid:pixel_slash_3_color1': { url: '/vfx/slash/128x128/Slash 3/color1/sprite-sheet.png', cols: 5, rows: 2, cellW: 128, cellH: 128, frames: 9, fps: 34, insetPx: 1 },
  'grid:pixel_slash_3_color2': { url: '/vfx/slash/128x128/Slash 3/color2/sprite-sheet.png', cols: 5, rows: 2, cellW: 128, cellH: 128, frames: 9, fps: 34, insetPx: 1 },
  'grid:pixel_slash_3_color3': { url: '/vfx/slash/128x128/Slash 3/color3/sprite-sheet.png', cols: 5, rows: 2, cellW: 128, cellH: 128, frames: 9, fps: 34, insetPx: 1 },
  'grid:pixel_slash_3_color4': { url: '/vfx/slash/128x128/Slash 3/color4/sprite-sheet.png', cols: 5, rows: 2, cellW: 128, cellH: 128, frames: 9, fps: 34, insetPx: 1 },
  'grid:pixel_slash_3_color5': { url: '/vfx/slash/128x128/Slash 3/color5/sprite-sheet.png', cols: 5, rows: 2, cellW: 128, cellH: 128, frames: 9, fps: 34, insetPx: 1 },
};

export function getAllExtraAtlasFxUrls(): string[] {
  return Object.values(EXTRA_GRID_ATLASES).map((spec) => spec.url);
}

const SHARED_EXTRA_ATLAS_KEYS = ['grid:line_atlas1_21ecefbd'] as const;

const HERO_EXTRA_ATLAS_KEYS: Record<string, readonly string[]> = {
  naruto: [
    'grid:naruto_normal_bullet_blow',
    'grid:naruto_shuriken_1',
    'grid:naruto_shuriken_2',
    'grid:pixel_slash_1_color4',
    'grid:pixel_slash_2_color4',
    'grid:pixel_slash_3_color4',
  ],
  zoro: [
    'grid:zoro_combo_atlas',
    'grid:pixel_slash_1_color1',
    'grid:pixel_slash_2_color1',
    'grid:pixel_slash_3_color1',
  ],
  kakashi: [
    'grid:kakashi_combo_atlas',
    'grid:pixel_slash_1_color5',
    'grid:pixel_slash_2_color5',
    'grid:pixel_slash_3_color5',
  ],
  sasuke: [
    'grid:sasuke_susanoo_atlas',
    'grid:sasuke_amaterasu_atlas',
    'grid:pixel_slash_1_color3',
    'grid:pixel_slash_2_color3',
    'grid:pixel_slash_3_color3',
  ],
  panda: [
    'grid:pixel_slash_1_color2',
    'grid:pixel_slash_2_color2',
    'grid:pixel_slash_3_color2',
  ],
  luffy: ['grid:luffy_cloud_atlas', 'grid:luffy_basic_atlas'],
};

export function getSharedExtraAtlasFxUrls(): string[] {
  return SHARED_EXTRA_ATLAS_KEYS.map((k) => EXTRA_GRID_ATLASES[k]?.url).filter(
    (u): u is string => Boolean(u)
  );
}

export function getHeroExtraAtlasFxUrls(heroId: string): string[] {
  const keys = HERO_EXTRA_ATLAS_KEYS[heroId];
  if (!keys) return [];
  return keys
    .map((k) => EXTRA_GRID_ATLASES[k]?.url)
    .filter((u): u is string => Boolean(u));
}

const cachedFrameListByKey = new Map<string, number[]>();

export function expandAtlasFrameIndices(
  totalFrames: number,
  filter?: number[] | { start: number; end: number }
): number[] {
  if (totalFrames <= 0) return [];
  if (!filter) {
    const key = `all:${totalFrames}`;
    let cached = cachedFrameListByKey.get(key);
    if (!cached) {
      cached = Array.from({ length: totalFrames }, (_, i) => i);
      cachedFrameListByKey.set(key, cached);
    }
    return cached;
  }
  if (Array.isArray(filter)) {
    const key = `arr:${totalFrames}:${filter.join(',')}`;
    let cached = cachedFrameListByKey.get(key);
    if (!cached) {
      cached = filter.filter((idx) => idx >= 0 && idx < totalFrames);
      if (cachedFrameListByKey.size > 256) cachedFrameListByKey.clear();
      cachedFrameListByKey.set(key, cached);
    }
    return cached;
  }
  const start = Math.max(0, Math.min(totalFrames - 1, Math.floor(filter.start)));
  const end = Math.max(start, Math.min(totalFrames - 1, Math.floor(filter.end)));
  const key = `rng:${totalFrames}:${start}:${end}`;
  let cached = cachedFrameListByKey.get(key);
  if (!cached) {
    cached = [];
    for (let i = start; i <= end; i++) cached.push(i);
    if (cachedFrameListByKey.size > 256) cachedFrameListByKey.clear();
    cachedFrameListByKey.set(key, cached);
  }
  return cached;
}

export function resolveAtlasDef(atlasKey: string): {
  def: TankAnimDef | null;
  atlasW: number;
  atlasH: number;
} {
  const sakuga = getSakugaAnimDef(atlasKey);
  if (sakuga) {
    const spec = getSakugaSpec(atlasKey);
    return {
      def: sakuga,
      atlasW: spec ? spec.cols * spec.cellW : 2048,
      atlasH: spec ? spec.rows * spec.cellH : 2048,
    };
  }
  const grid = EXTRA_GRID_ATLASES[atlasKey];
  if (grid) {
    const key = `grid:${atlasKey}`;
    let def = gridCache.get(key);
    if (!def) {
      const frames = [];
      const inset = Math.max(0, grid.insetPx ?? 0);
      const frameW = Math.max(1, grid.cellW - inset * 2);
      const frameH = Math.max(1, grid.cellH - inset * 2);
      for (let i = 0; i < grid.frames; i++) {
        const col = i % grid.cols;
        const row = Math.floor(i / grid.cols);
        frames.push({
          sx: col * grid.cellW + inset,
          sy: row * grid.cellH + inset,
          w: frameW,
          h: frameH,
          offsetX: -frameW * 0.5,
          offsetY: -frameH * 0.5,
          empty: false,
          atlasUrl: grid.url,
        });
      }
      def = { atlasUrl: grid.url, fps: grid.fps, frames };
      gridCache.set(key, def);
    }
    return { def, atlasW: grid.cols * grid.cellW, atlasH: grid.rows * grid.cellH };
  }

  if (atlasKey.startsWith('catalog:')) {
    const parts = atlasKey.split(':');
    if (parts.length === 3) {
      const tankId = parts[1] as TankId;
      const anim = parts[2];
      const def = resolveTankAnim(anim, tankId);
      return { def, atlasW: 0, atlasH: 0 };
    }
  }

  const fallbackDef = resolveTankAnim(atlasKey);
  return { def: fallbackDef, atlasW: 0, atlasH: 0 };
}

const gridCache = new Map<string, TankAnimDef>();

export function computeAtlasLayerDuration(layer: AtlasFxLayerSpec): number {
  if (layer.duration !== undefined && layer.duration > 0) {
    return layer.duration;
  }
  const { def } = resolveAtlasDef(layer.atlas);
  const fps = Math.max(1, layer.fps || def?.fps || 24);
  if (!def || def.frames.length === 0) return 0.3;
  const indices = expandAtlasFrameIndices(def.frames.length, layer.frames);
  const count = Math.max(1, indices.length);
  return count / fps;
}

export function evaluateAtlasOpacity(
  progress: number,
  start: number,
  peak: number,
  end: number,
  fadeInRatio: number,
  fadeOutRatio: number
): number {
  const p = Math.max(0, Math.min(1, progress));
  const fi = Math.max(0, Math.min(0.49, fadeInRatio));
  const fo = Math.max(0, Math.min(0.95, fadeOutRatio));
  if (fi > 0 && p < fi) {
    const t = p / fi;
    return start + (peak - start) * t;
  }
  const fadeOutStart = Math.max(fi, 1 - fo);
  if (fo > 0 && p > fadeOutStart) {
    const t = (p - fadeOutStart) / Math.max(0.0001, 1 - fadeOutStart);
    return peak + (end - peak) * t;
  }
  return peak;
}

export function evaluateAtlasScaleMultiplier(progress: number, start: number, end: number): number {
  const p = Math.max(0, Math.min(1, progress));
  return start + (end - start) * p;
}

export function normalizeOpacityCurve(opacity?: number | AtlasFxOpacityCurve): {
  start: number;
  peak: number;
  end: number;
  fadeInRatio: number;
  fadeOutRatio: number;
} {
  if (opacity === undefined) {
    return { start: 1, peak: 1, end: 0, fadeInRatio: 0, fadeOutRatio: 0.25 };
  }
  if (typeof opacity === 'number') {
    return { start: opacity, peak: opacity, end: 0, fadeInRatio: 0, fadeOutRatio: 0.2 };
  }
  return {
    start: opacity.start ?? opacity.peak ?? 1,
    peak: opacity.peak ?? 1,
    end: opacity.end ?? 0,
    fadeInRatio: opacity.fadeInRatio ?? 0.08,
    fadeOutRatio: opacity.fadeOutRatio ?? 0.3,
  };
}

export interface AtlasQuadDimensions {
  widthMeters: number;
  heightMeters: number;
}

export function computeAtlasQuadDimensions(
  frameW: number,
  frameH: number,
  scaleW: number,
  scaleH: number
): AtlasQuadDimensions {
  if (scaleH > 0 && Math.abs(scaleW - scaleH) > 0.001) {
    return { widthMeters: scaleW, heightMeters: scaleH };
  }
  const safeW = Math.max(1, frameW);
  const safeH = Math.max(1, frameH);
  if (safeW >= safeH) {
    return {
      widthMeters: scaleW,
      heightMeters: scaleW * (safeH / safeW),
    };
  }
  return {
    widthMeters: scaleW * (safeW / safeH),
    heightMeters: scaleW,
  };
}

export interface DirectionalBillboardBasis {
  screenAngleRad: number;
  flipY: boolean;
  projectedX: number;
  projectedY: number;
}

/**
 * Projects a horizontal 2D attack angle onto the camera screen plane so a side-drawn
 * directional VFX atlas (`+X` pointing right) always faces the camera at full aspect
 * ratio with zero edge-on flattening across all 360° directions.
 * Automatically sets `flipY` when pointing into the left hemisphere (`sx < -0.001`)
 * so top highlights / bottom shadows stay upright when aimed left.
 */
export function computeDirectionalBillboardBasis(
  angleRad: number,
  camRight: { x: number; y: number; z: number },
  camUp: { x: number; y: number; z: number }
): DirectionalBillboardBasis {
  const dirX = Math.cos(angleRad);
  const dirZ = Math.sin(angleRad);
  const sx = dirX * camRight.x + dirZ * camRight.z;
  const sy = dirX * camUp.x + dirZ * camUp.z;
  const screenAngleRad = sx === 0 && sy === 0 ? 0 : Math.atan2(sy, sx);
  return {
    screenAngleRad,
    flipY: sx < -0.001,
    projectedX: sx,
    projectedY: sy,
  };
}

const ATLAS_FX_VERTEX_SHADER = /* glsl */ `
  uniform vec4 uUvRect;
  uniform vec2 uFlip;
  varying vec2 vUv;
  void main() {
    vec2 baseUv = uv;
    if (uFlip.x > 0.5) baseUv.x = 1.0 - baseUv.x;
    if (uFlip.y > 0.5) baseUv.y = 1.0 - baseUv.y;
    vUv = uUvRect.xy + baseUv * uUvRect.zw;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ATLAS_FX_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    vec4 texel = texture2D(uMap, vUv);
    float alpha = texel.a * uOpacity;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(texel.rgb * uColor, alpha);
  }
`;

interface AtlasFxQuadRig {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  normalMaterial: THREE.ShaderMaterial;
  additiveMaterial: THREE.ShaderMaterial;
}

const cachedTintRgb = new Map<string, { r: number; g: number; b: number }>();

function createAtlasMaterial(
  fallbackTexture: THREE.Texture,
  blending: THREE.Blending
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: fallbackTexture },
      uUvRect: { value: new THREE.Vector4(0, 0, 1, 1) },
      uFlip: { value: new THREE.Vector2(0, 0) },
      uColor: { value: new THREE.Vector3(1, 1, 1) },
      uOpacity: { value: 1 },
    },
    vertexShader: ATLAS_FX_VERTEX_SHADER,
    fragmentShader: ATLAS_FX_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    blending,
    toneMapped: false,
  });
}

export class AtlasFxRenderer {
  private readonly sharedGeometry = new THREE.PlaneGeometry(1, 1);
  private readonly pool: AtlasFxQuadRig[] = [];
  private readonly group: THREE.Group;
  private readonly tmpQuatA = new THREE.Quaternion();
  private readonly tmpQuatB = new THREE.Quaternion();
  private readonly tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly tmpColor = new THREE.Color();
  private readonly upVec = new THREE.Vector3(0, 1, 0);
  private readonly xVec = new THREE.Vector3(1, 0, 0);
  private readonly zVec = new THREE.Vector3(0, 0, 1);
  private readonly camRight = new THREE.Vector3();
  private readonly camUp = new THREE.Vector3();
  private readonly tmpPos = { x: 0, z: 0 };

  constructor(parentGroup: THREE.Group, private readonly maxQuads: number = ATLAS_FX_MAX_QUADS) {
    this.group = new THREE.Group();
    this.group.name = 'atlas-fx-pool';
    parentGroup.add(this.group);
  }

  private getOrCreateRig(index: number, fallbackTexture: THREE.Texture): AtlasFxQuadRig | null {
    if (index >= this.maxQuads) return null;
    let rig = this.pool[index];
    if (rig) return rig;

    const normalMaterial = createAtlasMaterial(fallbackTexture, THREE.NormalBlending);
    const additiveMaterial = createAtlasMaterial(fallbackTexture, THREE.AdditiveBlending);

    const mesh = new THREE.Mesh(this.sharedGeometry, normalMaterial);
    mesh.visible = false;
    mesh.frustumCulled = false;
    this.group.add(mesh);

    rig = { mesh, normalMaterial, additiveMaterial };
    this.pool[index] = rig;
    return rig;
  }

  /**
   * Pre-allocates pooled quad rigs with pre-built normal and additive shader materials
   * so switching blending modes mid-combat NEVER triggers material.needsUpdate / shader churn.
   */
  public warmup(count: number, fallbackTexture: THREE.Texture): void {
    const target = Math.max(0, Math.min(this.maxQuads, Math.floor(count)));
    for (let i = 0; i < target; i++) {
      const rig = this.getOrCreateRig(i, fallbackTexture);
      if (!rig) break;
      rig.mesh.visible = false;
    }
  }

  public getRepresentativeMeshes(fallbackTexture: THREE.Texture): {
    normalMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null;
    additiveMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null;
  } {
    const rigA = this.getOrCreateRig(0, fallbackTexture);
    const rigB = this.getOrCreateRig(1, fallbackTexture);
    if (rigA) rigA.mesh.material = rigA.normalMaterial;
    if (rigB) rigB.mesh.material = rigB.additiveMaterial;
    return {
      normalMesh: rigA ? rigA.mesh : null,
      additiveMesh: rigB ? rigB.mesh : null,
    };
  }

  public update(
    items: readonly AtlasFxSnapshotItem[],
    camera: THREE.Camera,
    getVfxTexture: (url: string) => THREE.Texture | null,
    fallbackTexture: THREE.Texture,
    world2DTo3D: (x2d: number, y2d: number, out: { x: number; z: number }) => void,
    groundHeightAt: (x3d: number, z3d: number) => number,
    isInScene: (x3d: number, y3d: number, z3d: number, radius: number) => boolean,
    visualScale = 1.0
  ): void {
    this.camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    this.camUp.set(0, 1, 0).applyQuaternion(camera.quaternion);

    let used = 0;
    for (let i = 0; i < items.length && used < this.maxQuads; i++) {
      const fx = items[i];
      const { def } = resolveAtlasDef(fx.atlas);
      if (!def || def.frames.length === 0) continue;

      const indices = expandAtlasFrameIndices(def.frames.length, fx.frames);
      if (indices.length === 0) continue;

      const rawIdx = Math.floor(fx.elapsed * Math.max(1, fx.fps));
      const seqIdx = fx.loop
        ? ((rawIdx % indices.length) + indices.length) % indices.length
        : Math.min(indices.length - 1, Math.max(0, rawIdx));
      const frame = def.frames[indices[seqIdx]];
      if (!frame || frame.empty) continue;

      const tex = getVfxTexture(frame.atlasUrl);
      if (!tex) continue;
      const texSize = getTextureLogicalSize(tex);
      const imgW = texSize.width;
      const imgH = texSize.height;
      if (imgW <= 0 || imgH <= 0) continue;

      world2DTo3D(fx.x, fx.y, this.tmpPos);
      const groundY = groundHeightAt(this.tmpPos.x, this.tmpPos.z);

      const progress = fx.duration > 0 ? Math.min(1, Math.max(0, fx.elapsed / fx.duration)) : 1;
      const opacity = evaluateAtlasOpacity(
        progress,
        fx.opacityStart,
        fx.opacityPeak,
        fx.opacityEnd,
        fx.fadeInRatio,
        fx.fadeOutRatio
      );
      if (opacity <= 0.01) continue;

      const scaleMult = evaluateAtlasScaleMultiplier(progress, fx.scaleStart, fx.scaleEnd);
      const dims = computeAtlasQuadDimensions(
        frame.w,
        frame.h,
        fx.scaleW * scaleMult * visualScale,
        fx.scaleH * scaleMult * visualScale
      );
      const offsetUp = fx.offsetUp * visualScale;
      const offsetForward = fx.offsetForward * visualScale;
      const offsetRight = fx.offsetRight * visualScale;
      const cullRadius = Math.max(8, Math.hypot(dims.widthMeters, dims.heightMeters));
      if (!isInScene(this.tmpPos.x, groundY + offsetUp, this.tmpPos.z, cullRadius)) continue;

      const rig = this.getOrCreateRig(used, fallbackTexture);
      if (!rig) break;
      used++;

      const effOrient = fx.orient === 'attached' ? fx.attachedMode : fx.orient;
      const cosA = Math.cos(fx.angle);
      const sinA = Math.sin(fx.angle);
      // Local forward = (+cosA, +sinA) in 2D -> (+cosA, 0, +sinA) in 3D
      // Local right = (-sinA, +cosA) in 2D -> (-sinA, 0, +cosA) in 3D
      const wx = this.tmpPos.x + cosA * offsetForward - sinA * offsetRight;
      const wz = this.tmpPos.z + sinA * offsetForward + cosA * offsetRight;
      const wy = groundY + offsetUp + (fx.id % 12) * 0.004;

      const u0 = frame.sx / imgW;
      const uSize = frame.w / imgW;
      const v0 = 1 - (frame.sy + frame.h) / imgH;
      const vSize = frame.h / imgH;

      const mat = fx.blend === 'additive' ? rig.additiveMaterial : rig.normalMaterial;
      if (rig.mesh.material !== mat) {
        rig.mesh.material = mat;
      }

      const tintKey = fx.tint || '#ffffff';
      let rgb = cachedTintRgb.get(tintKey);
      if (!rgb) {
        this.tmpColor.set(tintKey);
        rgb = { r: this.tmpColor.r, g: this.tmpColor.g, b: this.tmpColor.b };
        if (cachedTintRgb.size > 128) cachedTintRgb.clear();
        cachedTintRgb.set(tintKey, rgb);
      }

      mat.uniforms.uMap.value = tex;
      (mat.uniforms.uUvRect.value as THREE.Vector4).set(u0, v0, uSize, vSize);
      (mat.uniforms.uFlip.value as THREE.Vector2).set(fx.flipX ? 1 : 0, fx.flipY ? 1 : 0);
      (mat.uniforms.uColor.value as THREE.Vector3).set(rgb.r, rgb.g, rgb.b);
      mat.uniforms.uOpacity.value = opacity;

      const spinAngle = fx.spinSpeed * fx.elapsed;

      if (effOrient === 'billboard') {
        rig.mesh.position.set(wx, wy, wz);
        rig.mesh.quaternion.copy(camera.quaternion);
        if (fx.tiltRad !== 0 || spinAngle !== 0 || fx.angleOffsetRad !== 0) {
          this.tmpQuatB.setFromAxisAngle(this.zVec, fx.tiltRad + spinAngle + fx.angleOffsetRad);
          rig.mesh.quaternion.multiply(this.tmpQuatB);
        }
      } else if (effOrient === 'dirBillboard') {
        const basis = computeDirectionalBillboardBasis(fx.angle, this.camRight, this.camUp);
        const totalZ = basis.screenAngleRad + fx.angleOffsetRad + spinAngle;
        rig.mesh.position.set(wx, wy, wz);
        rig.mesh.quaternion.copy(camera.quaternion);
        if (totalZ !== 0) {
          this.tmpQuatB.setFromAxisAngle(this.zVec, totalZ);
          rig.mesh.quaternion.multiply(this.tmpQuatB);
        }
        // Only auto-flip Y for right-pointing (+X) art so vertical (+Y) sprites don't invert tip/tail
        const autoFlipY = Math.abs(fx.angleOffsetRad) < 0.5 && basis.flipY;
        const autoFlipX = Math.abs(fx.angleOffsetRad) >= 0.5 && basis.flipY;
        const finalFlipX = fx.flipX !== autoFlipX;
        const finalFlipY = fx.flipY !== autoFlipY;
        (mat.uniforms.uFlip.value as THREE.Vector2).set(
          finalFlipX ? 1 : 0,
          finalFlipY ? 1 : 0
        );
      } else if (effOrient === 'ground') {
        rig.mesh.position.set(wx, wy, wz);
        this.tmpEuler.set(
          -Math.PI / 2,
          -(fx.angle + fx.angleOffsetRad + spinAngle),
          0,
          'YXZ'
        );
        rig.mesh.quaternion.setFromEuler(this.tmpEuler);
      } else {
        // 'alongSwing': align local plane horizontally/tilted along attack angle
        const isSakugaSlash = isSakugaSlashAnim(fx.atlas);
        const alignZ = isSakugaSlash
          ? computeSakugaSlashLocalAlignRad(fx.flipY)
          : fx.angleOffsetRad;
        this.tmpQuatA.setFromAxisAngle(this.upVec, -fx.angle);
        this.tmpQuatB.setFromAxisAngle(this.xVec, -Math.PI / 2 + fx.tiltRad);
        this.tmpQuatA.multiply(this.tmpQuatB);
        this.tmpQuatB.setFromAxisAngle(this.zVec, alignZ + spinAngle);
        this.tmpQuatA.multiply(this.tmpQuatB);
        rig.mesh.position.set(wx, wy, wz);
        rig.mesh.quaternion.copy(this.tmpQuatA);
        if (isSakugaSlash) {
          // Sakuga slash flipY mirrors cutting orientation via scale Y sign in addition to uFlip
          (mat.uniforms.uFlip.value as THREE.Vector2).set(fx.flipX ? 1 : 0, 0);
        }
      }

      const finalScaleY =
        effOrient === 'alongSwing' && isSakugaSlashAnim(fx.atlas) && fx.flipY
          ? -dims.heightMeters
          : dims.heightMeters;
      rig.mesh.scale.set(dims.widthMeters, finalScaleY, 1);
      rig.mesh.renderOrder = fx.renderOrder;
      rig.mesh.visible = true;
    }

    for (let i = used; i < this.pool.length; i++) {
      this.pool[i].mesh.visible = false;
    }
  }

  public dispose(): void {
    this.sharedGeometry.dispose();
    for (const rig of this.pool) {
      rig.normalMaterial.dispose();
      rig.additiveMaterial.dispose();
      this.group.remove(rig.mesh);
    }
    this.pool.length = 0;
  }
}
