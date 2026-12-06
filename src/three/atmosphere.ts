import * as THREE from 'three';
import { AtmosphereSettings } from '../types/terrarium';
import { TerrariumMaterialLibrary } from './materials';
import {
  groundHeightAt,
  mulberry32,
  noise3D,
  POND_CENTER_X,
  POND_CENTER_Z,
  POND_WATER_Y,
  SOIL_PLAYABLE_RADIUS,
} from './mathNoise';
import { ProceduralTextureSet } from './textures';

export interface AtmosphereSystem {
  update: (elapsed: number, dt: number, settings: AtmosphereSettings) => void;
  dispose: () => void;
}

// Pre-allocated scratch helpers (zero GC inside animation loop)
const _sunColor = new THREE.Color();
const _skyTopColor = new THREE.Color();
const _skyBotColor = new THREE.Color();
const _hemiSkyColor = new THREE.Color();
const _hemiGroundColor = new THREE.Color();
const _fogColor = new THREE.Color();
const _sunDir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();

const DAWN_SKY_TOP = new THREE.Color('#1c2d29');
const DAWN_SKY_BOT = new THREE.Color('#40574c');
const MORN_SKY_TOP = new THREE.Color('#253f34');
const MORN_SKY_BOT = new THREE.Color('#516b58');
const NOON_SKY_TOP = new THREE.Color('#284536');
const NOON_SKY_BOT = new THREE.Color('#5a7560');
const GOLD_SKY_TOP = new THREE.Color('#272f24');
const GOLD_SKY_BOT = new THREE.Color('#5a533c');
const DUSK_SKY_TOP = new THREE.Color('#0f1917');
const DUSK_SKY_BOT = new THREE.Color('#1e2d28');

const DAWN_SUN = new THREE.Color('#ffc491');
const NOON_SUN = new THREE.Color('#fff6e0');
const GOLD_SUN = new THREE.Color('#ffbe6b');
const DUSK_SUN = new THREE.Color('#7ca3d6');

