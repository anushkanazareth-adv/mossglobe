import * as THREE from 'three';
import { buildBeetle } from './assets';
import { TerrariumMaterialLibrary } from './materials';
import {
  groundHeightAt,
  mulberry32,
  POND_CENTER_X,
  POND_CENTER_Z,
  POND_WATER_Y,
  TERRARIUM_RADIUS,
} from './mathNoise';

export interface WildlifeSystem {
  update: (elapsed: number, dt: number) => void;
  dispose: () => void;
}

interface WingedAgent {
  root: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  phase: number;
  speed: number;
  flapSpeed: number;
  radiusX: number;
  radiusZ: number;
  baseY: number;
  centerX: number;
  centerZ: number;
  kind: 'hummingbird' | 'songbird' | 'butterfly' | 'damselfly';
}

interface CrawlingBeetle {
  group: THREE.Group;
  centerX: number;
  centerZ: number;
  radius: number;
  speed: number;
  phase: number;
}

interface PerchedToucanRig {
  root: THREE.Group;
  headGroup: THREE.Group;
  chestGroup: THREE.Group;
  tailGroup: THREE.Group;
  phase: number;
  baseYaw: number;
}

// Pre-allocated scratch helpers (zero GC inside tick)
const _nextPos = new THREE.Vector3();
const _prevPos = new THREE.Vector3();
const _dummy = new THREE.Object3D();

/**
 * Anatomically detailed Toco Toucan inspired by image_4239b938.png:
 * Glossy black plumage, sculpted cream-white bib, orange orbital patch,
 * azure-blue eye ring, obsidian eye with specular catchlight, curved
 * golden-tangerine-black-tip beak, folded layered wings, and gripping toes.
 */
