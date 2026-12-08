import { act, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, MemoryRouter, Route, Routes } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, expect, test, vi } from 'vitest'
import { LoginPage } from '../login/LoginPage'
import { RegisterPage } from '../login/RegisterPage'
import { signInWithGoogle } from '../login/signInWithGoogle'

vi.mock('../login/signInWithGoogle', () => ({
  signInWithGoogle: vi.fn(),
}))

afterEach(() => {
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

test('初回登録が必要なとき、登録ページに進んで名前の入力欄が表示される', async () => {
  const initialize = vi.fn()
  vi.stubGlobal('google', {
    accounts: { id: { initialize, renderButton: vi.fn() } },
  })
  vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false, status: 401 })
  signInWithGoogle.mockResolvedValueOnce({ registration_required: true })

  const router = createMemoryRouter(
    [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
    ],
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
  expect(screen.queryByRole('heading', { name: 'ログイン' })).not.toBeInTheDocument()
  expect(screen.getByRole('textbox', { name: '名前' })).toBeVisible()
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