export function createAtmosphereSystem(
  scene: THREE.Scene,
  textures: ProceduralTextureSet,
  materials: TerrariumMaterialLibrary,
  isSoftwareGl: boolean
): AtmosphereSystem {
  const disposables: THREE.BufferGeometry[] = [];
  const rand = mulberry32(5512);

  // 1. Seamless Misty Rainforest Clearing Sky Dome + Atmospheric FogExp2
  const skyGeo = new THREE.SphereGeometry(62, 32, 20);
  disposables.push(skyGeo);
  const skyUniforms = {
    uTopColor: { value: new THREE.Color('#253d32') },
    uBottomColor: { value: new THREE.Color('#516b58') },
    uGlowColor: { value: new THREE.Color('#cfe4d5') },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying float vHeight;
      varying vec3 vDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vDir = normalize(worldPos.xyz);
        vHeight = vDir.y;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uBottomColor;
      uniform vec3 uGlowColor;
      varying float vHeight;
      varying vec3 vDir;
      void main() {
        float h = smoothstep(-0.18, 0.72, vHeight);
        vec3 col = mix(uBottomColor, uTopColor, h);
        // Bright misty rainforest clearing glow behind the glass globe (image_219586e4.png)
        float clearing = smoothstep(0.35, -0.85, vDir.z) * smoothstep(0.6, 0.0, abs(vHeight - 0.08));
        col = mix(col, uGlowColor, clearing * 0.42);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  const fog = new THREE.FogExp2('#445c4c', 0.025);
  scene.fog = fog;

  // 2. Photorealistic Layered Misty Rainforest Canopy (Zero low-poly cones/icosahedrons!)
  // Gnarled curved mossy trunks, draped liana vines, and instanced palm & fern sprays
  const canopyGroup = new THREE.Group();
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  // Outer mossy forest floor terrain skirt fading smoothly into the mist
  const floorGeo = new THREE.RingGeometry(4.5, 36, 48, 4);
  floorGeo.rotateX(-Math.PI / 2);
  const flPos = floorGeo.attributes.position;
  for (let i = 0; i < flPos.count; i++) {
    const fx = flPos.getX(i);
    const fz = flPos.getZ(i);
    const n = noise3D(fx * 0.14, 0, fz * 0.14);
    flPos.setY(i, -0.66 + (n - 0.5) * 1.4);
  }
  flPos.needsUpdate = true;
  floorGeo.computeVertexNormals();
  disposables.push(floorGeo);
  const forestFloor = new THREE.Mesh(floorGeo, materials.soilFloor);
  forestFloor.receiveShadow = true;
  canopyGroup.add(forestFloor);

  // Curved organic mossy tree trunks framing the misty rainforest clearing
  const frondAnchors: THREE.Vector3[] = [];
  const trunkCount = 24;
  for (let i = 0; i < trunkCount; i++) {
    // Keep a gentle misty opening toward the front-right camera view while wrapping deeply behind
    const ang = (i / trunkCount) * Math.PI * 2 + (rand() - 0.5) * 0.18;
    const dist = 9.2 + rand() * 14.0;
    const bx = Math.cos(ang) * dist;
    const bz = Math.sin(ang) * dist;
    const h = 9.5 + rand() * 8.5;
    const leanX = (rand() - 0.5) * 2.2 - Math.cos(ang) * 0.8;
    const leanZ = (rand() - 0.5) * 2.2 - Math.sin(ang) * 0.8;

    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bx, -1.2, bz),
      new THREE.Vector3(bx + leanX * 0.35, h * 0.35, bz + leanZ * 0.35),
      new THREE.Vector3(bx + leanX * 0.75, h * 0.7, bz + leanZ * 0.75),
      new THREE.Vector3(bx + leanX, h, bz + leanZ),
    ]);
    const tGeo = new THREE.TubeGeometry(trunkCurve, 14, 0.24 + rand() * 0.22, 9, false);
    disposables.push(tGeo);
    const trunkMesh = new THREE.Mesh(tGeo, materials.canopyBark);
    trunkMesh.receiveShadow = true;
    canopyGroup.add(trunkMesh);

    // Collect upper branch & mid-trunk epiphyte anchor points
    frondAnchors.push(trunkCurve.getPointAt(0.55));
    frondAnchors.push(trunkCurve.getPointAt(0.82));
    frondAnchors.push(trunkCurve.getPointAt(0.98));

    // Hanging rainforest liana vines draped between mid-ground boughs
    if (i % 2 === 0) {
      const pStart = trunkCurve.getPointAt(0.75);
      const lianaCurve = new THREE.CatmullRomCurve3([
        pStart,
        new THREE.Vector3(pStart.x + (rand() - 0.5) * 1.4, pStart.y - 2.4, pStart.z + (rand() - 0.5) * 1.4),
        new THREE.Vector3(pStart.x + (rand() - 0.5) * 2.2, pStart.y - 5.1, pStart.z + (rand() - 0.5) * 2.2),
      ]);
      const lGeo = new THREE.TubeGeometry(lianaCurve, 12, 0.045, 5, false);
      disposables.push(lGeo);
      canopyGroup.add(new THREE.Mesh(lGeo, materials.mossVelvet));
    }
  }

  // Arched overhanging outer jungle branch framing the top-left (like image_4239b938.png & image_219586e4.png)
  const outerPerchCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-9.5, 1.8, -5.2),
    new THREE.Vector3(-6.8, 3.4, -4.9),
    new THREE.Vector3(-4.6, 3.7, -4.7),
    new THREE.Vector3(-3.2, 3.2, -5.4),
  ]);
  const outerPerchGeo = new THREE.TubeGeometry(outerPerchCurve, 18, 0.2, 10, false);
  disposables.push(outerPerchGeo);
  const outerPerch = new THREE.Mesh(outerPerchGeo, materials.canopyBark);
  canopyGroup.add(outerPerch);
  frondAnchors.push(new THREE.Vector3(-6.6, 3.5, -5.2));
  frondAnchors.push(new THREE.Vector3(-4.4, 3.8, -5.1));

  // Curved subdivided palm frond geometry for instanced rainforest canopy sprays
  const canopyPalmGeo = new THREE.PlaneGeometry(1.75, 4.6, 2, 7);
  canopyPalmGeo.translate(0, 2.3, 0);
  const cpPos = canopyPalmGeo.attributes.position;
  for (let i = 0; i < cpPos.count; i++) {
    const py = cpPos.getY(i);
    const t = py / 4.6;
    cpPos.setZ(i, cpPos.getZ(i) + Math.pow(t, 1.85) * 1.65);
  }
  cpPos.needsUpdate = true;
  canopyPalmGeo.computeVertexNormals();
  disposables.push(canopyPalmGeo);

  const spraysPerAnchor = 6;
  const palmCount = frondAnchors.length * spraysPerAnchor;
  const canopyPalms = new THREE.InstancedMesh(canopyPalmGeo, materials.palmFrondSheet, palmCount);
  let pIdx = 0;
  for (let a = 0; a < frondAnchors.length; a++) {
    const anchor = frondAnchors[a];
    for (let s = 0; s < spraysPerAnchor; s++) {
      dummy.position.set(
        anchor.x + (rand() - 0.5) * 0.4,
        anchor.y + (rand() - 0.5) * 0.35,
        anchor.z + (rand() - 0.5) * 0.4
      );
      dummy.rotation.set(0.35 + rand() * 0.55, (s / spraysPerAnchor) * Math.PI * 2 + rand() * 0.4, 0);
      const sc = 0.72 + rand() * 0.65;
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      canopyPalms.setMatrixAt(pIdx, dummy.matrix);
      tint.setHSL(0.26 + rand() * 0.05, 0.45, 0.35 + rand() * 0.25);
      canopyPalms.setColorAt(pIdx, tint);
      pIdx++;
    }
  }
  canopyPalms.instanceMatrix.needsUpdate = true;
  if (canopyPalms.instanceColor) canopyPalms.instanceColor.needsUpdate = true;
  canopyPalms.computeBoundingSphere();
  canopyGroup.add(canopyPalms);

  // Foreground/midground lush rainforest ferns bordering the outer misty clearing
  const outerFernCount = 72;
  const outerFerns = new THREE.InstancedMesh(canopyPalmGeo, materials.fernFrondSheet, outerFernCount);
  for (let i = 0; i < outerFernCount; i++) {
    const ang = (i / outerFernCount) * Math.PI * 2 + rand() * 0.12;
    const rad = 6.2 + rand() * 7.5;
    dummy.position.set(Math.cos(ang) * rad, -0.65, Math.sin(ang) * rad);
    dummy.rotation.set(0.38 + rand() * 0.35, rand() * Math.PI * 2, 0);
    const sc = 0.38 + rand() * 0.36;
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    outerFerns.setMatrixAt(i, dummy.matrix);
  }
  outerFerns.instanceMatrix.needsUpdate = true;
  outerFerns.computeBoundingSphere();
  canopyGroup.add(outerFerns);

  scene.add(canopyGroup);

  // 3. Three-Point Botanical Lighting Rig scaled for 4.1-radius MossGlobe
  const sunLight = new THREE.DirectionalLight('#fff2d6', 2.45);
  sunLight.position.set(8, 12, 6);
  sunLight.castShadow = !isSoftwareGl;
  sunLight.shadow.mapSize.set(isSoftwareGl ? 512 : 2048, isSoftwareGl ? 512 : 2048);
  const d = 5.6;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.camera.near = 1.5;
  sunLight.shadow.camera.far = 34;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight('#9cc4b4', '#1d2b1b', 0.92);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight('#a6d2c2', 0.88);
  rimLight.position.set(-8.0, 6.5, -7.5);
  scene.add(rimLight);

  const lanternLight = new THREE.PointLight('#ffdca8', 0.55, 11.5, 1.4);
  lanternLight.position.set(0, 3.1, 0);
  scene.add(lanternLight);

  // 4. Soft Volumetric Sunbeam Shafts scaled for the taller cloche
  const beamGroup = new THREE.Group();
  const beamGeo = new THREE.ConeGeometry(1.75, 8.2, 22, 1, true);
  beamGeo.translate(0, -4.1, 0);
  disposables.push(beamGeo);
  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color('#ffe7b0') },
      uOpacity: { value: 0.12 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vFresnel;
      void main() {
        vUv = uv;
        vec3 mvNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vec3 viewDir = normalize(-mvPos.xyz);
        vFresnel = pow(abs(dot(mvNormal, viewDir)), 1.6);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying float vFresnel;
      void main() {
        float verticalFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.2, vUv.y);
        float alpha = vFresnel * verticalFade * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });

  [
    new THREE.Vector3(-0.65, 5.2, -0.35),
    new THREE.Vector3(0.75, 5.0, 0.45),
    new THREE.Vector3(0.1, 5.3, -0.75),
  ].forEach((off, idx) => {
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.copy(off);
    beam.scale.setScalar(0.82 + idx * 0.22);
    beam.renderOrder = 14;
    beamGroup.add(beam);
  });
  scene.add(beamGroup);

  // 5. Drifting Interior & Outer Rainforest Mist Wisps
  const mistCount = 28;
  const mistGroup = new THREE.Group();
  const mistSprites: {
    sprite: THREE.Sprite;
    baseX: number;
    baseY: number;
    baseZ: number;
    speed: number;
    phase: number;
    baseScale: number;
  }[] = [];
  const mistMat = new THREE.SpriteMaterial({
    map: textures.mistSprite,
    color: new THREE.Color('#e2efe8'),
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });

  for (let i = 0; i < mistCount; i++) {
    const sprite = new THREE.Sprite(mistMat);
    const inside = i < 18;
    const angle = rand() * Math.PI * 2;
    const rad = inside ? Math.sqrt(rand()) * 2.95 : 5.8 + rand() * 9.0;
    const bx = Math.cos(angle) * rad;
    const bz = Math.sin(angle) * rad;
    const by = inside ? groundHeightAt(bx, bz) + 0.35 + rand() * 1.45 : 0.6 + rand() * 3.2;
    const baseScale = inside ? 1.55 + rand() * 1.85 : 4.2 + rand() * 3.4;

    sprite.position.set(bx, by, bz);
    sprite.scale.set(baseScale * 1.4, baseScale * 0.74, 1);
    sprite.renderOrder = 8;
    mistGroup.add(sprite);

    mistSprites.push({
      sprite,
      baseX: bx,
      baseY: by,
      baseZ: bz,
      speed: 0.1 + rand() * 0.16,
      phase: rand() * Math.PI * 2,
      baseScale,
    });
  }
  scene.add(mistGroup);

  // 6. Constant Enchanted Rainforest Rain (Expanded Interior + Full Surrounding World)
  const innerRainCount = 300;
  const innerRainPos = new Float32Array(innerRainCount * 2 * 3);
  const innerRainSeeds: { x: number; y: number; z: number; speed: number; len: number }[] = [];

  for (let i = 0; i < innerRainCount; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * (SOIL_PLAYABLE_RADIUS - 0.12);
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    const y = 0.8 + rand() * 4.2;
    innerRainSeeds.push({ x, y, z, speed: 3.4 + rand() * 1.8, len: 0.18 + rand() * 0.15 });
  }
  const innerRainGeo = new THREE.BufferGeometry();
  const innerRainAttr = new THREE.BufferAttribute(innerRainPos, 3);
  innerRainGeo.setAttribute('position', innerRainAttr);
  disposables.push(innerRainGeo);
  const innerRainMat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#daf0ea'),
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const innerRainLines = new THREE.LineSegments(innerRainGeo, innerRainMat);
  innerRainLines.renderOrder = 9;
  scene.add(innerRainLines);

  const worldRainCount = 460;
  const worldRainPos = new Float32Array(worldRainCount * 2 * 3);
  const worldRainSeeds: { x: number; y: number; z: number; speed: number; len: number }[] = [];
  for (let i = 0; i < worldRainCount; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = 4.6 + rand() * 14.5;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    const y = -1.2 + rand() * 11.5;
    worldRainSeeds.push({ x, y, z, speed: 5.8 + rand() * 2.5, len: 0.38 + rand() * 0.28 });
  }
  const worldRainGeo = new THREE.BufferGeometry();
  const worldRainAttr = new THREE.BufferAttribute(worldRainPos, 3);
  worldRainGeo.setAttribute('position', worldRainAttr);
  disposables.push(worldRainGeo);
  const worldRainMat = new THREE.LineBasicMaterial({
    color: new THREE.Color('#cde6de'),
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const worldRainLines = new THREE.LineSegments(worldRainGeo, worldRainMat);
  worldRainLines.renderOrder = 5;
  scene.add(worldRainLines);

  // Rain Splash Ripples on Pond Water & Moss Floor
  const splashCount = 44;
  const splashGeo = new THREE.PlaneGeometry(0.22, 0.22);
  splashGeo.rotateX(-Math.PI / 2);
  disposables.push(splashGeo);
  const splashMat = new THREE.MeshBasicMaterial({
    map: textures.splashRing,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  const splashInst = new THREE.InstancedMesh(splashGeo, splashMat, splashCount);
  splashInst.renderOrder = 7;
  const splashData: { x: number; y: number; z: number; phase: number; speed: number }[] = [];
  const splashDummy = new THREE.Object3D();

  for (let i = 0; i < splashCount; i++) {
    const onPond = i < 16;
    const ang = rand() * Math.PI * 2;
    const x = onPond
      ? POND_CENTER_X + Math.cos(ang) * (0.12 + rand() * 0.95)
      : Math.cos(ang) * Math.sqrt(rand()) * (SOIL_PLAYABLE_RADIUS - 0.3);
    const z = onPond
      ? POND_CENTER_Z + Math.sin(ang) * (0.12 + rand() * 0.78)
      : Math.sin(ang) * Math.sqrt(rand()) * (SOIL_PLAYABLE_RADIUS - 0.3);
    const y = Math.max(groundHeightAt(x, z), POND_WATER_Y) + 0.025;
    splashData.push({ x, y, z, phase: rand(), speed: 1.0 + rand() * 0.85 });
  }
  scene.add(splashInst);

  // 7. Floating Sunlit Spores / Pollen Motes
  const moteCount = 85;
  const motePos = new Float32Array(moteCount * 3);
  const moteBase: { x: number; y: number; z: number; phase: number }[] = [];
  for (let i = 0; i < moteCount; i++) {
    const ang = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * 3.15;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    const y = 0.8 + rand() * 3.4;
    moteBase.push({ x, y, z, phase: rand() * Math.PI * 2 });
    motePos[i * 3] = x;
    motePos[i * 3 + 1] = y;
    motePos[i * 3 + 2] = z;
  }
  const moteGeo = new THREE.BufferGeometry();
  const moteAttr = new THREE.BufferAttribute(motePos, 3);
  moteGeo.setAttribute('position', moteAttr);
  disposables.push(moteGeo);
  const moteMat = new THREE.PointsMaterial({
    color: new THREE.Color('#ffe9a8'),
    size: 0.04,
    map: textures.mistSprite,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.renderOrder = 12;
  scene.add(motes);

  const update = (elapsed: number, dt: number, settings: AtmosphereSettings) => {
    const t = THREE.MathUtils.clamp(settings.timeOfDay, 5.5, 21.0);
    const dayArc = THREE.MathUtils.clamp((t - 5.5) / 14.5, 0, 1);
    const sunElev = Math.sin(dayArc * Math.PI) * 1.15 + 0.14;
    const sunAzim = THREE.MathUtils.lerp(-1.95, 1.75, dayArc);

    const sx = Math.cos(sunAzim) * Math.cos(sunElev) * 13.5;
    const sy = Math.sin(sunElev) * 13.5;
    const sz = Math.sin(sunAzim) * Math.cos(sunElev) * 13.5;
    sunLight.position.set(sx, Math.max(2.6, sy), sz);

    let sunIntensity = 2.2;
    let hemiIntensity = 0.85;
    let beamStrength = 0.1;

    if (t < 8.5) {
      const k = THREE.MathUtils.clamp((t - 5.5) / 3.0, 0, 1);
      _sunColor.copy(DAWN_SUN).lerp(NOON_SUN, k);
      _skyTopColor.copy(DAWN_SKY_TOP).lerp(MORN_SKY_TOP, k);
      _skyBotColor.copy(DAWN_SKY_BOT).lerp(MORN_SKY_BOT, k);
      sunIntensity = THREE.MathUtils.lerp(1.5, 2.45, k);
      hemiIntensity = THREE.MathUtils.lerp(0.74, 0.92, k);
      beamStrength = THREE.MathUtils.lerp(0.08, 0.11, k);
    } else if (t < 15.0) {
      const k = THREE.MathUtils.clamp((t - 8.5) / 6.5, 0, 1);
      _sunColor.copy(NOON_SUN);
      _skyTopColor.copy(MORN_SKY_TOP).lerp(NOON_SKY_TOP, k);
      _skyBotColor.copy(MORN_SKY_BOT).lerp(NOON_SKY_BOT, k);
      sunIntensity = 2.75;
      hemiIntensity = 0.98;
      beamStrength = 0.12;
    } else if (t < 18.2) {
      const k = THREE.MathUtils.clamp((t - 15.0) / 3.2, 0, 1);
      _sunColor.copy(NOON_SUN).lerp(GOLD_SUN, k);
      _skyTopColor.copy(NOON_SKY_TOP).lerp(GOLD_SKY_TOP, k);
      _skyBotColor.copy(NOON_SKY_BOT).lerp(GOLD_SKY_BOT, k);
      sunIntensity = THREE.MathUtils.lerp(2.75, 2.35, k);
      hemiIntensity = THREE.MathUtils.lerp(0.98, 0.76, k);
      beamStrength = THREE.MathUtils.lerp(0.12, 0.16, k);
    } else {
      const k = THREE.MathUtils.clamp((t - 18.2) / 2.8, 0, 1);
      _sunColor.copy(GOLD_SUN).lerp(DUSK_SUN, k);
      _skyTopColor.copy(GOLD_SKY_TOP).lerp(DUSK_SKY_TOP, k);
      _skyBotColor.copy(GOLD_SKY_BOT).lerp(DUSK_SKY_BOT, k);
      sunIntensity = THREE.MathUtils.lerp(2.35, 0.76, k);
      hemiIntensity = THREE.MathUtils.lerp(0.76, 0.5, k);
      beamStrength = THREE.MathUtils.lerp(0.16, 0.03, k);
    }

    const activeRain = Math.max(0.22, settings.rain);
    const rainDim = 1 - activeRain * 0.24;
    sunLight.color.copy(_sunColor);
    sunLight.intensity = sunIntensity * rainDim;

    _hemiSkyColor.copy(_skyBotColor).lerp(new THREE.Color('#c6e0d4'), 0.45);
    _hemiGroundColor.set('#1a2819');
    hemiLight.color.copy(_hemiSkyColor);
    hemiLight.groundColor.copy(_hemiGroundColor);
    hemiLight.intensity = hemiIntensity;

    const duskGlow = THREE.MathUtils.clamp((t - 17.8) / 2.5, 0, 1);
    lanternLight.intensity = 0.34 + duskGlow * 1.65;

    _fogColor.copy(_skyBotColor).lerp(new THREE.Color('#d0e2d8'), settings.mist * 0.26);
    fog.color.copy(_fogColor);
    fog.density = 0.02 + settings.mist * 0.018 + activeRain * 0.006;
    skyUniforms.uTopColor.value.copy(_skyTopColor);
    skyUniforms.uBottomColor.value.copy(_fogColor);
    skyUniforms.uGlowColor.value.copy(_fogColor).lerp(new THREE.Color('#eef7f1'), 0.6);

    _sunDir.copy(sunLight.position).normalize();
    _quat.setFromUnitVectors(_up, _sunDir);
    beamGroup.quaternion.copy(_quat);
    beamMat.uniforms.uColor.value.copy(_sunColor);
    beamMat.uniforms.uOpacity.value =
      beamStrength * (1 - activeRain * 0.45) * (0.65 + settings.mist * 0.55);
    beamGroup.visible = beamMat.uniforms.uOpacity.value > 0.008;

    mistGroup.visible = settings.mist > 0.02;
    if (mistGroup.visible) {
      mistMat.opacity = settings.mist * 0.3;
      mistMat.color.copy(_skyBotColor).lerp(new THREE.Color('#eef7f2'), 0.65);
      for (let i = 0; i < mistSprites.length; i++) {
        const m = mistSprites[i];
        const driftX = Math.sin(elapsed * m.speed + m.phase) * 0.36;
        const driftZ = Math.cos(elapsed * m.speed * 0.8 + m.phase) * 0.3;
        const driftY = Math.sin(elapsed * m.speed * 0.6 + m.phase * 1.3) * 0.1;
        m.sprite.position.set(m.baseX + driftX, m.baseY + driftY, m.baseZ + driftZ);
        const s = m.baseScale * (0.85 + settings.mist * 0.45);
        m.sprite.scale.set(s * 1.4, s * 0.74, 1);
      }
    }

    innerRainMat.opacity = 0.16 + activeRain * 0.42;
    const innerActive = Math.floor(110 + activeRain * (innerRainCount - 110));
    innerRainGeo.setDrawRange(0, innerActive * 2);
    for (let i = 0; i < innerActive; i++) {
      const r = innerRainSeeds[i];
      r.y -= dt * r.speed * (0.75 + activeRain * 0.5);
      const floorY = Math.max(groundHeightAt(r.x, r.z), POND_WATER_Y) + 0.08;
      if (r.y < floorY) {
        r.y = 4.6 + (i % 7) * 0.12;
      }
      const idx = i * 6;
      innerRainPos[idx] = r.x;
      innerRainPos[idx + 1] = r.y;
      innerRainPos[idx + 2] = r.z;
      innerRainPos[idx + 3] = r.x - 0.018;
      innerRainPos[idx + 4] = r.y - r.len;
      innerRainPos[idx + 5] = r.z;
    }
    innerRainAttr.needsUpdate = true;

    worldRainMat.opacity = 0.15 + activeRain * 0.34;
    const worldActive = Math.floor(200 + activeRain * (worldRainCount - 200));
    worldRainGeo.setDrawRange(0, worldActive * 2);
    for (let i = 0; i < worldActive; i++) {
      const r = worldRainSeeds[i];
      r.y -= dt * r.speed * (0.8 + activeRain * 0.45);
      if (r.y < -1.4) {
        r.y = 9.5 + (i % 6) * 0.35;
      }
      const idx = i * 6;
      worldRainPos[idx] = r.x;
      worldRainPos[idx + 1] = r.y;
      worldRainPos[idx + 2] = r.z;
      worldRainPos[idx + 3] = r.x - 0.045;
      worldRainPos[idx + 4] = r.y - r.len;
      worldRainPos[idx + 5] = r.z;
    }
    worldRainAttr.needsUpdate = true;

    splashMat.opacity = activeRain * 0.52;
    for (let i = 0; i < splashCount; i++) {
      const sp = splashData[i];
      const cycle = (elapsed * sp.speed + sp.phase) % 1;
      const sc = 0.22 + cycle * 1.3;
      splashDummy.position.set(sp.x, sp.y, sp.z);
      splashDummy.scale.set(sc, sc, sc);
      splashDummy.updateMatrix();
      splashInst.setMatrixAt(i, splashDummy.matrix);
    }
    splashInst.instanceMatrix.needsUpdate = true;

    moteMat.opacity = Math.max(0.1, (1 - activeRain * 0.5) * (0.28 + beamStrength * 2.2));
    for (let i = 0; i < moteCount; i++) {
      const m = moteBase[i];
      motePos[i * 3] = m.x + Math.sin(elapsed * 0.45 + m.phase) * 0.18;
      motePos[i * 3 + 1] = m.y + Math.sin(elapsed * 0.65 + m.phase * 1.7) * 0.14;
      motePos[i * 3 + 2] = m.z + Math.cos(elapsed * 0.4 + m.phase) * 0.18;
    }
    moteAttr.needsUpdate = true;
  };

  return {
    update,
    dispose: () => {
      disposables.forEach((g) => g.dispose());
      skyMat.dispose();
      beamMat.dispose();
      mistMat.dispose();
      innerRainMat.dispose();
      worldRainMat.dispose();
      splashMat.dispose();
      moteMat.dispose();
    },
  };
}