function buildToucan(
  materials: TerrariumMaterialLibrary,
  disposables: THREE.BufferGeometry[],
  scale = 1
): PerchedToucanRig {
  const root = new THREE.Group();

  // Gripping slate-gray zygodactyl feet (2 front toes + 2 rear toes wrapping the branch)
  for (const side of [-1, 1]) {
    const legGeo = new THREE.CylinderGeometry(0.016, 0.013, 0.09, 8);
    disposables.push(legGeo);
    const leg = new THREE.Mesh(legGeo, materials.toucanFoot);
    leg.position.set(side * 0.052, 0.04, 0.01);
    leg.rotation.z = side * -0.08;
    root.add(leg);

    for (const toeAng of [-0.22, 0.22]) {
      const toeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.052, 0.008, 0.01),
        new THREE.Vector3(side * 0.052 + toeAng * 0.04, 0.005, 0.048),
        new THREE.Vector3(side * 0.052 + toeAng * 0.05, -0.025, 0.058),
      ]);
      const toeGeo = new THREE.TubeGeometry(toeCurve, 8, 0.008, 6, false);
      disposables.push(toeGeo);
      const toe = new THREE.Mesh(toeGeo, materials.toucanFoot);
      root.add(toe);
    }

    const rearCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.052, 0.008, 0.01),
      new THREE.Vector3(side * 0.052, 0.002, -0.032),
      new THREE.Vector3(side * 0.052, -0.024, -0.042),
    ]);
    const rearGeo = new THREE.TubeGeometry(rearCurve, 7, 0.0075, 6, false);
    disposables.push(rearGeo);
    root.add(new THREE.Mesh(rearGeo, materials.toucanFoot));
  }

  // Chest & Back Torso (upright alert posture tilted slightly backward)
  const chestGroup = new THREE.Group();
  chestGroup.position.set(0, 0.16, -0.01);
  root.add(chestGroup);

  const bodyGeo = new THREE.SphereGeometry(0.145, 22, 18);
  bodyGeo.scale(0.84, 1.38, 0.96);
  disposables.push(bodyGeo);
  const body = new THREE.Mesh(bodyGeo, materials.toucanBlack);
  body.rotation.x = 0.28;
  body.castShadow = true;
  body.receiveShadow = true;
  chestGroup.add(body);

  // Plush Cream-White Throat & Chest Bib (hugging front chest & sides of neck)
  const bibGeo = new THREE.SphereGeometry(0.118, 20, 16);
  bibGeo.scale(0.86, 1.18, 0.72);
  disposables.push(bibGeo);
  const bib = new THREE.Mesh(bibGeo, materials.toucanBib);
  bib.position.set(0, 0.115, 0.058);
  bib.rotation.x = 0.22;
  bib.castShadow = true;
  chestGroup.add(bib);

  // Layered Folded Wing Plates (sleek silhouette with overlapping feather tiers)
  const wingGeo = new THREE.SphereGeometry(0.125, 16, 12);
  wingGeo.scale(0.28, 1.35, 0.76);
  disposables.push(wingGeo);

  const secondaryGeo = new THREE.SphereGeometry(0.08, 12, 10);
  secondaryGeo.scale(0.22, 1.45, 0.52);
  disposables.push(secondaryGeo);

  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, materials.toucanBlack);
    wing.position.set(side * 0.105, -0.015, -0.03);
    wing.rotation.set(0.36, side * 0.1, side * -0.14);
    wing.castShadow = true;
    chestGroup.add(wing);

    const sec = new THREE.Mesh(secondaryGeo, materials.toucanBlack);
    sec.position.set(side * 0.088, -0.13, -0.085);
    sec.rotation.set(0.45, side * 0.12, side * -0.08);
    sec.castShadow = true;
    chestGroup.add(sec);
  }

  // Long Sweeping Black Tail + Crimson-tinted Undercovert Accent
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, -0.14, -0.11);
  chestGroup.add(tailGroup);

  const tailGeo = new THREE.BoxGeometry(0.088, 0.34, 0.022, 2, 4, 1);
  tailGeo.translate(0, -0.16, 0);
  disposables.push(tailGeo);
  const tail = new THREE.Mesh(tailGeo, materials.toucanBlack);
  tail.rotation.x = 0.28;
  tail.castShadow = true;
  tailGroup.add(tail);

  const undertailGeo = new THREE.SphereGeometry(0.042, 10, 8);
  undertailGeo.scale(0.85, 1.1, 0.7);
  disposables.push(undertailGeo);
  const undertail = new THREE.Mesh(undertailGeo, materials.birdRuby);
  undertail.position.set(0, -0.02, 0.01);
  tailGroup.add(undertail);

  // Articulated Head & Signature Oversized Curved Toucan Beak
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.24, 0.032);
  chestGroup.add(headGroup);

  // Black crown & nape
  const crownGeo = new THREE.SphereGeometry(0.095, 18, 16);
  crownGeo.scale(0.88, 0.96, 1.04);
  disposables.push(crownGeo);
  const crown = new THREE.Mesh(crownGeo, materials.toucanBlack);
  crown.position.set(0, 0.035, -0.012);
  crown.castShadow = true;
  headGroup.add(crown);

  // White cheek feather blend up to eye patch
  const cheekGeo = new THREE.SphereGeometry(0.078, 14, 12);
  cheekGeo.scale(0.95, 0.92, 0.85);
  disposables.push(cheekGeo);
  const cheek = new THREE.Mesh(cheekGeo, materials.toucanBib);
  cheek.position.set(0, -0.008, 0.035);
  headGroup.add(cheek);

  // Orange orbital skin, blue iris ring, obsidian eye & white catchlight on both sides
  const orbitGeo = new THREE.SphereGeometry(0.038, 12, 10);
  orbitGeo.scale(0.35, 1.0, 1.1);
  disposables.push(orbitGeo);

  const ringGeo = new THREE.TorusGeometry(0.017, 0.0042, 8, 16);
  ringGeo.rotateY(Math.PI / 2);
  disposables.push(ringGeo);

  const eyeGeo = new THREE.SphereGeometry(0.014, 10, 10);
  disposables.push(eyeGeo);

  const glintGeo = new THREE.SphereGeometry(0.0038, 6, 6);
  disposables.push(glintGeo);

  for (const side of [-1, 1]) {
    const orbit = new THREE.Mesh(orbitGeo, materials.toucanOrbitSkin);
    orbit.position.set(side * 0.072, 0.032, 0.034);
    headGroup.add(orbit);

    const ring = new THREE.Mesh(ringGeo, materials.toucanEyeRing);
    ring.position.set(side * 0.082, 0.034, 0.038);
    headGroup.add(ring);

    const eye = new THREE.Mesh(eyeGeo, materials.toucanBlack);
    eye.position.set(side * 0.078, 0.034, 0.038);
    headGroup.add(eye);

    const glint = new THREE.Mesh(glintGeo, materials.toucanBib);
    glint.position.set(side * 0.087, 0.04, 0.044);
    headGroup.add(glint);
  }

  // Sculpted Curved Toco Toucan Beak with clean cylindrical UVs (u: base->tip, v: top->bottom)
  const beakLength = 0.44;
  const segsU = 22;
  const segsV = 16;
  const bPos: number[] = [];
  const bUvs: number[] = [];
  const bIdx: number[] = [];

  for (let iu = 0; iu <= segsU; iu++) {
    const u = iu / segsU; // 0 = face base, 1 = curved tip
    const z = 0.075 + u * beakLength;
    // Arched culmen curve dipping sharply toward the hooked tip (matching image_4239b938.png)
    const centerY = 0.02 + Math.sin(u * Math.PI * 0.65) * 0.035 - Math.pow(u, 2.7) * 0.095;
    const heightScale = Math.pow(1 - Math.pow(u, 2.2), 0.55) * 0.074 + 0.004;
    const widthScale = (1 - Math.pow(u, 1.35)) * 0.056 + 0.003;

    for (let iv = 0; iv <= segsV; iv++) {
      const ang = (iv / segsV) * Math.PI * 2;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      // Narrower keel along upper culmen, fuller rounded sides
      const bx = sinA * widthScale * (cosA > 0 ? 0.85 : 1.0);
      const by = centerY + cosA * heightScale * (cosA > 0 ? 1.08 : 0.82);

      bPos.push(bx, by, z);
      // Map v from 0 (top culmen, cosA=+1) to 1 (bottom mandible, cosA=-1)
      bUvs.push(u, 0.5 - cosA * 0.5);
    }
  }

  const bStride = segsV + 1;
  for (let iu = 0; iu < segsU; iu++) {
    for (let iv = 0; iv < segsV; iv++) {
      const a = iu * bStride + iv;
      const b = a + 1;
      const c = a + bStride;
      const d = c + 1;
      bIdx.push(a, b, c, b, d, c);
    }
  }

  const beakGeo = new THREE.BufferGeometry();
  beakGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
  beakGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bUvs, 2));
  beakGeo.setIndex(bIdx);
  beakGeo.computeVertexNormals();
  disposables.push(beakGeo);

  const beakMesh = new THREE.Mesh(beakGeo, materials.toucanBeak);
  beakMesh.castShadow = true;
  headGroup.add(beakMesh);

  root.scale.setScalar(scale);
  return {
    root,
    headGroup,
    chestGroup,
    tailGroup,
    phase: 0,
    baseYaw: 0,
  };
}

