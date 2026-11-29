# Tanda Terima DPR (PWA)

PWA statis: isi data harian, simpan otomatis di Local Storage, pratinjau & buat PDF A4 di perangkat, lalu bagikan/unduh.

## Deploy ke GitHub Pages
1. Unggah seluruh isi folder ini ke repo (root atau folder `docs/`).
2. Settings → Pages → pilih branch & folder tersebut.
3. Buka `https://<user>.github.io/<repo>/` → di Android: menu Chrome → "Instal aplikasi".
Semua path relatif, jadi aman di subpath. Setelah kunjungan pertama, aplikasi (termasuk jsPDF & font) bisa dibuka offline.

## Struktur
- `logic.js` aturan bisnis murni (kalender, LIBUR, total, storage) · `layout.js` model tata letak dokumen (satu sumber untuk pratinjau & PDF) · `render.js` renderer canvas + PDF · `app.js` UI.
- `vendor/jspdf.umd.min.js`, `fonts/*.subset.ttf` (Carlito = metrik Calibri, Liberation Sans = metrik Arial) di-bundle lokal, tanpa CDN.

## Menyetel kesetiaan terhadap Excel
Semua angka ada di `layout.js`: `COL_CH` (lebar kolom), `ROW_H` (tinggi baris), `MARGIN`, dan tabel `F` (font Calibri/Arial + bold per area).
Setiap mengubah aset, naikkan `VERSION` di `sw.js`.
