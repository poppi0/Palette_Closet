# frozen_string_literal: true

class SentryEventFilter
  SAFE_MESSAGES = [
    "execution expired",
    "Connection refused"
  ].freeze

  API_ACTIONS = {
    "ConnectionController#show" => "GET /api",
    "ColorsController#index" => "GET /api/colors",
    "PalettesController#index" => "GET /api/palettes",
    "PalettesController#show" => "GET /api/palettes/:id",
    "FavoritesController#create" => "POST /api/favorite",
    "FavoritesController#destroy" => "DELETE /api/favorite",
    "GoogleAuthController#create" => "POST /api/auth/google",
    "SessionsController#show" => "GET /api/session",
    "SessionsController#destroy" => "DELETE /api/session"
  }.freeze

  def self.call(event, message)
    exception = event.exception&.values&.last
    return unless exception

    frames = application_frames(exception)

    error = Sentry::ErrorEvent.new(configuration: Sentry.configuration)
    error.event_id = event.event_id
    error.level = :error
    error.server_name = nil
    error.message = safe_message(message)
    error.transaction = API_ACTIONS[event.transaction]
    error.tags = { error_type: exception.type }
    error.extra = { stacktrace: frames }
    error.fingerprint = fingerprint(exception.type, frames.first, error.transaction)

    error
  end

  def self.fingerprint(error_type, frame, api)
    if frame
      [ error_type, frame[:filename], frame[:line].to_s ]
    else
      [ error_type, api || "unknown" ]
    end
  end

  def self.safe_message(message)
    return message if SAFE_MESSAGES.include?(message)

    "Railsでエラーが発生しました"
  end

  def self.application_frames(exception)
    frames = exception.stacktrace&.frames || []

    frames.reverse.select(&:in_app).first(5).map do |frame|
      {
        filename: frame.filename,
        line: frame.lineno
      }
    end
  end
end
