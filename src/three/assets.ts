import * as THREE from 'three';
import { ItemCategory } from '../types/terrarium';
import { TerrariumMaterialLibrary } from './materials';
import { fbm2D, mulberry32, noise3D } from './mathNoise';

export interface BuiltAsset {
  group: THREE.Group;
  proxyMesh: THREE.Mesh;
  dispose: () => void;
}

function addContactShadow(
  parent: THREE.Group,
  radius: number,
  materials: TerrariumMaterialLibrary,
  disposables: THREE.BufferGeometry[]
) {
  const geo = new THREE.PlaneGeometry(radius * 2.2, radius * 2.2);
  geo.rotateX(-Math.PI / 2);
  disposables.push(geo);
  const mesh = new THREE.Mesh(geo, materials.contactShadow);
  mesh.position.y = 0.01;
  mesh.renderOrder = 2;
  parent.add(mesh);
}

function buildDisplacedOrganicRock(
  radius: number,
  seed: number,
  squashY: number,
  sharpness: number,
  detail = 3
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const sOff = (seed % 997) * 0.13;

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const dir = v.clone().normalize();
    const n1 = noise3D(dir.x * 2.1 + sOff, dir.y * 2.1 + sOff * 0.7, dir.z * 2.1);
    const n2 = noise3D(dir.x * 4.8 - sOff, dir.y * 4.8, dir.z * 4.8 + sOff);
    const ridge = Math.abs(n1 - 0.5) * 2.0;
    const disp = 0.75 + n1 * 0.35 + n2 * 0.14 - ridge * sharpness * 0.22;

    v.multiplyScalar(disp);
    v.y *= squashY;
    if (v.y < -radius * squashY * 0.25) {
      v.y = THREE.MathUtils.lerp(v.y, -radius * squashY * 0.22, 0.58);
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  if (geo.boundingBox) {
    geo.translate(0, -geo.boundingBox.min.y * 0.85, 0);
  }
  return geo;
}

/**
 * Curved subdivided frond ribbon with clean 0..1 UVs from petiole base (v=0)
 * to arching tip (v=1), matching alpha-cutout fernFrondMap / palmFrondMap.
 */
function createArchedFrondRibbonGeometry(
  length: number,
  width: number,
  archHeight: number,
  droop: number,
  twist = 0
): THREE.BufferGeometry {
  const segsY = 12;
  const segsX = 4;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segsY; iy++) {
    const t = iy / segsY;
    const forward = t * length;
    const y = Math.sin(t * Math.PI * 0.68) * archHeight - Math.pow(t, 2.2) * droop;
    const localTwist = twist * t;
    const cosT = Math.cos(localTwist);
    const sinT = Math.sin(localTwist);

    for (let ix = 0; ix <= segsX; ix++) {
      const u = ix / segsX;
      const xOffset = (u - 0.5) * width;
      // Subtle V-fold along central rachis for realistic 3D leaf volume
      const foldY = Math.abs(u - 0.5) * -0.035 * width;

      const rx = xOffset * cosT - foldY * sinT;
      const ry = y + xOffset * sinT + foldY * cosT;
      positions.push(rx, ry, forward);
      uvs.push(u, t);
    }
  }

  const rowStride = segsX + 1;
  for (let iy = 0; iy < segsY; iy++) {
    for (let ix = 0; ix < segsX; ix++) {
      const a = iy * rowStride + ix;
      const b = a + 1;
      const c = a + rowStride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createCurvedBladeGeometry(length: number, width: number, droop: number): THREE.BufferGeometry {
  const segs = 6;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cBase = new THREE.Color('#193d16');
  const cMid = new THREE.Color('#3f7825');
  const cTip = new THREE.Color('#80bd43');
  const cTmp = new THREE.Color();

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = t * length;
    const y = Math.sin(t * Math.PI * 0.72) * width * 0.25 - t * t * droop;
    const halfW = Math.sin(Math.pow(t, 0.65) * Math.PI) * width * 0.54;

    if (t < 0.5) {
      cTmp.copy(cBase).lerp(cMid, t * 2);
    } else {
      cTmp.copy(cMid).lerp(cTip, (t - 0.5) * 2);
    }

    positions.push(-halfW, y - halfW * 0.16, z);
    positions.push(0, y + 0.005, z);
    positions.push(halfW, y - halfW * 0.16, z);

    for (let k = 0; k < 3; k++) {
      colors.push(cTmp.r, cTmp.g, cTmp.b);
    }
  }

  for (let i = 0; i < segs; i++) {
    const r0 = i * 3;
    const r1 = (i + 1) * 3;
    indices.push(r0, r1, r1 + 1, r0, r1 + 1, r0 + 1);
    indices.push(r0 + 1, r1 + 1, r1 + 2, r0 + 1, r1 + 2, r0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildFernAsset(
  variant: number,
  seed: number,
  materials: TerrariumMaterialLibrary,
  disposables: THREE.BufferGeometry[]
): THREE.Group {
  const group = new THREE.Group();
  const rand = mulberry32(seed);
  addContactShadow(group, 0.56, materials, disposables);

  // Woody mossy rhizome crown
  const crownGeo = new THREE.SphereGeometry(0.09, 12, 10);
  crownGeo.scale(1.15, 0.72, 1.15);
  crownGeo.translate(0, 0.04, 0);
  disposables.push(crownGeo);
  const crown = new THREE.Mesh(crownGeo, materials.driftwoodBark);
  crown.castShadow = true;
  group.add(crown);

  if (variant === 0) {
    // Variant 0: Photorealistic Sword Fern with arching pinnate alpha-cutout fronds + fiddleheads
    const frondCount = 10 + Math.floor(rand() * 3);
    for (let f = 0; f < frondCount; f++) {
      const azimuth = (f / frondCount) * Math.PI * 2 + (rand() - 0.5) * 0.28;
      const tier = f % 2;
      const length = (tier === 0 ? 0.84 : 0.66) + rand() * 0.16;
      const width = (tier === 0 ? 0.28 : 0.23) + rand() * 0.04;
      const archH = (tier === 0 ? 0.34 : 0.46) + rand() * 0.1;
      const droop = tier === 0 ? 0.24 : 0.12;
      const twist = (rand() - 0.5) * 0.35;

      const frondGeo = createArchedFrondRibbonGeometry(length, width, archH, droop, twist);
      disposables.push(frondGeo);
      const frondMesh = new THREE.Mesh(frondGeo, materials.fernFrondSheet);
      frondMesh.position.y = 0.04;
      frondMesh.rotation.y = azimuth;
      frondMesh.rotation.x = -(0.12 + tier * 0.18 + rand() * 0.08);
      frondMesh.castShadow = true;
      frondMesh.receiveShadow = true;
      group.add(frondMesh);
    }

    // 3 coiled young fiddleheads emerging from the mossy crown
    for (let s = 0; s < 3; s++) {
      const ang = (s / 3) * Math.PI * 2 + rand() * 0.6;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 18; i++) {
        const t = i / 18;
        if (t < 0.55) {
          const h = (t / 0.55) * 0.32;
          pts.push(new THREE.Vector3(Math.cos(ang) * 0.025, h, Math.sin(ang) * 0.025));
        } else {
          const st = (t - 0.55) / 0.45;
          const coilAng = st * Math.PI * 2.3;
          const coilR = (1 - st * 0.68) * 0.058;
          pts.push(
            new THREE.Vector3(
              Math.cos(ang) * (0.025 + Math.cos(coilAng) * coilR),
              0.32 + Math.sin(coilAng) * coilR,
              Math.sin(ang) * (0.025 + Math.cos(coilAng) * coilR)
            )
          );
        }
      }
      const fCurve = new THREE.CatmullRomCurve3(pts);
      const fGeo = new THREE.TubeGeometry(fCurve, 20, 0.015, 7, false);
      disposables.push(fGeo);
      const fMesh = new THREE.Mesh(fGeo, materials.fernFiddlehead);
      fMesh.castShadow = true;
      group.add(fMesh);
    }
  } else if (variant === 1) {
    // Variant 1: Lush Maidenhair & Tropical Canopy Palm Spray
    const frondCount = 9;
    for (let s = 0; s < frondCount; s++) {
      const az = (s / frondCount) * Math.PI * 2 + rand() * 0.35;
      const len = 0.54 + rand() * 0.24;
      const w = 0.24 + rand() * 0.08;
      const archH = 0.38 + rand() * 0.16;

      const frondGeo = createArchedFrondRibbonGeometry(len, w, archH, 0.18, (rand() - 0.5) * 0.3);
      disposables.push(frondGeo);
      const frondMesh = new THREE.Mesh(frondGeo, materials.palmFrondSheet);
      frondMesh.position.y = 0.03;
      frondMesh.rotation.y = az;
      frondMesh.rotation.x = -(0.22 + rand() * 0.18);
      frondMesh.castShadow = true;
      frondMesh.receiveShadow = true;
      group.add(frondMesh);
    }
  } else {
    // Variant 2: Woodland Fiddlehead Cluster + Delicate Fern Sprigs
    const count = 6;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + rand() * 0.4;
      const dist = i === 0 ? 0 : 0.08 + rand() * 0.09;
      const h = 0.32 + rand() * 0.26;
      const ox = Math.cos(ang) * dist;
      const oz = Math.sin(ang) * dist;
      const pts: THREE.Vector3[] = [];
      for (let step = 0; step <= 22; step++) {
        const t = step / 22;
        if (t < 0.55) {
          const st = t / 0.55;
          pts.push(new THREE.Vector3(ox + Math.cos(ang) * 0.04 * st, st * h, oz + Math.sin(ang) * 0.04 * st));
        } else {
          const ct = (t - 0.55) / 0.45;
          const ca = ct * Math.PI * 2.5;
          const cr = (1 - ct * 0.72) * 0.068;
          pts.push(
            new THREE.Vector3(
              ox + Math.cos(ang) * (0.04 + Math.cos(ca) * cr),
              h + Math.sin(ca) * cr,
              oz + Math.sin(ang) * (0.04 + Math.cos(ca) * cr)
            )
          );
        }
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.022 - i * 0.0012, 8, false);
      disposables.push(tubeGeo);
      const mesh = new THREE.Mesh(tubeGeo, materials.fernFiddlehead);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    for (let f = 0; f < 4; f++) {
      const fGeo = createArchedFrondRibbonGeometry(0.45, 0.16, 0.22, 0.08);
      disposables.push(fGeo);
      const fMesh = new THREE.Mesh(fGeo, materials.fernFrondSheet);
      fMesh.position.y = 0.02;
      fMesh.rotation.y = (f / 4) * Math.PI * 2 + 0.4;
      fMesh.rotation.x = -0.15;
      fMesh.castShadow = true;
      group.add(fMesh);
    }
  }

  return group;
}

function buildMossAsset(
  variant: number,
  seed: number,
  materials: TerrariumMaterialLibrary,
  disposables: THREE.BufferGeometry[]
): THREE.Group {
  const group = new THREE.Group();
  const rand = mulberry32(seed);
  addContactShadow(group, 0.62, materials, disposables);

  const lobeCount = variant === 2 ? 5 : 4 + Math.floor(rand() * 2);
  const cushions: { x: number; y: number; z: number; r: number }[] = [];

  for (let i = 0; i < lobeCount; i++) {
    const isMain = i === 0;
    const r = isMain ? 0.38 + rand() * 0.08 : 0.2 + rand() * 0.11;
    const ang = (i / Math.max(1, lobeCount - 1)) * Math.PI * 2 + rand() * 0.5;
    const dist = isMain ? 0 : 0.24 + rand() * 0.15;
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;
    const squashY = variant === 2 ? 0.36 : 0.6 + rand() * 0.18;

    const geo = new THREE.SphereGeometry(r, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      const vx = pos.getX(k);
      const vy = pos.getY(k);
      const vz = pos.getZ(k);
      const n = fbm2D((vx + x) * 5.6 + seed * 0.1, (vz + z) * 5.6, 4);
      const bump = 0.84 + n * 0.38;
      pos.setXYZ(k, vx * bump, Math.max(-0.02, vy * squashY * bump), vz * bump);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    disposables.push(geo);

    const mat =
      variant === 2 && i % 2 === 1
        ? materials.lichenPale
        : i % 2 === 0
        ? materials.mossVelvet
        : materials.mossLight;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 0, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    cushions.push({ x, y: r * squashY * 0.72, z, r });
  }

  // Dense macro sporophyte hair tufts via InstancedMesh
  const tuftGeo = new THREE.ConeGeometry(0.014, variant === 1 ? 0.12 : 0.072, 4);
  tuftGeo.translate(0, variant === 1 ? 0.055 : 0.032, 0);
  disposables.push(tuftGeo);

  const tuftCount = variant === 2 ? 48 : 88;
  const tufts = new THREE.InstancedMesh(tuftGeo, materials.mossTuft, tuftCount);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < tuftCount; i++) {
    const c = cushions[i % cushions.length];
    const ang = rand() * Math.PI * 2;
    const d = Math.pow(rand(), 0.7) * c.r * 0.84;
    const px = c.x + Math.cos(ang) * d;
    const pz = c.z + Math.sin(ang) * d;
    const domeH = Math.sqrt(Math.max(0.01, 1 - (d / c.r) * (d / c.r))) * c.y;

    dummy.position.set(px, domeH * 0.82, pz);
    dummy.rotation.set((rand() - 0.5) * 0.48, rand() * Math.PI, (rand() - 0.5) * 0.48);
    const sc = 0.8 + rand() * 0.6;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    tufts.setMatrixAt(i, dummy.matrix);

    const bright = 0.72 + rand() * 0.44;
    color.setRGB(0.42 * bright, 0.74 * bright, 0.22 * bright);
    tufts.setColorAt(i, color);
  }
  tufts.instanceMatrix.needsUpdate = true;
  if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
  tufts.computeBoundingSphere();
  group.add(tufts);

  return group;
}

function buildStoneAsset(
  variant: number,
  seed: number,
  materials: TerrariumMaterialLibrary,
  disposables: THREE.BufferGeometry[]
): THREE.Group {
  const group = new THREE.Group();
  const rand = mulberry32(seed);
  addContactShadow(group, 0.72, materials, disposables);

  if (variant === 0) {
    // Variant 0: Spiral Moss-Etched Sanctuary Boulder
    const mainGeo = buildDisplacedOrganicRock(0.56, seed, 0.76, 0.24, 3);
    disposables.push(mainGeo);
    const mainRock = new THREE.Mesh(mainGeo, materials.stoneSpiral);
    mainRock.castShadow = true;
    mainRock.receiveShadow = true;
    group.add(mainRock);

    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2 + rand() * 0.6;
      const mGeo = new THREE.SphereGeometry(0.18 + rand() * 0.06, 12, 10);
      mGeo.scale(1.25, 0.52, 1.0);
      disposables.push(mGeo);
      const mMesh = new THREE.Mesh(mGeo, i % 2 === 0 ? materials.mossVelvet : materials.mossLight);
      mMesh.position.set(Math.cos(ang) * 0.38, 0.05, Math.sin(ang) * 0.36);
      mMesh.castShadow = true;
      mMesh.receiveShadow = true;
      group.add(mMesh);
    }

    const subGeo = buildDisplacedOrganicRock(0.22, seed + 17, 0.68, 0.28, 2);
    disposables.push(subGeo);
    const subRock = new THREE.Mesh(subGeo, materials.stoneGranite);
    subRock.position.set(0.46, 0, 0.24);
    subRock.castShadow = true;
    subRock.receiveShadow = true;
    group.add(subRock);
  } else if (variant === 1) {
    // Variant 1: Granite River Boulder with nested crevice moss
    const mainGeo = buildDisplacedOrganicRock(0.6, seed, 0.74, 0.34, 3);
    disposables.push(mainGeo);
    const mainMesh = new THREE.Mesh(mainGeo, materials.stoneGranite);
    mainMesh.castShadow = true;
    mainMesh.receiveShadow = true;
    group.add(mainMesh);

    const capGeo = buildDisplacedOrganicRock(0.32, seed + 51, 0.44, 0.16, 2);
    disposables.push(capGeo);
    const capMesh = new THREE.Mesh(capGeo, materials.mossVelvet);
    capMesh.position.set(-0.1, 0.44, 0.06);
    capMesh.castShadow = true;
    capMesh.receiveShadow = true;
    group.add(capMesh);

    for (let i = 0; i < 2; i++) {
      const rGeo = buildDisplacedOrganicRock(0.24 + i * 0.05, seed + 99 + i * 13, 0.65, 0.3, 2);
      disposables.push(rGeo);
      const rMesh = new THREE.Mesh(rGeo, materials.stoneGranite);
      rMesh.position.set(i === 0 ? 0.46 : -0.44, 0, i === 0 ? 0.2 : -0.26);
      rMesh.castShadow = true;
      rMesh.receiveShadow = true;
      group.add(rMesh);
    }
  } else {
    // Variant 2: Layered Slate Cairn with clinging moss ledges
    let curY = 0;
    const radii = [0.56, 0.4, 0.24];
    for (let i = 0; i < 3; i++) {
      const slabGeo = buildDisplacedOrganicRock(radii[i], seed + i * 29, 0.32, 0.42, 3);
      disposables.push(slabGeo);
      const slab = new THREE.Mesh(slabGeo, materials.stoneSlate);
      slab.position.set((rand() - 0.5) * 0.1, curY, (rand() - 0.5) * 0.1);
      slab.rotation.set((rand() - 0.5) * 0.12, rand() * Math.PI, (rand() - 0.5) * 0.12);
      slab.castShadow = true;
      slab.receiveShadow = true;
      group.add(slab);

      if (i < 2) {
        const mossWedgeGeo = new THREE.SphereGeometry(radii[i] * 0.46, 12, 9);
        mossWedgeGeo.scale(1.15, 0.36, 1.0);
        disposables.push(mossWedgeGeo);
        const wedge = new THREE.Mesh(mossWedgeGeo, materials.mossLight);
        wedge.position.set(0.1, curY + radii[i] * 0.22, 0.08);
        group.add(wedge);
      }

      curY += radii[i] * 0.46;
    }
  }

  return group;
}

function buildDriftwoodAsset(
  variant: number,
  seed: number,
  materials: TerrariumMaterialLibrary,
  disposables: THREE.BufferGeometry[]
): THREE.Group {
  const group = new THREE.Group();
  const rand = mulberry32(seed);
  addContactShadow(group, 0.88, materials, disposables);

  if (variant === 0) {
    // Variant 0: Hollow Mossy Fallen Log with Beetles & Epiphyte Fern
    const logCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.84, 0.18, 0.22),
      new THREE.Vector3(-0.26, 0.24, 0.07),
      new THREE.Vector3(0.32, 0.32, -0.08),
      new THREE.Vector3(0.92, 0.48, -0.24),
    ]);

    const outerGeo = new THREE.TubeGeometry(logCurve, 28, 0.23, 16, false);
    const pos = outerGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const gnarl = (noise3D(vx * 4.2, vy * 4.2, vz * 4.2) - 0.5) * 0.085;
      pos.setXYZ(i, vx + gnarl, vy + gnarl * 0.6, vz + gnarl);
    }
    pos.needsUpdate = true;
    outerGeo.computeVertexNormals();
    disposables.push(outerGeo);
    const outerLog = new THREE.Mesh(outerGeo, materials.driftwoodBark);
    outerLog.castShadow = true;
    outerLog.receiveShadow = true;
    group.add(outerLog);

    const innerGeo = new THREE.TubeGeometry(logCurve, 22, 0.18, 14, false);
    disposables.push(innerGeo);
    const innerLog = new THREE.Mesh(innerGeo, materials.driftwoodHollowInner);
    group.add(innerLog);

    const limbCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.08, 0.29, -0.03),
      new THREE.Vector3(0.36, 0.52, 0.32),
      new THREE.Vector3(0.6, 0.58, 0.5),
    ]);
    const limbGeo = new THREE.TubeGeometry(limbCurve, 14, 0.088, 10, false);
    disposables.push(limbGeo);
    const limbMesh = new THREE.Mesh(limbGeo, materials.driftwoodBark);
    limbMesh.castShadow = true;
    limbMesh.receiveShadow = true;
    group.add(limbMesh);

    for (let m = 0; m < 8; m++) {
      const u = 0.08 + (m / 7) * 0.84;
      const pt = logCurve.getPointAt(u);
      const padGeo = new THREE.SphereGeometry(0.15 + rand() * 0.05, 12, 9);
      padGeo.scale(1.5, 0.45, 0.95);
      disposables.push(padGeo);
      const mat = m % 3 === 1 ? materials.lichenPale : m % 2 === 0 ? materials.mossVelvet : materials.mossLight;
      const pad = new THREE.Mesh(padGeo, mat);
      pad.position.set(pt.x, pt.y + 0.16, pt.z);
      pad.rotation.y = rand() * Math.PI;
      pad.castShadow = true;
      pad.receiveShadow = true;
      group.add(pad);
    }

    // Small epiphytic fern fronds sprouting directly from the mossy log ridge
    const epFrondGeo = createArchedFrondRibbonGeometry(0.38, 0.14, 0.18, 0.08);
    disposables.push(epFrondGeo);
    const epAnchor = logCurve.getPointAt(0.45);
    for (let e = 0; e < 3; e++) {
      const ep = new THREE.Mesh(epFrondGeo, materials.fernFrondSheet);
      ep.position.set(epAnchor.x, epAnchor.y + 0.18, epAnchor.z);
      ep.rotation.y = (e / 3) * Math.PI * 2 + 0.3;
      ep.rotation.x = -0.25;
      ep.castShadow = true;
      group.add(ep);
    }

    const scarab = buildBeetle('emerald', materials, disposables);
    const ptA = logCurve.getPointAt(0.28);
    scarab.position.set(ptA.x, ptA.y + 0.22, ptA.z + 0.05);
    scarab.rotation.set(-0.2, 0.7, 0.1);
    scarab.scale.setScalar(1.2);
    group.add(scarab);

    const longhorn = buildBeetle('amber', materials, disposables);
    const ptB = logCurve.getPointAt(0.72);
    longhorn.position.set(ptB.x, ptB.y + 0.2, ptB.z - 0.05);
    longhorn.rotation.set(0.15, -1.1, -0.15);
    longhorn.scale.setScalar(1.2);
    group.add(longhorn);
  } else if (variant === 1) {
    // Variant 1: Gnarled Rainforest Root Arch
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.76, 0.0, 0.16),
      new THREE.Vector3(-0.28, 0.56, 0.06),
      new THREE.Vector3(0.24, 0.65, -0.08),
      new THREE.Vector3(0.72, 0.0, -0.18),
    ]);
    const archGeo = new THREE.TubeGeometry(archCurve, 26, 0.125, 12, false);
    disposables.push(archGeo);
    const archMesh = new THREE.Mesh(archGeo, materials.driftwoodBark);
    archMesh.castShadow = true;
    archMesh.receiveShadow = true;
    group.add(archMesh);

    const spurCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.1, 0.58, 0.0),
      new THREE.Vector3(0.16, 0.34, 0.38),
      new THREE.Vector3(0.38, 0.0, 0.56),
    ]);
    const spurGeo = new THREE.TubeGeometry(spurCurve, 16, 0.072, 10, false);
    disposables.push(spurGeo);
    const spurMesh = new THREE.Mesh(spurGeo, materials.driftwoodBark);
    spurMesh.castShadow = true;
    group.add(spurMesh);

    for (let m = 0; m < 5; m++) {
      const pt = archCurve.getPointAt(0.2 + m * 0.15);
      const mGeo = new THREE.SphereGeometry(0.11, 10, 8);
      mGeo.scale(1.35, 0.45, 0.9);
      disposables.push(mGeo);
      const mMesh = new THREE.Mesh(mGeo, m % 2 === 0 ? materials.mossVelvet : materials.mossLight);
      mMesh.position.set(pt.x, pt.y + 0.1, pt.z);
      mMesh.castShadow = true;
      group.add(mMesh);
    }
  } else {
    // Variant 2: Sweeping Moss-Clad Branch
    const mainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.64, 0.05, 0.28),
      new THREE.Vector3(-0.16, 0.32, 0.06),
      new THREE.Vector3(0.38, 0.74, -0.18),
      new THREE.Vector3(0.72, 1.12, -0.28),
    ]);
    const mainGeo = new THREE.TubeGeometry(mainCurve, 24, 0.1, 11, false);
    disposables.push(mainGeo);
    const mainMesh = new THREE.Mesh(mainGeo, materials.driftwoodBark);
    mainMesh.castShadow = true;
    mainMesh.receiveShadow = true;
    group.add(mainMesh);

    const twigCurves = [
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.08, 0.52, -0.05),
        new THREE.Vector3(-0.22, 0.82, -0.34),
        new THREE.Vector3(-0.38, 1.02, -0.44),
      ]),
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.34, 0.72, -0.16),
        new THREE.Vector3(0.62, 0.9, 0.16),
      ]),
    ];
    twigCurves.forEach((tc, idx) => {
      const tg = new THREE.TubeGeometry(tc, 14, 0.046 - idx * 0.01, 8, false);
      disposables.push(tg);
      const tm = new THREE.Mesh(tg, materials.driftwoodBark);
      tm.castShadow = true;
      group.add(tm);
    });

    for (let i = 0; i < 4; i++) {
      const pt = mainCurve.getPointAt(0.16 + i * 0.22);
      const mGeo = new THREE.SphereGeometry(0.095, 10, 8);
      mGeo.scale(1.25, 0.55, 1.0);
      disposables.push(mGeo);
      const mm = new THREE.Mesh(mGeo, i === 2 ? materials.lichenPale : materials.mossVelvet);
      mm.position.set(pt.x, pt.y + 0.065, pt.z);
      group.add(mm);
    }
  }

  return group;
}