function buildHummingbird(
  materials: TerrariumMaterialLibrary,
  disposables: THREE.BufferGeometry[],
  scale = 1
): { root: THREE.Group; leftWing: THREE.Group; rightWing: THREE.Group } {
  const root = new THREE.Group();

  const bodyGeo = new THREE.SphereGeometry(0.044, 14, 12);
  bodyGeo.scale(0.82, 0.85, 1.65);
  disposables.push(bodyGeo);
  const body = new THREE.Mesh(bodyGeo, materials.birdEmerald);
  body.castShadow = true;
  root.add(body);

  const throatGeo = new THREE.SphereGeometry(0.028, 12, 10);
  throatGeo.scale(0.85, 0.78, 1.0);
  disposables.push(throatGeo);
  const throat = new THREE.Mesh(throatGeo, materials.birdRuby);
  throat.position.set(0, -0.005, 0.05);
  root.add(throat);

  const headGeo = new THREE.SphereGeometry(0.028, 12, 10);
  disposables.push(headGeo);
  const head = new THREE.Mesh(headGeo, materials.birdEmerald);
  head.position.set(0, 0.021, 0.064);
  root.add(head);

  const beakGeo = new THREE.ConeGeometry(0.006, 0.078, 8);
  beakGeo.rotateX(Math.PI / 2);
  disposables.push(beakGeo);
  const beak = new THREE.Mesh(beakGeo, materials.beetleLeg);
  beak.position.set(0, 0.018, 0.12);
  root.add(beak);

  const tailGeo = new THREE.ConeGeometry(0.032, 0.098, 5);
  tailGeo.scale(1.25, 0.24, 1.0);
  tailGeo.rotateX(-Math.PI / 2);
  disposables.push(tailGeo);
  const tail = new THREE.Mesh(tailGeo, materials.birdWing);
  tail.position.set(0, 0.008, -0.098);
  tail.rotation.x = 0.25;
  root.add(tail);

  const wingGeo = new THREE.ConeGeometry(0.042, 0.148, 5);
  wingGeo.scale(0.26, 1.0, 1.15);
  wingGeo.rotateZ(Math.PI / 2);
  wingGeo.translate(-0.072, 0, -0.01);
  disposables.push(wingGeo);

  const leftWing = new THREE.Group();
  leftWing.position.set(-0.025, 0.021, 0.014);
  leftWing.add(new THREE.Mesh(wingGeo, materials.birdWing));
  root.add(leftWing);

  const rightWing = new THREE.Group();
  rightWing.position.set(0.025, 0.021, 0.014);
  const rwMesh = new THREE.Mesh(wingGeo, materials.birdWing);
  rwMesh.scale.x = -1;
  rightWing.add(rwMesh);
  root.add(rightWing);

  root.scale.setScalar(scale);
  return { root, leftWing, rightWing };
}

