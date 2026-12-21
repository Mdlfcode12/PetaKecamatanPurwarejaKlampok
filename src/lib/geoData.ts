import fs from 'node:fs';
import path from 'node:path';
import type { Feature, FeatureCollection, Geometry, Position } from 'geojson';
import type {
  BBox,
  BuildingProps,
  FacilityProps,
  KecamatanSummary,
  LngLat,
  RoadProps,
  VillageProps,
  WaterwayProps,
} from './types';

interface IndexedFeature<T> {
  feature: Feature<Geometry, T>;
  bbox: BBox;
  center: LngLat;
}

interface DataCache {
  batasDesa: FeatureCollection<Geometry, VillageProps>;
  batasDesaIndexed: IndexedFeature<VillageProps>[];
  jalan: FeatureCollection<Geometry, RoadProps>;
  jalanIndexed: IndexedFeature<RoadProps>[];
  perairan: FeatureCollection<Geometry, WaterwayProps>;
  perairanIndexed: IndexedFeature<WaterwayProps>[];
  fasilitas: FeatureCollection<Geometry, FacilityProps>;
  fasilitasIndexed: IndexedFeature<FacilityProps>[];
  bangunanIndexed: IndexedFeature<BuildingProps>[];
  summary: KecamatanSummary;
}

// Keep singleton cache in module memory across serverless warm invocations
let cachedData: DataCache | null = null;

function walkCoords(coords: unknown, cb: (lng: number, lat: number) => void): void {
  if (!Array.isArray(coords) || coords.length === 0) return;
  if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
    cb(coords[0], coords[1]);
    return;
  }
  for (const item of coords) {
    walkCoords(item, cb);
  }
}

export function computeBBox(geometry: Geometry | null): BBox {
  let minx = Infinity;
  let miny = Infinity;
  let maxx = -Infinity;
  let maxy = -Infinity;
  if (geometry && 'coordinates' in geometry) {
    walkCoords(geometry.coordinates as Position[], (lng, lat) => {
      if (lng < minx) minx = lng;
      if (lat < miny) miny = lat;
      if (lng > maxx) maxx = lng;
      if (lat > maxy) maxy = lat;
    });
  }
  if (!Number.isFinite(minx)) {
    return [109.418, -7.525, 109.475, -7.446];
  }
  return [minx, miny, maxx, maxy];
}

