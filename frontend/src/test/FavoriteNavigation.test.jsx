import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, expect, test, vi } from 'vitest'
import { AppRoutes } from '../AppRoutes'
import { signInWithGoogle } from '../login/signInWithGoogle'

vi.mock('../login/signInWithGoogle', () => ({
  signInWithGoogle: vi.fn(),
}))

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

afterEach(() => {
  signInWithGoogle.mockReset()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function mockFavoriteRequest(pendingRequest, favorited = false) {
  const favorite = vi.fn(() => pendingRequest)
  const currentPalette = { ...palette, favorited }

  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    if (url === `${apiUrl}/api/session`) {
      return { ok: true, status: 200 }
    }

    if (url === `${apiUrl}/api/palettes?color_id=12`) {
      return { ok: true, status: 200, json: async () => [currentPalette] }
    }

    if (url === `${apiUrl}/api/palettes/42`) {
      return { ok: true, status: 200, json: async () => currentPalette }
    }

    if (url === `${apiUrl}/api/favorite`) {
      return favorite()
    }

    throw new Error(`想定外の通信先です ${url}`)
  })

  return favorite
}

function renderApp(initialPath) {
  const router = createMemoryRouter(
    [{ path: '*', element: <AppRoutes /> }],
    { initialEntries: [initialPath] },
  )

  render(<RouterProvider router={router} />)
  return router
}

async function loginAsAnotherUser(router, returnTo) {
  const initialize = vi.fn()

  vi.stubGlobal('google', {
    accounts: { id: { initialize, renderButton: vi.fn() } },
  })

  signInWithGoogle.mockResolvedValueOnce({
    id: 2,
    name: 'ひなた',
  })

  await act(async () => {
    await router.navigate('/login', {
      state: { returnTo },
    })
  })

  expect(screen.getByRole('heading', {
    name: 'ログイン',
  })).toBeVisible()

  const [options] = initialize.mock.calls[0]

  await act(async () => {
    await options.callback({ credential: 'another-user-token' })
  })
}

