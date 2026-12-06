import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';

export interface TerrariumMaterialLibrary {
  glass: THREE.MeshPhysicalMaterial;
  glassRim: THREE.MeshPhysicalMaterial;
  brass: THREE.MeshStandardMaterial;
  darkSlatePlinth: THREE.MeshStandardMaterial;
  walnutPlinth: THREE.MeshStandardMaterial;
  soilFloor: THREE.MeshStandardMaterial;
  charcoalBand: THREE.MeshStandardMaterial;
  pebble: THREE.MeshStandardMaterial;
  pondWater: THREE.MeshPhysicalMaterial;
  duckweed: THREE.MeshStandardMaterial;
  lilyPad: THREE.MeshPhysicalMaterial;
  mossVelvet: THREE.MeshPhysicalMaterial;
  mossLight: THREE.MeshPhysicalMaterial;
  mossTuft: THREE.MeshStandardMaterial;
  lichenPale: THREE.MeshStandardMaterial;
  stoneGranite: THREE.MeshStandardMaterial;
  stoneSpiral: THREE.MeshStandardMaterial;
  stoneSlate: THREE.MeshStandardMaterial;
  driftwoodBark: THREE.MeshStandardMaterial;
  driftwoodHollowInner: THREE.MeshStandardMaterial;
  fernFrond: THREE.MeshStandardMaterial;
  fernFrondSheet: THREE.MeshPhysicalMaterial;
  palmFrondSheet: THREE.MeshPhysicalMaterial;
  fernStem: THREE.MeshStandardMaterial;
  fernFiddlehead: THREE.MeshStandardMaterial;
  orchidCoral: THREE.MeshPhysicalMaterial;
  orchidAmber: THREE.MeshPhysicalMaterial;
  waterLilyPetal: THREE.MeshPhysicalMaterial;
  waterLilyCenter: THREE.MeshStandardMaterial;
  bromeliadBract: THREE.MeshPhysicalMaterial;
  iridescentBeetle: THREE.MeshPhysicalMaterial;
  amberBeetle: THREE.MeshPhysicalMaterial;
  beetleLeg: THREE.MeshStandardMaterial;
  toucanBlack: THREE.MeshPhysicalMaterial;
  toucanBib: THREE.MeshPhysicalMaterial;
  toucanBeak: THREE.MeshPhysicalMaterial;
  toucanEyeRing: THREE.MeshStandardMaterial;
  toucanOrbitSkin: THREE.MeshStandardMaterial;
  toucanFoot: THREE.MeshStandardMaterial;
  birdEmerald: THREE.MeshPhysicalMaterial;
  birdRuby: THREE.MeshStandardMaterial;
  birdWing: THREE.MeshStandardMaterial;
  butterflyAzure: THREE.MeshPhysicalMaterial;
  butterflyEmerald: THREE.MeshPhysicalMaterial;
  fireflyGlow: THREE.MeshBasicMaterial;
  canopyBark: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  updateTimeAndWetness: (elapsed: number, rainLevel: number, mistLevel: number) => void;
  dispose: () => void;
}

