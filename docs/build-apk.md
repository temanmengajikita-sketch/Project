# Membangun APK

Workflow utama berada di `.github/workflows/android-release.yml`.

## Build lokal

```bash
bun install
bun run typecheck
bun run test
bun run generate
bunx cap add android
bunx cap sync android
cd android
./gradlew assembleRelease
```

Perintah `bunx cap add android` hanya diperlukan saat platform Android belum dibuat.

## Signing Release

APK yang didistribusikan harus ditandatangani menggunakan keystore pemilik aplikasi. Jangan menyimpan keystore di Git.

GitHub Actions memerlukan repository secrets berikut:

- `ANDROID_KEYSTORE_BASE64`: isi file keystore dalam Base64.
- `ANDROID_KEYSTORE_PASSWORD`: password keystore.
- `ANDROID_KEY_ALIAS`: alias key.
- `ANDROID_KEY_PASSWORD`: password key.

Workflow akan gagal jika salah satu secret tidak tersedia. Ini mencegah APK tanpa tanda tangan dipublikasikan sebagai Release.

## Catatan kompatibilitas

Build Android perlu diverifikasi pada runner GitHub Actions. Keberhasilan build web tidak otomatis menjamin APK dapat dibangun atau berjalan di perangkat.
