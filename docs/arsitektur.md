# Arsitektur KasirinAja

## Prinsip

- Offline-first: operasi kasir harus tetap berjalan tanpa internet.
- SQLite lokal menjadi sumber data operasional utama.
- Google Spreadsheet hanya salinan online/backup opsional.
- Sinkronisasi dilakukan atas perintah pengguna dan menggunakan antrean lokal.
- Perubahan skema database harus melalui migrasi berversi.

## Lapisan yang direncanakan

1. Antarmuka: halaman Nuxt/Vue.
2. State: Pinia untuk state antarmuka dan alur kerja.
3. Domain: validasi harga, stok, pembayaran, dan transaksi.
4. Penyimpanan: SQLite melalui plugin Capacitor.
5. Integrasi: printer, kamera/barcode, dan sinkronisasi Google.

## Status

Dokumen ini menjelaskan rancangan awal. Implementasi lapisan domain dan database belum selesai.