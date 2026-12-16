import { describe, expect, it } from 'vitest'
import { calculateStockAfterAdjustment, previewStockAdjustment, validateStockAdjustment } from '../../app/utils/stock'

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
