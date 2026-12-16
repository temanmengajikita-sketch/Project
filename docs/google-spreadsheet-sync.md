# Integrasi Google Spreadsheet KasirinAja

## Status
Klien memiliki konfigurasi URL Web App dan token, tombol sinkronisasi manual, antrean lokal, retry counter, serta penandaan catatan yang sudah diterima. Integrasi belum aktif sampai pengguna membuat dan menerapkan Web App Apps Script. Antrean saat ini mencakup transaksi penjualan/pembatalan, pembuatan/perubahan/penonaktifan produk, kategori baru, penyesuaian stok manual, catatan arus kas, serta pembukaan dan penutupan sesi kasir. Data dikirim sebagai payload JSON generik; server contoh belum membangun tabel operasional atau sinkronisasi dua arah. Server contoh menyimpan payload mentah per ID antrean; belum membangun tabel operasional atau sinkronisasi dua arah.

## Kontrak permintaan
Aplikasi mengirim HTTP POST dengan Content-Type `text/plain;charset=utf-8` dan body JSON:

```json
{
  "token": "TOKEN_RAHASIA",
  "records": [
    {
      "id": "ID_ANTREAN_UNIK",
      "entityType": "sale",
      "entityId": "ID_TRANSAKSI",
      "operation": "upsert",
      "createdAt": "2026-12-16T10:00:00.000Z",
      "payload": {
        "id": "ID_TRANSAKSI",
        "total": 12000
      }
    }
  ]
}
```

Server wajib mengembalikan JSON `{"ok":true,"acceptedIds":["ID_ANTREAN_UNIK"]}` hanya setelah setiap catatan yang disebutkan benar-benar disimpan. ID antrean menjadi kunci idempotensi: kiriman ulang dengan ID sama harus memperbarui baris yang sama, bukan menambah duplikat.

## Menyiapkan Apps Script

1. Buat Google Spreadsheet baru dan buka Ekstensi → Apps Script.
2. Tempel kode berikut.
3. Pada Apps Script, buka Setelan project → Properti skrip dan tambahkan properti `KASIRINAJA_TOKEN` dengan token acak yang kuat.
4. Jalankan fungsi `siapkanSheet` satu kali dan izinkan akses.
5. Deploy → New deployment → Web app. Pilih Execute as: Me dan akses sesuai kebutuhan. Salin URL yang berakhir `/exec`.
6. Masukkan URL dan token ke Pengaturan KasirinAja. Uji dengan data percobaan terlebih dahulu.

```javascript
function siapkanSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName('Sinkronisasi');
  if (!sheet) sheet = ss.insertSheet('Sinkronisasi');
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['ID Antrean', 'Jenis Data', 'ID Data', 'Operasi', 'Waktu', 'Payload JSON']);
  }
}

function doPost(e) {
  try {
    const body = JSON.parse((e.postData && e.postData.contents) || '{}');
    const expected = PropertiesService.getScriptProperties().getProperty('KASIRINAJA_TOKEN');
    if (!expected || body.token !== expected) {
      return json({ ok: false, message: 'Token tidak valid.' });
    }
    if (!Array.isArray(body.records) || body.records.length > 100) {
      return json({ ok: false, message: 'Daftar catatan tidak valid.' });
    }

    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Sinkronisasi');
      if (!sheet) throw new Error('Sheet Sinkronisasi belum dibuat.');
      const last = sheet.getLastRow();
      const ids = last > 1
        ? sheet.getRange(2, 1, last - 1, 1).getValues().flat().map(String)
        : [];
      const rowById = new Map(ids.map((id, i) => [id, i + 2]));
      const acceptedIds = [];

      body.records.forEach(record => {
        if (!record || !record.id || !record.entityType || !record.entityId) {
          throw new Error('Struktur catatan tidak lengkap.');
        }
        const values = [[
          String(record.id),
          String(record.entityType),
          String(record.entityId),
          String(record.operation || 'upsert'),
          String(record.createdAt || new Date().toISOString()),
          JSON.stringify(record.payload || {})
        ]];
        const row = rowById.get(String(record.id));
        if (row) sheet.getRange(row, 1, 1, 6).setValues(values);
        else {
          sheet.appendRow(values[0]);
          rowById.set(String(record.id), sheet.getLastRow());
        }
        acceptedIds.push(String(record.id));
      });
      SpreadsheetApp.flush();
      return json({ ok: true, acceptedIds });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return json({ ok: false, message: String(err && err.message || err) });
  }
}

function json(value) {
  return ContentService
    .createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
```

## Catatan keamanan dan batasan

- Jangan menaruh token di repository atau membagikannya.
- Web App berjalan dengan izin akun Google pemilik deployment; siapa pun yang memiliki URL dapat mencoba mengakses endpoint, tetapi token tetap wajib diperiksa.
- Uji dari aplikasi Android dan browser. Jika WebView/browser menolak respons karena kebijakan lintas-origin (CORS), diperlukan perantara/server atau mekanisme integrasi lain; jangan menandai data berhasil tersinkron sebelum server memberi konfirmasi.
- Sinkronisasi saat ini bersifat manual. Tidak ada pengiriman otomatis di latar belakang.
- Spreadsheet saat ini menerima catatan sebagai payload JSON. Belum ada tampilan laporan spreadsheet yang terstruktur per produk atau rekap harian.
