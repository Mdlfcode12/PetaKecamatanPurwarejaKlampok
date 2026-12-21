'use client';

import React, { useEffect, useRef, useState } from 'react';
import maplibregl, {
  type Map as MapLibreMap,
  type GeoJSONSource,
  type ExpressionSpecification,
} from 'maplibre-gl';
import type { FeatureCollection, Geometry } from 'geojson';
import {
  Bookmark,
  ChevronRight,
  Compass,
  Layers,
  Loader2,
  Minus,
  Moon,
  Plus,
  Search,
  Sun,
  X,
} from 'lucide-react';
import type {
  BasemapId,
  BBox,
  FacilityProps,
  LayerVisibility,
  LngLat,
  RoadProps,
  SearchResultItem,
  ThemeMode,
  VillageProps,
  WaterwayProps,
} from '@/lib/types';
import {
  BASEMAP_OPTIONS,
  CATEGORY_MAP,
  EMPTY_FC,
  KECAMATAN_BOUNDS,
  KECAMATAN_CENTER,
  OPENFREEMAP_DARK_STYLE,
  OPENFREEMAP_POSITRON_STYLE,
  RASTER_OVERLAY_BASEMAPS,
  formatDistance,
  getCategoryMeta,
} from './mapStyles';

export interface MapFlyTarget {
  center?: LngLat;
  bbox?: BBox;
  zoom?: number;
  nonce: number;
}

interface MapViewProps {
  batasDesa: FeatureCollection<Geometry, VillageProps> | null;
  jalan: FeatureCollection<Geometry, RoadProps> | null;
  perairan: FeatureCollection<Geometry, WaterwayProps> | null;
  fasilitas: FeatureCollection<Geometry, FacilityProps> | null;
  visibility: LayerVisibility;
  basemap: BasemapId;
  onBasemapChange: (id: BasemapId) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  selectedVillageCode: string;
  onSelectVillage: (kodeDesa: string) => void;
  activeCategory: string;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  searchResults: SearchResultItem[];
  isSearching: boolean;
  selectedItem: SearchResultItem | null;
  onSelectEntity: (item: SearchResultItem) => void;
  flyTarget: MapFlyTarget | null;
  connector: {
    from: LngLat;
    to: LngLat;
    distanceM: number;
    etaMin: number;
  } | null;
  onResetView: () => void;
  villages: VillageProps[];
}

function buildFacilityVisibilityFilter(
  activeCategory: string,
  selectedVillageCode: string
): ExpressionSpecification | null {
  const clauses: ExpressionSpecification[] = [];
  if (activeCategory) {
    clauses.push(['==', ['get', 'kategori'], activeCategory]);
  }
  if (selectedVillageCode) {
    clauses.push(['==', ['get', 'kode_desa'], selectedVillageCode]);
  }
  if (clauses.length === 0) return null;
  if (clauses.length === 1) return clauses[0];
  return ['all', ...clauses] as ExpressionSpecification;
}

