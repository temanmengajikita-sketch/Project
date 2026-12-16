# Status Fitur KasirinAja

Dokumen ini merangkum implementasi yang sudah tersedia di kode. Status "tersedia" tidak berarti seluruh alur telah lulus pengujian pada perangkat Android.

| Fitur | Status |
|---|---|
| Dashboard dan ringkasan penjualan | Implementasi awal tersedia; perlu pengujian perangkat |
| Navigasi aplikasi | Implementasi awal tersedia; penyempurnaan mobile masih diperlukan |
| Manajemen produk | CRUD dan penonaktifan produk tersedia |
| Kategori dan satuan | Fondasi database dan kategori tersedia; kelengkapan UI perlu diverifikasi |
| Kasir dan pembayaran | Checkout tunai dan konfirmasi QRIS manual tersedia |
| Transaksi atomik | Tersedia pada repository checkout; perlu uji end-to-end Android |
| Stok | Stok awal, validasi stok, penyesuaian manual, dan riwayat pergerakan tersedia |
| Open Bills | Simpan dan muat kembali tagihan tertunda tersedia |
| Sesi kasir | Buka/tutup sesi dan rekonsiliasi kas tersedia |
| Arus kas | Pencatatan kas masuk/keluar tersedia |
| Laporan | Omzet dan laba kotor berdasarkan snapshot harga modal tersedia; belum menghitung biaya operasional dan pajak |
| Pembatalan transaksi | Pembatalan dengan alasan dan pembalikan stok tersedia; perlu uji perangkat |
| Barcode/SKU | Input manual dan integrasi pemindai kamera ML Kit tersedia; perlu uji perangkat |
| Printer thermal | Integrasi awal ESC/POS tersedia; kompatibilitas harus diuji pada printer fisik |
| Backup dan pemulihan | Ekspor/impor JSON dengan checksum SHA-256 tersedia; format ZIP dan uji pemulihan Android belum selesai |
| Penyimpanan lokal | SQLite native dan fallback browser tersedia |
| Google Spreadsheet | Antrean dan pengiriman sinkronisasi manual satu arah tersedia; endpoint dan sinkronisasi dua arah belum selesai |
| Ekspor laporan | CSV tersedia |
| APK Android | Workflow GitHub Actions berhasil membangun APK pada commit yang diuji; pengujian instalasi dan fungsi di perangkat tetap diperlukan |

## Pekerjaan yang masih diperlukan

- Menyempurnakan navigasi dan tampilan mobile sesuai blueprint.
- Melengkapi pengujian unit, integrasi, dan end-to-end.
- Menguji instalasi, database, transaksi, kamera, dan printer pada perangkat Android.
- Deploy dan menguji endpoint Google Apps Script.
- Merancang sinkronisasi dua arah dan penyelesaian konflik.
- Menyelesaikan backup/restore yang aman dan menguji pemulihannya.
- Memperbarui dokumentasi setiap kali implementasi berubah.

Jangan menganggap fitur siap produksi hanya karena kode berhasil dikompilasi. Rilis produksi dilakukan setelah pengujian fungsi dan perangkat selesai.