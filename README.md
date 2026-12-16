# KasirinAja

KasirinAja adalah fondasi aplikasi kasir Android dengan pendekatan **offline-first**. Antarmuka dan dokumentasi menggunakan Bahasa Indonesia.

## Status pengembangan

Repository ini baru memasuki tahap fondasi. Dashboard awal sudah dibuat, tetapi fitur transaksi, database SQLite operasional, printer, QRIS, sinkronisasi Google Spreadsheet, dan APK Release belum selesai.

## Teknologi

- Nuxt 4, Vue 3, TypeScript
- Pinia
- Capacitor 8 untuk Android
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

1. Database SQLite, skema, dan migrasi.
2. Manajemen produk, kategori, dan satuan.
3. Keranjang, kasir, transaksi atomik, dan stok.
4. Sesi kasir, arus kas, laporan, dan Open Bills.
5. Backup dan pemulihan.
6. Integrasi Google Spreadsheet dengan antrean Outbox.
7. Pengujian perangkat Android dan GitHub Actions untuk APK Release.

## Keamanan

Jangan menyimpan password, token rahasia, atau berkas keystore di repository. APK Release harus ditandatangani menggunakan keystore milik pemilik aplikasi.