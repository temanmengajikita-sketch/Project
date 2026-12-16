# Rancangan Database Lokal

SQLite merupakan sumber data utama aplikasi. Skema berikut adalah rancangan awal dan belum dianggap sebagai implementasi operasional.

## Entitas inti

- `products`: identitas produk, SKU, barcode, kategori, harga modal/jual, satuan, stok dasar, status pelacakan.
- `categories`: kategori produk.
- `units`: satuan dan faktor konversi bilangan bulat ke satuan dasar.
- `sales`: transaksi, waktu, subtotal, diskon, total, metode pembayaran, status, sesi kasir.
- `sale_items`: snapshot nama, SKU, harga, satuan, kuantitas, dan subtotal per item.
- `stock_movements`: perubahan stok dengan referensi transaksi atau penyesuaian.
- `cash_entries`: pemasukan dan pengeluaran manual maupun otomatis.
- `cashier_sessions`: modal awal, uang tunai terhitung, selisih, waktu buka/tutup.
- `open_bills`: transaksi yang ditunda.
- `sync_outbox`: antrean perubahan online dengan ID unik, versi, status, dan jumlah percobaan.
- `app_metadata`: versi skema dan metadata lokal.

## Aturan integritas

1. Gunakan ID unik stabil untuk setiap entitas.
2. Simpan nilai uang sebagai integer satuan terkecil yang dipilih aplikasi; hindari floating point.
3. Simpan kuantitas stok dalam satuan dasar integer bila memungkinkan.
4. Selesaikan transaksi, detail, pergerakan stok, arus kas, dan pembaruan sesi dalam satu transaksi database.
5. Gunakan foreign key dan indeks untuk pencarian yang sering dilakukan.
6. Transaksi yang dibatalkan tetap disimpan dan pembalikan stok hanya boleh dilakukan sekali.
7. Perubahan produk tidak boleh mengubah snapshot transaksi lama.
8. Semua perubahan skema dilakukan melalui migrasi berversi.

## Status implementasi

Skema ini masih berupa rancangan dokumentasi. Migrasi SQL, repository data, dan pengujian integritas harus dibuat sebelum fitur kasir dinyatakan siap.
