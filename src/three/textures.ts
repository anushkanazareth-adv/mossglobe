import * as THREE from 'three';
import { fbm2D, mulberry32, noise2D } from './mathNoise';

export interface ProceduralTextureSet {
  mossAlbedo: THREE.CanvasTexture;
  mossBump: THREE.CanvasTexture;
  stoneAlbedo: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  spiralStoneAlbedo: THREE.CanvasTexture;
  barkAlbedo: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  soilAlbedo: THREE.CanvasTexture;
  fernFrondMap: THREE.CanvasTexture;
  palmFrondMap: THREE.CanvasTexture;
  toucanBeakMap: THREE.CanvasTexture;
  butterflyWingMap: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  mistSprite: THREE.CanvasTexture;
  splashRing: THREE.CanvasTexture;
  dispose: () => void;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isSRGB: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  clamp = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(maxAnisotropy || 8, 16);
  const HD = 1024;

  // 1. 1024px HD Velvet Moss Albedo & Bump
  const mossCanvas = document.createElement('canvas');
  mossCanvas.width = HD;
  mossCanvas.height = HD;
  const mCtx = mossCanvas.getContext('2d')!;

  const mossBumpCanvas = document.createElement('canvas');
  mossBumpCanvas.width = HD;
  mossBumpCanvas.height = HD;
  const mbCtx = mossBumpCanvas.getContext('2d')!;

  const mImg = mCtx.createImageData(HD, HD);
  const mbImg = mbCtx.createImageData(HD, HD);
  const randMoss = mulberry32(4011);

  for (let y = 0; y < HD; y++) {
    for (let x = 0; x < HD; x++) {
      const idx = (y * HD + x) * 4;
      const u = x / HD;
      const v = y / HD;
      const macro = fbm2D(u * 8.0, v * 8.0, 5);
      const tuft = noise2D(u * 46.0, v * 46.0);
      const fine = noise2D(u * 120.0, v * 120.0);
      const fiber = randMoss();

      const r = Math.min(255, Math.max(0, 26 + macro * 56 + tuft * 32 + fine * 14 + fiber * 12));
      const g = Math.min(255, Math.max(0, 52 + macro * 92 + tuft * 46 + fine * 20 + fiber * 18));
      const b = Math.min(255, Math.max(0, 14 + macro * 24 + tuft * 12 + fiber * 8));

      mImg.data[idx] = r;
      mImg.data[idx + 1] = g;
      mImg.data[idx + 2] = b;
      mImg.data[idx + 3] = 255;

      const h = Math.min(255, Math.max(0, 62 + macro * 95 + tuft * 55 + fine * 28 + fiber * 18));
      mbImg.data[idx] = h;
      mbImg.data[idx + 1] = h;
      mbImg.data[idx + 2] = h;
      mbImg.data[idx + 3] = 255;
    }
  }
  mCtx.putImageData(mImg, 0, 0);
  mbCtx.putImageData(mbImg, 0, 0);

