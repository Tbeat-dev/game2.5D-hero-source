import * as THREE from 'three';
import type { GameWorldSnapshot, ProjectileSnapshot, SpriteEffectSnapshot } from '../game/engine';
import { KURUMI_ANIMATIONS, THACHSANH_ANIMATIONS } from '../catalog/tanks/extraTankAnims';
import { ThachArrow3DFactory, type ThachArrow3DRig } from './ThachArrow3D';

const BEAM_LEN_3D_BASE = 210 / 14; // exact match to engine.ts fireKurumiBeam maxLen (210) / WORLD_SCALE_K (14)
const KURUMI_BEAM_TEX_W = 1024;
const KURUMI_BEAM_TEX_H = 1231;
const KURUMI_BEAM_MAX_FRAME_H = 627;
const KURUMI_SEAL_TEX_W = 512;
const KURUMI_SEAL_TEX_H = 384;

const THACH_CAST_ATLAS_URL =
  '/heroes/thach_sanh/assets/runtime/html5/assets_m5/c2347e9a13d647fa339e_root_0.png';
const THACH_CAST_TEX_W = 1024;
const THACH_CAST_TEX_H = 867;
const THACH_CAST_REF_W = 223;

interface KurumiBeamRig {
  root: THREE.Group;
  planes: THREE.Mesh[];
  planeMat: THREE.MeshBasicMaterial;
  planeTex: THREE.Texture | null;
  sealMesh: THREE.Mesh;
  sealMat: THREE.MeshBasicMaterial;
  sealTex: THREE.Texture | null;
  coreNeedle: THREE.Mesh;
  coreNeedleMat: THREE.MeshBasicMaterial;
  groundGlow: THREE.Mesh;
  groundGlowMat: THREE.MeshBasicMaterial;
}

interface ThachCastRig {
  root: THREE.Group;
  planes: THREE.Mesh[];
  planeMat: THREE.MeshBasicMaterial;
  planeTex: THREE.Texture | null;
  groundGlow: THREE.Mesh;
  groundGlowMat: THREE.MeshBasicMaterial;
  fanWedge: THREE.Mesh;
  fanWedgeMat: THREE.MeshBasicMaterial;
  fanEdge: THREE.Mesh;
  fanEdgeMat: THREE.MeshBasicMaterial;
}

export class HeroVfx3D {
  private readonly parent: THREE.Group;
  private readonly worldScaleK: number;

  // Shared geometries (disposed cleanly on unmount)
  private readonly beamPlaneGeo: THREE.PlaneGeometry;
  private readonly beamCoreGeo: THREE.CylinderGeometry;
  private readonly centeredPlaneGeo: THREE.PlaneGeometry;
  private readonly groundPlaneGeo: THREE.PlaneGeometry;

  private kurumiBeamBaseTex: THREE.Texture | null = null;
  private kurumiSealBaseTex: THREE.Texture | null = null;
  private kurumiBeamTexLoading = false;
  private kurumiSealTexLoading = false;

  private thachCastBaseTex: THREE.Texture | null = null;
  private thachCastTexLoading = false;

  private readonly fanWedgeGeo: THREE.RingGeometry;
  private readonly fanEdgeGeo: THREE.RingGeometry;
  private readonly thachArrowFactory = new ThachArrow3DFactory();

  private readonly kurumiBeams: KurumiBeamRig[] = [];
  private readonly thachBasicArrows: ThachArrow3DRig[] = [];
  private readonly thachRArrows: ThachArrow3DRig[] = [];
  private readonly thachQArrows: ThachArrow3DRig[] = [];
  private readonly thachCasts: ThachCastRig[] = [];

  private readonly tmpPos = { x: 0, z: 0 };

