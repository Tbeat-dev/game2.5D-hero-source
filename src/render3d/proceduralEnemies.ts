import * as THREE from 'three';
import type { EnemySnapshot } from '../game/engine';
import type { BossPhase, BossTelegraphSnapshot, EnemyArchetype } from '../game/types';

export const MAX_PROCEDURAL_ENEMY_POOL = 28;
export const MAX_BOSS_TELEGRAPH_POOL = 12;

interface SwappableMeshSlot {
  mesh: THREE.Mesh;
  baseMat: THREE.Material;
}

interface ProceduralEnemyRig {
  archetype: EnemyArchetype;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  weaponGroup: THREE.Group;
  swappable: SwappableMeshSlot[];
  shadow: THREE.Mesh;
  telegraphOuter: THREE.Mesh;
  telegraphFill: THREE.Mesh;
  telegraphOuterMat: THREE.MeshBasicMaterial;
  telegraphFillMat: THREE.MeshBasicMaterial;
  eliteAura: THREE.Mesh | null;
  bossAuraMat: THREE.MeshBasicMaterial | null;
  bossEnergyMat: THREE.MeshBasicMaterial | null;
  bossArmorEmissiveMat: THREE.MeshToonMaterial | null;
  hpBg: THREE.Mesh;
  hpFill: THREE.Mesh;
  hpFillMat: THREE.MeshBasicMaterial;
  historyEyeGroup: THREE.Group;
  historyEyeMat: THREE.MeshBasicMaterial;
  isFlashed: boolean;
}

