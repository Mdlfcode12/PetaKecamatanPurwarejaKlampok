"""Migrasi 5 layer dari ../mapping_kecamatan.gpkg ke Cloud PostgreSQL + PostGIS.

Penggunaan:
  set DATABASE_URL=postgresql://postgres:password@host:5432/postgres?sslmode=require
  python scripts/migrate_gpkg_to_postgis.py

Prasyarat:
  - GDAL/OGR (ogr2ogr) terpasang (mis. dari instalasi QGIS)
  - psycopg2-binary (pip install psycopg2-binary)
"""

from __future__ import annotations

import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GPKG_PATH = ROOT.parent / "mapping_kecamatan.gpkg"
SCHEMA_SQL = ROOT / "database" / "schema.sql"
TABLES = ["batas_desa", "jalan", "bangunan", "titik_fasilitas", "perairan"]
EXPECTED_COUNTS = {
    "batas_desa": 8,
    "jalan": 514,
    "bangunan": 9988,
    "titik_fasilitas": 224,
    "perairan": 52,
}


def find_ogr2ogr() -> str:
    found = shutil.which("ogr2ogr")
    if found:
        return found
    for candidate in (
        r"C:\Program Files\QGIS 3.44.15\bin\ogr2ogr.exe",
        r"C:\OSGeo4W\bin\ogr2ogr.exe",
    ):
        if Path(candidate).exists():
            return candidate
    raise FileNotFoundError("ogr2ogr tidak ditemukan. Pastikan QGIS/GDAL terpasang.")


def main() -> None:
    db_url = os.environ.get("DATABASE_URL")
    if not db_url:
        print("ERROR: Environment variable DATABASE_URL belum diisi.", file=sys.stderr)
        sys.exit(1)

    if not GPKG_PATH.exists():
        print(f"ERROR: GeoPackage tidak ditemukan: {GPKG_PATH}", file=sys.stderr)
        sys.exit(1)

    ogr = find_ogr2ogr()
    pg_conn = f"PG:{db_url}"

    for tbl in TABLES:
        print(f"Mengimpor tabel '{tbl}'...")
        cmd = [
            ogr,
            "-f", "PostgreSQL",
            pg_conn,
            str(GPKG_PATH),
            tbl,
            "-nln", tbl,
            "-lco", "GEOMETRY_NAME=geom",
            "-lco", "FID=id",
            "-lco", "SPATIAL_INDEX=NONE",
            "-t_srs", "EPSG:4326",
            "-overwrite",
            "-progress",
        ]
        subprocess.run(cmd, check=True)

    try:
        import psycopg2  # type: ignore
    except ImportError:
        print(
            "\nImport tabel selesai! Install psycopg2-binary atau jalankan database/schema.sql "
            "secara manual di SQL Editor (Supabase/Neon/pgAdmin)."
        )
        return

    print("Menjalankan database/schema.sql (constraint + indeks GIST/GIN)...")
    sql = SCHEMA_SQL.read_text(encoding="utf-8")
    with psycopg2.connect(db_url) as conn:
        with conn.cursor() as cur:
            cur.execute(sql)
            print("\nVerifikasi jumlah baris & validitas geometri:")
            for tbl in TABLES:
                cur.execute(f"SELECT COUNT(*), COUNT(*) FILTER (WHERE NOT ST_IsValid(geom)) FROM {tbl}")
                cnt, invalid = cur.fetchone()
                exp = EXPECTED_COUNTS[tbl]
                status = "OK" if cnt == exp and invalid == 0 else "PERLU CEK"
                print(f"  {tbl}: {cnt} baris (target {exp}), invalid={invalid} [{status}]")
        conn.commit()

    print("\nMigrasi selesai.")


if __name__ == "__main__":
    main()
