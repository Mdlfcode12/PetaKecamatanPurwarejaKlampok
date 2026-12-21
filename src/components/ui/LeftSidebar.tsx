'use client';

import React from 'react';
import {
  Building2,
  ChevronRight,
  Droplets,
  Layers,
  Map as MapIcon,
  MapPin,
  Moon,
  Route,
  Sun,
  X,
} from 'lucide-react';
import type {
  BasemapId,
  KecamatanSummary,
  LayerKey,
  LayerVisibility,
  ThemeMode,
  VillageProps,
} from '@/lib/types';
import { BASEMAP_OPTIONS } from '@/components/map/mapStyles';

interface LeftSidebarProps {
  summary: KecamatanSummary | null;
  activeVillage: VillageProps | null;
  visibility: LayerVisibility;
  onToggleLayer: (key: LayerKey) => void;
  onShowAll: () => void;
  basemap: BasemapId;
  onBasemapChange: (id: BasemapId) => void;
  theme: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
  onCloseMobile?: () => void;
}

export default function LeftSidebar({
  summary,
  activeVillage,
  visibility,
  onToggleLayer,
  onShowAll,
  basemap,
  onBasemapChange,
  theme,
  onThemeChange,
  onCloseMobile,
}: LeftSidebarProps) {
  const kpiCol1 = activeVillage
    ? { value: activeVillage.luas_ha.toFixed(0), label: 'Luas (ha)' }
    : { value: String(summary?.jumlah_desa ?? 8), label: 'Desa' };
  const kpiCol2 = activeVillage
    ? { value: String(activeVillage.jumlah_fasilitas), label: 'Fasilitas' }
    : { value: String(summary?.jumlah_fasilitas ?? 224), label: 'Fasilitas' };
  const kpiCol3 = activeVillage
    ? { value: activeVillage.panjang_jalan_km.toFixed(1), label: 'km Jalan' }
    : { value: (summary?.panjang_jalan_km ?? 120.7).toFixed(1), label: 'km Jalan' };

  const allOn = Object.values(visibility).every(Boolean);

  const menuItems: {
    key: LayerKey;
    label: string;
    count: string;
    icon: React.ComponentType<{ className?: string }>;
    dotColor: string;
  }[] = [
    {
      key: 'titik_fasilitas',
      label: 'Titik Fasilitas',
      count: String(summary?.jumlah_fasilitas ?? 224),
      icon: MapPin,
      dotColor: '#E11D48',
    },
    {
      key: 'jalan',
      label: 'Jaringan Jalan',
      count: String(summary?.jumlah_ruas_jalan ?? 514),
      icon: Route,
      dotColor: '#F59E0B',
    },
    {
      key: 'bangunan',
      label: 'Bangunan',
      count: (summary?.jumlah_bangunan ?? 9988).toLocaleString('id-ID'),
      icon: Building2,
      dotColor: '#C28A5B',
    },
    {
      key: 'perairan',
      label: 'Perairan',
      count: String(summary?.jumlah_ruas_perairan ?? 52),
      icon: Droplets,
      dotColor: '#0284C7',
    },
    {
      key: 'batas_desa',
      label: 'Batas Desa',
      count: String(summary?.jumlah_desa ?? 8),
      icon: MapIcon,
      dotColor: '#6366F1',
    },
  ];

  return (
    <aside className="thin-scroll flex h-full w-full flex-col justify-between overflow-y-auto bg-white px-5 py-5 transition-colors duration-200 dark:bg-[#0F172A] lg:w-[252px] lg:shrink-0 lg:border-r lg:border-[#EFF1F6] dark:lg:border-[#1E293B]">
      <div className="flex flex-col">
        {onCloseMobile && (
          <div className="mb-2 flex justify-end lg:hidden">
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Tutup panel layer"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F6F7FB] text-[#64748B] dark:bg-[#162033] dark:text-[#94A3B8]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Brand emblem */}
        <div className="flex flex-col items-center text-center">
          <div className="relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#3B28B5] via-[#4F3CC9] to-[#6351E2] shadow-[0_12px_28px_rgba(79,60,201,0.34)]">
            <div className="flex h-8 w-8 items-center justify-center rounded-full border-[3px] border-white/95">
              <div className="h-2.5 w-4.5 translate-y-1.5 rounded-t-full bg-[#38BDF8]" />
            </div>
          </div>

          <h1 className="mt-3 text-[16px] font-bold tracking-tight text-[#111827] dark:text-[#F8FAFC]">
            Purwareja Klampok
          </h1>
          <p className="mt-0.5 text-[11px] font-medium text-[#8A94A6] dark:text-[#94A3B8]">
            {activeVillage ? `Desa ${activeVillage.nama_desa}` : 'Kecamatan · WebGIS'}
          </p>

          <div className="mt-2.5 rounded-2xl bg-[#F6F7FB] px-3.5 py-1.5 text-[11px] font-bold tracking-wide text-[#111827] dark:bg-[#162033] dark:text-[#E2E8F0]">
            {activeVillage ? `BPS ${activeVillage.kode_desa}` : 'Banjarnegara · 330402'}
          </div>
        </div>

        {/* 3-Column KPI Strip */}
        <div className="mt-4 grid grid-cols-3 gap-1 border-b border-[#EFF1F6] pb-4 text-center dark:border-[#1E293B]">
          <div>
            <div className="text-[14px] font-bold text-[#111827] dark:text-[#F8FAFC]">
              {kpiCol1.value}
            </div>
            <div className="text-[10px] font-medium text-[#8A94A6]">{kpiCol1.label}</div>
          </div>
          <div className="border-x border-[#EFF1F6] dark:border-[#1E293B]">
            <div className="text-[14px] font-bold text-[#111827] dark:text-[#F8FAFC]">
              {kpiCol2.value}
            </div>
            <div className="text-[10px] font-medium text-[#8A94A6]">{kpiCol2.label}</div>
          </div>
          <div>
            <div className="text-[14px] font-bold text-[#111827] dark:text-[#F8FAFC]">
              {kpiCol3.value}
            </div>
            <div className="text-[10px] font-medium text-[#8A94A6]">{kpiCol3.label}</div>
          </div>
        </div>

        {/* Vertical Layer Control Menu */}
        <nav className="mt-4 flex flex-col gap-1.5" aria-label="Kontrol Layer Peta">
          <button
            type="button"
            onClick={onShowAll}
            className={`group flex w-full items-center justify-between rounded-2xl px-3 py-2 text-left transition cursor-pointer ${
              allOn
                ? 'bg-[#FFF1E8] text-[#111827] dark:bg-[#FF7A2F]/15 dark:text-[#F8FAFC]'
                : 'text-[#334155] hover:bg-[#F6F7FB] dark:text-[#CBD5E1] dark:hover:bg-[#162033]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-xl ${
                  allOn
                    ? 'bg-white text-[#FF7A2F] shadow-sm dark:bg-[#FF7A2F]/20 dark:text-[#FF853E]'
                    : 'bg-[#F6F7FB] text-[#64748B] dark:bg-[#162033] dark:text-[#94A3B8]'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
              </span>
              <span className="text-[12.5px] font-semibold">Semua Layer</span>
              <span
                className={`rounded-lg px-1.5 py-0.5 text-[10px] font-bold ${
                  allOn
                    ? 'bg-[#FFD8BF] text-[#C2410C] dark:bg-[#FF7A2F]/25 dark:text-[#FDBA74]'
                    : 'bg-[#F1F5F9] text-[#64748B] dark:bg-[#1E293B] dark:text-[#94A3B8]'
                }`}
              >
                5
              </span>
            </div>
            <ChevronRight className="h-3.5 w-3.5 text-[#8A94A6]" />
          </button>

          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = visibility[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onToggleLayer(item.key)}
                className={`group flex w-full items-center justify-between rounded-2xl px-3 py-2 text-left transition cursor-pointer ${
                  isActive
                    ? 'bg-[#F6F7FB]/80 text-[#111827] hover:bg-[#F3F1FC] dark:bg-[#162033]/85 dark:text-[#F8FAFC] dark:hover:bg-[#1E293B]'
                    : 'text-[#94A3B8] hover:bg-[#F6F7FB] dark:text-[#64748B] dark:hover:bg-[#162033]/60'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-xl transition ${
                      isActive
                        ? 'bg-white shadow-sm dark:bg-[#0F172A]'
                        : 'bg-[#F8FAFC] dark:bg-[#0B1120]'
                    }`}
                    style={{ color: isActive ? item.dotColor : '#64748B' }}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span
                    className={`text-[12.5px] ${
                      isActive
                        ? 'font-semibold text-[#111827] dark:text-[#F1F5F9]'
                        : 'font-medium text-[#94A3B8] dark:text-[#64748B]'
                    }`}
                  >
                    {item.label}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                      isActive
                        ? 'bg-white text-[#475569] shadow-sm dark:bg-[#0F172A] dark:text-[#CBD5E1]'
                        : 'bg-[#F1F5F9] text-[#94A3B8] dark:bg-[#1E293B] dark:text-[#64748B]'
                    }`}
                  >
                    {item.count}
                  </span>
                  <span
                    className={`h-2 w-2 rounded-full transition ${
                      isActive ? '' : 'bg-[#CBD5E1] dark:bg-[#334155]'
                    }`}
                    style={isActive ? { backgroundColor: item.dotColor } : undefined}
                  />
                </div>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Theme Toggle + Basemap Switcher */}
      <div className="mt-4 border-t border-[#EFF1F6] pt-3.5 dark:border-[#1E293B]">
        <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#8A94A6]">
          Mode Tampilan
        </div>
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#F6F7FB] p-1 dark:bg-[#162033]">
          <button
            type="button"
            onClick={() => onThemeChange('light')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-semibold transition cursor-pointer ${
              theme === 'light'
                ? 'bg-white text-[#4F3CC9] shadow-sm'
                : 'text-[#64748B] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]'
            }`}
          >
            <Sun className="h-3.5 w-3.5" />
            <span>Terang</span>
          </button>
          <button
            type="button"
            onClick={() => onThemeChange('dark')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-semibold transition cursor-pointer ${
              theme === 'dark'
                ? 'bg-[#0F172A] text-[#A5B4FC] shadow-sm ring-1 ring-[#334155]'
                : 'text-[#64748B] hover:text-[#111827]'
            }`}
          >
            <Moon className="h-3.5 w-3.5" />
            <span>Gelap</span>
          </button>
        </div>

        <div className="mt-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#8A94A6]">
          Gaya Peta Dasar
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#F6F7FB] p-1 dark:bg-[#162033]">
          {BASEMAP_OPTIONS.map((bm) => (
            <button
              key={bm.id}
              type="button"
              onClick={() => onBasemapChange(bm.id)}
              className={`rounded-lg py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                basemap === bm.id
                  ? 'bg-white text-[#4F3CC9] shadow-sm dark:bg-[#0F172A] dark:text-[#A5B4FC]'
                  : 'text-[#64748B] hover:text-[#111827] dark:text-[#94A3B8] dark:hover:text-[#F8FAFC]'
              }`}
            >
              {bm.label}
            </button>
          ))}
        </div>
        <p className="mt-2.5 text-center text-[10px] text-[#94A3B8] dark:text-[#64748B]">
          GeoJSON Siap PostGIS · EPSG:4326
        </p>
      </div>
    </aside>
  );
}
