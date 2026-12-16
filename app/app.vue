<script setup lang="ts">
const menu = [
  { label: 'Ringkasan', icon: '▦', active: true },
  { label: 'Kasir', icon: '▣', active: false },
  { label: 'Produk', icon: '◇', active: false },
  { label: 'Transaksi', icon: '↻', active: false },
  { label: 'Lainnya', icon: '•••', active: false }
]
</script>

<template>
  <div class="app-shell">
    <aside class="sidebar">
      <div class="brand">
        <div class="brand-mark">K</div>
        <div><strong>KasirinAja</strong><small>POS OFFLINE</small></div>
      </div>
      <nav class="side-nav" aria-label="Navigasi utama">
        <a v-for="item in menu" :key="item.label" :class="{ selected: item.active }" href="#">
          <span class="nav-icon">{{ item.icon }}</span>{{ item.label }}
        </a>
      </nav>
      <div class="sidebar-bottom">
        <span class="online-dot"></span>
        <span>Mode offline siap</span>
      </div>
    </aside>

    <main class="main-area">
      <header class="topbar">
        <div>
          <p class="eyebrow">TOKO ANDA</p>
          <h1>Ringkasan</h1>
        </div>
        <div class="top-actions">
          <span class="date-label">{{ new Date().toLocaleDateString('id-ID', { dateStyle: 'full' }) }}</span>
          <div class="avatar">K</div>
        </div>
      </header>

      <section class="welcome">
        <div>
          <p class="eyebrow mint-text">SELAMAT DATANG</p>
          <h2>Kelola toko lebih mudah.</h2>
          <p>Catat transaksi dan pantau usaha Anda, bahkan tanpa internet.</p>
        </div>
        <div class="welcome-symbol">K.</div>
      </section>

      <section class="stats-grid" aria-label="Ringkasan penjualan">
        <article class="stat-card">
          <span class="stat-label">Penjualan hari ini</span>
          <strong>Rp0</strong>
          <small>Belum ada transaksi</small>
        </article>
        <article class="stat-card">
          <span class="stat-label">Transaksi selesai</span>
          <strong>0</strong>
          <small>Hari ini</small>
        </article>
        <article class="stat-card">
          <span class="stat-label">Rata-rata transaksi</span>
          <strong>Rp0</strong>
          <small>Hari ini</small>
        </article>
        <article class="stat-card">
          <span class="stat-label">Status kasir</span>
          <strong class="status-closed">Belum dibuka</strong>
          <small>Buka sesi untuk mulai berjualan</small>
        </article>
      </section>

      <section class="content-grid">
        <article class="panel sales-panel">
          <div class="panel-heading">
            <div><h3>Aktivitas penjualan</h3><p>Ringkasan aktivitas toko</p></div>
            <span class="period-chip">Hari ini</span>
          </div>
          <div class="empty-chart">
            <div class="chart-bars"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
            <p>Grafik akan tampil setelah transaksi pertama.</p>
          </div>
        </article>
        <article class="panel quick-panel">
          <div class="panel-heading"><div><h3>Akses cepat</h3><p>Fitur yang sering digunakan</p></div></div>
          <button class="quick-action" type="button"><span>＋</span><div><b>Tambah produk</b><small>Catat produk baru</small></div><em>›</em></button>
          <button class="quick-action" type="button"><span>▣</span><div><b>Buka kasir</b><small>Mulai transaksi penjualan</small></div><em>›</em></button>
          <button class="quick-action" type="button"><span>⇧</span><div><b>Cadangkan data</b><small>Simpan salinan data toko</small></div><em>›</em></button>
        </article>
      </section>

      <section class="panel recent-panel">
        <div class="panel-heading"><div><h3>Transaksi terbaru</h3><p>Aktivitas transaksi toko Anda</p></div><span class="muted-link">Lihat semua&nbsp; ›</span></div>
        <div class="empty-state"><div class="empty-icon">↻</div><b>Belum ada transaksi</b><p>Transaksi yang selesai akan muncul di sini.</p></div>
      </section>
      <footer>KasirinAja <span>•</span> Data tersimpan di perangkat Anda</footer>
    </main>
  </div>
</template>