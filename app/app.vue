<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

type Product = { id: number; name: string; price: number; stock: number }
type Sale = { id: number; date: string; total: number; items: number }

const menu = [
  { label: 'Ringkasan', icon: '▦' },
  { label: 'Kasir', icon: '▣' },
  { label: 'Produk', icon: '◇' },
  { label: 'Transaksi', icon: '↻' },
  { label: 'Lainnya', icon: '•••' }
]
const activePage = ref('Ringkasan')
const products = ref<Product[]>([])
const sales = ref<Sale[]>([])
const cart = ref<{ productId: number; name: string; price: number; qty: number }[]>([])
const productName = ref('')
const productPrice = ref('')
const productStock = ref('0')
const notice = ref('')
const total = computed(() => cart.value.reduce((sum, item) => sum + item.price * item.qty, 0))
const todaySales = computed(() => sales.value.filter(s => new Date(s.date).toDateString() === new Date().toDateString()))
const todayTotal = computed(() => todaySales.value.reduce((sum, s) => sum + s.total, 0))

onMounted(() => {
  try {
    products.value = JSON.parse(localStorage.getItem('kasirinaja-products') || '[]')
    sales.value = JSON.parse(localStorage.getItem('kasirinaja-sales') || '[]')
  } catch {
    products.value = []
    sales.value = []
  }
})
watch(products, value => localStorage.setItem('kasirinaja-products', JSON.stringify(value)), { deep: true })
watch(sales, value => localStorage.setItem('kasirinaja-sales', JSON.stringify(value)), { deep: true })

