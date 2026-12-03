class ApplicationController < ActionController::API
  before_action :verify_frontend_origin

  private

  def verify_frontend_origin
    return if request.get? || request.head? || request.options?

    allowed_origin = if Rails.env.production?
      "https://palette-closet.onrender.com"
    else
      "http://localhost:5173"
    end

    head :forbidden unless request.headers["Origin"] == allowed_origin
  end
end
