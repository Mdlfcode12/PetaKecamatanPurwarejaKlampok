'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import type { FeatureCollection, Geometry } from 'geojson';
import { Layers, Search } from 'lucide-react';
import type {
  BasemapId,
  FacilityProps,
  KecamatanSummary,
  LayerKey,
  LayerVisibility,
  LngLat,
  RoadProps,
  SavedBookmark,
  SearchResultItem,
  ThemeMode,
  VillageProps,
  WaterwayProps,
} from '@/lib/types';
import { KECAMATAN_CENTER } from '@/components/map/mapStyles';
import type { MapFlyTarget } from '@/components/map/MapView';
import LeftSidebar from '@/components/ui/LeftSidebar';
import RightSearchPanel from '@/components/ui/RightSearchPanel';
import FloatingBottomCards from '@/components/ui/FloatingBottomCards';

const MapView = dynamic(() => import('@/components/map/MapView'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#F4F5F8] text-sm font-semibold text-[#8A94A6] dark:bg-[#0B1120] dark:text-[#64748B]">
      Memuat peta interaktif...
    </div>
  ),
});

const BOOKMARKS_KEY = 'pk_webgis_bookmarks_v1';
const THEME_KEY = 'pk_webgis_theme_v1';

const DEFAULT_BOOKMARKS: SavedBookmark[] = [
  {
    id: 'preset-rs-emanuel',
    entityType: 'fasilitas',
    title: 'RS Emanuel',
    subtitle: 'Rumah Sakit · Desa Purworejo',
    kategori: 'Kesehatan',
    namaDesa: 'Purworejo',
    kodeDesa: '3304020001',
    center: [109.430512, -7.464791],
    alamat: 'Ds Sidodadi 22, Banjarnegara',
    sumberData: 'Overture Maps',
    isPreset: true,
  },
  {
    id: 'preset-sman1',
    entityType: 'fasilitas',
    title: 'SMAN 1 Purwareja Klampok',
    subtitle: 'SMA / SMK · Desa Purworejo',
    kategori: 'Pendidikan',
    namaDesa: 'Purworejo',
    kodeDesa: '3304020001',
    center: [109.430956, -7.468255],
    alamat: 'Jl. Ahmad Yani, Purwareja Klampok',
    sumberData: 'Overture Maps',
    isPreset: true,
  },
  {
    id: 'preset-kantor-kecitran',
    entityType: 'fasilitas',
    title: 'Kantor Desa Kecitran',
    subtitle: 'Kantor Desa · Desa Kecitran',
    kategori: 'Pemerintahan',
    namaDesa: 'Kecitran',
    kodeDesa: '3304020002',
    center: [109.447926, -7.477174],
    alamat: 'Jl. Raya Kecitran No.79, Kecitran',
    sumberData: 'Survei Proyek WebGIS',
    isPreset: true,
  },
];

