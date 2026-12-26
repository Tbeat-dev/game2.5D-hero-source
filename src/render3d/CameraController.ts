import * as THREE from 'three';

export type CameraPresetId = 'hd2d' | 'close' | 'iso';

export interface CameraPreset {
  id: CameraPresetId;
  label: string;
  fov: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  yawOffset: number;
}

export const FIXED_CAMERA_Y_ANGLE_DEG = -10;
export const DEFAULT_CAMERA_ZOOM = 0.78;
export const MIN_CAMERA_ZOOM = 0.6;
export const MAX_CAMERA_ZOOM = 1.25;

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  hd2d: {
    id: 'hd2d',
    label: 'HD-2D Chuẩn',
    fov: 44,
    offsetX: 0,
    offsetY: 19.5,
    offsetZ: 17.5,
    yawOffset: 0,
  },
  close: {
    id: 'close',
    label: 'Cận Chiến',
    fov: 45,
    offsetX: 0,
    offsetY: 13.2,
    offsetZ: 13.5,
    yawOffset: 0,
  },
  iso: {
    id: 'iso',
    label: 'Chéo 45°',
    fov: 42,
    offsetX: 12.5,
    offsetY: 20.6,
    offsetZ: 13.5,
    yawOffset: -Math.atan2(12.5, 13.5),
  },
};

export interface CameraUpdateInput {
  target3DX: number;
  target3DZ: number;
  groundY: number;
  aimDx3D: number;
  aimDz3D: number;
  luffyGear5Active: boolean;
  luffyGear5LiftMeters: number;
  shakeTrauma: number;
  unlockYAxis: boolean;
  unlockedPitchOffsetDeg: number;
  unlockedYawDeg: number;
  dt: number;
  rng?: () => number;
}

export interface CameraUpdateOutput {
  position: THREE.Vector3;
  lookTarget: THREE.Vector3;
  focusPos: THREE.Vector3;
  shakeOffsetX: number;
  shakeOffsetZ: number;
}

/**
 * Pure Three.js camera rig controller extracted from WorldRenderer.
 * Preserves exact legacy damping, zoom clamp, pitch/yaw unlock, look-ahead, and shake math.
 */
export class CameraController {
  private preset: CameraPresetId = 'hd2d';
  private zoomScale = DEFAULT_CAMERA_ZOOM;
  private initialized = false;
  public readonly focusPos = new THREE.Vector3();
  public readonly currentPos = new THREE.Vector3();
  public readonly lookTarget = new THREE.Vector3();
  public shakeOffsetX = 0;
  public shakeOffsetZ = 0;

  public getPreset(): CameraPresetId {
    return this.preset;
  }

  public setPreset(preset: CameraPresetId): CameraPreset {
    this.preset = preset;
    return CAMERA_PRESETS[preset];
  }

  public getZoomScale(): number {
    return this.zoomScale;
  }

  public setZoomScale(next: number): number {
    this.zoomScale = THREE.MathUtils.clamp(next, MIN_CAMERA_ZOOM, MAX_CAMERA_ZOOM);
    return this.zoomScale;
  }

  public addZoomDelta(deltaY: number): number {
    return this.setZoomScale(this.zoomScale + deltaY * 0.0009);
  }

  public getActiveYaw(unlockYAxis: boolean, unlockedYawDeg: number): number {
    const baseYaw = CAMERA_PRESETS[this.preset].yawOffset;
    return unlockYAxis ? baseYaw + THREE.MathUtils.degToRad(unlockedYawDeg) : baseYaw;
  }

  public reset(): void {
    this.initialized = false;
  }

  public update(input: CameraUpdateInput): CameraUpdateOutput {
    const preset = CAMERA_PRESETS[this.preset];
    const activeYaw = this.getActiveYaw(input.unlockYAxis, input.unlockedYawDeg);
    const baseHoriz = Math.hypot(preset.offsetX, preset.offsetZ);
    const baseDist = Math.hypot(baseHoriz, preset.offsetY);
    const basePitch = Math.atan2(preset.offsetY, baseHoriz);
    const pitchOffsetRad = THREE.MathUtils.degToRad(FIXED_CAMERA_Y_ANGLE_DEG);
    const pitch = THREE.MathUtils.clamp(
      basePitch + pitchOffsetRad,
      THREE.MathUtils.degToRad(18),
      THREE.MathUtils.degToRad(78)
    );
    const horizDist = baseDist * Math.cos(pitch);
    const azimuth = -activeYaw;
    const effOffsetX = horizDist * Math.sin(azimuth);
    const effOffsetY = baseDist * Math.sin(pitch);
    const effOffsetZ = horizDist * Math.cos(azimuth);

    const aimLen = Math.hypot(input.aimDx3D, input.aimDz3D);
    const leadMax = 1.15;
    const leadScale = aimLen > 0.01 ? Math.min(leadMax, aimLen * 0.16) / aimLen : 0;

    const gear5LiftRatio = input.luffyGear5Active
      ? THREE.MathUtils.clamp(input.luffyGear5LiftMeters / 6.4, 0, 1)
      : 0;
    const effZoom = this.zoomScale * (1 + 0.72 * gear5LiftRatio);

    const targetX = input.target3DX + input.aimDx3D * leadScale;
    const targetY = input.groundY + 1.05 + input.luffyGear5LiftMeters * 0.44;
    const targetZ = input.target3DZ + input.aimDz3D * leadScale;

    if (!this.initialized) {
      this.focusPos.set(targetX, targetY, targetZ);
      this.lookTarget.set(targetX, targetY, targetZ);
      this.currentPos.set(
        targetX + effOffsetX * effZoom,
        targetY + effOffsetY * effZoom,
        targetZ + effOffsetZ * effZoom
      );
      this.initialized = true;
    } else {
      this.focusPos.x = THREE.MathUtils.damp(this.focusPos.x, targetX, 10, input.dt);
      this.focusPos.y = THREE.MathUtils.damp(this.focusPos.y, targetY, 8, input.dt);
      this.focusPos.z = THREE.MathUtils.damp(this.focusPos.z, targetZ, 10, input.dt);
    }

    const desiredCamX = this.focusPos.x + effOffsetX * effZoom;
    const desiredCamY = this.focusPos.y + effOffsetY * effZoom;
    const desiredCamZ = this.focusPos.z + effOffsetZ * effZoom;

    this.currentPos.x = THREE.MathUtils.damp(this.currentPos.x, desiredCamX, 9, input.dt);
    this.currentPos.y = THREE.MathUtils.damp(this.currentPos.y, desiredCamY, 9, input.dt);
    this.currentPos.z = THREE.MathUtils.damp(this.currentPos.z, desiredCamZ, 9, input.dt);

    const rng = input.rng ?? Math.random;
    const shakeMag = input.shakeTrauma * input.shakeTrauma * 0.45;
    this.shakeOffsetX = (rng() * 2 - 1) * shakeMag;
    this.shakeOffsetZ = (rng() * 2 - 1) * shakeMag;

    const position = new THREE.Vector3(
      this.currentPos.x + this.shakeOffsetX,
      this.currentPos.y,
      this.currentPos.z + this.shakeOffsetZ
    );
    this.lookTarget.set(
      this.focusPos.x + this.shakeOffsetX * 0.5,
      this.focusPos.y,
      this.focusPos.z + this.shakeOffsetZ * 0.5
    );
    return {
      position,
      lookTarget: this.lookTarget,
      focusPos: this.focusPos,
      shakeOffsetX: this.shakeOffsetX,
      shakeOffsetZ: this.shakeOffsetZ,
    };
  }
}
