class GoogleAuthController < ApplicationController
  rescue_from Google::Auth::IDTokens::VerificationError do
    head :unauthorized
  end

  rescue_from Google::Auth::IDTokens::KeySourceError do
    head :service_unavailable
  end

  def create
    client_id = ENV["GOOGLE_CLIENT_ID"]
    return head :service_unavailable if client_id.blank?

    body = request.request_parameters
    result = GoogleSignIn.call(
      id_token: body["id_token"],
      client_id: client_id,
      attributes: body.slice("name")
    )

    render_result(result)
  end

  private

  def render_result(result)
    case result
    when User
      render_signed_in_user(result)
    when :registration_required
      render json: { registration_required: true }
    when :name_required, :invalid_name
      render json: { code: result.to_s }, status: :unprocessable_content
    when :unauthorized
      head :unauthorized
    end
  end

  def render_signed_in_user(user)
    reset_session
    session[:user_id] = user.id
    render json: { id: user.id, name: user.name }
  end
end
