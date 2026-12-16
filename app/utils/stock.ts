export function calculateStockAfterAdjustment(currentStock:number,delta:number):number {
  if(!Number.isInteger(currentStock)||currentStock<0) throw new Error('Stok saat ini tidak valid.')
  if(!Number.isInteger(delta)||delta===0) throw new Error('Perubahan stok harus berupa bilangan bulat selain nol.')
  const next=currentStock+delta
  if(next<0) throw new Error('Stok tidak boleh menjadi negatif.')
  return next
}

export function validateStockAdjustment(delta:number,note:string):string {
  if(!Number.isInteger(delta)||delta===0) throw new Error('Jumlah perubahan harus bilangan bulat selain nol.')
  if(!note.trim()) throw new Error('Alasan penyesuaian stok wajib diisi.')
  return note.trim()
}
export function previewStockAdjustment(currentStock:number,delta:number):{before:number;after:number} {
  return {before:currentStock,after:calculateStockAfterAdjustment(currentStock,delta)}
}

export function createSaleStockMovement(id:string,productId:string,saleId:string,quantity:number,createdAt:string) {
  if(!id||!productId||!saleId||!Number.isInteger(quantity)||quantity<=0) throw new Error('Data pergerakan stok penjualan tidak valid.')
  return {id,product_id:productId,sale_id:saleId,movement_type:'sale',quantity_delta:-quantity,note:'Penjualan',created_at:createdAt}
}

export function assertSaleCanBeVoided(status:string):void {
  if(status==='void') throw new Error('Transaksi ini sudah dibatalkan.')
}

export function normalizeStockMovements(rows:any[]):any[] {
  if(!Array.isArray(rows)) throw new Error('Struktur backup tidak valid: stockMovements')
  return rows.map((row:any)=>{
    if(!row||typeof row!=='object'||Array.isArray(row)) throw new Error('Baris backup stockMovements tidak valid.')
    const pick=(...keys:string[])=>{for(const key of keys)if(row[key]!==undefined)return row[key];return null}
    return {...row,product_id:pick('product_id','productId'),sale_id:pick('sale_id','saleId'),movement_type:pick('movement_type','movementType'),quantity_delta:Number(pick('quantity_delta','quantityDelta')??0),created_at:pick('created_at','createdAt')}
  })
}