test.each([
  ['401', 401],
  ['500', 500],
  ['通信エラー', null],
])('一覧から詳細へ移動した後に%sが発生しても、詳細に留まり通知を表示しない', async (_, status) => {
  const user = userEvent.setup()

  let resolveRequest
  let rejectRequest

  const pendingRequest = new Promise((resolve, reject) => {
    resolveRequest = resolve
    rejectRequest = reject
  })

  const favorite = mockFavoriteRequest(pendingRequest)
  const router = renderApp('/palettes?color_id=12')

  const registerButton = await screen.findByRole('button', {
    name: 'お気に入り登録',
  })

  await user.click(registerButton)
  expect(favorite).toHaveBeenCalledTimes(1)

  const detailLink = screen.getByRole('link', {
    name: /PALETTE 01/,
  })

  await user.click(detailLink)

  expect(await screen.findByRole('heading', {
    name: '配色詳細',
  })).toBeVisible()

  await act(async () => {
    if (status === null) {
      rejectRequest(new Error('通信エラー'))
    } else {
      resolveRequest({ ok: false, status })
    }
  })

  expect(router.state.location.pathname).toBe('/palettes/42')
  expect(router.state.location.search).toBe('?color_id=12')
  expect(screen.getByRole('heading', {
    name: '配色詳細',
  })).toBeVisible()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test.each([
  ['401', 401],
  ['500', 500],
  ['通信エラー', null],
])('詳細から一覧へ移動した後に%sが発生しても、一覧に留まり通知を表示しない', async (_, status) => {
  const user = userEvent.setup()

  let resolveRequest
  let rejectRequest

  const pendingRequest = new Promise((resolve, reject) => {
    resolveRequest = resolve
    rejectRequest = reject
  })

  const favorite = mockFavoriteRequest(pendingRequest)
  const router = renderApp('/palettes/42?color_id=12')

  const registerButton = await screen.findByRole('button', {
    name: 'お気に入り登録',
  })

  await user.click(registerButton)
  expect(favorite).toHaveBeenCalledTimes(1)

  const backLink = screen.getByRole('link', {
    name: '一覧に戻る',
  })

  await user.click(backLink)

  expect(await screen.findByRole('heading', {
    name: '配色一覧',
  })).toBeVisible()

  await act(async () => {
    if (status === null) {
      rejectRequest(new Error('通信エラー'))
    } else {
      resolveRequest({ ok: false, status })
    }
  })

  expect(router.state.location.pathname).toBe('/palettes')
  expect(router.state.location.search).toBe('?color_id=12')
  expect(screen.getByRole('heading', {
    name: '配色一覧',
  })).toBeVisible()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
})

test.each([
  [false, 'お気に入り登録', 'お気に入り解除'],
  [true, 'お気に入り解除', 'お気に入り登録'],
])('一覧でfavoritedが%sの配色を操作し、詳細へ移動した後に通信が成功するとハートが切り替わる', async (favorited, beforeName, afterName) => {
  const user = userEvent.setup()

  let resolveRequest

  const pendingRequest = new Promise((resolve) => {
    resolveRequest = resolve
  })

  const favorite = mockFavoriteRequest(pendingRequest, favorited)
  const router = renderApp('/palettes?color_id=12')

  const favoriteButton = await screen.findByRole('button', {
    name: beforeName,
  })

  await user.click(favoriteButton)
  expect(favorite).toHaveBeenCalledTimes(1)

  const detailLink = screen.getByRole('link', {
    name: /PALETTE 01/,
  })

  await user.click(detailLink)

  expect(await screen.findByRole('heading', {
    name: '配色詳細',
  })).toBeVisible()

  expect(await screen.findByRole('button', {
    name: beforeName,
  })).toBeVisible()

  await act(async () => {
    resolveRequest({ ok: true, status: 204 })
  })

  expect(await screen.findByRole('button', {
    name: afterName,
  })).toBeVisible()

  expect(screen.queryByRole('button', {
    name: beforeName,
  })).not.toBeInTheDocument()

  expect(router.state.location.pathname).toBe('/palettes/42')
  expect(router.state.location.search).toBe('?color_id=12')
  expect(favorite).toHaveBeenCalledTimes(1)
})

test.each([
  [false, 'お気に入り登録', 'お気に入り解除'],
  [true, 'お気に入り解除', 'お気に入り登録'],
])('詳細でfavoritedが%sの配色を操作し、一覧へ移動した後に通信が成功するとハートが切り替わる', async (favorited, beforeName, afterName) => {
  const user = userEvent.setup()

  let resolveRequest

  const pendingRequest = new Promise((resolve) => {
    resolveRequest = resolve
  })

  const favorite = mockFavoriteRequest(pendingRequest, favorited)
  const router = renderApp('/palettes/42?color_id=12')

  const favoriteButton = await screen.findByRole('button', {
    name: beforeName,
  })

  await user.click(favoriteButton)
  expect(favorite).toHaveBeenCalledTimes(1)

  const backLink = screen.getByRole('link', {
    name: '一覧に戻る',
  })

  await user.click(backLink)

  expect(await screen.findByRole('heading', {
    name: '配色一覧',
  })).toBeVisible()

  expect(await screen.findByRole('button', {
    name: beforeName,
  })).toBeVisible()

  await act(async () => {
    resolveRequest({ ok: true, status: 204 })
  })

  expect(await screen.findByRole('button', {
    name: afterName,
  })).toBeVisible()

  expect(screen.queryByRole('button', {
    name: beforeName,
  })).not.toBeInTheDocument()

  expect(router.state.location.pathname).toBe('/palettes')
  expect(router.state.location.search).toBe('?color_id=12')
  expect(favorite).toHaveBeenCalledTimes(1)
})

test('別ユーザーでログインすると、以前のユーザーのお気に入り状態が残らない', async () => {
  const user = userEvent.setup()
  const returnTo = '/palettes?color_id=12'

  const favorite = mockFavoriteRequest(
    Promise.resolve({ ok: true, status: 204 }),
  )
  const router = renderApp(returnTo)

  const registerButton = await screen.findByRole('button', {
    name: 'お気に入り登録',
  })

  await user.click(registerButton)

  expect(await screen.findByRole('button', {
    name: 'お気に入り解除',
  })).toBeVisible()

  await loginAsAnotherUser(router, returnTo)

  expect(await screen.findByRole('button', {
    name: 'お気に入り登録',
  })).toBeEnabled()

  expect(screen.queryByRole('button', {
    name: 'お気に入り解除',
  })).not.toBeInTheDocument()

  expect(router.state.location.pathname).toBe('/palettes')
  expect(router.state.location.search).toBe('?color_id=12')
  expect(favorite).toHaveBeenCalledTimes(1)
})

test('別ユーザーでログインした後に以前の登録が成功しても、お気に入り状態が変わらない', async () => {
  const user = userEvent.setup()
  const returnTo = '/palettes/42?color_id=12'

  let resolveRequest

  const pendingRequest = new Promise((resolve) => {
    resolveRequest = resolve
  })

  const favorite = mockFavoriteRequest(pendingRequest)
  const router = renderApp(returnTo)

  const registerButton = await screen.findByRole('button', {
    name: 'お気に入り登録',
  })

  await user.click(registerButton)

  expect(favorite).toHaveBeenCalledTimes(1)
  expect(registerButton).toBeDisabled()

  await loginAsAnotherUser(router, returnTo)

  expect(await screen.findByRole('button', {
    name: 'お気に入り登録',
  })).toBeEnabled()

  await act(async () => {
    resolveRequest({ ok: true, status: 204 })
  })

  expect(screen.getByRole('button', {
    name: 'お気に入り登録',
  })).toBeEnabled()

  expect(screen.queryByRole('button', {
    name: 'お気に入り解除',
  })).not.toBeInTheDocument()

  expect(router.state.location.pathname).toBe('/palettes/42')
  expect(router.state.location.search).toBe('?color_id=12')
  expect(favorite).toHaveBeenCalledTimes(1)
})

test.each([
  ['一覧', false, 'お気に入り登録', 'お気に入り解除'],
  ['一覧', true, 'お気に入り解除', 'お気に入り登録'],
  ['詳細', false, 'お気に入り登録', 'お気に入り解除'],
  ['詳細', true, 'お気に入り解除', 'お気に入り登録'],
])('%sでfavoritedが%sの配色を操作し、更新成功後に移動先の古い取得結果が届いてもハートが戻らない', async (from, favorited, beforeName, afterName) => {
  const user = userEvent.setup()
  const fromList = from === '一覧'
  const listPath = '/palettes?color_id=12'
  const detailPath = '/palettes/42?color_id=12'
  const oldPalette = { ...palette, favorited }
  const update = Promise.withResolvers()
  const load = Promise.withResolvers()
  const favorite = vi.fn(() => update.promise)
  const loadDestination = vi.fn(() => load.promise)

  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
    if (url === `${apiUrl}/api/session`) {
      return { ok: true, status: 200 }
    }
    if (url === `${apiUrl}/api/favorite`) {
      return favorite()
    }
    if (url === `${apiUrl}/api/palettes?color_id=12`) {
      if (!fromList) return loadDestination()
      return { ok: true, status: 200, json: async () => [{ ...oldPalette }] }
    }
    if (url === `${apiUrl}/api/palettes/42`) {
      if (fromList) return loadDestination()
      return { ok: true, status: 200, json: async () => ({ ...oldPalette }) }
    }
    throw new Error(`想定外の通信先です ${url}`)
  })

  const router = renderApp(fromList ? listPath : detailPath)
  await user.click(await screen.findByRole('button', { name: beforeName }))
  expect(favorite).toHaveBeenCalledTimes(1)

  await user.click(screen.getByRole('link', {
    name: fromList ? /PALETTE 01/ : '一覧に戻る',
  }))
  expect(loadDestination).toHaveBeenCalledTimes(1)

  await act(async () => {
    update.resolve({ ok: true, status: 204 })
  })

  await act(async () => {
    load.resolve({
      ok: true,
      status: 200,
      json: async () => fromList ? oldPalette : [oldPalette],
    })
  })

  expect(await screen.findByRole('button', { name: afterName })).toBeEnabled()
  expect(screen.queryByRole('button', { name: beforeName })).not.toBeInTheDocument()
  const { pathname, search } = router.state.location
  expect(pathname + search).toBe(fromList ? detailPath : listPath)
  expect(favorite).toHaveBeenCalledTimes(1)
})

