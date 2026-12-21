# FormQR — Spesifikasi MVP

## Tujuan
Satu URL Google Forms pre-filled + spreadsheet kode yang sudah ada → satu URL dan satu QR unik per kode. Saat dipindai, QR langsung membuka Google Forms asli dengan jawaban kode otomatis terisi. Tidak ada redirect melalui FormQR. QR tetap berfungsi bila FormQR offline, sepanjang form tujuan dapat diakses.

Di Google Forms, kode panitia adalah pertanyaan jawaban singkat, disarankan wajib. Jawaban pre-filled tetap dapat dilihat dan diubah peserta; ini bukan mekanisme autentikasi atau pencegahan kecurangan. FormQR tidak memeriksa status publik, isi pertanyaan, maupun submission form.

## Alur
1. Pengguna membuat satu pre-filled link melalui menu Google Forms dengan kode contoh (mis. `CONTOH123`).
2. Tempel URL lengkap, pilih parameter `entry.*` yang akan diganti bila lebih dari satu.
3. Upload `.xlsx` atau `.csv` satu kolom `kode_panitia`; lihat preview dan validasi.
4. Atur desain QR bersama untuk seluruh batch (opsional), generate dan validasi hasil.
5. Salin URL, unduh PNG/SVG individual atau ZIP seluruh hasil valid sesuai format yang dipilih.

## Kontrak input
Contoh URL ilustratif (bukan form aktif):
```
https://docs.google.com/forms/d/e/FORM_ID/viewform?usp=pp_url&entry.123456=CONTOH123
```
- Hanya HTTPS, hostname tepat `docs.google.com`, path respons Google Forms `/forms/d/e/<id>/viewform` atau `/forms/d/<id>/viewform` (boleh variasi `/forms/u/<n>/...` yang didukung). Tolak kredensial URL, port nonstandar, link edit, link pendek `forms.gle` dan URL tanpa parameter `entry.<angka>`; arahkan pengguna mengambil pre-filled URL lengkap.
- Gunakan `URL` / `URLSearchParams`, bukan replace string global. Tampilkan parameter dan nilai contoh yang sudah didekode. Jika hanya satu kandidat tunggal, pilih otomatis; jika banyak, pengguna wajib memilih. Jangan mengklaim bisa mendeteksi nama pertanyaan dari ID.
- Target harus punya tepat satu nilai dan nilai contoh tidak kosong; parameter target berulang tidak didukung MVP. Pertahankan seluruh parameter lain (termasuk yang berulang), fragment, dan tujuan URL secara semantik. Ganti hanya nilai target dengan kode asli. Encode sekali menggunakan URLSearchParams.

Contoh spreadsheet:
```csv
kode_panitia
acara001
acara002
humas001
```
- Header wajib `kode_panitia` (boleh trim, BOM dan perbedaan kapitalisasi header). XLSX membaca sheet pertama yang terlihat; tampilkan nama sheet. Abaikan baris sepenuhnya kosong; data pada kolom lain ditolak dengan petunjuk template. Pertahankan nomor baris asli.
- Kode dibaca sebagai teks, trim spasi tepi, pertahankan huruf besar/kecil dan nol awal. Untuk XLSX gunakan nilai teks atau representasi tampilan sel; beri peringatan jika sel numerik berisiko kehilangan nol awal dan minta format Text. Tolak formula, error cell, tanggal, boolean, kode kosong pada baris berisi data, kontrol karakter atau lebih dari 128 karakter. Jangan mengevaluasi formula.
- Kode duplikat setelah trim (case-insensitive) memblokir generate dan tampilkan nomor baris terkait; jangan membuangnya diam-diam. Semua kesalahan input harus diselesaikan sebelum generate.
- Batas MVP yang dapat dikonfigurasi: 500 kode per batch, file spreadsheet 5 MB. Tolak input di atas batas dengan pesan jelas, bukan truncate. Template unduhan CSV/XLSX satu kolom dengan contoh.

