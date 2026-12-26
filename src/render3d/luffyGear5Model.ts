import * as THREE from 'three';

export const LUFFY_CLOUD_ATLAS_URL = '/heroes/luffy/vfx/luffy_cloud_atlas.png';
export const LUFFY_CLOUD_ATLAS_COLS = 4;
export const LUFFY_CLOUD_ATLAS_ROWS = 6;
/** Strictly excludes cell 23 (bottom-right last sprite) which has a watermark. */
export const LUFFY_CLOUD_ATLAS_MAX_FRAME = 22;
export const LUFFY_CLOUD_ATLAS_FRAME_COUNT = 23;

export interface LuffyCloudUVRect {
  frame: number;
  offsetX: number;
  offsetY: number;
  repeatX: number;
  repeatY: number;
}

/**
 * Computes UV offset/repeat for a single cell (0..22) inside the 4x6 Luffy cloud atlas.
 * Any frame index >= 23 is clamped to 22 so the watermarked bottom-right sprite is never sampled.
 */
export function computeLuffyCloudUV(
  frameIndex: number,
  insetRatio = 0.012
): LuffyCloudUVRect {
  const safe = Math.max(
    0,
    Math.min(LUFFY_CLOUD_ATLAS_MAX_FRAME, Math.floor(Number.isFinite(frameIndex) ? frameIndex : 0))
  );
  const col = safe % LUFFY_CLOUD_ATLAS_COLS;
  const row = Math.floor(safe / LUFFY_CLOUD_ATLAS_COLS);
  const cellW = 1 / LUFFY_CLOUD_ATLAS_COLS;
  const cellH = 1 / LUFFY_CLOUD_ATLAS_ROWS;
  const padX = cellW * insetRatio;
  const padY = cellH * insetRatio;

  return {
    frame: safe,
    offsetX: col * cellW + padX,
    // Three.js textures have flipY=true by default: row 0 is at top (v = 1 - cellH)
    offsetY: 1 - (row + 1) * cellH + padY,
    repeatX: cellW - padX * 2,
    repeatY: cellH - padY * 2,
  };
}

export function applyLuffyCloudAtlasFrame(texture: THREE.Texture, frameIndex: number): void {
  const uv = computeLuffyCloudUV(frameIndex);
  texture.repeat.set(uv.repeatX, uv.repeatY);
  texture.offset.set(uv.offsetX, uv.offsetY);
}

/**
 * Pure pose solver for the colossal 3D Bajrang Gun arm elbow bend & downward slam geometry.
 * Ensures the arm visibly arcs overhead during charge and drives vertically straight downward in dive.
 */
