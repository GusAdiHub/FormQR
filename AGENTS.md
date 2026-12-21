# FormQR — Panduan Codex

## Acuan
- `SPEC.md`: scope, input/output, aturan engine dan kriteria penerimaan.
- `DESIGN.md`: layout, visual, dan perilaku UI.
- `TASKS.md`: urutan kerja dan status aktual. Jangan menandai selesai tanpa verifikasi.
- Jangan menambah fitur di luar scope. Jika ada konflik, utamakan keutuhan URL, privasi, dan keterbacaan QR, lalu laporkan.

## Aturan implementasi
- React + Vite + TypeScript, Tailwind CSS, komponen seperlunya; tidak ada backend, database, login atau Google API.
- Semua parsing, pembuatan QR, logo, validasi dan ekspor dikerjakan lokal di browser. Jangan kirim URL, spreadsheet, atau logo ke layanan eksternal; tanpa telemetry/CDN runtime.
- Gunakan `qrcode`, `xlsx` (SheetJS), `jszip`, decoder QR lokal (mis. `jsQR`), Vitest, ESLint dan Prettier. Verifikasi sumber distribusi resmi dan kompatibilitas sebelum instalasi; gunakan lockfile.
- Pisahkan engine murni dari UI dan efek browser. TypeScript strict; hindari `any`, duplikasi, abstraksi dan dependency berlebihan.
- Gunakan Google Form pre-filled yang diberikan pengguna, bukan URL redirect FormQR. Jangan membuat kode panitia otomatis.
- UI berbahasa Indonesia. Jangan gunakan data demo sebagai data sungguhan atau tombol palsu. Data contoh hanya untuk fixture dan panduan.
- Jangan klaim QR bisa dipindai sebelum pengujian decoder lokal; jangan bypass error atau validasi untuk meloloskan build.
- Kerjakan tugas berurutan, jalankan lint, typecheck, test dan build. Catat hasil aktual atau blocker singkat di TASKS.md. Jangan membuat deployment publik tanpa perintah.

## Perintah yang harus tersedia
`npm run dev`, `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm run test` (sekali jalan), `npm run build`.
