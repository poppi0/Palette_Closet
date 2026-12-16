import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, MemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, expect, test, vi } from 'vitest'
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
  ['/palettes?color_id=12', '配色一覧', 42],
  ['/palettes/42?color_id=12', '配色詳細', 42],
  ['/palettes?color_id=12', '配色一覧', null],
  ['/palettes/42?color_id=12', '配色詳細', null],
])(
  '初回登録後に%sへ戻り、%sでの自動登録対象が%sになる',
  async (returnTo, heading, favoritePaletteId) => {
    const user = userEvent.setup()
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false, status: 401 })
    const onRegister = vi.fn().mockResolvedValue({ id: 1, name: 'そら' })

    const state = { returnTo }
    if (favoritePaletteId !== null) state.favoritePaletteId = favoritePaletteId

    const router = createMemoryRouter(
      [
        { path: '/', element: <h1>トップ</h1> },
        { path: '/register', element: <RegisterPage onRegister={onRegister} /> },
        { path: '/palettes', element: <h1>配色一覧</h1> },
        { path: '/palettes/:id', element: <h1>配色詳細</h1> },
      ],
      { initialEntries: [{ pathname: '/register', state }] },
    )

    render(<RouterProvider router={router} />)

    const nameInput = screen.getByRole('textbox', { name: '名前' })
    await user.type(nameInput, 'そら')
    await user.click(screen.getByRole('button', { name: '登録' }))

    expect(onRegister).toHaveBeenCalledWith('そら')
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