export function computeBajrangArmJoints(
  phase: 'inactive' | 'ascend' | 'charge' | 'dive' | 'recover',
  elapsed: number,
  bodyPos: { x: number; y: number; z: number },
  targetPos: { x: number; y: number; z: number },
  aimAngle: number,
  pullbackNorm: number
): {
  shoulderOffset: { x: number; y: number; z: number };
  elbow: { x: number; y: number; z: number };
  fist: { x: number; y: number; z: number };
  bodyPitchX: number;
  bodyTiltZ: number;
} {
  const fwdX = Math.cos(aimAngle);
  const fwdZ = Math.sin(aimAngle);
  const rightX = -fwdZ;
  const rightZ = fwdX;
  const shoulderOffset = {
    x: bodyPos.x + rightX * 0.56,
    y: bodyPos.y + 0.58,
    z: bodyPos.z + rightZ * 0.56,
  };

  if (phase === 'dive') {
    const p = Math.max(0, Math.min(1, (elapsed - 0.78) / 0.24));
    const ease = p * p * (2.2 - 1.2 * p);
    const highX = shoulderOffset.x - fwdX * 1.45 + rightX * 1.1;
    const highY = shoulderOffset.y + 5.6;
    const highZ = shoulderOffset.z - fwdZ * 1.45 + rightZ * 1.1;
    const fistX = highX + (targetPos.x - highX) * ease;
    const fistZ = highZ + (targetPos.z - highZ) * ease;
    const fistY = highY + (targetPos.y + 0.95 - highY) * Math.pow(p, 1.45);
    return {
      shoulderOffset,
      elbow: {
        x: (shoulderOffset.x + fistX) * 0.5 + rightX * (0.9 * (1 - p * 0.55)),
        y: (shoulderOffset.y + fistY) * 0.5 + 1.4 * (1 - p * 0.45),
        z: (shoulderOffset.z + fistZ) * 0.5 + rightZ * (0.9 * (1 - p * 0.55)),
      },
      fist: { x: fistX, y: fistY, z: fistZ },
      bodyPitchX: 0.42 + p * 0.36,
      bodyTiltZ: -0.18,
    };
  }

  if (phase === 'recover') {
    return {
      shoulderOffset,
      elbow: {
        x: (shoulderOffset.x + targetPos.x) * 0.5 + rightX * 0.4,
        y: (shoulderOffset.y + targetPos.y + 1.4) * 0.5 + 0.65,
        z: (shoulderOffset.z + targetPos.z) * 0.5 + rightZ * 0.4,
      },
      fist: { x: targetPos.x, y: targetPos.y + 0.85, z: targetPos.z },
      bodyPitchX: 0.24,
      bodyTiltZ: 0,
    };
  }

  // 'ascend' & 'charge': hoist colossal arm back and away from the isometric camera plane (-Z when aiming +X)
  // so Luffy's full 3D Gear 5 body remains clearly visible in front of the stretched arm & fist.
  const lift = 1.45 + pullbackNorm * 2.15;
  const back = 2.15 + pullbackNorm * 1.55;
  const awayFromCam = -0.85 - pullbackNorm * 0.45;
  const fist = {
    x: shoulderOffset.x - fwdX * back + rightX * awayFromCam,
    y: shoulderOffset.y + lift,
    z: shoulderOffset.z - fwdZ * back + rightZ * awayFromCam,
  };
  const elbow = {
    x: (shoulderOffset.x + fist.x) * 0.5 + rightX * (-0.35 - pullbackNorm * 0.25),
    y: (shoulderOffset.y + fist.y) * 0.5 - 0.15,
    z: (shoulderOffset.z + fist.z) * 0.5 + rightZ * (-0.35 - pullbackNorm * 0.25),
  };
  return {
    shoulderOffset,
    elbow,
    fist,
    bodyPitchX: phase === 'ascend' ? -0.14 : -0.22,
    bodyTiltZ: phase === 'charge' ? 0.14 : 0.05,
  };
}

export interface Gear5SharedTextures {
  faceTex: THREE.CanvasTexture;
  chestTex: THREE.CanvasTexture;
  strawHatTex: THREE.CanvasTexture;
  hakiTex: THREE.CanvasTexture;
}

