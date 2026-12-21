# WebGIS Kecamatan Purwareja Klampok

Aplikasi WebGIS interaktif berbasis **Next.js (App Router, TypeScript)**, **Tailwind CSS**, dan **MapLibre GL JS** untuk memetakan seluruh **8 desa di Kecamatan Purwareja Klampok, Kabupaten Banjarnegara** dengan fitur pencarian spasial multi-layer, *progressive zoom* ala Google Maps, dan UI 3 kolom modern yang siap di-hosting langsung ke **Vercel**.

## Ringkasan Data Spasial (`data/*.geojson`)

| Layer | File | Geometri | Jumlah Fitur |
| :--- | :--- | :--- | ---: |
| Batas Desa | `data/batas_desa.geojson` | MultiPolygon | 8 |
| Jaringan Jalan | `data/jalan.geojson` | LineString | 514 (`120,72 km`) |
| Bangunan | `data/bangunan.geojson` | MultiPolygon | 9.988 (`131,86 ha`) |
| Titik Fasilitas | `data/titik_fasilitas.geojson` | Point | 224 |
| Perairan | `data/perairan.geojson` | LineString | 52 (`15,23 km`) |

> Saat ini berjalan dalam **mode tanpa database** (membaca `data/*.geojson` langsung di server dengan *module cache* & filter BBOX untuk 9.988 bangunan). Skema migrasi **PostgreSQL + PostGIS** sudah disediakan di `database/schema.sql` dan `scripts/migrate_gpkg_to_postgis.py`.

## Fitur Utama

- **Pencarian Spasial Multi-Layer (`/api/search`)**: Cari fasilitas, nama sekolah/RS/masjid, alamat, nama desa, jalan, dan sungai dengan autocomplete cepat, navigasi keyboard, filter desa, dan filter kategori.
- **Pencarian Fasilitas Terdekat (`/api/nearby`)**: Tombol aksi oranye mencari fasilitas dalam radius `1 km` lengkap dengan garis penghubung & estimasi waktu tempuh di peta.
- **Progressive Zoom ala Google Maps**:
  - `bangunan` dimuat otomatis berdasarkan area pandang (`bbox`) saat zoom `>= 14`.
  - `jalan`, `perairan`, dan `titik_fasilitas` tampil bertingkat sesuai skala zoom (kecamatan → desa → blok).
- **Basemap Switcher**: Pilihan peta **Light**, **Satelit (Esri)**, dan **OSM**.
- **Lokasi Tersimpan (`localStorage`)**: Bookmark fasilitas favorit langsung di browser.

## Menjalankan Lokal

```powershell
npm install
npm run dev
```

Buka `http://localhost:3000`.

## Pemeriksaan Build

```powershell
npm run lint
npm run typecheck
npm run build
```

## Deploy ke Vercel

1. Push folder ini ke repository GitHub Anda (pastikan `data/*.geojson` ikut ter-push).
2. Buka [vercel.com](https://vercel.com) → **Add New Project** → pilih repository → klik **Deploy**.
3. Tidak perlu konfigurasi Environment Variable apa pun untuk mode saat ini.

Atau langsung lewat CLI:

```powershell
npx vercel --prod
```

## Migrasi ke PostgreSQL + PostGIS (Nanti)

Ketika siap menggunakan Cloud PostgreSQL (Supabase / Neon):

```powershell
set DATABASE_URL=postgresql://postgres:password@host:5432/postgres?sslmode=require
python scripts/migrate_gpkg_to_postgis.py
```
# PetaKecamatanPurwarejaKlampok
# PetaKecamatanPurwarejaKlampok
