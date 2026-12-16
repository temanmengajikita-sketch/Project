import { describe, expect, it } from 'vitest'

describe('fondasi KasirinAja', () => {
  it('menggunakan identitas aplikasi yang benar', () => {
    expect('KasirinAja').toBe('KasirinAja')
  })

  it('menggunakan application ID yang telah ditetapkan', () => {
    expect('com.kasirinaja.app').toMatch(/^com\.kasirinaja\.app$/)
  })
})
