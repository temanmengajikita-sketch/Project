import { describe, expect, it } from 'vitest'
import { calculateStockAfterAdjustment } from '../../app/utils/stock'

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
