export type ItemCategory = 'fern' | 'moss' | 'orchid' | 'stone' | 'driftwood';

export type VesselStyle = 'wardian' | 'cloche' | 'dish';

export type CameraPreset = 'hero' | 'macro' | 'canopy';

export type ToolMode = 'select' | 'place';

export interface TerrariumItemData {
  id: string;
  category: ItemCategory;
  variant: number; // 0, 1, 2
  x: number;
  z: number;
  rotation: number; // radians
  scale: number; // 0.55 - 1.65
  seed: number;
}

export interface AtmosphereSettings {
  timeOfDay: number; // 5.5 (dawn) to 21.0 (twilight)
  mist: number; // 0 to 1
  rain: number; // 0.2 (constant enchanted drizzle) to 1.0 (tropical downpour)
}

export interface CategoryCatalogEntry {
  category: ItemCategory;
  label: string;
  variants: string[];
}

export const CATALOG: CategoryCatalogEntry[] = [
  {
    category: 'fern',
    label: 'Fern',
    variants: ['Sword Fern', 'Maidenhair', 'Fiddleheads'],
  },
  {
    category: 'moss',
    label: 'Moss',
    variants: ['Velvet Cushion', 'Star Moss', 'Lichen Carpet'],
  },
  {
    category: 'orchid',
    label: 'Bloom',
    variants: ['Cattleya Orchid', 'Water Lily', 'Rain Bromeliad'],
  },
  {
    category: 'stone',
    label: 'Stone',
    variants: ['Spiral Rune', 'Granite Boulder', 'Slate Cairn'],
  },
  {
    category: 'driftwood',
    label: 'Driftwood',
    variants: ['Hollow Moss Log', 'Gnarled Arch', 'Twisted Branch'],
  },
];

export interface TerrariumPreset {
  id: string;
  name: string;
  vessel: VesselStyle;
  atmosphere: AtmosphereSettings;
  items: Omit<TerrariumItemData, 'id'>[];
}
