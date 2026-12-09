import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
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
