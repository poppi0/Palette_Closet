import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { PaletteShowPage } from '../palette-show/PaletteShowPage'

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000'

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

beforeEach(() => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => palette,
  })
})

afterEach(() => {
  vi.restoreAllMocks()
})

function mockFavoriteRequest(favoriteResponse, favorited = false) {
  return vi.mocked(globalThis.fetch).mockImplementation(async (url) => {
    if (url === `${apiUrl}/api/session`) {
      return { ok: true, status: 200 }
    }
    if (url === `${apiUrl}/api/palettes/42`) {
      return { ok: true, status: 200, json: async () => ({ ...palette, favorited }) }
    }
    if (url === `${apiUrl}/api/favorite`) {
      return favoriteResponse()
    }

    throw new Error(`想定外の通信先です ${url}`)
  })
}

function renderPaletteShowPage(
  initialEntry = '/palettes/42?color_id=12',
) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <h1>色選択</h1> },
      { path: '/palettes', element: <h1>配色一覧</h1> },
      { path: '/palettes/:id', element: <PaletteShowPage /> },
      { path: '/login', element: <h1>ログイン</h1> },
    ],
    { initialEntries: [initialEntry] },
  )

  render(<RouterProvider router={router} />)
  return router
}

test('URLの配色IDで取得し、3色の役割と割合を表示する', async () => {
  renderPaletteShowPage()

  const base = within(
    await screen.findByRole('group', { name: 'Base' }),
  )
  expect(base.getByText('赤')).toBeVisible()
  expect(base.getByText('55%')).toBeVisible()

  const sub = within(screen.getByRole('group', { name: 'Sub' }))
  expect(sub.getByText('青')).toBeVisible()
  expect(sub.getByText('30%')).toBeVisible()

  const accent = within(
    screen.getByRole('group', { name: 'Accent' }),
  )
  expect(accent.getByText('白')).toBeVisible()
  expect(accent.getByText('15%')).toBeVisible()

  expect(
    screen.getByText(
      '割合は服の枚数ではなく、見えている色の面積の目安です。',
    ),
  ).toBeVisible()

  const fetchMock = vi.mocked(globalThis.fetch)

  expect(fetchMock).toHaveBeenCalledWith(
    `${apiUrl}/api/palettes/42`,
    expect.objectContaining({
      credentials: 'include',
    }),
  )
})

test('一覧に戻ると、検索した色のIDを維持している', async () => {
  const user = userEvent.setup()
  const router = renderPaletteShowPage()

  const backLink = await screen.findByRole('link', {
    name: '一覧に戻る',
  })
  await user.click(backLink)

  expect(router.state.location.pathname).toBe('/palettes')
  expect(router.state.location.search).toBe('?color_id=12')
})

test('検索した色のIDがなければ、色選択へ戻れる', async () => {
  const user = userEvent.setup()
  const router = renderPaletteShowPage('/palettes/42')

  const backLink = await screen.findByRole('link', {
    name: '色を選ぶ',
  })
  await user.click(backLink)

  expect(router.state.location.pathname).toBe('/')
})

test('配色を取得している間は読み込み中と表示する', () => {
  vi.mocked(globalThis.fetch).mockReturnValue(
    new Promise(() => {}),
  )

  renderPaletteShowPage()

  expect(screen.getByText('読み込み中…')).toBeVisible()
})

test('APIが400を返したら、配色IDのエラーを案内する', async () => {
  vi.mocked(globalThis.fetch).mockResolvedValue({
    ok: false,
    status: 400,
  })

  renderPaletteShowPage('/palettes/abc?color_id=12')

  expect(
    await screen.findByText('配色IDが正しくありません。'),
  ).toBeVisible()
})

test('APIが404を返したら、配色がないことを案内する', async () => {
  vi.mocked(globalThis.fetch).mockResolvedValue({
    ok: false,
    status: 404,
  })

  renderPaletteShowPage('/palettes/999?color_id=12')

  expect(
    await screen.findByText('配色が見つかりません。'),
  ).toBeVisible()
})