export function createGear5SharedTextures(): Gear5SharedTextures {
  // 1) Smiling/laughing Gear 5 Nika face
  const fCan = document.createElement('canvas');
  fCan.width = 256;
  fCan.height = 256;
  const fCtx = fCan.getContext('2d')!;
  fCtx.fillStyle = '#f8d2b8';
  fCtx.fillRect(0, 0, 256, 256);
  // Subtle warm cheeks
  fCtx.fillStyle = 'rgba(244, 114, 114, 0.28)';
  fCtx.beginPath(); fCtx.ellipse(82, 138, 22, 12, 0, 0, Math.PI * 2); fCtx.fill();
  fCtx.beginPath(); fCtx.ellipse(174, 138, 22, 12, 0, 0, Math.PI * 2); fCtx.fill();
  // Scar under left eye
  fCtx.strokeStyle = '#7c2d12';
  fCtx.lineWidth = 3.5;
  fCtx.beginPath(); fCtx.moveTo(156, 130); fCtx.quadraticCurveTo(174, 138, 192, 130); fCtx.stroke();
  fCtx.beginPath(); fCtx.moveTo(166, 126); fCtx.lineTo(166, 138); fCtx.stroke();
  fCtx.beginPath(); fCtx.moveTo(182, 126); fCtx.lineTo(182, 138); fCtx.stroke();
  // Wide white Nika eyes with glowing red rings
  for (const ex of [92, 164]) {
    fCtx.fillStyle = '#ffffff';
    fCtx.strokeStyle = '#1f2937';
    fCtx.lineWidth = 5;
    fCtx.beginPath(); fCtx.ellipse(ex, 108, 24, 21, 0, 0, Math.PI * 2); fCtx.fill(); fCtx.stroke();
    fCtx.strokeStyle = '#dc2626';
    fCtx.lineWidth = 4;
    fCtx.beginPath(); fCtx.arc(ex, 110, 9, 0, Math.PI * 2); fCtx.stroke();
    fCtx.fillStyle = '#ef4444';
    fCtx.beginPath(); fCtx.arc(ex, 110, 4.5, 0, Math.PI * 2); fCtx.fill();
  }
  // Curved white Gear 5 eyebrows
  fCtx.strokeStyle = '#ffffff';
  fCtx.lineWidth = 7;
  fCtx.lineCap = 'round';
  fCtx.beginPath(); fCtx.moveTo(64, 80); fCtx.quadraticCurveTo(92, 62, 118, 82); fCtx.stroke();
  fCtx.beginPath(); fCtx.moveTo(138, 82); fCtx.quadraticCurveTo(164, 62, 192, 80); fCtx.stroke();
  // Wide joyful grinning mouth
  fCtx.fillStyle = '#450a0a';
  fCtx.strokeStyle = '#18181b';
  fCtx.lineWidth = 5;
  fCtx.beginPath();
  fCtx.moveTo(74, 152);
  fCtx.quadraticCurveTo(128, 160, 182, 152);
  fCtx.quadraticCurveTo(176, 204, 128, 206);
  fCtx.quadraticCurveTo(80, 204, 74, 152);
  fCtx.closePath();
  fCtx.fill();
  fCtx.stroke();
  // Bold white teeth bar
  fCtx.fillStyle = '#ffffff';
  fCtx.beginPath();
  fCtx.moveTo(82, 155);
  fCtx.quadraticCurveTo(128, 162, 174, 155);
  fCtx.lineTo(170, 174);
  fCtx.quadraticCurveTo(128, 180, 86, 174);
  fCtx.closePath();
  fCtx.fill();
  fCtx.strokeStyle = '#1e293b';
  fCtx.lineWidth = 2.5;
  for (const tx of [100, 118, 138, 156]) {
    fCtx.beginPath(); fCtx.moveTo(tx, 156); fCtx.lineTo(tx, 176); fCtx.stroke();
  }
  const faceTex = new THREE.CanvasTexture(fCan);
  faceTex.colorSpace = THREE.SRGBColorSpace;

  // 2) Chest with iconic X-shaped scar
  const cCan = document.createElement('canvas');
  cCan.width = 256;
  cCan.height = 256;
  const cCtx = cCan.getContext('2d')!;
  cCtx.fillStyle = '#f2c4a4';
  cCtx.fillRect(0, 0, 256, 256);
  // Subtle abs & pec lines
  cCtx.strokeStyle = 'rgba(154, 84, 52, 0.35)';
  cCtx.lineWidth = 4;
  cCtx.beginPath(); cCtx.moveTo(128, 110); cCtx.lineTo(128, 236); cCtx.stroke();
  for (const ay of [145, 178, 210]) {
    cCtx.beginPath(); cCtx.moveTo(96, ay); cCtx.lineTo(160, ay); cCtx.stroke();
  }
  // X scar
  cCtx.strokeStyle = '#b95c4b';
  cCtx.lineWidth = 14;
  cCtx.lineCap = 'round';
  cCtx.beginPath(); cCtx.moveTo(88, 58); cCtx.lineTo(168, 128); cCtx.stroke();
  cCtx.beginPath(); cCtx.moveTo(168, 58); cCtx.lineTo(88, 128); cCtx.stroke();
  cCtx.strokeStyle = '#7c2d12';
  cCtx.lineWidth = 4;
  cCtx.beginPath(); cCtx.moveTo(88, 58); cCtx.lineTo(168, 128); cCtx.stroke();
  cCtx.beginPath(); cCtx.moveTo(168, 58); cCtx.lineTo(88, 128); cCtx.stroke();
  const chestTex = new THREE.CanvasTexture(cCan);
  chestTex.colorSpace = THREE.SRGBColorSpace;

  // 3) Straw hat weave
  const sCan = document.createElement('canvas');
  sCan.width = 128;
  sCan.height = 128;
  const sCtx = sCan.getContext('2d')!;
  sCtx.fillStyle = '#facc15';
  sCtx.fillRect(0, 0, 128, 128);
  sCtx.strokeStyle = '#ca8a04';
  sCtx.lineWidth = 2;
  for (let i = 0; i < 128; i += 8) {
    sCtx.beginPath(); sCtx.moveTo(0, i); sCtx.lineTo(128, i); sCtx.stroke();
  }
  const strawHatTex = new THREE.CanvasTexture(sCan);
  strawHatTex.colorSpace = THREE.SRGBColorSpace;

  // 4) Obsidian Armament Haki with glowing crimson veins
  const hCan = document.createElement('canvas');
  hCan.width = 256;
  hCan.height = 256;
  const hCtx = hCan.getContext('2d')!;
  const grad = hCtx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#0b0612');
  grad.addColorStop(0.55, '#190a1d');
  grad.addColorStop(0.86, '#4c0519');
  grad.addColorStop(1, '#dc2626');
  hCtx.fillStyle = grad;
  hCtx.fillRect(0, 0, 256, 256);
  hCtx.strokeStyle = 'rgba(239, 68, 68, 0.72)';
  hCtx.lineWidth = 3;
  for (let v = 0; v < 8; v++) {
    let x = 16 + v * 30;
    hCtx.beginPath();
    hCtx.moveTo(x, 256);
    for (let y = 230; y >= 40; y -= 32) {
      x += Math.sin(v * 3.7 + y * 0.14) * 14;
      hCtx.lineTo(x, y);
    }
    hCtx.stroke();
  }
  const hakiTex = new THREE.CanvasTexture(hCan);
  hakiTex.colorSpace = THREE.SRGBColorSpace;
  hakiTex.wrapS = THREE.RepeatWrapping;
  hakiTex.wrapT = THREE.ClampToEdgeWrapping;

  return { faceTex, chestTex, strawHatTex, hakiTex };
}

