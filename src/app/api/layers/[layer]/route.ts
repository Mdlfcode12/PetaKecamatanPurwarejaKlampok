import { NextRequest, NextResponse } from 'next/server';
import { getGeoData, queryBuildingsByBBox } from '@/lib/geoData';
import type { BBox } from '@/lib/types';

export const runtime = 'nodejs';

const CACHE_HEADERS = {
  'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
};

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ layer: string }> }
) {
  const { layer } = await context.params;
  const searchParams = request.nextUrl.searchParams;
  const data = getGeoData();

  switch (layer) {
    case 'batas-desa': {
      return NextResponse.json(
        {
          ...data.batasDesa,
          summary: data.summary,
        },
        { headers: CACHE_HEADERS }
      );
    }

    case 'jalan': {
      return NextResponse.json(data.jalan, { headers: CACHE_HEADERS });
    }

    case 'perairan': {
      return NextResponse.json(data.perairan, { headers: CACHE_HEADERS });
    }

    case 'fasilitas': {
      const desa = searchParams.get('desa')?.trim() || '';
      const kategori = searchParams.get('kategori')?.trim() || '';

      if (!desa && !kategori) {
        return NextResponse.json(data.fasilitas, { headers: CACHE_HEADERS });
      }

      const filtered = data.fasilitas.features.filter((f) => {
        if (desa && f.properties.kode_desa !== desa) return false;
        if (kategori && f.properties.kategori !== kategori) return false;
        return true;
      });

      return NextResponse.json(
        { type: 'FeatureCollection', features: filtered },
        { headers: CACHE_HEADERS }
      );
    }

    case 'bangunan': {
      const bboxParam = searchParams.get('bbox');
      if (!bboxParam) {
        return NextResponse.json(
          { error: 'Parameter bbox wajib diisi (minx,miny,maxx,maxy).' },
          { status: 400 }
        );
      }
      const parts = bboxParam.split(',').map((v) => Number(v.trim()));
      if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
        return NextResponse.json(
          { error: 'Format bbox tidak valid. Gunakan minx,miny,maxx,maxy.' },
          { status: 400 }
        );
      }
      const [minx, miny, maxx, maxy] = parts;
      if (minx >= maxx || miny >= maxy) {
        return NextResponse.json(
          { error: 'Rentang bbox tidak valid (min harus < max).' },
          { status: 400 }
        );
      }
      const bbox: BBox = [minx, miny, maxx, maxy];
      const result = queryBuildingsByBBox(bbox, 3500);
      return NextResponse.json(result, { headers: CACHE_HEADERS });
    }

    default:
      return NextResponse.json(
        { error: `Layer '${layer}' tidak ditemukan.` },
        { status: 404 }
      );
  }
}
