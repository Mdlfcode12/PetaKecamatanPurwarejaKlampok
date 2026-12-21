'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronRight,
  Crosshair,
  GraduationCap,
  HeartPulse,
  Landmark,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Radar,
  Search,
  Star,
  X,
} from 'lucide-react';
import type {
  KecamatanSummary,
  SavedBookmark,
  SearchResultItem,
  VillageProps,
} from '@/lib/types';
import { formatDistance, getCategoryMeta } from '@/components/map/mapStyles';

interface RightSearchPanelProps {
  summary: KecamatanSummary | null;
  villages: VillageProps[];
  selectedVillageCode: string;
  onSelectVillage: (kodeDesa: string) => void;
  activeCategory: string;
  onSelectCategory: (kategori: string) => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  searchResults: SearchResultItem[];
  isSearching: boolean;
  selectedItem: SearchResultItem | null;
  onSelectResult: (item: SearchResultItem) => void;
  onClearAll: () => void;
  onFindNearby: () => void;
  isNearbyLoading: boolean;
  nearbyActive: boolean;
  bookmarks: SavedBookmark[];
  isBookmarked: boolean;
  onToggleBookmark: (item: SearchResultItem) => void;
  onCloseMobile?: () => void;
}

const PRIMARY_CATEGORIES = [
  { key: 'Kesehatan', label: 'Kesehatan', icon: HeartPulse },
  { key: 'Pendidikan', label: 'Pendidikan', icon: GraduationCap },
  { key: 'Pemerintahan', label: 'Pemerintah', icon: Landmark },
];

const SECONDARY_CATEGORIES = [
  { key: 'Peribadatan', label: 'Ibadah' },
  { key: 'Komersial & Jasa', label: 'Komersial' },
  { key: 'Kuliner', label: 'Kuliner' },
  { key: 'Olahraga & Rekreasi', label: 'Olahraga' },
];

