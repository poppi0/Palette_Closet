# frozen_string_literal: true

if Rails.env.production? && ENV["SENTRY_DSN"].present?
  Sentry.init do |config|
    # Sentryの接続先
    config.dsn = ENV["SENTRY_DSN"]

    # 個人情報・通信本文の収集を無効化
    config.data_collection.user_info = false
    config.data_collection.http_bodies = []

    # 自動的な操作履歴・セッションの収集を無効化
    config.breadcrumbs_logger = []
    config.auto_session_tracking = false

    # エラー監視に不要な情報の送信を無効化
    config.send_modules = false
    config.send_client_reports = false
    config.propagate_traces = false

    # 送信前に必要な情報だけを取り出す
    config.before_send = lambda do |event, hint|
      SentryEventFilter.call(event, hint[:exception]&.message)
    end
  end
end