export function createMaterialLibrary(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean
): TerrariumMaterialLibrary {
  const windUniform = { value: 0 };
  const rainSwayUniform = { value: 0 };

  const applyBotanicalWind = (mat: THREE.Material, amplitude: number) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = windUniform;
      shader.uniforms.uRainSway = rainSwayUniform;
      shader.vertexShader =
        `uniform float uTime;\nuniform float uRainSway;\n` + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float swayMask = clamp(position.y * 1.15, 0.0, 1.6);
        float breeze = sin(uTime * 1.45 + position.x * 2.1 + position.z * 1.9) * ${amplitude.toFixed(4)};
        float dropletTremor = sin(uTime * 8.5 + position.x * 11.0) * 0.009 * uRainSway;
        transformed.x += (breeze + dropletTremor) * swayMask;
        transformed.z += cos(uTime * 1.15 + position.z * 2.2) * ${(amplitude * 0.65).toFixed(4)} * swayMask;
        `
      );
    };
  };

  const glass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#eef7f2'),
    metalness: 0.0,
    roughness: 0.055,
    transmission: isSoftwareGl ? 0 : 0.93,
    transparent: true,
    opacity: isSoftwareGl ? 0.18 : 1.0,
    ior: 1.51,
    thickness: 0.28,
    attenuationColor: new THREE.Color('#d8efe3'),
    attenuationDistance: 6.5,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.3,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const glassRim = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#cde5d8'),
    metalness: 0.05,
    roughness: 0.12,
    transmission: isSoftwareGl ? 0 : 0.86,
    transparent: true,
    opacity: isSoftwareGl ? 0.34 : 1.0,
    ior: 1.52,
    thickness: 0.45,
    clearcoat: 1.0,
    envMapIntensity: 1.35,
    depthWrite: false,
  });

  const brass = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#9c7f4b'),
    metalness: 0.88,
    roughness: 0.26,
    envMapIntensity: 1.2,
  });

  const darkSlatePlinth = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#232825'),
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.02,
    metalness: 0.12,
    roughness: 0.65,
  });

  const walnutPlinth = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#302218'),
    map: textures.barkAlbedo,
    bumpMap: textures.barkBump,
    bumpScale: 0.015,
    metalness: 0.04,
    roughness: 0.46,
  });

  const soilFloor = new THREE.MeshStandardMaterial({
    map: textures.soilAlbedo,
    bumpMap: textures.mossBump,
    bumpScale: 0.06,
    roughness: 0.82,
    metalness: 0.0,
  });

  const charcoalBand = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#181b19'),
    bumpMap: textures.stoneBump,
    bumpScale: 0.04,
    roughness: 0.9,
    metalness: 0.06,
  });

  const pebble = new THREE.MeshStandardMaterial({
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.025,
    roughness: 0.42,
    metalness: 0.08,
  });

  const pondWater = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#09130f'),
    roughness: 0.04,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.6,
    transparent: true,
    opacity: 0.92,
  });
  pondWater.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniform;
    shader.uniforms.uRain = rainSwayUniform;
    shader.vertexShader = `uniform float uTime;\nuniform float uRain;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float ripple = sin(length(position.xz) * 26.0 - uTime * 5.2) * 0.003 * (0.4 + uRain);
      transformed.y += ripple;
      `
    );
  };

  const duckweed = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#6ca847'),
    roughness: 0.42,
    metalness: 0.0,
  });

  const lilyPad = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#27482a'),
    bumpMap: textures.mossBump,
    bumpScale: 0.014,
    roughness: 0.25,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    side: THREE.DoubleSide,
  });

  const mossVelvet = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    map: textures.mossAlbedo,
    bumpMap: textures.mossBump,
    bumpScale: 0.075,
    roughness: 0.8,
    metalness: 0.0,
    sheen: 0.85,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color('#8bc34a'),
  });

  const mossLight = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#b6df6b'),
    map: textures.mossAlbedo,
    bumpMap: textures.mossBump,
    bumpScale: 0.065,
    roughness: 0.78,
    metalness: 0.0,
    sheen: 0.9,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color('#c7ee7d'),
  });

  const mossTuft = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#6aa83a'),
    roughness: 0.7,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const lichenPale = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#a4b496'),
    bumpMap: textures.mossBump,
    bumpScale: 0.04,
    roughness: 0.88,
    metalness: 0.0,
  });

  const stoneGranite = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#cfd6d2'),
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.068,
    roughness: 0.52,
    metalness: 0.05,
  });

  const stoneSpiral = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    map: textures.spiralStoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.068,
    roughness: 0.56,
    metalness: 0.04,
  });

  const stoneSlate = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#8a9694'),
    map: textures.stoneAlbedo,
    bumpMap: textures.stoneBump,
    bumpScale: 0.05,
    roughness: 0.45,
    metalness: 0.08,
  });

  const driftwoodBark = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d2c8ba'),
    map: textures.barkAlbedo,
    bumpMap: textures.barkBump,
    bumpScale: 0.075,
    roughness: 0.78,
    metalness: 0.0,
  });

  const driftwoodHollowInner = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#241a13'),
    bumpMap: textures.barkBump,
    bumpScale: 0.06,
    roughness: 0.94,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const fernFrond = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    roughness: 0.34,
    metalness: 0.02,
    vertexColors: true,
    side: THREE.DoubleSide,
  });
  applyBotanicalWind(fernFrond, 0.022);

  // Photorealistic Alpha-Cutout Pinnate Fern & Palm Frond Materials with Wet Clearcoat
  const fernFrondSheet = new THREE.MeshPhysicalMaterial({
    map: textures.fernFrondMap,
    alphaTest: 0.42,
    roughness: 0.28,
    metalness: 0.02,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
    side: THREE.DoubleSide,
  });
  applyBotanicalWind(fernFrondSheet, 0.026);

  const palmFrondSheet = new THREE.MeshPhysicalMaterial({
    map: textures.palmFrondMap,
    alphaTest: 0.42,
    roughness: 0.3,
    metalness: 0.02,
    clearcoat: 0.78,
    clearcoatRoughness: 0.16,
    side: THREE.DoubleSide,
  });
  applyBotanicalWind(palmFrondSheet, 0.032);

  const fernStem = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2c471e'),
    roughness: 0.44,
    metalness: 0.0,
  });
  applyBotanicalWind(fernStem, 0.02);

  const fernFiddlehead = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#74aa42'),
    bumpMap: textures.mossBump,
    bumpScale: 0.025,
    roughness: 0.48,
    metalness: 0.0,
  });
  applyBotanicalWind(fernFiddlehead, 0.014);

  const orchidCoral = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#df6874'),
    roughness: 0.24,
    metalness: 0.0,
    clearcoat: 0.92,
    clearcoatRoughness: 0.1,
    sheen: 0.48,
    sheenColor: new THREE.Color('#ffc2b3'),
    side: THREE.DoubleSide,
  });

  const orchidAmber = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#e28636'),
    roughness: 0.25,
    metalness: 0.0,
    clearcoat: 0.92,
    clearcoatRoughness: 0.1,
    sheen: 0.48,
    sheenColor: new THREE.Color('#ffe09e'),
    side: THREE.DoubleSide,
  });

  const waterLilyPetal = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ebe7d5'),
    roughness: 0.28,
    metalness: 0.0,
    clearcoat: 0.7,
    clearcoatRoughness: 0.16,
    sheen: 0.65,
    sheenColor: new THREE.Color('#fff9e6'),
    side: THREE.DoubleSide,
  });

  const waterLilyCenter = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e8b235'),
    roughness: 0.55,
    metalness: 0.02,
  });

  const bromeliadBract = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c84448'),
    roughness: 0.26,
    clearcoat: 0.88,
    clearcoatRoughness: 0.12,
    side: THREE.DoubleSide,
  });

  const iridescentBeetle = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1a8d3e'),
    metalness: 0.74,
    roughness: 0.14,
    iridescence: 0.95,
    iridescenceIOR: 1.45,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  const amberBeetle = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#9c5624'),
    metalness: 0.25,
    roughness: 0.32,
    clearcoat: 0.7,
    clearcoatRoughness: 0.15,
  });

  const beetleLeg = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#181d18'),
    roughness: 0.42,
    metalness: 0.2,
  });

  // Toco Toucan Realistic Plumage & Beak Materials (inspired by image_4239b938.png)
  const toucanBlack = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#121315'),
    bumpMap: textures.mossBump,
    bumpScale: 0.008,
    roughness: 0.64,
    metalness: 0.04,
    sheen: 0.72,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color('#2f3842'),
  });

  const toucanBib = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f4efe1'),
    bumpMap: textures.mossBump,
    bumpScale: 0.006,
    roughness: 0.74,
    sheen: 0.65,
    sheenColor: new THREE.Color('#fff9ed'),
  });

  const toucanBeak = new THREE.MeshPhysicalMaterial({
    map: textures.toucanBeakMap,
    roughness: 0.2,
    metalness: 0.02,
    clearcoat: 0.88,
    clearcoatRoughness: 0.14,
  });

  const toucanEyeRing = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3267a8'),
    roughness: 0.42,
  });

  const toucanOrbitSkin = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ef8e2c'),
    roughness: 0.48,
  });

  const toucanFoot = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4d5860'),
    roughness: 0.55,
    metalness: 0.08,
  });

  const birdEmerald = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#278c62'),
    metalness: 0.48,
    roughness: 0.26,
    iridescence: 0.85,
    sheen: 0.5,
  });

  const birdRuby = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d64558'),
    roughness: 0.35,
    metalness: 0.25,
  });

  const birdWing = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#293834'),
    roughness: 0.5,
    metalness: 0.12,
    side: THREE.DoubleSide,
  });

  // Veined Morpho & Emerald Butterfly Wing Materials
  const butterflyAzure = new THREE.MeshPhysicalMaterial({
    map: textures.butterflyWingMap,
    alphaTest: 0.38,
    metalness: 0.28,
    roughness: 0.26,
    iridescence: 0.85,
    side: THREE.DoubleSide,
  });

  const butterflyEmerald = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#9de68a'),
    map: textures.butterflyWingMap,
    alphaTest: 0.38,
    metalness: 0.22,
    roughness: 0.3,
    iridescence: 0.65,
    side: THREE.DoubleSide,
  });

  const fireflyGlow = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffe48a'),
  });

  const canopyBark = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3b3c31'),
    map: textures.barkAlbedo,
    bumpMap: textures.barkBump,
    bumpScale: 0.08,
    roughness: 0.88,
    metalness: 0.0,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });

  const allMaterials = [
    glass,
    glassRim,
    brass,
    darkSlatePlinth,
    walnutPlinth,
    soilFloor,
    charcoalBand,
    pebble,
    pondWater,
    duckweed,
    lilyPad,
    mossVelvet,
    mossLight,
    mossTuft,
    lichenPale,
    stoneGranite,
    stoneSpiral,
    stoneSlate,
    driftwoodBark,
    driftwoodHollowInner,
    fernFrond,
    fernFrondSheet,
    palmFrondSheet,
    fernStem,
    fernFiddlehead,
    orchidCoral,
    orchidAmber,
    waterLilyPetal,
    waterLilyCenter,
    bromeliadBract,
    iridescentBeetle,
    amberBeetle,
    beetleLeg,
    toucanBlack,
    toucanBib,
    toucanBeak,
    toucanEyeRing,
    toucanOrbitSkin,
    toucanFoot,
    birdEmerald,
    birdRuby,
    birdWing,
    butterflyAzure,
    butterflyEmerald,
    fireflyGlow,
    canopyBark,
    contactShadow,
  ];

  return {
    glass,
    glassRim,
    brass,
    darkSlatePlinth,
    walnutPlinth,
    soilFloor,
    charcoalBand,
    pebble,
    pondWater,
    duckweed,
    lilyPad,
    mossVelvet,
    mossLight,
    mossTuft,
    lichenPale,
    stoneGranite,
    stoneSpiral,
    stoneSlate,
    driftwoodBark,
    driftwoodHollowInner,
    fernFrond,
    fernFrondSheet,
    palmFrondSheet,
    fernStem,
    fernFiddlehead,
    orchidCoral,
    orchidAmber,
    waterLilyPetal,
    waterLilyCenter,
    bromeliadBract,
    iridescentBeetle,
    amberBeetle,
    beetleLeg,
    toucanBlack,
    toucanBib,
    toucanBeak,
    toucanEyeRing,
    toucanOrbitSkin,
    toucanFoot,
    birdEmerald,
    birdRuby,
    birdWing,
    butterflyAzure,
    butterflyEmerald,
    fireflyGlow,
    canopyBark,
    contactShadow,
    updateTimeAndWetness: (elapsed: number, rainLevel: number, mistLevel: number) => {
      windUniform.value = elapsed;
      rainSwayUniform.value = rainLevel;

      const wetness = Math.min(1, 0.35 + rainLevel * 0.65 + mistLevel * 0.2);
      stoneGranite.roughness = 0.58 - wetness * 0.34;
      stoneSpiral.roughness = 0.6 - wetness * 0.32;
      stoneSlate.roughness = 0.5 - wetness * 0.3;
      driftwoodBark.roughness = 0.82 - wetness * 0.28;
      fernFrondSheet.roughness = 0.34 - wetness * 0.16;
      palmFrondSheet.roughness = 0.36 - wetness * 0.16;
      soilFloor.roughness = 0.84 - wetness * 0.22;

      glass.roughness = 0.04 + mistLevel * 0.055 + rainLevel * 0.025;
    },
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
    },
  };
}