test.each([
  ['一覧', false, 'お気に入り登録', 204, 'お気に入り解除'],
  ['一覧', true, 'お気に入り解除', 500, 'お気に入り解除'],
  ['詳細', false, 'お気に入り登録', 500, 'お気に入り登録'],
  ['詳細', true, 'お気に入り解除', 204, 'お気に入り登録'],
])('%sでfavoritedが%sの配色を操作すると、移動先の「%s」は通信中は押せず、%sの応答後に再操作できる', async (from, favorited, beforeName, status, afterName) => {
  const user = userEvent.setup()
  const fromList = from === '一覧'
  const update = Promise.withResolvers()
  const favorite = mockFavoriteRequest(update.promise, favorited)

  renderApp(fromList ? '/palettes?color_id=12' : '/palettes/42?color_id=12')

  await user.click(await screen.findByRole('button', { name: beforeName }))
  expect(favorite).toHaveBeenCalledTimes(1)

  await user.click(screen.getByRole('link', {
    name: fromList ? /PALETTE 01/ : '一覧に戻る',
  }))

  expect(await screen.findByRole('heading', {
    name: fromList ? '配色詳細' : '配色一覧',
  })).toBeVisible()

  const button = await screen.findByRole('button', { name: beforeName })
  await user.click(button)
  expect(favorite).toHaveBeenCalledTimes(1)
  expect(button).toBeDisabled()

  await act(async () => {
    update.resolve({ ok: status === 204, status })
  })

  const buttonAfterResponse = await screen.findByRole('button', { name: afterName })
  expect(buttonAfterResponse).toBeEnabled()
  expect(favorite).toHaveBeenCalledTimes(1)

  await user.click(buttonAfterResponse)
  expect(favorite).toHaveBeenCalledTimes(2)

  const favoriteRequests = vi.mocked(globalThis.fetch).mock.calls.filter(
    ([url]) => url === `${apiUrl}/api/favorite`,
  )
  const expectedMethod = afterName === 'お気に入り登録' ? 'POST' : 'DELETE'
  expect(favoriteRequests[1][1].method).toBe(expectedMethod)
})

