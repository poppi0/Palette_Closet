import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, expect, test, vi } from 'vitest'
import { AppRoutes } from '../AppRoutes'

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
  vi.restoreAllMocks()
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
