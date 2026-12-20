import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, expect, test, vi } from 'vitest'
import { AppRoutes } from '../AppRoutes'
import { LoginPage } from '../login/LoginPage'
import { RegisterPage } from '../login/RegisterPage'
import { PaletteShowPage } from '../palette-show/PaletteShowPage'
import { FavoriteProvider } from '../shared/favorite/FavoriteProvider'

const palette = {
  id: 42,
  favorited: false,
  base_color: { name: '赤', hex_code: '#FF0000' },
  base_ratio: 55,
  sub_color: { name: '青', hex_code: '#0000FF' },
  sub_ratio: 30,
  accent_color: { name: '白', hex_code: '#FFFFFF' },
  accent_ratio: 15,
}

afterEach(() => {
  vi.restoreAllMocks()
})

test('ログインをキャンセルすると同じ配色詳細に戻り、検索した色の一覧へ戻れる', async () => {
  const user = userEvent.setup()
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    const path = new URL(url, 'http://localhost:3000').pathname

    if (path === '/api/session') {
      return { ok: false, status: 401 }
    }

    if (path === '/api/palettes/42') {
      return {
        ok: true,
        status: 200,
        json: async () => palette,
      }
    }

    throw new Error(`想定外の通信先です ${path}`)
  })

  const router = createMemoryRouter(
    [
      {
        path: '/palettes/:id',
        element: (
          <FavoriteProvider>
            <PaletteShowPage />
          </FavoriteProvider>
        ),
      },
      { path: '/login', element: <LoginPage /> },
      { path: '/palettes', element: <h1>配色一覧</h1> },
    ],
    { initialEntries: ['/palettes/42?color_id=12'] },
  )

  render(<RouterProvider router={router} />)

  const loginButton = await screen.findByRole('button', { name: 'ログイン' })
  await user.click(loginButton)
  expect(router.state.location.pathname).toBe('/login')

  const cancelButton = await screen.findByRole('button', { name: 'キャンセル' })
  await user.click(cancelButton)
  expect(router.state.location.pathname).toBe('/palettes/42')
  expect(router.state.location.search).toBe('?color_id=12')

  const backLink = await screen.findByRole('link', { name: '一覧に戻る' })
  await user.click(backLink)
  expect(screen.getByRole('heading', { name: '配色一覧' })).toBeVisible()
  expect(router.state.location.search).toBe('?color_id=12')
})

test('登録ページでキャンセルすると、1つ前のログインページに戻る', async () => {
  const user = userEvent.setup()
  vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false, status: 401 })

  const router = createMemoryRouter(
    [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
    ],
    { initialEntries: ['/login', '/register'] },
  )

  render(<RouterProvider router={router} />)

  const cancelButton = screen.getByRole('button', { name: 'キャンセル' })
  await user.click(cancelButton)

  expect(router.state.historyAction).toBe('POP')
  expect(router.state.location.pathname).toBe('/login')
  expect(screen.getByRole('heading', { name: 'ログイン' })).toBeVisible()
})

test.each([
  ['/palettes?color_id=12', false, 'お気に入り登録', 'POST'],
  ['/palettes/42?color_id=12', false, 'お気に入り登録', 'POST'],
  ['/palettes?color_id=12', true, 'お気に入り解除', 'DELETE'],
  ['/palettes/42?color_id=12', true, 'お気に入り解除', 'DELETE'],
])('%s（登録済み=%s）で%sからログインをキャンセルすると、元の画面に戻り再送しない', async (returnTo, favorited, buttonName, method) => {
  const user = userEvent.setup()
  const favorite = vi.fn().mockResolvedValue({ ok: false, status: 401 })
  let sessionActive = favorited

  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options) => {
    const path = new URL(url, 'http://localhost:3000').pathname

    if (path === '/api/session') {
      if (sessionActive) return { ok: true, status: 200 }
      return { ok: false, status: 401 }
    }
    if (path === '/api/favorite') {
      // 解除時は、配色の表示後にセッションが切れた状況を再現する
      sessionActive = false
      return favorite(options)
    }
    const currentPalette = { ...palette, favorited: sessionActive && favorited }
    if (path === '/api/palettes') {
      return { ok: true, status: 200, json: async () => [currentPalette] }
    }
    if (path === '/api/palettes/42') {
      return { ok: true, status: 200, json: async () => currentPalette }
    }

    throw new Error(`想定外の通信先です ${path}`)
  })

  const router = createMemoryRouter(
    [{ path: '*', element: <AppRoutes /> }],
    { initialEntries: [returnTo] },
  )
  render(<RouterProvider router={router} />)

  await user.click(await screen.findByRole('button', { name: buttonName }))
  const cancelButton = await screen.findByRole('button', { name: 'キャンセル' })
  expect(router.state.location.pathname).toBe('/login')
  expect(favorite).toHaveBeenCalledTimes(1)
  expect(favorite).toHaveBeenCalledWith(expect.objectContaining({ method }))

  await user.click(cancelButton)

  expect(await screen.findByRole('button', { name: 'お気に入り登録' })).toBeEnabled()
  expect(router.state.location.pathname + router.state.location.search).toBe(returnTo)
  expect(favorite).toHaveBeenCalledTimes(1)
})
