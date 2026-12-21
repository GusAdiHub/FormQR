# FormQR — Desain UI

## Arah visual
Utility web satu halaman, tenang dan fungsional. Clean minimal / editorial ringan, bukan landing page SaaS. Pengguna langsung melihat generator. Tidak ada sidebar, hero besar, gradient, glassmorphism, animasi dekoratif, kartu bertumpuk, emoji dekorasi, badge berlebihan atau copy promosi AI. Gunakan ikon Lucide hanya bila membantu.

- Latar `#F7F8FA`, panel `#FFFFFF`, teks `#17212B`, teks sekunder `#52606D`, border `#DCE2E7`, aksen tunggal `#166534` (hijau tua), error `#B42318`.
- Font system sans-serif, judul 26–30px semibold, isi 14–16px. Radius 8px, border 1px, bayangan minimal/nihil. Spacing 8/12/16/24/32px. Fokus keyboard jelas dan kontras teks WCAG AA.
- Header sederhana: ikon QR kecil, FormQR, deskripsi singkat. Lebar konten maks. 1120px, padding 24px desktop / 16px mobile.

## Layout desktop (wireframe, bukan desain pixel-perfect)
```
FormQR                               Panduan penggunaan
--------------------------------------------------------
Buat QR Google Form secara massal
Satu form, satu QR untuk setiap kode.

+--------------------------------+ +-------------------+
| 1. Google Form                 | | Preview QR        |
| URL pre-filled [............]  | |                   |
| Parameter [entry.123456    v]  | |       [ QR ]      |
| Cara mendapatkan link          | |      acara001     |
|                                | |                   |
| 2. Daftar kode                 | | Status uji scan   |
| [ Pilih / lepas file XLSX/CSV ]| | [ Buka form ]     |
| Unduh template                 | +-------------------+
| 30 kode valid | 0 duplikat      |
|                                |
| 3. Tampilan QR                 |
| Isi tengah: Tanpa | Logo | Teks|
| [ Kontrol sesuai pilihan ]     |
| [ Buat 30 QR ]                 |
+--------------------------------+

Hasil (30)               Format [PNG v] [Unduh semua ZIP]
[Cari kode...]                      [Halaman 1 dari 3]
Kode       Preview        Status       Tindakan
acara001   [QR]           Valid        Salin | PNG | SVG
acara002   [QR]           Valid        Salin | PNG | SVG
```
- Dua kolom sekitar 2:1, panel preview sejajar bagian atas. Mobile satu kolom; form → preview → hasil. Tabel hasil menjadi baris/kartu ringkas; hindari overflow halaman.
- Deskripsi/panduan Google Form dalam disclosure ringkas: buat pertanyaan kode, menu Pre-fill form, isi contoh, salin link penuh. Template mudah ditemukan.
- Area upload dapat diklik, drag-and-drop dan akses keyboard. Tampilkan nama file, jumlah kode, daftar sampel, dan error nomor baris. Tombol Ganti file/Hapus file. Jangan tampilkan status sukses sebelum validasi.
- Custom mode logo: upload, thumbnail, slider ukuran 10–15% (atau turun otomatis bila perlu), hapus logo. Mode teks: teks sama / kode tiap panitia, input teks jika diperlukan. Modul QR selalu hitam di atas latar putih. Label luar berlaku untuk batch. Tombol Reset tampilan mengembalikan default.
- Preview live menggunakan kode pertama yang valid atau baris pilihan; tanpa kode valid gunakan empty state (bukan QR palsu). Status preview hanya berlaku untuk item tersebut. Jika konfigurasi berubah, hasil batch ditandai kedaluwarsa dan harus dibuat ulang.
- Hasil: filter kode, 12 item per halaman, preview lebih besar lewat dialog yang bisa ditutup keyboard, copy URL, unduh individual. Satu CTA utama per tahap; ZIP tampil setelah seluruh batch valid. Progres pembuatan tampil sebagai jumlah selesai / total, error nyata dan retry. Tidak perlu toast untuk setiap baris.
- Label form eksplisit, tombol minimal target 44px, error bukan warna saja, keyboard navigation, fokus modal dikembalikan. Loading tidak menggeser layout drastis. Tidak ada aksi dekoratif atau tombol placeholder.

## Copy utama
Judul: "Buat QR Google Form secara massal". CTA: "Buat QR". Empty: "Masukkan link dan daftar kode untuk melihat preview." Catatan: "QR membuka Google Form secara langsung. Kode otomatis terisi, tetapi masih bisa diubah di Google Forms." Setelah valid: "QR lolos uji decoder. Coba pindai sampel dengan HP sebelum dibagikan."
