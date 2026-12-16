export type Product = { id: string; sku: string | null; barcode: string | null; name: string; categoryId: string | null; unitId: string | null; costPrice: number; sellPrice: number; stockBase: number; lowStockThreshold: number; active: boolean; createdAt: string; updatedAt: string }
export type Category = { id: string; name: string; createdAt: string }
export type Unit = { id: string; name: string; symbol: string; baseFactor: number }
export type SaleItemInput = { productId: string; quantity: number; unitPrice?: number; discount?: number }
export type SaleInput = { items: SaleItemInput[]; discount: number; paymentMethod: 'cash' | 'qris'; amountPaid: number; cashierSessionId?: string | null }
export type SaleResult = { id: string; subtotal: number; discount: number; total: number; amountPaid: number; change: number; createdAt: string }
export type DashboardSummary = { salesToday: number; transactionsToday: number; productCount: number; lowStockCount: number }
