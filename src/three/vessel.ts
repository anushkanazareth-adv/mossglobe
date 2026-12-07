import * as THREE from 'three';
import { VesselStyle } from '../types/terrarium';
import { TerrariumMaterialLibrary } from './materials';
import {
  groundHeightAt,
  mulberry32,
  noise3D,
  POND_CENTER_X,
  POND_CENTER_Z,
  POND_WATER_Y,
  TERRARIUM_RADIUS,
} from './mathNoise';

export interface TerrariumVesselResult {
  root: THREE.Group;
  soilMesh: THREE.Mesh;
  setVesselStyle: (style: VesselStyle) => void;
  dispose: () => void;
}

export function createTerrariumVessel(materials: TerrariumMaterialLibrary): TerrariumVesselResult {
  const root = new THREE.Group();
  const disposables: THREE.BufferGeometry[] = [];
  const rand = mulberry32(8192);

  // 1. Soft Radial Contact Shadow + Substantial Turned Walnut/Slate Pedestal Plinth
  const shadowGeo = new THREE.PlaneGeometry(12.8, 12.8);
  shadowGeo.rotateX(-Math.PI / 2);
  disposables.push(shadowGeo);
  const shadowMesh = new THREE.Mesh(shadowGeo, materials.contactShadow);
  shadowMesh.position.y = -0.62;
  shadowMesh.renderOrder = 1;
  root.add(shadowMesh);

  const plinthPoints = [
    new THREE.Vector2(0, -0.62),
    new THREE.Vector2(4.65, -0.62),
    new THREE.Vector2(4.74, -0.52),
    new THREE.Vector2(4.66, -0.26),
    new THREE.Vector2(4.36, -0.08),
    new THREE.Vector2(4.28, 0.0),
    new THREE.Vector2(0, 0.0),
  ];
  const plinthGeo = new THREE.LatheGeometry(plinthPoints, 72);
  disposables.push(plinthGeo);
  const plinthMesh = new THREE.Mesh(plinthGeo, materials.walnutPlinth);
  plinthMesh.castShadow = true;
  plinthMesh.receiveShadow = true;
  root.add(plinthMesh);

  const brassCollarGeo = new THREE.TorusGeometry(4.19, 0.068, 16, 84);
  brassCollarGeo.rotateX(Math.PI / 2);
  disposables.push(brassCollarGeo);
  const brassCollar = new THREE.Mesh(brassCollarGeo, materials.brass);
  brassCollar.position.y = 0.02;
  brassCollar.castShadow = true;
  root.add(brassCollar);

  // 2. Deep Voluminous Substrate Cross-Section (Visible through glass lower wall)
  const pebbleGeo = new THREE.IcosahedronGeometry(0.16, 1);
  pebbleGeo.scale(1.25, 0.72, 1.0);
  disposables.push(pebbleGeo);

  const pebbleCount = 190;
  const pebblesInst = new THREE.InstancedMesh(pebbleGeo, materials.pebble, pebbleCount);
  const dummy = new THREE.Object3D();
  const pebbleColor = new THREE.Color();

  for (let i = 0; i < pebbleCount; i++) {
    const isRim = i < 140;
    const angle = isRim ? (i / 140) * Math.PI * 2 + rand() * 0.06 : rand() * Math.PI * 2;
    const radius = isRim
      ? TERRARIUM_RADIUS - 0.16 - rand() * 0.22
      : rand() * (TERRARIUM_RADIUS - 0.6);
    const y = 0.06 + rand() * 0.16;

    dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    const s = 0.75 + rand() * 0.72;
    dummy.scale.set(s, s * (0.68 + rand() * 0.35), s);
    dummy.updateMatrix();
    pebblesInst.setMatrixAt(i, dummy.matrix);

    const tone = 0.38 + rand() * 0.42;
    pebbleColor.setRGB(tone * 0.92, tone * 0.96, tone * 0.98);
    pebblesInst.setColorAt(i, pebbleColor);
  }
  pebblesInst.instanceMatrix.needsUpdate = true;
  if (pebblesInst.instanceColor) pebblesInst.instanceColor.needsUpdate = true;
  pebblesInst.computeBoundingSphere();
  pebblesInst.receiveShadow = true;
  root.add(pebblesInst);

  // Thick activated charcoal & dark earth horizon
  const charcoalGeo = new THREE.CylinderGeometry(
    TERRARIUM_RADIUS - 0.05,
    TERRARIUM_RADIUS - 0.04,
    0.18,
    72
  );
  disposables.push(charcoalGeo);
  const charcoalMesh = new THREE.Mesh(charcoalGeo, materials.charcoalBand);
  charcoalMesh.position.y = 0.26;
  charcoalMesh.receiveShadow = true;
  root.add(charcoalMesh);

  // 3. Sculpted Deep Forest Floor Soil & Pond Basin (High-Res Radial Grid)
  const radialSegs = 60;
  const angularSegs = 84;
  const customSoilGeo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  positions.push(0, groundHeightAt(0, 0), 0);
  uvs.push(0.5, 0.5);

  const maxR = TERRARIUM_RADIUS - 0.055;
  for (let ir = 1; ir <= radialSegs; ir++) {
    const r = (ir / radialSegs) * maxR;
    for (let ia = 0; ia <= angularSegs; ia++) {
      const theta = (ia / angularSegs) * Math.PI * 2;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;
      const y = groundHeightAt(x, z);
      positions.push(x, y, z);
      uvs.push(0.5 + x / (maxR * 2), 0.5 + z / (maxR * 2));
    }
  }

  const skirtTopStart = 1 + (radialSegs - 1) * (angularSegs + 1);
  const skirtBottomStart = positions.length / 3;
  for (let ia = 0; ia <= angularSegs; ia++) {
    const theta = (ia / angularSegs) * Math.PI * 2;
    const x = Math.cos(theta) * maxR;
    const z = Math.sin(theta) * maxR;
    positions.push(x, 0.3, z);
    uvs.push(ia / angularSegs, 0);
  }

  for (let ia = 0; ia < angularSegs; ia++) {
    indices.push(0, 1 + ia + 1, 1 + ia);
  }

  const ringStride = angularSegs + 1;
  for (let ir = 1; ir < radialSegs; ir++) {
    const r0 = 1 + (ir - 1) * ringStride;
    const r1 = 1 + ir * ringStride;
    for (let ia = 0; ia < angularSegs; ia++) {
      const a = r0 + ia;
      const b = r0 + ia + 1;
      const c = r1 + ia;
      const d = r1 + ia + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  for (let ia = 0; ia < angularSegs; ia++) {
    const t0 = skirtTopStart + ia;
    const t1 = skirtTopStart + ia + 1;
    const b0 = skirtBottomStart + ia;
    const b1 = skirtBottomStart + ia + 1;
    indices.push(t0, t1, b1);
    indices.push(t0, b1, b0);
  }

  customSoilGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  customSoilGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  customSoilGeo.setIndex(indices);
  customSoilGeo.computeVertexNormals();
  disposables.push(customSoilGeo);

  const soilMesh = new THREE.Mesh(customSoilGeo, materials.soilFloor);
  soilMesh.receiveShadow = true;
  soilMesh.castShadow = false;
  soilMesh.name = 'terrarium-soil';
  root.add(soilMesh);

  // 4. Dense Natural Mossy Cobblestone & Cushion Floor Carpet (inspired directly by image_219586e4.png)
  // Irregular eroded floor rock geometry
  const floorRockGeo = new THREE.IcosahedronGeometry(0.24, 2);
  const frPos = floorRockGeo.attributes.position;
  for (let i = 0; i < frPos.count; i++) {
    const vx = frPos.getX(i);
    const vy = frPos.getY(i);
    const vz = frPos.getZ(i);
    const n = noise3D(vx * 4.5 + 1.2, vy * 4.5 + 2.3, vz * 4.5 + 3.4);
    const d = 0.78 + n * 0.42;
    frPos.setXYZ(i, vx * d, vy * d * 0.56, vz * d);
  }
  frPos.needsUpdate = true;
  floorRockGeo.computeVertexNormals();
  disposables.push(floorRockGeo);

  const floorMossGeo = new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const fmPos = floorMossGeo.attributes.position;
  for (let i = 0; i < fmPos.count; i++) {
    const vx = fmPos.getX(i);
    const vy = fmPos.getY(i);
    const vz = fmPos.getZ(i);
    const n = noise3D(vx * 6.0, vy * 6.0, vz * 6.0);
    fmPos.setXYZ(i, vx * (0.88 + n * 0.28), vy * (0.48 + n * 0.22), vz * (0.88 + n * 0.28));
  }
  fmPos.needsUpdate = true;
  floorMossGeo.computeVertexNormals();
  disposables.push(floorMossGeo);

  const rockCarpetCount = 34;
  const rockCarpet = new THREE.InstancedMesh(floorRockGeo, materials.stoneGranite, rockCarpetCount);
  const mossCarpet = new THREE.InstancedMesh(floorMossGeo, materials.mossVelvet, rockCarpetCount);
  const carpetColor = new THREE.Color();
  let placedCarpet = 0;

  for (let attempt = 0; attempt < 420 && placedCarpet < rockCarpetCount; attempt++) {
    const ang = rand() * Math.PI * 2;
    const rad = 0.55 + Math.sqrt(rand()) * (TERRARIUM_RADIUS - 0.65);
    const cx = Math.cos(ang) * rad;
    const cz = Math.sin(ang) * rad;
    const gy = groundHeightAt(cx, cz);

    // Keep open pool interior clear and leave wide central soil/moss floor open for user decoration
    if (gy < POND_WATER_Y - 0.01) continue;
    const distToPond = Math.hypot(cx - POND_CENTER_X, cz - POND_CENTER_Z);
    const nearRimOrShore = rad > TERRARIUM_RADIUS - 1.25 || (distToPond > 1.15 && distToPond < 1.85);
    if (!nearRimOrShore) continue;

    const sc = 0.58 + rand() * 0.85;
    const rotY = rand() * Math.PI * 2;
    dummy.position.set(cx, gy - 0.02, cz);
    dummy.rotation.set((rand() - 0.5) * 0.3, rotY, (rand() - 0.5) * 0.3);
    dummy.scale.set(sc, sc * (0.72 + rand() * 0.4), sc * (0.85 + rand() * 0.25));
    dummy.updateMatrix();
    rockCarpet.setMatrixAt(placedCarpet, dummy.matrix);

    // Cushion moss perched slightly offset atop each shoreline/rim rock
    dummy.position.set(cx + (rand() - 0.5) * 0.05, gy + 0.04 * sc, cz + (rand() - 0.5) * 0.05);
    dummy.scale.set(sc * 0.92, sc * (0.75 + rand() * 0.35), sc * 0.92);
    dummy.updateMatrix();
    mossCarpet.setMatrixAt(placedCarpet, dummy.matrix);

    const shade = 0.72 + rand() * 0.38;
    carpetColor.setRGB(shade * 0.85, shade, shade * 0.78);
    mossCarpet.setColorAt(placedCarpet, carpetColor);
    placedCarpet++;
  }
  rockCarpet.count = placedCarpet;
  mossCarpet.count = placedCarpet;
  rockCarpet.instanceMatrix.needsUpdate = true;
  mossCarpet.instanceMatrix.needsUpdate = true;
  if (mossCarpet.instanceColor) mossCarpet.instanceColor.needsUpdate = true;
  rockCarpet.castShadow = true;
  rockCarpet.receiveShadow = true;
  mossCarpet.castShadow = true;
  mossCarpet.receiveShadow = true;
  rockCarpet.computeBoundingSphere();
  mossCarpet.computeBoundingSphere();
  root.add(rockCarpet);
  root.add(mossCarpet);

  // Micro-fern & moss grass blades scattered densely across the floor (320 instanced blades)
  const sprigGeo = new THREE.ConeGeometry(0.018, 0.14, 4);
  sprigGeo.translate(0, 0.07, 0);
  disposables.push(sprigGeo);
  const sprigCount = 340;
  const sprigs = new THREE.InstancedMesh(sprigGeo, materials.mossTuft, sprigCount);
  let placedSprig = 0;
  for (let attempt = 0; attempt < 700 && placedSprig < sprigCount; attempt++) {
    const ang = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * (TERRARIUM_RADIUS - 0.45);
    const sx = Math.cos(ang) * rad;
    const sz = Math.sin(ang) * rad;
    const sy = groundHeightAt(sx, sz);
    if (sy < POND_WATER_Y + 0.01) continue;

    dummy.position.set(sx, sy, sz);
    dummy.rotation.set((rand() - 0.5) * 0.5, rand() * Math.PI * 2, (rand() - 0.5) * 0.5);
    const sc = 0.75 + rand() * 0.85;
    dummy.scale.set(sc, sc * (0.8 + rand() * 0.6), sc);
    dummy.updateMatrix();
    sprigs.setMatrixAt(placedSprig, dummy.matrix);
    carpetColor.setHSL(0.24 + rand() * 0.06, 0.52, 0.34 + rand() * 0.22);
    sprigs.setColorAt(placedSprig, carpetColor);
    placedSprig++;
  }
  sprigs.count = placedSprig;
  sprigs.instanceMatrix.needsUpdate = true;
  if (sprigs.instanceColor) sprigs.instanceColor.needsUpdate = true;
  sprigs.computeBoundingSphere();
  root.add(sprigs);

  // 5. Reflective Dark Rainforest Pool, Duckweed & Wet Lily Pads
  const pondGeo = new THREE.CircleGeometry(1.72, 52);
  pondGeo.rotateX(-Math.PI / 2);
  pondGeo.scale(1.0, 1.0, 0.82);
  disposables.push(pondGeo);
  const pondMesh = new THREE.Mesh(pondGeo, materials.pondWater);
  pondMesh.position.set(POND_CENTER_X, POND_WATER_Y, POND_CENTER_Z);
  pondMesh.receiveShadow = true;
  pondMesh.renderOrder = 3;
  root.add(pondMesh);

  const duckGeo = new THREE.CircleGeometry(0.028, 6);
  duckGeo.rotateX(-Math.PI / 2);
  disposables.push(duckGeo);
  const duckCount = 160;
  const duckInst = new THREE.InstancedMesh(duckGeo, materials.duckweed, duckCount);
  const duckColor = new THREE.Color();
  let placedDuck = 0;
  for (let attempt = 0; attempt < 480 && placedDuck < duckCount; attempt++) {
    const ang = rand() * Math.PI * 2;
    const rad = 0.25 + rand() * 1.15;
    const px = POND_CENTER_X + Math.cos(ang) * rad;
    const pz = POND_CENTER_Z + Math.sin(ang) * rad * 0.8;
    if (groundHeightAt(px, pz) < POND_WATER_Y - 0.02) {
      dummy.position.set(px, POND_WATER_Y + 0.005, pz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      const sc = 0.6 + rand() * 1.1;
      dummy.scale.set(sc, 1, sc * 0.85);
      dummy.updateMatrix();
      duckInst.setMatrixAt(placedDuck, dummy.matrix);
      duckColor.setHSL(0.26 + rand() * 0.06, 0.48, 0.4 + rand() * 0.18);
      duckInst.setColorAt(placedDuck, duckColor);
      placedDuck++;
    }
  }
  duckInst.count = placedDuck;
  duckInst.instanceMatrix.needsUpdate = true;
  if (duckInst.instanceColor) duckInst.instanceColor.needsUpdate = true;
  duckInst.computeBoundingSphere();
  root.add(duckInst);

  const padGeo = new THREE.CircleGeometry(0.32, 26, 0.22, Math.PI * 2 - 0.44);
  padGeo.rotateX(-Math.PI / 2);
  disposables.push(padGeo);
  [
    { x: POND_CENTER_X - 0.52, z: POND_CENTER_Z + 0.22, r: 0.95, rot: 0.6 },
    { x: POND_CENTER_X + 0.56, z: POND_CENTER_Z - 0.16, r: 0.78, rot: -1.3 },
    { x: POND_CENTER_X - 0.08, z: POND_CENTER_Z - 0.42, r: 0.68, rot: 2.1 },
  ].forEach((p) => {
    if (groundHeightAt(p.x, p.z) < POND_WATER_Y) {
      const pad = new THREE.Mesh(padGeo, materials.lilyPad);
      pad.position.set(p.x, POND_WATER_Y + 0.008, p.z);
      pad.rotation.y = p.rot;
      pad.scale.setScalar(p.r);
      pad.receiveShadow = true;
      root.add(pad);
    }
  });

  // 6. Moss-Wrapped Overhanging Rainforest Bough & Hanging Epiphytes (inspired by image_219586e4.png & image_4239b938.png)
  const canopyArch = new THREE.Group();
  const mainBoughCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.65, 1.15, -1.95),
    new THREE.Vector3(-1.45, 2.35, -1.55),
    new THREE.Vector3(-0.15, 2.88, -1.05),
    new THREE.Vector3(1.45, 2.65, -0.82),
    new THREE.Vector3(2.45, 1.95, -1.15),
  ]);
  const boughGeo = new THREE.TubeGeometry(mainBoughCurve, 32, 0.17, 12, false);
  const bPos = boughGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const vx = bPos.getX(i);
    const vy = bPos.getY(i);
    const vz = bPos.getZ(i);
    const gn = (noise3D(vx * 3.8, vy * 3.8, vz * 3.8) - 0.5) * 0.08;
    bPos.setXYZ(i, vx + gn, vy + gn * 0.7, vz + gn);
  }
  bPos.needsUpdate = true;
  boughGeo.computeVertexNormals();
  disposables.push(boughGeo);
  const boughMesh = new THREE.Mesh(boughGeo, materials.driftwoodBark);
  boughMesh.castShadow = true;
  boughMesh.receiveShadow = true;
  canopyArch.add(boughMesh);

  // Foreground perch limb extending toward center (where our hero Toco Toucan perches!)
  const perchCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.95, 2.55, -1.35),
    new THREE.Vector3(-0.42, 2.25, -0.62),
    new THREE.Vector3(0.08, 2.12, -0.05),
    new THREE.Vector3(0.55, 2.18, 0.25),
  ]);
  const perchGeo = new THREE.TubeGeometry(perchCurve, 20, 0.085, 10, false);
  disposables.push(perchGeo);
  const perchMesh = new THREE.Mesh(perchGeo, materials.driftwoodBark);
  perchMesh.castShadow = true;
  perchMesh.receiveShadow = true;
  canopyArch.add(perchMesh);

  // Plush moss cushions & hanging vine curtains draped along the bough
  for (let i = 0; i < 14; i++) {
    const u = 0.08 + (i / 13) * 0.84;
    const pt = mainBoughCurve.getPointAt(u);
    const mGeo = new THREE.SphereGeometry(0.18 + rand() * 0.08, 10, 8);
    mGeo.scale(1.45, 0.55, 1.0);
    disposables.push(mGeo);
    const mMesh = new THREE.Mesh(mGeo, i % 2 === 0 ? materials.mossVelvet : materials.mossLight);
    mMesh.position.set(pt.x, pt.y + 0.12, pt.z);
    mMesh.rotation.y = rand() * Math.PI;
    mMesh.castShadow = true;
    canopyArch.add(mMesh);

    // Hanging moss vine strands
    if (i % 2 === 0) {
      const vineLen = 0.45 + rand() * 0.65;
      const vineCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(pt.x, pt.y - 0.08, pt.z),
        new THREE.Vector3(pt.x + (rand() - 0.5) * 0.12, pt.y - vineLen * 0.5, pt.z + (rand() - 0.5) * 0.12),
        new THREE.Vector3(pt.x + (rand() - 0.5) * 0.16, pt.y - vineLen, pt.z + (rand() - 0.5) * 0.16),
      ]);
      const vineGeo = new THREE.TubeGeometry(vineCurve, 10, 0.018, 5, false);
      disposables.push(vineGeo);
      const vineMesh = new THREE.Mesh(vineGeo, materials.mossLight);
      vineMesh.castShadow = true;
      canopyArch.add(vineMesh);
    }
  }

  // Epiphytic palm/bromeliad blade tufts growing out of the mossy canopy bough (like image_219586e4.png)
  const epiphyteGeo = new THREE.PlaneGeometry(0.42, 0.82, 2, 5);
  epiphyteGeo.translate(0, 0.41, 0);
  const epPos = epiphyteGeo.attributes.position;
  for (let i = 0; i < epPos.count; i++) {
    const py = epPos.getY(i);
    const bend = Math.pow(py / 0.82, 1.8) * 0.34;
    epPos.setZ(i, epPos.getZ(i) + bend);
  }
  epPos.needsUpdate = true;
  epiphyteGeo.computeVertexNormals();
  disposables.push(epiphyteGeo);

  [0.24, 0.52, 0.76].forEach((u) => {
    const pt = mainBoughCurve.getPointAt(u);
    for (let k = 0; k < 4; k++) {
      const sheet = new THREE.Mesh(epiphyteGeo, materials.palmFrondSheet);
      sheet.position.set(pt.x, pt.y + 0.08, pt.z);
      sheet.rotation.set(0.55 + rand() * 0.55, (k / 4) * Math.PI * 2 + rand() * 0.5, 0);
      sheet.scale.setScalar(0.85 + rand() * 0.4);
      sheet.castShadow = true;
      canopyArch.add(sheet);
    }
  });

  root.add(canopyArch);

  // 7. Three Selectable Scaled-Up Glass Vessel Styles
  const vesselGroups: Record<VesselStyle, THREE.Group> = {
    wardian: new THREE.Group(),
    cloche: new THREE.Group(),
    dish: new THREE.Group(),
  };

  // --- Style A: Faceted Brass & Glass Wardian Pavilion ---
  {
    const g = vesselGroups.wardian;
    const sides = 8;
    const baseR = TERRARIUM_RADIUS;
    const wallH = 3.25;
    const roofPeakY = 5.45;

    const wallGeo = new THREE.CylinderGeometry(baseR, baseR, wallH, sides, 1, true);
    wallGeo.rotateY(Math.PI / sides);
    disposables.push(wallGeo);
    const wallMesh = new THREE.Mesh(wallGeo, materials.glass);
    wallMesh.position.y = wallH / 2 + 0.02;
    wallMesh.renderOrder = 10;
    g.add(wallMesh);

    const roofGeo = new THREE.ConeGeometry(baseR, roofPeakY - wallH, sides, 1, true);
    roofGeo.rotateY(Math.PI / sides);
    disposables.push(roofGeo);
    const roofMesh = new THREE.Mesh(roofGeo, materials.glass);
    roofMesh.position.y = wallH + (roofPeakY - wallH) / 2 + 0.02;
    roofMesh.renderOrder = 10;
    g.add(roofMesh);

    for (let i = 0; i < sides; i++) {
      const ang = (i / sides) * Math.PI * 2 + Math.PI / sides;
      const cx = Math.cos(ang) * baseR;
      const cz = Math.sin(ang) * baseR;

      const ribCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cx, 0.02, cz),
        new THREE.Vector3(cx, wallH + 0.02, cz),
        new THREE.Vector3(cx * 0.14, roofPeakY - 0.08, cz * 0.14),
      ]);
      const ribGeo = new THREE.TubeGeometry(ribCurve, 12, 0.03, 8, false);
      disposables.push(ribGeo);
      const ribMesh = new THREE.Mesh(ribGeo, materials.brass);
      ribMesh.castShadow = true;
      g.add(ribMesh);
    }

    const eavesGeo = new THREE.TorusGeometry(baseR, 0.034, 10, sides);
    eavesGeo.rotateX(Math.PI / 2);
    eavesGeo.rotateY(Math.PI / sides);
    disposables.push(eavesGeo);
    const eavesMesh = new THREE.Mesh(eavesGeo, materials.brass);
    eavesMesh.position.y = wallH + 0.02;
    eavesMesh.castShadow = true;
    g.add(eavesMesh);

    const crownCapGeo = new THREE.CylinderGeometry(0.56, 0.68, 0.16, sides);
    crownCapGeo.rotateY(Math.PI / sides);
    disposables.push(crownCapGeo);
    const crownCap = new THREE.Mesh(crownCapGeo, materials.brass);
    crownCap.position.y = roofPeakY - 0.1;
    g.add(crownCap);

    const finialRingGeo = new THREE.TorusGeometry(0.2, 0.03, 12, 24);
    disposables.push(finialRingGeo);
    const finialRing = new THREE.Mesh(finialRingGeo, materials.brass);
    finialRing.position.y = roofPeakY + 0.14;
    g.add(finialRing);
  }

  // --- Style B: Blown-Glass Bell Cloche ---
  {
    const g = vesselGroups.cloche;
    const r = TERRARIUM_RADIUS;
    const profile: THREE.Vector2[] = [];
    const wallH = 3.15;
    profile.push(new THREE.Vector2(r, 0.02));
    profile.push(new THREE.Vector2(r, wallH));
    for (let i = 1; i <= 20; i++) {
      const t = (i / 20) * (Math.PI / 2);
      profile.push(new THREE.Vector2(Math.max(0.001, Math.cos(t) * r), wallH + Math.sin(t) * 2.15));
    }
    const domeGeo = new THREE.LatheGeometry(profile, 64);
    disposables.push(domeGeo);
    const domeMesh = new THREE.Mesh(domeGeo, materials.glass);
    domeMesh.renderOrder = 10;
    g.add(domeMesh);

    const knobPoints = [
      new THREE.Vector2(0.0, 5.28),
      new THREE.Vector2(0.24, 5.28),
      new THREE.Vector2(0.14, 5.42),
      new THREE.Vector2(0.3, 5.62),
      new THREE.Vector2(0.24, 5.82),
      new THREE.Vector2(0.0, 5.88),
    ];
    const knobGeo = new THREE.LatheGeometry(knobPoints, 32);
    disposables.push(knobGeo);
    const knobMesh = new THREE.Mesh(knobGeo, materials.glassRim);
    knobMesh.renderOrder = 11;
    g.add(knobMesh);

    const footRimGeo = new THREE.TorusGeometry(r, 0.032, 12, 72);
    footRimGeo.rotateX(Math.PI / 2);
    disposables.push(footRimGeo);
    const footRim = new THREE.Mesh(footRimGeo, materials.brass);
    footRim.position.y = 0.05;
    g.add(footRim);
  }

  // --- Style C: Open Architectural Rim Bowl ---
  {
    const g = vesselGroups.dish;
    const r = TERRARIUM_RADIUS;
    const dishProfile = [
      new THREE.Vector2(r, 0.02),
      new THREE.Vector2(r, 1.55),
      new THREE.Vector2(r + 0.09, 1.72),
      new THREE.Vector2(r + 0.03, 1.76),
    ];
    const dishGeo = new THREE.LatheGeometry(dishProfile, 68);
    disposables.push(dishGeo);
    const dishMesh = new THREE.Mesh(dishGeo, materials.glass);
    dishMesh.renderOrder = 10;
    g.add(dishMesh);

    const rimBandGeo = new THREE.TorusGeometry(r + 0.06, 0.038, 12, 72);
    rimBandGeo.rotateX(Math.PI / 2);
    disposables.push(rimBandGeo);
    const rimBand = new THREE.Mesh(rimBandGeo, materials.brass);
    rimBand.position.y = 1.74;
    g.add(rimBand);
  }

  root.add(vesselGroups.wardian);
  root.add(vesselGroups.cloche);
  root.add(vesselGroups.dish);

  const setVesselStyle = (style: VesselStyle) => {
    vesselGroups.wardian.visible = style === 'wardian';
    vesselGroups.cloche.visible = style === 'cloche';
    vesselGroups.dish.visible = style === 'dish';
  };
  setVesselStyle('dish');

  return {
    root,
    soilMesh,
    setVesselStyle,
    dispose: () => {
      disposables.forEach((g) => g.dispose());
    },
  };
}