## Custom QR (global untuk batch)
- Mode tengah: tanpa isi (default), logo, atau teks. Logo dan teks tengah saling eksklusif. Logo PNG/JPEG maksimal 2 MB, diproses lokal dan pertahankan aspect ratio; tanpa SVG upload atau URL logo eksternal.
- Mode teks: teks sama untuk semua QR atau gunakan kode panitia masing-masing. Teks pendek (maks. 8 karakter untuk teks khusus), satu baris, font sans-serif tebal; kode lebih panjang tidak dipotong diam-diam, minta mode lain. Label kode di luar QR tersedia sebagai opsi terpisah (di bawah quiet zone).
- Modul QR selalu hitam di atas latar putih. Pertahankan bentuk modul persegi dan finder pattern standar.
- Error correction H ketika ada isi tengah (boleh H untuk semua). Quiet zone minimal 4 modul pada semua sisi. Gunakan pelat latar kecil dengan padding di tengah; batas ukuran awal 10% dan maksimum 15% lebar matriks aktif termasuk padding, bukan seluruh gambar. Jangan menutupi finder/separator, timing, alignment, format/version atau modul fungsi lain. Gunakan masker modul fungsi yang benar; bila overlay bertabrakan, perkecil atau minta pengguna mengubah mode. Jangan menghapus modul fungsi demi desain.
- Preview harus memakai renderer dan konfigurasi yang sama dengan ekspor. Render PNG dengan skala piksel integer, target sisi sekitar 1024 px atau lebih bila dibutuhkan untuk modul utuh. SVG harus mandiri (logo tertanam sebagai data URI dari raster lokal, teks di-escape; tidak ada script, font remote, link eksternal atau HTML pengguna). Label luar tidak boleh mengurangi quiet zone.
- Decode gambar final lokal dengan decoder independen; hasil harus sama persis dengan URL unik. Uji PNG dan rasterisasi SVG ekspor sesuai mode. Jangan menyediakan unduhan untuk hasil gagal; tunjukkan saran kurangi isi tengah/nonaktifkan custom dan izinkan generate ulang. ZIP penuh hanya tersedia jika seluruh baris lolos. Decoder sukses tidak menjamin semua perangkat/kondisi cetak; sarankan scan sampel dengan HP.

## Ekspor dan state
- Output per baris: kode, URL unik, preview QR, status validasi, Copy link, Unduh PNG, Unduh SVG.
- ZIP: pilih PNG atau SVG, satu file per kode, nama file dari kode (`acara001.png`). Sanitasi karakter nama file/path traversal dan atasi benturan nama hasil sanitasi secara deterministik (mis. suffix nomor baris). Kode di URL tidak boleh diubah karena sanitasi nama file. Sertakan `manifest.csv` berisi kode, URL, nama file; amankan sel spreadsheet dari formula injection tanpa mengubah payload QR.
- Setelah input/pengaturan berubah, invalidasi hasil lama dan nonaktifkan ekspor sampai generate ulang. Tampilkan progres aktual, pembatalan jika memungkinkan dan kegagalan per baris. Proses bertahap dengan concurrency terbatas; jangan membuat ratusan canvas sekaligus. Preview hasil dipaginasi. Lepas object URL/bitmap ketika tidak dipakai.
- Data hanya di memori sesi; refresh menghapus input/hasil. Tidak ada penyimpanan kode/logo/link permanen. Jangan memuat Google Form otomatis atau melakukan request ke URL tujuan; tombol Buka form membuka tab baru atas tindakan pengguna.

## Di luar scope
Generator kode panitia, input daftar nama, edit Google Forms, Google API/Apps Script, scraping opsi form, shortener, QR dinamis, login, backend, DB, tracking tiket, pembayaran, analitik, sistem referral aman, editor poster.

## Referensi
- Google Forms pre-filled: https://support.google.com/docs/answer/2839588
- Panduan QR dan quiet zone: https://www.qrcode.com/en/faq.html
- Batas 500/5 MB/15% adalah keputusan MVP konservatif, bukan batas standar QR atau jaminan scan.