test('APIが500を返したら、取得エラーを案内する', async () => {
  vi.mocked(globalThis.fetch).mockResolvedValue({
    ok: false,
    status: 500,
    json: async () => ({}),
  })

  renderPaletteShowPage()

  expect(
    await screen.findByText('配色を取得できませんでした。'),
  ).toBeVisible()
})

test('通信に失敗したら、取得エラーを案内する', async () => {
  vi.mocked(globalThis.fetch).mockRejectedValue(
    new Error('通信エラー'),
  )

  renderPaletteShowPage()

  expect(
    await screen.findByText('配色を取得できませんでした。'),
  ).toBeVisible()
})

test.each([
  [false, 'お気に入り登録', 'お気に入り解除'],
  [true, 'お気に入り解除', 'お気に入り登録'],
])(
  'favoritedが%sのとき、%sボタンを表示する',
  async (favorited, buttonName, hiddenButtonName) => {
    vi.mocked(globalThis.fetch).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        ...palette,
        favorited,
      }),
    })

    renderPaletteShowPage()

    const button = await screen.findByRole('button', {
      name: buttonName,
    })

    expect(button).toBeVisible()

    expect(
      screen.queryByRole('button', { name: hiddenButtonName }),
    ).not.toBeInTheDocument()
  },
)

test('ハートを押すとお気に入りに登録できる', async () => {
  const user = userEvent.setup()
  renderPaletteShowPage()

  const registerButton = await screen.findByRole('button', {
    name: 'お気に入り登録',
  })

  const fetchMock = vi.mocked(globalThis.fetch)

  fetchMock.mockResolvedValueOnce({
    ok: true,
    status: 204,
  })

  await user.click(registerButton)

  expect(fetchMock).toHaveBeenCalledWith(
    `${apiUrl}/api/favorite`,
    expect.objectContaining({
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ palette_id: 42 }),
    }),
  )

  const removeButton = await screen.findByRole('button', {
    name: 'お気に入り解除',
  })

  expect(removeButton).toBeVisible()

  expect(
    screen.queryByRole('button', { name: 'お気に入り登録' }),
  ).not.toBeInTheDocument()
})

test('ハートを押すとお気に入りを解除できる', async () => {
  const user = userEvent.setup()
  const fetchMock = vi.mocked(globalThis.fetch)

  fetchMock.mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({
      ...palette,
      favorited: true,
    }),
  })

  renderPaletteShowPage()

  const removeButton = await screen.findByRole('button', {
    name: 'お気に入り解除',
  })

  fetchMock.mockResolvedValueOnce({
    ok: true,
    status: 204,
  })

  await user.click(removeButton)

  expect(fetchMock).toHaveBeenCalledWith(
    `${apiUrl}/api/favorite`,
    expect.objectContaining({
      method: 'DELETE',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ palette_id: 42 }),
    }),
  )

  const registerButton = await screen.findByRole('button', {
    name: 'お気に入り登録',
  })

  expect(registerButton).toBeVisible()

  expect(
    screen.queryByRole('button', { name: 'お気に入り解除' }),
  ).not.toBeInTheDocument()
})

test('お気に入り登録で401が返ったらログイン画面へ移動する', async () => {
  const user = userEvent.setup()
  const router = renderPaletteShowPage()

  const registerButton = await screen.findByRole('button', {
    name: 'お気に入り登録',
  })

  const fetchMock = vi.mocked(globalThis.fetch)

  fetchMock.mockResolvedValueOnce({
    ok: false,
    status: 401,
  })

  await user.click(registerButton)

  expect(await screen.findByRole('heading', {
    name: 'ログイン',
  })).toBeVisible()

  expect(router.state.location.pathname).toBe('/login')

  expect(router.state.location.state).toEqual({
    returnTo: '/palettes/42?color_id=12',
    favoritePaletteId: 42,
  })
})

