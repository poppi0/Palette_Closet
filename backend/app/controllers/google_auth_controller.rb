class GoogleAuthController < ApplicationController
  def create
    client_id = ENV["GOOGLE_CLIENT_ID"]
    return head :service_unavailable if client_id.blank?

    body = request.request_parameters
    id_token = body["id_token"]
    return head :unauthorized unless id_token.is_a?(String) && id_token.present?

    payload = Google::Auth::IDTokens.verify_oidc(id_token, aud: client_id)
    google_sub = payload["sub"]
    return head :unauthorized unless payload["exp"].is_a?(Integer)
    return head :unauthorized unless google_sub.is_a?(String) && google_sub.present?

    user = User.find_by(google_sub: google_sub)
    if user.nil?
      return render json: { registration_required: true } unless body.key?("name")

      name = body["name"]
      unless name.is_a?(String) && name.present?
        return render json: { error: "名前を入力してください" }, status: :unprocessable_content
      end

      user = User.find_or_create_by!(google_sub: google_sub) do |new_user|
        new_user.name = name
      end
    end

    render json: { id: user.id, name: user.name }
  rescue ActiveRecord::RecordInvalid => e
    raise unless e.record.errors.of_kind?(:name, :invalid)

    render json: { error: "名前に使用できない文字が含まれています" }, status: :unprocessable_content
  rescue Google::Auth::IDTokens::VerificationError
    head :unauthorized
  rescue Google::Auth::IDTokens::KeySourceError
    head :service_unavailable
  end
end
