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
  ['/palettes?color_id=12', '配色一覧', 42],
  ['/palettes/42?color_id=12', '配色詳細', 42],
  ['/palettes?color_id=12', '配色一覧', null],
  ['/palettes/42?color_id=12', '配色詳細', null],
])(
  'ログイン後に%sへ戻り、%sでの自動登録対象が%sになる',
  async (returnTo, heading, favoritePaletteId) => {
    const initialize = vi.fn()
    vi.stubGlobal('google', {
      accounts: { id: { initialize, renderButton: vi.fn() } },
    })
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false, status: 401 })
    signInWithGoogle.mockResolvedValueOnce({ id: 1, name: 'そら' })

    const state = { returnTo }
    if (favoritePaletteId !== null) state.favoritePaletteId = favoritePaletteId

    const router = createMemoryRouter(
      [
        { path: '/', element: <h1>トップ</h1> },
        { path: '/login', element: <LoginPage /> },
        { path: '/palettes', element: <h1>配色一覧</h1> },
        { path: '/palettes/:id', element: <h1>配色詳細</h1> },
      ],
      { initialEntries: [{ pathname: '/login', state }] },
    )

    render(<RouterProvider router={router} />)

    const [options] = initialize.mock.calls[0]
    await act(async () => {
      await options.callback({ credential: 'test-id-token' })
    })

    expect(await screen.findByRole('heading', { name: heading })).toBeVisible()
    const { pathname, search, state: returnState } = router.state.location
    expect(pathname + search).toBe(returnTo)
    expect(returnState?.favoritePaletteId ?? null).toBe(favoritePaletteId)
    const favoriteRequests = fetchMock.mock.calls.filter(([url]) => {
      return new URL(url, 'http://localhost:3000').pathname === '/api/favorite'
    })
    expect(favoriteRequests).toHaveLength(0)
  },
)

test.each([
  ['一覧で登録', { returnTo: '/palettes?color_id=12', favoritePaletteId: 42 }],
  ['詳細で登録', { returnTo: '/palettes/42?color_id=12', favoritePaletteId: 42 }],
  ['一覧で解除', { returnTo: '/palettes?color_id=12' }],
  ['詳細で解除', { returnTo: '/palettes/42?color_id=12' }],
])(
  '初回ユーザーがお気に入りを%sしようとしたときの情報を登録ページに引き継ぐ',
  async (_operation, state) => {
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
