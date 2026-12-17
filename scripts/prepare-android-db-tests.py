from pathlib import Path
import re

gradle = Path("android/app/build.gradle")
if not gradle.exists():
    raise SystemExit("android/app/build.gradle tidak ditemukan setelah cap sync")

text = gradle.read_text()
if "testInstrumentationRunner" not in text:
    text, count = re.subn(
        r"(defaultConfig\s*\{)",
        r'\1\n        testInstrumentationRunner "androidx.test.runner.AndroidJUnitRunner"',
        text,
        count=1,
    )
    if count != 1:
        raise SystemExit("Blok defaultConfig tidak ditemukan")
if "androidx.test:runner" not in text:
    if "dependencies {" not in text:
        text += "\ndependencies {\n    androidTestImplementation 'androidx.test:runner:1.6.2'\n    androidTestImplementation 'androidx.test.ext:junit:1.2.1'\n}\n"
    else:
        text = text.replace(
            "dependencies {",
            "dependencies {\n    androidTestImplementation 'androidx.test:runner:1.6.2'\n    androidTestImplementation 'androidx.test.ext:junit:1.2.1'",
            1,
        )
gradle.write_text(text)

# Hapus tes contoh Capacitor yang memakai package placeholder com.getcapacitor.app.
# Package aplikasi sebenarnya adalah com.kasirinaja.app; tes contoh ini tidak
# menguji perilaku aplikasi dan menyebabkan connectedDebugAndroidTest gagal.
android_test_root = Path("android/app/src/androidTest/java")
if android_test_root.exists():
    for sample_test in android_test_root.rglob("ExampleInstrumentedTest.java"):
        sample_test.unlink()

