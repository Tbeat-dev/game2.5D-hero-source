import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LUFFY_CLOUD_ATLAS_COLS,
  LUFFY_CLOUD_ATLAS_FRAME_COUNT,
  LUFFY_CLOUD_ATLAS_MAX_FRAME,
  LUFFY_CLOUD_ATLAS_ROWS,
  computeBajrangArmJoints,
  computeLuffyCloudUV,
} from './luffyGear5Model.ts';

test('computeLuffyCloudUV strictly excludes cell 23 watermark and produces valid UV rects', () => {
  assert.equal(LUFFY_CLOUD_ATLAS_COLS * LUFFY_CLOUD_ATLAS_ROWS, 24);
  assert.equal(LUFFY_CLOUD_ATLAS_FRAME_COUNT, 23);
  assert.equal(LUFFY_CLOUD_ATLAS_MAX_FRAME, 22);

  for (const input of [0, 1, 11, 22, 23, 24, 99, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
    const uv = computeLuffyCloudUV(input);
    assert.ok(uv.frame >= 0 && uv.frame <= 22, `frame out of bounds: ${uv.frame}`);
    assert.ok(uv.offsetX >= 0 && uv.offsetX <= 1);
    assert.ok(uv.offsetY >= 0 && uv.offsetY <= 1);
    assert.ok(uv.repeatX > 0 && uv.offsetX + uv.repeatX <= 1.000001);
    assert.ok(uv.repeatY > 0 && uv.offsetY + uv.repeatY <= 1.000001);
    // Watermarked bottom-right cell is col 3, row 5 => offsetX >= 0.75 && offsetY < 1/6
    const insideWatermarkCell = uv.offsetX >= 0.75 && uv.offsetY + uv.repeatY <= 1 / 6 + 0.001;
    assert.equal(insideWatermarkCell, false, `input ${input} sampled watermarked cell 23`);
  }

  const f23 = computeLuffyCloudUV(23);
  const f22 = computeLuffyCloudUV(22);
  assert.deepEqual(f23, f22);
});

test('computeBajrangArmJoints raises fist overhead in charge, slams down in dive, and grounds in recover', () => {
  const body = { x: 0, y: 2.5, z: 0 };
  const target = { x: 6, y: 0, z: 2 };
  const aim = Math.atan2(target.z - body.z, target.x - body.x);

  const ascend = computeBajrangArmJoints('ascend', 0.2, body, target, aim, 0.2);
  const charge = computeBajrangArmJoints('charge', 0.65, body, target, aim, 0.95);
  const diveStart = computeBajrangArmJoints('dive', 0.79, body, target, aim, 1);
  const diveEnd = computeBajrangArmJoints('dive', 1.02, body, target, aim, 1);
  const recover = computeBajrangArmJoints('recover', 1.2, body, target, aim, 0);

  assert.ok(charge.fist.y > ascend.fist.y, 'fist rises higher during charge');
  assert.ok(charge.fist.y > body.y + 4, 'fist sits high overhead during charge');
  assert.ok(diveEnd.fist.y < diveStart.fist.y - 4, 'fist drives sharply downward during dive');
  assert.ok(Math.abs(diveEnd.fist.x - target.x) < 0.05);
  assert.ok(Math.abs(diveEnd.fist.z - target.z) < 0.05);
  assert.ok(Math.abs(recover.fist.x - target.x) < 0.001);
  assert.ok(Math.abs(recover.fist.z - target.z) < 0.001);
  assert.ok(recover.fist.y >= target.y && recover.fist.y <= target.y + 1.2);
});
