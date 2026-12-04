import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { Header } from '../shared/Header'

// 200ならログアウト表示、401ならログイン表示

afterEach(() => {
  vi.restoreAllMocks()
})

test('未ログインのとき、ヘッダーにログインボタンが表示される', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: false,
    status: 401,
  })

  render(
    <MemoryRouter>
      <Header />
    </MemoryRouter>
  )

  const loginButton = await screen.findByRole('button', { name: 'ログイン' })
  expect(loginButton).toBeVisible()
})

test('ログイン中のとき、ヘッダーにログアウトボタンが表示される', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ id: 1, name: 'そら' }),
  })

  render(
    <MemoryRouter>
      <Header />
    </MemoryRouter>
  )

  const logoutButton = await screen.findByRole('button', { name: 'ログアウト' })
  expect(logoutButton).toBeVisible()
  expect(screen.queryByRole('button', { name: 'ログイン' })).not.toBeInTheDocument()
})