test('お気に入り解除で401が返ったら戻り先だけを渡してログイン画面へ移動する', async () => {
  const user = userEvent.setup()
  const fetchMock = mockFavoriteRequest(() => ({ ok: false, status: 401 }), true)
  const router = renderPaletteShowPage()

  const removeButton = await screen.findByRole('button', {
    name: 'お気に入り解除',
  })
  await user.click(removeButton)

  expect(await screen.findByRole('heading', { name: 'ログイン' })).toBeVisible()
  expect(fetchMock).toHaveBeenCalledWith(
    `${apiUrl}/api/favorite`,
    expect.objectContaining({
      method: 'DELETE',
      body: JSON.stringify({ palette_id: 42 }),
    }),
  )
  expect(router.state.location.pathname).toBe('/login')
  expect(router.state.location.state).toEqual({
    returnTo: '/palettes/42?color_id=12',
  })
})

test('解除後の再ログインで自動登録の指定がなければ、取得した状態を表示して変更しない', async () => {
  const favorite = vi.fn().mockResolvedValue({ ok: true, status: 204 })
  mockFavoriteRequest(favorite, true)
  renderPaletteShowPage()

  expect(await screen.findByRole('button', { name: 'お気に入り解除' })).toBeEnabled()
  expect(favorite).not.toHaveBeenCalled()
})

test('ログイン後に対象の配色を1回だけ自動でお気に入りに登録する', async () => {
  const fetchMock = mockFavoriteRequest(() => ({ ok: true, status: 204 }))
  const router = renderPaletteShowPage({
    pathname: '/palettes/42',
    search: '?color_id=12',
    state: { favoritePaletteId: 42 },
  })

  expect(await screen.findByRole('button', {
    name: 'お気に入り解除',
  })).toBeVisible()

  await waitFor(() => {
    expect(router.state.location.state?.favoritePaletteId).toBeUndefined()
  })
  expect(router.state.historyAction).toBe('REPLACE')
  expect(router.state.location.pathname).toBe('/palettes/42')
  expect(router.state.location.search).toBe('?color_id=12')
  expect(fetchMock).toHaveBeenCalledWith(
    `${apiUrl}/api/favorite`,
    expect.objectContaining({
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ palette_id: 42 }),
    }),
  )
  const favoriteCalls = fetchMock.mock.calls.filter(([url]) => url === `${apiUrl}/api/favorite`)
  expect(favoriteCalls).toHaveLength(1)
})

test.each([
  ['500応答', () => ({ ok: false, status: 500 })],
  ['通信エラー', () => { throw new Error('通信エラー') }],
])(
  '自動お気に入り登録が%sで失敗したらエラーを表示して未登録のままにする',
  async (_failure, favoriteResponse) => {
    const fetchMock = mockFavoriteRequest(favoriteResponse)
    const router = renderPaletteShowPage({
      pathname: '/palettes/42',
      search: '?color_id=12',
      state: { favoritePaletteId: 42 },
    })

    const alert = await screen.findByRole('alert')
    expect(alert).toBeVisible()
    expect(alert).toHaveTextContent('お気に入りに登録できませんでした。時間をおいて再度お試しください。')
    expect(fetchMock).toHaveBeenCalledWith(
      `${apiUrl}/api/favorite`,
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ palette_id: 42 }),
      }),
    )

    const registerButton = screen.getByRole('button', {
      name: 'お気に入り登録',
    })
    expect(registerButton).toBeVisible()
    expect(registerButton).toBeEnabled()
    await waitFor(() => {
      expect(router.state.location.state?.favoritePaletteId).toBeUndefined()
    })
    expect(router.state.historyAction).toBe('REPLACE')
    expect(router.state.location.pathname).toBe('/palettes/42')
    expect(router.state.location.search).toBe('?color_id=12')
    const favoriteCalls = fetchMock.mock.calls.filter(([url]) => url === `${apiUrl}/api/favorite`)
    expect(favoriteCalls).toHaveLength(1)
  },
)

