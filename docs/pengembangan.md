# Panduan Pengembangan

## Prasyarat

- Bun versi stabil.
- Node.js versi LTS yang kompatibel dengan Nuxt.
- Java 21 untuk Android.
- Android SDK dan Android Studio untuk build lokal.
- Git.

## Instalasi

```bash
bun install
bun run dev
```

## Pemeriksaan

```bash
bun run typecheck
bun run test
bun run generate
```

## Android

```bash
bunx cap add android
bunx cap sync android
bunx cap open android
```

Jalankan `cap add android` hanya satu kali ketika direktori Android belum tersedia.

## Catatan

- Jangan commit file rahasia, token, password, atau keystore.
- Perbarui dokumentasi status fitur setiap kali implementasi berubah.
- Jangan membuat tag versi sebelum tes dan pemeriksaan build berhasil.