function buildButterfly(
  mat: THREE.Material,
  materials: TerrariumMaterialLibrary,
  disposables: THREE.BufferGeometry[],
  scale = 1
): { root: THREE.Group; leftWing: THREE.Group; rightWing: THREE.Group } {
  const root = new THREE.Group();

  const bodyGeo = new THREE.CapsuleGeometry(0.007, 0.052, 4, 8);
  bodyGeo.rotateX(Math.PI / 2);
  disposables.push(bodyGeo);
  root.add(new THREE.Mesh(bodyGeo, materials.beetleLeg));

  // UV-mapped wing plane so butterflyWingMap displays crisp veined wings
  const wingGeo = new THREE.PlaneGeometry(0.092, 0.105, 3, 2);
  wingGeo.rotateX(-Math.PI / 2);
  wingGeo.translate(0.046, 0, 0);
  disposables.push(wingGeo);

  const leftWing = new THREE.Group();
  const lw = new THREE.Mesh(wingGeo, mat);
  lw.scale.x = -1;
  leftWing.add(lw);
  root.add(leftWing);

  const rightWing = new THREE.Group();
  const rw = new THREE.Mesh(wingGeo, mat);
  rightWing.add(rw);
  root.add(rightWing);

  root.scale.setScalar(scale);
  return { root, leftWing, rightWing };
}

