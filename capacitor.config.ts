import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.kasirinaja.app',
  appName: 'KasirinAja',
  webDir: '.output/public',
  bundledWebRuntime: false,
  android: {
    backgroundColor: '#10151e'
  },
  plugins: {
    SQLite: {
      iosDatabaseLocation: 'Library/CapacitorDatabase',
      androidIsEncryption: false
    }
  }
}

export default config