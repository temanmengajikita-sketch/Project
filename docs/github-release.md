# GitHub Release

Workflow: `.github/workflows/android-release.yml`

## Rilis bertag

Setelah pengujian berhasil dan versi aplikasi diperbarui:

```bash
git tag v1.0.0
git push origin v1.0.0
```

Push tag akan menjalankan workflow. Workflow memeriksa tipe, menjalankan tes, membangun web, menyiapkan Android, membangun APK, menandatangani APK, membuat checksum SHA256, dan membuat GitHub Release.

## Build manual

Workflow dapat dijalankan dari tab Actions melalui tombol Run workflow. Build manual tetap memerlukan secrets signing yang valid dan menghasilkan artifact; workflow tidak membuat GitHub Release bertag.

## Keamanan

Jangan pernah memasukkan keystore atau password ke repository maupun log. Jangan mengganti keystore untuk pembaruan aplikasi yang sama.
