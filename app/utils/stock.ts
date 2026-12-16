export function calculateStockAfterAdjustment(currentStock:number,delta:number):number {
  if(!Number.isInteger(currentStock)||currentStock<0) throw new Error('Stok saat ini tidak valid.')
  if(!Number.isInteger(delta)||delta===0) throw new Error('Perubahan stok harus berupa bilangan bulat selain nol.')
  const next=currentStock+delta
  if(next<0) throw new Error('Stok tidak boleh menjadi negatif.')
  return next
}
