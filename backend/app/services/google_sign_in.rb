class GoogleSignIn
  def self.call(id_token:, client_id:, attributes:)
    google_sub = verified_google_sub(id_token, client_id)
    return :unauthorized unless google_sub

    user = User.find_by(google_sub: google_sub)
    return user if user

    register_user(google_sub, attributes)
  end

  def self.verified_google_sub(id_token, client_id)
    return unless id_token.is_a?(String) && id_token.present?

    payload = Google::Auth::IDTokens.verify_oidc(id_token, aud: client_id)
    return unless payload["exp"].is_a?(Integer)

    google_sub = payload["sub"]
    google_sub if google_sub.is_a?(String) && google_sub.present?
  end

  def self.register_user(google_sub, attributes)
    return :registration_required unless attributes.key?("name")

    name = attributes["name"]
    return :name_required unless name.is_a?(String) && name.present?

    User.find_or_create_by!(google_sub: google_sub) do |new_user|
      new_user.name = name
    end
  rescue ActiveRecord::RecordInvalid => e
    raise unless e.record.errors.of_kind?(:name, :invalid)

    :invalid_name
  end

  private_class_method :verified_google_sub, :register_user
end
