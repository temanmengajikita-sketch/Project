# Status Implementasi KasirinAja

Status diperbarui berdasarkan kode yang benar-benar masuk ke repositori.

## Fondasi tahap pertama
- [x] Tipe data domain inti.
- [x] Skema SQLite lokal untuk produk, kategori, satuan, sesi kasir, penjualan, detail, stok, arus kas, tagihan terbuka, dan antrean sinkronisasi.
- [x] Inisialisasi database native melalui Capacitor SQLite.
- [x] Penyimpanan fallback browser untuk pengembangan.
- [x] Repository produk, kategori, satuan.
- [x] Penyesuaian stok manual dengan validasi stok minimum nol, riwayat pergerakan, dan antrean sinkronisasi.
- [x] Filter daftar produk berdasarkan stok aman, menipis, dan kosong.
- [x] Riwayat stok per produk untuk stok awal, penjualan, pembatalan transaksi, serta penyesuaian manual; tersedia di SQLite Android dan fallback browser.
- [x] Filter riwayat stok berdasarkan stok masuk/keluar dan rentang tanggal.
- [x] Stok awal produk baru dicatat sebagai pergerakan persediaan dan antrean sinkronisasi.
- [x] Checkout dengan validasi stok dan transaksi database atomik.
- [x] Ringkasan dashboard, riwayat penjualan, open bills, arus kas.
- [x] Ekspor cadangan JSON dengan checksum SHA-256.
- [x] Layar laporan omzet dan laba kotor untuk transaksi yang memiliki snapshot harga modal.
- [x] Snapshot harga modal pada detail transaksi baru.
- [x] Migrasi kolom harga modal untuk database yang sudah pernah dibuat.

## Belum selesai dan tidak boleh dianggap tersedia
- [x] Impor/pemulihan backup JSON dengan validasi SHA-256 dan transaksi database.
- [ ] Format ZIP dan pengujian pemulihan pada perangkat Android.
- [x] Pembatalan transaksi dengan alasan dan waktu audit tersimpan pada transaksi, pembalikan stok satu kali dalam transaksi database, serta pencatatan kas keluar untuk pembayaran tunai.
- [x] Layar detail transaksi dengan snapshot item, harga, subtotal, diskon, pembayaran, dan catatan audit pembatalan.
- [ ] Pengujian pembatalan transaksi pada perangkat Android.
- [x] Fondasi sesi kasir buka/tutup dan rekonsiliasi kas.
- [ ] Pengujian sesi kasir pada perangkat Android.
- [x] Layar produk/kategori/kasir terhubung ke repository.
- [x] Edit kategori dengan validasi nama unik.
- [x] Hapus kategori dengan pemindahan seluruh produk terkait ke kategori tujuan atau tanpa kategori; perubahan dicatat ke antrean sinkronisasi.
- [ ] Uji alur transaksi end-to-end pada perangkat Android.
- [x] Konfirmasi manual pembayaran QRIS sebelum transaksi dicatat (tanpa integrasi payment gateway).
- [x] Input barcode/SKU manual untuk menambahkan produk ke keranjang.
- [x] Integrasi awal pemindaian barcode kamera Android menggunakan ML Kit, termasuk pemulihan hasil jika proses aplikasi dihentikan sistem (perlu uji perangkat dan Google Play Services).
- [x] Workflow build menyiapkan deklarasi kamera dan metadata model barcode ML Kit pada AndroidManifest.
- [x] Integrasi awal printer thermal ESC/POS melalui plugin Capacitor 8: pencarian printer, koneksi, simpan printer utama, tes cetak, dan cetak struk transaksi.
- [ ] Uji fisik Bluetooth Classic, USB, dan Wi-Fi pada model printer yang digunakan.
- [x] Fondasi konfigurasi URL/token, antrean lokal, retry counter, dan sinkronisasi manual untuk transaksi melalui kontrak Apps Script.
- [ ] Deploy dan uji endpoint Google Apps Script milik toko.
- [x] Antrean sinkronisasi untuk produk (termasuk penonaktifan), kategori baru, dan penyesuaian stok manual.
- [x] Antrean sinkronisasi untuk catatan arus kas serta pembukaan/penutupan sesi kasir.
- [ ] Kebijakan konflik dan sinkronisasi dua arah.
- [x] Preferensi tema gelap/terang tersimpan secara lokal.
- [x] Profil toko (nama, telepon, alamat) tersimpan secara lokal.
- [x] Antarmuka menggunakan Bahasa Indonesia; tidak menyediakan pilihan bahasa Inggris.
- [ ] Pengumuman dari spreadsheet.
- [x] Ekspor laporan penjualan ke CSV.
- [x] Simpan dan muat kembali tagihan tertunda.
- [x] Pengujian unit untuk aturan penyesuaian stok.
- [ ] Pengujian unit, integrasi, dan perangkat Android untuk seluruh alur (belum mencakup seluruh alur dan perangkat fisik).
- [ ] Pengujian perangkat untuk kamera barcode dan printer thermal.
- [ ] Sinkronisasi Google Spreadsheet penuh, termasuk arus kas dan sesi kasir.

## Catatan laporan
- Laba kotor dihitung dari omzet dikurangi harga modal yang disimpan saat transaksi.
- Transaksi sebelum snapshot harga modal ditambahkan tidak memiliki data modal historis yang dapat dipercaya; aplikasi menandainya sebagai unit tanpa data modal.
- Laporan belum memasukkan biaya operasional, pajak, atau penyesuaian stok.

## Prinsip
SQLite merupakan sumber data utama di Android. Browser menggunakan penyimpanan fallback hanya untuk pengembangan. Jangan menerbitkan rilis produksi sebelum daftar pengujian dan fitur kritis selesai.

- [x] Form stok masuk/keluar tanpa prompt, pratinjau stok sebelum/sesudah, validasi jumlah dan alasan, serta unit test.
