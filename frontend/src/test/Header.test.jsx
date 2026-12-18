import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { Header } from '../shared/Header'

// 200ならログアウト表示、401ならログイン表示

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

// ページの再読み込みをモック化する
function mockReload() {
  const reload = vi.fn()

  vi.stubGlobal('window', new Proxy(window, {
    get(target, key) {
      if (key === 'location') {
        return { reload }
      }
      return Reflect.get(target, key, target)
    },
  }))

  return reload
}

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

test('未ログインでログインボタンを押すと、ログイン画面に進む', async () => {
  const user = userEvent.setup()
  vi.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: false,
    status: 401,
  })

  render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<Header />} />
        <Route path="/login" element={<h1>ログイン画面</h1>} />
      </Routes>
    </MemoryRouter>
  )

  const loginButton = await screen.findByRole('button', { name: 'ログイン' })
  await user.click(loginButton)
  expect(screen.getByRole('heading', { name: 'ログイン画面' })).toBeVisible()
})

test('ログアウトに成功すると、ログインボタンが表示されページが再読み込みされる', async () => {
  const user = userEvent.setup()
  const reload = mockReload()
  const fetchMock = vi.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ id: 1, name: 'そら' }),
    })
    .mockResolvedValueOnce({
      ok: true,
      status: 204,
    })

  render(
    <MemoryRouter>
      <Header />
    </MemoryRouter>
  )

  const logoutButton = await screen.findByRole('button', { name: 'ログアウト' })
  expect(fetchMock).toHaveBeenCalledTimes(1)
  await user.click(logoutButton)

  expect(fetchMock).toHaveBeenNthCalledWith(
    2,
    expect.stringMatching(/\/api\/session$/),
    expect.objectContaining({ method: 'DELETE', credentials: 'include' })
  )

  const loginButton = await screen.findByRole('button', { name: 'ログイン' })
  expect(loginButton).toBeVisible()
  expect(screen.queryByRole('button', { name: 'ログアウト' })).not.toBeInTheDocument()
  expect(reload).toHaveBeenCalledTimes(1)
})

test.each([
  ['サーバーエラー', () => Promise.resolve({ ok: false, status: 500 })],
  ['通信エラー', () => Promise.reject(new Error('通信に失敗しました'))],
])(
  'ログアウト時に%sが発生したらページを再読み込みしない',
  async (_, logoutResponse) => {
    const user = userEvent.setup()
    const reload = mockReload()

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ id: 1, name: 'そら' }),
      })
      .mockImplementationOnce(logoutResponse)

    render(
      <MemoryRouter>
        <Header />
      </MemoryRouter>
    )

    const logoutButton = await screen.findByRole('button', {
      name: 'ログアウト',
    })

    await user.click(logoutButton)

    expect(logoutButton).toBeVisible()
    expect(screen.queryByRole('button', {
      name: 'ログイン',
    })).not.toBeInTheDocument()
    expect(reload).not.toHaveBeenCalled()
  },
)