export function buildBeetle(
  kind: 'emerald' | 'amber',
  materials: TerrariumMaterialLibrary,
  disposables: THREE.BufferGeometry[]
): THREE.Group {
  const beetle = new THREE.Group();
  const bodyMat = kind === 'emerald' ? materials.iridescentBeetle : materials.amberBeetle;

  const elytraGeo = new THREE.SphereGeometry(0.042, 14, 12);
  elytraGeo.scale(kind === 'emerald' ? 0.86 : 0.66, 0.56, kind === 'emerald' ? 1.38 : 1.72);
  disposables.push(elytraGeo);
  const elytra = new THREE.Mesh(elytraGeo, bodyMat);
  elytra.position.set(0, 0.025, -0.014);
  elytra.castShadow = true;
  beetle.add(elytra);

  const thoraxGeo = new THREE.SphereGeometry(0.028, 12, 10);
  thoraxGeo.scale(0.95, 0.7, 0.9);
  disposables.push(thoraxGeo);
  const thorax = new THREE.Mesh(thoraxGeo, bodyMat);
  thorax.position.set(0, 0.025, 0.042);
  beetle.add(thorax);

  const headGeo = new THREE.SphereGeometry(0.017, 10, 8);
  disposables.push(headGeo);
  const head = new THREE.Mesh(headGeo, materials.beetleLeg);
  head.position.set(0, 0.024, 0.064);
  beetle.add(head);

  for (const side of [-1, 1]) {
    for (let legIdx = 0; legIdx < 3; legIdx++) {
      const zOff = 0.028 - legIdx * 0.028;
      const legCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.018, 0.018, zOff),
        new THREE.Vector3(side * 0.044, 0.028, zOff + (legIdx === 0 ? 0.014 : -0.012)),
        new THREE.Vector3(side * 0.054, 0.002, zOff + (legIdx === 0 ? 0.025 : -0.024)),
      ]);
      const legGeo = new THREE.TubeGeometry(legCurve, 6, 0.0036, 5, false);
      disposables.push(legGeo);
      const leg = new THREE.Mesh(legGeo, materials.beetleLeg);
      beetle.add(leg);
    }

    const antReach = kind === 'amber' ? 0.11 : 0.045;
    const antCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.007, 0.028, 0.072),
      new THREE.Vector3(side * 0.032, 0.048, 0.072 + antReach * 0.55),
      new THREE.Vector3(side * (kind === 'amber' ? 0.072 : 0.036), 0.038, 0.072 + antReach * 0.15),
    ]);
    const antGeo = new THREE.TubeGeometry(antCurve, 8, 0.0025, 4, false);
    disposables.push(antGeo);
    const ant = new THREE.Mesh(antGeo, materials.beetleLeg);
    beetle.add(ant);
  }

  return beetle;
}

