// Deterministic seeded PRNG & value noise + expanded high-volume terrarium terrain

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function hash3(ix: number, iy: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7 + iz * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

export function noise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smooth(x - ix);
  const fz = smooth(z - iz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

export function fbm2D(x: number, z: number, octaves = 5): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * noise2D(x * freq, z * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return value;
}

export function noise3D(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = smooth(x - ix);
  const fy = smooth(y - iy);
  const fz = smooth(z - iz);

  const c000 = hash3(ix, iy, iz);
  const c100 = hash3(ix + 1, iy, iz);
  const c010 = hash3(ix, iy + 1, iz);
  const c110 = hash3(ix + 1, iy + 1, iz);
  const c001 = hash3(ix, iy, iz + 1);
  const c101 = hash3(ix + 1, iy, iz + 1);
  const c011 = hash3(ix, iy + 1, iz + 1);
  const c111 = hash3(ix + 1, iy + 1, iz + 1);

  const x00 = c000 + (c100 - c000) * fx;
  const x10 = c010 + (c110 - c010) * fx;
  const x01 = c001 + (c101 - c001) * fx;
  const x11 = c011 + (c111 - c011) * fx;

  const y0 = x00 + (x10 - x00) * fy;
  const y1 = x01 + (x11 - x01) * fy;

  return y0 + (y1 - y0) * fz;
}

// Expanded voluminous terrarium dimensions
export const TERRARIUM_RADIUS = 4.1;
export const SOIL_PLAYABLE_RADIUS = 3.58;

// Deeper rainforest pool tucked into the front-right mossy hollow
export const POND_CENTER_X = 1.02;
export const POND_CENTER_Z = 1.12;
export const POND_WATER_Y = 0.54;

/**
 * Rich, multi-tiered rainforest floor heightfield inside the expanded base.
 * Rises into a lush mossy bank at the rear (-x, -z) and dips into a dark reflective pool.
 */
export function groundHeightAt(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const normR = Math.min(r / TERRARIUM_RADIUS, 1);

  // Dramatic rear mossy ridge + deep base soil volume
  const backSlope = (-x * 0.22 - z * 0.26) * (1 - normR * 0.35);
  const ridgeMound = Math.exp(-Math.pow((x + 1.1) * 0.55, 2) - Math.pow((z + 1.2) * 0.55, 2)) * 0.62;
  const centerMound = Math.exp(-normR * normR * 1.65) * 0.28;
  const undulation = (fbm2D(x * 0.72 + 11.4, z * 0.72 - 4.7, 5) - 0.5) * 0.44;
  const microBump = (noise2D(x * 2.8 + 2.3, z * 2.8 + 8.1) - 0.5) * 0.08;

  const edgeFalloff = 1 - Math.pow(normR, 3.0) * 0.42;
  let h = 0.74 + (backSlope + ridgeMound + centerMound + undulation + microBump) * edgeFalloff;

  // Carve organic rainforest pond basin
  const dx = (x - POND_CENTER_X) / 1.38;
  const dz = (z - POND_CENTER_Z) / 1.12;
  const pondDist = Math.hypot(dx, dz);
  if (pondDist < 1.32) {
    const t = Math.max(0, 1 - pondDist / 1.32);
    const bowl = t * t * (3 - 2 * t);
    h -= bowl * 0.48;
  }

  return Math.max(0.32, h);
}

export function surfaceHeightAt(x: number, z: number): number {
  return Math.max(groundHeightAt(x, z), POND_WATER_Y);
}
