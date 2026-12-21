export type BBox = [number, number, number, number]; // [minx, miny, maxx, maxy]
export type LngLat = [number, number]; // [lng, lat]

export type EntityType = 'fasilitas' | 'desa' | 'jalan' | 'perairan';

export type BasemapId = 'light' | 'satellite' | 'osm';

export type ThemeMode = 'light' | 'dark';

export type LayerKey =
  | 'titik_fasilitas'
  | 'jalan'
  | 'bangunan'
  | 'perairan'
  | 'batas_desa';

export type LayerVisibility = Record<LayerKey, boolean>;

export interface VillageProps {
  id: number;
  kode_desa: string;
  gid_4: string;
  nama_desa: string;
  nama_kecamatan: string;
  nama_kabupaten: string;
  nama_provinsi: string;
  luas_ha: number;
  jumlah_fasilitas: number;
  jumlah_ruas_jalan: number;
  panjang_jalan_km: number;
  jumlah_bangunan: number;
  luas_bangunan_ha: number;
  panjang_perairan_km: number;
  bbox: BBox;
  center: LngLat;
}

export interface FacilityProps {
  id: number;
  osm_id: number | null;
  nama: string;
  kategori: string;
  sub_kategori: string;
  alamat: string | null;
  telepon: string | null;
  kode_desa: string;
  nama_desa: string;
  nama_kecamatan: string;
  latitude: number;
  longitude: number;
  foto: string | null;
  sumber_data: string;
}

export interface RoadProps {
  id: number;
  osm_id: number | null;
  nama_jalan: string | null;
  kelas_jalan: string;
  highway_osm: string | null;
  kode_desa: string;
  nama_desa: string;
  nama_kecamatan: string;
  permukaan: string | null;
  lebar_m: number | null;
  satu_arah: string | null;
  panjang_m: number;
  sumber_data: string;
  bbox?: BBox;
  center?: LngLat;
}

export interface WaterwayProps {
  id: number;
  osm_id: number | null;
  nama_perairan: string | null;
  jenis: string;
  waterway_osm: string | null;
  kode_desa: string;
  nama_desa: string;
  nama_kecamatan: string;
  panjang_m: number;
  sumber_data: string;
  bbox?: BBox;
  center?: LngLat;
}

export interface BuildingProps {
  id: number;
  nama_bangunan: string | null;
  kategori: string;
  kode_desa: string;
  nama_desa: string;
  luas_m2: number;
}

export interface SearchResultItem {
  entityType: EntityType;
  id: string;
  title: string;
  subtitle: string;
  kategori: string;
  subKategori: string;
  namaDesa: string;
  kodeDesa: string;
  alamat: string | null;
  telepon: string | null;
  sumberData: string;
  center: LngLat;
  bbox?: BBox;
  distanceM?: number;
  etaMin?: number;
  meta?: {
    luasHa?: number;
    panjangM?: number;
    panjangKm?: number;
    jumlahBangunan?: number;
    jumlahFasilitas?: number;
    kelasJalan?: string;
    jenisPerairan?: string;
  };
}

export interface KecamatanSummary {
  nama_kecamatan: string;
  nama_kabupaten: string;
  kode_kecamatan: string;
  jumlah_desa: number;
  jumlah_fasilitas: number;
  jumlah_ruas_jalan: number;
  panjang_jalan_km: number;
  jumlah_bangunan: number;
  luas_bangunan_ha: number;
  jumlah_ruas_perairan: number;
  panjang_perairan_km: number;
  luas_ha: number;
  kategori_counts: Record<string, number>;
}

export interface SavedBookmark {
  id: string;
  entityType: EntityType;
  title: string;
  subtitle: string;
  kategori: string;
  namaDesa: string;
  kodeDesa: string;
  center: LngLat;
  bbox?: BBox;
  alamat?: string | null;
  telepon?: string | null;
  sumberData?: string;
  isPreset?: boolean;
}