function addOverlayBasemapsAndDataLayers(
  map: MapLibreMap,
  initialBasemap: BasemapId,
  isDark: boolean
): void {
  if (map.getSource('src-batas-desa')) return;

  // Raster overlay basemaps (Satelit Esri & OSM) sit right above OpenFreeMap vector base
  for (const bm of RASTER_OVERLAY_BASEMAPS) {
    const srcId = `basemap-${bm.id}`;
    const lyrId = `basemap-layer-${bm.id}`;
    if (!map.getSource(srcId)) {
      map.addSource(srcId, {
        type: 'raster',
        tiles: bm.tiles,
        tileSize: bm.tileSize,
        maxzoom: bm.maxzoom,
        attribution: bm.attribution,
      });
    }
    if (!map.getLayer(lyrId)) {
      map.addLayer({
        id: lyrId,
        type: 'raster',
        source: srcId,
        layout: {
          visibility: initialBasemap === bm.id ? 'visible' : 'none',
        },
        paint: { 'raster-opacity': 1 },
      });
    }
  }

  // Thematic GeoJSON sources
  map.addSource('src-batas-desa', { type: 'geojson', data: EMPTY_FC });
  map.addSource('src-bangunan', { type: 'geojson', data: EMPTY_FC });
  map.addSource('src-perairan', { type: 'geojson', data: EMPTY_FC });
  map.addSource('src-jalan', { type: 'geojson', data: EMPTY_FC });
  map.addSource('src-fasilitas', { type: 'geojson', data: EMPTY_FC });
  map.addSource('src-connector', { type: 'geojson', data: EMPTY_FC });

  const haloColor = isDark ? '#0F172A' : '#FFFFFF';
  const strokeRing = isDark ? '#0F172A' : '#FFFFFF';

  // 1. Batas Desa fill highlight + dashed rose outline
  map.addLayer({
    id: 'batas-desa-fill',
    type: 'fill',
    source: 'src-batas-desa',
    paint: {
      'fill-color': isDark ? '#818CF8' : '#4F3CC9',
      'fill-opacity': isDark ? 0.14 : 0.09,
    },
    filter: ['==', ['get', 'kode_desa'], '__NONE__'],
  });

  map.addLayer({
    id: 'batas-desa-fill-hit',
    type: 'fill',
    source: 'src-batas-desa',
    paint: {
      'fill-color': '#4F3CC9',
      'fill-opacity': 0.01,
    },
  });

  map.addLayer({
    id: 'batas-desa-line',
    type: 'line',
    source: 'src-batas-desa',
    paint: {
      'line-color': isDark ? '#FB7185' : '#E11D48',
      'line-width': ['interpolate', ['linear'], ['zoom'], 11, 1.15, 15, 1.9],
      'line-dasharray': [2.5, 2],
      'line-opacity': isDark ? 0.82 : 0.78,
    },
  });

  map.addLayer({
    id: 'batas-desa-selected-line',
    type: 'line',
    source: 'src-batas-desa',
    paint: {
      'line-color': isDark ? '#818CF8' : '#4F3CC9',
      'line-width': 2.6,
      'line-opacity': 0.95,
    },
    filter: ['==', ['get', 'kode_desa'], '__NONE__'],
  });

  // 2. Bangunan (loaded dynamically via BBOX at zoom >= 13.8)
  map.addLayer({
    id: 'bangunan-fill',
    type: 'fill',
    source: 'src-bangunan',
    minzoom: 13.8,
    paint: {
      'fill-color': [
        'match',
        ['get', 'kategori'],
        'Komersial & Jasa',
        '#F59E0B',
        'Fasilitas Ibadah',
        '#10B981',
        'Pendidikan',
        '#3B82F6',
        'Kesehatan',
        '#F43F5E',
        'Pemerintahan & Publik',
        '#8B5CF6',
        isDark ? '#57493B' : '#DEC7AE',
      ],
      'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13.8, 0.58, 15.5, 0.86],
    },
  });

  map.addLayer({
    id: 'bangunan-outline',
    type: 'line',
    source: 'src-bangunan',
    minzoom: 15.2,
    paint: {
      'line-color': isDark ? '#8B745B' : '#9C7D5C',
      'line-width': 0.55,
      'line-opacity': 0.65,
    },
  });

  // 3. Perairan
  map.addLayer({
    id: 'perairan-sungai-casing',
    type: 'line',
    source: 'src-perairan',
    filter: ['==', ['get', 'jenis'], 'Sungai Utama'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': isDark ? '#0C4A6E' : '#BAE6FD',
      'line-width': ['interpolate', ['linear'], ['zoom'], 11, 2.4, 14, 4.2, 16, 7.2],
    },
  });

  map.addLayer({
    id: 'perairan-sungai',
    type: 'line',
    source: 'src-perairan',
    filter: ['==', ['get', 'jenis'], 'Sungai Utama'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': isDark ? '#38BDF8' : '#0284C7',
      'line-width': ['interpolate', ['linear'], ['zoom'], 11, 1.3, 14, 2.2, 16, 4.0],
    },
  });

  map.addLayer({
    id: 'perairan-anak',
    type: 'line',
    source: 'src-perairan',
    minzoom: 13.2,
    filter: ['==', ['get', 'jenis'], 'Anak Sungai'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': isDark ? '#7DD3FC' : '#38BDF8',
      'line-width': ['interpolate', ['linear'], ['zoom'], 13.2, 1.1, 16, 2.3],
    },
  });

  map.addLayer({
    id: 'perairan-irigasi',
    type: 'line',
    source: 'src-perairan',
    minzoom: 14.3,
    filter: ['in', ['get', 'jenis'], ['literal', ['Saluran Irigasi / Kanal', 'Saluran Drainase']]],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': isDark ? '#38BDF8' : '#0EA5E9',
      'line-width': 1.2,
      'line-dasharray': [2, 1.4],
    },
  });

  // 4. Jalan (Google Maps style progressive hierarchy)
  map.addLayer({
    id: 'jalan-setapak',
    type: 'line',
    source: 'src-jalan',
    minzoom: 14.5,
    filter: ['==', ['get', 'kelas_jalan'], 'Jalan Setapak'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': isDark ? '#D97706' : '#B45309',
      'line-width': ['interpolate', ['linear'], ['zoom'], 14.5, 0.9, 17, 1.5],
      'line-dasharray': [2, 1.5],
    },
  });

  map.addLayer({
    id: 'jalan-akses-casing',
    type: 'line',
    source: 'src-jalan',
    minzoom: 14.8,
    filter: ['==', ['get', 'kelas_jalan'], 'Jalan Akses'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': isDark ? '#1E293B' : '#94A3B8',
      'line-width': ['interpolate', ['linear'], ['zoom'], 14.8, 1.5, 17, 3.2],
    },
  });

  map.addLayer({
    id: 'jalan-akses',
    type: 'line',
    source: 'src-jalan',
    minzoom: 14.5,
    filter: ['==', ['get', 'kelas_jalan'], 'Jalan Akses'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': isDark ? '#64748B' : '#F1F5F9',
      'line-width': ['interpolate', ['linear'], ['zoom'], 14.5, 0.8, 17, 2.0],
    },
  });

  map.addLayer({
    id: 'jalan-lingkungan-casing',
    type: 'line',
    source: 'src-jalan',
    minzoom: 14.6,
    filter: ['==', ['get', 'kelas_jalan'], 'Jalan Lingkungan'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': isDark ? '#1E293B' : '#64748B',
      'line-width': ['interpolate', ['linear'], ['zoom'], 14.6, 2.2, 17, 4.8],
      'line-opacity': 0.8,
    },
  });

  map.addLayer({
    id: 'jalan-lingkungan',
    type: 'line',
    source: 'src-jalan',
    minzoom: 13.0,
    filter: ['==', ['get', 'kelas_jalan'], 'Jalan Lingkungan'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': isDark
        ? ['interpolate', ['linear'], ['zoom'], 13.0, '#64748B', 14.6, '#CBD5E1']
        : ['interpolate', ['linear'], ['zoom'], 13.0, '#64748B', 14.6, '#FFFFFF'],
      'line-width': ['interpolate', ['linear'], ['zoom'], 13.0, 0.9, 14.6, 1.4, 17, 3.4],
    },
  });

  map.addLayer({
    id: 'jalan-kolektor-casing',
    type: 'line',
    source: 'src-jalan',
    filter: ['==', ['get', 'kelas_jalan'], 'Jalan Kolektor'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': isDark ? '#78350F' : '#B45309',
      'line-width': ['interpolate', ['linear'], ['zoom'], 11, 2.0, 14, 3.6, 17, 6.2],
      'line-opacity': 0.88,
    },
  });

  map.addLayer({
    id: 'jalan-kolektor',
    type: 'line',
    source: 'src-jalan',
    filter: ['==', ['get', 'kelas_jalan'], 'Jalan Kolektor'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': '#FBBF24',
      'line-width': ['interpolate', ['linear'], ['zoom'], 11, 1.2, 14, 2.3, 17, 4.4],
    },
  });

  map.addLayer({
    id: 'jalan-utama-casing',
    type: 'line',
    source: 'src-jalan',
    filter: ['==', ['get', 'kelas_jalan'], 'Jalan Utama'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': isDark ? '#7F1D1D' : '#991B1B',
      'line-width': ['interpolate', ['linear'], ['zoom'], 11, 2.8, 14, 4.8, 17, 7.8],
    },
  });

  map.addLayer({
    id: 'jalan-utama',
    type: 'line',
    source: 'src-jalan',
    filter: ['==', ['get', 'kelas_jalan'], 'Jalan Utama'],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': isDark ? '#F87171' : '#EF4444',
      'line-width': ['interpolate', ['linear'], ['zoom'], 11, 1.7, 14, 3.2, 17, 5.6],
    },
  });

  // 5. Connector route line
  map.addLayer({
    id: 'connector-line-casing',
    type: 'line',
    source: 'src-connector',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': haloColor,
      'line-width': 6.5,
      'line-opacity': 0.85,
    },
  });

  map.addLayer({
    id: 'connector-line',
    type: 'line',
    source: 'src-connector',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': isDark ? '#818CF8' : '#4F3CC9',
      'line-width': 3.5,
    },
  });

  // 6. Labels using verified OpenFreeMap Noto Sans fonts
  map.addLayer({
    id: 'perairan-label',
    type: 'symbol',
    source: 'src-perairan',
    minzoom: 12.6,
    filter: ['has', 'nama_perairan'],
    layout: {
      'symbol-placement': 'line',
      'text-field': ['get', 'nama_perairan'],
      'text-font': ['Noto Sans Italic'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 12.6, 10, 16, 12],
    },
    paint: {
      'text-color': isDark ? '#7DD3FC' : '#0369A1',
      'text-halo-color': haloColor,
      'text-halo-width': 1.5,
    },
  });

  map.addLayer({
    id: 'jalan-label',
    type: 'symbol',
    source: 'src-jalan',
    minzoom: 13.5,
    filter: ['has', 'nama_jalan'],
    layout: {
      'symbol-placement': 'line',
      'text-field': ['get', 'nama_jalan'],
      'text-font': ['Noto Sans Bold'],
      'text-size': ['interpolate', ['linear'], ['zoom'], 13.5, 10, 16, 12],
    },
    paint: {
      'text-color': isDark ? '#FCA5A5' : '#7F1D1D',
      'text-halo-color': haloColor,
      'text-halo-width': 1.6,
    },
  });

  // 7. Titik Fasilitas — 4 progressive zoom tiers
  const tierColorExpr: ExpressionSpecification = [
    'match',
    ['get', 'kategori'],
    'Kesehatan',
    CATEGORY_MAP['Kesehatan'].color,
    'Pemerintahan',
    CATEGORY_MAP['Pemerintahan'].color,
    'Pendidikan',
    CATEGORY_MAP['Pendidikan'].color,
    'Peribadatan',
    CATEGORY_MAP['Peribadatan'].color,
    'Olahraga & Rekreasi',
    CATEGORY_MAP['Olahraga & Rekreasi'].color,
    'Komersial & Jasa',
    CATEGORY_MAP['Komersial & Jasa'].color,
    'Kuliner',
    CATEGORY_MAP['Kuliner'].color,
    'Permukiman / Toponimi',
    isDark ? '#E2E8F0' : CATEGORY_MAP['Permukiman / Toponimi'].color,
    CATEGORY_MAP['Fasilitas Lainnya'].color,
  ];

  map.addLayer({
    id: 'fasilitas-tier1',
    type: 'circle',
    source: 'src-fasilitas',
    filter: ['==', ['get', 'kategori'], 'Permukiman / Toponimi'],
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 11, 4.2, 15, 5.8],
      'circle-color': isDark ? '#F8FAFC' : '#1E293B',
      'circle-stroke-color': strokeRing,
      'circle-stroke-width': 1.8,
    },
  });

  map.addLayer({
    id: 'fasilitas-tier2',
    type: 'circle',
    source: 'src-fasilitas',
    minzoom: 12.8,
    filter: ['in', ['get', 'kategori'], ['literal', ['Kesehatan', 'Pemerintahan']]],
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 12.8, 5.5, 16, 7.5],
      'circle-color': tierColorExpr,
      'circle-stroke-color': strokeRing,
      'circle-stroke-width': 2,
    },
  });

  map.addLayer({
    id: 'fasilitas-tier3',
    type: 'circle',
    source: 'src-fasilitas',
    minzoom: 13.9,
    filter: [
      'in',
      ['get', 'kategori'],
      ['literal', ['Pendidikan', 'Peribadatan', 'Olahraga & Rekreasi']],
    ],
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 13.9, 5.0, 16, 6.8],
      'circle-color': tierColorExpr,
      'circle-stroke-color': strokeRing,
      'circle-stroke-width': 1.8,
    },
  });

  map.addLayer({
    id: 'fasilitas-tier4',
    type: 'circle',
    source: 'src-fasilitas',
    minzoom: 14.9,
    filter: [
      'in',
      ['get', 'kategori'],
      ['literal', ['Komersial & Jasa', 'Kuliner', 'Fasilitas Lainnya']],
    ],
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 14.9, 4.6, 17, 6.4],
      'circle-color': tierColorExpr,
      'circle-stroke-color': strokeRing,
      'circle-stroke-width': 1.6,
    },
  });

  // Labels per tier with dark-mode-aware colors & halos
  map.addLayer({
    id: 'fasilitas-label-tier1',
    type: 'symbol',
    source: 'src-fasilitas',
    filter: ['==', ['get', 'kategori'], 'Permukiman / Toponimi'],
    layout: {
      'text-field': ['get', 'nama'],
      'text-font': ['Noto Sans Bold'],
      'text-size': 11.5,
      'text-offset': [0, 1.05],
      'text-anchor': 'top',
    },
    paint: {
      'text-color': isDark ? '#F8FAFC' : '#0F172A',
      'text-halo-color': haloColor,
      'text-halo-width': 1.8,
    },
  });

  map.addLayer({
    id: 'fasilitas-label-tier2',
    type: 'symbol',
    source: 'src-fasilitas',
    minzoom: 13.2,
    filter: ['in', ['get', 'kategori'], ['literal', ['Kesehatan', 'Pemerintahan']]],
    layout: {
      'text-field': ['get', 'nama'],
      'text-font': ['Noto Sans Bold'],
      'text-size': 10.5,
      'text-offset': [0, 1.1],
      'text-anchor': 'top',
      'text-max-width': 12,
    },
    paint: {
      'text-color': [
        'match',
        ['get', 'kategori'],
        'Kesehatan',
        isDark ? '#FDA4AF' : '#BE123C',
        'Pemerintahan',
        isDark ? '#C4B5FD' : '#6D28D9',
        isDark ? '#F8FAFC' : '#0F172A',
      ],
      'text-halo-color': haloColor,
      'text-halo-width': 1.6,
    },
  });

  map.addLayer({
    id: 'fasilitas-label-tier3',
    type: 'symbol',
    source: 'src-fasilitas',
    minzoom: 14.3,
    filter: [
      'in',
      ['get', 'kategori'],
      ['literal', ['Pendidikan', 'Peribadatan', 'Olahraga & Rekreasi']],
    ],
    layout: {
      'text-field': ['get', 'nama'],
      'text-font': ['Noto Sans Regular'],
      'text-size': 10,
      'text-offset': [0, 1.05],
      'text-anchor': 'top',
      'text-max-width': 12,
    },
    paint: {
      'text-color': [
        'match',
        ['get', 'kategori'],
        'Pendidikan',
        isDark ? '#93C5FD' : '#1D4ED8',
        'Peribadatan',
        isDark ? '#6EE7B7' : '#047857',
        isDark ? '#67E8F9' : '#0E7490',
      ],
      'text-halo-color': haloColor,
      'text-halo-width': 1.5,
    },
  });

  map.addLayer({
    id: 'fasilitas-label-tier4',
    type: 'symbol',
    source: 'src-fasilitas',
    minzoom: 15.4,
    filter: [
      'in',
      ['get', 'kategori'],
      ['literal', ['Komersial & Jasa', 'Kuliner', 'Fasilitas Lainnya']],
    ],
    layout: {
      'text-field': ['get', 'nama'],
      'text-font': ['Noto Sans Regular'],
      'text-size': 9.5,
      'text-offset': [0, 1.0],
      'text-anchor': 'top',
      'text-max-width': 11,
    },
    paint: {
      'text-color': [
        'match',
        ['get', 'kategori'],
        'Komersial & Jasa',
        isDark ? '#FCD34D' : '#B45309',
        'Kuliner',
        isDark ? '#FDBA74' : '#C2410C',
        isDark ? '#CBD5E1' : '#475569',
      ],
      'text-halo-color': haloColor,
      'text-halo-width': 1.4,
    },
  });
}

