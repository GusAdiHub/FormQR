# FormQR — Checklist implementasi

Status berdasarkan pengujian lokal 20 Desember 2026. Keterbatasan pengujian manual dan Docker dicatat di bawah.

- [x] F01 — Inisialisasi Vite/React/TS, Tailwind, lint/format/typecheck/test/build, lockfile; kerangka UI responsif sesuai DESIGN.
- [x] F02 — Engine URL: validasi domain/path, deteksi/pilih parameter, encoding, pemeliharaan parameter lain. Unit test URL tidak valid, multi-entry, parameter target berulang, spasi, `+`, `&`, Unicode, kode nol awal.
- [x] F03 — Import XLSX/CSV dan template; preview data, nomor baris, validasi batas, formula, duplikat, header salah, leading zero dan file rusak. Unit test fixture.
- [x] F04 — QR default PNG/SVG asli dari URL; nama file aman, quiet zone, decoder lokal cocok dengan URL. Unit/integration test beberapa panjang URL.
- [x] F05 — QR hitam di atas putih, logo lokal dan teks tengah (global/per kode), label luar, proteksi modul fungsi, batas ukuran/kontras. PNG dan SVG konsisten; uji scan decoder, kegagalan dan fallback; uji logo transparan, teks XML khusus dan kode panjang.
- [x] F06 — Workflow preview/live update, generate batch terbatas, progress, status per hasil, pencarian/paginasi, copy, ekspor individual dan ZIP+manifest. Uji invalidasi state, benturan nama file, formula injection pada manifest, ZIP lengkap, blokir unduhan gagal.
- [x] F07 — Verifikasi desktop 1440px dan mobile 375px, keyboard, upload/error/empty state, uji end-to-end 3 kode dan batch 500 kode (tanpa request eksternal). Uji hasil ekspor PNG/SVG melalui decoder; scan HP dan form aktif hanya jika tersedia, jika tidak catat belum diuji manual.
- [x] F08 — Siapkan Docker multi-stage build + Nginx static non-root dan compose dengan port host configurable (default bind 127.0.0.1:8085, jangan deploy). Dokumentasikan cara menjalankan npm dan Docker di README singkat. Jalankan lint, format:check, typecheck, test, build; uji Docker jika tersedia. Laporkan hasil nyata.

## Catatan verifikasi

- **F01** — Instalasi bersih dengan `npm ci --no-audit --no-fund` berhasil menggunakan lockfile. Build produksi diuji di Chromium pada 1440 px dan 375 px.
- **F02** — 15 tes URL lulus. Salin link juga diuji di Chromium dengan target kedua, Unicode, spasi, tanda khusus, parameter berulang dan fragment. Isi clipboard sama persis dengan URL yang diharapkan.
- **F03** — 6 tes spreadsheet lulus, termasuk kedua template, sheet terlihat pertama, tipe sel, nomor baris, nol awal, duplikat, file rusak dan batas ukuran serta jumlah kode. Unduh dan impor ulang template XLSX berhasil di browser.
- **F04–F05** — 9 tes QR lulus. PNG dan SVG yang diunduh berhasil didekode ke URL yang diharapkan. Uji browser mencakup pemangkasan tepi transparan PNG, logo pada ukuran 15%, karakter XML, label, teks per kode, modul hitam dan latar putih pada preview serta ekspor, penolakan kode panjang dan pemilihan otomatis matriks dengan ruang tengah aman. Ekspor PNG dan SVG berlogo pada kasus benturan berhasil didekode ke URL yang sama.
- **F06** — 6 tes batch dan ZIP lulus, termasuk pembatalan, benturan nama dan perlindungan manifest. Uji browser mencakup invalidasi hasil, pemblokiran unduhan gagal, pencarian, paginasi dan ZIP dua format.
- **F07** — 5 skenario Playwright lulus di Chromium, termasuk keyboard, dialog, keadaan kosong, error dan unggah. Batch 3 dan 500 kode lulus decoder lokal untuk kedua format. ZIP besar berisi 500 PNG dan manifest. Tidak terdeteksi permintaan HTTP eksternal selama skenario. Tampilan desktop dan mobile diperiksa melalui tangkapan layar. Pemindaian HP dan form aktif belum diuji karena tidak tersedia.
- **F08** — Dockerfile multi-stage, Nginx non-root, Compose dan README tersedia. Docker tidak terpasang sehingga build image, validasi Compose dan uji container belum dijalankan. Tidak ada deployment publik.

### Pemeriksaan akhir

`npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run test` (36/36), `npm run build` dan `npm run test:e2e` (5/5) lulus.
