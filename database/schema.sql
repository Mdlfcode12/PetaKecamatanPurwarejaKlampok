-- Skema PostgreSQL + PostGIS siap pakai untuk migrasi WebGIS Kecamatan Purwareja Klampok
-- Jalankan setelah mengimpor ke-5 tabel dari ../mapping_kecamatan.gpkg

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Relasi antar tabel menggunakan kode_desa (BPS)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'uq_batas_desa_kode'
  ) THEN
    ALTER TABLE batas_desa ADD CONSTRAINT uq_batas_desa_kode UNIQUE (kode_desa);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_jalan_desa') THEN
    ALTER TABLE jalan ADD CONSTRAINT fk_jalan_desa FOREIGN KEY (kode_desa) REFERENCES batas_desa (kode_desa);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_bangunan_desa') THEN
    ALTER TABLE bangunan ADD CONSTRAINT fk_bangunan_desa FOREIGN KEY (kode_desa) REFERENCES batas_desa (kode_desa);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_titik_desa') THEN
    ALTER TABLE titik_fasilitas ADD CONSTRAINT fk_titik_desa FOREIGN KEY (kode_desa) REFERENCES batas_desa (kode_desa);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_perairan_desa') THEN
    ALTER TABLE perairan ADD CONSTRAINT fk_perairan_desa FOREIGN KEY (kode_desa) REFERENCES batas_desa (kode_desa);
  END IF;
END $$;

-- Indeks Spasial (GIST) untuk query BBOX dan ST_DWithin super cepat
CREATE INDEX IF NOT EXISTS idx_batas_desa_geom ON batas_desa USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_jalan_geom ON jalan USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_bangunan_geom ON bangunan USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_titik_fasilitas_geom ON titik_fasilitas USING GIST (geom);
CREATE INDEX IF NOT EXISTS idx_perairan_geom ON perairan USING GIST (geom);

-- Indeks Filter Relasional
CREATE INDEX IF NOT EXISTS idx_jalan_kode_desa ON jalan (kode_desa);
CREATE INDEX IF NOT EXISTS idx_bangunan_kode_desa ON bangunan (kode_desa);
CREATE INDEX IF NOT EXISTS idx_titik_kode_desa ON titik_fasilitas (kode_desa);
CREATE INDEX IF NOT EXISTS idx_titik_kategori ON titik_fasilitas (kategori);
CREATE INDEX IF NOT EXISTS idx_perairan_kode_desa ON perairan (kode_desa);

-- Indeks Pencarian Teks (GIN Trigram) untuk autocomplete toleran typo
CREATE INDEX IF NOT EXISTS idx_titik_nama_trgm ON titik_fasilitas USING GIN (nama gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_titik_alamat_trgm ON titik_fasilitas USING GIN (alamat gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_desa_nama_trgm ON batas_desa USING GIN (nama_desa gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_jalan_nama_trgm ON jalan USING GIN (nama_jalan gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_perairan_nama_trgm ON perairan USING GIN (nama_perairan gin_trgm_ops);

-- Contoh view ringkasan statistik per desa untuk API batas-desa
CREATE OR REPLACE VIEW v_statistik_desa AS
SELECT
  d.id,
  d.kode_desa,
  d.nama_desa,
  d.luas_ha,
  COALESCE(f.jumlah_fasilitas, 0) AS jumlah_fasilitas,
  COALESCE(j.jumlah_ruas_jalan, 0) AS jumlah_ruas_jalan,
  ROUND(COALESCE(j.panjang_jalan_km, 0)::numeric, 2) AS panjang_jalan_km,
  COALESCE(b.jumlah_bangunan, 0) AS jumlah_bangunan,
  ROUND(COALESCE(b.luas_bangunan_ha, 0)::numeric, 2) AS luas_bangunan_ha,
  ROUND(COALESCE(p.panjang_perairan_km, 0)::numeric, 2) AS panjang_perairan_km,
  d.geom
FROM batas_desa d
LEFT JOIN (
  SELECT kode_desa, COUNT(*) AS jumlah_fasilitas
  FROM titik_fasilitas GROUP BY kode_desa
) f ON f.kode_desa = d.kode_desa
LEFT JOIN (
  SELECT kode_desa, COUNT(*) AS jumlah_ruas_jalan, SUM(panjang_m) / 1000.0 AS panjang_jalan_km
  FROM jalan GROUP BY kode_desa
) j ON j.kode_desa = d.kode_desa
LEFT JOIN (
  SELECT kode_desa, COUNT(*) AS jumlah_bangunan, SUM(luas_m2) / 10000.0 AS luas_bangunan_ha
  FROM bangunan GROUP BY kode_desa
) b ON b.kode_desa = d.kode_desa
LEFT JOIN (
  SELECT kode_desa, SUM(panjang_m) / 1000.0 AS panjang_perairan_km
  FROM perairan GROUP BY kode_desa
) p ON p.kode_desa = d.kode_desa;
