import { readdirSync } from 'node:fs'
import { env } from 'node:process'
import { sentryVitePlugin } from '@sentry/bundler-plugins/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// 公開フォルダにソースマップが残っていないか確認
const checkSourceMaps = {
  name: 'check-source-maps',
  writeBundle({ dir }) {
    const files = readdirSync(dir, { recursive: true })

    if (files.some((file) => file.endsWith('.map'))) {
      throw new Error('ソースマップが残っているため公開を停止します')
    }
  },
}

// Renderの本番ビルド時だけSentryを設定
function getSentryPlugins(command) {
  const isProductionHost =
    env.RENDER_EXTERNAL_HOSTNAME === 'palette-closet.onrender.com'

  if (command !== 'build' || !isProductionHost) return []

  const authToken = env.SENTRY_AUTH_TOKEN?.trim()
  const org = env.SENTRY_ORG?.trim()
  const project = env.SENTRY_PROJECT?.trim()

  // 環境変数が不足している場合はアップロードを省略
  if (!authToken || !org || !project) {
    console.warn('Sentryの環境変数が未設定のためアップロードを省略します')
    return [checkSourceMaps]
  }

  return [
    sentryVitePlugin({
      authToken,
      org,
      project,

      // プラグインの利用状況の送信を停止
      telemetry: false,

      // ソースマップを公開フォルダに残さない
      sourcemaps: {
        delete: true,
      },

      // リリースの自動作成を無効化
      release: {
        create: false,
        finalize: false,
        inject: false,
        setCommits: false,
      },

      // アップロード失敗時は警告を出して続行
      errorHandler() {
        console.warn('Sentryへのアップロードに失敗しました')
      },
    }),
    checkSourceMaps,
  ]
}

export default defineConfig(({ command }) => ({
  plugins: [react(), ...getSentryPlugins(command)],
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/test/**'],
    },
  },
}))
