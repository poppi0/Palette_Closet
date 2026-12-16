import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { PalettesPage } from '../palettes/PalettesPage'

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000'

const palettes = [
  {
    id: 42,
    favorited: false,
    base_color: { name: 'ライトオレンジ', hex_code: '#E4C6A6' },
    base_ratio: 55,
    sub_color: { name: 'ライトオレンジ', hex_code: '#E6CD8C' },
    sub_ratio: 30,
    accent_color: { name: 'ダルオレンジ', hex_code: '#8E775D' },
    accent_ratio: 15,
  },
  {
    id: 7,
    favorited: true,
    base_color: { name: 'ライトオレンジ', hex_code: '#E1B985' },
    base_ratio: 60,
    sub_color: { name: 'ブライトイエロー', hex_code: '#FDD23E' },
    sub_ratio: 30,
    accent_color: { name: 'ダルグリーン', hex_code: '#00A08D' },
    accent_ratio: 10,
  },
]

const unregisteredPalettes = palettes.map((palette) => ({
  ...palette,
  favorited: false,
}))

beforeEach(() => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => palettes,
  })
})

afterEach(() => {
  vi.restoreAllMocks()
})

function mockFavoriteRequest(favoriteResponse, results = palettes) {
  return vi.mocked(globalThis.fetch).mockImplementation(async (url) => {
    if (url === `${apiUrl}/api/session`) {
      return { ok: true, status: 200 }
    }
    if (url === `${apiUrl}/api/palettes?color_id=12`) {
      return { ok: true, status: 200, json: async () => results }
    }
    if (url === `${apiUrl}/api/favorite`) {
      return favoriteResponse()
    }

    throw new Error(`想定外の通信先です ${url}`)
  })
}

function renderPalettesPage(initialEntry = '/palettes?color_id=12') {
  const router = createMemoryRouter(
    [
      { path: '/palettes', element: <PalettesPage /> },
      { path: '/palettes/:id', element: <h1>配色詳細</h1> },
      { path: '/login', element: <h1>ログイン</h1> },
    ],
    { initialEntries: [initialEntry] },
  )

  render(<RouterProvider router={router} />)
  return router
}

test('URLの色IDで取得し、届いた順に配色の3色と比率を表示する', async () => {
  renderPalettesPage()

  const list = await screen.findByRole('list', { name: '配色一覧' })
  const links = await within(list).findAllByRole('link')

  const fetchMock = vi.mocked(globalThis.fetch)
  expect(fetchMock).toHaveBeenCalledWith(
    `${apiUrl}/api/palettes?color_id=12`,
    expect.objectContaining({ credentials: 'include' }),
  )

  expect(links.map((link) => link.getAttribute('href')))
    .toEqual([
      '/palettes/42?color_id=12',
      '/palettes/7?color_id=12',
    ])

  const firstCard = within(links[0])

  const base = within(firstCard.getByRole('group', { name: 'Base' }))
  expect(base.getByText('ライトオレンジ')).toBeVisible()
  expect(base.getByText('55%')).toBeVisible()

  const sub = within(firstCard.getByRole('group', { name: 'Sub' }))
  expect(sub.getByText('ライトオレンジ')).toBeVisible()
  expect(sub.getByText('30%')).toBeVisible()

  const accent = within(firstCard.getByRole('group', { name: 'Accent' }))
  expect(accent.getByText('ダルオレンジ')).toBeVisible()
  expect(accent.getByText('15%')).toBeVisible()
})

test('配色を選ぶと、その配色IDの詳細へ移動する', async () => {
  const user = userEvent.setup()
  const router = renderPalettesPage()

  const list = await screen.findByRole('list', { name: '配色一覧' })
  const [firstLink] = await within(list).findAllByRole('link')

  await user.click(firstLink)

  expect(router.state.location.pathname).toBe('/palettes/42')
  expect(router.state.location.search).toBe('?color_id=12')
})

test('配色を取得している間は読み込み中と表示する', () => {
  vi.mocked(globalThis.fetch).mockReturnValue(new Promise(() => {}))

  renderPalettesPage()

  expect(screen.getByText('読み込み中…')).toBeVisible()
})

test('取得した配色が0件なら候補なしと表示する', async () => {
  vi.mocked(globalThis.fetch).mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => [],
  })

  renderPalettesPage()

  expect(await screen.findByText('該当する配色がありません。')).toBeVisible()
})

test.each([400, 404])('APIが%sを返したら色IDのエラーを案内する', async (status) => {
  vi.mocked(globalThis.fetch).mockResolvedValue({
    ok: false,
    status,
    json: async () => ({}),
  })

  renderPalettesPage()

  expect(await screen.findByText('色を選び直してください。')).toBeVisible()
})

test('通信に失敗したら取得エラーを案内する', async () => {
  vi.mocked(globalThis.fetch).mockRejectedValue(new Error('通信エラー'))

  renderPalettesPage()

  expect(await screen.findByText('配色を取得できませんでした。')).toBeVisible()
})

