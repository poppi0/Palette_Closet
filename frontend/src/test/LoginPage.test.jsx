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
