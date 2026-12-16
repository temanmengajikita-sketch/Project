import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => false }
}))

vi.mock('@capacitor-community/sqlite', () => ({
  CapacitorSQLite: {},
  SQLiteConnection: class {
    async checkConnectionsConsistency() { return { result: true } }
    async isConnection() { return { result: false } }
  }
}))

class MemoryStorage {
  private values = new Map<string, string>()
  getItem(key: string) { return this.values.get(key) ?? null }
  setItem(key: string, value: string) { this.values.set(key, String(value)) }
  removeItem(key: string) { this.values.delete(key) }
  clear() { this.values.clear() }
}

const storage = new MemoryStorage()
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage })

describe('integrasi database browser: stok, penjualan, pembatalan, backup', () => {
  beforeEach(async () => {
    storage.clear()
    vi.resetModules()
  })

  async function database() {
    return import('../../app/utils/database')
  }

  it('menghubungkan pergerakan stok ke transaksi, mengurangi stok, lalu mengembalikannya tepat sekali', async () => {
    const db = await database()
    await db.saveProduct({ name: 'Kopi', sellPrice: 12000, costPrice: 7000, stockBase: 5 })
    const [product] = await db.listProducts()
    expect(product.stockBase).toBe(5)

    const sale = await db.checkout({
      items: [{ productId: product.id, quantity: 2 }],
      discount: 0,
      paymentMethod: 'qris',
      amountPaid: 24000
    })

    let movements = await db.listProductStockMovements(product.id)
    expect(movements).toHaveLength(2)
    const saleMovement = movements.find((row: any) => row.movement_type === 'sale')
    expect(saleMovement.sale_id).toBe(sale.id)
    expect(saleMovement.quantity_delta).toBe(-2)
    expect((await db.listProducts())[0].stockBase).toBe(3)

    await db.voidSale(sale.id, 'Salah input')
    expect((await db.listProducts())[0].stockBase).toBe(5)
    await expect(db.voidSale(sale.id, 'Pembatalan ulang')).rejects.toThrow('Transaksi ini sudah dibatalkan.')

    movements = await db.listProductStockMovements(product.id)
    expect(movements.filter((row: any) => row.movement_type === 'void')).toHaveLength(1)
    expect(movements.find((row: any) => row.movement_type === 'void').sale_id).toBe(sale.id)
  })

  it('mempertahankan riwayat stockMovements melalui export dan restore backup', async () => {
    const db = await database()
    await db.saveProduct({ name: 'Susu', sellPrice: 9000, stockBase: 4 })
    const [product] = await db.listProducts()
    const sale = await db.checkout({
      items: [{ productId: product.id, quantity: 1 }],
      discount: 0,
      paymentMethod: 'qris',
      amountPaid: 9000
    })
    await db.voidSale(sale.id, 'Tes backup')

    const before = await db.listProductStockMovements(product.id)
    expect(before.map((row: any) => row.movement_type).sort()).toEqual(['initial', 'sale', 'void'])

    const backup = await db.exportBackup()
    storage.clear()
    const restoredDb = await database()
    await restoredDb.importBackup(backup as File)

    const restored = await restoredDb.listProductStockMovements(product.id)
    expect(restored).toEqual(before)
    expect((await restoredDb.listProducts())[0].stockBase).toBe(4)
  })
})