  constructor(parent: THREE.Group, worldScaleK: number) {
    this.parent = parent;
    this.worldScaleK = worldScaleK;

    // Kurumi Volumetric 3D Atlas Beam plane: bottom edge (v=0, muzzle) sits at x=0, top edge (v=1, tip) extends to +X=1
    this.beamPlaneGeo = new THREE.PlaneGeometry(1, 1);
    this.beamPlaneGeo.rotateZ(-Math.PI / 2); // local +Y (top of frame, beam tip) -> +X; local -Y (bottom, muzzle) -> -X
    this.beamPlaneGeo.translate(0.5, 0, 0);

    // Subtle razor-thin inner white-hot lance core
    this.beamCoreGeo = new THREE.CylinderGeometry(0.015, 0.11, 1, 8, 1, false);
    this.beamCoreGeo.rotateZ(-Math.PI / 2);
    this.beamCoreGeo.translate(0.5, 0, 0);

    // Centered atlas plane oriented so PNG top (v=1, tip/bow front) points along +X
    this.centeredPlaneGeo = new THREE.PlaneGeometry(1, 1);
    this.centeredPlaneGeo.rotateZ(-Math.PI / 2);

    this.groundPlaneGeo = new THREE.PlaneGeometry(1, 1);

    // 34-degree horizontal sector facing +X (centered around angle 0 in XZ plane after rotateX(-PI/2))
    const sectorSpan = (36 * Math.PI) / 180;
    this.fanWedgeGeo = new THREE.RingGeometry(0.25, 1.0, 18, 1, -sectorSpan * 0.5, sectorSpan);
    this.fanWedgeGeo.rotateX(-Math.PI / 2);

    this.fanEdgeGeo = new THREE.RingGeometry(0.86, 1.0, 20, 1, -sectorSpan * 0.5, sectorSpan);
    this.fanEdgeGeo.rotateX(-Math.PI / 2);
  }

  public sync(
    snap: GameWorldSnapshot,
    simTime: number,
    world2DTo3D: (x: number, y: number, out: { x: number; z: number }) => void,
    resolveGroundY: (x3: number, z3: number) => number
  ): void {
    this.syncKurumiBeams(snap.spriteEffects, simTime, world2DTo3D, resolveGroundY);
    this.syncThachArrows(snap.projectiles, simTime, world2DTo3D, resolveGroundY);
    this.syncThachCasts(snap.spriteEffects, simTime, world2DTo3D, resolveGroundY);
  }

