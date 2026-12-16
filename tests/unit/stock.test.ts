import { describe, expect, it } from 'vitest'
import { calculateStockAfterAdjustment, previewStockAdjustment, validateStockAdjustment, createSaleStockMovement, assertSaleCanBeVoided, normalizeStockMovements } from '../../app/utils/stock'

describe('penyesuaian stok', () => {
  it('menambahkan stok dengan bilangan bulat positif', () => {
    expect(calculateStockAfterAdjustment(8, 5)).toBe(13)
  })

  it('mengurangi stok tanpa melewati nol', () => {
    expect(calculateStockAfterAdjustment(8, -3)).toBe(5)
  })

  it('mengizinkan stok menjadi tepat nol', () => {
    expect(calculateStockAfterAdjustment(4, -4)).toBe(0)
  })

  it('menolak perubahan nol atau pecahan', () => {
    expect(() => calculateStockAfterAdjustment(8, 0)).toThrow()
    expect(() => calculateStockAfterAdjustment(8, 1.5)).toThrow()
  })

  it('menolak stok negatif', () => {
    expect(() => calculateStockAfterAdjustment(2, -3)).toThrow('Stok tidak boleh menjadi negatif.')
  })

  it('menolak nilai stok awal yang tidak valid', () => {
    expect(() => calculateStockAfterAdjustment(-1, 1)).toThrow()
    expect(() => calculateStockAfterAdjustment(1.2, 1)).toThrow()
  })
})

describe('form stok masuk dan keluar', () => {
  it('menampilkan stok sebelum dan sesudah stok masuk', () => {
    expect(previewStockAdjustment(7, 4)).toEqual({ before: 7, after: 11 })
  })
  it('menampilkan stok sebelum dan sesudah stok keluar', () => {
    expect(previewStockAdjustment(7, -3)).toEqual({ before: 7, after: 4 })
  })
  it('mengizinkan stok keluar hingga tepat nol', () => {
    expect(previewStockAdjustment(5, -5)).toEqual({ before: 5, after: 0 })
  })
  it('menolak stok keluar melebihi stok tersedia', () => {
    expect(() => previewStockAdjustment(3, -4)).toThrow('Stok tidak boleh menjadi negatif.')
  })
  it('menolak jumlah nol, pecahan, dan catatan kosong', () => {
    expect(() => validateStockAdjustment(0, 'Koreksi')).toThrow()
    expect(() => validateStockAdjustment(1.2, 'Koreksi')).toThrow()
    expect(() => validateStockAdjustment(1, '   ')).toThrow('Alasan penyesuaian stok wajib diisi.')
  })
  it('merapikan spasi catatan', () => {
    expect(validateStockAdjustment(2, '  Restock  ')).toBe('Restock')
  })
})

describe('pergerakan stok penjualan dan pembatalan', () => {
  it('menghubungkan pergerakan stok dengan ID transaksi yang sebenarnya', () => {
    expect(createSaleStockMovement('move-1','product-1','sale-123',2,'2026-12-16T10:00:00.000Z')).toEqual({
      id:'move-1',product_id:'product-1',sale_id:'sale-123',movement_type:'sale',quantity_delta:-2,note:'Penjualan',created_at:'2026-12-16T10:00:00.000Z'
    })
  })
  it('menolak pembatalan kedua agar stok tidak dipulihkan dua kali', () => {
    expect(() => assertSaleCanBeVoided('void')).toThrow('Transaksi ini sudah dibatalkan.')
    expect(() => assertSaleCanBeVoided('completed')).not.toThrow()
  })
  it('memvalidasi data pergerakan stok penjualan', () => {
    expect(() => createSaleStockMovement('m','p','s',0,'now')).toThrow()
    expect(() => createSaleStockMovement('m','p','s',1.5,'now')).toThrow()
  })
})

describe('backup dan restore pergerakan stok', () => {
  it('memulihkan field snake_case dan camelCase ke bentuk browser', () => {
    expect(normalizeStockMovements([
      {id:'m1',productId:'p1',saleId:'s1',movementType:'sale',quantityDelta:-2,createdAt:'2026-12-16'},
      {id:'m2',product_id:'p2',sale_id:null,movement_type:'adjustment',quantity_delta:3,created_at:'2026-12-15'}
    ])).toEqual([
      {id:'m1',productId:'p1',saleId:'s1',movementType:'sale',quantityDelta:-2,createdAt:'2026-12-16',product_id:'p1',sale_id:'s1',movement_type:'sale',quantity_delta:-2,created_at:'2026-12-16'},
      {id:'m2',product_id:'p2',sale_id:null,movement_type:'adjustment',quantity_delta:3,created_at:'2026-12-15'}
    ])
  })
  it('menolak struktur backup stockMovements yang bukan array', () => {
    expect(() => normalizeStockMovements({} as any)).toThrow('Struktur backup tidak valid: stockMovements')
  })
})
