import type { BasemapId, BBox, LngLat } from '@/lib/types';

export const KECAMATAN_CENTER: LngLat = [109.446, -7.479];
export const KECAMATAN_BOUNDS: [LngLat, LngLat] = [
  [109.415, -7.527],
  [109.478, -7.444],
];

export const KECAMATAN_BBOX: BBox = [109.415, -7.527, 109.478, -7.444];

// 100% free, keyless OpenFreeMap vector basemaps (auto-switches Light Positron ↔ Dark)
export const OPENFREEMAP_POSITRON_STYLE = 'https://tiles.openfreemap.org/styles/positron';
export const OPENFREEMAP_DARK_STYLE = 'https://tiles.openfreemap.org/styles/dark';

export interface CategoryMeta {
  key: string;
  label: string;
  shortLabel: string;
  color: string;
  softBg: string;
  textColor: string;
  minZoom: number;
}

export const CATEGORY_LIST: CategoryMeta[] = [
  {
    key: 'Kesehatan',
    label: 'Kesehatan',
    shortLabel: 'Kesehatan',
    color: '#E11D48',
    softBg: '#FFE4E8',
    textColor: '#BE123C',
    minZoom: 13,
  },
  {
    key: 'Pendidikan',
    label: 'Pendidikan',
    shortLabel: 'Pendidikan',
    color: '#2563EB',
    softBg: '#DBEAFE',
    textColor: '#1D4ED8',
    minZoom: 14,
  },
  {
    key: 'Pemerintahan',
    label: 'Pemerintahan',
    shortLabel: 'Pemerintahan',
    color: '#7C3AED',
    softBg: '#EDE9FE',
    textColor: '#6D28D9',
    minZoom: 13,
  },
  {
    key: 'Peribadatan',
    label: 'Peribadatan',
    shortLabel: 'Ibadah',
    color: '#059669',
    softBg: '#D1FAE5',
    textColor: '#047857',
    minZoom: 14,
  },
  {
    key: 'Komersial & Jasa',
    label: 'Komersial & Jasa',
    shortLabel: 'Komersial',
    color: '#D97706',
    softBg: '#FEF3C7',
    textColor: '#B45309',
    minZoom: 15,
  },
  {
    key: 'Kuliner',
    label: 'Kuliner',
    shortLabel: 'Kuliner',
    color: '#EA580C',
    softBg: '#FFEDD5',
    textColor: '#C2410C',
    minZoom: 15,
  },
  {
    key: 'Olahraga & Rekreasi',
    label: 'Olahraga & Rekreasi',
    shortLabel: 'Olahraga',
    color: '#0891B2',
    softBg: '#CFFAFE',
    textColor: '#0E7490',
    minZoom: 14,
  },
  {
    key: 'Permukiman / Toponimi',
    label: 'Pusat Desa',
    shortLabel: 'Desa',
    color: '#1E293B',
    softBg: '#E2E8F0',
    textColor: '#0F172A',
    minZoom: 11,
  },
  {
    key: 'Fasilitas Lainnya',
    label: 'Fasilitas Lainnya',
    shortLabel: 'Lainnya',
    color: '#64748B',
    softBg: '#F1F5F9',
    textColor: '#475569',
    minZoom: 15,
  },
];

export const CATEGORY_MAP: Record<string, CategoryMeta> = Object.fromEntries(
  CATEGORY_LIST.map((c) => [c.key, c])
);

export function getCategoryMeta(key: string): CategoryMeta {
  return (
    CATEGORY_MAP[key] ?? {
      key,
      label: key,
      shortLabel: key,
      color: '#4F3CC9',
      softBg: '#F3F1FC',
      textColor: '#3B28B5',
      minZoom: 13,
    }
  );
}

export const BASEMAP_OPTIONS: {
  id: BasemapId;
  label: string;
  description: string;
}[] = [
  {
    id: 'light',
    label: 'Minimal',
    description: 'OpenFreeMap Vector (Otomatis Terang/Gelap)',
  },
  {
    id: 'satellite',
    label: 'Satelit',
    description: 'Esri World Imagery (Tanpa API Key)',
  },
  {
    id: 'osm',
    label: 'OSM',
    description: 'OpenStreetMap Standard (Tanpa API Key)',
  },
];

export const RASTER_OVERLAY_BASEMAPS: {
  id: Exclude<BasemapId, 'light'>;
  tiles: string[];
  attribution: string;
  tileSize: number;
  maxzoom: number;
}[] = [
  {
    id: 'satellite',
    tiles: [
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    ],
    attribution: '© Esri World Imagery',
    tileSize: 256,
    maxzoom: 19,
  },
  {
    id: 'osm',
    tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
    attribution: '© OpenStreetMap contributors',
    tileSize: 256,
    maxzoom: 19,
  },
];

export const EMPTY_FC = {
  type: 'FeatureCollection' as const,
  features: [],
};

export function formatDistance(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2)} km`;
  }
  return `${Math.round(meters)} m`;
}