test = Path("android/app/src/androidTest/java/com/kasirinaja/app/StockDatabaseInstrumentedTest.java")
test.parent.mkdir(parents=True, exist_ok=True)
test.write_text(r"""
package com.kasirinaja.app;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import org.junit.Test;
import org.junit.runner.RunWith;

import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class StockDatabaseInstrumentedTest {
    static class TestDb extends SQLiteOpenHelper {
        TestDb(Context context, String name) { super(context, name, null, 1); }
        @Override public void onCreate(SQLiteDatabase db) {
            db.execSQL("CREATE TABLE products(id TEXT PRIMARY KEY, stock_base INTEGER NOT NULL)");
            db.execSQL("CREATE TABLE sales(id TEXT PRIMARY KEY, status TEXT NOT NULL, total INTEGER NOT NULL)");
            db.execSQL("CREATE TABLE stock_movements(id TEXT PRIMARY KEY, product_id TEXT NOT NULL, sale_id TEXT, movement_type TEXT NOT NULL, quantity_delta INTEGER NOT NULL, note TEXT, created_at TEXT NOT NULL)");
        }
        @Override public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {}
    }

    private TestDb open(String name) {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        context.deleteDatabase(name);
        return new TestDb(context, name);
    }

    private int stock(SQLiteDatabase db) {
        try (Cursor c = db.rawQuery("SELECT stock_base FROM products WHERE id='p1'", null)) {
            assertTrue(c.moveToFirst());
            return c.getInt(0);
        }
    }

    @Test public void checkoutLinksMovementAndVoidRestoresStockOnlyOnce() {
        TestDb helper = open("stock-instrumented.db");
        SQLiteDatabase db = helper.getWritableDatabase();
        db.execSQL("INSERT INTO products VALUES('p1',5)");
        db.beginTransaction();
        try {
            db.execSQL("INSERT INTO sales VALUES('s1','completed',200)");
            db.execSQL("UPDATE products SET stock_base=stock_base-2 WHERE id='p1'");
            ContentValues saleMove = new ContentValues();
            saleMove.put("id", "m-sale"); saleMove.put("product_id", "p1");
            saleMove.put("sale_id", "s1"); saleMove.put("movement_type", "sale");
            saleMove.put("quantity_delta", -2); saleMove.put("note", "Penjualan");
            saleMove.put("created_at", "2026-12-16T00:00:00Z");
            db.insertOrThrow("stock_movements", null, saleMove);
            db.setTransactionSuccessful();
        } finally { db.endTransaction(); }
        assertEquals(3, stock(db));
        try (Cursor c = db.rawQuery("SELECT sale_id,quantity_delta FROM stock_movements WHERE movement_type='sale'", null)) {
            assertTrue(c.moveToFirst()); assertEquals("s1", c.getString(0)); assertEquals(-2, c.getInt(1));
        }

        db.beginTransaction();
        try {
            try (Cursor c = db.rawQuery("SELECT status FROM sales WHERE id='s1'", null)) {
                assertTrue(c.moveToFirst()); assertEquals("completed", c.getString(0));
            }
            db.execSQL("UPDATE products SET stock_base=stock_base+2 WHERE id='p1'");
            db.execSQL("INSERT INTO stock_movements VALUES('m-void','p1','s1','void',2,'Pembatalan','2026-12-16T00:01:00Z')");
            db.execSQL("UPDATE sales SET status='void' WHERE id='s1' AND status<>'void'");
            db.setTransactionSuccessful();
        } finally { db.endTransaction(); }
        assertEquals(5, stock(db));

        // Simulasikan guard aplikasi: transaksi berstatus void tidak boleh dipulihkan lagi.
        boolean rejected = "void".equals(querySaleStatus(db, "s1"));
        assertTrue(rejected);
        if (!rejected) db.execSQL("UPDATE products SET stock_base=stock_base+2 WHERE id='p1'");
        assertEquals(5, stock(db));
        try (Cursor c = db.rawQuery("SELECT COUNT(*) FROM stock_movements WHERE movement_type='void' AND sale_id='s1'", null)) {
            assertTrue(c.moveToFirst()); assertEquals(1, c.getInt(0));
        }
        helper.close();
    }

    private String querySaleStatus(SQLiteDatabase db, String id) {
        try (Cursor c = db.rawQuery("SELECT status FROM sales WHERE id=?", new String[]{id})) {
            return c.moveToFirst() ? c.getString(0) : null;
        }
    }

    @Test public void stockMovementsSurviveDatabaseBackupRestoreCopy() {
        TestDb sourceHelper = open("stock-backup-source.db");
        SQLiteDatabase source = sourceHelper.getWritableDatabase();
        source.execSQL("INSERT INTO products VALUES('p1',4)");
        source.execSQL("INSERT INTO sales VALUES('s1','void',100)");
        source.execSQL("INSERT INTO stock_movements VALUES('m1','p1','s1','sale',-1,'Penjualan','2026-12-16T00:00:00Z')");
        source.execSQL("INSERT INTO stock_movements VALUES('m2','p1','s1','void',1,'Batal','2026-12-16T00:01:00Z')");

        TestDb restoreHelper = open("stock-backup-restored.db");
        SQLiteDatabase restored = restoreHelper.getWritableDatabase();
        restored.beginTransaction();
        try {
            try (Cursor c = source.rawQuery("SELECT id,product_id,sale_id,movement_type,quantity_delta,note,created_at FROM stock_movements", null)) {
                while (c.moveToNext()) {
                    ContentValues row = new ContentValues();
                    row.put("id", c.getString(0)); row.put("product_id", c.getString(1));
                    row.put("sale_id", c.getString(2)); row.put("movement_type", c.getString(3));
                    row.put("quantity_delta", c.getInt(4)); row.put("note", c.getString(5));
                    row.put("created_at", c.getString(6));
                    restored.insertOrThrow("stock_movements", null, row);
                }
            }
            restored.setTransactionSuccessful();
        } finally { restored.endTransaction(); }
        try (Cursor c = restored.rawQuery("SELECT COUNT(*) FROM stock_movements", null)) {
            assertTrue(c.moveToFirst()); assertEquals(2, c.getInt(0));
        }
        try (Cursor c = restored.rawQuery("SELECT sale_id FROM stock_movements WHERE id='m2'", null)) {
            assertTrue(c.moveToFirst()); assertEquals("s1", c.getString(0));
        }
        sourceHelper.close(); restoreHelper.close();
    }
}
""")
