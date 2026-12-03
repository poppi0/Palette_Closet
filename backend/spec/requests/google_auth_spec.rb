require "rails_helper"

RSpec.describe "POST /api/auth/google", type: :request do
  let(:frontend_headers) { { "Origin" => "http://localhost:5173" } }

  before do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with("GOOGLE_CLIENT_ID").and_return("test-client-id")
  end

  it "IDトークンがない場合は401を返し、ユーザーを登録しない" do
    expect do
      post "/api/auth/google", params: {}, headers: frontend_headers, as: :json
    end.not_to change(User, :count)

    expect(response).to have_http_status(:unauthorized)
  end

  it "初回で名前が未送信なら、ユーザーを登録せず名前入力を求める" do
    allow(Google::Auth::IDTokens).to receive(:verify_oidc)
      .with("test-token", aud: "test-client-id")
      .and_return({ "sub" => "first-time-user", "exp" => 1.hour.from_now.to_i })

    expect do
      post "/api/auth/google", params: { id_token: "test-token" }, headers: frontend_headers, as: :json
    end.not_to change(User, :count)

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body).to eq("registration_required" => true)
  end

  it "初回はユーザーを登録し、同じGoogleアカウントで再ログインすると同じユーザーを返す" do
    allow(Google::Auth::IDTokens).to receive(:verify_oidc)
      .with("test-token", aud: "test-client-id")
      .and_return({ "sub" => "returning-user", "exp" => 1.hour.from_now.to_i })

    expect do
      post "/api/auth/google", params: { id_token: "test-token", name: "そら" }, headers: frontend_headers, as: :json
    end.to change(User, :count).by(1)

    expect(response).to have_http_status(:ok)
    user = User.find_by!(google_sub: "returning-user")
    expect(user.name).to eq("そら")
    expect(response.parsed_body).to eq("id" => user.id, "name" => "そら")

    expect do
      post "/api/auth/google", params: { id_token: "test-token" }, headers: frontend_headers, as: :json
    end.not_to change(User, :count)

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body).to eq("id" => user.id, "name" => "そら")
  end

  context "IDトークンを検証するとき" do
    let(:client_id) { "test-client-id" }
    let(:signing_key) { OpenSSL::PKey::RSA.generate(2048) }
    let(:claims) do
      {
        "iss" => "https://accounts.google.com",
        "aud" => client_id,
        "exp" => 1.hour.from_now.to_i,
        "sub" => "token-verification-user"
      }
    end

    before do
      key_info = Google::Auth::IDTokens::KeyInfo.new(
        id: "test-key", key: signing_key.public_key, algorithm: "RS256"
      )
      key_source = Google::Auth::IDTokens::StaticKeySource.new([ key_info ])
      allow(Google::Auth::IDTokens).to receive(:oidc_key_source).and_return(key_source)
    end

    def post_token(token_claims, key: signing_key)
      token = JWT.encode(token_claims, key, "RS256", kid: "test-key")
      post "/api/auth/google", params: { id_token: token, name: "そら" }, headers: frontend_headers, as: :json
    end

    it "正しいトークンならユーザーを登録する" do
      expect { post_token(claims) }.to change(User, :count).by(1)
      expect(response).to have_http_status(:ok)
    end

    it "署名が正しくなければ401を返し、登録しない" do
      other_key = OpenSSL::PKey::RSA.generate(2048)

      expect { post_token(claims, key: other_key) }.not_to change(User, :count)
      expect(response).to have_http_status(:unauthorized)
    end

    it "発行元が違えば401を返し、登録しない" do
      expect { post_token(claims.merge("iss" => "https://example.com")) }
        .not_to change(User, :count)
      expect(response).to have_http_status(:unauthorized)
    end

    it "宛先が違えば401を返し、登録しない" do
      expect { post_token(claims.merge("aud" => "other-client-id")) }
        .not_to change(User, :count)
      expect(response).to have_http_status(:unauthorized)
    end

    it "有効期限が切れていれば401を返し、登録しない" do
      expect { post_token(claims.merge("exp" => 1.hour.ago.to_i)) }
        .not_to change(User, :count)
      expect(response).to have_http_status(:unauthorized)
    end
  end
end
