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
