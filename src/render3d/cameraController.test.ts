import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  CAMERA_PRESETS,
  CameraController,
  DEFAULT_CAMERA_ZOOM,
  FIXED_CAMERA_Y_ANGLE_DEG,
  MAX_CAMERA_ZOOM,
  MIN_CAMERA_ZOOM,
  type CameraPresetId,
} from './CameraController';

function referenceStep(
  presetId: CameraPresetId,
  frames: number,
  dt: number
): { pos: THREE.Vector3; focus: THREE.Vector3 } {
  const preset = CAMERA_PRESETS[presetId];
  const baseHoriz = Math.hypot(preset.offsetX, preset.offsetZ);
  const baseDist = Math.hypot(baseHoriz, preset.offsetY);
  const basePitch = Math.atan2(preset.offsetY, baseHoriz);
  const pitch = THREE.MathUtils.clamp(
    basePitch + THREE.MathUtils.degToRad(FIXED_CAMERA_Y_ANGLE_DEG),
    THREE.MathUtils.degToRad(18),
    THREE.MathUtils.degToRad(78)
  );
  const horizDist = baseDist * Math.cos(pitch);
  const azimuth = -preset.yawOffset;
  const effOffsetX = horizDist * Math.sin(azimuth) * DEFAULT_CAMERA_ZOOM;
  const effOffsetY = baseDist * Math.sin(pitch) * DEFAULT_CAMERA_ZOOM;
  const effOffsetZ = horizDist * Math.cos(azimuth) * DEFAULT_CAMERA_ZOOM;

  const focus = new THREE.Vector3();
  const pos = new THREE.Vector3();
  let init = false;
  for (let i = 0; i < frames; i++) {
    const t3x = i * 0.08;
    const t3z = i * 0.04;
    const aimDx = 2.0;
    const aimDz = -1.0;
    const aimLen = Math.hypot(aimDx, aimDz);
    const leadScale = Math.min(1.15, aimLen * 0.16) / aimLen;
    const tx = t3x + aimDx * leadScale;
    const ty = 1.05;
    const tz = t3z + aimDz * leadScale;
    if (!init) {
      focus.set(tx, ty, tz);
      pos.set(tx + effOffsetX, ty + effOffsetY, tz + effOffsetZ);
      init = true;
    } else {
      focus.x = THREE.MathUtils.damp(focus.x, tx, 10, dt);
      focus.y = THREE.MathUtils.damp(focus.y, ty, 8, dt);
      focus.z = THREE.MathUtils.damp(focus.z, tz, 10, dt);
    }
    pos.x = THREE.MathUtils.damp(pos.x, focus.x + effOffsetX, 9, dt);
    pos.y = THREE.MathUtils.damp(pos.y, focus.y + effOffsetY, 9, dt);
    pos.z = THREE.MathUtils.damp(pos.z, focus.z + effOffsetZ, 9, dt);
  }
  return { pos, focus };
}

for (const presetId of ['hd2d', 'close', 'iso'] as CameraPresetId[]) {
  test(`CameraController matches legacy WorldRenderer rig math after 120 frames (${presetId})`, () => {
    const ctrl = new CameraController();
    ctrl.setPreset(presetId);
    const dt = 1 / 60;
    let out = ctrl.update({
      target3DX: 0,
      target3DZ: 0,
      groundY: 0,
      aimDx3D: 2.0,
      aimDz3D: -1.0,
      luffyGear5Active: false,
      luffyGear5LiftMeters: 0,
      shakeTrauma: 0,
      unlockYAxis: false,
      unlockedPitchOffsetDeg: 0,
      unlockedYawDeg: 0,
      dt,
      rng: () => 0.5,
    });
    for (let i = 1; i < 120; i++) {
      out = ctrl.update({
        target3DX: i * 0.08,
        target3DZ: i * 0.04,
        groundY: 0,
        aimDx3D: 2.0,
        aimDz3D: -1.0,
        luffyGear5Active: false,
        luffyGear5LiftMeters: 0,
        shakeTrauma: 0,
        unlockYAxis: false,
        unlockedPitchOffsetDeg: 0,
        unlockedYawDeg: 0,
        dt,
        rng: () => 0.5,
      });
    }
    const ref = referenceStep(presetId, 120, dt);
    assert.ok(out.position.distanceTo(ref.pos) < 1e-9);
    assert.ok(out.focusPos.distanceTo(ref.focus) < 1e-9);
  });
}

test('CameraController defaults zoom closer and clamps between 0.6 and 1.25', () => {
  const ctrl = new CameraController();
  assert.equal(ctrl.getZoomScale(), DEFAULT_CAMERA_ZOOM);
  assert.equal(ctrl.setZoomScale(0.1), MIN_CAMERA_ZOOM);
  assert.equal(ctrl.setZoomScale(9.0), MAX_CAMERA_ZOOM);
});

test('CameraController emits zero shake offset when shakeTrauma is 0 (screen shake off)', () => {
  const ctrl = new CameraController();
  const offOut = ctrl.update({
    target3DX: 0,
    target3DZ: 0,
    groundY: 0,
    aimDx3D: 0,
    aimDz3D: 0,
    luffyGear5Active: false,
    luffyGear5LiftMeters: 0,
    shakeTrauma: 0,
    unlockYAxis: false,
    unlockedPitchOffsetDeg: 0,
    unlockedYawDeg: 0,
    dt: 1 / 60,
    rng: () => 1,
  });
  assert.equal(offOut.shakeOffsetX, 0);
  assert.equal(offOut.shakeOffsetZ, 0);

  const onOut = ctrl.update({
    target3DX: 0,
    target3DZ: 0,
    groundY: 0,
    aimDx3D: 0,
    aimDz3D: 0,
    luffyGear5Active: false,
    luffyGear5LiftMeters: 0,
    shakeTrauma: 0.6,
    unlockYAxis: false,
    unlockedPitchOffsetDeg: 0,
    unlockedYawDeg: 0,
    dt: 1 / 60,
    rng: () => 1,
  });
  assert.ok(Math.abs(onOut.shakeOffsetX) > 0);
  assert.ok(Math.abs(onOut.shakeOffsetZ) > 0);
});
