import { NextRequest, NextResponse } from 'next/server';
import { distanceMeters, getGeoData } from '@/lib/geoData';
import type { SearchResultItem } from '@/lib/types';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const lat = Number(sp.get('lat'));
  const lng = Number(sp.get('lng'));
  const radiusParam = Number(sp.get('radius') ?? 1000);
  const kategori = (sp.get('kategori') ?? '').trim();
  const excludeName = (sp.get('exclude') ?? '').trim().toLowerCase();

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json(
      { error: 'Parameter lat dan lng wajib berupa angka valid.' },
      { status: 400 }
    );
  }

  const radius = Number.isFinite(radiusParam)
    ? Math.min(Math.max(radiusParam, 100), 10000)
    : 1000;

  const data = getGeoData();
  const matches: SearchResultItem[] = [];

  for (const entry of data.fasilitasIndexed) {
    const p = entry.feature.properties;
    if (kategori && p.kategori !== kategori) continue;
    if (excludeName && p.nama.toLowerCase() === excludeName) continue;
    // Skip village centroid placeholders when showing nearby facilities
    if (!kategori && p.kategori === 'Permukiman / Toponimi') continue;

    const d = distanceMeters(lat, lng, p.latitude, p.longitude);
    if (d <= radius && d > 5) {
      matches.push({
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
        distanceM: d,
        etaMin: Math.max(1, Math.round(d / 400)),
      });
    }
  }

  matches.sort((a, b) => (a.distanceM ?? 0) - (b.distanceM ?? 0));
  const results = matches.slice(0, 15);

  return NextResponse.json({
    origin: [lng, lat],
    radius,
    total: matches.length,
    results,
  });
}
