<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { checkout as saveSale, dashboardSummary, deleteProduct, exportBackup, listCategories, listProducts, listSales, saveCategory, saveProduct, getActiveCashierSession, openCashierSession, closeCashierSession, voidSale, listCashEntries, saveCashEntry } from '~/utils/database'
import type { Category, Product } from '~/types/database'

const menu=[{label:'Ringkasan',icon:'▦'},{label:'Kasir',icon:'▣'},{label:'Produk',icon:'◇'},{label:'Transaksi',icon:'↻'},{label:'Lainnya',icon:'•••'}]
const activePage=ref('Ringkasan')
const products=ref<Product[]>([])
const categories=ref<Category[]>([])
const sales=ref<any[]>([])
const cashEntries=ref<any[]>([])
const cashType=ref<'in'|'out'>('in')
const cashCategory=ref('Operasional')
const cashAmount=ref('')
const cashNote=ref('')
const summary=ref({salesToday:0,transactionsToday:0,productCount:0,lowStockCount:0})
const cart=ref<{productId:string;name:string;price:number;qty:number}[]>([])
const productName=ref('')
const productPrice=ref('')
const productCost=ref('0')
const productStock=ref('0')
const productSku=ref('')
const productBarcode=ref('')
const productCategory=ref('')
const categoryName=ref('')
const search=ref('')
const paymentMethod=ref<'cash'|'qris'>('cash')
const amountPaid=ref('')
const discount=ref('0')
const notice=ref('')
const activeSession=ref<any|null>(null)
const openingCash=ref('0')
const countedCash=ref('0')
const busy=ref(false)
const total= computed(()=>Math.max(0,cart.value.reduce((s,i)=>s+i.price*i.qty,0)-Math.max(0,Number(discount.value)||0)))
const cashChange=computed(()=>Math.max(0,(Number(amountPaid.value)||0)-total.value))
const filteredProducts=computed(()=>products.value.filter(p=>p.name.toLowerCase().includes(search.value.toLowerCase())||(p.sku||'').toLowerCase().includes(search.value.toLowerCase())||(p.barcode||'').includes(search.value)))
function rupiah(v:number){return new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(v||0)}
function notify(message:string){notice.value=message}
async function refresh(){
  busy.value=true
  try{[products.value,categories.value,sales.value,summary.value,activeSession.value,cashEntries.value]=await Promise.all([listProducts(),listCategories(),listSales(),dashboardSummary(),getActiveCashierSession(),listCashEntries()])}
  catch(e){notify(e instanceof Error?e.message:'Gagal memuat data lokal.')}
  finally{busy.value=false}
}
onMounted(refresh)
function navigate(page:string){activePage.value=page;notice.value='';if(page==='Produk'||page==='Kasir'||page==='Transaksi')refresh()}
async function addProduct(){
  try{await saveProduct({name:productName.value,sku:productSku.value||null,barcode:productBarcode.value||null,sellPrice:Number(productPrice.value),costPrice:Number(productCost.value),stockBase:Number(productStock.value),categoryId:productCategory.value||null});productName.value='';productPrice.value='';productCost.value='0';productStock.value='0';productSku.value='';productBarcode.value='';await refresh();notify('Produk berhasil disimpan ke database lokal.')}
  catch(e){notify(e instanceof Error?e.message:'Gagal menyimpan produk.')}
}
async function addCategory(){try{await saveCategory(categoryName.value);categoryName.value='';categories.value=await listCategories();notify('Kategori berhasil ditambahkan.')}catch(e){notify(e instanceof Error?e.message:'Gagal menyimpan kategori.')}}
async function removeProduct(p:Product){if(!confirm('Nonaktifkan produk '+p.name+'?'))return;try{await deleteProduct(p.id);await refresh();notify('Produk dinonaktifkan.')}catch(e){notify(e instanceof Error?e.message:'Gagal menghapus produk.')}}
function addToCart(p:Product){const current=cart.value.find(x=>x.productId===p.id);const qty=current?.qty||0;if(p.stockBase<qty+1){notify('Stok produk tidak mencukupi.');return}if(current)current.qty++;else cart.value.push({productId:p.id,name:p.name,price:p.sellPrice,qty:1});notice.value=''}
function changeQty(id:string,delta:number){const row=cart.value.find(x=>x.productId===id);const p=products.value.find(x=>x.id===id);if(!row||!p)return;if(row.qty+delta<=0)cart.value=cart.value.filter(x=>x.productId!==id);else if(row.qty+delta<=p.stockBase)row.qty+=delta;else notify('Jumlah melebihi stok tersedia.')}
async function finishSale(){try{if(!cart.value.length)throw new Error('Keranjang masih kosong.');if(paymentMethod.value==='cash'&&Number(amountPaid.value)<total.value)throw new Error('Uang pembayaran belum mencukupi.');busy.value=true;const result=await saveSale({items:cart.value.map(i=>({productId:i.productId,quantity:i.qty})),discount:Math.max(0,Number(discount.value)||0),paymentMethod:paymentMethod.value,amountPaid:paymentMethod.value==='cash'?Number(amountPaid.value):total.value,cashierSessionId:activeSession.value?.id||null});cart.value=[];discount.value='0';amountPaid.value='';await refresh();notify('Transaksi tersimpan. Total '+rupiah(result.total)+'. Kembalian '+rupiah(result.change)+'.');activePage.value='Transaksi'}catch(e){notify(e instanceof Error?e.message:'Transaksi gagal.')}finally{busy.value=false}}
async function startSession(){try{activeSession.value=await openCashierSession(Number(openingCash.value));notify('Sesi kasir dibuka.')}catch(e){notify(e instanceof Error?e.message:'Gagal membuka sesi.')}}
async function endSession(){try{const result=await closeCashierSession(Number(countedCash.value));activeSession.value=null;notify('Sesi ditutup. Selisih kas: '+rupiah(result.difference)+'.')}catch(e){notify(e instanceof Error?e.message:'Gagal menutup sesi.')}}
async function cancelSale(sale:any){const reason=prompt('Masukkan alasan pembatalan transaksi:');if(reason===null)return;try{await voidSale(String(sale.id),reason);await refresh();notify('Transaksi dibatalkan dan stok dikembalikan.')}catch(e){notify(e instanceof Error?e.message:'Gagal membatalkan transaksi.')}}
async function addCashEntry(){try{await saveCashEntry(cashType.value,cashCategory.value,Number(cashAmount.value),cashNote.value);cashAmount.value='';cashNote.value='';await refresh();notify('Arus kas berhasil dicatat.')}catch(e){notify(e instanceof Error?e.message:'Gagal mencatat arus kas.')}}
async function backup(){try{const blob=await exportBackup();const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='KasirinAja-backup.json';a.click();URL.revokeObjectURL(url);notify('Cadangan data berhasil diunduh.')}catch(e){notify(e instanceof Error?e.message:'Gagal membuat cadangan.')}}
</script>

