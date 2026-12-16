import { Capacitor } from '@capacitor/core'
import { CapacitorSQLite, SQLiteConnection, type SQLiteDBConnection } from '@capacitor-community/sqlite'
import type { Category, DashboardSummary, Product, SaleInput, SaleResult, Unit } from '~/types/database'
import { calculateStockAfterAdjustment } from './stock'

const DB_NAME = 'kasirinaja'
const sqlite = new SQLiteConnection(CapacitorSQLite)
let connection: SQLiteDBConnection | null = null
let ready: Promise<void> | null = null
const browserKey = 'kasirinaja-db-v1'

const schema = [
  `CREATE TABLE IF NOT EXISTS categories (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS units (id TEXT PRIMARY KEY, name TEXT NOT NULL, symbol TEXT NOT NULL, base_factor INTEGER NOT NULL DEFAULT 1 CHECK(base_factor > 0))`,
  `CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, sku TEXT, barcode TEXT, name TEXT NOT NULL, category_id TEXT REFERENCES categories(id) ON DELETE SET NULL, unit_id TEXT REFERENCES units(id) ON DELETE SET NULL, cost_price INTEGER NOT NULL DEFAULT 0 CHECK(cost_price >= 0), sell_price INTEGER NOT NULL CHECK(sell_price >= 0), stock_base INTEGER NOT NULL DEFAULT 0 CHECK(stock_base >= 0), low_stock_threshold INTEGER NOT NULL DEFAULT 0 CHECK(low_stock_threshold >= 0), active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_products_sku ON products(sku) WHERE sku IS NOT NULL AND sku <> ''`,
  `CREATE UNIQUE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode) WHERE barcode IS NOT NULL AND barcode <> ''`,
  `CREATE INDEX IF NOT EXISTS idx_products_name ON products(name)`,
  `CREATE TABLE IF NOT EXISTS cashier_sessions (id TEXT PRIMARY KEY, opened_at TEXT NOT NULL, closed_at TEXT, opening_cash INTEGER NOT NULL DEFAULT 0, expected_cash INTEGER NOT NULL DEFAULT 0, counted_cash INTEGER, difference INTEGER, status TEXT NOT NULL CHECK(status IN ('open','closed')))`,
  `CREATE TABLE IF NOT EXISTS sales (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, subtotal INTEGER NOT NULL, discount INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL, payment_method TEXT NOT NULL, amount_paid INTEGER NOT NULL, change_amount INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'completed', cashier_session_id TEXT REFERENCES cashier_sessions(id), reversed_at TEXT, void_reason TEXT)`,
  `CREATE TABLE IF NOT EXISTS sale_items (id TEXT PRIMARY KEY, sale_id TEXT NOT NULL REFERENCES sales(id) ON DELETE CASCADE, product_id TEXT REFERENCES products(id), product_name TEXT NOT NULL, sku_snapshot TEXT, quantity INTEGER NOT NULL CHECK(quantity > 0), unit_price INTEGER NOT NULL, cost_price INTEGER NOT NULL DEFAULT 0, cost_snapshot_known INTEGER NOT NULL DEFAULT 0, discount INTEGER NOT NULL DEFAULT 0, line_total INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS stock_movements (id TEXT PRIMARY KEY, product_id TEXT NOT NULL REFERENCES products(id), sale_id TEXT REFERENCES sales(id), movement_type TEXT NOT NULL, quantity_delta INTEGER NOT NULL, note TEXT, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS cash_entries (id TEXT PRIMARY KEY, type TEXT NOT NULL CHECK(type IN ('in','out')), category TEXT NOT NULL, amount INTEGER NOT NULL CHECK(amount > 0), note TEXT, created_at TEXT NOT NULL, sale_id TEXT REFERENCES sales(id))`,
  `CREATE TABLE IF NOT EXISTS open_bills (id TEXT PRIMARY KEY, label TEXT NOT NULL, payload TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sync_outbox (id TEXT PRIMARY KEY, entity_type TEXT NOT NULL, entity_id TEXT NOT NULL, operation TEXT NOT NULL, payload TEXT NOT NULL, created_at TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'pending', last_error TEXT)`,
  `CREATE INDEX IF NOT EXISTS idx_outbox_status ON sync_outbox(status, created_at)`,
  `CREATE TABLE IF NOT EXISTS app_metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL)`
]