function navigate(page: string) {
  activePage.value = page
  notice.value = ''
}
function addProduct() {
  const name = productName.value.trim()
  const price = Number(productPrice.value)
  const stock = Number(productStock.value)
  if (!name || !Number.isFinite(price) || price <= 0 || !Number.isInteger(stock) || stock < 0) {
    notice.value = 'Isi nama, harga lebih dari 0, dan stok dengan benar.'
    return
  }
  products.value.push({ id: Date.now(), name, price, stock })
  productName.value = ''
  productPrice.value = ''
  productStock.value = '0'
  notice.value = 'Produk berhasil disimpan di perangkat ini.'
}
function addToCart(product: Product) {
  if (product.stock < 1) {
    notice.value = 'Stok produk habis.'
    return
  }
  const existing = cart.value.find(item => item.productId === product.id)
  if (existing) {
    if (existing.qty >= product.stock) {
      notice.value = 'Jumlah melebihi stok tersedia.'
      return
    }
    existing.qty++
  } else {
    cart.value.push({ productId: product.id, name: product.name, price: product.price, qty: 1 })
  }
  notice.value = ''
}
function changeQty(productId: number, delta: number) {
  const item = cart.value.find(row => row.productId === productId)
  const product = products.value.find(row => row.id === productId)
  if (!item || !product) return
  if (item.qty + delta <= 0) {
    cart.value = cart.value.filter(row => row.productId !== productId)
  } else if (item.qty + delta <= product.stock) {
    item.qty += delta
  }
}
function checkout() {
  if (!cart.value.length) {
    notice.value = 'Keranjang masih kosong.'
    return
  }
  for (const item of cart.value) {
    const product = products.value.find(row => row.id === item.productId)
    if (product) product.stock -= item.qty
  }
  sales.value.unshift({ id: Date.now(), date: new Date().toISOString(), total: total.value, items: cart.value.reduce((sum, item) => sum + item.qty, 0) })
  cart.value = []
  notice.value = 'Transaksi tersimpan di perangkat.'
}
function formatRupiah(value: number) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value)
}
function backupData() {
  const data = JSON.stringify({ products: products.value, sales: sales.value }, null, 2)
  const blob = new Blob([data], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'cadangan-kasirinaja.json'
  link.click()
  URL.revokeObjectURL(url)
  notice.value = 'File cadangan berhasil dibuat.'
}
</script>

<template>
  <div class="app-shell">
    <aside class="sidebar">
      <div class="brand"><div class="brand-mark">K</div><div><strong>KasirinAja</strong><small>POS OFFLINE</small></div></div>
      <nav class="side-nav" aria-label="Navigasi utama">
        <a v-for="item in menu" :key="item.label" href="#" :class="{ selected: activePage === item.label }" @click.prevent="navigate(item.label)">
          <span class="nav-icon">{{ item.icon }}</span>{{ item.label }}
        </a>
      </nav>
      <div class="sidebar-bottom"><span class="online-dot"></span><span>Mode offline siap</span></div>
    </aside>

    <main class="main-area">
      <header class="topbar">
        <div><p class="eyebrow">TOKO ANDA</p><h1>{{ activePage }}</h1></div>
        <div class="top-actions"><span class="date-label">{{ new Date().toLocaleDateString('id-ID', { dateStyle: 'full' }) }}</span><div class="avatar">K</div></div>
      </header>

      <template v-if="activePage === 'Ringkasan'">
        <section class="welcome"><div><p class="eyebrow mint-text">SELAMAT DATANG</p><h2>Kelola toko lebih mudah.</h2><p>Catat transaksi dan pantau usaha Anda, bahkan tanpa internet.</p></div><div class="welcome-symbol">K.</div></section>
        <section class="stats-grid" aria-label="Ringkasan penjualan">
          <article class="stat-card"><span class="stat-label">Penjualan hari ini</span><strong>{{ formatRupiah(todayTotal) }}</strong><small>{{ todaySales.length }} transaksi hari ini</small></article>
          <article class="stat-card"><span class="stat-label">Transaksi selesai</span><strong>{{ todaySales.length }}</strong><small>Hari ini</small></article>
          <article class="stat-card"><span class="stat-label">Jumlah produk</span><strong>{{ products.length }}</strong><small>Produk tersimpan</small></article>
          <article class="stat-card"><span class="stat-label">Status kasir</span><strong class="status-closed">Siap digunakan</strong><small>Data disimpan di perangkat</small></article>
        </section>
        <section class="content-grid">
          <article class="panel sales-panel"><div class="panel-heading"><div><h3>Aktivitas penjualan</h3><p>Ringkasan aktivitas toko</p></div><span class="period-chip">Hari ini</span></div><div class="empty-chart"><div class="chart-bars"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><p>Grafik penjualan akan tersedia pada pengembangan berikutnya.</p></div></article>
          <article class="panel quick-panel"><div class="panel-heading"><div><h3>Akses cepat</h3><p>Pilih tindakan</p></div></div>
            <button class="quick-action" type="button" @click="navigate('Produk')"><span>＋</span><div><b>Tambah produk</b><small>Catat produk baru</small></div><em>›</em></button>
            <button class="quick-action" type="button" @click="navigate('Kasir')"><span>▣</span><div><b>Buka kasir</b><small>Mulai transaksi penjualan</small></div><em>›</em></button>
            <button class="quick-action" type="button" @click="backupData"><span>⇧</span><div><b>Cadangkan data</b><small>Unduh salinan data toko</small></div><em>›</em></button>
          </article>
        </section>
        <section class="panel recent-panel"><div class="panel-heading"><div><h3>Transaksi terbaru</h3><p>Aktivitas transaksi toko Anda</p></div><button class="text-button" @click="navigate('Transaksi')">Lihat semua ›</button></div><div v-if="!sales.length" class="empty-state"><div class="empty-icon">↻</div><b>Belum ada transaksi</b><p>Transaksi yang selesai akan muncul di sini.</p></div><div v-else class="simple-list"><div v-for="sale in sales.slice(0,5)" :key="sale.id"><b>{{ formatRupiah(sale.total) }}</b><span>{{ new Date(sale.date).toLocaleString('id-ID') }}</span></div></div></section>
      </template>

      <template v-else-if="activePage === 'Produk'">
        <section class="panel page-panel"><div class="panel-heading"><div><h3>Tambah produk</h3><p>Data produk tersimpan secara lokal di perangkat ini.</p></div></div>
          <form class="product-form" @submit.prevent="addProduct"><label>Nama produk<input v-model="productName" placeholder="Contoh: Air mineral 600 ml" required /></label><label>Harga jual (Rp)<input v-model="productPrice" type="number" min="1" inputmode="numeric" placeholder="15000" required /></label><label>Stok awal<input v-model="productStock" type="number" min="0" inputmode="numeric" placeholder="0" required /></label><button class="primary-button" type="submit">Simpan produk</button></form>
        </section>
        <section class="panel page-panel"><div class="panel-heading"><div><h3>Daftar produk ({{ products.length }})</h3><p>Produk yang sudah dicatat</p></div></div><div v-if="!products.length" class="empty-state"><b>Belum ada produk</b><p>Tambahkan produk melalui formulir di atas.</p></div><div v-else class="simple-list"><div v-for="product in products" :key="product.id"><b>{{ product.name }}</b><span>{{ formatRupiah(product.price) }} · Stok {{ product.stock }}</span></div></div></section>
      </template>

      <template v-else-if="activePage === 'Kasir'">
        <section class="cashier-layout"><article class="panel page-panel"><div class="panel-heading"><div><h3>Pilih produk</h3><p>Ketuk produk untuk memasukkannya ke keranjang.</p></div></div><div v-if="!products.length" class="empty-state"><b>Belum ada produk</b><p>Tambahkan produk terlebih dahulu di menu Produk.</p><button class="primary-button" @click="navigate('Produk')">Tambah produk</button></div><div v-else class="product-grid"><button v-for="product in products" :key="product.id" class="product-tile" @click="addToCart(product)" :disabled="product.stock < 1"><b>{{ product.name }}</b><span>{{ formatRupiah(product.price) }}</span><small>Stok: {{ product.stock }}</small></button></div></article>
          <article class="panel page-panel"><div class="panel-heading"><div><h3>Keranjang</h3><p>{{ cart.length }} jenis produk</p></div></div><div v-if="!cart.length" class="empty-state"><b>Keranjang masih kosong</b><p>Pilih produk di sebelah kiri.</p></div><div v-else class="cart-list"><div v-for="item in cart" :key="item.productId"><div><b>{{ item.name }}</b><small>{{ formatRupiah(item.price) }} / item</small></div><div class="qty-controls"><button @click="changeQty(item.productId,-1)">−</button><b>{{ item.qty }}</b><button @click="changeQty(item.productId,1)">＋</button></div><strong>{{ formatRupiah(item.price * item.qty) }}</strong></div></div><div class="cart-total"><span>Total</span><strong>{{ formatRupiah(total) }}</strong></div><button class="primary-button full-button" :disabled="!cart.length" @click="checkout">Selesaikan transaksi</button></article></section>
      </template>

      <template v-else-if="activePage === 'Transaksi'">
        <section class="panel page-panel"><div class="panel-heading"><div><h3>Riwayat transaksi</h3><p>Transaksi yang tersimpan di perangkat ini.</p></div></div><div v-if="!sales.length" class="empty-state"><b>Belum ada transaksi</b><p>Transaksi yang diselesaikan dari menu Kasir akan muncul di sini.</p></div><div v-else class="simple-list"><div v-for="sale in sales" :key="sale.id"><b>{{ formatRupiah(sale.total) }}</b><span>{{ sale.items }} item · {{ new Date(sale.date).toLocaleString('id-ID') }}</span></div></div></section>
      </template>

      <template v-else>
        <section class="panel page-panel"><div class="panel-heading"><div><h3>Pengaturan dan data</h3><p>Kelola salinan data aplikasi.</p></div></div><button class="primary-button" @click="backupData">Unduh cadangan data</button><p class="helper-text">Pencadangan membuat file JSON berisi produk dan riwayat transaksi pada perangkat ini.</p><p class="helper-text">Sinkronisasi Google Spreadsheet, printer, QRIS, dan pengaturan lanjutan belum tersedia pada versi awal ini.</p></section>
      </template>
      <p v-if="notice" class="notice" role="status">{{ notice }}</p>
      <footer>KasirinAja <span>•</span> Data tersimpan di perangkat Anda</footer>
    </main>
  </div>
</template>