<template>
<div class="app-shell">
 <aside class="sidebar"><div class="brand"><div class="brand-mark">K</div><div><strong>KasirinAja</strong><small>POS OFFLINE</small></div></div><nav class="side-nav" aria-label="Navigasi utama"><a v-for="item in menu" :key="item.label" href="#" :class="{selected:activePage===item.label}" @click.prevent="navigate(item.label)"><span class="nav-icon">{{item.icon}}</span>{{item.label}}</a></nav><div class="sidebar-bottom"><span class="online-dot"></span><span>Data lokal aktif</span></div></aside>
 <main class="main-area">
  <header class="topbar"><div><p class="eyebrow">TOKO ANDA</p><h1>{{activePage}}</h1></div><div class="top-actions"><span class="date-label">{{new Date().toLocaleDateString('id-ID',{dateStyle:'full'})}}</span><div class="avatar">K</div></div></header>
  <template v-if="activePage==='Ringkasan'">
   <section class="welcome"><div><p class="eyebrow mint-text">SELAMAT DATANG</p><h2>Kelola toko lebih mudah.</h2><p>Catat transaksi dan pantau usaha Anda, bahkan tanpa internet.</p></div><div class="welcome-symbol">K.</div></section>
   <section class="stats-grid"><article class="stat-card"><span class="stat-label">Penjualan hari ini</span><strong>{{rupiah(summary.salesToday)}}</strong><small>{{summary.transactionsToday}} transaksi</small></article><article class="stat-card"><span class="stat-label">Transaksi selesai</span><strong>{{summary.transactionsToday}}</strong><small>Hari ini</small></article><article class="stat-card"><span class="stat-label">Jumlah produk</span><strong>{{summary.productCount}}</strong><small>{{summary.lowStockCount}} stok menipis/habis</small></article><article class="stat-card"><span class="stat-label">Status kasir</span><strong class="status-closed">{{activeSession?"Sesi terbuka":"Belum dibuka"}}</strong><small>Penyimpanan lokal</small></article></section>
   <section class="content-grid"><article class="panel sales-panel"><div class="panel-heading"><div><h3>Aktivitas penjualan</h3><p>Ringkasan penjualan hari ini</p></div><span class="period-chip">Hari ini</span></div><div class="empty-chart"><div class="chart-bars"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><p>Data penjualan hari ini: {{rupiah(summary.salesToday)}}</p></div></article><article class="panel quick-panel"><div class="panel-heading"><div><h3>Akses cepat</h3><p>Pilih tindakan</p></div></div><button class="quick-action" @click="navigate('Produk')"><span>＋</span><div><b>Tambah produk</b><small>Catat produk baru</small></div><em>›</em></button><button class="quick-action" @click="navigate('Kasir')"><span>▣</span><div><b>Buka kasir</b><small>Mulai transaksi</small></div><em>›</em></button><button class="quick-action" @click="backup"><span>⇧</span><div><b>Cadangkan data</b><small>Unduh salinan data</small></div><em>›</em></button></article></section>
   <section class="panel recent-panel"><div class="panel-heading"><div><h3>Transaksi terbaru</h3><p>Riwayat dari perangkat ini</p></div><button class="text-button" @click="navigate('Transaksi')">Lihat semua ›</button></div><div v-if="!sales.length" class="empty-state"><b>Belum ada transaksi</b><p>Transaksi selesai akan muncul di sini.</p></div><div v-else class="simple-list"><div v-for="sale in sales.slice(0,5)" :key="sale.id"><b>{{rupiah(Number(sale.total))}}</b><span>{{new Date(sale.created_at||sale.createdAt||sale.date).toLocaleString('id-ID')}}</span></div></div></section>
  </template>
  <template v-else-if="activePage==='Produk'">
   <section class="panel page-panel"><div class="panel-heading"><div><h3>Tambah produk</h3><p>Produk disimpan ke database lokal.</p></div></div><form class="product-form product-form-wide" @submit.prevent="addProduct"><label>Nama produk<input v-model="productName" required placeholder="Nama produk"/></label><label>SKU<input v-model="productSku" placeholder="Kode barang"/></label><label>Barcode<input v-model="productBarcode" placeholder="Nomor barcode"/></label><label>Harga modal (Rp)<input v-model="productCost" type="number" min="0" inputmode="numeric"/></label><label>Harga jual (Rp)<input v-model="productPrice" type="number" min="1" required inputmode="numeric"/></label><label>Stok awal<input v-model="productStock" type="number" min="0" required inputmode="numeric"/></label><label>Kategori<select v-model="productCategory"><option value="">Tanpa kategori</option><option v-for="c in categories" :key="c.id" :value="c.id">{{c.name}}</option></select></label><button class="primary-button" type="submit" :disabled="busy">Simpan produk</button></form></section>
   <section class="panel page-panel"><div class="panel-heading"><div><h3>Kategori produk</h3><p>Tambah kategori sederhana.</p></div></div><form class="inline-form" @submit.prevent="addCategory"><input v-model="categoryName" placeholder="Nama kategori" required/><button class="primary-button">Tambah kategori</button></form><div class="chip-list"><span v-for="c in categories" :key="c.id">{{c.name}}</span></div></section>
   <section class="panel page-panel"><div class="panel-heading"><div><h3>Daftar produk ({{products.length}})</h3><p>Produk tersimpan</p></div></div><input v-model="search" class="search-input" placeholder="Cari nama, SKU, atau barcode"/><div v-if="!filteredProducts.length" class="empty-state"><b>Belum ada produk</b><p>Tambahkan produk melalui formulir di atas.</p></div><div v-else class="simple-list"><div v-for="p in filteredProducts" :key="p.id"><div><b>{{p.name}}</b><small class="subline">SKU: {{p.sku||'—'}} · Barcode: {{p.barcode||'—'}}</small></div><span>{{rupiah(p.sellPrice)}} · Stok {{p.stockBase}} <button class="danger-button" @click="removeProduct(p)">Nonaktifkan</button></span></div></div></section>
  </template>
  <template v-else-if="activePage==='Kasir'">
   <section class="cashier-layout"><article class="panel page-panel"><div class="panel-heading"><div><h3>Pilih produk</h3><p>Ketuk produk untuk memasukkan ke keranjang.</p></div></div><input v-model="search" class="search-input" placeholder="Cari produk"/><div v-if="!filteredProducts.length" class="empty-state"><b>Produk belum tersedia</b><button class="primary-button" @click="navigate('Produk')">Tambah produk</button></div><div v-else class="product-grid"><button v-for="p in filteredProducts" :key="p.id" class="product-tile" :disabled="p.stockBase<=0" @click="addToCart(p)"><b>{{p.name}}</b><span>{{rupiah(p.sellPrice)}}</span><small>Stok: {{p.stockBase}}</small></button></div></article>
   <article class="panel page-panel"><div class="panel-heading"><div><h3>Keranjang</h3><p>{{cart.length}} jenis produk</p></div></div><div v-if="!cart.length" class="empty-state"><b>Keranjang masih kosong</b><p>Pilih produk di sebelah kiri.</p></div><div v-else class="cart-list"><div v-for="item in cart" :key="item.productId"><div><b>{{item.name}}</b><small>{{rupiah(item.price)}} / item</small></div><div class="qty-controls"><button @click="changeQty(item.productId,-1)">−</button><b>{{item.qty}}</b><button @click="changeQty(item.productId,1)">＋</button></div><strong>{{rupiah(item.price*item.qty)}}</strong></div></div><label class="field-label">Diskon transaksi (Rp)<input v-model="discount" type="number" min="0" inputmode="numeric"/></label><div class="cart-total"><span>Total</span><strong>{{rupiah(total)}}</strong></div><label class="field-label">Metode pembayaran<select v-model="paymentMethod"><option value="cash">Tunai</option><option value="qris">QRIS (konfirmasi manual belum aktif)</option></select></label><label v-if="paymentMethod==='cash'" class="field-label">Uang diterima (Rp)<input v-model="amountPaid" type="number" min="0" inputmode="numeric" placeholder="Nominal uang"/></label><p v-if="paymentMethod==='cash'" class="change-label">Kembalian: <b>{{rupiah(cashChange)}}</b></p><button class="primary-button full-button" :disabled="!cart.length||busy||(paymentMethod==='cash'&&Number(amountPaid)<total)" @click="finishSale">{{busy?'Memproses…':'Selesaikan transaksi'}}</button></article></section>
  </template>
  <template v-else-if="activePage==='Transaksi'"><section class="panel page-panel"><div class="panel-heading"><div><h3>Riwayat transaksi</h3><p>Transaksi tersimpan lokal.</p></div></div><div v-if="!sales.length" class="empty-state"><b>Belum ada transaksi</b></div><div v-else class="simple-list"><div v-for="sale in sales" :key="sale.id"><div><b>{{rupiah(Number(sale.total))}} · {{sale.status==='void'?'Dibatalkan':'Selesai'}}</b><small class="subline">{{sale.payment_method||sale.paymentMethod||'—'}} · {{new Date(sale.created_at||sale.createdAt||sale.date).toLocaleString('id-ID')}}</small></div><span><button v-if="sale.status!=='void'" class="danger-button" @click="cancelSale(sale)">Batalkan transaksi</button></span></div></div></section></template>
  <template v-else><section class="panel page-panel"><div class="panel-heading"><div><h3>Pengaturan dan data</h3><p>Kelola cadangan data aplikasi.</p></div></div><div class="session-box"><h4>Catat arus kas</h4><form class="cash-form" @submit.prevent="addCashEntry"><select v-model="cashType"><option value="in">Kas masuk</option><option value="out">Kas keluar</option></select><input v-model="cashCategory" placeholder="Kategori" required/><input v-model="cashAmount" type="number" min="1" placeholder="Nominal (Rp)" required/><input v-model="cashNote" placeholder="Catatan (opsional)"/><button class="primary-button">Simpan catatan</button></form><div class="cash-summary"><span>Kas masuk: <b>{{rupiah(cashEntries.filter(e=>(e.type||e.type)==='in').reduce((s,e)=>s+Number(e.amount),0))}}</b></span><span>Kas keluar: <b>{{rupiah(cashEntries.filter(e=>e.type==='out').reduce((s,e)=>s+Number(e.amount),0))}}</b></span></div><div class="simple-list"><div v-for="entry in cashEntries.slice(0,8)" :key="entry.id"><b>{{entry.type==='in'?'Masuk':'Keluar'}} · {{rupiah(Number(entry.amount))}}</b><span>{{entry.category}} · {{entry.note||'—'}}</span></div></div></div><div class="session-box"><h4>Sesi kasir</h4><p v-if="activeSession">Sesi dibuka {{new Date(activeSession.openedAt||activeSession.opened_at).toLocaleString("id-ID")}}.</p><form v-if="!activeSession" class="inline-form" @submit.prevent="startSession"><input v-model="openingCash" type="number" min="0" placeholder="Modal awal (Rp)"/><button class="primary-button">Buka sesi</button></form><form v-else class="inline-form" @submit.prevent="endSession"><input v-model="countedCash" type="number" min="0" placeholder="Uang fisik saat tutup (Rp)"/><button class="primary-button">Tutup sesi</button></form></div><button class="primary-button" @click="backup">Unduh cadangan data</button><p class="helper-text">File cadangan JSON dilengkapi checksum SHA-256. Pemulihan ZIP/JSON belum tersedia.</p><p class="helper-text">Sinkronisasi Google Spreadsheet, QRIS otomatis, printer thermal, dan pengaturan lanjutan masih dalam pengerjaan.</p></section></template>
  <p v-if="notice" class="notice" role="status">{{notice}}</p><footer>KasirinAja <span>•</span> Data tersimpan di perangkat Anda</footer>
 </main>
</div>
</template>