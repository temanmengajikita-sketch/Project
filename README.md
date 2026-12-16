# KasirinAja

KasirinAja adalah fondasi aplikasi kasir Android dengan pendekatan **offline-first**. Antarmuka dan dokumentasi menggunakan Bahasa Indonesia.

## Status pengembangan

Repository sedang dikembangkan bertahap. Fitur produk, kasir, transaksi, sesi kasir, arus kas, laporan dasar, backup/pemulihan JSON, dan tagihan tertunda telah memiliki implementasi awal. Fitur tersebut tetap memerlukan pengujian menyeluruh pada Android sebelum dinyatakan siap produksi. Pemindaian barcode kamera sudah memiliki integrasi awal ML Kit, tetapi tetap memerlukan uji pada perangkat Android. Printer thermal sudah memiliki integrasi awal untuk pencarian printer dan cetak struk ESC/POS, tetapi perlu pengujian pada perangkat nyata. Sinkronisasi Google Spreadsheet penuh dan integrasi QRIS otomatis belum tersedia.

## Teknologi

- Nuxt 4, Vue 3, TypeScript
- Pinia
- Capacitor 8 untuk Android (minimum Android 8.0 / API 26)
- SQLite melalui Capacitor Community SQLite
- Bun untuk pengelolaan dependensi

## Menjalankan aplikasi web

Pastikan Bun dan Node.js tersedia, lalu jalankan:

```bash
bun install
bun run dev
```

## Membangun versi web statis

```bash
bun run generate
```

## Menyiapkan Android

```bash
bun run generate
bunx cap add android
bunx cap sync android
bunx cap open android
```

Application ID: `com.kasirinaja.app`

## Rencana tahap berikutnya

1. Penyempurnaan pengaturan toko dan tema dengan antarmuka Bahasa Indonesia saja.
2. Pengujian alur database, kasir, stok, laporan, dan backup/pemulihan.
3. Integrasi Google Spreadsheet opsional dengan antrean Outbox.
4. Integrasi kamera/barcode dan printer ESC/POS.
5. Pengujian perangkat Android dan GitHub Actions untuk APK Release.

## Keamanan

Jangan menyimpan password, token rahasia, atau berkas keystore di repository. APK Release harus ditandatangani menggunakan keystore milik pemilik aplikasi.