function createToonGradientTexture(): THREE.DataTexture {
  // 4-step crisp anime cel-shading gradient
  const data = new Uint8Array([
    68, 68, 68, 255,
    132, 132, 132, 255,
    198, 198, 198, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(6, 10, 18, 0.72)');
  grad.addColorStop(0.65, 'rgba(6, 10, 18, 0.34)');
  grad.addColorStop(1, 'rgba(6, 10, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEliteRuneTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.translate(64, 64);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 44, 0, Math.PI * 2);
  ctx.stroke();

  // 6-pointed anime seal star
  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 2.2;
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    for (let i = 0; i <= 3; i++) {
      const a = (i * (Math.PI * 2)) / 3 + pass * (Math.PI / 3);
      const px = Math.cos(a) * 44;
      const py = Math.sin(a) * 44;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const _tmpWorld = { x: 0, z: 0 };
const _tmpQuat = new THREE.Quaternion();
const _tmpRight = new THREE.Vector3();
const ALL_ARCHETYPES: readonly EnemyArchetype[] = ['melee', 'ranged', 'fast', 'tank', 'elite', 'boss'];

export class ProceduralEnemyRenderer {
  private readonly parentGroup: THREE.Group;
  private readonly gradientMap: THREE.DataTexture;
  private readonly shadowTex: THREE.CanvasTexture;
  private readonly runeTex: THREE.CanvasTexture;

  // Shared materials (NO per-hit allocations!)
  private readonly hitFlashMat: THREE.MeshBasicMaterial;
  private readonly whiteFlashMat: THREE.MeshBasicMaterial;
  private readonly shadowMat: THREE.MeshBasicMaterial;
  private readonly eliteAuraMat: THREE.MeshBasicMaterial;
  private readonly hpBgMat: THREE.MeshBasicMaterial;

  private readonly sharedGeos: THREE.BufferGeometry[] = [];
  private readonly sharedMats: THREE.Material[] = [];

  // Pre-built archetype geometry/material caches
  private readonly geoCache: Record<string, THREE.BufferGeometry> = {};
  private readonly matCache: Record<string, THREE.Material> = {};

  private readonly poolByArchetype: Record<EnemyArchetype, ProceduralEnemyRig[]> = {
    melee: [],
    ranged: [],
    fast: [],
    tank: [],
    elite: [],
    boss: [],
  };

  private readonly worldScaleK: number;
  private disposed = false;

  constructor(parentGroup: THREE.Group, worldScaleK = 14) {
    this.parentGroup = parentGroup;
    this.worldScaleK = worldScaleK;

    this.gradientMap = createToonGradientTexture();
    this.shadowTex = createContactShadowTexture();
    this.runeTex = createEliteRuneTexture();

    this.hitFlashMat = new THREE.MeshBasicMaterial({
      color: 0xff6b81,
      toneMapped: false,
    });
    this.whiteFlashMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
    });
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    });
    this.eliteAuraMat = new THREE.MeshBasicMaterial({
      map: this.runeTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.86,
      side: THREE.DoubleSide,
    });
    this.hpBgMat = new THREE.MeshBasicMaterial({
      color: 0x0b1120,
      transparent: true,
      opacity: 0.78,
      depthTest: false,
      side: THREE.DoubleSide,
    });

    this.sharedMats.push(
      this.hitFlashMat,
      this.whiteFlashMat,
      this.shadowMat,
      this.eliteAuraMat,
      this.hpBgMat
    );

    this.buildSharedAssets();
  }

  private trackGeo<T extends THREE.BufferGeometry>(key: string, geo: T): T {
    this.geoCache[key] = geo;
    this.sharedGeos.push(geo);
    return geo;
  }

  private toonMat(key: string, color: number, emissive = 0x000000, emissiveIntensity = 0): THREE.MeshToonMaterial {
    if (this.matCache[key]) return this.matCache[key] as THREE.MeshToonMaterial;
    const mat = new THREE.MeshToonMaterial({
      color,
      emissive,
      emissiveIntensity,
      gradientMap: this.gradientMap,
    });
    this.matCache[key] = mat;
    this.sharedMats.push(mat);
    return mat;
  }

  private glowMat(key: string, color: number): THREE.MeshBasicMaterial {
    if (this.matCache[key]) return this.matCache[key] as THREE.MeshBasicMaterial;
    const mat = new THREE.MeshBasicMaterial({
      color,
      toneMapped: false,
    });
    this.matCache[key] = mat;
    this.sharedMats.push(mat);
    return mat;
  }

  private buildSharedAssets(): void {
    // Ground helper geometries
    const shadowGeo = new THREE.PlaneGeometry(1, 1);
    shadowGeo.rotateX(-Math.PI / 2);
    this.trackGeo('shadow', shadowGeo);

    const ringOuter = new THREE.RingGeometry(0.86, 1.0, 32);
    ringOuter.rotateX(-Math.PI / 2);
    this.trackGeo('teleOuter', ringOuter);

    const disc = new THREE.CircleGeometry(1, 28);
    disc.rotateX(-Math.PI / 2);
    this.trackGeo('teleFill', disc);

    const auraGeo = new THREE.PlaneGeometry(2.6, 2.6);
    auraGeo.rotateX(-Math.PI / 2);
    this.trackGeo('eliteAura', auraGeo);

    this.trackGeo('hpBg', new THREE.PlaneGeometry(1.75, 0.16));
    this.trackGeo('hpFill', new THREE.PlaneGeometry(1, 0.11));

    // Sculpted silhouette parts (NO bare single-color Box/Sphere!)
    this.trackGeo('torsoHex', new THREE.CylinderGeometry(0.46, 0.34, 0.88, 6));
    this.trackGeo('torsoTank', new THREE.CylinderGeometry(0.72, 0.56, 1.08, 8));
    this.trackGeo('skirtRobe', new THREE.ConeGeometry(0.68, 1.05, 8));
    this.trackGeo('headHelm', new THREE.DodecahedronGeometry(0.32, 0));
    this.trackGeo('headTank', new THREE.CylinderGeometry(0.34, 0.38, 0.42, 6));
    this.trackGeo('pauldron', new THREE.ConeGeometry(0.28, 0.42, 5));
    this.trackGeo('pauldronTank', new THREE.DodecahedronGeometry(0.42, 0));
    this.trackGeo('horn', new THREE.ConeGeometry(0.08, 0.46, 5));
    this.trackGeo('crest', new THREE.OctahedronGeometry(0.22, 0));
    this.trackGeo('eyePip', new THREE.OctahedronGeometry(0.065, 0));
    this.trackGeo('historyEyeSpeck', new THREE.SphereGeometry(0.072, 6, 6));
    this.trackGeo('mageHat', new THREE.ConeGeometry(0.62, 0.82, 8));
    this.trackGeo('mageBrim', new THREE.TorusGeometry(0.46, 0.08, 6, 12));
    this.trackGeo('staffShaft', new THREE.CylinderGeometry(0.045, 0.055, 1.65, 6));
    this.trackGeo('crystalOrb', new THREE.OctahedronGeometry(0.22, 0));
    this.trackGeo('blade', new THREE.ConeGeometry(0.11, 1.45, 4));
    this.trackGeo('greatBlade', new THREE.ConeGeometry(0.18, 2.05, 4));
    this.trackGeo('dagger', new THREE.ConeGeometry(0.075, 0.92, 4));
    this.trackGeo('scarfTail', new THREE.ConeGeometry(0.14, 0.86, 4));
    this.trackGeo('shield', new THREE.CylinderGeometry(0.56, 0.42, 0.14, 6));
    this.trackGeo('hammerHead', new THREE.CylinderGeometry(0.34, 0.34, 0.62, 6));
    this.trackGeo('haloRing', new THREE.TorusGeometry(0.68, 0.05, 6, 16));
    this.trackGeo('coreGem', new THREE.OctahedronGeometry(0.2, 0));
    this.trackGeo('beltRing', new THREE.TorusGeometry(0.44, 0.065, 5, 8));
    this.trackGeo('wingBlade', new THREE.ConeGeometry(0.22, 1.38, 4));
    this.trackGeo('crownSpike', new THREE.ConeGeometry(0.09, 0.56, 4));
  }

  private addPart(
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    swappable: SwappableMeshSlot[],
    px = 0,
    py = 0,
    pz = 0,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(px, py, pz);
    mesh.rotation.set(rx, ry, rz);
    mesh.scale.set(sx, sy, sz);
    parent.add(mesh);
    swappable.push({ mesh, baseMat: mat });
    return mesh;
  }

  private buildArchetypeRig(archetype: EnemyArchetype): ProceduralEnemyRig {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    const weaponGroup = new THREE.Group();
    const swappable: SwappableMeshSlot[] = [];

    root.add(bodyGroup);
    bodyGroup.add(weaponGroup);

    const g = this.geoCache;

    if (archetype === 'melee') {
      const armor = this.toonMat('melee_armor', 0x991b1b, 0x3b0a0a, 0.18);
      const dark = this.toonMat('melee_dark', 0x1e293b);
      const trim = this.toonMat('melee_trim', 0xf59e0b, 0x78350f, 0.2);
      const steel = this.toonMat('melee_steel', 0xe2e8f0, 0x475569, 0.12);
      const eye = this.glowMat('melee_eye', 0xfef08a);

      this.addPart(bodyGroup, g.torsoHex, armor, swappable, 0, 0.72, 0);
      this.addPart(bodyGroup, g.beltRing, trim, swappable, 0, 0.42, 0, Math.PI / 2, 0, 0);
      this.addPart(bodyGroup, g.headHelm, dark, swappable, 0, 1.38, 0);
      this.addPart(bodyGroup, g.crest, trim, swappable, 0, 1.66, 0.18, 0.35, 0, 0, 0.7, 1.1, 0.35);
      this.addPart(bodyGroup, g.horn, trim, swappable, 0.24, 1.56, 0.08, 0.2, 0, -0.58);
      this.addPart(bodyGroup, g.horn, trim, swappable, -0.24, 1.56, 0.08, 0.2, 0, 0.58);
      this.addPart(bodyGroup, g.pauldron, dark, swappable, 0.56, 1.0, 0, 0, 0, -1.05);
      this.addPart(bodyGroup, g.pauldron, dark, swappable, -0.56, 1.0, 0, 0, 0, 1.05);
      this.addPart(bodyGroup, g.eyePip, eye, swappable, 0.12, 1.38, 0.28);
      this.addPart(bodyGroup, g.eyePip, eye, swappable, -0.12, 1.38, 0.28);

      // Katana arm (oriented +X forward in local rig space after root yaw)
      weaponGroup.position.set(0.54, 0.86, 0.18);
      this.addPart(weaponGroup, g.blade, steel, swappable, 0.06, 0.22, 0.62, Math.PI * 0.42, 0, -0.22);
      this.addPart(weaponGroup, g.crest, trim, swappable, 0.02, 0.08, 0.08, 0, 0, 0, 0.55, 0.3, 0.55);
    } else if (archetype === 'ranged') {
      const robe = this.toonMat('ranged_robe', 0x1d4ed8, 0x0c2461, 0.2);
      const cloak = this.toonMat('ranged_cloak', 0x312e81);
      const gold = this.toonMat('ranged_gold', 0x38bdf8, 0x0369a1, 0.25);
      const orb = this.glowMat('ranged_orb', 0x7dd3fc);

      this.addPart(bodyGroup, g.skirtRobe, robe, swappable, 0, 0.58, 0);
      this.addPart(bodyGroup, g.torsoHex, cloak, swappable, 0, 0.96, 0, 0, 0, 0, 0.78, 0.76, 0.78);
      this.addPart(bodyGroup, g.headHelm, cloak, swappable, 0, 1.42, 0, 0, 0, 0, 0.92, 0.92, 0.92);
      this.addPart(bodyGroup, g.mageBrim, gold, swappable, 0, 1.56, 0, Math.PI / 2, 0, 0, 1.05, 1.05, 0.7);
      this.addPart(bodyGroup, g.mageHat, robe, swappable, 0, 1.98, -0.05, -0.16, 0, 0, 0.95, 1.15, 0.95);
      this.addPart(bodyGroup, g.eyePip, orb, swappable, 0.11, 1.42, 0.26);
      this.addPart(bodyGroup, g.eyePip, orb, swappable, -0.11, 1.42, 0.26);

      weaponGroup.position.set(0.56, 0.85, 0.24);
      this.addPart(weaponGroup, g.staffShaft, cloak, swappable, 0, 0.1, 0, 0.18, 0, 0);
      this.addPart(weaponGroup, g.crystalOrb, orb, swappable, 0, 0.98, 0.16);
      this.addPart(weaponGroup, g.beltRing, gold, swappable, 0, 0.98, 0.16, Math.PI / 2, 0, 0, 0.55, 0.55, 0.55);
    } else if (archetype === 'fast') {
      const body = this.toonMat('fast_body', 0x581c87, 0x2e1065, 0.22);
      const scarf = this.toonMat('fast_scarf', 0xc026d3, 0x701a75, 0.25);
      const blade = this.glowMat('fast_blade', 0xf0abfc);
      const eye = this.glowMat('fast_eye', 0xff4791);

      bodyGroup.rotation.x = 0.28; // Agile forward crouch
      this.addPart(bodyGroup, g.torsoHex, body, swappable, 0, 0.56, 0, 0, 0, 0, 0.78, 0.78, 0.86);
      this.addPart(bodyGroup, g.headHelm, body, swappable, 0, 1.08, 0.16, 0, 0, 0, 0.86, 0.8, 0.92);
      this.addPart(bodyGroup, g.horn, scarf, swappable, 0.2, 1.32, 0.04, -0.6, 0, -0.35, 0.9, 1.05, 0.9);
      this.addPart(bodyGroup, g.horn, scarf, swappable, -0.2, 1.32, 0.04, -0.6, 0, 0.35, 0.9, 1.05, 0.9);
      // Swept scarf tails
      this.addPart(bodyGroup, g.scarfTail, scarf, swappable, 0.14, 0.92, -0.45, -1.18, 0.2, 0);
      this.addPart(bodyGroup, g.scarfTail, scarf, swappable, -0.14, 0.84, -0.52, -1.08, -0.24, 0);
      this.addPart(bodyGroup, g.eyePip, eye, swappable, 0.1, 1.1, 0.42);
      this.addPart(bodyGroup, g.eyePip, eye, swappable, -0.1, 1.1, 0.42);

      // Twin violet daggers
      weaponGroup.position.set(0, 0.62, 0.34);
      this.addPart(weaponGroup, g.dagger, blade, swappable, 0.46, 0, 0.28, Math.PI * 0.48, 0, -0.15);
      this.addPart(weaponGroup, g.dagger, blade, swappable, -0.46, 0, 0.28, Math.PI * 0.48, 0, 0.15);
    } else if (archetype === 'tank') {
      const iron = this.toonMat('tank_iron', 0x334155, 0x0f172a, 0.14);
      const plate = this.toonMat('tank_plate', 0x475569);
      const rim = this.toonMat('tank_rim', 0xd97706, 0x78350f, 0.18);
      const core = this.glowMat('tank_core', 0xfb923c);

      this.addPart(bodyGroup, g.torsoTank, iron, swappable, 0, 0.88, 0);
      this.addPart(bodyGroup, g.beltRing, rim, swappable, 0, 0.56, 0, Math.PI / 2, 0, 0, 1.55, 1.55, 1.3);
      this.addPart(bodyGroup, g.coreGem, core, swappable, 0, 0.96, 0.62, 0, 0, 0, 1.15, 1.15, 0.65);
      this.addPart(bodyGroup, g.pauldronTank, plate, swappable, 0.86, 1.24, 0);
      this.addPart(bodyGroup, g.pauldronTank, plate, swappable, -0.86, 1.24, 0);
      this.addPart(bodyGroup, g.headTank, iron, swappable, 0, 1.66, 0.04);
      this.addPart(bodyGroup, g.horn, rim, swappable, 0.34, 1.9, 0.08, 0.12, 0, -0.5, 1.45, 1.25, 1.45);
      this.addPart(bodyGroup, g.horn, rim, swappable, -0.34, 1.9, 0.08, 0.12, 0, 0.5, 1.45, 1.25, 1.45);
      this.addPart(bodyGroup, g.eyePip, core, swappable, 0.14, 1.66, 0.38, 0, 0, 0, 1.25, 1.0, 1.0);
      this.addPart(bodyGroup, g.eyePip, core, swappable, -0.14, 1.66, 0.38, 0, 0, 0, 1.25, 1.0, 1.0);

      // Tower shield left + heavy warhammer right
      this.addPart(bodyGroup, g.shield, plate, swappable, -0.78, 0.9, 0.56, Math.PI / 2, 0.28, 0, 1.05, 1.0, 1.3);
      weaponGroup.position.set(0.92, 1.06, 0.24);
      this.addPart(weaponGroup, g.staffShaft, iron, swappable, 0, 0.12, 0.18, 0.45, 0, 0, 1.4, 0.95, 1.4);
      this.addPart(weaponGroup, g.hammerHead, rim, swappable, 0, 0.72, 0.48, 0, 0, Math.PI / 2, 1.05, 1.15, 1.05);
    } else if (archetype === 'boss') {
      // BOSS — Oni Sovereign (distinct silhouette, shoulder armor, crown, energy wings, phase-reactive core)
      const obsidian = this.toonMat('boss_obsidian', 0x111827, 0x1e1b4b, 0.22);
      const armor = new THREE.MeshToonMaterial({
        color: 0x6b1025,
        emissive: 0x450a0a,
        emissiveIntensity: 0.35,
        gradientMap: this.gradientMap,
      });
      this.sharedMats.push(armor);
      const gold = this.toonMat('boss_gold', 0xf59e0b, 0x78350f, 0.32);
      const energy = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        toneMapped: false,
      });
      this.sharedMats.push(energy);

      this.addPart(bodyGroup, g.skirtRobe, obsidian, swappable, 0, 0.78, 0, 0, 0, 0, 1.38, 1.3, 1.38);
      this.addPart(bodyGroup, g.torsoTank, armor, swappable, 0, 1.24, 0, 0, 0, 0, 1.12, 1.14, 1.08);
      this.addPart(bodyGroup, g.coreGem, energy, swappable, 0, 1.34, 0.68, 0, 0, 0, 1.45, 1.45, 0.78);
      this.addPart(bodyGroup, g.beltRing, gold, swappable, 0, 0.88, 0, Math.PI / 2, 0, 0, 1.85, 1.85, 1.35);

      // Broad horned pauldrons
      this.addPart(bodyGroup, g.pauldronTank, armor, swappable, 1.08, 1.64, 0, 0, 0, 0, 1.18, 1.15, 1.15);
      this.addPart(bodyGroup, g.pauldronTank, armor, swappable, -1.08, 1.64, 0, 0, 0, 0, 1.18, 1.15, 1.15);
      this.addPart(bodyGroup, g.horn, gold, swappable, 1.28, 1.98, 0.04, 0, 0, -0.58, 1.2, 1.3, 1.2);
      this.addPart(bodyGroup, g.horn, gold, swappable, -1.28, 1.98, 0.04, 0, 0, 0.58, 1.2, 1.3, 1.2);

      // Crowned Oni helm + glowing eyes
      this.addPart(bodyGroup, g.headHelm, obsidian, swappable, 0, 2.16, 0.06, 0, 0, 0, 1.42, 1.42, 1.42);
      this.addPart(bodyGroup, g.crownSpike, gold, swappable, 0, 2.68, 0.16, 0.15, 0, 0, 1.15, 1.2, 1.15);
      this.addPart(bodyGroup, g.horn, gold, swappable, 0.44, 2.58, 0.08, 0.16, 0, -0.5, 1.6, 1.85, 1.6);
      this.addPart(bodyGroup, g.horn, gold, swappable, -0.44, 2.58, 0.08, 0.16, 0, 0.5, 1.6, 1.85, 1.6);
      this.addPart(bodyGroup, g.eyePip, energy, swappable, 0.18, 2.16, 0.48, 0, 0, 0, 1.55, 1.15, 1.1);
      this.addPart(bodyGroup, g.eyePip, energy, swappable, -0.18, 2.16, 0.48, 0, 0, 0, 1.55, 1.15, 1.1);

      // Twin energy wings + dorsal arcane halo
      this.addPart(bodyGroup, g.haloRing, energy, swappable, 0, 2.18, -0.62, 0, 0, 0, 1.65, 1.65, 1.2);
      this.addPart(bodyGroup, g.wingBlade, energy, swappable, 0.88, 1.85, -0.56, -0.35, 0, -0.95, 1.1, 1.35, 0.7);
      this.addPart(bodyGroup, g.wingBlade, energy, swappable, -0.88, 1.85, -0.56, -0.35, 0, 0.95, 1.1, 1.35, 0.7);
      this.addPart(bodyGroup, g.wingBlade, armor, swappable, 0.68, 1.48, -0.52, -0.32, 0, -1.25, 0.95, 1.1, 0.65);
      this.addPart(bodyGroup, g.wingBlade, armor, swappable, -0.68, 1.48, -0.52, -0.32, 0, 1.25, 0.95, 1.1, 0.65);

      // Sovereign Greatsword + arcane blade edge
      weaponGroup.position.set(1.04, 1.26, 0.3);
      this.addPart(weaponGroup, g.greatBlade, gold, swappable, 0.12, 0.42, 0.95, Math.PI * 0.42, 0, -0.2, 1.22, 1.28, 1.22);
      this.addPart(weaponGroup, g.blade, energy, swappable, 0.12, 0.56, 1.28, Math.PI * 0.42, 0, -0.2, 0.78, 1.15, 0.78);
      this.addPart(weaponGroup, g.crystalOrb, energy, swappable, 0, 0.12, 0.16, 0, 0, 0, 0.85, 0.85, 0.85);

      // Store phase-reactive mats on the rig after base construction below
      const shadow = new THREE.Mesh(g.shadow, this.shadowMat);
      shadow.renderOrder = 2;
      root.add(shadow);

      const telegraphOuterMat = new THREE.MeshBasicMaterial({
        color: 0xff4769,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const telegraphFillMat = new THREE.MeshBasicMaterial({
        color: 0xff4769,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.sharedMats.push(telegraphOuterMat, telegraphFillMat);

      const telegraphOuter = new THREE.Mesh(g.teleOuter, telegraphOuterMat);
      telegraphOuter.renderOrder = 2;
      telegraphOuter.visible = false;
      this.parentGroup.add(telegraphOuter);

      const telegraphFill = new THREE.Mesh(g.teleFill, telegraphFillMat);
      telegraphFill.renderOrder = 1;
      telegraphFill.visible = false;
      this.parentGroup.add(telegraphFill);

      const bossAuraMat = new THREE.MeshBasicMaterial({
        map: this.runeTex,
        color: 0xfbbf24,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.94,
        side: THREE.DoubleSide,
      });
      this.sharedMats.push(bossAuraMat);
      const eliteAura = new THREE.Mesh(g.eliteAura, bossAuraMat);
      eliteAura.position.y = 0.09;
      eliteAura.scale.setScalar(1.38);
      eliteAura.renderOrder = 2;
      root.add(eliteAura);

      const hpBg = new THREE.Mesh(g.hpBg, this.hpBgMat);
      hpBg.renderOrder = 8;
      hpBg.visible = false;
      this.parentGroup.add(hpBg);

      const hpFillMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        depthTest: false,
        side: THREE.DoubleSide,
      });
      this.sharedMats.push(hpFillMat);
      const hpFill = new THREE.Mesh(g.hpFill, hpFillMat);
      hpFill.renderOrder = 9;
      hpFill.visible = false;
      this.parentGroup.add(hpFill);

      const historyEyeMat = new THREE.MeshBasicMaterial({
        color: 0xf0a040,
        toneMapped: false,
      });
      this.sharedMats.push(historyEyeMat);
      const historyEyeGroup = new THREE.Group();
      const eyeL = new THREE.Mesh(g.historyEyeSpeck, historyEyeMat);
      eyeL.position.set(0.18, 2.16, 0.54);
      const eyeR = new THREE.Mesh(g.historyEyeSpeck, historyEyeMat);
      eyeR.position.set(-0.18, 2.16, 0.54);
      historyEyeGroup.add(eyeL, eyeR);
      historyEyeGroup.visible = false;
      bodyGroup.add(historyEyeGroup);

      root.visible = false;
      this.parentGroup.add(root);

      return {
        archetype,
        root,
        bodyGroup,
        weaponGroup,
        swappable,
        shadow,
        telegraphOuter,
        telegraphFill,
        telegraphOuterMat,
        telegraphFillMat,
        eliteAura,
        bossAuraMat,
        bossEnergyMat: energy,
        bossArmorEmissiveMat: armor,
        hpBg,
        hpFill,
        hpFillMat,
        historyEyeGroup,
        historyEyeMat,
        isFlashed: false,
      };
    } else {
      // ELITE — Gilded Oni Champion
      const crimson = this.toonMat('elite_crimson', 0x7f1d1d, 0x450a0a, 0.22);
      const obsidian = this.toonMat('elite_obsidian', 0x18181b);
      const gold = this.toonMat('elite_gold', 0xfbbf24, 0x92400e, 0.28);
      const spirit = this.glowMat('elite_spirit', 0xfde047);

      this.addPart(bodyGroup, g.skirtRobe, crimson, swappable, 0, 0.68, 0, 0, 0, 0, 1.18, 1.18, 1.18);
      this.addPart(bodyGroup, g.torsoTank, obsidian, swappable, 0, 1.08, 0, 0, 0, 0, 0.92, 0.95, 0.92);
      this.addPart(bodyGroup, g.coreGem, spirit, swappable, 0, 1.14, 0.58, 0, 0, 0, 1.15, 1.15, 0.65);
      this.addPart(bodyGroup, g.beltRing, gold, swappable, 0, 0.76, 0, Math.PI / 2, 0, 0, 1.48, 1.48, 1.2);
      this.addPart(bodyGroup, g.pauldronTank, crimson, swappable, 0.86, 1.38, 0, 0, 0, 0, 0.96, 0.96, 0.96);
      this.addPart(bodyGroup, g.pauldronTank, crimson, swappable, -0.86, 1.38, 0, 0, 0, 0, 0.96, 0.96, 0.96);
      this.addPart(bodyGroup, g.headHelm, obsidian, swappable, 0, 1.82, 0.04, 0, 0, 0, 1.28, 1.28, 1.28);
      // Tall golden crescent crown horns
      this.addPart(bodyGroup, g.horn, gold, swappable, 0.34, 2.18, 0.06, 0.14, 0, -0.45, 1.4, 1.65, 1.4);
      this.addPart(bodyGroup, g.horn, gold, swappable, -0.34, 2.18, 0.06, 0.14, 0, 0.45, 1.4, 1.65, 1.4);
      this.addPart(bodyGroup, g.haloRing, gold, swappable, 0, 1.98, -0.44, 0, 0, 0, 1.18, 1.18, 1.0);
      this.addPart(bodyGroup, g.eyePip, spirit, swappable, 0.15, 1.82, 0.42, 0, 0, 0, 1.35, 1.05, 1.0);
      this.addPart(bodyGroup, g.eyePip, spirit, swappable, -0.15, 1.82, 0.42, 0, 0, 0, 1.35, 1.05, 1.0);

      weaponGroup.position.set(0.84, 1.04, 0.24);
      this.addPart(weaponGroup, g.greatBlade, gold, swappable, 0.1, 0.35, 0.8, Math.PI * 0.42, 0, -0.2);
      this.addPart(weaponGroup, g.crystalOrb, spirit, swappable, 0, 1.56, -0.2, 0, 0, 0, 0.72, 0.72, 0.72);
    }

    // Contact shadow
    const shadow = new THREE.Mesh(g.shadow, this.shadowMat);
    shadow.renderOrder = 2;
    root.add(shadow);

    // Spawn & Attack Telegraph ground ring (per-rig material so alpha/color vary cleanly without per-frame alloc)
    const telegraphOuterMat = new THREE.MeshBasicMaterial({
      color: 0xff4769,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const telegraphFillMat = new THREE.MeshBasicMaterial({
      color: 0xff4769,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.sharedMats.push(telegraphOuterMat, telegraphFillMat);

    const telegraphOuter = new THREE.Mesh(g.teleOuter, telegraphOuterMat);
    telegraphOuter.renderOrder = 2;
    telegraphOuter.visible = false;
    this.parentGroup.add(telegraphOuter);

    const telegraphFill = new THREE.Mesh(g.teleFill, telegraphFillMat);
    telegraphFill.renderOrder = 1;
    telegraphFill.visible = false;
    this.parentGroup.add(telegraphFill);

    // Elite ground arcane rune halo
    let eliteAura: THREE.Mesh | null = null;
    if (archetype === 'elite') {
      eliteAura = new THREE.Mesh(g.eliteAura, this.eliteAuraMat);
      eliteAura.position.y = 0.08;
      eliteAura.renderOrder = 2;
      root.add(eliteAura);
    }

    // Compact billboard HP bar
    const hpBg = new THREE.Mesh(g.hpBg, this.hpBgMat);
    hpBg.renderOrder = 8;
    hpBg.visible = false;
    this.parentGroup.add(hpBg);

    const hpFillMat = new THREE.MeshBasicMaterial({
      color: archetype === 'elite' ? 0xfbbf24 : archetype === 'tank' ? 0xf97316 : 0xef4444,
      depthTest: false,
      side: THREE.DoubleSide,
    });
    this.sharedMats.push(hpFillMat);
    const hpFill = new THREE.Mesh(g.hpFill, hpFillMat);
    hpFill.renderOrder = 9;
    hpFill.visible = false;
    this.parentGroup.add(hpFill);

    const historyEyeMat = new THREE.MeshBasicMaterial({
      color: 0xf0a040,
      toneMapped: false,
    });
    this.sharedMats.push(historyEyeMat);
    const historyEyeGroup = new THREE.Group();
    const eyeSpec =
      archetype === 'melee'
        ? { x: 0.12, y: 1.38, z: 0.34 }
        : archetype === 'ranged'
          ? { x: 0.11, y: 1.42, z: 0.32 }
          : archetype === 'fast'
            ? { x: 0.1, y: 1.1, z: 0.47 }
            : archetype === 'tank'
              ? { x: 0.14, y: 1.66, z: 0.44 }
              : archetype === 'elite'
                ? { x: 0.15, y: 1.82, z: 0.48 }
                : { x: 0.18, y: 2.16, z: 0.54 };
    const eyeL = new THREE.Mesh(g.historyEyeSpeck, historyEyeMat);
    eyeL.position.set(eyeSpec.x, eyeSpec.y, eyeSpec.z);
    const eyeR = new THREE.Mesh(g.historyEyeSpeck, historyEyeMat);
    eyeR.position.set(-eyeSpec.x, eyeSpec.y, eyeSpec.z);
    historyEyeGroup.add(eyeL, eyeR);
    historyEyeGroup.visible = false;
    bodyGroup.add(historyEyeGroup);

    root.visible = false;
    this.parentGroup.add(root);

    return {
      archetype,
      root,
      bodyGroup,
      weaponGroup,
      swappable,
      shadow,
      telegraphOuter,
      telegraphFill,
      telegraphOuterMat,
      telegraphFillMat,
      eliteAura,
      bossAuraMat: null,
      bossEnergyMat: null,
      bossArmorEmissiveMat: null,
      hpBg,
      hpFill,
      hpFillMat,
      historyEyeGroup,
      historyEyeMat,
      isFlashed: false,
    };
  }

  private getOrCreateRig(archetype: EnemyArchetype, slotIdx: number): ProceduralEnemyRig {
    const list = this.poolByArchetype[archetype];
    let rig = list[slotIdx];
    if (!rig) {
      rig = this.buildArchetypeRig(archetype);
      list[slotIdx] = rig;
    }
    return rig;
  }

  public sync(
    enemies: readonly EnemySnapshot[],
    targetedIds: ReadonlySet<number>,
    simTime: number,
    entityVisualScale: number,
    cameraQuat: THREE.Quaternion,
    world2DTo3D: (x2d: number, y2d: number, out: { x: number; z: number }) => void,
    resolveGroundY: (x3d: number, z3d: number) => number,
    isInScene: (x3d: number, z3d: number, pad?: number) => boolean,
    showFallbackHpBars: boolean,
    historyEyeColors?: ReadonlyMap<number, number>,
    hiddenIds?: ReadonlySet<number>
  ): void {
    if (this.disposed) return;

    const usedCounts: Record<EnemyArchetype, number> = {
      melee: 0,
      ranged: 0,
      fast: 0,
      tank: 0,
      elite: 0,
      boss: 0,
    };

    for (let i = 0; i < enemies.length; i++) {
      const en = enemies[i];
      if (!en.archetype) continue;
      if (hiddenIds && hiddenIds.has(en.id)) continue;
      const arch = en.archetype;
      const slotIdx = usedCounts[arch];
      if (slotIdx >= MAX_PROCEDURAL_ENEMY_POOL) continue;
      usedCounts[arch] = slotIdx + 1;

      const rig = this.getOrCreateRig(arch, slotIdx);
      world2DTo3D(en.x, en.y, _tmpWorld);
      if (!isInScene(_tmpWorld.x, _tmpWorld.z, 10)) {
        rig.root.visible = false;
        rig.telegraphOuter.visible = false;
        rig.telegraphFill.visible = false;
        rig.hpBg.visible = false;
        rig.hpFill.visible = false;
        rig.historyEyeGroup.visible = false;
        continue;
      }

      const groundY = resolveGroundY(_tmpWorld.x, _tmpWorld.z);
      const isDeath = en.rogueliteState === 'death' || en.animState === 'ko';
      const isSpawn = en.rogueliteState === 'spawn';
      const koRatio = isDeath ? Math.max(0, Math.min(1, en.koTimer / 0.45)) : 1;
      const baseScale =
        (arch === 'boss'
          ? 2.95
          : arch === 'elite'
            ? 1.95
            : arch === 'tank'
              ? 1.88
              : arch === 'melee'
                ? 1.65
                : arch === 'ranged'
                  ? 1.52
                  : 1.52) * entityVisualScale;
      const spawnScale = isSpawn ? Math.max(0.58, en.squashX) : 1;
      const visScale = baseScale * spawnScale * (isDeath ? 0.25 + 0.75 * koRatio : 1);

      rig.root.visible = !isDeath || koRatio > 0.02;
      rig.root.position.set(_tmpWorld.x, groundY + (isDeath ? -(1 - koRatio) * 0.45 : 0), _tmpWorld.z);
      // Local models face +Z; map 2D aimAngle (+X=0, +Z=+PI/2) to Three.js Y rotation
      rig.root.rotation.set(0, Math.PI / 2 - en.aimAngle, 0);
      rig.root.scale.set(
        visScale * (isSpawn ? 1 : en.squashX),
        visScale * (isSpawn ? 1 : en.squashY),
        visScale * (isSpawn ? 1 : en.squashX)
      );

      // Procedural motion animations (transform only, zero allocations)
      const speed = Math.hypot(en.vx, en.vy);
      const isRunning = speed > 6 && !isSpawn && !isDeath;
      const bobAmp = arch === 'ranged' ? 0.14 : isRunning ? 0.1 : 0.04;
      const bobSpeed = arch === 'fast' ? 13 : isRunning ? 9 : 3.2;
      const bobY = Math.sin(simTime * bobSpeed + en.id * 1.7) * bobAmp + (arch === 'ranged' ? 0.12 : 0);
      rig.bodyGroup.position.y = bobY;

      if (en.rogueliteState === 'attack') {
        const prog = en.telegraphProgress ?? en.attackProgress;
        if (en.attackPhase === 'windup') {
          rig.weaponGroup.rotation.x = -0.85 * prog;
          rig.bodyGroup.rotation.x = arch === 'fast' ? 0.42 : -0.18 * prog;
        } else if (en.attackPhase === 'active') {
          rig.weaponGroup.rotation.x = 1.05;
          rig.bodyGroup.rotation.x = 0.28;
        } else {
          rig.weaponGroup.rotation.x *= 0.78;
          rig.bodyGroup.rotation.x *= 0.78;
        }
      } else {
        rig.weaponGroup.rotation.x = isRunning ? Math.sin(simTime * bobSpeed + en.id) * 0.22 : 0;
        rig.bodyGroup.rotation.x = arch === 'fast' ? 0.28 : isRunning ? 0.08 : 0;
      }

      if (arch === 'boss') {
        const phase: BossPhase = en.bossPhase ?? 1;
        const phaseHex = phase === 3 ? 0xf43f5e : phase === 2 ? 0xf97316 : 0xfbbf24;
        const armorEmissive = phase === 3 ? 0x9f1239 : phase === 2 ? 0x9a3412 : 0x450a0a;
        rig.bossEnergyMat?.color.setHex(phaseHex);
        rig.bossAuraMat?.color.setHex(phaseHex);
        rig.bossArmorEmissiveMat?.emissive.setHex(armorEmissive);
        rig.hpFillMat.color.setHex(phaseHex);
      }

      if (rig.eliteAura) {
        const spin = arch === 'boss' ? 1.85 + (en.bossPhase ?? 1) * 0.45 : 1.35;
        rig.eliteAura.rotation.z = simTime * spin + en.id;
        rig.eliteAura.visible = !isDeath;
      }

      // History night glowing eye specks (unlit, zero extra lights)
      const eyeHex = !isDeath && historyEyeColors ? historyEyeColors.get(en.id) : undefined;
      if (eyeHex !== undefined) {
        rig.historyEyeGroup.visible = true;
        rig.historyEyeMat.color.setHex(eyeHex);
      } else {
        rig.historyEyeGroup.visible = false;
      }

      // Shadow sizing
      const shadowScale = Math.max(1.3, (en.radius * 2.2) / this.worldScaleK);
      rig.shadow.position.set(0, 0.04, 0);
      rig.shadow.scale.set(shadowScale, 1, shadowScale);

      // Shared hit flash material swap (ZERO per-hit Material allocation!)
      const shouldWhite = en.whiteFlash;
      const shouldFlash = en.flashTimer > 0;
      const wantFlash = shouldWhite || shouldFlash;
      if (wantFlash) {
        const flashMat = shouldWhite ? this.whiteFlashMat : this.hitFlashMat;
        for (let m = 0; m < rig.swappable.length; m++) {
          rig.swappable[m].mesh.material = flashMat;
        }
        rig.isFlashed = true;
      } else if (rig.isFlashed) {
        for (let m = 0; m < rig.swappable.length; m++) {
          rig.swappable[m].mesh.material = rig.swappable[m].baseMat;
        }
        rig.isFlashed = false;
      }

      // Ground Telegraph Ring (spawn 0.5s & windup AoE slam/lunge)
      const teleRadiusPx = en.telegraphRadius ?? 0;
      const teleProg = en.telegraphProgress ?? 0;
      const showTele = !isDeath && teleRadiusPx > 4 && (isSpawn || (en.rogueliteState === 'attack' && en.attackPhase === 'windup'));
      if (showTele) {
        const tx = en.telegraphX ?? en.x;
        const ty = en.telegraphY ?? en.y;
        world2DTo3D(tx, ty, _tmpWorld);
        const teleGroundY = resolveGroundY(_tmpWorld.x, _tmpWorld.z);
        const r3d = Math.max(0.55, teleRadiusPx / this.worldScaleK);
        rig.telegraphOuter.visible = true;
        rig.telegraphFill.visible = true;
        rig.telegraphOuter.position.set(_tmpWorld.x, teleGroundY + 0.07, _tmpWorld.z);
        rig.telegraphFill.position.set(_tmpWorld.x, teleGroundY + 0.065, _tmpWorld.z);
        rig.telegraphOuter.scale.setScalar(r3d);
        rig.telegraphFill.scale.setScalar(Math.max(0.1, r3d * teleProg));
        const teleColor = isSpawn ? 0x38bdf8 : arch === 'elite' ? 0xfbbf24 : 0xff4769;
        rig.telegraphOuterMat.color.setHex(teleColor);
        rig.telegraphFillMat.color.setHex(teleColor);
        rig.telegraphOuterMat.opacity = isSpawn ? 0.65 : 0.78;
        rig.telegraphFillMat.opacity = isSpawn ? 0.24 : 0.16 + teleProg * 0.28;
      } else {
        rig.telegraphOuter.visible = false;
        rig.telegraphFill.visible = false;
      }

      // Compact HP bar (hidden when external UnitBars handles unit bars, unless targeted/elite fallback)
      const isTargeted = !isDeath && targetedIds.has(en.id);
      const showHp = (showFallbackHpBars || isTargeted) && !isDeath && (en.hp < en.maxHp || arch === 'elite' || isTargeted);
      rig.hpBg.visible = showHp;
      rig.hpFill.visible = showHp;
      if (showHp) {
        world2DTo3D(en.x, en.y, _tmpWorld);
        const ratio = Math.max(0, Math.min(1, en.hp / Math.max(1, en.maxHp)));
        const barW = arch === 'boss' ? 2.8 : arch === 'elite' || arch === 'tank' ? 2.25 : 1.85;
        const hpYOffset =
          arch === 'boss'
            ? 6.4
            : arch === 'elite'
              ? 5.0
              : arch === 'tank'
                ? 4.35
                : arch === 'ranged'
                  ? 3.85
                  : arch === 'melee'
                    ? 3.5
                    : 2.85;
        const hpY = groundY + hpYOffset * entityVisualScale;
        _tmpQuat.copy(cameraQuat);
        rig.hpBg.position.set(_tmpWorld.x, hpY, _tmpWorld.z);
        rig.hpBg.quaternion.copy(_tmpQuat);
        rig.hpBg.scale.set(barW / 1.75, 1, 1);

        const fillW = Math.max(0.01, barW * ratio);
        const shiftLeft = -(barW - fillW) * 0.5;
        _tmpRight.set(1, 0, 0).applyQuaternion(_tmpQuat);
        rig.hpFill.position.set(
          _tmpWorld.x + _tmpRight.x * shiftLeft,
          hpY + _tmpRight.y * shiftLeft,
          _tmpWorld.z + _tmpRight.z * shiftLeft
        );
        rig.hpFill.quaternion.copy(_tmpQuat);
        rig.hpFill.scale.set(fillW, 1, 1);
      }
    }

    // Hide unused pooled rigs
    for (let a = 0; a < ALL_ARCHETYPES.length; a++) {
      const arch = ALL_ARCHETYPES[a];
      const list = this.poolByArchetype[arch];
      for (let i = usedCounts[arch]; i < list.length; i++) {
        const rig = list[i];
        rig.root.visible = false;
        rig.telegraphOuter.visible = false;
        rig.telegraphFill.visible = false;
        rig.hpBg.visible = false;
        rig.hpFill.visible = false;
        rig.historyEyeGroup.visible = false;
      }
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    for (let a = 0; a < ALL_ARCHETYPES.length; a++) {
      const arch = ALL_ARCHETYPES[a];
      const list = this.poolByArchetype[arch];
      for (let i = 0; i < list.length; i++) {
        const rig = list[i];
        this.parentGroup.remove(rig.root);
        this.parentGroup.remove(rig.telegraphOuter);
        this.parentGroup.remove(rig.telegraphFill);
        this.parentGroup.remove(rig.hpBg);
        this.parentGroup.remove(rig.hpFill);
      }
      list.length = 0;
    }

    for (let i = 0; i < this.sharedGeos.length; i++) {
      this.sharedGeos[i].dispose();
    }
    this.sharedGeos.length = 0;

    for (let i = 0; i < this.sharedMats.length; i++) {
      this.sharedMats[i].dispose();
    }
    this.sharedMats.length = 0;

    this.gradientMap.dispose();
    this.shadowTex.dispose();
    this.runeTex.dispose();
  }
}

interface BossTelegraphRig {
  circleOuter: THREE.Mesh;
  circleFill: THREE.Mesh;
  lineBorder: THREE.Mesh;
  lineFill: THREE.Mesh;
  outerMat: THREE.MeshBasicMaterial;
  fillMat: THREE.MeshBasicMaterial;
}

const _teleStart3D = { x: 0, z: 0 };
const _teleEnd3D = { x: 0, z: 0 };

/**
 * Zero-GC pre-allocated pool of Boss ground warning shapes (circular AoE & linear charge lanes).
 */
export class BossTelegraphRenderer {
  private readonly parentGroup: THREE.Group;
  private readonly worldScaleK: number;
  private readonly circleOuterGeo: THREE.RingGeometry;
  private readonly circleFillGeo: THREE.CircleGeometry;
  private readonly lineGeo: THREE.PlaneGeometry;
  private readonly pool: BossTelegraphRig[] = [];
  private disposed = false;

  constructor(parentGroup: THREE.Group, worldScaleK = 14) {
    this.parentGroup = parentGroup;
    this.worldScaleK = worldScaleK;

    this.circleOuterGeo = new THREE.RingGeometry(0.88, 1.0, 40);
    this.circleOuterGeo.rotateX(-Math.PI / 2);

    this.circleFillGeo = new THREE.CircleGeometry(1, 36);
    this.circleFillGeo.rotateX(-Math.PI / 2);

    this.lineGeo = new THREE.PlaneGeometry(1, 1);
    this.lineGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < MAX_BOSS_TELEGRAPH_POOL; i++) {
      const outerMat = new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const fillMat = new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
        side: THREE.DoubleSide,
      });

      const circleOuter = new THREE.Mesh(this.circleOuterGeo, outerMat);
      circleOuter.renderOrder = 3;
      circleOuter.visible = false;

      const circleFill = new THREE.Mesh(this.circleFillGeo, fillMat);
      circleFill.renderOrder = 2;
      circleFill.visible = false;

      const lineBorder = new THREE.Mesh(this.lineGeo, outerMat);
      lineBorder.renderOrder = 3;
      lineBorder.visible = false;

      const lineFill = new THREE.Mesh(this.lineGeo, fillMat);
      lineFill.renderOrder = 3;
      lineFill.visible = false;

      this.parentGroup.add(circleOuter, circleFill, lineBorder, lineFill);
      this.pool.push({
        circleOuter,
        circleFill,
        lineBorder,
        lineFill,
        outerMat,
        fillMat,
      });
    }
  }

  public sync(
    telegraphs: readonly BossTelegraphSnapshot[],
    world2DTo3D: (x2d: number, y2d: number, out: { x: number; z: number }) => void,
    resolveGroundY: (x3d: number, z3d: number) => number
  ): void {
    if (this.disposed) return;

    const count = Math.min(telegraphs.length, this.pool.length);
    for (let i = 0; i < count; i++) {
      const t = telegraphs[i];
      const rig = this.pool[i];
      if (!t.active) {
        rig.circleOuter.visible = false;
        rig.circleFill.visible = false;
        rig.lineBorder.visible = false;
        rig.lineFill.visible = false;
        continue;
      }

      const hex = t.phase === 3 ? 0xf43f5e : t.phase === 2 ? 0xf97316 : 0xfbbf24;
      rig.outerMat.color.setHex(hex);
      rig.fillMat.color.setHex(hex);
      rig.outerMat.opacity = 0.78 + t.progress * 0.2;
      rig.fillMat.opacity = 0.16 + t.progress * 0.3;

      if (t.shape === 'circle') {
        world2DTo3D(t.x, t.y, _teleStart3D);
        const gy = resolveGroundY(_teleStart3D.x, _teleStart3D.z);
        const r3d = Math.max(0.6, t.radius / this.worldScaleK);
        rig.circleOuter.visible = true;
        rig.circleFill.visible = true;
        rig.lineBorder.visible = false;
        rig.lineFill.visible = false;

        rig.circleOuter.position.set(_teleStart3D.x, gy + 0.08, _teleStart3D.z);
        rig.circleOuter.scale.setScalar(r3d);
        rig.circleFill.position.set(_teleStart3D.x, gy + 0.075, _teleStart3D.z);
        rig.circleFill.scale.setScalar(Math.max(0.12, r3d * t.progress));
      } else {
        world2DTo3D(t.x, t.y, _teleStart3D);
        world2DTo3D(t.endX, t.endY, _teleEnd3D);
        const dx = _teleEnd3D.x - _teleStart3D.x;
        const dz = _teleEnd3D.z - _teleStart3D.z;
        const len3d = Math.max(0.5, Math.hypot(dx, dz));
        const wid3d = Math.max(0.5, t.width / this.worldScaleK);
        const midX = (_teleStart3D.x + _teleEnd3D.x) * 0.5;
        const midZ = (_teleStart3D.z + _teleEnd3D.z) * 0.5;
        const gy = resolveGroundY(midX, midZ);
        const yaw = -Math.atan2(dz, dx);

        rig.circleOuter.visible = false;
        rig.circleFill.visible = false;
        rig.lineBorder.visible = true;
        rig.lineFill.visible = true;

        rig.lineBorder.position.set(midX, gy + 0.075, midZ);
        rig.lineBorder.rotation.set(0, yaw, 0);
        rig.lineBorder.scale.set(len3d, 1, wid3d);

        const fillLen = Math.max(0.1, len3d * Math.max(0.05, t.progress));
        const unitX = dx / len3d;
        const unitZ = dz / len3d;
        rig.lineFill.position.set(
          _teleStart3D.x + unitX * (fillLen * 0.5),
          gy + 0.085,
          _teleStart3D.z + unitZ * (fillLen * 0.5)
        );
        rig.lineFill.rotation.set(0, yaw, 0);
        rig.lineFill.scale.set(fillLen, 1, wid3d * 0.86);
      }
    }

    for (let i = count; i < this.pool.length; i++) {
      const rig = this.pool[i];
      rig.circleOuter.visible = false;
      rig.circleFill.visible = false;
      rig.lineBorder.visible = false;
      rig.lineFill.visible = false;
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    for (let i = 0; i < this.pool.length; i++) {
      const rig = this.pool[i];
      this.parentGroup.remove(rig.circleOuter, rig.circleFill, rig.lineBorder, rig.lineFill);
      rig.outerMat.dispose();
      rig.fillMat.dispose();
    }
    this.pool.length = 0;
    this.circleOuterGeo.dispose();
    this.circleFillGeo.dispose();
    this.lineGeo.dispose();
  }
}

