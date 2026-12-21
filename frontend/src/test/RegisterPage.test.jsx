import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, MemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, expect, test, vi } from 'vitest'
import { AppRoutes } from '../AppRoutes'
import { RegisterPage } from '../login/RegisterPage'

afterEach(() => {
  vi.restoreAllMocks()
})

test('名前が未入力なら理由が表示され、名前を入力して再登録できる', async () => {
  const user = userEvent.setup()
  vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false, status: 401 })

  const onRegister = vi.fn()
    .mockRejectedValueOnce(Object.assign(new Error('Google認証のリクエストに失敗しました (422)'), {
      status: 422,
      code: 'name_required',
    }))
    .mockResolvedValueOnce({ id: 1, name: 'そら' })

  render(
    <MemoryRouter initialEntries={['/register']}>
      <RegisterPage onRegister={onRegister} />
    </MemoryRouter>
  )

  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  const registerButton = screen.getByRole('button', { name: '登録' })
  await user.click(registerButton)

  expect(onRegister).toHaveBeenNthCalledWith(1, '')
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent('名前を入力してください')

  const nameInput = screen.getByRole('textbox', { name: '名前' })
  await user.type(nameInput, 'そら')
  await user.click(registerButton)

  expect(onRegister).toHaveBeenNthCalledWith(2, 'そら')
})

test.each([
  ['/palettes?color_id=12', '配色一覧'],
  ['/palettes/42?color_id=12', '配色詳細'],
])(
  '初回登録後に%sへ戻り、%sを表示してお気に入りを変更しない',
  async (returnTo, heading) => {
    const user = userEvent.setup()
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
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      const path = new URL(url, 'http://localhost:3000').pathname
      if (path === '/api/session') return { ok: true, status: 200 }
      if (path === '/api/palettes') {
        return { ok: true, status: 200, json: async () => [palette] }
      }
      if (path === '/api/palettes/42') {
        return { ok: true, status: 200, json: async () => palette }
      }
      throw new Error(`想定外の通信先です ${path}`)
    })
    const onRegister = vi.fn().mockResolvedValue({ id: 1, name: 'そら' })

    const state = { returnTo }

    const router = createMemoryRouter(
      [
        { path: '/', element: <h1>トップ</h1> },
        { path: '/register', element: <RegisterPage onRegister={onRegister} /> },
        { path: '*', element: <AppRoutes /> },
      ],
      { initialEntries: [{ pathname: '/register', state }] },
    )

    render(<RouterProvider router={router} />)

    const nameInput = screen.getByRole('textbox', { name: '名前' })
    await user.type(nameInput, 'そら')
    await user.click(screen.getByRole('button', { name: '登録' }))

    expect(onRegister).toHaveBeenCalledWith('そら')
    expect(await screen.findByRole('heading', { name: heading })).toBeVisible()
    expect(await screen.findByRole('button', { name: 'お気に入り登録' })).toBeEnabled()
    const { pathname, search } = router.state.location
    expect(pathname + search).toBe(returnTo)
    const favoriteRequests = fetchMock.mock.calls.filter(([url]) => {
      return new URL(url, 'http://localhost:3000').pathname === '/api/favorite'
    })
    expect(favoriteRequests).toHaveLength(0)
  },
)

test.each([
  '/palettes?color_id=12',
  '/palettes/42?color_id=12',
])(
  '初回登録画面の再読み込み後、戻り先%sを保持してログイン画面に移る',
  async (returnTo) => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false, status: 401 })

    const router = createMemoryRouter(
      [{ path: '*', element: <AppRoutes /> }],
      { initialEntries: [{ pathname: '/register', state: { returnTo } }] },
    )

    render(<RouterProvider router={router} />)

    expect(await screen.findByRole('heading', { name: 'ログイン' })).toBeVisible()
    expect(router.state.location.pathname).toBe('/login')
    expect(router.state.historyAction).toBe('REPLACE')
    expect(router.state.location.state).toEqual({ returnTo })
  },
)