export default function MapView({
  batasDesa,
  jalan,
  perairan,
  fasilitas,
  visibility,
  basemap,
  onBasemapChange,
  theme,
  onToggleTheme,
  selectedVillageCode,
  onSelectVillage,
  activeCategory,
  searchQuery,
  onSearchQueryChange,
  searchResults,
  isSearching,
  selectedItem,
  onSelectEntity,
  flyTarget,
  connector,
  onResetView,
  villages,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const pulseMarkerRef = useRef<maplibregl.Marker | null>(null);
  const badgeMarkerRef = useRef<maplibregl.Marker | null>(null);
  const secondaryMarkerRef = useRef<maplibregl.Marker | null>(null);
  const bldgAbortRef = useRef<AbortController | null>(null);
  const bldgTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const visibilityRef = useRef(visibility);
  visibilityRef.current = visibility;
  const basemapRef = useRef(basemap);
  basemapRef.current = basemap;
  const appliedThemeRef = useRef<ThemeMode>(theme);

  const [styleRevision, setStyleRevision] = useState(0);
  const [villageMenuOpen, setVillageMenuOpen] = useState(false);
  const [basemapMenuOpen, setBasemapMenuOpen] = useState(false);
  const [mapSearchOpen, setMapSearchOpen] = useState(false);
  const [mapSearchIdx, setMapSearchIdx] = useState(0);
  const [currentZoom, setCurrentZoom] = useState(12.4);

  const onSelectEntityRef = useRef(onSelectEntity);
  onSelectEntityRef.current = onSelectEntity;

  useEffect(() => {
    setMapSearchIdx(0);
  }, [searchResults]);

  // Initialize MapLibre once with keyless OpenFreeMap vector style matching initial theme
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialTheme = theme;
    appliedThemeRef.current = initialTheme;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: initialTheme === 'dark' ? OPENFREEMAP_DARK_STYLE : OPENFREEMAP_POSITRON_STYLE,
      center: KECAMATAN_CENTER,
      zoom: 12.4,
      minZoom: 10.5,
      maxZoom: 19,
      attributionControl: { compact: true },
    });

    map.on('load', () => {
      addOverlayBasemapsAndDataLayers(map, basemapRef.current, initialTheme === 'dark');
      setStyleRevision(1);
      map.fitBounds(KECAMATAN_BOUNDS, {
        padding: { top: 76, bottom: 135, left: 36, right: 36 },
        duration: 0,
      });
    });

    const scheduleBuildings = () => {
      const z = map.getZoom();
      setCurrentZoom(z);
      if (bldgTimerRef.current) clearTimeout(bldgTimerRef.current);
      if (z < 13.8 || !visibilityRef.current.bangunan) return;

      bldgTimerRef.current = setTimeout(async () => {
        const src = map.getSource('src-bangunan') as GeoJSONSource | undefined;
        if (!src) return;
        const b = map.getBounds();
        const bboxStr = `${b.getWest().toFixed(5)},${b.getSouth().toFixed(5)},${b.getEast().toFixed(5)},${b.getNorth().toFixed(5)}`;
        bldgAbortRef.current?.abort();
        const ac = new AbortController();
        bldgAbortRef.current = ac;
        try {
          const res = await fetch(`/api/layers/bangunan?bbox=${bboxStr}`, { signal: ac.signal });
          if (!res.ok) return;
          const json = await res.json();
          src.setData(json);
        } catch {
          // Ignore aborted fetches
        }
      }, 220);
    };

    map.on('moveend', scheduleBuildings);

    const poiLayers = ['fasilitas-tier1', 'fasilitas-tier2', 'fasilitas-tier3', 'fasilitas-tier4'];
    map.on('mousemove', (e) => {
      const availPoi = poiLayers.filter((l) => map.getLayer(l));
      if (availPoi.length === 0) return;
      const hits = map.queryRenderedFeatures(e.point, { layers: availPoi });
      map.getCanvas().style.cursor = hits.length > 0 ? 'pointer' : '';
    });

    map.on('click', (e) => {
      setMapSearchOpen(false);
      setVillageMenuOpen(false);
      setBasemapMenuOpen(false);

      const availPoi = poiLayers.filter((l) => map.getLayer(l));
      const poiHits = map.queryRenderedFeatures(e.point, { layers: availPoi });
      if (poiHits.length > 0) {
        const f = poiHits[0];
        const p = f.properties as Record<string, unknown>;
        const coords =
          f.geometry.type === 'Point'
            ? (f.geometry.coordinates as [number, number])
            : [e.lngLat.lng, e.lngLat.lat];
        onSelectEntityRef.current({
          entityType: 'fasilitas',
          id: `fasilitas-${p.id ?? f.id}`,
          title: String(p.nama ?? 'Tanpa Nama'),
          subtitle: `${String(p.sub_kategori ?? '')} · Desa ${String(p.nama_desa ?? '')}`,
          kategori: String(p.kategori ?? 'Fasilitas Lainnya'),
          subKategori: String(p.sub_kategori ?? ''),
          namaDesa: String(p.nama_desa ?? ''),
          kodeDesa: String(p.kode_desa ?? ''),
          alamat: p.alamat ? String(p.alamat) : null,
          telepon: p.telepon ? String(p.telepon) : null,
          sumberData: String(p.sumber_data ?? ''),
          center: [coords[0], coords[1]],
        });
        return;
      }

      const roadLayers = ['jalan-utama', 'jalan-kolektor', 'jalan-lingkungan'].filter((l) =>
        map.getLayer(l)
      );
      const roadHits = map.queryRenderedFeatures(e.point, { layers: roadLayers });
      if (roadHits.length > 0) {
        const p = roadHits[0].properties as Record<string, unknown>;
        const label = p.nama_jalan
          ? String(p.nama_jalan)
          : `${String(p.kelas_jalan ?? 'Jalan')} (${String(p.nama_desa ?? '')})`;
        onSelectEntityRef.current({
          entityType: 'jalan',
          id: `jalan-${p.id ?? roadHits[0].id}`,
          title: label,
          subtitle: `${String(p.kelas_jalan ?? '')} · Desa ${String(p.nama_desa ?? '')}`,
          kategori: 'Jaringan Jalan',
          subKategori: String(p.kelas_jalan ?? ''),
          namaDesa: String(p.nama_desa ?? ''),
          kodeDesa: String(p.kode_desa ?? ''),
          alamat: 'Kec. Purwareja Klampok',
          telepon: null,
          sumberData: String(p.sumber_data ?? 'OpenStreetMap'),
          center: [e.lngLat.lng, e.lngLat.lat],
          meta: {
            panjangM: Number(p.panjang_m ?? 0),
            panjangKm: Number(((Number(p.panjang_m ?? 0)) / 1000).toFixed(2)),
            kelasJalan: String(p.kelas_jalan ?? ''),
          },
        });
        return;
      }

      const desaHits = map.queryRenderedFeatures(e.point, {
        layers: map.getLayer('batas-desa-fill-hit') ? ['batas-desa-fill-hit'] : [],
      });
      if (desaHits.length > 0) {
        const p = desaHits[0].properties as Record<string, unknown>;
        let parsedBbox: BBox | undefined;
        let parsedCenter: LngLat = [e.lngLat.lng, e.lngLat.lat];
        try {
          if (typeof p.bbox === 'string') parsedBbox = JSON.parse(p.bbox) as BBox;
          else if (Array.isArray(p.bbox)) parsedBbox = p.bbox as BBox;
          if (typeof p.center === 'string') parsedCenter = JSON.parse(p.center) as LngLat;
          else if (Array.isArray(p.center)) parsedCenter = p.center as LngLat;
        } catch {
          // ignore
        }
        onSelectEntityRef.current({
          entityType: 'desa',
          id: `desa-${String(p.kode_desa ?? '')}`,
          title: `Desa ${String(p.nama_desa ?? '')}`,
          subtitle: `Batas Wilayah · ${Number(p.luas_ha ?? 0)} ha · ${Number(p.jumlah_fasilitas ?? 0)} fasilitas`,
          kategori: 'Batas Desa',
          subKategori: `BPS ${String(p.kode_desa ?? '')}`,
          namaDesa: String(p.nama_desa ?? ''),
          kodeDesa: String(p.kode_desa ?? ''),
          alamat: 'Kec. Purwareja Klampok, Kab. Banjarnegara',
          telepon: null,
          sumberData: 'GADM / BPS',
          center: parsedCenter,
          bbox: parsedBbox,
          meta: {
            luasHa: Number(p.luas_ha ?? 0),
            panjangKm: Number(p.panjang_jalan_km ?? 0),
            jumlahBangunan: Number(p.jumlah_bangunan ?? 0),
            jumlahFasilitas: Number(p.jumlah_fasilitas ?? 0),
          },
        });
      }
    });

    mapRef.current = map;

    return () => {
      if (bldgTimerRef.current) clearTimeout(bldgTimerRef.current);
      bldgAbortRef.current?.abort();
      pulseMarkerRef.current?.remove();
      badgeMarkerRef.current?.remove();
      secondaryMarkerRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Seamlessly switch OpenFreeMap Positron <-> OpenFreeMap Dark when theme changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || styleRevision === 0) return;
    if (theme === appliedThemeRef.current) return;

    appliedThemeRef.current = theme;
    const targetStyle = theme === 'dark' ? OPENFREEMAP_DARK_STYLE : OPENFREEMAP_POSITRON_STYLE;
    map.setStyle(targetStyle);
    map.once('style.load', () => {
      addOverlayBasemapsAndDataLayers(map, basemapRef.current, theme === 'dark');
      setStyleRevision((r) => r + 1);
    });
  }, [theme, styleRevision]);

  // Push GeoJSON data updates whenever data or styleRevision changes
  useEffect(() => {
    const map = mapRef.current;
    if (styleRevision === 0 || !map) return;
    if (batasDesa) (map.getSource('src-batas-desa') as GeoJSONSource | undefined)?.setData(batasDesa);
  }, [styleRevision, batasDesa]);

  useEffect(() => {
    const map = mapRef.current;
    if (styleRevision === 0 || !map) return;
    if (jalan) (map.getSource('src-jalan') as GeoJSONSource | undefined)?.setData(jalan);
  }, [styleRevision, jalan]);

  useEffect(() => {
    const map = mapRef.current;
    if (styleRevision === 0 || !map) return;
    if (perairan) (map.getSource('src-perairan') as GeoJSONSource | undefined)?.setData(perairan);
  }, [styleRevision, perairan]);

  useEffect(() => {
    const map = mapRef.current;
    if (styleRevision === 0 || !map) return;
    if (fasilitas) (map.getSource('src-fasilitas') as GeoJSONSource | undefined)?.setData(fasilitas);
  }, [styleRevision, fasilitas]);

  // Toggle raster overlay basemaps over OpenFreeMap base
  useEffect(() => {
    const map = mapRef.current;
    if (styleRevision === 0 || !map) return;
    for (const bm of RASTER_OVERLAY_BASEMAPS) {
      const lid = `basemap-layer-${bm.id}`;
      if (map.getLayer(lid)) {
        map.setLayoutProperty(lid, 'visibility', basemap === bm.id ? 'visible' : 'none');
      }
    }
  }, [styleRevision, basemap]);

  // Toggle thematic layers & refresh visible buildings after style swap
  useEffect(() => {
    const map = mapRef.current;
    if (styleRevision === 0 || !map) return;

    const groups: Record<keyof LayerVisibility, string[]> = {
      batas_desa: ['batas-desa-fill', 'batas-desa-line', 'batas-desa-selected-line'],
      bangunan: ['bangunan-fill', 'bangunan-outline'],
      perairan: ['perairan-sungai-casing', 'perairan-sungai', 'perairan-anak', 'perairan-irigasi', 'perairan-label'],
      jalan: [
        'jalan-setapak',
        'jalan-akses-casing',
        'jalan-akses',
        'jalan-lingkungan-casing',
        'jalan-lingkungan',
        'jalan-kolektor-casing',
        'jalan-kolektor',
        'jalan-utama-casing',
        'jalan-utama',
        'jalan-label',
      ],
      titik_fasilitas: [
        'fasilitas-tier1',
        'fasilitas-tier2',
        'fasilitas-tier3',
        'fasilitas-tier4',
        'fasilitas-label-tier1',
        'fasilitas-label-tier2',
        'fasilitas-label-tier3',
        'fasilitas-label-tier4',
      ],
    };

    (Object.keys(groups) as (keyof LayerVisibility)[]).forEach((key) => {
      const vis = visibility[key] ? 'visible' : 'none';
      for (const lid of groups[key]) {
        if (map.getLayer(lid)) {
          map.setLayoutProperty(lid, 'visibility', vis);
        }
      }
    });

    if (visibility.bangunan && map.getZoom() >= 13.8) {
      const b = map.getBounds();
      fetch(
        `/api/layers/bangunan?bbox=${b.getWest().toFixed(5)},${b.getSouth().toFixed(5)},${b.getEast().toFixed(5)},${b.getNorth().toFixed(5)}`
      )
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (json) (map.getSource('src-bangunan') as GeoJSONSource | undefined)?.setData(json);
        })
        .catch(() => undefined);
    }
  }, [styleRevision, visibility]);

  // Village highlight & Facility category filter
  useEffect(() => {
    const map = mapRef.current;
    if (styleRevision === 0 || !map) return;

    const vFilter: ExpressionSpecification = selectedVillageCode
      ? ['==', ['get', 'kode_desa'], selectedVillageCode]
      : ['==', ['get', 'kode_desa'], '__NONE__'];

    if (map.getLayer('batas-desa-fill')) map.setFilter('batas-desa-fill', vFilter);
    if (map.getLayer('batas-desa-selected-line')) map.setFilter('batas-desa-selected-line', vFilter);

    const userFilter = buildFacilityVisibilityFilter(activeCategory, selectedVillageCode);
    const hasCatFilter = Boolean(activeCategory);

    const tierDefaults: { id: string; lbl: string; baseMin: number; baseLblMin: number; cats: string[] }[] = [
      { id: 'fasilitas-tier1', lbl: 'fasilitas-label-tier1', baseMin: 0, baseLblMin: 0, cats: ['Permukiman / Toponimi'] },
      { id: 'fasilitas-tier2', lbl: 'fasilitas-label-tier2', baseMin: 12.8, baseLblMin: 13.2, cats: ['Kesehatan', 'Pemerintahan'] },
      { id: 'fasilitas-tier3', lbl: 'fasilitas-label-tier3', baseMin: 13.9, baseLblMin: 14.3, cats: ['Pendidikan', 'Peribadatan', 'Olahraga & Rekreasi'] },
      { id: 'fasilitas-tier4', lbl: 'fasilitas-label-tier4', baseMin: 14.9, baseLblMin: 15.4, cats: ['Komersial & Jasa', 'Kuliner', 'Fasilitas Lainnya'] },
    ];

    for (const t of tierDefaults) {
      const catClause: ExpressionSpecification = ['in', ['get', 'kategori'], ['literal', t.cats]];
      const combined: ExpressionSpecification = userFilter
        ? (['all', catClause, userFilter] as ExpressionSpecification)
        : catClause;
      if (map.getLayer(t.id)) {
        map.setFilter(t.id, combined);
        map.setLayerZoomRange(t.id, hasCatFilter ? 0 : t.baseMin, 24);
      }
      if (map.getLayer(t.lbl)) {
        map.setFilter(t.lbl, combined);
        map.setLayerZoomRange(t.lbl, hasCatFilter ? 12.0 : t.baseLblMin, 24);
      }
    }
  }, [styleRevision, selectedVillageCode, activeCategory]);

  // Animated flyTo / fitBounds
  useEffect(() => {
    const map = mapRef.current;
    if (styleRevision === 0 || !map || !flyTarget) return;

    if (flyTarget.bbox) {
      const [minx, miny, maxx, maxy] = flyTarget.bbox;
      map.fitBounds(
        [
          [minx, miny],
          [maxx, maxy],
        ],
        {
          padding: { top: 84, bottom: 155, left: 48, right: 48 },
          maxZoom: 16.2,
          duration: 900,
        }
      );
    } else if (flyTarget.center) {
      map.flyTo({
        center: flyTarget.center,
        zoom: flyTarget.zoom ?? 16.2,
        duration: 900,
        essential: true,
      });
    }
  }, [styleRevision, flyTarget]);

  // Pulse marker
  useEffect(() => {
    const map = mapRef.current;
    if (styleRevision === 0 || !map) return;

    pulseMarkerRef.current?.remove();
    pulseMarkerRef.current = null;

    if (!selectedItem || selectedItem.entityType === 'desa') return;

    const el = document.createElement('div');
    el.className = 'pk-pulse-wrap';
    el.innerHTML =
      '<div class="pk-pulse-ring"></div><div class="pk-pulse-mid"><div class="pk-pulse-core"></div></div>';

    pulseMarkerRef.current = new maplibregl.Marker({ element: el, anchor: 'center' })
      .setLngLat(selectedItem.center)
      .addTo(map);
  }, [styleRevision, selectedItem]);

  // Nearby connector line & indigo badge
  useEffect(() => {
    const map = mapRef.current;
    if (styleRevision === 0 || !map) return;
    const src = map.getSource('src-connector') as GeoJSONSource | undefined;
    badgeMarkerRef.current?.remove();
    badgeMarkerRef.current = null;
    secondaryMarkerRef.current?.remove();
    secondaryMarkerRef.current = null;

    if (!connector) {
      src?.setData(EMPTY_FC);
      return;
    }

    src?.setData({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'LineString',
            coordinates: [connector.from, connector.to],
          },
        },
      ],
    });

    const midLng = (connector.from[0] + connector.to[0]) / 2;
    const midLat = (connector.from[1] + connector.to[1]) / 2;

    const badge = document.createElement('div');
    badge.className =
      'px-2.5 py-1 rounded-full bg-[#3B28B5] dark:bg-[#6351E2] text-white text-[11px] font-semibold shadow-lg whitespace-nowrap pointer-events-none';
    badge.textContent = `${formatDistance(connector.distanceM)} · ${connector.etaMin} mnt`;

    badgeMarkerRef.current = new maplibregl.Marker({ element: badge, anchor: 'center' })
      .setLngLat([midLng, midLat])
      .addTo(map);

    const sec = document.createElement('div');
    sec.className =
      'w-3.5 h-3.5 rounded-full bg-[#FF7A2F] border-2 border-white dark:border-[#0F172A] shadow-md pointer-events-none';
    secondaryMarkerRef.current = new maplibregl.Marker({ element: sec, anchor: 'center' })
      .setLngLat(connector.from)
      .addTo(map);
  }, [styleRevision, connector]);

  const activeVillageName = selectedVillageCode
    ? villages.find((v) => v.kode_desa === selectedVillageCode)?.nama_desa
    : null;

  const handleMapSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!mapSearchOpen || searchResults.length === 0) {
      if (e.key === 'Escape') setMapSearchOpen(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setMapSearchIdx((prev) => (prev + 1) % searchResults.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setMapSearchIdx((prev) => (prev - 1 + searchResults.length) % searchResults.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = searchResults[mapSearchIdx];
      if (target) {
        onSelectEntity(target);
        setMapSearchOpen(false);
      }
    } else if (e.key === 'Escape') {
      setMapSearchOpen(false);
    }
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#F4F5F8] dark:bg-[#0B1120]">
      <div ref={containerRef} className="h-full w-full" />

      {/* Prominent Top Overlay Bar: Village Picker + Floating Search Bar + Theme & Basemap Buttons */}
      <div className="pointer-events-none absolute top-3.5 right-3.5 left-3.5 z-20 flex items-start justify-between gap-2">
        {/* Left: Village Quick Switcher */}
        <div className="pointer-events-auto relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setVillageMenuOpen((v) => !v);
              setBasemapMenuOpen(false);
              setMapSearchOpen(false);
            }}
            className="flex h-10 items-center gap-2 rounded-2xl border border-transparent bg-white/95 px-3 text-xs font-semibold text-[#111827] shadow-[0_6px_22px_rgba(15,23,42,0.09)] backdrop-blur-md transition hover:bg-white dark:border-[#1E293B] dark:bg-[#0F172A]/95 dark:text-[#F8FAFC] dark:hover:bg-[#162033] cursor-pointer"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#F3F1FC] text-[#4F3CC9] dark:bg-[#4F3CC9]/25 dark:text-[#A5B4FC]">
              <Bookmark className="h-3.5 w-3.5 fill-current" />
            </span>
            <span className="hidden whitespace-nowrap sm:inline">
              {activeVillageName ? `Desa ${activeVillageName}` : '8 Desa'}
            </span>
            <ChevronRight
              className={`h-3.5 w-3.5 text-[#8A94A6] transition-transform ${
                villageMenuOpen ? 'rotate-90' : ''
              }`}
            />
          </button>

          {villageMenuOpen && (
            <div className="thin-scroll absolute left-0 mt-2 max-h-72 w-60 overflow-y-auto rounded-2xl border border-[#EFF1F6] bg-white p-1.5 shadow-[0_18px_40px_rgba(15,23,42,0.14)] dark:border-[#1E293B] dark:bg-[#0F172A] dark:shadow-[0_18px_40px_rgba(0,0,0,0.45)]">
              <button
                type="button"
                onClick={() => {
                  onSelectVillage('');
                  setVillageMenuOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition cursor-pointer ${
                  !selectedVillageCode
                    ? 'bg-[#FFF1E8] text-[#FF7A2F] dark:bg-[#FF7A2F]/15 dark:text-[#FF853E]'
                    : 'text-[#111827] hover:bg-[#F6F7FB] dark:text-[#E2E8F0] dark:hover:bg-[#162033]'
                }`}
              >
                <span>Semua Desa (Kecamatan)</span>
                <span className="rounded-md bg-white/80 px-1.5 py-0.5 text-[10px] dark:bg-[#1E293B]">
                  8
                </span>
              </button>
              {villages.map((v) => {
                const isSelected = v.kode_desa === selectedVillageCode;
                return (
                  <button
                    key={v.kode_desa}
                    type="button"
                    onClick={() => {
                      onSelectVillage(v.kode_desa);
                      setVillageMenuOpen(false);
                    }}
                    className={`mt-0.5 flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#F3F1FC] font-semibold text-[#4F3CC9] dark:bg-[#4F3CC9]/25 dark:text-[#A5B4FC]'
                        : 'text-[#334155] hover:bg-[#F6F7FB] dark:text-[#CBD5E1] dark:hover:bg-[#162033]'
                    }`}
                  >
                    <span>Desa {v.nama_desa}</span>
                    <span className="text-[10px] text-[#8A94A6]">{v.jumlah_fasilitas} POI</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Center: Always-Visible Floating Map Search Bar */}
        <div className="pointer-events-auto relative min-w-0 flex-1 max-w-md">
          <div className="flex h-10 items-center gap-2 rounded-2xl border border-white/80 bg-white/95 px-3.5 shadow-[0_8px_24px_rgba(15,23,42,0.10)] backdrop-blur-md focus-within:ring-2 focus-within:ring-[#4F3CC9]/40 dark:border-[#1E293B] dark:bg-[#0F172A]/95 dark:focus-within:ring-[#818CF8]/45">
            {isSearching ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#4F3CC9] dark:text-[#818CF8]" />
            ) : (
              <Search className="h-4 w-4 shrink-0 text-[#4F3CC9] dark:text-[#818CF8]" />
            )}
            <input
              type="text"
              value={searchQuery}
              onFocus={() => {
                setMapSearchOpen(true);
                setVillageMenuOpen(false);
                setBasemapMenuOpen(false);
              }}
              onChange={(e) => {
                onSearchQueryChange(e.target.value);
                setMapSearchOpen(true);
              }}
              onKeyDown={handleMapSearchKeyDown}
              placeholder="Cari fasilitas, RS, sekolah, desa, jalan, sungai..."
              aria-label="Cari di peta"
              autoComplete="off"
              className="w-full bg-transparent text-xs font-semibold text-[#111827] placeholder:font-medium placeholder:text-[#8A94A6] outline-none dark:text-[#F8FAFC] dark:placeholder:text-[#64748B]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchQueryChange('')}
                aria-label="Hapus pencarian peta"
                className="shrink-0 rounded-full p-0.5 text-[#94A3B8] hover:bg-[#F1F5F9] hover:text-[#334155] dark:hover:bg-[#1E293B] dark:hover:text-[#F8FAFC] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {mapSearchOpen && (searchQuery.trim().length > 0 || activeCategory) && (
            <div className="thin-scroll absolute right-0 left-0 mt-2 max-h-72 overflow-y-auto rounded-2xl border border-[#EFF1F6] bg-white p-1.5 shadow-[0_18px_42px_rgba(15,23,42,0.16)] dark:border-[#1E293B] dark:bg-[#0F172A] dark:shadow-[0_18px_42px_rgba(0,0,0,0.5)]">
              <div className="flex items-center justify-between px-2.5 py-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A94A6]">
                  Hasil Pencarian ({searchResults.length})
                </span>
                <button
                  type="button"
                  onClick={() => setMapSearchOpen(false)}
                  className="text-[10px] font-semibold text-[#4F3CC9] dark:text-[#A5B4FC] cursor-pointer"
                >
                  Tutup
                </button>
              </div>
              {searchResults.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs font-medium text-[#8A94A6]">
                  {isSearching ? 'Mencari di peta...' : 'Lokasi tidak ditemukan.'}
                </div>
              ) : (
                searchResults.map((item, idx) => {
                  const m = getCategoryMeta(item.kategori);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        onSelectEntity(item);
                        setMapSearchOpen(false);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition cursor-pointer ${
                        idx === mapSearchIdx
                          ? 'bg-[#F3F1FC] dark:bg-[#4F3CC9]/25'
                          : 'hover:bg-[#F6F7FB] dark:hover:bg-[#162033]'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: m.color }}
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-[#111827] dark:text-[#F8FAFC]">
                            {item.title}
                          </div>
                          <div className="truncate text-[10px] text-[#8A94A6]">
                            {item.subtitle}
                          </div>
                        </div>
                      </div>
                      <span
                        className="shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold"
                        style={{ backgroundColor: m.softBg, color: m.textColor }}
                      >
                        {m.shortLabel}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Right: Zoom badge + Light/Dark Toggle + Royal Indigo Basemap button */}
        <div className="pointer-events-auto relative flex shrink-0 items-center gap-1.5">
          <span className="hidden rounded-full bg-white/90 px-2 py-1 text-[10px] font-semibold text-[#64748B] shadow-sm backdrop-blur-md dark:border dark:border-[#1E293B] dark:bg-[#0F172A]/90 dark:text-[#94A3B8] xl:inline-block">
            z{currentZoom.toFixed(1)}
          </span>

          <button
            type="button"
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
            aria-label={theme === 'dark' ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-transparent bg-white/95 text-[#111827] shadow-[0_6px_18px_rgba(15,23,42,0.10)] backdrop-blur-md transition hover:bg-[#F3F1FC] hover:text-[#4F3CC9] dark:border-[#1E293B] dark:bg-[#0F172A]/95 dark:text-[#FBBF24] dark:hover:bg-[#162033] cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setBasemapMenuOpen((v) => !v);
              setVillageMenuOpen(false);
              setMapSearchOpen(false);
            }}
            aria-label="Ganti gaya peta"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#4F3CC9] text-white shadow-[0_10px_24px_rgba(79,60,201,0.35)] transition hover:bg-[#3B28B5] dark:bg-[#5B47E0] dark:hover:bg-[#6D5BF0] cursor-pointer"
          >
            <Layers className="h-4 w-4" />
          </button>

          {basemapMenuOpen && (
            <div className="absolute top-12 right-0 w-56 rounded-2xl border border-[#EFF1F6] bg-white p-1.5 shadow-[0_18px_40px_rgba(15,23,42,0.14)] dark:border-[#1E293B] dark:bg-[#0F172A] dark:shadow-[0_18px_40px_rgba(0,0,0,0.5)]">
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#8A94A6]">
                Gaya Peta (Tanpa API Key)
              </div>
              {BASEMAP_OPTIONS.map((bm) => (
                <button
                  key={bm.id}
                  type="button"
                  onClick={() => {
                    onBasemapChange(bm.id);
                    setBasemapMenuOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition cursor-pointer ${
                    basemap === bm.id
                      ? 'bg-[#F3F1FC] text-[#4F3CC9] dark:bg-[#4F3CC9]/25 dark:text-[#A5B4FC]'
                      : 'text-[#334155] hover:bg-[#F6F7FB] dark:text-[#CBD5E1] dark:hover:bg-[#162033]'
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold">{bm.label}</div>
                    <div className="text-[9px] text-[#8A94A6]">{bm.description}</div>
                  </div>
                  {basemap === bm.id && (
                    <span className="h-2 w-2 shrink-0 rounded-full bg-[#4F3CC9] dark:bg-[#818CF8]" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Left-side floating round controls */}
      <div className="absolute top-[66px] left-3.5 z-10 flex flex-col gap-2">
        <button
          type="button"
          onClick={() => {
            onResetView();
            mapRef.current?.fitBounds(KECAMATAN_BOUNDS, {
              padding: { top: 76, bottom: 135, left: 36, right: 36 },
              duration: 750,
            });
          }}
          title="Reset tampilan kecamatan"
          aria-label="Reset tampilan kecamatan"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-transparent bg-white text-[#4F3CC9] shadow-[0_6px_18px_rgba(15,23,42,0.10)] transition hover:bg-[#F3F1FC] dark:border-[#1E293B] dark:bg-[#0F172A] dark:text-[#A5B4FC] dark:hover:bg-[#162033] cursor-pointer"
        >
          <Compass className="h-4 w-4" />
        </button>
        <div className="flex flex-col overflow-hidden rounded-full border border-transparent bg-white shadow-[0_6px_18px_rgba(15,23,42,0.10)] dark:border-[#1E293B] dark:bg-[#0F172A]">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn({ duration: 260 })}
            aria-label="Perbesar peta"
            className="flex h-8 w-9 items-center justify-center text-[#334155] transition hover:bg-[#F6F7FB] dark:text-[#CBD5E1] dark:hover:bg-[#162033] cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <div className="mx-2 h-px bg-[#EFF1F6] dark:bg-[#1E293B]" />
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut({ duration: 260 })}
            aria-label="Perkecil peta"
            className="flex h-8 w-9 items-center justify-center text-[#334155] transition hover:bg-[#F6F7FB] dark:text-[#CBD5E1] dark:hover:bg-[#162033] cursor-pointer"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Zoom hint chip */}
      {visibility.bangunan && currentZoom < 13.8 && (
        <div className="pointer-events-none absolute top-[66px] left-1/2 z-10 hidden -translate-x-1/2 rounded-full bg-white/90 px-3 py-1 text-[10px] font-medium text-[#64748B] shadow-sm backdrop-blur-md dark:border dark:border-[#1E293B] dark:bg-[#0F172A]/90 dark:text-[#94A3B8] xl:block">
          Zoom masuk (≥ z14) untuk menampilkan 9.988 bangunan
        </div>
      )}
    </div>
  );
}
