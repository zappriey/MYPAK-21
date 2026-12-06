# MYPAK-21 · Portal Pedagogi-BM 21

Portal untuk guru Bahasa Melayu yang mengandungi:

- **Direktori Aktiviti PAK-21**: 20 aktiviti teras dan sumbangan komuniti, dengan penapis kemahiran DSKP, mod, fasa PdP dan carian, serta modal panduan RPH yang boleh disalin.
- **Sumbangan & Perkongsian Guru**: borang "Kongsi Idea PAK-21" dengan pilihan Sekolah Rendah (Tahun 1–6) / Sekolah Menengah (Tingkatan 1–5) dan muat naik gambar contoh BBM. Setiap sumbangan disemak admin sebelum diterbitkan.
- **Penjana RPH Pintar**: pilih tahap, kemahiran, salah satu daripada 7 model pengajaran (Bengkel RPH), tandakan SK & SP daripada DSKP (Tingkatan 4 & 5 disediakan), pilih aktiviti PAK-21, kemudian salin atau muat turun RPH dalam format RPH KSSM.
- **Panel Admin** (`/admin`): semak, sunting, luluskan, minta pembetulan atau tolak sumbangan; sunting setiap segmen (pengepala, hero, aktiviti, borang, penjana, footer); urus 7 model pengajaran; import DSKP baharu.

## Teknologi

Node.js 20+, Express, SQLite (better-sqlite3), Multer untuk muat naik gambar. Antara muka ialah HTML + JavaScript biasa dengan Tailwind CDN, jadi tiada langkah build.

## Mula guna

```bash
npm install
cp .env.example .env   # tetapkan ADMIN_PASSWORD
npm start              # http://localhost:3000, admin di http://localhost:3000/admin
```

Pada larian pertama, pangkalan data `data/mypak21.db` dicipta dan diisi dengan aktiviti, kandungan segmen, 7 model pengajaran dan DSKP Tingkatan 4 & 5. Jika `ADMIN_PASSWORD` tidak ditetapkan, kata laluan sementara dipaparkan dalam log pelayan.

```bash
npm test               # ujian API (node:test)
```

## Pemboleh ubah persekitaran

| Nama | Lalai | Keterangan |
|---|---|---|
| `PORT` | `3000` | Port pelayan |
| `ADMIN_USERNAME` | `admin` | Nama pengguna admin pertama |
| `ADMIN_PASSWORD` | (rawak) | Kata laluan admin pertama |
| `COOKIE_SECURE` | `false` | Tetapkan `true` apabila dihoskan dengan HTTPS |
| `DB_FILE` | `data/mypak21.db` | Lokasi pangkalan data SQLite |
| `UPLOAD_DIR` | `uploads/` | Lokasi gambar BBM yang dimuat naik |

## Menambah DSKP lain (Tingkatan 1–3, Tahun 1–6)

1. `pdftotext -layout DSKP.pdf dskp.txt`
2. `python3 scripts/extract_dskp.py dskp.txt dskp.json` (format KSSM menengah; semak hasilnya)
3. Panel Admin → **Penjana RPH, DSKP & Model** → Import DSKP baharu.

Format JSON: `[{"level": "Tingkatan 1", "skill": "Membaca", "kod": "2.1", "sk": "…", "sp": [{"kod": "2.1.1", "teks": "…"}]}]`. Medan `ting: 4` juga diterima sebagai ganti `level`.

## Hosting

Aplikasi ini memerlukan pelayan Node.js dengan storan kekal untuk `DB_FILE` dan `UPLOAD_DIR`, contohnya Render, Railway, Fly.io atau VPS. GitHub Pages dan Netlify statik tidak sesuai kerana sistem ini mempunyai pangkalan data dan log masuk admin.

## Struktur

```
src/        pelayan Express, API, pangkalan data dan pengesahan admin
public/     portal awam (index.html) dan panel admin (admin.html)
data/       data benih: aktiviti, kandungan, model dan DSKP T4 & T5
scripts/    pengekstrak SK/SP daripada PDF DSKP
test/       ujian API
```