export interface Gear5BodyRig {
  group: THREE.Group;
  torsoPivot: THREE.Group;
  hairGroup: THREE.Group;
  hagoromoGroup: THREE.Group;
  leftArmGroup: THREE.Group;
  leftLegGroup: THREE.Group;
  rightLegGroup: THREE.Group;
  vestLeft: THREE.Mesh;
  vestRight: THREE.Mesh;
  sashTails: THREE.Group;
  materials: THREE.Material[];
}

export function createGear5BodyRig(textures: Gear5SharedTextures): Gear5BodyRig {
  const group = new THREE.Group();
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.95, 0);
  group.add(torsoPivot);

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf4c9a8,
    roughness: 0.66,
    metalness: 0.04,
    emissive: 0x3b1810,
    emissiveIntensity: 0.08,
  });
  const chestMat = new THREE.MeshStandardMaterial({
    map: textures.chestTex,
    roughness: 0.64,
    metalness: 0.05,
    emissive: 0xfff7ed,
    emissiveIntensity: 0.06,
  });
  const whiteClothMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0e7ff,
    emissiveIntensity: 0.28,
    roughness: 0.72,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xeef2ff,
    emissiveIntensity: 0.52,
    roughness: 0.45,
    metalness: 0.08,
  });
  const sashMat = new THREE.MeshStandardMaterial({
    color: 0x7e22ce,
    emissive: 0x581c87,
    emissiveIntensity: 0.26,
    roughness: 0.68,
    metalness: 0.12,
  });
  const hatMat = new THREE.MeshStandardMaterial({
    map: textures.strawHatTex,
    roughness: 0.78,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const bandMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.6,
    metalness: 0.08,
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: textures.faceTex,
    roughness: 0.6,
    metalness: 0.02,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.3,
    metalness: 0.85,
  });
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 0.42,
    roughness: 0.82,
    metalness: 0.02,
  });

  // Torso (slightly tapered athletic chest with X-scar texture facing +Z in local space)
  const torsoGeo = new THREE.CylinderGeometry(0.42, 0.34, 0.92, 16);
  const torso = new THREE.Mesh(torsoGeo, chestMat);
  torso.position.set(0, 0.36, 0);
  torso.rotation.y = -Math.PI * 0.5; // CylinderGeometry u=0.5 is -Z; -90° Y rotates it to +X (forward aim angle = 0)
  torsoPivot.add(torso);

  // Open white vest flaps flaring dynamically backward/sideways
  const flapShape = new THREE.Shape();
  flapShape.moveTo(0, 0);
  flapShape.lineTo(0.48, 0.06);
  flapShape.quadraticCurveTo(0.62, -0.35, 0.56, -0.84);
  flapShape.lineTo(0.06, -0.78);
  flapShape.closePath();
  const flapGeo = new THREE.ExtrudeGeometry(flapShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  const vestLeft = new THREE.Mesh(flapGeo, whiteClothMat);
  vestLeft.position.set(-0.08, 0.78, -0.34);
  vestLeft.rotation.set(0.08, Math.PI * 0.56, -0.18);
  torsoPivot.add(vestLeft);

  const vestRight = new THREE.Mesh(flapGeo, whiteClothMat);
  vestRight.position.set(-0.08, 0.78, 0.28);
  vestRight.rotation.set(-0.08, -Math.PI * 0.56, -0.18);
  torsoPivot.add(vestRight);

  // Gold buttons along vest trim
  const btnGeo = new THREE.SphereGeometry(0.045, 8, 8);
  for (let b = 0; b < 3; b++) {
    const bl = new THREE.Mesh(btnGeo, goldMat);
    bl.position.set(0.32, 0.56 - b * 0.2, -0.3);
    torsoPivot.add(bl);
    const br = new THREE.Mesh(btnGeo, goldMat);
    br.position.set(0.32, 0.56 - b * 0.2, 0.3);
    torsoPivot.add(br);
  }

  // Purple waist sash + billowing knotted sash tails
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.095, 10, 22), sashMat);
  sash.rotation.x = Math.PI / 2;
  sash.position.set(0, -0.05, 0);
  torsoPivot.add(sash);

  const sashTails = new THREE.Group();
  sashTails.position.set(-0.34, -0.06, 0.14);
  torsoPivot.add(sashTails);
  const tailGeo = new THREE.BoxGeometry(0.75, 0.12, 0.05);
  const tailA = new THREE.Mesh(tailGeo, sashMat);
  tailA.position.set(-0.34, -0.08, 0.05);
  tailA.rotation.set(0.2, 0.24, 0.26);
  sashTails.add(tailA);
  const tailB = new THREE.Mesh(tailGeo, sashMat);
  tailB.position.set(-0.28, -0.22, -0.08);
  tailB.rotation.set(-0.15, -0.22, 0.48);
  sashTails.add(tailB);

  // Iconic Straw Hat slung behind neck/back
  const hatGroup = new THREE.Group();
  hatGroup.position.set(-0.46, 0.62, 0);
  hatGroup.rotation.set(0, 0, Math.PI * 0.58);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.58, 0.05, 22), hatMat);
  hatGroup.add(brim);
  const crown = new THREE.Mesh(
    new THREE.SphereGeometry(0.31, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    hatMat
  );
  crown.position.y = 0.02;
  hatGroup.add(crown);
  const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.325, 0.1, 20), bandMat);
  ribbon.position.y = 0.07;
  hatGroup.add(ribbon);
  torsoPivot.add(hatGroup);

  // Head + smiling Gear 5 face (rotated so face looks forward toward +X)
  const headGroup = new THREE.Group();
  headGroup.position.set(0.06, 1.12, 0);
  torsoPivot.add(headGroup);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 16), skinMat);
  headGroup.add(head);

  const faceCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.368, 18, 14, Math.PI * 0.58, Math.PI * 0.84, Math.PI * 0.18, Math.PI * 0.64),
    faceMat
  );
  // Align faceCap center along +X (in Three.js SphereGeometry, phi=PI is +X)
  headGroup.add(faceCap);

  // Flaming Gear 5 white cloud hair tufts around crown
  const hairGroup = new THREE.Group();
  headGroup.add(hairGroup);
  const tuftGeo = new THREE.ConeGeometry(0.18, 0.54, 8);
  for (let t = 0; t < 12; t++) {
    const ang = (t / 12) * Math.PI * 2;
    const tuft = new THREE.Mesh(tuftGeo, hairMat);
    const radius = 0.24;
    tuft.position.set(
      Math.cos(ang) * radius - 0.05,
      0.24 + (t % 2) * 0.08,
      Math.sin(ang) * radius
    );
    tuft.rotation.z = -Math.cos(ang) * 0.72;
    tuft.rotation.x = Math.sin(ang) * 0.72;
    tuft.scale.set(1.15, 0.9 + (t % 3) * 0.22, 1.15);
    hairGroup.add(tuft);
  }
  const crownPuff = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), hairMat);
  crownPuff.position.set(-0.08, 0.28, 0);
  crownPuff.scale.set(1.12, 0.82, 1.18);
  hairGroup.add(crownPuff);

  // Floating white cloud scarf (Hagoromo) arcing behind shoulders
  const hagoromoGroup = new THREE.Group();
  hagoromoGroup.position.set(-0.1, 0.78, 0);
  torsoPivot.add(hagoromoGroup);

  const scarfCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.45, -0.35, -0.52),
    new THREE.Vector3(-0.05, 0.15, -0.78),
    new THREE.Vector3(-0.55, 0.68, -0.55),
    new THREE.Vector3(-0.72, 0.86, 0),
    new THREE.Vector3(-0.55, 0.68, 0.55),
    new THREE.Vector3(-0.05, 0.15, 0.78),
    new THREE.Vector3(0.45, -0.35, 0.52),
  ]);
  const scarfTube = new THREE.Mesh(
    new THREE.TubeGeometry(scarfCurve, 32, 0.14, 10, false),
    cloudMat
  );
  hagoromoGroup.add(scarfTube);
  const puffGeo = new THREE.SphereGeometry(0.19, 10, 8);
  for (let p = 0; p < 9; p++) {
    const pt = scarfCurve.getPoint(p / 8);
    const puff = new THREE.Mesh(puffGeo, cloudMat);
    puff.position.copy(pt);
    puff.scale.setScalar(0.85 + Math.sin(p * 1.4) * 0.24);
    hagoromoGroup.add(puff);
  }

  // Left arm (raised for counterbalance)
  const leftArmGroup = new THREE.Group();
  leftArmGroup.position.set(0.05, 0.68, -0.48);
  torsoPivot.add(leftArmGroup);
  const lUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.58, 10), skinMat);
  lUpper.position.set(0, -0.22, -0.18);
  lUpper.rotation.x = 0.72;
  leftArmGroup.add(lUpper);
  const lFore = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.085, 0.52, 10), skinMat);
  lFore.position.set(0.18, -0.32, -0.46);
  lFore.rotation.set(0.45, 0, -0.75);
  leftArmGroup.add(lFore);
  const lFist = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 8), skinMat);
  lFist.position.set(0.36, -0.28, -0.58);
  leftArmGroup.add(lFist);

  // Legs + white fluffy Gear 5 shorts + straw sandals
  const makeLeg = (zSign: number) => {
    const leg = new THREE.Group();
    leg.position.set(0, -0.16, zSign * 0.22);
    torsoPivot.add(leg);
    const shortLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.44, 12), whiteClothMat);
    shortLeg.position.y = -0.2;
    leg.add(shortLeg);
    const fluffCuff = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.075, 8, 16), cloudMat);
    fluffCuff.rotation.x = Math.PI / 2;
    fluffCuff.position.y = -0.42;
    leg.add(fluffCuff);
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.56, 10), skinMat);
    calf.position.set(0.08, -0.72, 0);
    calf.rotation.z = -0.24;
    leg.add(calf);
    const sandalSole = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.16), hatMat);
    sandalSole.position.set(0.18, -0.98, 0);
    leg.add(sandalSole);
    const sandalStrap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.065, 0.17), bandMat);
    sandalStrap.position.set(0.16, -0.94, 0);
    leg.add(sandalStrap);
    return leg;
  };
  const leftLegGroup = makeLeg(-1);
  const rightLegGroup = makeLeg(1);

  return {
    group,
    torsoPivot,
    hairGroup,
    hagoromoGroup,
    leftArmGroup,
    leftLegGroup,
    rightLegGroup,
    vestLeft,
    vestRight,
    sashTails,
    materials: [
      skinMat,
      chestMat,
      whiteClothMat,
      hairMat,
      sashMat,
      hatMat,
      bandMat,
      faceMat,
      goldMat,
      cloudMat,
    ],
  };
}

