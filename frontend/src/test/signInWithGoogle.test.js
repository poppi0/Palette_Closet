import { afterEach, expect, test, vi } from 'vitest'
import { signInWithGoogle } from '../login/signInWithGoogle'

afterEach(() => {
  vi.restoreAllMocks()
})

test('GoogleのIDトークンをRailsのログインAPIに送る', async () => {
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ id: 1, name: 'そら' }),
  })

  await signInWithGoogle('test-id-token')

  expect(fetchMock).toHaveBeenCalledTimes(1)
  const [url, options] = fetchMock.mock.calls[0]
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000'
  const expectedUrl = `${apiUrl}/api/auth/google`
  expect(String(url)).toBe(expectedUrl)
  expect(options.method).toBe('POST')
  expect(options.credentials).toBe('include')
  expect(new Headers(options.headers).get('Content-Type')).toBe('application/json')
  expect(JSON.parse(options.body)).toEqual({ id_token: 'test-id-token' })
})

test('初回登録ではGoogleのIDトークンと名前をRailsに送る', async () => {
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ id: 1, name: 'そら' }),
  })

  await signInWithGoogle('test-id-token', 'そら')

  const [, options] = fetchMock.mock.calls[0]
  expect(JSON.parse(options.body)).toEqual({
    id_token: 'test-id-token',
    name: 'そら',
  })
})

test('Railsが422を返したら、エラーコードをerror.codeに入れて投げる', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: false,
    status: 422,
    json: async () => ({ code: 'name_required' }),
  })

  await expect(signInWithGoogle('test-id-token', '')).rejects.toMatchObject({
    status: 422,
    code: 'name_required',
  })
})
