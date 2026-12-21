# FormQR

FormQR membuat QR dari satu link pre-filled Google Forms dan spreadsheet berisi satu kolom `kode_panitia`. Buka aplikasi, tempel link, pilih parameter kode, lalu unggah CSV atau XLSX. Setelah QR lolos uji decoder, unduh hasil sebagai PNG, SVG, atau ZIP.

Aplikasi memproses data di browser dan menyimpannya di memori selama sesi. QR membuka Google Forms secara langsung. Peserta masih bisa mengubah jawaban yang terisi otomatis.

## Jalankan dengan npm

Gunakan Node.js 24 LTS. Instalasi memerlukan akses ke registry npm dan [CDN resmi SheetJS](https://docs.sheetjs.com/docs/getting-started/installation/frameworks/).

```sh
npm ci
npm run dev
```

Buka `http://localhost:5173`. Build produksi tersedia di `dist/` setelah menjalankan `npm run build`.

## Jalankan dengan Docker

```sh
docker compose up --build
```

Buka `http://127.0.0.1:8085`. Tetapkan `FORMQR_PORT` untuk menggunakan port host lain, misalnya `FORMQR_PORT=8086 docker compose up --build`. Hentikan dengan `docker compose down`.

## Verifikasi

```sh
npm run lint
npm run format:check
npm run typecheck
npm run test
npm run build
npx playwright install chromium
npm run test:e2e
```

Uji browser menjalankan build pada loopback. Untuk form aktif, pindai satu sampel dengan HP dan pastikan nilai kode muncul pada pertanyaan yang benar sebelum membagikan hasil.
