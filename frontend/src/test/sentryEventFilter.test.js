import { expect, test } from 'vitest'
import { sentryEventFilter } from '../sentryEventFilter'

const appFilename = `${window.location.origin}/assets/index-abc.js`

test('自サイトのエラーは必要な情報だけを残す', () => {
  const event = {
    event_id: 'test-event',
    timestamp: 1234567890,
    user: { email: 'test@example.com' },
    request: { url: 'https://example.com/?token=secret' },
    breadcrumbs: [{ message: 'ログインボタンをクリック' }],
    exception: {
      values: [{
        type: 'TypeError',
        value: '個人情報を含むエラーメッセージ',
        stacktrace: {
          frames: [{
            filename: `${appFilename}?token=secret`,
            lineno: 10,
            colno: 5,
          }],
        },
      }],
    },
  }

  expect(sentryEventFilter(event)).toEqual({
    event_id: 'test-event',
    timestamp: 1234567890,
    platform: 'javascript',
    environment: 'production',
    level: 'error',
    exception: {
      values: [{
        type: 'TypeError',
        value: 'Reactでエラーが発生しました',
        stacktrace: {
          frames: [{
            filename: appFilename,
            lineno: 10,
            colno: 5,
            in_app: true,
          }],
        },
      }],
    },
    tags: { screen: 'トップ' },
  })
})

test('外部スクリプトで発生したエラーは送信しない', () => {
  const event = {
    exception: {
      values: [{
        stacktrace: {
          frames: [
            { filename: appFilename },
            { filename: 'https://example.com/assets/external.js' },
          ],
        },
      }],
    },
  }

  expect(sentryEventFilter(event)).toBeNull()
})

test('発生元が不明なエラーは送信しない', () => {
  const event = {
    exception: {
      values: [{
        stacktrace: {
          frames: [
            { filename: appFilename },
            {},
          ],
        },
      }],
    },
  }

  expect(sentryEventFilter(event)).toBeNull()
})