  // Micro-shoots across 1024px canvas for crisp close-up macro realism
  for (let i = 0; i < 14000; i++) {
    const px = randMoss() * HD;
    const py = randMoss() * HD;
    const len = 2.5 + randMoss() * 5.5;
    const ang = randMoss() * Math.PI * 2;
    const bright = randMoss() > 0.42;
    mCtx.strokeStyle = bright ? 'rgba(148, 204, 68, 0.36)' : 'rgba(18, 42, 14, 0.44)';
    mCtx.lineWidth = 1.0;
    mCtx.beginPath();
    mCtx.moveTo(px, py);
    mCtx.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len);
    mCtx.stroke();
  }

  const mossAlbedo = configureTexture(mossCanvas, true, aniso, 3, 3);
  const mossBump = configureTexture(mossBumpCanvas, false, aniso, 3, 3);

  // 2. 1024px HD Wet Basalt / Granite Stone Albedo & Bump
  const stoneCanvas = document.createElement('canvas');
  stoneCanvas.width = HD;
  stoneCanvas.height = HD;
  const sCtx = stoneCanvas.getContext('2d')!;

  const stoneBumpCanvas = document.createElement('canvas');
  stoneBumpCanvas.width = HD;
  stoneBumpCanvas.height = HD;
  const sbCtx = stoneBumpCanvas.getContext('2d')!;

  const sImg = sCtx.createImageData(HD, HD);
  const sbImg = sbCtx.createImageData(HD, HD);
  const randStone = mulberry32(9912);

  for (let y = 0; y < HD; y++) {
    for (let x = 0; x < HD; x++) {
      const idx = (y * HD + x) * 4;
      const u = x / HD;
      const v = y / HD;
      const strata = fbm2D(u * 5.2, v * 12.0, 5);
      const crack = Math.abs(fbm2D(u * 9.0 + 4.1, v * 9.0 - 2.2, 4) - 0.5) * 2.0;
      const grain = noise2D(u * 68, v * 68);
      const speck = randStone();
      const mossCrevice = fbm2D(u * 8.5 + 3.1, v * 8.5 + 9.2, 4);

      const base =
        54 +
        strata * 64 +
        grain * 28 +
        (crack < 0.08 ? -28 : 0) +
        (speck > 0.88 ? 32 : speck < 0.12 ? -22 : 0);
      let r = base * 0.93;
      let g = base * 1.01;
      let b = base * 0.99;

      if (mossCrevice > 0.65) {
        const blend = Math.min(1, (mossCrevice - 0.65) * 2.2);
        r = r * (1 - blend) + 64 * blend;
        g = g * (1 - blend) + 102 * blend;
        b = b * (1 - blend) + 46 * blend;
      }

      sImg.data[idx] = Math.min(255, Math.max(0, r));
      sImg.data[idx + 1] = Math.min(255, Math.max(0, g));
      sImg.data[idx + 2] = Math.min(255, Math.max(0, b));
      sImg.data[idx + 3] = 255;

      const bh = Math.min(
        255,
        Math.max(0, 85 + strata * 105 + grain * 42 - (crack < 0.08 ? 55 : 0))
      );
      sbImg.data[idx] = bh;
      sbImg.data[idx + 1] = bh;
      sbImg.data[idx + 2] = bh;
      sbImg.data[idx + 3] = 255;
    }
  }
  sCtx.putImageData(sImg, 0, 0);
  sbCtx.putImageData(sbImg, 0, 0);

  const stoneAlbedo = configureTexture(stoneCanvas, true, aniso, 1, 1);
  const stoneBump = configureTexture(stoneBumpCanvas, false, aniso, 1, 1);

  // 3. 1024px Spiral Moss-Etched Sanctuary Stone
  const spiralCanvas = document.createElement('canvas');
  spiralCanvas.width = HD;
  spiralCanvas.height = HD;
  const spCtx = spiralCanvas.getContext('2d')!;
  spCtx.drawImage(stoneCanvas, 0, 0);

  const spImg = spCtx.getImageData(0, 0, HD, HD);
  for (let y = 0; y < HD; y++) {
    for (let x = 0; x < HD; x++) {
      const idx = (y * HD + x) * 4;
      const nx = (x - HD * 0.5) / (HD * 0.37);
      const ny = (y - HD * 0.48) / (HD * 0.37);
      const dist = Math.hypot(nx, ny);
      const angle = Math.atan2(ny, nx);
      const n = fbm2D((x / HD) * 16, (y / HD) * 16, 4);

      const spiralPhase = dist * 24 - angle;
      const spiralWave = Math.abs(Math.sin(spiralPhase * 0.5));
      const inSpiralBand = dist < 0.78 && spiralWave < 0.33;
      const mossMask = Math.max(0, Math.min(1, 0.96 - dist * 0.72 + (n - 0.5) * 0.44));

      if (mossMask > 0.34 && !inSpiralBand) {
        const blend = Math.min(1, (mossMask - 0.34) * 1.85);
        const mr = 42 + n * 56;
        const mg = 90 + n * 80;
        const mb = 22 + n * 24;
        spImg.data[idx] = spImg.data[idx] * (1 - blend) + mr * blend;
        spImg.data[idx + 1] = spImg.data[idx + 1] * (1 - blend) + mg * blend;
        spImg.data[idx + 2] = spImg.data[idx + 2] * (1 - blend) + mb * blend;
      } else if (inSpiralBand) {
        const pale = 142 + n * 40;
        spImg.data[idx] = spImg.data[idx] * 0.32 + pale * 0.68;
        spImg.data[idx + 1] = spImg.data[idx + 1] * 0.32 + (pale + 4) * 0.68;
        spImg.data[idx + 2] = spImg.data[idx + 2] * 0.32 + (pale + 2) * 0.68;
      }
    }
  }
  spCtx.putImageData(spImg, 0, 0);
  const spiralStoneAlbedo = configureTexture(spiralCanvas, true, aniso, 1, 1);

  // 4. 1024px HD Weathered Rainforest Bark & Lichen
  const barkCanvas = document.createElement('canvas');
  barkCanvas.width = HD;
  barkCanvas.height = HD;
  const bCtx = barkCanvas.getContext('2d')!;

  const barkBumpCanvas = document.createElement('canvas');
  barkBumpCanvas.width = HD;
  barkBumpCanvas.height = HD;
  const bbCtx = barkBumpCanvas.getContext('2d')!;

  const bImg = bCtx.createImageData(HD, HD);
  const bbImg = bbCtx.createImageData(HD, HD);
  const randBark = mulberry32(7331);

  for (let y = 0; y < HD; y++) {
    for (let x = 0; x < HD; x++) {
      const idx = (y * HD + x) * 4;
      const u = x / HD;
      const v = y / HD;
      const ridge = fbm2D(u * 4.2, v * 32.0, 5);
      const fine = noise2D(u * 22.0, v * 84.0);
      const lichen = fbm2D(u * 9.0 + 4.4, v * 9.0 - 2.1, 4);
      const mossGrow = fbm2D(u * 6.0 - 1.5, v * 6.0 + 3.8, 4);
      const speck = randBark();

      let r = 54 + ridge * 46 + fine * 20;
      let g = 44 + ridge * 38 + fine * 18;
      let b = 34 + ridge * 26 + fine * 14;

      if (mossGrow > 0.58) {
        const w = Math.min(1, (mossGrow - 0.58) * 2.2);
        r = r * (1 - w) + 52 * w;
        g = g * (1 - w) + 92 * w;
        b = b * (1 - w) + 34 * w;
      }
      if (lichen > 0.66) {
        const w = Math.min(1, (lichen - 0.66) * 2.4);
        r = r * (1 - w) + 148 * w;
        g = g * (1 - w) + 160 * w;
        b = b * (1 - w) + 134 * w;
      }

      bImg.data[idx] = Math.min(255, Math.max(0, r + speck * 8));
      bImg.data[idx + 1] = Math.min(255, Math.max(0, g + speck * 8));
      bImg.data[idx + 2] = Math.min(255, Math.max(0, b + speck * 6));
      bImg.data[idx + 3] = 255;

      const bh = Math.min(255, Math.max(0, 52 + ridge * 155 + fine * 45));
      bbImg.data[idx] = bh;
      bbImg.data[idx + 1] = bh;
      bbImg.data[idx + 2] = bh;
      bbImg.data[idx + 3] = 255;
    }
  }
  bCtx.putImageData(bImg, 0, 0);
  bbCtx.putImageData(bbImg, 0, 0);

  const barkAlbedo = configureTexture(barkCanvas, true, aniso, 2, 1);
  const barkBump = configureTexture(barkBumpCanvas, false, aniso, 2, 1);

  // 5. 1024px HD Peat Soil & Forest Moss Floor
  const soilCanvas = document.createElement('canvas');
  soilCanvas.width = HD;
  soilCanvas.height = HD;
  const soCtx = soilCanvas.getContext('2d')!;
  const soImg = soCtx.createImageData(HD, HD);
  const randSoil = mulberry32(2207);

  for (let y = 0; y < HD; y++) {
    for (let x = 0; x < HD; x++) {
      const idx = (y * HD + x) * 4;
      const u = x / HD;
      const v = y / HD;
      const humus = fbm2D(u * 10, v * 10, 5);
      const mossPatch = fbm2D(u * 5.2 + 1.9, v * 5.2 + 6.3, 4);
      const grain = randSoil();

      let r = 28 + humus * 28 + grain * 12;
      let g = 24 + humus * 22 + grain * 10;
      let b = 18 + humus * 16 + grain * 8;

      if (mossPatch > 0.36) {
        const m = Math.min(1, (mossPatch - 0.36) * 2.4);
        const mr = 36 + humus * 54 + grain * 16;
        const mg = 78 + humus * 88 + grain * 22;
        const mb = 22 + humus * 24 + grain * 8;
        r = r * (1 - m) + mr * m;
        g = g * (1 - m) + mg * m;
        b = b * (1 - m) + mb * m;
      }

      soImg.data[idx] = Math.min(255, Math.max(0, r));
      soImg.data[idx + 1] = Math.min(255, Math.max(0, g));
      soImg.data[idx + 2] = Math.min(255, Math.max(0, b));
      soImg.data[idx + 3] = 255;
    }
  }
  soCtx.putImageData(soImg, 0, 0);
  const soilAlbedo = configureTexture(soilCanvas, true, aniso, 3, 3);

  // 6. 1024px Photorealistic Alpha-Cutout Pinnate Fern Frond Map
  const fernCanvas = document.createElement('canvas');
  fernCanvas.width = HD;
  fernCanvas.height = HD;
  const fCtx = fernCanvas.getContext('2d')!;
  fCtx.clearRect(0, 0, HD, HD);

  // Central rachis stem
  const stemGrad = fCtx.createLinearGradient(0, HD, 0, 0);
  stemGrad.addColorStop(0, '#2a4219');
  stemGrad.addColorStop(1, '#689e33');
  fCtx.strokeStyle = stemGrad;
  fCtx.lineWidth = 10;
  fCtx.lineCap = 'round';
  fCtx.beginPath();
  fCtx.moveTo(HD * 0.5, HD * 0.98);
  fCtx.lineTo(HD * 0.5, HD * 0.04);
  fCtx.stroke();

  // 22 pairs of serrated fern pinnae along the frond
  const pairs = 22;
  for (let i = 0; i < pairs; i++) {
    const t = i / (pairs - 1);
    const y = HD * (0.92 - t * 0.85);
    const envelope = Math.sin(Math.pow(t, 0.72) * Math.PI * 0.95 + 0.12);
    const pinnaLen = (110 + envelope * 355) * (1 - t * 0.25);
    const pinnaW = 24 + envelope * 26;

    for (const side of [-1, 1]) {
      fCtx.save();
      fCtx.translate(HD * 0.5, y);
      fCtx.rotate(side * (-0.28 + t * 0.14));

      const grad = fCtx.createLinearGradient(0, 0, side * pinnaLen, -pinnaW);
      grad.addColorStop(0, '#214718');
      grad.addColorStop(0.45, '#3f7b24');
      grad.addColorStop(1, '#7ab842');
      fCtx.fillStyle = grad;

      // Serrated leaflet silhouette
      fCtx.beginPath();
      fCtx.moveTo(0, 0);
      const lobes = 9;
      for (let l = 1; l <= lobes; l++) {
        const lt = l / lobes;
        const lx = side * pinnaLen * lt;
        const wAt = pinnaW * Math.sin(Math.pow(lt, 0.65) * Math.PI) * 0.85;
        fCtx.lineTo(lx - side * (pinnaLen / lobes) * 0.35, -wAt);
        fCtx.lineTo(lx, -wAt * 0.68);
      }
      fCtx.lineTo(side * pinnaLen, 0);
      for (let l = lobes; l >= 1; l--) {
        const lt = l / lobes;
        const lx = side * pinnaLen * lt;
        const wAt = pinnaW * Math.sin(Math.pow(lt, 0.65) * Math.PI) * 0.85;
        fCtx.lineTo(lx, wAt * 0.68);
        fCtx.lineTo(lx - side * (pinnaLen / lobes) * 0.35, wAt);
      }
      fCtx.closePath();
      fCtx.fill();

      // Central midrib vein on each pinna
      fCtx.strokeStyle = 'rgba(155, 206, 92, 0.42)';
      fCtx.lineWidth = 1.6;
      fCtx.beginPath();
      fCtx.moveTo(0, 0);
      fCtx.lineTo(side * pinnaLen * 0.92, 0);
      fCtx.stroke();

      fCtx.restore();
    }
  }
  const fernFrondMap = configureTexture(fernCanvas, true, aniso, 1, 1, true);

  // 7. 1024px Photorealistic Tropical Rainforest Palm Frond Map (for lush jungle depth)
  const palmCanvas = document.createElement('canvas');
  palmCanvas.width = HD;
  palmCanvas.height = HD;
  const pCtx = palmCanvas.getContext('2d')!;
  pCtx.clearRect(0, 0, HD, HD);

  pCtx.strokeStyle = '#324d22';
  pCtx.lineWidth = 12;
  pCtx.beginPath();
  pCtx.moveTo(HD * 0.5, HD * 0.98);
  pCtx.lineTo(HD * 0.5, HD * 0.04);
  pCtx.stroke();

  const palmCount = 26;
  for (let i = 0; i < palmCount; i++) {
    const t = i / (palmCount - 1);
    const y = HD * (0.94 - t * 0.88);
    const env = Math.sin(Math.pow(t, 0.65) * Math.PI);
    const len = 140 + env * 340;

    for (const side of [-1, 1]) {
      pCtx.save();
      pCtx.translate(HD * 0.5, y);
      pCtx.rotate(side * (-0.36 + t * 0.16));

      const grad = pCtx.createLinearGradient(0, 0, side * len, 0);
      grad.addColorStop(0, '#1e3e17');
      grad.addColorStop(0.5, '#3b6f23');
      grad.addColorStop(1, '#6aa63c');
      pCtx.fillStyle = grad;

      pCtx.beginPath();
      pCtx.moveTo(0, -10);
      pCtx.quadraticCurveTo(side * len * 0.55, -22, side * len, 4);
      pCtx.quadraticCurveTo(side * len * 0.5, 16, 0, 10);
      pCtx.closePath();
      pCtx.fill();
      pCtx.restore();
    }
  }
  const palmFrondMap = configureTexture(palmCanvas, true, aniso, 1, 1, true);

  // 8. Authentic Toco Toucan Beak Gradient Texture (inspired by image_4239b938.png)
  const beakCanvas = document.createElement('canvas');
  beakCanvas.width = 512;
  beakCanvas.height = 512;
  const bkCtx = beakCanvas.getContext('2d')!;
  const bkImg = bkCtx.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const idx = (y * 512 + x) * 4;
      const u = x / 512; // along length from base (0) to tip (1)
      const v = y / 512; // top culmen (0) to lower mandible (1)
      const serration = Math.sin(u * 68) * 0.04;

      // Golden yellow upper culmen transitioning to vibrant tangerine & vermilion-red below
      let r = 248 - v * 28;
      let g = 192 - v * 124 + serration * 40;
      let b = 20 - v * 12;

      // Thin black collar rim at beak base (u < 0.06)
      if (u < 0.05) {
        r = 18;
        g = 18;
        b = 20;
      }
      // Glossy jet-black tip patch on upper beak (like image_4239b938.png!)
      const tipDist = Math.hypot((u - 0.92) * 1.4, (v - 0.28) * 1.9);
      if (tipDist < 0.24 || u > 0.96) {
        const k = Math.min(1, Math.max(0, (0.26 - tipDist) * 14));
        r = r * (1 - k) + 18 * k;
        g = g * (1 - k) + 18 * k;
        b = b * (1 - k) + 22 * k;
      }

      bkImg.data[idx] = Math.min(255, Math.max(0, r));
      bkImg.data[idx + 1] = Math.min(255, Math.max(0, g));
      bkImg.data[idx + 2] = Math.min(255, Math.max(0, b));
      bkImg.data[idx + 3] = 255;
    }
  }
  bkCtx.putImageData(bkImg, 0, 0);
  const toucanBeakMap = configureTexture(beakCanvas, true, aniso, 1, 1, true);

  // 9. Detailed Veined Morpho Butterfly Wing Texture
  const bfCanvas = document.createElement('canvas');
  bfCanvas.width = 512;
  bfCanvas.height = 512;
  const bfCtx = bfCanvas.getContext('2d')!;
  bfCtx.clearRect(0, 0, 512, 512);

  const bfGrad = bfCtx.createRadialGradient(80, 256, 20, 260, 256, 300);
  bfGrad.addColorStop(0, '#5fd6f0');
  bfGrad.addColorStop(0.55, '#2b88ba');
  bfGrad.addColorStop(0.82, '#13242e');
  bfGrad.addColorStop(1, '#0e171b');
  bfCtx.fillStyle = bfGrad;

  bfCtx.beginPath();
  bfCtx.moveTo(40, 220);
  bfCtx.bezierCurveTo(220, 40, 440, 70, 470, 190);
  bfCtx.quadraticCurveTo(430, 280, 340, 290);
  bfCtx.quadraticCurveTo(430, 350, 340, 445);
  bfCtx.bezierCurveTo(210, 470, 90, 390, 40, 300);
  bfCtx.closePath();
  bfCtx.fill();

  // Delicate dark wing veins & white marginal spots
  bfCtx.strokeStyle = 'rgba(10, 16, 18, 0.72)';
  bfCtx.lineWidth = 4;
  [110, 160, 210, 260, 330, 390].forEach((vy) => {
    bfCtx.beginPath();
    bfCtx.moveTo(45, 256);
    bfCtx.quadraticCurveTo(220, (256 + vy) * 0.5, 420, vy);
    bfCtx.stroke();
  });
  const butterflyWingMap = configureTexture(bfCanvas, true, aniso, 1, 1, true);

  // 10. Soft Radial Contact Shadow, Mist Sprite, Rain Splash Ring
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 256;
  const shCtx = shadowCanvas.getContext('2d')!;
  const shGrad = shCtx.createRadialGradient(128, 128, 10, 128, 128, 124);
  shGrad.addColorStop(0, 'rgba(5, 8, 6, 0.78)');
  shGrad.addColorStop(0.55, 'rgba(5, 8, 6, 0.36)');
  shGrad.addColorStop(1, 'rgba(5, 8, 6, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 256, 256);
  const contactShadow = configureTexture(shadowCanvas, true, 1, 1, 1, true);

  const mistCanvas = document.createElement('canvas');
  mistCanvas.width = 256;
  mistCanvas.height = 256;
  const msCtx = mistCanvas.getContext('2d')!;
  const msGrad = msCtx.createRadialGradient(128, 128, 8, 128, 128, 124);
  msGrad.addColorStop(0, 'rgba(232, 242, 236, 0.42)');
  msGrad.addColorStop(0.45, 'rgba(218, 232, 224, 0.18)');
  msGrad.addColorStop(1, 'rgba(218, 232, 224, 0)');
  msCtx.fillStyle = msGrad;
  msCtx.fillRect(0, 0, 256, 256);
  const mistSprite = configureTexture(mistCanvas, true, 1, 1, 1, true);

  const splashCanvas = document.createElement('canvas');
  splashCanvas.width = 128;
  splashCanvas.height = 128;
  const slCtx = splashCanvas.getContext('2d')!;
  slCtx.strokeStyle = 'rgba(220, 242, 236, 0.78)';
  slCtx.lineWidth = 4;
  slCtx.beginPath();
  slCtx.arc(64, 64, 44, 0, Math.PI * 2);
  slCtx.stroke();
  const splashRing = configureTexture(splashCanvas, true, 1, 1, 1, true);

  return {
    mossAlbedo,
    mossBump,
    stoneAlbedo,
    stoneBump,
    spiralStoneAlbedo,
    barkAlbedo,
    barkBump,
    soilAlbedo,
    fernFrondMap,
    palmFrondMap,
    toucanBeakMap,
    butterflyWingMap,
    contactShadow,
    mistSprite,
    splashRing,
    dispose: () => {
      mossAlbedo.dispose();
      mossBump.dispose();
      stoneAlbedo.dispose();
      stoneBump.dispose();
      spiralStoneAlbedo.dispose();
      barkAlbedo.dispose();
      barkBump.dispose();
      soilAlbedo.dispose();
      fernFrondMap.dispose();
      palmFrondMap.dispose();
      toucanBeakMap.dispose();
      butterflyWingMap.dispose();
      contactShadow.dispose();
      mistSprite.dispose();
      splashRing.dispose();
    },
  };
}
