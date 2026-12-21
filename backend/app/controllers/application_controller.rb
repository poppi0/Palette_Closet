class ApplicationController < ActionController::API
  before_action :verify_frontend_origin

  private

  def current_user
    return unless session[:user_id]

    @current_user ||= User.find_by(id: session[:user_id])
  end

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