function id() { return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}` }
function now() { return new Date().toISOString() }
type BrowserData = { categories:any[]; units:any[]; products:any[]; sales:any[]; cashEntries:any[]; sessions:any[]; outbox:any[]; openBills:any[]; stockMovements:any[] }
function readBrowser(): BrowserData {
  const empty:BrowserData={categories:[],units:[],products:[],sales:[],cashEntries:[],sessions:[],outbox:[],openBills:[],stockMovements:[]}
  try {
    const parsed=JSON.parse(localStorage.getItem(browserKey)||'{}')
    return {
      categories:Array.isArray(parsed.categories)?parsed.categories:[],
      units:Array.isArray(parsed.units)?parsed.units:[],
      products:Array.isArray(parsed.products)?parsed.products:[],
      sales:Array.isArray(parsed.sales)?parsed.sales:[],
      cashEntries:Array.isArray(parsed.cashEntries)?parsed.cashEntries:[],
      sessions:Array.isArray(parsed.sessions)?parsed.sessions:[],
      outbox:Array.isArray(parsed.outbox)?parsed.outbox:[],
      openBills:Array.isArray(parsed.openBills)?parsed.openBills:[],
      stockMovements:Array.isArray(parsed.stockMovements)?parsed.stockMovements:[]
    }
  } catch { return empty }
}
function writeBrowser(data: BrowserData) { localStorage.setItem(browserKey, JSON.stringify(data)) }

export async function initDatabase() {
  if (ready) return ready
  ready = (async () => {
    if (!Capacitor.isNativePlatform()) {
      const data = readBrowser()
      if (!data.units.length) { data.units = [{ id: 'unit-pcs', name: 'Buah', symbol: 'pcs', baseFactor: 1 }] ; writeBrowser(data) }
      return
    }
    const consistency = await sqlite.checkConnectionsConsistency()
    const exists = await sqlite.isConnection(DB_NAME, false)
    connection = consistency.result && exists.result ? await sqlite.retrieveConnection(DB_NAME, false) : await sqlite.createConnection(DB_NAME, false, 'no-encryption', 1, false)
    await connection.open()
    for (const statement of schema) await connection.execute(statement)
    const salesColumns=await connection.query('PRAGMA table_info(sales)')
    const salesColumnNames=(salesColumns.values??[]).map((column:any)=>column.name)
    if(!salesColumnNames.includes('void_reason')) await connection.execute('ALTER TABLE sales ADD COLUMN void_reason TEXT')
    const itemColumns=await connection.query('PRAGMA table_info(sale_items)')
    const columnNames=(itemColumns.values??[]).map((column:any)=>column.name)
    if(!columnNames.includes('cost_price')) await connection.execute('ALTER TABLE sale_items ADD COLUMN cost_price INTEGER NOT NULL DEFAULT 0')
    if(!columnNames.includes('cost_snapshot_known')) await connection.execute('ALTER TABLE sale_items ADD COLUMN cost_snapshot_known INTEGER NOT NULL DEFAULT 0')
    await connection.run('INSERT OR IGNORE INTO units (id,name,symbol,base_factor) VALUES (?,?,?,?)', ['unit-pcs','Buah','pcs',1])
    await connection.run('INSERT OR REPLACE INTO app_metadata (key,value) VALUES (?,?)', ['schema_version','1'])
  })()
  return ready
}

export async function listProducts(): Promise<Product[]> {
  await initDatabase()
  if (!connection) return readBrowser().products.filter((product:Product)=>product.active!==false)
  const result = await connection.query('SELECT id,sku,barcode,name,category_id as categoryId,unit_id as unitId,cost_price as costPrice,sell_price as sellPrice,stock_base as stockBase,low_stock_threshold as lowStockThreshold,active,created_at as createdAt,updated_at as updatedAt FROM products WHERE active=1 ORDER BY name')
  return result.values ?? []
}
export async function saveProduct(input: Partial<Product> & { name: string; sellPrice: number }): Promise<Product> {
  await initDatabase()
  const timestamp = now()
  const product: Product = { id: input.id || id(), sku: input.sku || null, barcode: input.barcode || null, name: input.name.trim(), categoryId: input.categoryId || null, unitId: input.unitId || 'unit-pcs', costPrice: Math.max(0, Math.round(input.costPrice || 0)), sellPrice: Math.max(0, Math.round(input.sellPrice)), stockBase: Math.max(0, Math.round(input.stockBase || 0)), lowStockThreshold: Math.max(0, Math.round(input.lowStockThreshold || 0)), active: input.active ?? true, createdAt: input.createdAt || timestamp, updatedAt: timestamp }
  if (!product.name || product.sellPrice <= 0) throw new Error('Nama dan harga jual wajib diisi dengan benar.')
  const syncPayload={id:product.id,sku:product.sku,barcode:product.barcode,name:product.name,categoryId:product.categoryId,unitId:product.unitId,costPrice:product.costPrice,sellPrice:product.sellPrice,stockBase:product.stockBase,lowStockThreshold:product.lowStockThreshold,active:product.active,createdAt:product.createdAt,updatedAt:product.updatedAt}
  if (connection) {
    await connection.run('INSERT INTO products (id,sku,barcode,name,category_id,unit_id,cost_price,sell_price,stock_base,low_stock_threshold,active,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET sku=excluded.sku,barcode=excluded.barcode,name=excluded.name,category_id=excluded.category_id,unit_id=excluded.unit_id,cost_price=excluded.cost_price,sell_price=excluded.sell_price,stock_base=excluded.stock_base,low_stock_threshold=excluded.low_stock_threshold,active=excluded.active,updated_at=excluded.updated_at', [product.id,product.sku,product.barcode,product.name,product.categoryId,product.unitId,product.costPrice,product.sellPrice,product.stockBase,product.lowStockThreshold,product.active ? 1 : 0,product.createdAt,product.updatedAt])
    await connection.run('INSERT INTO sync_outbox (id,entity_type,entity_id,operation,payload,created_at) VALUES (?,?,?,?,?,?)',[id(),'product',product.id,'upsert',JSON.stringify(syncPayload),timestamp])
    if(!input.id&&product.stockBase>0){const stockPayload={productId:product.id,delta:product.stockBase,stockAfter:product.stockBase,note:'Stok awal produk',createdAt:timestamp};await connection.run('INSERT INTO stock_movements (id,product_id,movement_type,quantity_delta,note,created_at) VALUES (?,?,?,?,?,?)',[id(),product.id,'initial',product.stockBase,'Stok awal produk',timestamp]);await connection.run('INSERT INTO sync_outbox (id,entity_type,entity_id,operation,payload,created_at) VALUES (?,?,?,?,?,?)',[id(),'stock_adjustment',product.id,'upsert',JSON.stringify(stockPayload),timestamp])}
  } else {
    const data=readBrowser(); const index=data.products.findIndex((p:Product)=>p.id===product.id)
    if(index>=0)data.products[index]=product;else data.products.push(product)
    data.outbox.push({id:id(),entityType:'product',entityId:product.id,operation:'upsert',payload:syncPayload,createdAt:timestamp,attempts:0,status:'pending'})
    if(!input.id&&product.stockBase>0){data.stockMovements.push({id:id(),product_id:product.id,sale_id:null,movement_type:'initial',quantity_delta:product.stockBase,note:'Stok awal produk',created_at:timestamp});data.outbox.push({id:id(),entityType:'stock_adjustment',entityId:product.id,operation:'upsert',payload:{productId:product.id,delta:product.stockBase,stockAfter:product.stockBase,note:'Stok awal produk',createdAt:timestamp},createdAt:timestamp,attempts:0,status:'pending'})}
    writeBrowser(data)
  }
  return product
}
export async function adjustStock(productId:string,delta:number,note:string):Promise<number> {
  await initDatabase()
  if(!Number.isInteger(delta)||delta===0) throw new Error('Perubahan stok harus berupa bilangan bulat selain nol.')
  const reason=note.trim()
  if(!reason) throw new Error('Alasan penyesuaian stok wajib diisi.')
  const timestamp=now()
  if(connection) {
    await connection.beginTransaction()
    try {
      const found=await connection.query('SELECT stock_base FROM products WHERE id=? AND active=1',[productId])
      if(!found.values?.length) throw new Error('Produk tidak ditemukan atau sudah dinonaktifkan.')
      const next=calculateStockAfterAdjustment(Number(found.values[0].stock_base),delta)
      await connection.run('UPDATE products SET stock_base=?,updated_at=? WHERE id=?',[next,timestamp,productId])
      await connection.run('INSERT INTO stock_movements (id,product_id,movement_type,quantity_delta,note,created_at) VALUES (?,?,?,?,?,?)',[id(),productId,'adjustment',delta,reason,timestamp])
      const payload={productId,delta,stockAfter:next,note:reason,createdAt:timestamp}
      await connection.run('INSERT INTO sync_outbox (id,entity_type,entity_id,operation,payload,created_at) VALUES (?,?,?,?,?,?)',[id(),'stock_adjustment',productId,'upsert',JSON.stringify(payload),timestamp])
      await connection.commitTransaction()
      return next
    } catch(error) { await connection.rollbackTransaction(); throw error }
  }
  const data=readBrowser()
  const product=data.products.find((item:Product)=>item.id===productId&&item.active!==false)
  if(!product) throw new Error('Produk tidak ditemukan atau sudah dinonaktifkan.')
  const next=calculateStockAfterAdjustment(Number(product.stockBase),delta)
  product.stockBase=next
  product.updatedAt=timestamp
  data.stockMovements.push({id:id(),product_id:productId,sale_id:null,movement_type:'adjustment',quantity_delta:delta,note:reason,created_at:timestamp})
  data.outbox.push({id:id(),entityType:'stock_adjustment',entityId:productId,operation:'upsert',payload:{productId,delta,stockAfter:next,note:reason,createdAt:timestamp},createdAt:timestamp,attempts:0,status:'pending'})
  writeBrowser(data)
  return next
}


export async function listProductStockMovements(productId:string):Promise<any[]> {
  await initDatabase()
  if(connection){const result=await connection.query('SELECT id,product_id,sale_id,movement_type,quantity_delta,note,created_at FROM stock_movements WHERE product_id=? ORDER BY created_at DESC',[productId]);return result.values??[]}
  return readBrowser().stockMovements.filter((row:any)=>row.product_id===productId).sort((a:any,b:any)=>String(b.created_at).localeCompare(String(a.created_at)))
}

export async function deleteProduct(productId: string) {
  await initDatabase()
  const timestamp=now()
  if (connection) {
    await connection.run('UPDATE products SET active=0,updated_at=? WHERE id=?',[timestamp,productId])
    await connection.run('INSERT INTO sync_outbox (id,entity_type,entity_id,operation,payload,created_at) VALUES (?,?,?,?,?,?)',[id(),'product',productId,'upsert',JSON.stringify({id:productId,active:false,updatedAt:timestamp}),timestamp])
  } else {
    const data=readBrowser()
    const product=data.products.find((p:Product)=>p.id===productId)
    if(product){product.active=false;product.updatedAt=timestamp}
    data.outbox.push({id:id(),entityType:'product',entityId:productId,operation:'upsert',payload:{id:productId,active:false,updatedAt:timestamp},createdAt:timestamp,attempts:0,status:'pending'})
    writeBrowser(data)
  }
}
export async function listCategories(): Promise<Category[]> {
  await initDatabase()
  if (!connection) return readBrowser().categories
  const result=await connection.query('SELECT id,name,created_at as createdAt FROM categories ORDER BY name')
  return result.values ?? []
}
export async function saveCategory(name: string): Promise<Category> {
  await initDatabase()
  const category={id:id(),name:name.trim(),createdAt:now()}
  if(!category.name) throw new Error('Nama kategori wajib diisi.')
  if(connection) {
    await connection.run('INSERT INTO categories (id,name,created_at) VALUES (?,?,?)',[category.id,category.name,category.createdAt])
    await connection.run('INSERT INTO sync_outbox (id,entity_type,entity_id,operation,payload,created_at) VALUES (?,?,?,?,?,?)',[id(),'category',category.id,'upsert',JSON.stringify(category),category.createdAt])
  } else {
    const data=readBrowser();if(data.categories.some((c:Category)=>c.name.toLowerCase()===category.name.toLowerCase()))throw new Error('Kategori sudah ada.')
    data.categories.push(category)
    data.outbox.push({id:id(),entityType:'category',entityId:category.id,operation:'upsert',payload:category,createdAt:category.createdAt,attempts:0,status:'pending'})
    writeBrowser(data)
  }
  return category
}
export async function updateCategory(categoryId:string,name:string):Promise<Category> {
  await initDatabase()
  const clean=name.trim()
  if(!clean)throw new Error('Nama kategori wajib diisi.')
  const timestamp=now()
  if(connection) {
    await connection.beginTransaction()
    try {
      const found=await connection.query('SELECT id,name,created_at as createdAt FROM categories WHERE id=?',[categoryId])
      if(!found.values?.length)throw new Error('Kategori tidak ditemukan.')
      const duplicate=await connection.query('SELECT id FROM categories WHERE lower(name)=lower(?) AND id<>?',[clean,categoryId])
      if(duplicate.values?.length)throw new Error('Nama kategori sudah digunakan.')
      await connection.run('UPDATE categories SET name=? WHERE id=?',[clean,categoryId])
      const category={...found.values[0],name:clean}
      await connection.run('INSERT INTO sync_outbox (id,entity_type,entity_id,operation,payload,created_at) VALUES (?,?,?,?,?,?)',[id(),'category',categoryId,'upsert',JSON.stringify(category),timestamp])
      await connection.commitTransaction()
      return category as Category
    } catch(error) {await connection.rollbackTransaction();throw error}
  }
  const data=readBrowser()
  const category=data.categories.find((item:Category)=>item.id===categoryId)
  if(!category)throw new Error('Kategori tidak ditemukan.')
  if(data.categories.some((item:Category)=>item.id!==categoryId&&item.name.toLowerCase()===clean.toLowerCase()))throw new Error('Nama kategori sudah digunakan.')
  category.name=clean
  data.outbox.push({id:id(),entityType:'category',entityId:categoryId,operation:'upsert',payload:category,createdAt:timestamp,attempts:0,status:'pending'})
  writeBrowser(data)
  return category
}

export async function deleteCategory(categoryId:string,reassignToCategoryId:string|null):Promise<number> {
  await initDatabase()
  const timestamp=now()
  if(reassignToCategoryId===categoryId)throw new Error('Kategori tujuan harus berbeda dari kategori yang akan dihapus.')
  if(connection) {
    await connection.beginTransaction()
    try {
      const found=await connection.query('SELECT id FROM categories WHERE id=?',[categoryId])
      if(!found.values?.length)throw new Error('Kategori tidak ditemukan.')
      if(reassignToCategoryId) {
        const target=await connection.query('SELECT id FROM categories WHERE id=?',[reassignToCategoryId])
        if(!target.values?.length)throw new Error('Kategori tujuan tidak ditemukan.')
      }
      const linked=await connection.query('SELECT id,sku,barcode,name,category_id as categoryId,unit_id as unitId,cost_price as costPrice,sell_price as sellPrice,stock_base as stockBase,low_stock_threshold as lowStockThreshold,active,created_at as createdAt,updated_at as updatedAt FROM products WHERE category_id=?',[categoryId])
      for(const row of linked.values??[]) {
        await connection.run('UPDATE products SET category_id=?,updated_at=? WHERE id=?',[reassignToCategoryId,timestamp,row.id])
        const payload={...row,categoryId:reassignToCategoryId,updatedAt:timestamp}
        await connection.run('INSERT INTO sync_outbox (id,entity_type,entity_id,operation,payload,created_at) VALUES (?,?,?,?,?,?)',[id(),'product',row.id,'upsert',JSON.stringify(payload),timestamp])
      }
      await connection.run('DELETE FROM categories WHERE id=?',[categoryId])
      await connection.run('INSERT INTO sync_outbox (id,entity_type,entity_id,operation,payload,created_at) VALUES (?,?,?,?,?,?)',[id(),'category',categoryId,'delete',JSON.stringify({id:categoryId,deletedAt:timestamp}),timestamp])
      await connection.commitTransaction()
      return (linked.values??[]).length
    } catch(error) {await connection.rollbackTransaction();throw error}
  }
  const data=readBrowser()
  if(!data.categories.some((item:Category)=>item.id===categoryId))throw new Error('Kategori tidak ditemukan.')
  if(reassignToCategoryId&&!data.categories.some((item:Category)=>item.id===reassignToCategoryId))throw new Error('Kategori tujuan tidak ditemukan.')
  const linked=data.products.filter((p:Product)=>p.categoryId===categoryId)
  for(const product of linked) {
    product.categoryId=reassignToCategoryId
    product.updatedAt=timestamp
    data.outbox.push({id:id(),entityType:'product',entityId:product.id,operation:'upsert',payload:{...product,categoryId:reassignToCategoryId,updatedAt:timestamp},createdAt:timestamp,attempts:0,status:'pending'})
  }
  data.categories=data.categories.filter((item:Category)=>item.id!==categoryId)
  data.outbox.push({id:id(),entityType:'category',entityId:categoryId,operation:'delete',payload:{id:categoryId,deletedAt:timestamp},createdAt:timestamp,attempts:0,status:'pending'})
  writeBrowser(data)
  return linked.length
}

export async function listUnits(): Promise<Unit[]> {
  await initDatabase()
  if(!connection) return readBrowser().units
  const result=await connection.query('SELECT id,name,symbol,base_factor as baseFactor FROM units ORDER BY name')
  return result.values ?? []
}
export async function checkout(input: SaleInput): Promise<SaleResult> {
  await initDatabase()
  if(!input.items.length) throw new Error('Keranjang masih kosong.')
  if(connection) {
    await connection.beginTransaction()
    try {
      let subtotal=0
      const lines=[]
      for(const item of input.items) {
        if(!Number.isInteger(item.quantity)||item.quantity<=0) throw new Error('Jumlah barang tidak valid.')
        const found=await connection.query('SELECT id,name,sku,sell_price,cost_price,stock_base FROM products WHERE id=? AND active=1',[item.productId])
        const p=found.values?.[0] as any
        if(!p) throw new Error('Produk tidak ditemukan.')
        if(Number(p.stock_base)<item.quantity) throw new Error(`Stok ${p.name} tidak mencukupi.`)
        const price=item.unitPrice ?? Number(p.sell_price)
        const discount=Math.max(0,Math.min(price*item.quantity,Math.round(item.discount||0)))
        const lineTotal=price*item.quantity-discount
        subtotal+=price*item.quantity
        lines.push({product:p,quantity:item.quantity,price,discount,lineTotal})
      }
      const lineDiscountTotal=lines.reduce((sum,l)=>sum+l.discount,0)
      const discount=Math.max(0,Math.min(subtotal-lineDiscountTotal,Math.round(input.discount||0)))
      const total=subtotal-discount-lineDiscountTotal
      if(input.paymentMethod==='cash'&&input.amountPaid<total) throw new Error('Uang pembayaran kurang.')
      const amountPaid=input.paymentMethod==='cash'?Math.round(input.amountPaid):total
      const change=Math.max(0,amountPaid-total)
      const saleId=id(), createdAt=now()
      await connection.run('INSERT INTO sales (id,created_at,subtotal,discount,total,payment_method,amount_paid,change_amount,status,cashier_session_id) VALUES (?,?,?,?,?,?,?,?,?,?)',[saleId,createdAt,subtotal,discount+lines.reduce((s,l)=>s+l.discount,0),total,input.paymentMethod,amountPaid,change,'completed',input.cashierSessionId||null])
      for(const line of lines) {
        await connection.run('INSERT INTO sale_items (id,sale_id,product_id,product_name,sku_snapshot,quantity,unit_price,cost_price,cost_snapshot_known,discount,line_total) VALUES (?,?,?,?,?,?,?,?,?,?,?)',[id(),saleId,line.product.id,line.product.name,line.product.sku,line.quantity,line.price,Number(line.product.cost_price||0),Number(line.product.cost_price||0)>0?1:0,line.discount,line.lineTotal])
        await connection.run('UPDATE products SET stock_base=stock_base-?,updated_at=? WHERE id=?',[line.quantity,createdAt,line.product.id])
        await connection.run('INSERT INTO stock_movements (id,product_id,sale_id,movement_type,quantity_delta,note,created_at) VALUES (?,?,?,?,?,?,?)',[id(),line.product.id,saleId,'sale',-line.quantity,'Penjualan',createdAt])
      }
      if(input.paymentMethod==='cash') await connection.run('INSERT INTO cash_entries (id,type,category,amount,note,created_at,sale_id) VALUES (?,?,?,?,?,?,?)',[id(),'in','Penjualan tunai',total,'Pembayaran transaksi',createdAt,saleId])
      if(input.paymentMethod==='cash' && input.cashierSessionId) await connection.run('UPDATE cashier_sessions SET expected_cash=expected_cash+? WHERE id=? AND status=\'open\'',[total,input.cashierSessionId])
      await connection.run('INSERT INTO sync_outbox (id,entity_type,entity_id,operation,payload,created_at) VALUES (?,?,?,?,?,?)',[id(),'sale',saleId,'upsert',JSON.stringify({id:saleId,subtotal,discount,total,paymentMethod:input.paymentMethod,amountPaid,change,createdAt,cashierSessionId:input.cashierSessionId||null,items:lines.map(line=>({productId:line.product.id,name:line.product.name,sku:line.product.sku,quantity:line.quantity,unitPrice:line.price,costPrice:Number(line.product.cost_price||0),lineTotal:line.lineTotal}))}),createdAt])
      await connection.commitTransaction()
      return {id:saleId,subtotal,discount:discount+lines.reduce((s,l)=>s+l.discount,0),total,amountPaid,change,createdAt}
    } catch(error) { await connection.rollbackTransaction(); throw error }
  }
  const data=readBrowser();let subtotal=0;const lines=[]
  for(const item of input.items){const p=data.products.find((x:Product)=>x.id===item.productId&&x.active!==false);if(!p)throw new Error('Produk tidak ditemukan atau sudah dinonaktifkan.');if(!Number.isInteger(item.quantity)||item.quantity<=0||p.stockBase<item.quantity)throw new Error('Jumlah atau stok produk tidak mencukupi.');const price=item.unitPrice??p.sellPrice;const lineDiscount=Math.min(price*item.quantity,Math.max(0,Math.round(item.discount||0)));subtotal+=price*item.quantity;lines.push({p,item,price,costPrice:Number(p.costPrice||0),lineDiscount,lineTotal:price*item.quantity-lineDiscount})}
  const lineDiscountTotal=lines.reduce((s,l)=>s+l.lineDiscount,0);const discount=Math.min(subtotal-lineDiscountTotal,Math.max(0,Math.round(input.discount||0)));const total=subtotal-discount-lineDiscountTotal
  if(input.paymentMethod==='cash'&&input.amountPaid<total)throw new Error('Uang pembayaran kurang.')
  for(const line of lines){line.p.stockBase-=line.item.quantity;data.stockMovements.push({id:id(),product_id:line.p.id,sale_id:null,movement_type:'sale',quantity_delta:-line.item.quantity,note:'Penjualan',created_at:now()})}
  const sale={id:id(),date:now(),createdAt:now(),subtotal,discount:discount+lines.reduce((s,l)=>s+l.lineDiscount,0),total,paymentMethod:input.paymentMethod,amountPaid:input.paymentMethod==='cash'?input.amountPaid:total,change:Math.max(0,input.amountPaid-total),items:lines.reduce((s,l)=>s+l.item.quantity,0),cashierSessionId:input.cashierSessionId||null,itemsDetail:lines.map(l=>({productId:l.p.id,quantity:l.item.quantity,unitPrice:l.price,costPrice:l.costPrice,lineTotal:l.lineTotal})),status:'completed'}
  if(input.paymentMethod==='cash'&&input.cashierSessionId){const session=data.sessions.find((s:any)=>s.id===input.cashierSessionId&&s.status==='open');if(session)session.expectedCash=(session.expectedCash||session.openingCash||0)+total}data.sales.unshift(sale);data.outbox.push({id:id(),entityType:'sale',entityId:sale.id,operation:'upsert',payload:sale,status:'pending',createdAt:now()});writeBrowser(data)
  return {id:sale.id,subtotal,discount:sale.discount,total,amountPaid:sale.amountPaid,change:sale.change,createdAt:sale.createdAt}
}
export async function dashboardSummary(): Promise<DashboardSummary> {
  await initDatabase()
  const today=new Date().toDateString()
  if(!connection){const data=readBrowser();const sales=data.sales.filter((s:any)=>new Date(s.createdAt||s.date).toDateString()===today&&s.status!=='void');return {salesToday:sales.reduce((sum:number,s:any)=>sum+s.total,0),transactionsToday:sales.length,productCount:data.products.length,lowStockCount:data.products.filter((p:Product)=>p.stockBase<=p.lowStockThreshold).length}}
  const sales=await connection.query("SELECT COALESCE(SUM(total),0) as total,COUNT(*) as count FROM sales WHERE date(created_at)=date('now','localtime') AND status='completed'")
  const products=await connection.query('SELECT COUNT(*) as count, SUM(CASE WHEN stock_base<=low_stock_threshold THEN 1 ELSE 0 END) as low FROM products WHERE active=1')
  return {salesToday:Number(sales.values?.[0]?.total||0),transactionsToday:Number(sales.values?.[0]?.count||0),productCount:Number(products.values?.[0]?.count||0),lowStockCount:Number(products.values?.[0]?.low||0)}
}
export async function listSales(): Promise<any[]> {
  await initDatabase()
  if(!connection)return readBrowser().sales
  const result=await connection.query('SELECT * FROM sales ORDER BY created_at DESC')
  return result.values??[]
}
export async function getSaleReceipt(saleId:string):Promise<any|null> {
  await initDatabase()
  if(connection) {
    const result=await connection.query('SELECT id,created_at as createdAt,subtotal,discount,total,payment_method as paymentMethod,amount_paid as amountPaid,change_amount as changeAmount,status,reversed_at as reversedAt,void_reason as voidReason FROM sales WHERE id=?',[saleId])
    if(!result.values?.length)return null
    const items=await connection.query('SELECT product_name as name,sku_snapshot as sku,quantity,unit_price as unitPrice,line_total as lineTotal FROM sale_items WHERE sale_id=? ORDER BY rowid',[saleId])
    return {...result.values[0],items:items.values??[]}
  }
  const sale=readBrowser().sales.find((row:any)=>row.id===saleId)
  if(!sale)return null
  const data=readBrowser()
  const items=Array.isArray(sale.itemsDetail)?sale.itemsDetail.map((item:any)=>({name:item.name||data.products.find((p:Product)=>p.id===item.productId)?.name||'Produk',sku:item.sku||null,quantity:Number(item.quantity||0),unitPrice:Number(item.unitPrice||0),lineTotal:Number(item.lineTotal||0)})):[]
  return {...sale,createdAt:sale.createdAt||sale.date,paymentMethod:sale.paymentMethod||sale.payment_method,changeAmount:sale.change??0,items}
}

export async function saveOpenBill(label:string, payload:unknown) {
  await initDatabase();const stamp=now(),bill={id:id(),label,payload:JSON.stringify(payload),createdAt:stamp,updatedAt:stamp}
  if(connection)await connection.run('INSERT INTO open_bills (id,label,payload,created_at,updated_at) VALUES (?,?,?,?,?)',[bill.id,bill.label,bill.payload,stamp,stamp])
  else{const data=readBrowser();data.openBills??=[];data.openBills.push(bill);writeBrowser(data)}
  return bill
}
export async function listOpenBills():Promise<any[]> {
  await initDatabase()
  if(!connection)return readBrowser().openBills??[]
  const result=await connection.query('SELECT id,label,payload,created_at as createdAt,updated_at as updatedAt FROM open_bills ORDER BY updated_at DESC')
  return result.values??[]
}
export async function deleteOpenBill(billId:string) {
  await initDatabase()
  if(connection) await connection.run('DELETE FROM open_bills WHERE id=?',[billId])
  else {const data=readBrowser();data.openBills=(data.openBills??[]).filter((bill:any)=>bill.id!==billId);writeBrowser(data)}
}
export async function saveCashEntry(type:'in'|'out',category:string,amount:number,note='') {
  await initDatabase();if(!Number.isInteger(amount)||amount<=0)throw new Error('Nominal harus berupa bilangan positif.')
  const entry={id:id(),type,category:category.trim(),amount,note,createdAt:now()}
  if(!entry.category)throw new Error('Kategori arus kas wajib diisi.')
  if(connection){await connection.beginTransaction();try{await connection.run('INSERT INTO cash_entries (id,type,category,amount,note,created_at) VALUES (?,?,?,?,?,?)',[entry.id,type,entry.category,amount,note,entry.createdAt]);await connection.run("UPDATE cashier_sessions SET expected_cash=MAX(0,expected_cash+?) WHERE status='open'",[type==='in'?amount:-amount]);await connection.run('INSERT INTO sync_outbox (id,entity_type,entity_id,operation,payload,created_at) VALUES (?,?,?,?,?,?)',[id(),'cash_entry',entry.id,'upsert',JSON.stringify(entry),entry.createdAt]);await connection.commitTransaction()}catch(error){await connection.rollbackTransaction();throw error}}
  else{const data=readBrowser();data.cashEntries.push(entry);const session=data.sessions.find((s:any)=>s.status==='open');if(session)session.expectedCash=Math.max(0,(session.expectedCash||0)+(type==='in'?amount:-amount));data.outbox.push({id:id(),entityType:'cash_entry',entityId:entry.id,operation:'upsert',payload:entry,createdAt:entry.createdAt,attempts:0,status:'pending'});writeBrowser(data)}
  return entry
}
export async function listCashEntries():Promise<any[]> {
  await initDatabase();if(!connection)return readBrowser().cashEntries
  const result=await connection.query('SELECT * FROM cash_entries ORDER BY created_at DESC');return result.values??[]
}
export async function exportBackup():Promise<Blob> {
  await initDatabase()
  let data:any
  if(connection){const tables=['categories','units','products','cashier_sessions','sales','sale_items','stock_movements','cash_entries','open_bills','sync_outbox','app_metadata'];data={};for(const table of tables){const r=await connection.query(`SELECT * FROM ${table}`);data[table]=r.values??[]}}
  else data=readBrowser()
  const payload={format:'KasirinAjaBackup',version:1,createdAt:now(),data}
  const raw=JSON.stringify(payload)
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))
  const checksum=Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,'0')).join('')
  return new Blob([JSON.stringify({payload,checksum},null,2)],{type:'application/json'})
}
export async function closeDatabase(){if(connection){await connection.close();connection=null}ready=null}


export async function getActiveCashierSession(): Promise<any | null> {
  await initDatabase()
  if (!connection) return readBrowser().sessions.find((s:any)=>s.status==='open') ?? null
  const result=await connection.query("SELECT id,opened_at as openedAt,opening_cash as openingCash,expected_cash as expectedCash,status FROM cashier_sessions WHERE status='open' ORDER BY opened_at DESC LIMIT 1")
  return result.values?.[0] ?? null
}
export async function openCashierSession(openingCash:number) {
  await initDatabase()
  if(!Number.isInteger(openingCash)||openingCash<0)throw new Error('Modal awal harus berupa angka nol atau lebih.')
  if(await getActiveCashierSession())throw new Error('Sesi kasir masih terbuka.')
  const session={id:id(),openedAt:now(),openingCash,expectedCash:openingCash,status:'open'}
  if(connection){await connection.beginTransaction();try{await connection.run("INSERT INTO cashier_sessions (id,opened_at,opening_cash,expected_cash,status) VALUES (?,?,?,?,?)",[session.id,session.openedAt,openingCash,openingCash,'open']);await connection.run('INSERT INTO sync_outbox (id,entity_type,entity_id,operation,payload,created_at) VALUES (?,?,?,?,?,?)',[id(),'cashier_session',session.id,'upsert',JSON.stringify(session),session.openedAt]);await connection.commitTransaction()}catch(error){await connection.rollbackTransaction();throw error}}
  else{const data=readBrowser();data.sessions.push(session);data.outbox.push({id:id(),entityType:'cashier_session',entityId:session.id,operation:'upsert',payload:session,createdAt:session.openedAt,attempts:0,status:'pending'});writeBrowser(data)}
  return session
}
export async function closeCashierSession(countedCash:number) {
  await initDatabase()
  if(!Number.isInteger(countedCash)||countedCash<0)throw new Error('Uang fisik harus berupa angka nol atau lebih.')
  const active=await getActiveCashierSession()
  if(!active)throw new Error('Tidak ada sesi kasir yang terbuka.')
  const expected=Number(active.expectedCash ?? active.expected_cash ?? active.openingCash ?? active.opening_cash ?? 0)
  const difference=countedCash-expected
  const closedAt=now()
  const payload={id:active.id,closedAt,countedCash,expectedCash:expected,difference,status:'closed'}
  if(connection){await connection.beginTransaction();try{await connection.run("UPDATE cashier_sessions SET closed_at=?,counted_cash=?,difference=?,status='closed' WHERE id=? AND status='open'",[closedAt,countedCash,difference,active.id]);await connection.run('INSERT INTO sync_outbox (id,entity_type,entity_id,operation,payload,created_at) VALUES (?,?,?,?,?,?)',[id(),'cashier_session',active.id,'upsert',JSON.stringify(payload),closedAt]);await connection.commitTransaction()}catch(error){await connection.rollbackTransaction();throw error}}
  else{const data=readBrowser();const row=data.sessions.find((s:any)=>s.id===active.id);if(row){row.closedAt=closedAt;row.countedCash=countedCash;row.difference=difference;row.status='closed'}data.outbox.push({id:id(),entityType:'cashier_session',entityId:active.id,operation:'upsert',payload,createdAt:closedAt,attempts:0,status:'pending'});writeBrowser(data)}
  return {expectedCash:expected,countedCash,difference}
}
export async function voidSale(saleId:string,reason:string) {
  await initDatabase()
  if(!reason.trim())throw new Error('Alasan pembatalan wajib diisi.')
  if(connection) {
    await connection.beginTransaction()
    try {
      const saleResult=await connection.query("SELECT id,total,payment_method,status,cashier_session_id FROM sales WHERE id=?",[saleId])
      const sale=saleResult.values?.[0] as any
      if(!sale)throw new Error('Transaksi tidak ditemukan.')
      if(sale.status==='void')throw new Error('Transaksi ini sudah dibatalkan.')
      const itemResult=await connection.query('SELECT product_id,quantity,product_name FROM sale_items WHERE sale_id=?',[saleId])
      for(const item of itemResult.values??[]) {
        if(!item.product_id)continue
        await connection.run('UPDATE products SET stock_base=stock_base+?,updated_at=? WHERE id=?',[item.quantity,now(),item.product_id])
        await connection.run('INSERT INTO stock_movements (id,product_id,sale_id,movement_type,quantity_delta,note,created_at) VALUES (?,?,?,?,?,?,?)',[id(),item.product_id,saleId,'void',item.quantity,reason,now()])
      }
      await connection.run("UPDATE sales SET status='void',reversed_at=?,void_reason=? WHERE id=? AND status<>'void'",[now(),reason.trim(),saleId])
      if(sale.payment_method==='cash'){await connection.run("INSERT INTO cash_entries (id,type,category,amount,note,created_at,sale_id) VALUES (?,?,?,?,?,?,?)",[id(),'out','Pembatalan penjualan',sale.total,reason,now(),saleId]);if(sale.cashier_session_id)await connection.run("UPDATE cashier_sessions SET expected_cash=MAX(0,expected_cash-?) WHERE id=?",[sale.total,sale.cashier_session_id])}
      await connection.run('INSERT INTO sync_outbox (id,entity_type,entity_id,operation,payload,created_at) VALUES (?,?,?,?,?,?)',[id(),'sale',saleId,'upsert',JSON.stringify({id:saleId,status:'void',reason,reversedAt:now()}),now()])
      await connection.commitTransaction()
    } catch(error) {await connection.rollbackTransaction();throw error}
  } else {
    const data=readBrowser();const sale=data.sales.find((s:any)=>s.id===saleId)
    if(!sale)throw new Error('Transaksi tidak ditemukan.')
    if(sale.status==='void')throw new Error('Transaksi ini sudah dibatalkan.')
    if(Array.isArray(sale.itemsDetail)){for(const line of sale.itemsDetail){const product=data.products.find((p:Product)=>p.id===line.productId);if(product){product.stockBase+=line.quantity;data.stockMovements.push({id:id(),product_id:product.id,sale_id:saleId,movement_type:'void',quantity_delta:line.quantity,note:reason.trim(),created_at:now()})}}}
    sale.status='void';sale.voidReason=reason.trim();sale.reversedAt=now()
    if(sale.paymentMethod==='cash'||sale.payment_method==='cash')data.cashEntries.push({id:id(),type:'out',category:'Pembatalan penjualan',amount:sale.total,note:reason,createdAt:now(),saleId})
    const session=data.sessions.find((s:any)=>s.id===sale.cashierSessionId&&s.status==='open');if(session&&sale.paymentMethod==='cash')session.expectedCash=Math.max(0,(session.expectedCash||0)-sale.total)
    data.outbox.push({id:id(),entityType:'sale',entityId:saleId,operation:'upsert',payload:{id:saleId,status:'void',reason},status:'pending',createdAt:now()})
    writeBrowser(data)
  }
  return true
}

export async function getSalesReport(fromDate:string,toDate:string):Promise<any> {
  await initDatabase()
  if(fromDate>toDate) throw new Error('Rentang tanggal laporan tidak valid.')
  if(!connection) {
    const data=readBrowser()
    const rows=data.sales.filter((sale:any)=>sale.status!=='void'&&String(sale.createdAt||sale.date||'').slice(0,10)>=fromDate&&String(sale.createdAt||sale.date||'').slice(0,10)<=toDate)
    let sales=0,knownCost=0,unknownItems=0,transactions=0
    for(const sale of rows){sales+=Number(sale.total||0);transactions++;if(!Array.isArray(sale.itemsDetail)){unknownItems+=Number(sale.items||1);continue}for(const line of sale.itemsDetail){if(typeof line.costPrice==='number'&&line.costPrice>0){knownCost+=line.costPrice*line.quantity}else unknownItems+=Number(line.quantity||1)}}
    return {sales,knownCost,profit:sales-knownCost,transactions,unknownItems,fromDate,toDate}
  }
  const result=await connection.query("SELECT (SELECT COALESCE(SUM(total),0) FROM sales WHERE status='completed' AND date(created_at) BETWEEN date(?) AND date(?)) AS sales,(SELECT COUNT(*) FROM sales WHERE status='completed' AND date(created_at) BETWEEN date(?) AND date(?)) AS transactions,(SELECT COALESCE(SUM(si.cost_price*si.quantity),0) FROM sale_items si JOIN sales s ON s.id=si.sale_id WHERE s.status='completed' AND si.cost_snapshot_known=1 AND date(s.created_at) BETWEEN date(?) AND date(?)) AS known_cost,(SELECT COALESCE(SUM(si.quantity),0) FROM sale_items si JOIN sales s ON s.id=si.sale_id WHERE s.status='completed' AND si.cost_snapshot_known=0 AND date(s.created_at) BETWEEN date(?) AND date(?)) AS unknown_items",[fromDate,toDate,fromDate,toDate,fromDate,toDate,fromDate,toDate])
  const row=result.values?.[0]??{}
  return {sales:Number(row.sales||0),knownCost:Number(row.known_cost||0),profit:Number(row.sales||0)-Number(row.known_cost||0),transactions:Number(row.transactions||0),unknownItems:Number(row.unknown_items||0),fromDate,toDate}
}

export async function importBackup(file:File):Promise<void> {
  await initDatabase()
  if(!file||file.size<=0||file.size>50*1024*1024) throw new Error('File backup kosong atau melebihi batas 50 MB.')
  let envelope:any
  try { envelope=JSON.parse(await file.text()) } catch { throw new Error('File backup bukan JSON yang valid.') }
  if(envelope?.payload?.format!=='KasirinAjaBackup'||envelope?.payload?.version!==1||!envelope?.payload?.data||typeof envelope.checksum!=='string') throw new Error('Format backup tidak dikenali.')
  const raw=JSON.stringify(envelope.payload)
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))
  const actual=Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,'0')).join('')
  if(actual!==envelope.checksum.toLowerCase()) throw new Error('Checksum tidak cocok. File mungkin rusak atau berubah.')
  const source=envelope.payload.data
  const tableNames=['categories','units','products','cashier_sessions','sales','sale_items','stock_movements','cash_entries','open_bills','sync_outbox','app_metadata']
  if(connection) {
    const tables:Record<string,any[]>={}
    for(const name of tableNames) {
      const rows=source[name]
      if(rows!==undefined&&!Array.isArray(rows)) throw new Error('Struktur tabel backup tidak valid: '+name)
      tables[name]=rows??[]
    }
    await connection.beginTransaction()
    try {
      for(const name of [...tableNames].reverse()) await connection.run('DELETE FROM '+name)
      for(const name of tableNames) {
        for(const row of (tables[name] ?? [])) {
          if(!row||typeof row!=='object'||Array.isArray(row)) throw new Error('Baris backup tidak valid: '+name)
          const keys=Object.keys(row)
          if(!keys.length||keys.some(key=>!/^[a-z_]+$/.test(key))) throw new Error('Kolom backup tidak valid: '+name)
          const placeholders=keys.map(()=>'?').join(',')
          await connection.run('INSERT INTO '+name+' ('+keys.join(',')+') VALUES ('+placeholders+')',keys.map(key=>row[key]??null))
        }
      }
      await connection.commitTransaction()
    } catch(error) { await connection.rollbackTransaction(); throw error }
  } else {
    const aliases:Record<string,string[]>={categories:['categories'],units:['units'],products:['products'],sales:['sales'],cashEntries:['cashEntries','cash_entries'],sessions:['sessions','cashier_sessions'],outbox:['outbox','sync_outbox'],openBills:['openBills','open_bills'],saleItems:['saleItems','sale_items']}
    for(const [target,keys] of Object.entries(aliases)){const key=keys.find(candidate=>source[candidate]!==undefined);if(key&&!Array.isArray(source[key]))throw new Error('Struktur backup tidak valid: '+key)}
    const pick=(row:any,...keys:string[])=>{for(const key of keys)if(row[key]!==undefined)return row[key];return null}
    const products=(source.products??[]).map((row:any)=>({...row,categoryId:pick(row,'categoryId','category_id'),unitId:pick(row,'unitId','unit_id'),costPrice:Number(pick(row,'costPrice','cost_price')??0),sellPrice:Number(pick(row,'sellPrice','sell_price')??0),stockBase:Number(pick(row,'stockBase','stock_base')??0),lowStockThreshold:Number(pick(row,'lowStockThreshold','low_stock_threshold')??0),createdAt:pick(row,'createdAt','created_at'),updatedAt:pick(row,'updatedAt','updated_at'),active:pick(row,'active')!==0&&pick(row,'active')!==false}))
    const sessions=(source.sessions??source.cashier_sessions??[]).map((row:any)=>({...row,openedAt:pick(row,'openedAt','opened_at'),closedAt:pick(row,'closedAt','closed_at'),openingCash:Number(pick(row,'openingCash','opening_cash')??0),expectedCash:Number(pick(row,'expectedCash','expected_cash')??0),countedCash:pick(row,'countedCash','counted_cash')}))
    const cashEntries=(source.cashEntries??source.cash_entries??[]).map((row:any)=>({...row,createdAt:pick(row,'createdAt','created_at'),saleId:pick(row,'saleId','sale_id')}))
    const saleItems=source.saleItems??source.sale_items??[]
    const sales=(source.sales??[]).map((row:any)=>{const saleId=String(row.id);const items=saleItems.filter((item:any)=>String(pick(item,'saleId','sale_id'))===saleId).map((item:any)=>({productId:pick(item,'productId','product_id'),name:pick(item,'name','product_name'),quantity:Number(item.quantity??0),unitPrice:Number(pick(item,'unitPrice','unit_price')??0),costPrice:Number(pick(item,'costPrice','cost_price')??0),lineTotal:Number(pick(item,'lineTotal','line_total')??0)}));return {...row,createdAt:pick(row,'createdAt','created_at')??row.date,paymentMethod:pick(row,'paymentMethod','payment_method'),amountPaid:Number(pick(row,'amountPaid','amount_paid')??0),change:Number(pick(row,'change','change_amount')??0),cashierSessionId:pick(row,'cashierSessionId','cashier_session_id'),itemsDetail:Array.isArray(row.itemsDetail)?row.itemsDetail:items,status:row.status??'completed'}})
    const outbox=(source.outbox??source.sync_outbox??[]).map((row:any)=>({...row,entityType:pick(row,'entityType','entity_type'),entityId:pick(row,'entityId','entity_id'),createdAt:pick(row,'createdAt','created_at'),lastError:pick(row,'lastError','last_error'),payload:typeof row.payload==='string'?row.payload:row.payload}))
    const categories=(source.categories??[]).map((row:any)=>({...row,createdAt:pick(row,'createdAt','created_at')}))
    const units=(source.units??[]).map((row:any)=>({...row,baseFactor:Number(pick(row,'baseFactor','base_factor')??1)}))
    const openBills=(source.openBills??source.open_bills??[]).map((row:any)=>({...row,createdAt:pick(row,'createdAt','created_at'),updatedAt:pick(row,'updatedAt','updated_at'),payload:row.payload}))
    const stockMovements=(source.stockMovements??source.stock_movements??[]).map((row:any)=>({...row,product_id:pick(row,'product_id','productId'),sale_id:pick(row,'sale_id','saleId'),movement_type:pick(row,'movement_type','movementType'),quantity_delta:Number(pick(row,'quantity_delta','quantityDelta')??0),created_at:pick(row,'created_at','createdAt')}))
    const normalized={categories,units,products,sales,cashEntries,sessions,outbox,openBills,stockMovements}
    writeBrowser(normalized)
  }
}


export async function listPendingSync(limit=100):Promise<any[]> {
  await initDatabase()
  const safeLimit=Math.max(1,Math.min(500,Math.floor(limit)))
  if(!connection) return readBrowser().outbox.filter((row:any)=>row.status!=='synced').slice(0,safeLimit).map((row:any)=>({...row,payload:typeof row.payload==='string'?JSON.parse(row.payload):row.payload}))
  const result=await connection.query("SELECT id,entity_type as entityType,entity_id as entityId,operation,payload,created_at as createdAt,attempts,status FROM sync_outbox WHERE status<>'synced' ORDER BY created_at LIMIT ?",[safeLimit])
  return (result.values??[]).map((row:any)=>({...row,payload:typeof row.payload==='string'?JSON.parse(row.payload):row.payload}))
}
export async function completeSync(ids:string[]):Promise<void> {
  await initDatabase()
  if(!ids.length)return
  if(connection){for(const syncId of ids)await connection.run("UPDATE sync_outbox SET status='synced',last_error=NULL WHERE id=?",[syncId])}
  else{const data=readBrowser();for(const row of data.outbox)if(ids.includes(row.id))row.status='synced';writeBrowser(data)}
}
export async function failSync(ids:string[],message:string):Promise<void> {
  await initDatabase()
  const safeMessage=message.slice(0,500)
  if(connection){for(const syncId of ids)await connection.run("UPDATE sync_outbox SET attempts=attempts+1,status='pending',last_error=? WHERE id=?",[safeMessage,syncId])}
  else{const data=readBrowser();for(const row of data.outbox)if(ids.includes(row.id)){row.attempts=(row.attempts||0)+1;row.status='pending';row.lastError=safeMessage}writeBrowser(data)}
}
