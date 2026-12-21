'use client';

import React from 'react';
import {
  Droplets,
  Map as MapIcon,
  MapPin,
  Route,
} from 'lucide-react';
import type { SearchResultItem } from '@/lib/types';
import { formatDistance, getCategoryMeta } from '@/components/map/mapStyles';

interface FloatingBottomCardsProps {
  title: string;
  items: SearchResultItem[];
  selectedId: string | null;
  onSelect: (item: SearchResultItem) => void;
}

export default function FloatingBottomCards({
  title,
  items,
  selectedId,
  onSelect,
}: FloatingBottomCardsProps) {
  if (items.length === 0) return null;

  return (
    <div className="pointer-events-none absolute right-0 bottom-4 left-0 z-10 flex flex-col gap-2 px-4">
      <div className="flex items-center gap-2">
        <span className="pointer-events-auto rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#64748B] shadow-sm backdrop-blur-md dark:border dark:border-[#1E293B] dark:bg-[#0F172A]/90 dark:text-[#94A3B8]">
          {title} ({items.length})
        </span>
      </div>

      <div className="thin-scroll pointer-events-auto flex gap-3 overflow-x-auto pb-1">
        {items.map((item) => {
          const meta = getCategoryMeta(item.kategori);
          const isSelected = selectedId === item.id;
          const EntityIcon =
            item.entityType === 'desa'
              ? MapIcon
              : item.entityType === 'jalan'
                ? Route
                : item.entityType === 'perairan'
                  ? Droplets
                  : MapPin;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item)}
              className={`flex min-w-[235px] max-w-[260px] shrink-0 flex-col justify-between rounded-2xl border bg-white/95 p-3.5 text-left backdrop-blur-md transition cursor-pointer dark:bg-[#0F172A]/95 ${
                isSelected
                  ? 'border-[#4F3CC9] shadow-[0_14px_34px_rgba(79,60,201,0.24)] ring-1 ring-[#4F3CC9] dark:border-[#818CF8] dark:ring-[#818CF8]'
                  : 'border-white/60 shadow-[0_10px_28px_rgba(15,23,42,0.08)] hover:-translate-y-0.5 hover:shadow-[0_14px_32px_rgba(15,23,42,0.12)] dark:border-[#1E293B] dark:shadow-[0_12px_30px_rgba(0,0,0,0.45)]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                    style={{ backgroundColor: meta.softBg, color: meta.color }}
                  >
                    <EntityIcon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-[13px] font-bold text-[#111827] dark:text-[#F8FAFC]">
                      {item.title}
                    </div>
                    <div className="truncate text-[11px] font-medium text-[#8A94A6] dark:text-[#94A3B8]">
                      {item.subKategori || item.kategori}
                    </div>
                  </div>
                </div>

                <span
                  className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold"
                  style={{ backgroundColor: meta.softBg, color: meta.textColor }}
                >
                  {item.distanceM ? formatDistance(item.distanceM) : meta.shortLabel}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#F1F5F9] pt-2.5 text-left dark:border-[#1E293B]">
                <div className="min-w-0">
                  <div className="text-[9px] font-medium text-[#8A94A6]">Desa</div>
                  <div className="truncate text-[11px] font-bold text-[#111827] dark:text-[#E2E8F0]">
                    {item.namaDesa || '-'}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-[9px] font-medium text-[#8A94A6]">
                    {item.meta?.luasHa
                      ? 'Luas'
                      : item.meta?.panjangKm
                        ? 'Panjang'
                        : item.etaMin
                          ? 'Estimasi'
                          : 'Lintang'}
                  </div>
                  <div className="truncate text-[11px] font-bold text-[#111827] dark:text-[#E2E8F0]">
                    {item.meta?.luasHa
                      ? `${item.meta.luasHa} ha`
                      : item.meta?.panjangKm
                        ? `${item.meta.panjangKm} km`
                        : item.etaMin
                          ? `${item.etaMin} mnt`
                          : item.center[1].toFixed(4)}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-[9px] font-medium text-[#8A94A6]">
                    {item.meta?.jumlahFasilitas !== undefined
                      ? 'Fasilitas'
                      : item.meta?.jumlahBangunan !== undefined
                        ? 'Bangunan'
                        : 'Bujur'}
                  </div>
                  <div className="truncate text-[11px] font-bold text-[#111827] dark:text-[#E2E8F0]">
                    {item.meta?.jumlahFasilitas !== undefined
                      ? item.meta.jumlahFasilitas
                      : item.meta?.jumlahBangunan !== undefined
                        ? item.meta.jumlahBangunan.toLocaleString('id-ID')
                        : item.center[0].toFixed(4)}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
