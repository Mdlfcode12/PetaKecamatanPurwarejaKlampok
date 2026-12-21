import { NextRequest, NextResponse } from 'next/server';
import { getGeoData } from '@/lib/geoData';
import type { EntityType, SearchResultItem } from '@/lib/types';

export const runtime = 'nodejs';

const CATEGORY_PRIORITY: Record<string, number> = {
  Kesehatan: 6,
  Pemerintahan: 5,
  Pendidikan: 4,
  Peribadatan: 3,
  'Olahraga & Rekreasi': 2,
  'Permukiman / Toponimi': 2,
  'Komersial & Jasa': 1,
  Kuliner: 1,
  'Fasilitas Lainnya': 0,
};

function scoreText(q: string, primary: string, secondary = ''): number {
  if (!q) return 1;
  const p = primary.toLowerCase();
  const s = secondary.toLowerCase();
  if (p === q) return 100;
  if (p.startsWith(q)) return 80;
  const words = p.split(/\s+/);
  if (words.some((w) => w.startsWith(q))) return 65;
  if (p.includes(q)) return 50;
  // Multi-token check
  const qTokens = q.split(/\s+/).filter(Boolean);
  if (qTokens.length > 1) {
    const combined = `${p} ${s}`;
    const matched = qTokens.filter((t) => combined.includes(t)).length;
    if (matched === qTokens.length) return 45;
    if (matched > 0) return 20 + matched * 5;
  }
  if (s.includes(q)) return 25;
  return 0;
}

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const qRaw = (sp.get('q') ?? '').trim();
  const q = qRaw.toLowerCase();
  const desa = (sp.get('desa') ?? '').trim();
  const kategori = (sp.get('kategori') ?? '').trim();
  const typeParam = (sp.get('type') ?? 'all').trim().toLowerCase() as 'all' | EntityType;
  const limitParam = Number(sp.get('limit') ?? 20);
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(limitParam, 1), 50) : 20;

  const data = getGeoData();
  const scored: { score: number; item: SearchResultItem }[] = [];

  // 1. Search titik_fasilitas
  if (typeParam === 'all' || typeParam === 'fasilitas') {
    for (const entry of data.fasilitasIndexed) {
      const p = entry.feature.properties;
      if (desa && p.kode_desa !== desa) continue;
      if (kategori && p.kategori !== kategori) continue;

      const secondary = `${p.sub_kategori} ${p.kategori} ${p.alamat ?? ''} ${p.nama_desa}`;
      const baseScore = scoreText(q, p.nama, secondary);
      if (q && baseScore <= 0) continue;

      const catBonus = CATEGORY_PRIORITY[p.kategori] ?? 0;
      const item: SearchResultItem = {
        entityType: 'fasilitas',
        id: `fasilitas-${p.id}`,
        title: p.nama,
        subtitle: `${p.sub_kategori} · Desa ${p.nama_desa}`,
        kategori: p.kategori,
        subKategori: p.sub_kategori,
        namaDesa: p.nama_desa,
        kodeDesa: p.kode_desa,
        alamat: p.alamat,
        telepon: p.telepon,
        sumberData: p.sumber_data,
        center: [p.longitude, p.latitude],
      };
      scored.push({
        score: q ? baseScore + catBonus * 0.5 : 10 + catBonus,
        item,
      });
    }
  }

  // 2. Search batas_desa
  if ((typeParam === 'all' || typeParam === 'desa') && !kategori) {
    for (const entry of data.batasDesaIndexed) {
      const p = entry.feature.properties;
      if (desa && p.kode_desa !== desa) continue;

      const baseScore = scoreText(q, `Desa ${p.nama_desa}`, `${p.nama_desa} ${p.kode_desa}`);
      if (q && baseScore <= 0) continue;

      // Also reward exact village name match even without "Desa" prefix
      const exactVillageBonus = q && p.nama_desa.toLowerCase() === q ? 30 : 0;
      const item: SearchResultItem = {
        entityType: 'desa',
        id: `desa-${p.kode_desa}`,
        title: `Desa ${p.nama_desa}`,
        subtitle: `Batas Wilayah · ${p.luas_ha} ha · ${p.jumlah_fasilitas} fasilitas`,
        kategori: 'Batas Desa',
        subKategori: `BPS ${p.kode_desa}`,
        namaDesa: p.nama_desa,
        kodeDesa: p.kode_desa,
        alamat: `Kec. Purwareja Klampok, Kab. Banjarnegara`,
        telepon: null,
        sumberData: 'GADM / BPS',
        center: entry.center,
        bbox: entry.bbox,
        meta: {
          luasHa: p.luas_ha,
          panjangKm: p.panjang_jalan_km,
          jumlahBangunan: p.jumlah_bangunan,
          jumlahFasilitas: p.jumlah_fasilitas,
        },
      };
      scored.push({
        score: q ? baseScore + exactVillageBonus + 4 : 5,
        item,
      });
    }
  }

  // 3. Search jalan (group named roads into single crisp results, or match kelas)
  if ((typeParam === 'all' || typeParam === 'jalan') && !kategori && q) {
    const roadGroups = new Map<
      string,
      {
        title: string;
        kelas: string;
        desas: Set<string>;
        kodeDesa: string;
        totalM: number;
        bbox: [number, number, number, number];
        id: number;
        sumber: string;
      }
    >();

    for (const entry of data.jalanIndexed) {
      const p = entry.feature.properties;
      if (desa && p.kode_desa !== desa) continue;
      const label = p.nama_jalan || '';
      if (!label && scoreText(q, p.kelas_jalan, p.nama_desa) <= 0) continue;

      const title = label || `${p.kelas_jalan} (${p.nama_desa})`;
      const s = scoreText(q, title, `${p.kelas_jalan} ${p.nama_desa}`);
      if (s <= 0) continue;

      const key = label ? `named:${label.toLowerCase()}` : `class:${p.kelas_jalan}:${p.kode_desa}`;
      const existing = roadGroups.get(key);
      if (existing) {
        existing.totalM += p.panjang_m;
        existing.desas.add(p.nama_desa);
        existing.bbox = [
          Math.min(existing.bbox[0], entry.bbox[0]),
          Math.min(existing.bbox[1], entry.bbox[1]),
          Math.max(existing.bbox[2], entry.bbox[2]),
          Math.max(existing.bbox[3], entry.bbox[3]),
        ];
      } else {
        roadGroups.set(key, {
          title,
          kelas: p.kelas_jalan,
          desas: new Set([p.nama_desa]),
          kodeDesa: p.kode_desa,
          totalM: p.panjang_m,
          bbox: [...entry.bbox],
          id: p.id,
          sumber: p.sumber_data,
        });
      }
    }

    for (const [key, grp] of roadGroups.entries()) {
      const desaList = Array.from(grp.desas).join(', ');
      const s = scoreText(q, grp.title, `${grp.kelas} ${desaList}`);
      const item: SearchResultItem = {
        entityType: 'jalan',
        id: `jalan-${key}`,
        title: grp.title,
        subtitle: `${grp.kelas} · ${(grp.totalM / 1000).toFixed(2)} km · ${desaList}`,
        kategori: 'Jaringan Jalan',
        subKategori: grp.kelas,
        namaDesa: desaList,
        kodeDesa: grp.kodeDesa,
        alamat: `Kec. Purwareja Klampok`,
        telepon: null,
        sumberData: grp.sumber,
        center: [(grp.bbox[0] + grp.bbox[2]) / 2, (grp.bbox[1] + grp.bbox[3]) / 2],
        bbox: grp.bbox,
        meta: {
          panjangM: Number(grp.totalM.toFixed(1)),
          panjangKm: Number((grp.totalM / 1000).toFixed(2)),
          kelasJalan: grp.kelas,
        },
      };
      scored.push({ score: s, item });
    }
  }

  // 4. Search perairan (grouped by river name)
  if ((typeParam === 'all' || typeParam === 'perairan') && !kategori && q) {
    const waterGroups = new Map<
      string,
      {
        title: string;
        jenis: string;
        desas: Set<string>;
        kodeDesa: string;
        totalM: number;
        bbox: [number, number, number, number];
        sumber: string;
      }
    >();

    for (const entry of data.perairanIndexed) {
      const p = entry.feature.properties;
      if (desa && p.kode_desa !== desa) continue;
      const title = p.nama_perairan || p.jenis;
      const s = scoreText(q, title, `${p.jenis} ${p.nama_desa} sungai kali`);
      if (s <= 0) continue;

      const key = p.nama_perairan ? p.nama_perairan.toLowerCase() : `${p.jenis}:${p.kode_desa}`;
      const existing = waterGroups.get(key);
      if (existing) {
        existing.totalM += p.panjang_m;
        existing.desas.add(p.nama_desa);
        existing.bbox = [
          Math.min(existing.bbox[0], entry.bbox[0]),
          Math.min(existing.bbox[1], entry.bbox[1]),
          Math.max(existing.bbox[2], entry.bbox[2]),
          Math.max(existing.bbox[3], entry.bbox[3]),
        ];
      } else {
        waterGroups.set(key, {
          title,
          jenis: p.jenis,
          desas: new Set([p.nama_desa]),
          kodeDesa: p.kode_desa,
          totalM: p.panjang_m,
          bbox: [...entry.bbox],
          sumber: p.sumber_data,
        });
      }
    }

    for (const [key, grp] of waterGroups.entries()) {
      const desaList = Array.from(grp.desas).join(', ');
      const s = scoreText(q, grp.title, `${grp.jenis} ${desaList} sungai`);
      const item: SearchResultItem = {
        entityType: 'perairan',
        id: `perairan-${key}`,
        title: grp.title,
        subtitle: `${grp.jenis} · ${(grp.totalM / 1000).toFixed(2)} km · ${desaList}`,
        kategori: 'Perairan',
        subKategori: grp.jenis,
        namaDesa: desaList,
        kodeDesa: grp.kodeDesa,
        alamat: `Kec. Purwareja Klampok`,
        telepon: null,
        sumberData: grp.sumber,
        center: [(grp.bbox[0] + grp.bbox[2]) / 2, (grp.bbox[1] + grp.bbox[3]) / 2],
        bbox: grp.bbox,
        meta: {
          panjangM: Number(grp.totalM.toFixed(1)),
          panjangKm: Number((grp.totalM / 1000).toFixed(2)),
          jenisPerairan: grp.jenis,
        },
      };
      scored.push({ score: s, item });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.item.title.localeCompare(b.item.title);
  });

  const results = scored.slice(0, limit).map((s) => s.item);

  return NextResponse.json(
    {
      query: qRaw,
      desa: desa || null,
      kategori: kategori || null,
      total: scored.length,
      results,
    },
    { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } }
  );
}
