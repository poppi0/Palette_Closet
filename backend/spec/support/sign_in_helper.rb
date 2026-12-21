module SignInHelper
  # Googleの確認を差し替えて、実際のログインAPIでログインする
  def sign_in(user)
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with("GOOGLE_CLIENT_ID").and_return("test-client-id")
    allow(Google::Auth::IDTokens).to receive(:verify_oidc)
      .and_return({ "sub" => user.google_sub, "exp" => 1.hour.from_now.to_i })

    headers = { "Origin" => "http://localhost:5173" }
    post "/api/auth/google",
         params: { id_token: "test-token" },
         headers: headers,
         as: :json
  end
end