function buildDamselfly(
  materials: TerrariumMaterialLibrary,
  disposables: THREE.BufferGeometry[]
): { root: THREE.Group; leftWing: THREE.Group; rightWing: THREE.Group } {
  const root = new THREE.Group();

  const bodyGeo = new THREE.CylinderGeometry(0.0045, 0.003, 0.115, 6);
  bodyGeo.rotateX(Math.PI / 2);
  disposables.push(bodyGeo);
  root.add(new THREE.Mesh(bodyGeo, materials.iridescentBeetle));

  const wingGeo = new THREE.PlaneGeometry(0.088, 0.02);
  wingGeo.rotateX(-Math.PI / 2);
  wingGeo.translate(0.045, 0, 0);
  disposables.push(wingGeo);

  const leftWing = new THREE.Group();
  const lw = new THREE.Mesh(wingGeo, materials.glassRim);
  lw.scale.x = -1;
  leftWing.add(lw);
  root.add(leftWing);

  const rightWing = new THREE.Group();
  const rw = new THREE.Mesh(wingGeo, materials.glassRim);
  rightWing.add(rw);
  root.add(rightWing);

  return { root, leftWing, rightWing };
}

export function createWildlifeSystem(
  scene: THREE.Scene,
  materials: TerrariumMaterialLibrary
): WildlifeSystem {
  const root = new THREE.Group();
  const disposables: THREE.BufferGeometry[] = [];
  const agents: WingedAgent[] = [];
  const beetles: CrawlingBeetle[] = [];
  const toucans: PerchedToucanRig[] = [];
  const rand = mulberry32(31415);

  // 1. Hero Perched Toco Toucan gripping the overhanging mossy rainforest limb inside the globe!
  // Exact top bark contact point on perchCurve in vessel.ts: (0.08, 2.205, -0.05)
  const heroToucan = buildToucan(materials, disposables, 1.32);
  heroToucan.root.position.set(0.08, 2.205, -0.03);
  heroToucan.baseYaw = 0.72;
  heroToucan.root.rotation.y = heroToucan.baseYaw;
  heroToucan.phase = 0.3;
  root.add(heroToucan.root);
  toucans.push(heroToucan);

  // Second Toco Toucan perched in the outer misty rainforest boughs overlooking the globe
  const canopyToucan = buildToucan(materials, disposables, 1.85);
  canopyToucan.root.position.set(-5.6, 3.65, -4.8);
  canopyToucan.baseYaw = 0.85;
  canopyToucan.root.rotation.y = canopyToucan.baseYaw;
  canopyToucan.phase = 2.4;
  root.add(canopyToucan.root);
  toucans.push(canopyToucan);

  // 2. Three Enchanted Hummingbirds hovering inside the larger glass dome
  for (let i = 0; i < 3; i++) {
    const bird = buildHummingbird(materials, disposables, 1.18);
    root.add(bird.root);
    agents.push({
      ...bird,
      phase: i * 2.1,
      speed: 0.65 + i * 0.12,
      flapSpeed: 36.0,
      radiusX: 1.45 + i * 0.32,
      radiusZ: 1.25 + i * 0.25,
      baseY: 1.85 + i * 0.42,
      centerX: i === 0 ? -0.55 : i === 1 ? 0.65 : 0.1,
      centerZ: i === 0 ? -0.35 : i === 1 ? 0.35 : 0.6,
      kind: 'hummingbird',
    });
  }

  // 3. Four Canopy Songbirds gliding through the misty outer rainforest
  for (let i = 0; i < 4; i++) {
    const bird = buildHummingbird(materials, disposables, 2.75 + i * 0.3);
    root.add(bird.root);
    agents.push({
      ...bird,
      phase: i * 1.65 + 0.4,
      speed: 0.2 + i * 0.035,
      flapSpeed: 9.2,
      radiusX: 7.4 + i * 2.1,
      radiusZ: 6.5 + i * 1.9,
      baseY: 3.8 + i * 0.9,
      centerX: 0,
      centerZ: 0,
      kind: 'songbird',
    });
  }

  // 4. Four Veined Azure & Emerald Morpho Butterflies fluttering across the floor & orchids
  for (let i = 0; i < 4; i++) {
    const bMat = i % 2 === 0 ? materials.butterflyAzure : materials.butterflyEmerald;
    const bf = buildButterfly(bMat, materials, disposables, 1.32);
    root.add(bf.root);
    agents.push({
      ...bf,
      phase: i * 1.85,
      speed: 0.52 + i * 0.09,
      flapSpeed: 13.0,
      radiusX: 1.35 + (i % 2) * 0.48,
      radiusZ: 1.15 + i * 0.2,
      baseY: 1.28 + i * 0.28,
      centerX: i % 2 === 0 ? 0.65 : -0.75,
      centerZ: i < 2 ? 0.65 : -0.55,
      kind: 'butterfly',
    });
  }

  // 5. Two Emerald Damselflies skimming above the expanded reflective rainforest pool
  for (let i = 0; i < 2; i++) {
    const df = buildDamselfly(materials, disposables);
    root.add(df.root);
    agents.push({
      ...df,
      phase: i * 3.14,
      speed: 0.98 + i * 0.22,
      flapSpeed: 28.0,
      radiusX: 0.72,
      radiusZ: 0.58,
      baseY: POND_WATER_Y + 0.26 + i * 0.1,
      centerX: POND_CENTER_X,
      centerZ: POND_CENTER_Z,
      kind: 'damselfly',
    });
  }

  // 6. Four Iridescent & Amber Beetles roaming the expanded mossy floor
  const beetleSpots = [
    { kind: 'emerald' as const, cx: -1.45, cz: 0.85, r: 0.38, speed: 0.2, phase: 0.4 },
    { kind: 'amber' as const, cx: 0.35, cz: -0.95, r: 0.45, speed: 0.16, phase: 2.2 },
    { kind: 'emerald' as const, cx: 1.75, cz: -0.45, r: 0.34, speed: 0.22, phase: 4.1 },
    { kind: 'amber' as const, cx: -0.65, cz: 1.65, r: 0.36, speed: 0.18, phase: 5.3 },
  ];
  beetleSpots.forEach((b) => {
    const mesh = buildBeetle(b.kind, materials, disposables);
    mesh.scale.setScalar(1.38);
    root.add(mesh);
    beetles.push({
      group: mesh,
      centerX: b.cx,
      centerZ: b.cz,
      radius: b.r,
      speed: b.speed,
      phase: b.phase,
    });
  });

  // 7. 48 Luminous Rainforest Fireflies drifting inside the larger globe & canopy
  const fireflyCount = 48;
  const ffGeo = new THREE.SphereGeometry(0.022, 6, 6);
  disposables.push(ffGeo);
  const ffInst = new THREE.InstancedMesh(ffGeo, materials.fireflyGlow, fireflyCount);
  ffInst.frustumCulled = false;
  const ffSeeds: {
    x: number;
    y: number;
    z: number;
    phase: number;
    speed: number;
  }[] = [];

  for (let i = 0; i < fireflyCount; i++) {
    const inside = i < 26;
    const ang = rand() * Math.PI * 2;
    const rad = inside ? 0.5 + rand() * (TERRARIUM_RADIUS - 0.9) : 5.2 + rand() * 9.5;
    ffSeeds.push({
      x: Math.cos(ang) * rad,
      y: inside ? 0.85 + rand() * 2.8 : 0.9 + rand() * 4.5,
      z: Math.sin(ang) * rad,
      phase: rand() * Math.PI * 2,
      speed: 0.42 + rand() * 0.55,
    });
  }
  root.add(ffInst);

  scene.add(root);

  const computeAgentPos = (a: WingedAgent, t: number, out: THREE.Vector3) => {
    const w = t * a.speed + a.phase;
    if (a.kind === 'hummingbird') {
      const hoverPause = Math.sin(w * 2.0) * 0.25;
      const u = w + hoverPause;
      out.set(
        a.centerX + Math.sin(u) * a.radiusX,
        a.baseY + Math.sin(u * 2.3) * 0.28,
        a.centerZ + Math.sin(u * 2.0) * a.radiusZ * 0.58
      );
    } else if (a.kind === 'songbird') {
      out.set(
        Math.cos(w) * a.radiusX,
        a.baseY + Math.sin(w * 2.0) * 0.45,
        Math.sin(w) * a.radiusZ
      );
    } else if (a.kind === 'butterfly') {
      out.set(
        a.centerX + Math.cos(w) * a.radiusX,
        a.baseY + Math.sin(w * 3.1) * 0.22,
        a.centerZ + Math.sin(w * 1.5) * a.radiusZ
      );
    } else {
      out.set(
        a.centerX + Math.cos(w) * a.radiusX,
        a.baseY + Math.sin(w * 4.0) * 0.05,
        a.centerZ + Math.sin(w * 2.0) * a.radiusZ
      );
    }
  };

  const update = (elapsed: number, _dt: number) => {
    // Animate perched Toco Toucans (chest breathing, curious head turns & tail counter-balance)
    for (let i = 0; i < toucans.length; i++) {
      const tc = toucans[i];
      const t = elapsed + tc.phase;
      const breathe = 1 + Math.sin(t * 2.1) * 0.018;
      tc.chestGroup.scale.set(breathe, 1, breathe);
      tc.headGroup.rotation.y = Math.sin(t * 0.65) * 0.34 + Math.sin(t * 1.9) * 0.06;
      tc.headGroup.rotation.x = Math.sin(t * 0.9) * 0.08;
      tc.headGroup.rotation.z = Math.cos(t * 0.55) * 0.09;
      tc.tailGroup.rotation.x = Math.sin(t * 1.2) * 0.05;
    }

    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      computeAgentPos(a, elapsed - 0.04, _prevPos);
      computeAgentPos(a, elapsed, _nextPos);

      a.root.position.copy(_nextPos);
      a.root.lookAt(
        _nextPos.x + (_nextPos.x - _prevPos.x),
        _nextPos.y + (_nextPos.y - _prevPos.y) * 0.4,
        _nextPos.z + (_nextPos.z - _prevPos.z)
      );

      const flap =
        Math.sin(elapsed * a.flapSpeed + a.phase) * (a.kind === 'songbird' ? 0.55 : 0.78);
      a.leftWing.rotation.z = flap;
      a.rightWing.rotation.z = -flap;
    }

    for (let i = 0; i < beetles.length; i++) {
      const b = beetles[i];
      const ang = elapsed * b.speed + b.phase;
      const nx = b.centerX + Math.cos(ang) * b.radius;
      const nz = b.centerZ + Math.sin(ang * 1.3) * b.radius * 0.7;
      const px = b.centerX + Math.cos(ang - 0.05) * b.radius;
      const pz = b.centerZ + Math.sin((ang - 0.05) * 1.3) * b.radius * 0.7;

      const ny = groundHeightAt(nx, nz) + 0.014;
      b.group.position.set(nx, ny, nz);
      b.group.lookAt(nx + (nx - px), ny, nz + (nz - pz));
    }

    for (let i = 0; i < fireflyCount; i++) {
      const f = ffSeeds[i];
      const pulse = 0.35 + 0.65 * Math.max(0, Math.sin(elapsed * 2.4 + f.phase * 2.0));
      _dummy.position.set(
        f.x + Math.sin(elapsed * f.speed + f.phase) * 0.3,
        f.y + Math.sin(elapsed * f.speed * 1.3 + f.phase) * 0.2,
        f.z + Math.cos(elapsed * f.speed * 0.9 + f.phase) * 0.3
      );
      _dummy.scale.setScalar(0.6 + pulse * 0.9);
      _dummy.updateMatrix();
      ffInst.setMatrixAt(i, _dummy.matrix);
    }
    ffInst.instanceMatrix.needsUpdate = true;
  };

  return {
    update,
    dispose: () => {
      scene.remove(root);
      disposables.forEach((g) => g.dispose());
    },
  };
}
