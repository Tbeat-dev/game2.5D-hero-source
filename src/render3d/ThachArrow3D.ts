import * as THREE from 'three';

export type ThachArrowVariant = 'basic' | 'q' | 'r';

interface RingEntry {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  basePhase: number;
  spinSpeed: number;
}

export interface ThachArrow3DRig {
  readonly root: THREE.Group;
  readonly variant: ThachArrowVariant;
  readonly shroudMat: THREE.ShaderMaterial;
  readonly rings: RingEntry[];
  readonly auraMat: THREE.MeshBasicMaterial;
  readonly groundGlow: THREE.Mesh;
  readonly groundGlowMat: THREE.MeshBasicMaterial;
}

function createTeardropAuraTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, w, h);
    // Horizontal teardrop pointing +X (right edge = tip)
    const g = ctx.createRadialGradient(w * 0.68, h * 0.5, 4, w * 0.48, h * 0.5, w * 0.52);
    g.addColorStop(0.0, 'rgba(255, 240, 180, 0.72)');
    g.addColorStop(0.22, 'rgba(255, 130, 50, 0.48)');
    g.addColorStop(0.55, 'rgba(235, 48, 32, 0.24)');
    g.addColorStop(1.0, 'rgba(210, 20, 20, 0.0)');
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(1.0, 0.48);
    ctx.translate(-w * 0.5, -h * 0.5);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function createArrowheadGeometry(): THREE.ExtrudeGeometry {
  // Exact barbed spearhead silhouette traced from bullet_houyi03.png (normalized length 1.0, tip at +0.50)
  const s = new THREE.Shape();
  s.moveTo(0.5, 0);
  s.quadraticCurveTo(0.36, 0.056, 0.205, 0.112);
  s.lineTo(0.278, 0.036);
  s.lineTo(0.248, 0);
  s.lineTo(0.278, -0.036);
  s.lineTo(0.205, -0.112);
  s.quadraticCurveTo(0.36, -0.056, 0.5, 0);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -0.009);
  return geo;
}

function createFletchWingGeometry(): THREE.ExtrudeGeometry {
  // Single swept serrated feather wing (positive Y side, mirrored via rotation around X)
  const s = new THREE.Shape();
  s.moveTo(-0.165, 0.014);
  s.lineTo(-0.235, 0.098);
  s.lineTo(-0.275, 0.096);
  s.lineTo(-0.292, 0.088);
  s.lineTo(-0.34, 0.098);
  s.lineTo(-0.365, 0.09);
  s.lineTo(-0.425, 0.102);
  s.lineTo(-0.482, 0.106);
  s.lineTo(-0.428, 0.048);
  s.lineTo(-0.405, 0.014);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.007,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.0035);
  return geo;
}

function createParabolicShroudGeometry(maxRadius: number, length: number, tipX: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const segs = 16;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs; // 0 = tip, 1 = tail
    // Smooth Mach-cone curve flaring outward from arrowhead tip, tapering slightly at very tail
    const flare = Math.pow(t, 0.56) * (1.0 - 0.14 * Math.pow(Math.max(0, t - 0.65) / 0.35, 2.0));
    const r = 0.01 + maxRadius * flare;
    const y = t * length; // along lathe +Y; later rotated so tip sits at +tipX and tail extends -X
    pts.push(new THREE.Vector2(r, y));
  }
  const geo = new THREE.LatheGeometry(pts, 28);
  // Rotate lathe +Y (going tip -> tail) to -X, then shift tip to +tipX
  geo.rotateZ(Math.PI / 2);
  geo.translate(tipX, 0, 0);
  return geo;
}

function createArrowMetalMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {},
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vNormalDir;
      void main() {
        vLocalPos = position;
        vNormalDir = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vNormalDir;
      void main() {
        // Normalize along head length (0.205 -> 0.50)
        float tipT = clamp((vLocalPos.x - 0.21) / 0.29, 0.0, 1.0);
        float edgeDist = clamp(abs(vLocalPos.y) / 0.105, 0.0, 1.0);
        float ridge = smoothstep(0.0, 0.35, 1.0 - edgeDist);
        float shade = 0.65 + 0.35 * abs(vNormalDir.z);

        // Rich bronze-copper body -> gleaming gold mid -> blazing white-gold tip/ridge
        vec3 copper = vec3(0.76, 0.29, 0.08);
        vec3 bronzeGold = vec3(0.96, 0.58, 0.22);
        vec3 hotGold = vec3(1.0, 0.93, 0.68);
        vec3 whiteHot = vec3(1.0, 0.99, 0.92);

        vec3 col = mix(copper, bronzeGold, ridge * 0.72 + tipT * 0.35);
        col = mix(col, hotGold, smoothstep(0.32, 0.85, tipT) * 0.85 + smoothstep(0.55, 0.98, 1.0 - edgeDist) * 0.45);
        // Razor bright center seam matching the atlas arrowhead highlight
        float centerLine = exp(-pow(vLocalPos.y / 0.015, 2.0));
        col = mix(col, whiteHot, centerLine * 0.75 + smoothstep(0.8, 1.0, tipT) * 0.65);

        gl_FragColor = vec4(col * shade * 1.15, 1.0);
      }
    `,
    toneMapped: false,
  });
}

function createFeatherMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {},
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vLocalPos;
      void main() {
        float yAbs = abs(vLocalPos.y);
        float outer = clamp((yAbs - 0.014) / 0.088, 0.0, 1.0);
        // Crisp diagonal feather barbs echoing bullet_houyi03.png's hand-painted bronze fletching
        float barbWave = sin((vLocalPos.x * 165.0) + (yAbs * 95.0));
        float barb = smoothstep(-0.25, 0.55, barbWave);
        vec3 darkBronze = vec3(0.52, 0.21, 0.07);
        vec3 copper = vec3(0.86, 0.44, 0.16);
        vec3 goldRim = vec3(1.0, 0.84, 0.48);

        vec3 col = mix(darkBronze, copper, barb * 0.82 + 0.18);
        col = mix(col, goldRim, smoothstep(0.58, 0.98, outer) * 0.62 + (1.0 - smoothstep(0.0, 0.25, outer)) * 0.45);
        gl_FragColor = vec4(col * 1.08, 1.0);
      }
    `,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

function createCrescentRingMaterial(
  basePhase: number,
  thicknessGlow: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
    uniforms: {
      uPhase: { value: basePhase },
      uIntensity: { value: thicknessGlow },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uPhase;
      uniform float uIntensity;
      varying vec3 vLocalPos;
      void main() {
        float ang = atan(vLocalPos.y, vLocalPos.z);
        float c = 0.5 + 0.5 * cos(ang + uPhase);
        // Tapered crescent arc: blazing bright wide crest fading into delicate solar whisker
        float crescent = pow(c, 1.65);
        float alpha = clamp(crescent * uIntensity + 0.10, 0.0, 1.0);
        vec3 amber = vec3(0.98, 0.62, 0.08);
        vec3 solarYellow = vec3(1.0, 0.90, 0.22);
        vec3 whiteGold = vec3(1.0, 0.98, 0.78);
        vec3 col = mix(amber, solarYellow, smoothstep(0.15, 0.7, crescent));
        col = mix(col, whiteGold, smoothstep(0.75, 1.0, crescent));
        gl_FragColor = vec4(col * (0.9 + 0.45 * crescent), alpha);
      }
    `,
  });
}

function createFlameShroudMaterial(variant: ThachArrowVariant): THREE.ShaderMaterial {
  const isQ = variant === 'q';
  const isR = variant === 'r';
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: isR ? 0.96 : isQ ? 0.92 : 0.45 },
      uWingSharpness: { value: isQ ? 1.0 : 0.35 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      void main() {
        vUv = uv;
        vLocalPos = position;
        vNormalView = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uStrength;
      uniform float uWingSharpness;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        // t=0 at tip (+X), t=1 at tail (-X)
        float t = clamp((0.52 - vLocalPos.x) / 1.05, 0.0, 1.0);
        float ang = atan(vLocalPos.y, vLocalPos.z);

        // High-speed streaming fire streaks flowing backward along arrow axis
        float s1 = 0.5 + 0.5 * sin(ang * 7.0 + t * 18.0 - uTime * 28.0);
        float s2 = 0.5 + 0.5 * sin(ang * 13.0 - t * 26.0 - uTime * 36.0);
        float s3 = 0.5 + 0.5 * cos(ang * 5.0 + t * 10.0 - uTime * 20.0);
        float streaks = pow(s1 * 0.5 + s2 * 0.35 + s3 * 0.15, 1.15);

        // Soft silhouette wrap: crisp bright flame edge around sides (matching the atlas twin flame wings)
        float fresnel = abs(dot(normalize(vNormalView), normalize(vViewPos)));
        float edgeGlow = pow(1.0 - fresnel, 0.85);
        float softBody = smoothstep(0.0, 0.35, 1.0 - fresnel * 0.5);

        // Twin blazing side blades stronger on Q (bullet_houyi02.png)
        float twinWing = pow(abs(sin(ang)), 2.2);
        float wingBoost = mix(1.0, 0.52 + 0.92 * twinWing, uWingSharpness);

        // Smooth fade-in at tip and soft wispy fade-out at tail
        float headFade = smoothstep(0.0, 0.09, t);
        float tailFade = 1.0 - smoothstep(0.45, 1.0, t);
        // Leading-edge shockwave flash wrapping the arrowhead shoulders
        float noseFlash = exp(-pow((t - 0.13) / 0.11, 2.0)) * 0.72;

        float alpha = (edgeGlow * 0.65 + softBody * 0.25 + noseFlash) * (0.48 + 0.68 * streaks) * headFade * tailFade * wingBoost * uStrength;
        alpha = clamp(alpha, 0.0, 0.96);

        vec3 crimson = vec3(0.86, 0.16, 0.08);
        vec3 fieryOrange = vec3(1.0, 0.45, 0.08);
        vec3 brightGold = vec3(1.0, 0.86, 0.34);
        vec3 hotCore = vec3(1.0, 0.98, 0.86);

        float heat = clamp(streaks * 0.65 + noseFlash * 0.8 + (1.0 - t) * 0.38, 0.0, 1.0);
        vec3 col = mix(crimson, fieryOrange, smoothstep(0.15, 0.52, heat));
        col = mix(col, brightGold, smoothstep(0.55, 0.82, heat));
        col = mix(col, hotCore, smoothstep(0.82, 1.0, heat) * 0.78);

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

export class ThachArrow3DFactory {
  private readonly headGeo: THREE.ExtrudeGeometry;
  private readonly fletchGeo: THREE.ExtrudeGeometry;
  private readonly shaftCoreGeo: THREE.CylinderGeometry;
  private readonly shaftHaloGeo: THREE.CylinderGeometry;
  private readonly tailBeadGeo: THREE.SphereGeometry;
  private readonly ringGeo: THREE.TorusGeometry;
  private readonly shroudBasicGeo: THREE.LatheGeometry;
  private readonly shroudQGeo: THREE.LatheGeometry;
  private readonly shroudRGeo: THREE.LatheGeometry;
  private readonly auraPlaneGeo: THREE.PlaneGeometry;

  private readonly headMat: THREE.ShaderMaterial;
  private readonly fletchMat: THREE.ShaderMaterial;
  private readonly shaftCoreMat: THREE.MeshBasicMaterial;
  private readonly shaftHaloMat: THREE.MeshBasicMaterial;
  private readonly tailBeadMat: THREE.MeshBasicMaterial;
  private readonly auraTex: THREE.CanvasTexture;

  constructor() {
    this.headGeo = createArrowheadGeometry();
    this.fletchGeo = createFletchWingGeometry();

    this.shaftCoreGeo = new THREE.CylinderGeometry(0.015, 0.02, 0.76, 8);
    this.shaftCoreGeo.rotateZ(-Math.PI / 2);
    this.shaftCoreGeo.translate(-0.04, 0, 0);

    this.shaftHaloGeo = new THREE.CylinderGeometry(0.036, 0.044, 0.78, 8);
    this.shaftHaloGeo.rotateZ(-Math.PI / 2);
    this.shaftHaloGeo.translate(-0.04, 0, 0);

    this.tailBeadGeo = new THREE.SphereGeometry(0.022, 8, 6);

    // Tapered sleek ring ribbon geometry (radius 1.0, scaled per ring)
    this.ringGeo = new THREE.TorusGeometry(1.0, 0.13, 8, 44);
    this.ringGeo.rotateY(Math.PI / 2);
    this.ringGeo.scale(0.32, 1.0, 1.0);

    // Exact parabolic Mach-cone envelopes per arrow tier
    this.shroudBasicGeo = createParabolicShroudGeometry(0.145, 0.88, 0.51);
    this.shroudQGeo = createParabolicShroudGeometry(0.205, 1.05, 0.53);
    this.shroudRGeo = createParabolicShroudGeometry(0.235, 1.08, 0.53);

    this.auraPlaneGeo = new THREE.PlaneGeometry(1.38, 0.62);

    this.headMat = createArrowMetalMaterial();
    this.fletchMat = createFeatherMaterial();

    this.shaftCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfffbeb,
      toneMapped: false,
    });
    this.shaftHaloMat = new THREE.MeshBasicMaterial({
      color: 0xfb923c,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.tailBeadMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
    });

    this.auraTex = createTeardropAuraTexture();
  }

  public createRig(variant: ThachArrowVariant): ThachArrow3DRig {
    const root = new THREE.Group();
    const isR = variant === 'r';
    const isQ = variant === 'q';

    // 1. Forged 3D Barbed Bronze-Gold Arrowhead (horizontal main + subtle vertical ridge for full 3D read)
    const headHoriz = new THREE.Mesh(this.headGeo, this.headMat);
    headHoriz.rotation.x = Math.PI / 2;
    headHoriz.renderOrder = 8;
    root.add(headHoriz);

    const headVert = new THREE.Mesh(this.headGeo, this.headMat);
    headVert.scale.set(1, 0.68, 1);
    headVert.renderOrder = 8;
    root.add(headVert);

    // 2. White-Hot Ivory-Gold Shaft + Soft Orange Halo + Tail Bead
    const shaftCore = new THREE.Mesh(this.shaftCoreGeo, this.shaftCoreMat);
    shaftCore.renderOrder = 7;
    root.add(shaftCore);

    const shaftHalo = new THREE.Mesh(this.shaftHaloGeo, this.shaftHaloMat);
    shaftHalo.renderOrder = 6;
    root.add(shaftHalo);

    const tailBead = new THREE.Mesh(this.tailBeadGeo, this.tailBeadMat);
    tailBead.position.set(-0.41, 0, 0);
    tailBead.renderOrder = 8;
    root.add(tailBead);

    // 3. Sculpted 3D Swallowtail Feathered Fletching (2 wide horizontal wings + 2 vertical vanes)
    const vaneAngles: Array<{ rx: number; wy: number }> = [
      { rx: Math.PI / 2, wy: 1.0 },
      { rx: -Math.PI / 2, wy: 1.0 },
      { rx: 0, wy: 0.72 },
      { rx: Math.PI, wy: 0.72 },
    ];
    for (const v of vaneAngles) {
      const f = new THREE.Mesh(this.fletchGeo, this.fletchMat);
      f.rotation.x = v.rx;
      f.scale.set(1, v.wy, 1);
      f.renderOrder = 7;
      root.add(f);
    }

    // 4. Swept Flame Mach-Cone Shroud (GLSL ShaderMaterial)
    const shroudGeo = isR ? this.shroudRGeo : isQ ? this.shroudQGeo : this.shroudBasicGeo;
    const shroudMat = createFlameShroudMaterial(variant);
    const shroud = new THREE.Mesh(shroudGeo, shroudMat);
    shroud.renderOrder = 9;
    root.add(shroud);

    // 5. Tapered Crescent Golden Spiral Rings (exact match to bullet_houyi01.png & bullet_houyi03.png; NONE on Q!)
    const rings: RingEntry[] = [];
    if (!isQ) {
      const specs = isR
        ? [
            { x: 0.34, r: 0.095, tiltZ: 0.22, intensity: 0.95, phase: 0.6, speed: 12.0 },
            { x: 0.16, r: 0.16, tiltZ: 0.26, intensity: 1.15, phase: 2.1, speed: -9.5 },
            { x: -0.05, r: 0.132, tiltZ: 0.2, intensity: 0.85, phase: 4.0, speed: 11.0 },
          ]
        : [
            { x: 0.31, r: 0.088, tiltZ: 0.2, intensity: 0.85, phase: 0.4, speed: 11.0 },
            { x: 0.15, r: 0.135, tiltZ: 0.24, intensity: 1.0, phase: 2.4, speed: -8.5 },
            { x: -0.05, r: 0.115, tiltZ: 0.18, intensity: 0.72, phase: 4.2, speed: 10.0 },
          ];
      for (const sp of specs) {
        const mat = createCrescentRingMaterial(sp.phase, sp.intensity);
        const mesh = new THREE.Mesh(this.ringGeo, mat);
        mesh.position.set(sp.x, 0, 0);
        mesh.rotation.z = sp.tiltZ;
        mesh.scale.set(1, sp.r, sp.r);
        mesh.renderOrder = 10;
        root.add(mesh);
        rings.push({ mesh, mat, basePhase: sp.phase, spinSpeed: sp.speed });
      }
    }

    // 6. Soft Crimson-Orange Painted Teardrop Aura wrapping the arrow body
    const auraMat = new THREE.MeshBasicMaterial({
      map: this.auraTex,
      color: isR ? 0xff7043 : isQ ? 0xff8a47 : 0xff5252,
      transparent: true,
      opacity: isR ? 0.62 : isQ ? 0.56 : 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const auraH = new THREE.Mesh(this.auraPlaneGeo, auraMat);
    auraH.rotation.x = -Math.PI / 2;
    auraH.scale.set(isR ? 1.15 : isQ ? 1.06 : 0.92, isR ? 1.25 : isQ ? 1.08 : 0.88, 1);
    auraH.renderOrder = 5;
    root.add(auraH);

    // 7. Soft Ground Glow underneath arrow
    const groundGlowMat = new THREE.MeshBasicMaterial({
      map: this.auraTex,
      color: isR ? 0xf97316 : isQ ? 0xfb923c : 0xea580c,
      transparent: true,
      opacity: isR ? 0.36 : isQ ? 0.24 : 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const groundGlow = new THREE.Mesh(this.auraPlaneGeo, groundGlowMat);
    groundGlow.rotation.x = -Math.PI / 2;
    groundGlow.position.set(0, -0.14, 0);
    groundGlow.scale.set(isR ? 1.1 : 0.95, isR ? 1.1 : 0.85, 1);
    groundGlow.renderOrder = 2;
    root.add(groundGlow);

    return { root, variant, shroudMat, rings, auraMat, groundGlow, groundGlowMat };
  }

  public updateRig(
    rig: ThachArrow3DRig,
    x3: number,
    groundY: number,
    z3: number,
    angle: number,
    arrowLen: number,
    simTime: number,
    seed: number
  ): void {
    const isR = rig.variant === 'r';
    const isQ = rig.variant === 'q';
    const pulse = 0.97 + 0.03 * Math.sin(simTime * 28 + seed);
    const widthScale = isR ? 1.08 : isQ ? 0.98 : 0.92;
    const heightAboveGround = isR ? 1.28 : isQ ? 1.08 : 1.02;

    rig.root.visible = true;
    rig.root.position.set(x3, groundY + heightAboveGround, z3);
    rig.root.rotation.set(0, -angle, 0);
    rig.root.scale.set(arrowLen * pulse, arrowLen * widthScale, arrowLen * widthScale);

    rig.groundGlow.position.y = -(heightAboveGround - 0.08) / Math.max(0.01, arrowLen * widthScale);
    rig.shroudMat.uniforms.uTime.value = simTime + seed * 0.37;

    for (const r of rig.rings) {
      r.mat.uniforms.uPhase.value = r.basePhase + simTime * r.spinSpeed + seed * 0.9;
    }

    rig.auraMat.opacity = (isR ? 0.62 : isQ ? 0.56 : 0.42) * pulse;
    rig.groundGlowMat.opacity = (isR ? 0.36 : isQ ? 0.24 : 0.16) * pulse;
  }

  public disposeRig(rig: ThachArrow3DRig): void {
    rig.shroudMat.dispose();
    for (const r of rig.rings) {
      r.mat.dispose();
    }
    rig.auraMat.dispose();
    rig.groundGlowMat.dispose();
  }

  public dispose(): void {
    this.headGeo.dispose();
    this.fletchGeo.dispose();
    this.shaftCoreGeo.dispose();
    this.shaftHaloGeo.dispose();
    this.tailBeadGeo.dispose();
    this.ringGeo.dispose();
    this.shroudBasicGeo.dispose();
    this.shroudQGeo.dispose();
    this.shroudRGeo.dispose();
    this.auraPlaneGeo.dispose();

    this.headMat.dispose();
    this.fletchMat.dispose();
    this.shaftCoreMat.dispose();
    this.shaftHaloMat.dispose();
    this.tailBeadMat.dispose();
    this.auraTex.dispose();
  }
}