export function bboxCenter(bbox: BBox): LngLat {
  return [(bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2];
}

export function bboxesIntersect(a: BBox, b: BBox): boolean {
  return a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
}

export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

function resolveNumericId(raw: Feature, fallback: number): number {
  if (typeof raw.id === 'number' && Number.isFinite(raw.id)) return raw.id;
  const propId = (raw.properties as Record<string, unknown> | null)?.id;
  if (typeof propId === 'number' && Number.isFinite(propId)) return propId;
  if (typeof propId === 'string' && /^\d+$/.test(propId)) return Number(propId);
  return fallback;
}

function readGeoJSON(filePath: string): FeatureCollection {
  const raw = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(raw) as FeatureCollection;
}

function loadAll(): DataCache {
  if (cachedData) return cachedData;

  // Explicit static paths so Vercel outputFileTracing bundles all data/*.geojson
  const batasRaw = readGeoJSON(path.join(process.cwd(), 'data', 'batas_desa.geojson'));
  const jalanRaw = readGeoJSON(path.join(process.cwd(), 'data', 'jalan.geojson'));
  const perairanRaw = readGeoJSON(path.join(process.cwd(), 'data', 'perairan.geojson'));
  const fasilitasRaw = readGeoJSON(path.join(process.cwd(), 'data', 'titik_fasilitas.geojson'));
  const bangunanRaw = readGeoJSON(path.join(process.cwd(), 'data', 'bangunan.geojson'));

  const fasilitasPerDesa: Record<string, number> = {};
  const kategoriCounts: Record<string, number> = {};
  const fasilitasIndexed: IndexedFeature<FacilityProps>[] = [];
  const fasilitasFeatures: Feature<Geometry, FacilityProps>[] = [];

  fasilitasRaw.features.forEach((f, idx) => {
    const p = (f.properties ?? {}) as Record<string, unknown>;
    const id = resolveNumericId(f, idx + 1);
    const coords =
      f.geometry.type === 'Point'
        ? (f.geometry.coordinates as [number, number])
        : bboxCenter(computeBBox(f.geometry));
    const kodeDesa = String(p.kode_desa ?? '');
    const kategori = String(p.kategori ?? 'Fasilitas Lainnya');
    fasilitasPerDesa[kodeDesa] = (fasilitasPerDesa[kodeDesa] ?? 0) + 1;
    kategoriCounts[kategori] = (kategoriCounts[kategori] ?? 0) + 1;

    const props: FacilityProps = {
      id,
      osm_id: typeof p.osm_id === 'number' ? p.osm_id : null,
      nama: String(p.nama ?? 'Tanpa Nama'),
      kategori,
      sub_kategori: String(p.sub_kategori ?? kategori),
      alamat: p.alamat ? String(p.alamat) : null,
      telepon: p.telepon ? String(p.telepon) : null,
      kode_desa: kodeDesa,
      nama_desa: String(p.nama_desa ?? ''),
      nama_kecamatan: String(p.nama_kecamatan ?? 'Purworejo Klampok'),
      latitude: typeof p.latitude === 'number' ? p.latitude : Number(coords[1].toFixed(6)),
      longitude: typeof p.longitude === 'number' ? p.longitude : Number(coords[0].toFixed(6)),
      foto: p.foto ? String(p.foto) : null,
      sumber_data: String(p.sumber_data ?? ''),
    };
    const feat: Feature<Geometry, FacilityProps> = {
      type: 'Feature',
      id,
      geometry: f.geometry,
      properties: props,
    };
    fasilitasFeatures.push(feat);
    fasilitasIndexed.push({
      feature: feat,
      bbox: [coords[0], coords[1], coords[0], coords[1]],
      center: [coords[0], coords[1]],
    });
  });

  const jalanCountPerDesa: Record<string, number> = {};
  const jalanLenPerDesa: Record<string, number> = {};
  const jalanIndexed: IndexedFeature<RoadProps>[] = [];
  const jalanFeatures: Feature<Geometry, RoadProps>[] = [];
  let totalRoadM = 0;

  jalanRaw.features.forEach((f, idx) => {
    const p = (f.properties ?? {}) as Record<string, unknown>;
    const id = resolveNumericId(f, idx + 1);
    const kodeDesa = String(p.kode_desa ?? '');
    const panjangM = Number(p.panjang_m ?? 0) || 0;
    const bbox = computeBBox(f.geometry);
    const center = bboxCenter(bbox);
    totalRoadM += panjangM;
    jalanCountPerDesa[kodeDesa] = (jalanCountPerDesa[kodeDesa] ?? 0) + 1;
    jalanLenPerDesa[kodeDesa] = (jalanLenPerDesa[kodeDesa] ?? 0) + panjangM;

    const props: RoadProps = {
      id,
      osm_id: typeof p.osm_id === 'number' ? p.osm_id : null,
      nama_jalan: p.nama_jalan ? String(p.nama_jalan) : null,
      kelas_jalan: String(p.kelas_jalan ?? 'Jalan Lingkungan'),
      highway_osm: p.highway_osm ? String(p.highway_osm) : null,
      kode_desa: kodeDesa,
      nama_desa: String(p.nama_desa ?? ''),
      nama_kecamatan: String(p.nama_kecamatan ?? 'Purworejo Klampok'),
      permukaan: p.permukaan ? String(p.permukaan) : null,
      lebar_m: typeof p.lebar_m === 'number' ? p.lebar_m : null,
      satu_arah: p.satu_arah ? String(p.satu_arah) : null,
      panjang_m: Number(panjangM.toFixed(2)),
      sumber_data: String(p.sumber_data ?? 'OpenStreetMap'),
      bbox,
      center,
    };
    const feat: Feature<Geometry, RoadProps> = {
      type: 'Feature',
      id,
      geometry: f.geometry,
      properties: props,
    };
    jalanFeatures.push(feat);
    jalanIndexed.push({ feature: feat, bbox, center });
  });

  const perairanLenPerDesa: Record<string, number> = {};
  const perairanIndexed: IndexedFeature<WaterwayProps>[] = [];
  const perairanFeatures: Feature<Geometry, WaterwayProps>[] = [];
  let totalWaterM = 0;

  perairanRaw.features.forEach((f, idx) => {
    const p = (f.properties ?? {}) as Record<string, unknown>;
    const id = resolveNumericId(f, idx + 1);
    const kodeDesa = String(p.kode_desa ?? '');
    const panjangM = Number(p.panjang_m ?? 0) || 0;
    const bbox = computeBBox(f.geometry);
    const center = bboxCenter(bbox);
    totalWaterM += panjangM;
    perairanLenPerDesa[kodeDesa] = (perairanLenPerDesa[kodeDesa] ?? 0) + panjangM;

    const props: WaterwayProps = {
      id,
      osm_id: typeof p.osm_id === 'number' ? p.osm_id : null,
      nama_perairan: p.nama_perairan ? String(p.nama_perairan) : null,
      jenis: String(p.jenis ?? 'Sungai Utama'),
      waterway_osm: p.waterway_osm ? String(p.waterway_osm) : null,
      kode_desa: kodeDesa,
      nama_desa: String(p.nama_desa ?? ''),
      nama_kecamatan: String(p.nama_kecamatan ?? 'Purworejo Klampok'),
      panjang_m: Number(panjangM.toFixed(2)),
      sumber_data: String(p.sumber_data ?? 'OpenStreetMap'),
      bbox,
      center,
    };
    const feat: Feature<Geometry, WaterwayProps> = {
      type: 'Feature',
      id,
      geometry: f.geometry,
      properties: props,
    };
    perairanFeatures.push(feat);
    perairanIndexed.push({ feature: feat, bbox, center });
  });

  const bangCountPerDesa: Record<string, number> = {};
  const bangAreaPerDesa: Record<string, number> = {};
  const bangunanIndexed: IndexedFeature<BuildingProps>[] = [];
  let totalBangAreaM2 = 0;

  bangunanRaw.features.forEach((f, idx) => {
    const p = (f.properties ?? {}) as Record<string, unknown>;
    const id = resolveNumericId(f, idx + 1);
    const kodeDesa = String(p.kode_desa ?? '');
    const luasM2 = Number(p.luas_m2 ?? 0) || 0;
    const bbox = computeBBox(f.geometry);
    const center = bboxCenter(bbox);
    totalBangAreaM2 += luasM2;
    bangCountPerDesa[kodeDesa] = (bangCountPerDesa[kodeDesa] ?? 0) + 1;
    bangAreaPerDesa[kodeDesa] = (bangAreaPerDesa[kodeDesa] ?? 0) + luasM2;

    const props: BuildingProps = {
      id,
      nama_bangunan: p.nama_bangunan ? String(p.nama_bangunan) : null,
      kategori: String(p.kategori ?? 'Permukiman / Umum'),
      kode_desa: kodeDesa,
      nama_desa: String(p.nama_desa ?? ''),
      luas_m2: Number(luasM2.toFixed(2)),
    };
    bangunanIndexed.push({
      feature: {
        type: 'Feature',
        id,
        geometry: f.geometry,
        properties: props,
      },
      bbox,
      center,
    });
  });

  const batasDesaIndexed: IndexedFeature<VillageProps>[] = [];
  const batasDesaFeatures: Feature<Geometry, VillageProps>[] = [];
  let totalAreaHa = 0;

  batasRaw.features.forEach((f, idx) => {
    const p = (f.properties ?? {}) as Record<string, unknown>;
    const id = resolveNumericId(f, idx + 1);
    const kodeDesa = String(p.kode_desa ?? '');
    const luasHa = Number(p.luas_ha ?? 0) || 0;
    const bbox = computeBBox(f.geometry);
    const center = bboxCenter(bbox);
    totalAreaHa += luasHa;

    const props: VillageProps = {
      id,
      kode_desa: kodeDesa,
      gid_4: String(p.gid_4 ?? ''),
      nama_desa: String(p.nama_desa ?? ''),
      nama_kecamatan: String(p.nama_kecamatan ?? 'Purworejo Klampok'),
      nama_kabupaten: String(p.nama_kabupaten ?? 'Banjarnegara'),
      nama_provinsi: String(p.nama_provinsi ?? 'Jawa Tengah'),
      luas_ha: Number(luasHa.toFixed(2)),
      jumlah_fasilitas: fasilitasPerDesa[kodeDesa] ?? 0,
      jumlah_ruas_jalan: jalanCountPerDesa[kodeDesa] ?? 0,
      panjang_jalan_km: Number(((jalanLenPerDesa[kodeDesa] ?? 0) / 1000).toFixed(2)),
      jumlah_bangunan: bangCountPerDesa[kodeDesa] ?? 0,
      luas_bangunan_ha: Number(((bangAreaPerDesa[kodeDesa] ?? 0) / 10000).toFixed(2)),
      panjang_perairan_km: Number(((perairanLenPerDesa[kodeDesa] ?? 0) / 1000).toFixed(2)),
      bbox,
      center,
    };
    const feat: Feature<Geometry, VillageProps> = {
      type: 'Feature',
      id,
      geometry: f.geometry,
      properties: props,
    };
    batasDesaFeatures.push(feat);
    batasDesaIndexed.push({ feature: feat, bbox, center });
  });

  batasDesaFeatures.sort((a, b) => a.properties.nama_desa.localeCompare(b.properties.nama_desa));
  batasDesaIndexed.sort((a, b) =>
    a.feature.properties.nama_desa.localeCompare(b.feature.properties.nama_desa)
  );

  const summary: KecamatanSummary = {
    nama_kecamatan: 'Purwareja Klampok',
    nama_kabupaten: 'Banjarnegara',
    kode_kecamatan: '330402',
    jumlah_desa: batasDesaFeatures.length,
    jumlah_fasilitas: fasilitasFeatures.length,
    jumlah_ruas_jalan: jalanFeatures.length,
    panjang_jalan_km: Number((totalRoadM / 1000).toFixed(2)),
    jumlah_bangunan: bangunanIndexed.length,
    luas_bangunan_ha: Number((totalBangAreaM2 / 10000).toFixed(2)),
    jumlah_ruas_perairan: perairanFeatures.length,
    panjang_perairan_km: Number((totalWaterM / 1000).toFixed(2)),
    luas_ha: Number(totalAreaHa.toFixed(2)),
    kategori_counts: kategoriCounts,
  };

  cachedData = {
    batasDesa: { type: 'FeatureCollection', features: batasDesaFeatures },
    batasDesaIndexed,
    jalan: { type: 'FeatureCollection', features: jalanFeatures },
    jalanIndexed,
    perairan: { type: 'FeatureCollection', features: perairanFeatures },
    perairanIndexed,
    fasilitas: { type: 'FeatureCollection', features: fasilitasFeatures },
    fasilitasIndexed,
    bangunanIndexed,
    summary,
  };

  return cachedData;
}

export function getGeoData(): DataCache {
  return loadAll();
}

export function queryBuildingsByBBox(bbox: BBox, limit = 3500): FeatureCollection<Geometry, BuildingProps> {
  const { bangunanIndexed } = loadAll();
  const out: Feature<Geometry, BuildingProps>[] = [];
  for (let i = 0; i < bangunanIndexed.length; i++) {
    const item = bangunanIndexed[i];
    if (bboxesIntersect(item.bbox, bbox)) {
      out.push(item.feature);
      if (out.length >= limit) break;
    }
  }
  return { type: 'FeatureCollection', features: out };
}