  private ensureKurumiTexturesLoaded(): void {
    if (!this.kurumiBeamBaseTex && !this.kurumiBeamTexLoading) {
      this.kurumiBeamTexLoading = true;
      const loader = new THREE.TextureLoader();
      loader.load(
        '/heroes/kurumi/assets/runtime/html5/assets_m6/33c648e34569a2b00021_root_0.png',
        (tex: THREE.Texture) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.needsUpdate = true;
          this.kurumiBeamBaseTex = tex;
          for (const rig of this.kurumiBeams) {
            if (!rig.planeTex) {
              const c = tex.clone();
              c.needsUpdate = true;
              rig.planeTex = c;
              rig.planeMat.map = c;
              rig.planeMat.needsUpdate = true;
            }
          }
        }
      );
    }
    if (!this.kurumiSealBaseTex && !this.kurumiSealTexLoading) {
      this.kurumiSealTexLoading = true;
      const loader = new THREE.TextureLoader();
      loader.load(
        '/heroes/kurumi/assets/runtime/html5/assets_m6/4f1ea05d2462370d994f_root_0.png',
        (tex: THREE.Texture) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.minFilter = THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.needsUpdate = true;
          this.kurumiSealBaseTex = tex;
          for (const rig of this.kurumiBeams) {
            if (!rig.sealTex) {
              const c = tex.clone();
              c.needsUpdate = true;
              rig.sealTex = c;
              rig.sealMat.map = c;
              rig.sealMat.needsUpdate = true;
            }
          }
        }
      );
    }
  }

  private getOrCreateKurumiBeam(index: number): KurumiBeamRig {
    let rig = this.kurumiBeams[index];
    if (rig) return rig;

    const root = new THREE.Group();
    const planeTex =
      this.kurumiBeamBaseTex && this.kurumiBeamBaseTex.image
        ? this.kurumiBeamBaseTex.clone()
        : null;
    if (planeTex) planeTex.needsUpdate = true;

    const planeMat = new THREE.MeshBasicMaterial({
      map: planeTex,
      color: 0xffffff,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    // 4 intersecting planes rolled around the firing X-axis give full 3D volume from every camera angle
    const planes: THREE.Mesh[] = [];
    const rollAngles = [Math.PI / 2, 0, Math.PI / 4, -Math.PI / 4];
    for (let p = 0; p < rollAngles.length; p++) {
      const m = new THREE.Mesh(this.beamPlaneGeo, planeMat);
      m.rotation.x = rollAngles[p];
      m.renderOrder = 6;
      root.add(m);
      planes.push(m);
    }

    const coreNeedleMat = new THREE.MeshBasicMaterial({
      color: 0xfff1f2,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const coreNeedle = new THREE.Mesh(this.beamCoreGeo, coreNeedleMat);
    coreNeedle.renderOrder = 7;
    root.add(coreNeedle);

    const sealTex =
      this.kurumiSealBaseTex && this.kurumiSealBaseTex.image
        ? this.kurumiSealBaseTex.clone()
        : null;
    if (sealTex) sealTex.needsUpdate = true;

    const sealMat = new THREE.MeshBasicMaterial({
      map: sealTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const sealMesh = new THREE.Mesh(this.groundPlaneGeo, sealMat);
    sealMesh.rotation.order = 'YXZ';
    sealMesh.rotation.set(0, Math.PI / 2, 0);
    sealMesh.renderOrder = 7;
    root.add(sealMesh);

    const groundGlowMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const groundGlow = new THREE.Mesh(this.groundPlaneGeo, groundGlowMat);
    groundGlow.rotation.x = -Math.PI / 2;
    groundGlow.renderOrder = 2;
    root.add(groundGlow);

    this.parent.add(root);
    rig = {
      root,
      planes,
      planeMat,
      planeTex,
      sealMesh,
      sealMat,
      sealTex,
      coreNeedle,
      coreNeedleMat,
      groundGlow,
      groundGlowMat,
    };
    this.kurumiBeams[index] = rig;
    return rig;
  }

  private syncKurumiBeams(
    effects: readonly SpriteEffectSnapshot[],
    simTime: number,
    world2DTo3D: (x: number, y: number, out: { x: number; z: number }) => void,
    resolveGroundY: (x3: number, z3: number) => number
  ): void {
    const beamDef = KURUMI_ANIMATIONS.skill_kuangsane2;
    const beamFrames = beamDef?.frames ?? [];
    const sealFrames = KURUMI_ANIMATIONS.buff_kuangsane2?.frames ?? [];

    let idx = 0;
    for (let i = 0; i < effects.length; i++) {
      const fx = effects[i];
      if (fx.tankId !== '10000095' || fx.anim !== 'skill_kuangsane2') continue;
      if (beamFrames.length === 0) continue;

      this.ensureKurumiTexturesLoaded();

      const fps = beamDef.fps || 22;
      const frameIdx = Math.floor(fx.elapsed * fps);
      if (frameIdx >= beamFrames.length) continue;

      const frame = beamFrames[frameIdx];
      if (!frame || frame.empty) continue;

      const rig = this.getOrCreateKurumiBeam(idx++);
      const isCrit = fx.scale > 0.77;
      const t = frameIdx / Math.max(1, beamFrames.length - 1);
      const widthMult = isCrit ? 1.32 : 1.0;

      // Exact length proportional to original SWF atlas frame height, matching maxLen (210 -> 15.0m)
      const beamLen = (frame.h / KURUMI_BEAM_MAX_FRAME_H) * BEAM_LEN_3D_BASE * (isCrit ? 1.04 : 1.0);
      const beamWidth = (frame.w / KURUMI_BEAM_MAX_FRAME_H) * BEAM_LEN_3D_BASE * 1.18 * widthMult;

      world2DTo3D(fx.x, fx.y, this.tmpPos);
      const groundY = resolveGroundY(this.tmpPos.x, this.tmpPos.z);

      rig.root.visible = true;
      rig.root.position.set(this.tmpPos.x, groundY + 1.05, this.tmpPos.z);
      rig.root.rotation.set(0, -fx.angle, 0);

      const hasBeamTex = Boolean(rig.planeTex);
      if (rig.planeTex) {
        const texImg = rig.planeTex.image as { width?: number; height?: number } | undefined;
        const tw = texImg?.width || KURUMI_BEAM_TEX_W;
        const th = texImg?.height || KURUMI_BEAM_TEX_H;
        rig.planeTex.repeat.set(frame.w / tw, frame.h / th);
        rig.planeTex.offset.set(frame.sx / tw, 1 - (frame.sy + frame.h) / th);
      }

      const alphaFade = t > 0.65 ? Math.max(0, 1 - (t - 0.65) / 0.35) : 1;
      rig.planeMat.color.setHex(isCrit ? 0xffe4b5 : 0xffffff);
      rig.planeMat.opacity = Math.min(1, alphaFade * 1.15);

      for (let p = 0; p < rig.planes.length; p++) {
        rig.planes[p].visible = hasBeamTex;
        // Horizontal ground-flat plane slightly wider so top-down view matches the full twin-lance silhouette
        const w = p === 0 ? beamWidth * 1.12 : beamWidth * 0.88;
        rig.planes[p].scale.set(beamLen, w, 1);
      }

      // Razor-thin inner white-hot needle core
      const coreFade = Math.max(0, 1 - Math.abs(t - 0.25) / 0.55);
      rig.coreNeedle.scale.set(beamLen * 0.96, (isCrit ? 1.55 : 1.0) * coreFade, (isCrit ? 1.55 : 1.0) * coreFade);
      rig.coreNeedleMat.color.setHex(isCrit ? 0xfef08a : 0xfff1f2);
      rig.coreNeedleMat.opacity = coreFade * 0.72;

      // Authentic buff_kuangsane2 hexagonal rose-gold clock seal at Kurumi's muzzle
      const sf = sealFrames.length > 0 ? sealFrames[Math.floor(fx.elapsed * 22) % sealFrames.length] : null;
      const showSeal = Boolean(rig.sealTex && sf && !sf.empty);
      rig.sealMesh.visible = showSeal;
      if (showSeal && rig.sealTex && sf) {
        const stImg = rig.sealTex.image as { width?: number; height?: number } | undefined;
        const stw = stImg?.width || KURUMI_SEAL_TEX_W;
        const sth = stImg?.height || KURUMI_SEAL_TEX_H;
        rig.sealTex.repeat.set(sf.w / stw, sf.h / sth);
        rig.sealTex.offset.set(sf.sx / stw, 1 - (sf.sy + sf.h) / sth);
      }
      const sealSize = (isCrit ? 3.8 : 2.9) * (0.85 + 0.35 * t);
      rig.sealMesh.position.set(0.35, 0, 0);
      rig.sealMesh.rotation.set(0, Math.PI / 2, simTime * 2.4);
      rig.sealMesh.scale.set(sealSize, sealSize, 1);
      rig.sealMat.color.setHex(isCrit ? 0xffe082 : 0xffffff);
      rig.sealMat.opacity = alphaFade * 0.95;

      // Soft crimson ground light streak under the lance
      rig.groundGlow.position.set(beamLen * 0.5, -0.82, 0);
      rig.groundGlow.scale.set(beamLen, 1.55 * widthMult, 1);
      rig.groundGlowMat.color.setHex(isCrit ? 0xf59e0b : 0xe11d48);
      rig.groundGlowMat.opacity = alphaFade * 0.28;
    }

    for (let i = idx; i < this.kurumiBeams.length; i++) {
      this.kurumiBeams[i].root.visible = false;
    }
  }

  private ensureThachCastTextureLoaded(): void {
    if (!this.thachCastBaseTex && !this.thachCastTexLoading) {
      this.thachCastTexLoading = true;
      const loader = new THREE.TextureLoader();
      loader.load(THACH_CAST_ATLAS_URL, (tex: THREE.Texture) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.needsUpdate = true;
        this.thachCastBaseTex = tex;
        for (const rig of this.thachCasts) {
          if (!rig.planeTex) {
            const c = tex.clone();
            c.needsUpdate = true;
            rig.planeTex = c;
            rig.planeMat.map = c;
            rig.planeMat.needsUpdate = true;
          }
        }
      });
    }
  }

  private syncThachArrows(
    projectiles: readonly ProjectileSnapshot[],
    simTime: number,
    world2DTo3D: (x: number, y: number, out: { x: number; z: number }) => void,
    resolveGroundY: (x3: number, z3: number) => number
  ): void {
    let rIdx = 0;
    let qIdx = 0;
    let bIdx = 0;

    for (let i = 0; i < projectiles.length; i++) {
      const pr = projectiles[i];
      const isR = Boolean(pr.isThachSpaceArrow);
      const isQ = !isR && Boolean(pr.isThachQArrow);
      const isBasic =
        !isR && !isQ && pr.tankId === '10000063' && Boolean(pr.bulletUrl?.includes('bullet_houyi'));
      if (!isR && !isQ && !isBasic) continue;

      let rig: ThachArrow3DRig;
      let arrowLen: number;
      if (isR) {
        rig = this.thachRArrows[rIdx];
        if (!rig) {
          rig = this.thachArrowFactory.createRig('r');
          this.parent.add(rig.root);
          this.thachRArrows[rIdx] = rig;
        }
        rIdx++;
        arrowLen = Math.max(8.2, ((pr.bulletRenderHeight || 122) / this.worldScaleK) * 1.05);
      } else if (isQ) {
        rig = this.thachQArrows[qIdx];
        if (!rig) {
          rig = this.thachArrowFactory.createRig('q');
          this.parent.add(rig.root);
          this.thachQArrows[qIdx] = rig;
        }
        qIdx++;
        arrowLen = Math.max(4.9, ((pr.bulletRenderHeight || 54) / this.worldScaleK) * 1.24);
      } else {
        rig = this.thachBasicArrows[bIdx];
        if (!rig) {
          rig = this.thachArrowFactory.createRig('basic');
          this.parent.add(rig.root);
          this.thachBasicArrows[bIdx] = rig;
        }
        bIdx++;
        arrowLen = Math.max(3.9, ((pr.bulletRenderHeight || 48) / this.worldScaleK) * 1.12);
      }

      world2DTo3D(pr.x, pr.y, this.tmpPos);
      const groundY = resolveGroundY(this.tmpPos.x, this.tmpPos.z);
      const ang = Math.atan2(pr.vy, pr.vx);
      this.thachArrowFactory.updateRig(
        rig,
        this.tmpPos.x,
        groundY,
        this.tmpPos.z,
        ang,
        arrowLen,
        simTime,
        pr.id
      );
    }

    for (let i = rIdx; i < this.thachRArrows.length; i++) {
      this.thachRArrows[i].root.visible = false;
    }
    for (let i = qIdx; i < this.thachQArrows.length; i++) {
      this.thachQArrows[i].root.visible = false;
    }
    for (let i = bIdx; i < this.thachBasicArrows.length; i++) {
      this.thachBasicArrows[i].root.visible = false;
    }
  }

  private getOrCreateThachCast(index: number): ThachCastRig {
    let rig = this.thachCasts[index];
    if (rig) return rig;

    const root = new THREE.Group();
    const planeTex =
      this.thachCastBaseTex && this.thachCastBaseTex.image
        ? this.thachCastBaseTex.clone()
        : null;
    if (planeTex) planeTex.needsUpdate = true;

    const planeMat = new THREE.MeshBasicMaterial({
      map: planeTex,
      color: 0xffffff,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    // Primary ground-parallel plane + subtly tilted volumetric plane for authentic 3D solar bow depth
    const planes: THREE.Mesh[] = [];
    const tilts = [Math.PI / 2, Math.PI / 2 - 0.52];
    for (let p = 0; p < tilts.length; p++) {
      const m = new THREE.Mesh(this.centeredPlaneGeo, planeMat);
      m.rotation.x = tilts[p];
      m.visible = Boolean(planeTex);
      m.renderOrder = p === 0 ? 7 : 6;
      root.add(m);
      planes.push(m);
    }

    const groundGlowMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const groundGlow = new THREE.Mesh(this.groundPlaneGeo, groundGlowMat);
    groundGlow.rotation.x = -Math.PI / 2;
    groundGlow.position.set(0.3, -0.82, 0);
    groundGlow.renderOrder = 2;
    root.add(groundGlow);

    const fanWedgeMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const fanWedge = new THREE.Mesh(this.fanWedgeGeo, fanWedgeMat);
    fanWedge.renderOrder = 3;
    root.add(fanWedge);

    const fanEdgeMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const fanEdge = new THREE.Mesh(this.fanEdgeGeo, fanEdgeMat);
    fanEdge.renderOrder = 4;
    root.add(fanEdge);

    this.parent.add(root);
    rig = {
      root,
      planes,
      planeMat,
      planeTex,
      groundGlow,
      groundGlowMat,
      fanWedge,
      fanWedgeMat,
      fanEdge,
      fanEdgeMat,
    };
    this.thachCasts[index] = rig;
    return rig;
  }

  private syncThachCasts(
    effects: readonly SpriteEffectSnapshot[],
    _simTime: number,
    world2DTo3D: (x: number, y: number, out: { x: number; z: number }) => void,
    resolveGroundY: (x3: number, z3: number) => number
  ): void {
    const castDef = THACHSANH_ANIMATIONS.skill_houyi03;
    const castFrames = castDef?.frames ?? [];
    if (castFrames.length === 0) return;

    let idx = 0;
    for (let i = 0; i < effects.length; i++) {
      const fx = effects[i];
      if (fx.tankId !== '10000063' || fx.anim !== 'skill_houyi03') continue;

      this.ensureThachCastTextureLoaded();

      const fps = castDef.fps || 22;
      const frameIdx = Math.floor(fx.elapsed * fps);
      if (frameIdx >= castFrames.length) continue;

      const frame = castFrames[frameIdx];
      if (!frame || frame.empty) continue;

      const rig = this.getOrCreateThachCast(idx++);
      const t = frameIdx / Math.max(1, castFrames.length - 1);
      // Match exact engine.ts spawn scales: R basic = 0.78, Q volley = 0.95, R activation = 1.15
      const isFanQ = fx.scale >= 0.9 && fx.scale < 1.05;
      const isUltActivate = fx.scale >= 1.05;
      const baseScale = isUltActivate ? 10.6 : isFanQ ? 8.4 : 7.4;

      world2DTo3D(fx.x, fx.y, this.tmpPos);
      const groundY = resolveGroundY(this.tmpPos.x, this.tmpPos.z);

      rig.root.visible = true;
      rig.root.position.set(this.tmpPos.x, groundY + (isUltActivate ? 1.35 : 1.18), this.tmpPos.z);
      rig.root.rotation.set(0, -fx.angle, 0);

      const hasTex = Boolean(rig.planeTex);
      if (rig.planeTex) {
        const texImg = rig.planeTex.image as { width?: number; height?: number } | undefined;
        const tw = texImg?.width || THACH_CAST_TEX_W;
        const th = texImg?.height || THACH_CAST_TEX_H;
        rig.planeTex.repeat.set(frame.w / tw, frame.h / th);
        rig.planeTex.offset.set(frame.sx / tw, 1 - (frame.sy + frame.h) / th);
      }

      // Maintain exact bow arc scale across all 17 frames while flame orb bursts and dissipates
      const planeW = (frame.w / THACH_CAST_REF_W) * baseScale;
      const planeLen = (frame.h / THACH_CAST_REF_W) * baseScale;
      const fade = t > 0.7 ? Math.max(0, 1 - (t - 0.7) / 0.3) : 1;

      rig.planeMat.opacity = Math.min(1, fade * 1.15);
      for (let p = 0; p < rig.planes.length; p++) {
        rig.planes[p].visible = hasTex;
        const mult = p === 0 ? 1.0 : 0.88;
        rig.planes[p].scale.set(planeLen * mult, planeW * mult, 1);
        rig.planes[p].position.set(isUltActivate ? 0 : 0.45, p === 0 ? 0 : 0.12, 0);
      }

      rig.groundGlow.scale.set(baseScale * 0.9, baseScale * 0.9, 1);
      rig.groundGlowMat.opacity = fade * (isUltActivate ? 0.36 : 0.24) * (1 - t * 0.5);

      // Subtle warm amber fan sector only for Q volley (not R activation!)
      rig.fanWedge.visible = isFanQ && t < 0.78;
      rig.fanEdge.visible = isFanQ && t < 0.78;
      if (isFanQ && t < 0.78) {
        const qt = t / 0.78;
        const qFade = Math.pow(Math.max(0, 1 - qt), 1.45);
        const range3D = 210 / this.worldScaleK;
        const reach = range3D * (0.28 + 0.72 * Math.min(1, qt * 1.45));
        rig.fanWedge.position.set(-1.1, -0.78, 0);
        rig.fanWedge.scale.set(reach, 1, reach);
        rig.fanWedgeMat.opacity = qFade * 0.2;

        rig.fanEdge.position.set(-1.1, -0.74, 0);
        rig.fanEdge.scale.set(reach, 1, reach);
        rig.fanEdgeMat.opacity = qFade * 0.48;
      }
    }

    for (let i = idx; i < this.thachCasts.length; i++) {
      this.thachCasts[i].root.visible = false;
    }
  }

  public dispose(): void {
    for (const rig of this.kurumiBeams) {
      rig.planeTex?.dispose();
      rig.planeMat.dispose();
      rig.sealTex?.dispose();
      rig.sealMat.dispose();
      rig.coreNeedleMat.dispose();
      rig.groundGlowMat.dispose();
      this.parent.remove(rig.root);
    }
    this.kurumiBeams.length = 0;
    this.kurumiBeamBaseTex?.dispose();
    this.kurumiBeamBaseTex = null;
    this.kurumiSealBaseTex?.dispose();
    this.kurumiSealBaseTex = null;

    for (const rig of [...this.thachRArrows, ...this.thachQArrows, ...this.thachBasicArrows]) {
      this.thachArrowFactory.disposeRig(rig);
      this.parent.remove(rig.root);
    }
    this.thachRArrows.length = 0;
    this.thachQArrows.length = 0;
    this.thachBasicArrows.length = 0;
    this.thachArrowFactory.dispose();

    for (const rig of this.thachCasts) {
      rig.planeTex?.dispose();
      rig.planeMat.dispose();
      rig.groundGlowMat.dispose();
      rig.fanWedgeMat.dispose();
      rig.fanEdgeMat.dispose();
      this.parent.remove(rig.root);
    }
    this.thachCasts.length = 0;
    this.thachCastBaseTex?.dispose();
    this.thachCastBaseTex = null;

    this.beamPlaneGeo.dispose();
    this.beamCoreGeo.dispose();
    this.centeredPlaneGeo.dispose();
    this.groundPlaneGeo.dispose();
    this.fanWedgeGeo.dispose();
    this.fanEdgeGeo.dispose();
  }
}