export default function HomePage() {
  const [batasDesa, setBatasDesa] = useState<FeatureCollection<Geometry, VillageProps> | null>(null);
  const [summary, setSummary] = useState<KecamatanSummary | null>(null);
  const [jalan, setJalan] = useState<FeatureCollection<Geometry, RoadProps> | null>(null);
  const [perairan, setPerairan] = useState<FeatureCollection<Geometry, WaterwayProps> | null>(null);
  const [fasilitas, setFasilitas] = useState<FeatureCollection<Geometry, FacilityProps> | null>(null);

  const [visibility, setVisibility] = useState<LayerVisibility>({
    titik_fasilitas: true,
    jalan: true,
    bangunan: true,
    perairan: true,
    batas_desa: true,
  });
  const [basemap, setBasemap] = useState<BasemapId>('light');
  const [theme, setTheme] = useState<ThemeMode>('light');

  const [selectedVillageCode, setSelectedVillageCode] = useState('');
  const [activeCategory, setActiveCategory] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const [selectedItem, setSelectedItem] = useState<SearchResultItem | null>(null);
  const [flyTarget, setFlyTarget] = useState<MapFlyTarget | null>(null);
  const flyNonceRef = useRef(0);

  const [nearbyOrigin, setNearbyOrigin] = useState<LngLat | null>(null);
  const [nearbyResults, setNearbyResults] = useState<SearchResultItem[]>([]);
  const [isNearbyLoading, setIsNearbyLoading] = useState(false);

  const [bookmarks, setBookmarks] = useState<SavedBookmark[]>(DEFAULT_BOOKMARKS);
  const [mobileLeftOpen, setMobileLeftOpen] = useState(false);
  const [mobileRightOpen, setMobileRightOpen] = useState(false);

  // Sync initial theme from DOM / localStorage after hydration
  useEffect(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') {
        setTheme(saved);
        document.documentElement.classList.toggle('dark', saved === 'dark');
      } else if (document.documentElement.classList.contains('dark')) {
        setTheme('dark');
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleThemeChange = useCallback((nextTheme: ThemeMode) => {
    setTheme(nextTheme);
    document.documentElement.classList.toggle('dark', nextTheme === 'dark');
    try {
      localStorage.setItem(THEME_KEY, nextTheme);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      document.documentElement.classList.toggle('dark', next === 'dark');
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  // Load saved bookmarks from localStorage once
  useEffect(() => {
    try {
      const raw = localStorage.getItem(BOOKMARKS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedBookmark[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setBookmarks(parsed);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Parallel initial fetch for the 4 core layers
  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/layers/batas-desa').then((r) => r.json()),
      fetch('/api/layers/jalan').then((r) => r.json()),
      fetch('/api/layers/perairan').then((r) => r.json()),
      fetch('/api/layers/fasilitas').then((r) => r.json()),
    ])
      .then(([desaJson, jalanJson, perairanJson, fasJson]) => {
        if (!active) return;
        setBatasDesa({
          type: 'FeatureCollection',
          features: desaJson.features ?? [],
        });
        if (desaJson.summary) setSummary(desaJson.summary as KecamatanSummary);
        setJalan(jalanJson);
        setPerairan(perairanJson);
        setFasilitas(fasJson);

        const allPts = (fasJson.features ?? []) as { properties: FacilityProps }[];
        setBookmarks((prev) =>
          prev.map((bm) => {
            if (!bm.isPreset) return bm;
            const match = allPts.find((f) =>
              f.properties.nama.toLowerCase().includes(bm.title.toLowerCase().slice(0, 10))
            );
            if (!match) return bm;
            const p = match.properties;
            return {
              ...bm,
              id: `fasilitas-${p.id}`,
              title: p.nama,
              subtitle: `${p.sub_kategori} · Desa ${p.nama_desa}`,
              kategori: p.kategori,
              namaDesa: p.nama_desa,
              kodeDesa: p.kode_desa,
              center: [p.longitude, p.latitude],
              alamat: p.alamat,
              telepon: p.telepon,
              sumberData: p.sumber_data,
            };
          })
        );
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  const villages = useMemo<VillageProps[]>(
    () => (batasDesa?.features ?? []).map((f) => f.properties),
    [batasDesa]
  );

  const activeVillage = useMemo(
    () => villages.find((v) => v.kode_desa === selectedVillageCode) ?? null,
    [villages, selectedVillageCode]
  );

  const triggerFly = useCallback((target: Omit<MapFlyTarget, 'nonce'>) => {
    flyNonceRef.current += 1;
    setFlyTarget({ ...target, nonce: flyNonceRef.current });
  }, []);

  // Debounced multi-layer search
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q && !activeCategory && !selectedVillageCode) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    const ac = new AbortController();
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const params = new URLSearchParams();
        if (q) params.set('q', q);
        if (selectedVillageCode) params.set('desa', selectedVillageCode);
        if (activeCategory) params.set('kategori', activeCategory);
        params.set('limit', '20');

        const res = await fetch(`/api/search?${params.toString()}`, { signal: ac.signal });
        if (!res.ok) return;
        const data = await res.json();
        setSearchResults((data.results ?? []) as SearchResultItem[]);
      } catch {
        // Ignore aborted
      } finally {
        setIsSearching(false);
      }
    }, 240);

    return () => {
      clearTimeout(timer);
      ac.abort();
    };
  }, [searchQuery, activeCategory, selectedVillageCode]);

  const handleToggleLayer = useCallback((key: LayerKey) => {
    setVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const handleShowAll = useCallback(() => {
    setVisibility({
      titik_fasilitas: true,
      jalan: true,
      bangunan: true,
      perairan: true,
      batas_desa: true,
    });
  }, []);

  const handleSelectVillage = useCallback(
    (kodeDesa: string) => {
      setSelectedVillageCode(kodeDesa);
      setNearbyResults([]);
      setNearbyOrigin(null);
      if (!kodeDesa) {
        setSelectedItem(null);
        return;
      }
      const v = villages.find((item) => item.kode_desa === kodeDesa);
      if (v) {
        triggerFly({ bbox: v.bbox });
        setSelectedItem({
          entityType: 'desa',
          id: `desa-${v.kode_desa}`,
          title: `Desa ${v.nama_desa}`,
          subtitle: `Batas Wilayah · ${v.luas_ha} ha · ${v.jumlah_fasilitas} fasilitas`,
          kategori: 'Batas Desa',
          subKategori: `BPS ${v.kode_desa}`,
          namaDesa: v.nama_desa,
          kodeDesa: v.kode_desa,
          alamat: 'Kec. Purwareja Klampok, Kab. Banjarnegara',
          telepon: null,
          sumberData: 'GADM / BPS',
          center: v.center,
          bbox: v.bbox,
          meta: {
            luasHa: v.luas_ha,
            panjangKm: v.panjang_jalan_km,
            jumlahBangunan: v.jumlah_bangunan,
            jumlahFasilitas: v.jumlah_fasilitas,
          },
        });
      }
    },
    [villages, triggerFly]
  );

  const handleSelectEntity = useCallback(
    (item: SearchResultItem) => {
      setSelectedItem(item);
      if (item.entityType === 'desa') {
        setSelectedVillageCode(item.kodeDesa);
        if (item.bbox) triggerFly({ bbox: item.bbox });
        else triggerFly({ center: item.center, zoom: 14.2 });
      } else if (item.bbox) {
        triggerFly({ bbox: item.bbox });
      } else {
        triggerFly({ center: item.center, zoom: 16.4 });
      }
      if (!visibility.titik_fasilitas && item.entityType === 'fasilitas') {
        setVisibility((prev) => ({ ...prev, titik_fasilitas: true }));
      }
      setMobileRightOpen(false);
    },
    [triggerFly, visibility.titik_fasilitas]
  );

  const handleFindNearby = useCallback(async () => {
    const origin = selectedItem?.center ?? activeVillage?.center ?? KECAMATAN_CENTER;
    setIsNearbyLoading(true);
    setNearbyOrigin(origin);
    try {
      const params = new URLSearchParams({
        lng: String(origin[0]),
        lat: String(origin[1]),
        radius: '1000',
      });
      if (activeCategory) params.set('kategori', activeCategory);
      if (selectedItem?.entityType === 'fasilitas') {
        params.set('exclude', selectedItem.title);
      }
      const res = await fetch(`/api/nearby?${params.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      const items = (data.results ?? []) as SearchResultItem[];
      setNearbyResults(items);
      if (items.length > 0) {
        triggerFly({ center: origin, zoom: 15.1 });
      }
    } finally {
      setIsNearbyLoading(false);
    }
  }, [selectedItem, activeVillage, activeCategory, triggerFly]);

  const handleClearAll = useCallback(() => {
    setSelectedVillageCode('');
    setActiveCategory('');
    setSearchQuery('');
    setSearchResults([]);
    setSelectedItem(null);
    setNearbyOrigin(null);
    setNearbyResults([]);
  }, []);

  const handleToggleBookmark = useCallback((item: SearchResultItem) => {
    setBookmarks((prev) => {
      const exists = prev.some((b) => b.id === item.id);
      const next = exists
        ? prev.filter((b) => b.id !== item.id)
        : [
            {
              id: item.id,
              entityType: item.entityType,
              title: item.title,
              subtitle: item.subtitle,
              kategori: item.kategori,
              namaDesa: item.namaDesa,
              kodeDesa: item.kodeDesa,
              center: item.center,
              bbox: item.bbox,
              alamat: item.alamat,
              telepon: item.telepon,
              sumberData: item.sumberData,
            },
            ...prev,
          ].slice(0, 8);
      try {
        localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const isSelectedBookmarked = selectedItem
    ? bookmarks.some((b) => b.id === selectedItem.id)
    : false;

  const featuredVillageCards = useMemo<SearchResultItem[]>(() => {
    return villages.slice(0, 8).map((v) => ({
      entityType: 'desa',
      id: `desa-${v.kode_desa}`,
      title: `Desa ${v.nama_desa}`,
      subtitle: `BPS ${v.kode_desa}`,
      kategori: 'Batas Desa',
      subKategori: `${v.luas_ha} ha`,
      namaDesa: v.nama_desa,
      kodeDesa: v.kode_desa,
      alamat: 'Kec. Purwareja Klampok',
      telepon: null,
      sumberData: 'GADM / BPS',
      center: v.center,
      bbox: v.bbox,
      meta: {
        luasHa: v.luas_ha,
        panjangKm: v.panjang_jalan_km,
        jumlahBangunan: v.jumlah_bangunan,
        jumlahFasilitas: v.jumlah_fasilitas,
      },
    }));
  }, [villages]);

  const bottomCardTitle =
    nearbyResults.length > 0
      ? 'Fasilitas Terdekat (≤ 1 km)'
      : searchResults.length > 0
        ? activeCategory && !searchQuery
          ? `Kategori ${activeCategory}`
          : 'Hasil Pencarian'
        : 'Jelajahi 8 Desa';

  const bottomCards =
    nearbyResults.length > 0
      ? nearbyResults
      : searchResults.length > 0
        ? searchResults
        : featuredVillageCards;

  const connector = useMemo(() => {
    if (!nearbyOrigin || !selectedItem || selectedItem.entityType !== 'fasilitas') return null;
    if (!selectedItem.distanceM) return null;
    return {
      from: nearbyOrigin,
      to: selectedItem.center,
      distanceM: selectedItem.distanceM,
      etaMin: selectedItem.etaMin ?? Math.max(1, Math.round(selectedItem.distanceM / 400)),
    };
  }, [nearbyOrigin, selectedItem]);

  return (
    <main className="flex h-dvh w-screen items-center justify-center bg-[#E8ECF2] transition-colors duration-200 dark:bg-[#070B14] lg:p-4">
      <div className="relative flex h-full w-full overflow-hidden bg-white transition-colors duration-200 dark:bg-[#0F172A] lg:rounded-[26px] lg:shadow-[0_24px_64px_rgba(15,23,42,0.10)] dark:lg:ring-1 dark:lg:ring-[#1E293B] dark:lg:shadow-[0_24px_64px_rgba(0,0,0,0.55)]">
        {/* Desktop Left Sidebar */}
        <div className="hidden h-full lg:flex">
          <LeftSidebar
            summary={summary}
            activeVillage={activeVillage}
            visibility={visibility}
            onToggleLayer={handleToggleLayer}
            onShowAll={handleShowAll}
            basemap={basemap}
            onBasemapChange={setBasemap}
            theme={theme}
            onThemeChange={handleThemeChange}
          />
        </div>

        {/* Center Map Canvas */}
        <section className="relative flex-1 overflow-hidden">
          <MapView
            batasDesa={batasDesa}
            jalan={jalan}
            perairan={perairan}
            fasilitas={fasilitas}
            visibility={visibility}
            basemap={basemap}
            onBasemapChange={setBasemap}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            selectedVillageCode={selectedVillageCode}
            onSelectVillage={handleSelectVillage}
            activeCategory={activeCategory}
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            searchResults={searchResults}
            isSearching={isSearching}
            selectedItem={selectedItem}
            onSelectEntity={handleSelectEntity}
            flyTarget={flyTarget}
            connector={connector}
            onResetView={handleClearAll}
            villages={villages}
          />

          <FloatingBottomCards
            title={bottomCardTitle}
            items={bottomCards}
            selectedId={selectedItem?.id ?? null}
            onSelect={handleSelectEntity}
          />

          {/* Mobile Drawer Trigger Pills */}
          <div className="absolute right-4 bottom-[148px] z-20 flex flex-col gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileRightOpen(true)}
              aria-label="Buka detail & filter"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[#4F3CC9] text-white shadow-lg dark:bg-[#5B47E0]"
            >
              <Search className="h-4.5 w-4.5" />
            </button>
            <button
              type="button"
              onClick={() => setMobileLeftOpen(true)}
              aria-label="Buka layer & tema"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#111827] shadow-lg dark:border dark:border-[#1E293B] dark:bg-[#0F172A] dark:text-[#F8FAFC]"
            >
              <Layers className="h-4.5 w-4.5" />
            </button>
          </div>
        </section>

        {/* Desktop Right Search & Detail Panel */}
        <div className="hidden h-full lg:flex">
          <RightSearchPanel
            summary={summary}
            villages={villages}
            selectedVillageCode={selectedVillageCode}
            onSelectVillage={handleSelectVillage}
            activeCategory={activeCategory}
            onSelectCategory={(kat) => {
              setActiveCategory(kat);
              setNearbyResults([]);
              setNearbyOrigin(null);
            }}
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            searchResults={searchResults}
            isSearching={isSearching}
            selectedItem={selectedItem}
            onSelectResult={handleSelectEntity}
            onClearAll={handleClearAll}
            onFindNearby={handleFindNearby}
            isNearbyLoading={isNearbyLoading}
            nearbyActive={nearbyResults.length > 0}
            bookmarks={bookmarks}
            isBookmarked={isSelectedBookmarked}
            onToggleBookmark={handleToggleBookmark}
          />
        </div>

        {/* Mobile Left Drawer */}
        {mobileLeftOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div
              className="absolute inset-0 bg-slate-950/50 backdrop-blur-xs"
              onClick={() => setMobileLeftOpen(false)}
            />
            <div className="relative z-10 h-full w-[82vw] max-w-[290px] bg-white shadow-2xl dark:bg-[#0F172A]">
              <LeftSidebar
                summary={summary}
                activeVillage={activeVillage}
                visibility={visibility}
                onToggleLayer={handleToggleLayer}
                onShowAll={handleShowAll}
                basemap={basemap}
                onBasemapChange={setBasemap}
                theme={theme}
                onThemeChange={handleThemeChange}
                onCloseMobile={() => setMobileLeftOpen(false)}
              />
            </div>
          </div>
        )}

        {/* Mobile Right Drawer */}
        {mobileRightOpen && (
          <div className="fixed inset-0 z-40 flex justify-end lg:hidden">
            <div
              className="absolute inset-0 bg-slate-950/50 backdrop-blur-xs"
              onClick={() => setMobileRightOpen(false)}
            />
            <div className="relative z-10 h-full w-[88vw] max-w-[340px] bg-white shadow-2xl dark:bg-[#0F172A]">
              <RightSearchPanel
                summary={summary}
                villages={villages}
                selectedVillageCode={selectedVillageCode}
                onSelectVillage={handleSelectVillage}
                activeCategory={activeCategory}
                onSelectCategory={(kat) => {
                  setActiveCategory(kat);
                  setNearbyResults([]);
                  setNearbyOrigin(null);
                }}
                searchQuery={searchQuery}
                onSearchQueryChange={setSearchQuery}
                searchResults={searchResults}
                isSearching={isSearching}
                selectedItem={selectedItem}
                onSelectResult={handleSelectEntity}
                onClearAll={handleClearAll}
                onFindNearby={handleFindNearby}
                isNearbyLoading={isNearbyLoading}
                nearbyActive={nearbyResults.length > 0}
                bookmarks={bookmarks}
                isBookmarked={isSelectedBookmarked}
                onToggleBookmark={handleToggleBookmark}
                onCloseMobile={() => setMobileRightOpen(false)}
              />
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