test('お気に入りの登録状態に応じてハートを表示する', async () => {
  renderPalettesPage()

  const list = await screen.findByRole('list', { name: '配色一覧' })
  const cards = within(list).getAllByRole('listitem')

  const registerButton = within(cards[0]).getByRole('button', {
    name: 'お気に入り登録',
  })
  const removeButton = within(cards[1]).getByRole('button', {
    name: 'お気に入り解除',
  })

  expect(registerButton).toBeVisible()
  expect(removeButton).toBeVisible()
})

test('ハートを押すとお気に入りに登録できる', async () => {
  const user = userEvent.setup()
  const router = renderPalettesPage()

  const list = await screen.findByRole('list', { name: '配色一覧' })
  const cards = within(list).getAllByRole('listitem')

  const registerButton = within(cards[0]).getByRole('button', {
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

  const removeButton = await within(cards[0]).findByRole('button', {
    name: 'お気に入り解除',
  })

  expect(removeButton).toBeVisible()
  expect(router.state.location.pathname).toBe('/palettes')
  expect(router.state.location.search).toBe('?color_id=12')
})

test('ハートを押すとお気に入りを解除できる', async () => {
  const user = userEvent.setup()
  const router = renderPalettesPage()

  const list = await screen.findByRole('list', { name: '配色一覧' })
  const cards = within(list).getAllByRole('listitem')

  const removeButton = within(cards[1]).getByRole('button', {
    name: 'お気に入り解除',
  })

  const fetchMock = vi.mocked(globalThis.fetch)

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
      body: JSON.stringify({ palette_id: 7 }),
    }),
  )

  const registerButton = await within(cards[1]).findByRole('button', {
    name: 'お気に入り登録',
  })

  expect(registerButton).toBeVisible()
  expect(router.state.location.pathname).toBe('/palettes')
  expect(router.state.location.search).toBe('?color_id=12')
})

test('お気に入り登録で401が返ったらログイン画面へ移動する', async () => {
  const user = userEvent.setup()
  const router = renderPalettesPage()

  const list = await screen.findByRole('list', { name: '配色一覧' })
  const cards = within(list).getAllByRole('listitem')

  const registerButton = within(cards[0]).getByRole('button', {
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
    returnTo: '/palettes?color_id=12',
    favoritePaletteId: 42,
  })
})

test('お気に入り解除で401が返ったら戻り先だけを渡してログイン画面へ移動する', async () => {
  const user = userEvent.setup()
  const fetchMock = mockFavoriteRequest(() => ({ ok: false, status: 401 }))
  const router = renderPalettesPage()

  const list = await screen.findByRole('list', { name: '配色一覧' })
  const cards = within(list).getAllByRole('listitem')
  const card = within(cards[1])
  const removeButton = await card.findByRole('button', {
    name: 'お気に入り解除',
  })
  await user.click(removeButton)

  expect(await screen.findByRole('heading', { name: 'ログイン' })).toBeVisible()
  expect(fetchMock).toHaveBeenCalledWith(
    `${apiUrl}/api/favorite`,
    expect.objectContaining({
      method: 'DELETE',
      body: JSON.stringify({ palette_id: 7 }),
    }),
  )
  expect(router.state.location.pathname).toBe('/login')
  expect(router.state.location.state).toEqual({
    returnTo: '/palettes?color_id=12',
  })
})

test('解除後の再ログインで自動登録の指定がなければ、取得した状態を表示して変更しない', async () => {
  const favorite = vi.fn().mockResolvedValue({ ok: true, status: 204 })
  mockFavoriteRequest(favorite)
  renderPalettesPage()

  expect(await screen.findByRole('button', { name: 'お気に入り解除' })).toBeEnabled()
  expect(favorite).not.toHaveBeenCalled()
})