export default function RightSearchPanel({
  summary,
  villages,
  selectedVillageCode,
  onSelectVillage,
  activeCategory,
  onSelectCategory,
  searchQuery,
  onSearchQueryChange,
  searchResults,
  isSearching,
  selectedItem,
  onSelectResult,
  onClearAll,
  onFindNearby,
  isNearbyLoading,
  nearbyActive,
  bookmarks,
  isBookmarked,
  onToggleBookmark,
  onCloseMobile,
}: RightSearchPanelProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const activeVillage = selectedVillageCode
    ? villages.find((v) => v.kode_desa === selectedVillageCode) ?? null
    : null;

  useEffect(() => {
    setHighlightedIdx(0);
  }, [searchResults]);

  const catMeta = getCategoryMeta(selectedItem?.kategori ?? 'Pemerintahan');
  const gmapsUrl = selectedItem
    ? `https://www.google.com/maps/dir/?api=1&destination=${selectedItem.center[1]},${selectedItem.center[0]}`
    : `https://www.google.com/maps/search/?api=1&query=-7.475,109.445`;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!dropdownOpen || searchResults.length === 0) {
      if (e.key === 'Escape') setDropdownOpen(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % searchResults.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev - 1 + searchResults.length) % searchResults.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = searchResults[highlightedIdx];
      if (target) {
        onSelectResult(target);
        setDropdownOpen(false);
      }
    } else if (e.key === 'Escape') {
      setDropdownOpen(false);
    }
  };

  const m1 = selectedItem?.distanceM
    ? { value: formatDistance(selectedItem.distanceM), label: 'Jarak' }
    : activeVillage
      ? { value: `${activeVillage.luas_ha} ha`, label: 'Luas' }
      : { value: `${summary?.luas_ha ?? 0} ha`, label: 'Luas' };

  const m2 = selectedItem?.meta?.panjangKm
    ? { value: `${selectedItem.meta.panjangKm} km`, label: 'Panjang' }
    : selectedItem?.etaMin
      ? { value: `${selectedItem.etaMin} mnt`, label: 'Estimasi' }
      : activeVillage
        ? { value: `${activeVillage.panjang_jalan_km} km`, label: 'Jalan' }
        : { value: `${summary?.panjang_jalan_km ?? 120.7} km`, label: 'Jalan' };

  const m3 =
    selectedItem?.entityType === 'fasilitas'
      ? { value: selectedItem.center[1].toFixed(4), label: 'Lat' }
      : activeVillage
        ? { value: activeVillage.jumlah_bangunan.toLocaleString('id-ID'), label: 'Bangunan' }
        : { value: (summary?.jumlah_bangunan ?? 9988).toLocaleString('id-ID'), label: 'Bangunan' };

  return (
    <aside className="thin-scroll flex h-full w-full flex-col justify-between overflow-y-auto bg-white px-4 py-4 transition-colors duration-200 dark:bg-[#0F172A] lg:w-[316px] lg:shrink-0 lg:border-l lg:border-[#EFF1F6] dark:lg:border-[#1E293B]">
      <div className="flex flex-col">
        {onCloseMobile && (
          <div className="mb-2 flex items-center justify-between lg:hidden">
            <span className="text-xs font-bold uppercase tracking-wider text-[#8A94A6]">
              Pencarian & Detail
            </span>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Tutup panel pencarian"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F6F7FB] text-[#64748B] dark:bg-[#162033] dark:text-[#94A3B8]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* TOP: Dual-Input Search Box directly above the fold */}
        <div className="relative rounded-2xl border border-[#E5E9F2] bg-[#FAFBFD] p-3 shadow-[0_6px_18px_rgba(15,23,42,0.04)] dark:border-[#1E293B] dark:bg-[#162033]">
          <div className="flex gap-2.5">
            <div className="flex flex-col items-center pt-2">
              <span className="h-2.5 w-2.5 rounded-full border-[2.5px] border-[#4F3CC9] bg-white dark:border-[#818CF8] dark:bg-[#0F172A]" />
              <span className="my-1.5 h-7 w-px border-l border-dashed border-[#CBD5E1] dark:border-[#334155]" />
              <MapPin className="h-3.5 w-3.5 text-[#8A94A6]" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="border-b border-[#EFF1F6] pb-2 dark:border-[#243249]">
                <label
                  htmlFor="filter-desa-select"
                  className="block text-[10px] font-semibold text-[#8A94A6] dark:text-[#94A3B8]"
                >
                  Filter Wilayah Desa
                </label>
                <select
                  id="filter-desa-select"
                  value={selectedVillageCode}
                  onChange={(e) => onSelectVillage(e.target.value)}
                  className="mt-0.5 w-full bg-transparent text-[12px] font-bold text-[#111827] outline-none dark:text-[#F8FAFC] cursor-pointer"
                >
                  <option value="" className="dark:bg-[#0F172A]">
                    Semua Desa (8 Desa)
                  </option>
                  {villages.map((v) => (
                    <option key={v.kode_desa} value={v.kode_desa} className="dark:bg-[#0F172A]">
                      Desa {v.nama_desa} ({v.jumlah_fasilitas} POI)
                    </option>
                  ))}
                </select>
              </div>

              <div className="relative pt-2">
                <label
                  htmlFor="map-search-input"
                  className="block text-[10px] font-semibold text-[#8A94A6] dark:text-[#94A3B8]"
                >
                  Cari di Peta
                </label>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <input
                    ref={inputRef}
                    id="map-search-input"
                    type="text"
                    value={searchQuery}
                    onFocus={() => setDropdownOpen(true)}
                    onChange={(e) => {
                      onSearchQueryChange(e.target.value);
                      setDropdownOpen(true);
                    }}
                    onKeyDown={handleKeyDown}
                    placeholder="RS Emanuel, SDN, Pagak, Kali Sapi..."
                    className="w-full bg-transparent text-[12px] font-bold text-[#111827] placeholder:font-medium placeholder:text-[#94A3B8] outline-none dark:text-[#F8FAFC] dark:placeholder:text-[#64748B]"
                    autoComplete="off"
                  />
                  {isSearching ? (
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#4F3CC9] dark:text-[#818CF8]" />
                  ) : searchQuery ? (
                    <button
                      type="button"
                      onClick={() => {
                        onSearchQueryChange('');
                        inputRef.current?.focus();
                      }}
                      aria-label="Hapus pencarian"
                      className="shrink-0 text-[#94A3B8] hover:text-[#334155] dark:hover:text-[#F8FAFC] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <Search className="h-3.5 w-3.5 shrink-0 text-[#4F3CC9] dark:text-[#818CF8]" />
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onFindNearby}
              title="Cari sekitar titik aktif (1 km)"
              aria-label="Cari sekitar titik aktif"
              className="mt-5 flex h-8 w-8 shrink-0 items-center justify-center self-center rounded-full bg-white text-[#4F3CC9] shadow-[0_6px_16px_rgba(79,60,201,0.16)] transition hover:bg-[#F3F1FC] dark:bg-[#0F172A] dark:text-[#A5B4FC] dark:ring-1 dark:ring-[#334155] dark:hover:bg-[#1E293B] cursor-pointer"
            >
              <Crosshair className="h-4 w-4" />
            </button>
          </div>

          {dropdownOpen && (searchQuery.trim().length > 0 || activeCategory || selectedVillageCode) && (
            <div className="thin-scroll absolute right-0 left-0 z-30 mt-2 max-h-56 overflow-y-auto rounded-2xl border border-[#EFF1F6] bg-white p-1.5 shadow-[0_18px_42px_rgba(15,23,42,0.14)] dark:border-[#1E293B] dark:bg-[#0F172A] dark:shadow-[0_18px_42px_rgba(0,0,0,0.5)]">
              <div className="flex items-center justify-between px-2.5 py-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#8A94A6]">
                  Hasil ({searchResults.length})
                </span>
                <button
                  type="button"
                  onClick={() => setDropdownOpen(false)}
                  className="text-[10px] font-semibold text-[#4F3CC9] dark:text-[#A5B4FC] cursor-pointer"
                >
                  Tutup
                </button>
              </div>
              {searchResults.length === 0 ? (
                <div className="px-3 py-4 text-center text-[11px] font-medium text-[#8A94A6]">
                  {isSearching ? 'Mencari di peta...' : 'Tidak ada lokasi yang cocok.'}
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
                        onSelectResult(item);
                        setDropdownOpen(false);
                      }}
                      className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition cursor-pointer ${
                        idx === highlightedIdx
                          ? 'bg-[#F3F1FC] dark:bg-[#4F3CC9]/25'
                          : 'hover:bg-[#F6F7FB] dark:hover:bg-[#162033]'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: m.color }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[12px] font-semibold text-[#111827] dark:text-[#F8FAFC]">
                          {item.title}
                        </div>
                        <div className="truncate text-[10px] text-[#8A94A6]">
                          {item.subtitle}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Active Location Detail Card + 3 Circular Action Buttons */}
        <div className="mt-4 flex items-center justify-between">
          <span className="text-[12px] font-bold text-[#111827] dark:text-[#F8FAFC]">
            {selectedItem
              ? selectedItem.entityType === 'desa'
                ? 'Info Wilayah'
                : 'Lokasi Aktif'
              : 'Ringkasan Wilayah'}
          </span>
          <span className="text-[10px] font-semibold text-[#8A94A6]">
            {nearbyActive
              ? 'Radius 1 km'
              : selectedItem
                ? selectedItem.sumberData.split(' ')[0]
                : `${summary?.jumlah_desa ?? 8} Desa`}
          </span>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full shadow-sm"
              style={{ backgroundColor: catMeta.softBg, color: catMeta.color }}
            >
              <MapPin className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-[13px] font-bold text-[#111827] dark:text-[#F8FAFC]">
                {selectedItem
                  ? selectedItem.title
                  : activeVillage
                    ? `Desa ${activeVillage.nama_desa}`
                    : 'Purwareja Klampok'}
              </div>
              <div className="truncate text-[10px] font-medium text-[#8A94A6] dark:text-[#94A3B8]">
                {selectedItem
                  ? selectedItem.alamat || selectedItem.subtitle
                  : 'Banjarnegara, Jawa Tengah'}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1">
            <span
              className="rounded-lg px-2 py-0.5 text-[10px] font-bold"
              style={{
                backgroundColor: selectedItem ? catMeta.softBg : '#FFF1E8',
                color: selectedItem ? catMeta.textColor : '#EA580C',
              }}
            >
              {selectedItem ? catMeta.shortLabel : 'Aktif'}
            </span>
            {selectedItem && (
              <button
                type="button"
                onClick={() => onToggleBookmark(selectedItem)}
                className="flex items-center gap-1 rounded-md bg-[#F6F7FB] px-1.5 py-0.5 text-[9px] font-semibold text-[#475569] transition hover:bg-[#F3F1FC] dark:bg-[#162033] dark:text-[#CBD5E1] dark:hover:bg-[#1E293B] cursor-pointer"
              >
                <Star
                  className={`h-2.5 w-2.5 ${
                    isBookmarked ? 'fill-[#FF7A2F] text-[#FF7A2F]' : 'text-[#94A3B8]'
                  }`}
                />
                <span>{isBookmarked ? 'Tersimpan' : 'Simpan'}</span>
              </button>
            )}
          </div>
        </div>

        {selectedItem?.telepon && (
          <a
            href={`tel:${selectedItem.telepon.replace(/\s+/g, '')}`}
            className="mt-2 inline-flex items-center gap-1.5 self-start rounded-full bg-[#F6F7FB] px-2.5 py-1 text-[10px] font-semibold text-[#334155] hover:bg-[#F3F1FC] hover:text-[#4F3CC9] dark:bg-[#162033] dark:text-[#CBD5E1] dark:hover:bg-[#1E293B] dark:hover:text-[#A5B4FC]"
          >
            <Phone className="h-3 w-3" />
            <span>{selectedItem.telepon}</span>
          </a>
        )}

        {/* 3 Circular Action Buttons */}
        <div className="mt-3.5 flex items-center justify-center gap-4 border-b border-dashed border-[#E2E8F0] pb-4 dark:border-[#1E293B]">
          <button
            type="button"
            onClick={onClearAll}
            title="Reset pilihan & filter"
            aria-label="Reset pilihan & filter"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F3F4F6] text-[#475569] transition hover:bg-[#E2E8F0] dark:bg-[#162033] dark:text-[#CBD5E1] dark:hover:bg-[#1E293B] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onFindNearby}
            disabled={isNearbyLoading}
            title="Cari fasilitas terdekat (radius 1 km)"
            aria-label="Cari fasilitas terdekat"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FF7A2F] text-white shadow-[0_8px_20px_rgba(255,122,47,0.34)] transition hover:bg-[#EA6A21] disabled:opacity-70 cursor-pointer"
          >
            {isNearbyLoading ? (
              <Loader2 className="h-4.5 w-4.5 animate-spin" />
            ) : (
              <Radar className="h-4.5 w-4.5" />
            )}
          </button>

          <a
            href={gmapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Buka rute di Google Maps"
            aria-label="Buka rute di Google Maps"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[#4F3CC9] text-white shadow-[0_8px_20px_rgba(79,60,201,0.34)] transition hover:bg-[#3B28B5] dark:bg-[#5B47E0] dark:hover:bg-[#6D5BF0]"
          >
            <Navigation className="h-4 w-4" />
          </a>
        </div>

        {/* 3-Card Elevated Quick Category Selector */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {PRIMARY_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const count = summary?.kategori_counts[cat.key] ?? 0;
            const isSelected = activeCategory === cat.key;
            const meta = getCategoryMeta(cat.key);
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => onSelectCategory(isSelected ? '' : cat.key)}
                className={`flex flex-col items-center rounded-2xl px-1.5 py-2.5 text-center transition cursor-pointer ${
                  isSelected
                    ? '-translate-y-0.5 bg-white shadow-[0_12px_26px_rgba(79,60,201,0.16)] ring-1.5 ring-[#4F3CC9] dark:bg-[#1E293B] dark:shadow-[0_12px_26px_rgba(99,102,241,0.25)] dark:ring-[#818CF8]'
                    : 'bg-[#F6F7FB]/80 hover:bg-[#F3F1FC] dark:bg-[#162033] dark:hover:bg-[#1E293B]'
                }`}
              >
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: isSelected ? meta.softBg : undefined,
                    color: meta.color,
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <span className="mt-1.5 text-[11px] font-bold text-[#111827] dark:text-[#F8FAFC]">
                  {cat.label}
                </span>
                <span className="text-[9px] font-medium text-[#8A94A6] dark:text-[#94A3B8]">
                  {count} titik
                </span>
              </button>
            );
          })}
        </div>

        {/* Secondary Category Filter Chips */}
        <div className="mt-2 flex flex-wrap gap-1">
          {SECONDARY_CATEGORIES.map((cat) => {
            const isSelected = activeCategory === cat.key;
            const count = summary?.kategori_counts[cat.key] ?? 0;
            const meta = getCategoryMeta(cat.key);
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => onSelectCategory(isSelected ? '' : cat.key)}
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition cursor-pointer ${
                  isSelected
                    ? 'text-white shadow-sm'
                    : 'bg-[#F6F7FB] text-[#475569] hover:bg-[#EFF1F6] dark:bg-[#162033] dark:text-[#CBD5E1] dark:hover:bg-[#1E293B]'
                }`}
                style={isSelected ? { backgroundColor: meta.color } : undefined}
              >
                {cat.label} ({count})
              </button>
            );
          })}
        </div>

        {/* 3 Micro Spatial Metrics */}
        <div className="mt-3.5 grid grid-cols-3 gap-2 rounded-2xl bg-[#F6F7FB] px-2.5 py-2 text-center dark:bg-[#162033]">
          <div>
            <div className="text-[11px] font-bold text-[#111827] dark:text-[#F8FAFC]">{m1.value}</div>
            <div className="text-[9px] font-medium text-[#8A94A6]">{m1.label}</div>
          </div>
          <div className="border-x border-[#E2E8F0] dark:border-[#243249]">
            <div className="text-[11px] font-bold text-[#111827] dark:text-[#F8FAFC]">{m2.value}</div>
            <div className="text-[9px] font-medium text-[#8A94A6]">{m2.label}</div>
          </div>
          <div>
            <div className="text-[11px] font-bold text-[#111827] dark:text-[#F8FAFC]">{m3.value}</div>
            <div className="text-[9px] font-medium text-[#8A94A6]">{m3.label}</div>
          </div>
        </div>
      </div>

      {/* Bottom Saved Places */}
      <div className="mt-4 border-t border-[#EFF1F6] pt-3 dark:border-[#1E293B]">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#F3F1FC] text-[#4F3CC9] dark:bg-[#4F3CC9]/25 dark:text-[#A5B4FC]">
              <Bookmark className="h-3 w-3 fill-current" />
            </span>
            <span className="text-[11px] font-bold text-[#111827] dark:text-[#F8FAFC]">
              Lokasi Tersimpan
            </span>
          </div>
          <ChevronRight className="h-3.5 w-3.5 text-[#8A94A6]" />
        </div>

        <div className="flex flex-col gap-1">
          {bookmarks.slice(0, 3).map((bm) => {
            const m = getCategoryMeta(bm.kategori);
            return (
              <button
                key={bm.id}
                type="button"
                onClick={() =>
                  onSelectResult({
                    entityType: bm.entityType,
                    id: bm.id,
                    title: bm.title,
                    subtitle: bm.subtitle,
                    kategori: bm.kategori,
                    subKategori: bm.kategori,
                    namaDesa: bm.namaDesa,
                    kodeDesa: bm.kodeDesa,
                    alamat: bm.alamat ?? null,
                    telepon: bm.telepon ?? null,
                    sumberData: bm.sumberData ?? 'Tersimpan',
                    center: bm.center,
                    bbox: bm.bbox,
                  })
                }
                className="flex w-full items-center justify-between rounded-xl px-2 py-1.5 text-left transition hover:bg-[#F6F7FB] dark:hover:bg-[#162033] cursor-pointer"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg"
                    style={{ backgroundColor: m.softBg, color: m.color }}
                  >
                    <MapPin className="h-3 w-3" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-[11px] font-bold text-[#111827] dark:text-[#F8FAFC]">
                      {bm.title}
                    </div>
                    <div className="truncate text-[9px] text-[#8A94A6]">
                      {bm.subtitle}
                    </div>
                  </div>
                </div>
                <Star className="h-3 w-3 shrink-0 fill-[#FF7A2F]/80 text-[#FF7A2F]" />
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