function buildOrchidAsset(
  variant: number,
  seed: number,
  materials: TerrariumMaterialLibrary,
  disposables: THREE.BufferGeometry[]
): THREE.Group {
  const group = new THREE.Group();
  const rand = mulberry32(seed);
  addContactShadow(group, 0.46, materials, disposables);

  if (variant === 0) {
    // Variant 0: Rain-kissed Cattleya Rainforest Orchid
    const leafGeo = createCurvedBladeGeometry(0.42, 0.14, 0.055);
    disposables.push(leafGeo);
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2 + rand() * 0.4;
      const leaf = new THREE.Mesh(leafGeo, materials.fernFrond);
      leaf.position.y = 0.035;
      leaf.rotation.set(-0.36 - rand() * 0.22, ang, 0);
      leaf.castShadow = true;
      group.add(leaf);
    }

    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.02, 0),
      new THREE.Vector3(0.05, 0.36, 0.03),
      new THREE.Vector3(0.18, 0.68, 0.08),
      new THREE.Vector3(0.3, 0.78, 0.11),
    ]);
    const stemGeo = new THREE.TubeGeometry(stemCurve, 16, 0.014, 7, false);
    disposables.push(stemGeo);
    const stem = new THREE.Mesh(stemGeo, materials.fernStem);
    stem.castShadow = true;
    group.add(stem);

    const petalGeo = new THREE.SphereGeometry(0.085, 12, 10);
    petalGeo.scale(0.88, 0.22, 1.5);
    petalGeo.translate(0, 0, 0.09);
    disposables.push(petalGeo);

    const lipGeo = new THREE.ConeGeometry(0.062, 0.115, 12, 1, true);
    lipGeo.rotateX(Math.PI / 2);
    lipGeo.translate(0, -0.02, 0.065);
    disposables.push(lipGeo);

    const dewGeo = new THREE.SphereGeometry(0.008, 6, 6);
    disposables.push(dewGeo);

    [0.54, 0.76, 0.96].forEach((u, bIdx) => {
      const pt = stemCurve.getPointAt(u);
      const bloom = new THREE.Group();
      bloom.position.copy(pt);
      bloom.rotation.set(0.24, (bIdx - 1) * 0.68, 0);
      bloom.scale.setScalar(1.08 - bIdx * 0.11);

      const petalMat = bIdx % 2 === 0 ? materials.orchidCoral : materials.orchidAmber;
      for (let p = 0; p < 5; p++) {
        const pMesh = new THREE.Mesh(petalGeo, petalMat);
        pMesh.rotation.z = (p / 5) * Math.PI * 2;
        pMesh.rotation.x = -0.22;
        pMesh.castShadow = true;
        bloom.add(pMesh);

        // Sparkling raindrop bead on petal tip
        const dew = new THREE.Mesh(dewGeo, materials.glassRim);
        dew.position.set(Math.sin((p / 5) * Math.PI * 2) * 0.06, Math.cos((p / 5) * Math.PI * 2) * 0.06, 0.12);
        bloom.add(dew);
      }
      const lip = new THREE.Mesh(lipGeo, bIdx % 2 === 0 ? materials.orchidAmber : materials.orchidCoral);
      bloom.add(lip);

      group.add(bloom);
    });
  } else if (variant === 1) {
    // Variant 1: Floating Rainforest Water Lily
    const padGeo = new THREE.CircleGeometry(0.42, 32, 0.22, Math.PI * 2 - 0.44);
    padGeo.rotateX(-Math.PI / 2);
    disposables.push(padGeo);
    const pad = new THREE.Mesh(padGeo, materials.lilyPad);
    pad.position.y = 0.015;
    pad.receiveShadow = true;
    group.add(pad);

    const petalGeo = new THREE.SphereGeometry(0.068, 10, 10);
    petalGeo.scale(0.58, 0.24, 1.55);
    petalGeo.translate(0, 0, 0.082);
    disposables.push(petalGeo);

    const rings = [
      { count: 9, tilt: -0.24, y: 0.032, scale: 1.08 },
      { count: 8, tilt: -0.56, y: 0.045, scale: 0.88 },
      { count: 6, tilt: -0.92, y: 0.058, scale: 0.66 },
    ];
    rings.forEach((ring, rIdx) => {
      for (let i = 0; i < ring.count; i++) {
        const ang = (i / ring.count) * Math.PI * 2 + rIdx * 0.38;
        const pMesh = new THREE.Mesh(petalGeo, materials.waterLilyPetal);
        pMesh.position.set(0, ring.y, 0);
        pMesh.rotation.order = 'YXZ';
        pMesh.rotation.y = ang;
        pMesh.rotation.x = ring.tilt;
        pMesh.scale.setScalar(ring.scale);
        pMesh.castShadow = true;
        group.add(pMesh);
      }
    });

    const centerGeo = new THREE.SphereGeometry(0.052, 14, 10);
    centerGeo.scale(1, 0.75, 1);
    disposables.push(centerGeo);
    const center = new THREE.Mesh(centerGeo, materials.waterLilyCenter);
    center.position.y = 0.072;
    group.add(center);
  } else {
    // Variant 2: Glossy Rain Bromeliad Rosette
    const leafGeo = createCurvedBladeGeometry(0.46, 0.125, 0.065);
    disposables.push(leafGeo);
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + rand() * 0.2;
      const tier = i % 2;
      const leaf = new THREE.Mesh(leafGeo, materials.fernFrond);
      leaf.position.y = 0.025;
      leaf.rotation.order = 'YXZ';
      leaf.rotation.y = ang;
      leaf.rotation.x = tier === 0 ? -0.35 : -0.68;
      leaf.scale.setScalar(tier === 0 ? 1.08 : 0.82);
      leaf.castShadow = true;
      group.add(leaf);
    }

    const bractGeo = new THREE.SphereGeometry(0.056, 10, 10);
    bractGeo.scale(0.65, 1.9, 0.55);
    disposables.push(bractGeo);
    for (let i = 0; i < 6; i++) {
      const bract = new THREE.Mesh(bractGeo, materials.bromeliadBract);
      const ang = (i / 6) * Math.PI * 2;
      bract.position.set(Math.cos(ang) * 0.03, 0.22 + (i % 2) * 0.04, Math.sin(ang) * 0.03);
      bract.rotation.set(Math.sin(ang) * 0.25, ang, -Math.cos(ang) * 0.25);
      bract.castShadow = true;
      group.add(bract);
    }
  }

  return group;
}