test.each([
  ['ログイン', false],
  ['初回登録', true],
])('配色詳細でハートを押し、%s完了後に一度戻ると検索条件付きの一覧が表示される', async (_, needsRegistration) => {
  const user = userEvent.setup()
  const listPath = '/palettes?color_id=12'
  const detailPath = '/palettes/42?color_id=12'
  const initialize = vi.fn()
  vi.stubGlobal('google', {
    accounts: { id: { initialize, renderButton: vi.fn() } },
  })

  if (needsRegistration) {
    signInWithGoogle.mockResolvedValueOnce({ registration_required: true })
  }
  signInWithGoogle.mockResolvedValueOnce({ id: 1, name: 'そら' })

  const favorite = mockFavoriteRequest(Promise.resolve({ ok: false, status: 401 }))
  const router = renderApp(listPath)

  await user.click(await screen.findByRole('link', { name: /PALETTE 01/ }))
  await user.click(await screen.findByRole('button', { name: 'お気に入り登録' }))
  expect(await screen.findByRole('heading', { name: 'ログイン' })).toBeVisible()

  const [options] = initialize.mock.calls[0]
  await act(async () => {
    await options.callback({ credential: 'test-id-token' })
  })

  if (needsRegistration) {
    await user.type(await screen.findByRole('textbox', { name: '名前' }), 'そら')
    await user.click(screen.getByRole('button', { name: '登録' }))
  }

  expect(await screen.findByRole('heading', { name: '配色詳細' })).toBeVisible()
  expect(await screen.findByRole('button', { name: 'お気に入り登録' })).toBeEnabled()
  expect(router.state.location.pathname + router.state.location.search).toBe(detailPath)
  expect(favorite).toHaveBeenCalledTimes(1)

  await act(async () => {
    await router.navigate(-1)
  })

  expect(router.state.location.pathname + router.state.location.search).toBe(listPath)
  expect(await screen.findByRole('heading', { name: '配色一覧' })).toBeVisible()
  expect(await screen.findByRole('link', { name: /PALETTE 01/ })).toBeVisible()
  expect(favorite).toHaveBeenCalledTimes(1)
})

test('初回登録とログインを続けてキャンセルすると、再送せず元の配色詳細に戻れる', async () => {
  const user = userEvent.setup()
  const listPath = '/palettes?color_id=12'
  const detailPath = '/palettes/42?color_id=12'
  const initialize = vi.fn()
  vi.stubGlobal('google', {
    accounts: { id: { initialize, renderButton: vi.fn() } },
  })
  signInWithGoogle.mockResolvedValueOnce({ registration_required: true })

  const favorite = mockFavoriteRequest(Promise.resolve({ ok: false, status: 401 }))
  const router = renderApp(listPath)

  await user.click(await screen.findByRole('link', { name: /PALETTE 01/ }))
  await user.click(await screen.findByRole('button', { name: 'お気に入り登録' }))
  expect(await screen.findByRole('heading', { name: 'ログイン' })).toBeVisible()
  expect(favorite).toHaveBeenCalledTimes(1)

  const [options] = initialize.mock.calls[0]
  await act(async () => {
    await options.callback({ credential: 'test-id-token' })
  })

  expect(await screen.findByRole('heading', { name: '初回登録' })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'キャンセル' }))

  expect(await screen.findByRole('heading', { name: 'ログイン' })).toBeVisible()
  expect(router.state.location.state).toEqual({ returnTo: detailPath })
  await user.click(screen.getByRole('button', { name: 'キャンセル' }))

  expect(await screen.findByRole('heading', { name: '配色詳細' })).toBeVisible()
  expect(await screen.findByRole('button', { name: 'お気に入り登録' })).toBeEnabled()
  expect(router.state.location.pathname + router.state.location.search).toBe(detailPath)
  expect(signInWithGoogle).toHaveBeenCalledTimes(1)
  expect(favorite).toHaveBeenCalledTimes(1)

  await act(async () => {
    await router.navigate(-1)
  })

  expect(router.state.location.pathname + router.state.location.search).toBe(listPath)
  expect(await screen.findByRole('link', { name: /PALETTE 01/ })).toBeVisible()
  expect(favorite).toHaveBeenCalledTimes(1)
})