test('ログイン後に対象の配色を1回だけ自動でお気に入りに登録する', async () => {
  const fetchMock = mockFavoriteRequest(() => ({ ok: true, status: 204 }), unregisteredPalettes)
  const router = renderPalettesPage({
    pathname: '/palettes',
    search: '?color_id=12',
    state: { favoritePaletteId: 7 },
  })

  const list = await screen.findByRole('list', { name: '配色一覧' })
  const cards = within(list).getAllByRole('listitem')
  expect(await within(cards[1]).findByRole('button', {
    name: 'お気に入り解除',
  })).toBeVisible()
  expect(within(cards[0]).getByRole('button', {
    name: 'お気に入り登録',
  })).toBeVisible()
  expect(within(cards[0]).queryByRole('button', {
    name: 'お気に入り解除',
  })).not.toBeInTheDocument()

  await waitFor(() => {
    expect(router.state.location.state?.favoritePaletteId).toBeUndefined()
  })
  expect(router.state.historyAction).toBe('REPLACE')
  expect(router.state.location.pathname).toBe('/palettes')
  expect(router.state.location.search).toBe('?color_id=12')
  expect(fetchMock).toHaveBeenCalledWith(
    `${apiUrl}/api/favorite`,
    expect.objectContaining({
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ palette_id: 7 }),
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
    const fetchMock = mockFavoriteRequest(favoriteResponse, unregisteredPalettes)
    const router = renderPalettesPage({
      pathname: '/palettes',
      search: '?color_id=12',
      state: { favoritePaletteId: 7 },
    })

    const alert = await screen.findByRole('alert')
    expect(alert).toBeVisible()
    expect(alert).toHaveTextContent('お気に入りに登録できませんでした。時間をおいて再度お試しください。')
    expect(fetchMock).toHaveBeenCalledWith(
      `${apiUrl}/api/favorite`,
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ palette_id: 7 }),
      }),
    )

    const list = await screen.findByRole('list', { name: '配色一覧' })
    const cards = within(list).getAllByRole('listitem')
    const card = within(cards[1])
    const registerButton = card.getByRole('button', {
      name: 'お気に入り登録',
    })
    expect(registerButton).toBeVisible()
    expect(registerButton).toBeEnabled()
    await waitFor(() => {
      expect(router.state.location.state?.favoritePaletteId).toBeUndefined()
    })
    expect(router.state.historyAction).toBe('REPLACE')
    expect(router.state.location.pathname).toBe('/palettes')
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
    renderPalettesPage()

    const list = await screen.findByRole('list', { name: '配色一覧' })
    const cards = within(list).getAllByRole('listitem')

    const registerButton = within(cards[0]).getByRole('button', {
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

    expect(
      within(cards[0]).getByRole('button', {
        name: 'お気に入り登録',
      }),
    ).toBeVisible()
  },
)

test.each([
  [404, '対象の配色が見つかりませんでした。'],
  [500, 'お気に入りを解除できませんでした。時間をおいて再度お試しください。'],
])(
  'お気に入り解除で%sが返ったらエラーを表示して登録済みのままにする',
  async (status, message) => {
    const user = userEvent.setup()
    renderPalettesPage()

    const list = await screen.findByRole('list', { name: '配色一覧' })
    const cards = within(list).getAllByRole('listitem')

    const removeButton = within(cards[1]).getByRole('button', {
      name: 'お気に入り解除',
    })

    const fetchMock = vi.mocked(globalThis.fetch)

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status,
    })

    await user.click(removeButton)

    const alert = await screen.findByRole('alert')

    expect(alert).toBeVisible()
    expect(alert).toHaveTextContent(message)

    expect(
      within(cards[1]).getByRole('button', {
        name: 'お気に入り解除',
      }),
    ).toBeVisible()
  },
)

test.each([
  ['お気に入り登録', 0, 'お気に入りに登録できませんでした。時間をおいて再度お試しください。'],
  ['お気に入り解除', 1, 'お気に入りを解除できませんでした。時間をおいて再度お試しください。'],
])(
  '%sの通信に失敗したらエラーを表示して元の状態を維持する',
  async (buttonName, index, message) => {
    const user = userEvent.setup()
    renderPalettesPage()

    const list = await screen.findByRole('list', { name: '配色一覧' })
    const cards = within(list).getAllByRole('listitem')

    const button = within(cards[index]).getByRole('button', {
      name: buttonName,
    })

    const fetchMock = vi.mocked(globalThis.fetch)

    fetchMock.mockRejectedValueOnce(new Error('通信エラー'))

    await user.click(button)

    const alert = await screen.findByRole('alert')

    expect(alert).toBeVisible()
    expect(alert).toHaveTextContent(message)

    expect(
      within(cards[index]).getByRole('button', {
        name: buttonName,
      }),
    ).toBeVisible()
  },
)

test('エラー通知が3秒後に消える', async () => {
  renderPalettesPage()

  const list = await screen.findByRole('list', { name: '配色一覧' })
  const cards = within(list).getAllByRole('listitem')

  const registerButton = within(cards[0]).getByRole('button', {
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

test('通信中は押したハートだけ無効化して連打を防止する', async () => {
  const user = userEvent.setup()
  renderPalettesPage()

  const list = await screen.findByRole('list', { name: '配色一覧' })
  const cards = within(list).getAllByRole('listitem')

  const registerButton = within(cards[0]).getByRole('button', {
    name: 'お気に入り登録',
  })

  const removeButton = within(cards[1]).getByRole('button', {
    name: 'お気に入り解除',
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
  expect(removeButton).toBeEnabled()

  await user.click(registerButton)

  expect(fetchMock).toHaveBeenCalledTimes(1)

  fetchMock.mockResolvedValueOnce({
    ok: true,
    status: 204,
  })

  await user.click(removeButton)

  expect(fetchMock).toHaveBeenCalledTimes(2)

  expect(fetchMock).toHaveBeenNthCalledWith(
    2,
    `${apiUrl}/api/favorite`,
    expect.objectContaining({
      method: 'DELETE',
      body: JSON.stringify({ palette_id: 7 }),
    }),
  )

  await act(async () => {
    resolveRequest({
      ok: true,
      status: 204,
    })
  })

  expect(
    within(cards[0]).getByRole('button', {
      name: 'お気に入り解除',
    }),
  ).toBeEnabled()
})