export function buildTerrariumAsset(
  category: ItemCategory,
  variant: number,
  seed: number,
  materials: TerrariumMaterialLibrary
): BuiltAsset {
  const disposables: THREE.BufferGeometry[] = [];
  let group: THREE.Group;

  switch (category) {
    case 'fern':
      group = buildFernAsset(variant, seed, materials, disposables);
      break;
    case 'moss':
      group = buildMossAsset(variant, seed, materials, disposables);
      break;
    case 'orchid':
      group = buildOrchidAsset(variant, seed, materials, disposables);
      break;
    case 'stone':
      group = buildStoneAsset(variant, seed, materials, disposables);
      break;
    case 'driftwood':
      group = buildDriftwoodAsset(variant, seed, materials, disposables);
      break;
  }

  const box = new THREE.Box3().setFromObject(group);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const proxyGeo = new THREE.BoxGeometry(
    Math.max(0.55, size.x * 0.95),
    Math.max(0.45, size.y * 1.05),
    Math.max(0.55, size.z * 0.95)
  );
  disposables.push(proxyGeo);
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const proxyMesh = new THREE.Mesh(proxyGeo, proxyMat);
  proxyMesh.position.copy(center);
  proxyMesh.layers.set(1);
  group.add(proxyMesh);

  return {
    group,
    proxyMesh,
    dispose: () => {
      disposables.forEach((g) => g.dispose());
      proxyMat.dispose();
    },
  };
}
