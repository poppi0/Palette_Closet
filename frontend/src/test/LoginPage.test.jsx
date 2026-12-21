import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, MemoryRouter, Route, Routes } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, expect, test, vi } from 'vitest'
import { LoginPage } from '../login/LoginPage'
import { signInWithGoogle } from '../login/signInWithGoogle'
import { AppRoutes } from '../AppRoutes'

vi.mock('../login/signInWithGoogle', () => ({
  signInWithGoogle: vi.fn(),
}))

afterEach(() => {
  signInWithGoogle.mockReset()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('ログイン画面の本文にGoogleでログインボタンが表示される', () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: false,
    status: 401,
  })

  render(
    <MemoryRouter initialEntries={['/login']}>
      <LoginPage />
    </MemoryRouter>
  )

  const main = screen.getByRole('main')
  const googleButton = within(main).getByRole('button', { name: 'Googleでログイン' })
  expect(googleButton).toBeVisible()
})

test('登録済みのユーザーはログイン成功後にトップに進む', async () => {
  const initialize = vi.fn()
  vi.stubGlobal('google', {
    accounts: { id: { initialize, renderButton: vi.fn() } },
  })
  vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false, status: 401 })

  const login = Promise.withResolvers()
  signInWithGoogle.mockReturnValueOnce(login.promise)

  render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<h1>トップ</h1>} />
      </Routes>
    </MemoryRouter>
  )

  const firstCall = initialize.mock.calls[0]
  const options = firstCall[0]
  const callback = options.callback
  await act(async () => {
    callback({ credential: 'test-id-token' })
  })
  expect(signInWithGoogle).toHaveBeenCalledWith('test-id-token')
  expect(screen.getByRole('heading', { name: 'ログイン' })).toBeVisible()

  await act(async () => {
    login.resolve({ id: 1, name: 'そら' })
  })
  expect(screen.getByRole('heading', { name: 'トップ' })).toBeVisible()
})

test('初回ユーザーは登録ページで名前を登録するとトップに進む', async () => {
  const user = userEvent.setup()
  const initialize = vi.fn()
  vi.stubGlobal('google', {
    accounts: { id: { initialize, renderButton: vi.fn() } },
  })
  vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false, status: 401 })
  const registration = Promise.withResolvers()
  signInWithGoogle
    .mockResolvedValueOnce({ registration_required: true })
    .mockReturnValueOnce(registration.promise)

  const router = createMemoryRouter(
    [{ path: '*', element: <AppRoutes /> }],
    { initialEntries: ['/login'] },
  )

  render(<RouterProvider router={router} />)

  expect(screen.queryByRole('textbox', { name: '名前' })).not.toBeInTheDocument()

  const firstCall = initialize.mock.calls[0]
  const options = firstCall[0]
  const callback = options.callback
  await act(async () => {
    await callback({ credential: 'test-id-token' })
  })

  expect(router.state.location.pathname).toBe('/register')
  expect(router.state.historyAction).toBe('PUSH')
  expect(screen.queryByRole('heading', { name: 'ログイン' })).not.toBeInTheDocument()
  const nameInput = screen.getByRole('textbox', { name: '名前' })
  expect(nameInput).toBeVisible()

  await user.type(nameInput, 'そら')
  await user.click(screen.getByRole('button', { name: '登録' }))

  expect(signInWithGoogle).toHaveBeenLastCalledWith('test-id-token', 'そら')
  expect(router.state.location.pathname).toBe('/register')

  await act(async () => {
    registration.resolve({ id: 1, name: 'そら' })
  })

  expect(await screen.findByRole('heading', { name: '服に近い色を選ぶ' })).toBeVisible()
})

test('ログインに失敗したら、ログイン画面にエラーが表示される', async () => {
  const initialize = vi.fn()
  vi.stubGlobal('google', {
    accounts: { id: { initialize, renderButton: vi.fn() } },
  })
  vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false, status: 401 })
  signInWithGoogle.mockRejectedValueOnce(new Error('認証エラー'))

  render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<h1>トップ</h1>} />
      </Routes>
    </MemoryRouter>
  )

  expect(screen.queryByRole('alert')).not.toBeInTheDocument()

  const firstCall = initialize.mock.calls[0]
  const options = firstCall[0]
  const callback = options.callback
  await act(async () => {
    await callback({ credential: 'test-id-token' })
  })

  const alert = screen.getByRole('alert')
  expect(alert).toBeVisible()
  expect(alert).toHaveTextContent('ログインに失敗しました')
})

test('トークンがないまま登録ページを開くと、ログインページに移る', () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false, status: 401 })

  const router = createMemoryRouter(
    [{ path: '*', element: <AppRoutes /> }],
    { initialEntries: ['/register'] },
  )

  render(<RouterProvider router={router} />)

  expect(router.state.location.pathname).toBe('/login')
  expect(router.state.historyAction).toBe('REPLACE')
  expect(screen.getByRole('heading', { name: 'ログイン' })).toBeVisible()
  expect(screen.queryByRole('textbox', { name: '名前' })).not.toBeInTheDocument()
})

test.each([
  ['/palettes?color_id=12', '配色一覧'],
  ['/palettes/42?color_id=12', '配色詳細'],
])(
  'ログイン後に%sへ戻り、%sを表示してお気に入りを変更しない',
  async (returnTo, heading) => {
    const initialize = vi.fn()
    vi.stubGlobal('google', {
      accounts: { id: { initialize, renderButton: vi.fn() } },
    })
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
    signInWithGoogle.mockResolvedValueOnce({ id: 1, name: 'そら' })

    const state = { returnTo }

    const router = createMemoryRouter(
      [
        { path: '/', element: <h1>トップ</h1> },
        { path: '/login', element: <LoginPage /> },
        { path: '*', element: <AppRoutes /> },
      ],
      { initialEntries: [{ pathname: '/login', state }] },
    )

    render(<RouterProvider router={router} />)

    const [options] = initialize.mock.calls[0]
    await act(async () => {
      await options.callback({ credential: 'test-id-token' })
    })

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
  '初回ユーザーの戻り先%sだけを登録ページに引き継ぐ',
  async (returnTo) => {
    const state = { returnTo }
    const initialize = vi.fn()
    vi.stubGlobal('google', {
      accounts: { id: { initialize, renderButton: vi.fn() } },
    })
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false, status: 401 })
    signInWithGoogle.mockResolvedValueOnce({ registration_required: true })

    const router = createMemoryRouter(
      [{ path: '*', element: <AppRoutes /> }],
      { initialEntries: [{ pathname: '/login', state }] },
    )

    render(<RouterProvider router={router} />)

    const [options] = initialize.mock.calls[0]
    await act(async () => {
      await options.callback({ credential: 'test-id-token' })
    })

    expect(screen.getByRole('heading', { name: '初回登録' })).toBeVisible()
    expect(router.state.location.pathname).toBe('/register')
    expect(router.state.location.state).toEqual(state)
  },
)
