import { TerrariumPreset } from '../types/terrarium';

export const TERRARIUM_PRESETS: TerrariumPreset[] = [
  {
    id: 'enchanted-rainforest',
    name: 'Enchanted Canopy',
    vessel: 'cloche',
    atmosphere: {
      timeOfDay: 11.2,
      mist: 0.56,
      rain: 0.64,
    },
    items: [
      // Hollow mossy driftwood centerpiece with bark beetles & epiphytic fern
      { category: 'driftwood', variant: 0, x: -0.95, z: -0.45, rotation: 0.42, scale: 1.15, seed: 101 },
      // Gnarled root arch framing the misty rear ridge
      { category: 'driftwood', variant: 1, x: 1.15, z: -1.65, rotation: -0.55, scale: 1.05, seed: 145 },
      // Water lily floating gracefully in the expanded reflective pool (1.02, 1.12)
      { category: 'orchid', variant: 1, x: 1.02, z: 1.12, rotation: 0.35, scale: 1.08, seed: 199 },
      // Rain-kissed Cattleya orchids along the banks
      { category: 'orchid', variant: 0, x: -1.65, z: 0.72, rotation: 0.85, scale: 1.1, seed: 244 },
      { category: 'orchid', variant: 0, x: 0.52, z: -1.45, rotation: -0.5, scale: 1.0, seed: 277 },
      { category: 'orchid', variant: 2, x: 2.25, z: 0.15, rotation: 1.2, scale: 1.04, seed: 298 },
      // Spiral moss-etched sanctuary boulder
      { category: 'stone', variant: 0, x: -0.32, z: 1.15, rotation: -0.65, scale: 1.05, seed: 204 },
      // Granite river boulders bordering the pool & clearing
      { category: 'stone', variant: 1, x: 2.25, z: 1.1, rotation: 1.4, scale: 0.96, seed: 312 },
      { category: 'stone', variant: 2, x: -2.25, z: -0.95, rotation: 0.55, scale: 1.05, seed: 345 },
      // Lush arching Sword & Maidenhair Ferns filling the expanded globe
      { category: 'fern', variant: 0, x: -2.05, z: -1.85, rotation: 0.35, scale: 1.25, seed: 418 },
      { category: 'fern', variant: 0, x: 1.85, z: -1.75, rotation: -1.1, scale: 1.12, seed: 522 },
      { category: 'fern', variant: 1, x: -0.35, z: -2.35, rotation: 0.8, scale: 1.18, seed: 633 },
      { category: 'fern', variant: 0, x: 2.45, z: -0.65, rotation: -0.4, scale: 1.08, seed: 688 },
      { category: 'fern', variant: 2, x: -2.15, z: 1.45, rotation: 2.1, scale: 1.02, seed: 744 },
      // Velvet moss cushions carpeting the soil & stone margins
      { category: 'moss', variant: 0, x: -1.15, z: 2.15, rotation: 0.4, scale: 1.25, seed: 801 },
      { category: 'moss', variant: 1, x: -2.55, z: -0.08, rotation: 1.7, scale: 1.15, seed: 809 },
      { category: 'moss', variant: 2, x: 2.1, z: -0.95, rotation: -0.9, scale: 1.12, seed: 823 },
      { category: 'moss', variant: 0, x: 0.15, z: 2.45, rotation: 1.1, scale: 1.12, seed: 865 },
    ],
  },
  {
    id: 'orchid-mist',
    name: 'Orchid Mist',
    vessel: 'wardian',
    atmosphere: {
      timeOfDay: 15.8,
      mist: 0.62,
      rain: 0.52,
    },
    items: [
      { category: 'driftwood', variant: 1, x: -0.45, z: -0.55, rotation: 0.25, scale: 1.2, seed: 112 },
      { category: 'orchid', variant: 0, x: -1.25, z: 0.45, rotation: 0.4, scale: 1.18, seed: 318 },
      { category: 'orchid', variant: 0, x: 0.55, z: -0.82, rotation: 1.1, scale: 1.1, seed: 356 },
      { category: 'orchid', variant: 2, x: -1.85, z: -1.25, rotation: -0.7, scale: 1.1, seed: 372 },
      { category: 'orchid', variant: 1, x: 1.02, z: 1.12, rotation: -0.4, scale: 1.04, seed: 388 },
      { category: 'fern', variant: 0, x: -1.85, z: -1.95, rotation: 0.7, scale: 1.28, seed: 223 },
      { category: 'fern', variant: 0, x: 1.75, z: -1.55, rotation: -0.5, scale: 1.16, seed: 334 },
      { category: 'fern', variant: 1, x: -2.35, z: 0.65, rotation: 1.4, scale: 1.12, seed: 445 },
      { category: 'stone', variant: 1, x: 2.15, z: 0.25, rotation: 0.9, scale: 1.0, seed: 667 },
      { category: 'stone', variant: 0, x: -0.4, z: 1.65, rotation: 2.1, scale: 0.96, seed: 699 },
      { category: 'moss', variant: 0, x: -1.45, z: 1.85, rotation: 0.2, scale: 1.26, seed: 778 },
      { category: 'moss', variant: 1, x: 0.12, z: 0.15, rotation: 2.4, scale: 1.15, seed: 889 },
    ],
  },
  {
    id: 'lily-sanctuary',
    name: 'Lily Sanctuary',
    vessel: 'dish',
    atmosphere: {
      timeOfDay: 8.6,
      mist: 0.48,
      rain: 0.74,
    },
    items: [
      { category: 'orchid', variant: 1, x: 1.02, z: 1.12, rotation: 0.8, scale: 1.14, seed: 141 },
      { category: 'orchid', variant: 2, x: -1.25, z: 0.95, rotation: -0.6, scale: 1.12, seed: 162 },
      { category: 'stone', variant: 2, x: -1.15, z: -0.75, rotation: 0.3, scale: 1.25, seed: 151 },
      { category: 'stone', variant: 0, x: 2.05, z: -0.35, rotation: -0.8, scale: 1.04, seed: 252 },
      { category: 'driftwood', variant: 2, x: 0.55, z: -1.65, rotation: -0.35, scale: 1.12, seed: 454 },
      { category: 'moss', variant: 1, x: -0.25, z: 1.55, rotation: 0.5, scale: 1.22, seed: 555 },
      { category: 'moss', variant: 0, x: 2.35, z: -1.1, rotation: 1.3, scale: 1.12, seed: 656 },
      { category: 'fern', variant: 1, x: -2.05, z: -1.75, rotation: 0.2, scale: 1.15, seed: 858 },
      { category: 'fern', variant: 2, x: -2.4, z: 0.55, rotation: 1.1, scale: 1.08, seed: 959 },
    ],
  },
];