export interface Gear5ArmRig {
  upperArmMesh: THREE.Mesh;
  elbowGroup: THREE.Group;
  forearmMesh: THREE.Mesh;
  fistCoreGroup: THREE.Group;
  fistBodyMat: THREE.MeshStandardMaterial;
  upperArmMat: THREE.MeshStandardMaterial;
  cuffMat: THREE.MeshStandardMaterial;
}

export function createGear5ArmRig(textures: Gear5SharedTextures): Gear5ArmRig {
  // Stretched pale rubber upper arm transitioning into colossal forearm
  const upperArmMat = new THREE.MeshStandardMaterial({
    color: 0xf4c9a8,
    emissive: 0xffe4e6,
    emissiveIntensity: 0.16,
    roughness: 0.62,
    metalness: 0.06,
  });

  // Tapered muscular profile along Y (length 2.0 centered at origin)
  const upperPts = [
    new THREE.Vector2(0.18, -1.0),
    new THREE.Vector2(0.28, -0.55),
    new THREE.Vector2(0.36, 0.0),
    new THREE.Vector2(0.3, 0.6),
    new THREE.Vector2(0.34, 1.0),
  ];
  const upperArmMesh = new THREE.Mesh(new THREE.LatheGeometry(upperPts, 14), upperArmMat);
  upperArmMesh.renderOrder = 6;

  // Obsidian-crimson Armament Haki coating
  const fistBodyMat = new THREE.MeshStandardMaterial({
    map: textures.hakiTex,
    color: 0x160a1c,
    emissive: 0x991b1b,
    emissiveIntensity: 0.58,
    roughness: 0.34,
    metalness: 0.48,
  });

  const cuffMat = new THREE.MeshStandardMaterial({
    color: 0x2a0814,
    emissive: 0xef4444,
    emissiveIntensity: 0.85,
    roughness: 0.4,
    metalness: 0.35,
  });

  // Elbow transition joint with jagged crimson Haki flame collar
  const elbowGroup = new THREE.Group();
  elbowGroup.renderOrder = 6;
  const elbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), fistBodyMat);
  elbowGroup.add(elbowBall);
  const flameRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.08, 8, 18), cuffMat);
  flameRing.rotation.x = Math.PI / 2;
  elbowGroup.add(flameRing);
  const spikeGeo = new THREE.ConeGeometry(0.13, 0.5, 6);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const sp = new THREE.Mesh(spikeGeo, cuffMat);
    sp.position.set(Math.cos(ang) * 0.46, 0.14, Math.sin(ang) * 0.46);
    sp.rotation.z = -Math.cos(ang) * 0.4;
    sp.rotation.x = Math.sin(ang) * 0.4;
    elbowGroup.add(sp);
  }

  // Massive inflated Bajrang Gun forearm (bulbous cannon shape along Y, length 2.0 centered at 0)
  const forePts = [
    new THREE.Vector2(0.36, -1.0),
    new THREE.Vector2(0.62, -0.5),
    new THREE.Vector2(0.76, 0.15),
    new THREE.Vector2(0.72, 0.65),
    new THREE.Vector2(0.54, 1.0),
  ];
  const forearmMesh = new THREE.Mesh(new THREE.LatheGeometry(forePts, 18), fistBodyMat);
  forearmMesh.renderOrder = 6;

  // Sculpted colossal clenched fist core (knuckles point toward -Y for downward slam!)
  const fistCoreGroup = new THREE.Group();
  fistCoreGroup.renderOrder = 6;

  const wristCollar = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.08, 10, 22), cuffMat);
  wristCollar.rotation.x = Math.PI / 2;
  wristCollar.position.set(0, 0.72, 0);
  fistCoreGroup.add(wristCollar);

  // Back-of-hand / palm sculpted block (wider across knuckles)
  const palmGeo = new THREE.BoxGeometry(1.56, 1.18, 1.12, 3, 3, 3);
  const posAttr = palmGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    // Round corners smoothly so it looks muscular and cartoon-sculpted rather than boxy
    const len = Math.hypot(vx / 0.9, vy / 0.72, vz / 0.66);
    if (len > 1) {
      const blend = 0.62;
      const f = (1 / len) * blend + (1 - blend);
      posAttr.setXYZ(i, vx * f, vy * f, vz * f);
    }
  }
  palmGeo.computeVertexNormals();
  const palmMesh = new THREE.Mesh(palmGeo, fistBodyMat);
  palmMesh.position.set(0, 0.08, 0);
  fistCoreGroup.add(palmMesh);

  // 4 distinct articulated curled fingers (knuckle dome + proximal + curled distal pad)
  const knGeo = new THREE.SphereGeometry(0.24, 10, 8);
  const proxGeo = new THREE.CylinderGeometry(0.2, 0.19, 0.44, 10);
  const distGeo = new THREE.SphereGeometry(0.21, 10, 8);
  const knuckleRidgeMat = new THREE.MeshStandardMaterial({
    color: 0x240b18,
    emissive: 0xdc2626,
    emissiveIntensity: 0.72,
    roughness: 0.3,
    metalness: 0.52,
  });

  for (let k = 0; k < 4; k++) {
    const fx = -0.58 + k * 0.39;
    const lenBias = k === 1 || k === 2 ? 0.08 : k === 3 ? -0.06 : 0;
    const kn = new THREE.Mesh(knGeo, knuckleRidgeMat);
    kn.position.set(fx, -0.56 - lenBias * 0.4, 0.16);
    kn.scale.set(0.95, 0.88, 1.08);
    fistCoreGroup.add(kn);

    const prox = new THREE.Mesh(proxGeo, fistBodyMat);
    prox.position.set(fx, -0.54 - lenBias * 0.4, 0.42);
    prox.rotation.x = Math.PI * 0.5;
    fistCoreGroup.add(prox);

    const dist = new THREE.Mesh(distGeo, fistBodyMat);
    dist.position.set(fx, -0.26, 0.58);
    dist.scale.set(0.92, 1.15, 0.85);
    fistCoreGroup.add(dist);
  }

  // Thick curled thumb wrapping across the lower knuckles
  const thumbBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.62, 10), fistBodyMat);
  thumbBase.position.set(0.84, -0.14, 0.24);
  thumbBase.rotation.set(0.45, 0, 0.65);
  fistCoreGroup.add(thumbBase);

  const thumbTip = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), knuckleRidgeMat);
  thumbTip.position.set(0.56, -0.44, 0.58);
  thumbTip.scale.set(1.22, 0.86, 0.92);
  fistCoreGroup.add(thumbTip);

  // Outer crimson Haki aura ring wrapping tightly around the wrist/knuckle ridge
  const hakiAuraRing = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.036, 8, 28), cuffMat);
  hakiAuraRing.rotation.x = Math.PI / 2;
  hakiAuraRing.position.set(0, -0.06, 0);
  fistCoreGroup.add(hakiAuraRing);

  return {
    upperArmMesh,
    elbowGroup,
    forearmMesh,
    fistCoreGroup,
    fistBodyMat,
    upperArmMat,
    cuffMat,
  };
}
