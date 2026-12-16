export default defineNuxtConfig({
  compatibilityDate: '2026-12-16',
  devtools: { enabled: false },
  modules: ['@pinia/nuxt'],
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      title: 'KasirinAja',
      meta: [
        { name: 'description', content: 'Aplikasi kasir offline-first untuk usaha Anda.' },
        { name: 'theme-color', content: '#161c28' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, maximum-scale=1' }
      ]
    }
  },
  nitro: {
    preset: 'static'
  },
  typescript: {
    strict: true,
    typeCheck: true
  }
})