test.each([
  [404, '対象の配色が見つかりませんでした。'],
  [500, 'お気に入りに登録できませんでした。時間をおいて再度お試しください。'],
])(
  'お気に入り登録で%sが返ったらエラーを表示して未登録のままにする',
  async (status, message) => {
    const user = userEvent.setup()
    renderPaletteShowPage()

    const registerButton = await screen.findByRole('button', {
      name: 'お気に入り登録',
    })

    const fetchMock = vi.mocked(globalThis.fetch)

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status,
    })

    await user.click(registerButton)

    const alert = await screen.findByRole('alert')

    expect(alert).toBeVisible()
    expect(alert).toHaveTextContent(message)

    const buttonAfterError = screen.getByRole('button', {
      name: 'お気に入り登録',
    })

    expect(buttonAfterError).toBeVisible()
    expect(buttonAfterError).toBeEnabled()
  },
)

test.each([
  [404, '対象の配色が見つかりませんでした。'],
  [500, 'お気に入りを解除できませんでした。時間をおいて再度お試しください。'],
])(
  'お気に入り解除で%sが返ったらエラーを表示して登録済みのままにする',
  async (status, message) => {
    const user = userEvent.setup()
    const fetchMock = vi.mocked(globalThis.fetch)

    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        ...palette,
        favorited: true,
      }),
    })

    renderPaletteShowPage()

    const removeButton = await screen.findByRole('button', {
      name: 'お気に入り解除',
    })

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status,
    })

    await user.click(removeButton)

    const alert = await screen.findByRole('alert')

    expect(alert).toBeVisible()
    expect(alert).toHaveTextContent(message)

    const buttonAfterError = screen.getByRole('button', {
      name: 'お気に入り解除',
    })

    expect(buttonAfterError).toBeVisible()
    expect(buttonAfterError).toBeEnabled()
  },
)

test.each([
  [false, 'お気に入り登録', 'お気に入りに登録できませんでした。時間をおいて再度お試しください。'],
  [true, 'お気に入り解除', 'お気に入りを解除できませんでした。時間をおいて再度お試しください。'],
])(
  'favoritedが%sのとき、%sの通信に失敗したらエラーを表示して元の状態を維持する',
  async (favorited, buttonName, message) => {
    const user = userEvent.setup()
    const fetchMock = vi.mocked(globalThis.fetch)

    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        ...palette,
        favorited,
      }),
    })

    renderPaletteShowPage()

    const button = await screen.findByRole('button', {
      name: buttonName,
    })

    fetchMock.mockRejectedValueOnce(new Error('通信エラー'))

    await user.click(button)

    const alert = await screen.findByRole('alert')

    expect(alert).toBeVisible()
    expect(alert).toHaveTextContent(message)

    const buttonAfterError = screen.getByRole('button', {
      name: buttonName,
    })

    expect(buttonAfterError).toBeVisible()
    expect(buttonAfterError).toBeEnabled()
  },
)

test('エラー通知が3秒後に消える', async () => {
  renderPaletteShowPage()

  const registerButton = await screen.findByRole('button', {
    name: 'お気に入り登録',
  })

  vi.useFakeTimers()

  try {
    const fetchMock = vi.mocked(globalThis.fetch)

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 500,
    })

    fireEvent.click(registerButton)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })

    expect(screen.getByRole('alert')).toBeVisible()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2999)
    })

    expect(screen.getByRole('alert')).toBeVisible()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1)
    })

    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  } finally {
    vi.useRealTimers()
  }
})

test('通信中はハートを無効化して連打を防止する', async () => {
  const user = userEvent.setup()
  renderPaletteShowPage()

  const registerButton = await screen.findByRole('button', {
    name: 'お気に入り登録',
  })

  const fetchMock = vi.mocked(globalThis.fetch)

  let resolveRequest

  const pendingRequest = new Promise((resolve) => {
    resolveRequest = resolve
  })

  fetchMock.mockClear()
  fetchMock.mockReturnValueOnce(pendingRequest)

  await user.click(registerButton)

  expect(registerButton).toBeDisabled()

  await user.click(registerButton)

  expect(fetchMock).toHaveBeenCalledTimes(1)

  await act(async () => {
    resolveRequest({
      ok: true,
      status: 204,
    })
  })

  expect(
    screen.getByRole('button', {
      name: 'お気に入り解除',
    }),
  ).toBeEnabled()
})
