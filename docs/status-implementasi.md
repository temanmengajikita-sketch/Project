# Status Implementasi KasirinAja

Status diperbarui berdasarkan kode yang benar-benar masuk ke repositori.

## Fondasi tahap pertama
- [x] Tipe data domain inti.
- [x] Skema SQLite lokal untuk produk, kategori, satuan, sesi kasir, penjualan, detail, stok, arus kas, tagihan terbuka, dan antrean sinkronisasi.
- [x] Inisialisasi database native melalui Capacitor SQLite.
- [x] Penyimpanan fallback browser untuk pengembangan.
- [x] Repository produk, kategori, satuan.
- [x] Checkout dengan validasi stok dan transaksi database atomik.
- [x] Ringkasan dashboard, riwayat penjualan, open bills, arus kas.
- [x] Ekspor cadangan JSON dengan checksum SHA-256.

## Belum selesai dan tidak boleh dianggap tersedia
- [ ] Impor/pemulihan backup ZIP dengan validasi checksum.
- [ ] Pembatalan transaksi dan pembalikan stok satu kali.
- [ ] Sesi kasir lengkap (buka/tutup dan rekonsiliasi).
- [ ] Layar produk/kategori/kasir terhubung penuh ke repository SQLite.
- [ ] Pembayaran QRIS dengan konfirmasi manual.
- [ ] Integrasi kamera/barcode Android.
- [ ] Plugin printer Bluetooth Classic dan USB ESC/POS.
- [ ] Sinkronisasi Google Spreadsheet dengan konfigurasi, retry, idempotensi, dan kebijakan konflik.
- [ ] Tema gelap/terang dan bahasa Indonesia/Inggris.
- [ ] Pengumuman dari spreadsheet.
- [ ] Pengujian unit, integrasi, dan perangkat Android.

## Prinsip
SQLite merupakan sumber data utama di Android. Browser menggunakan penyimpanan fallback hanya untuk pengembangan. Jangan menerbitkan rilis produksi sebelum daftar pengujian dan fitur kritis selesai.
