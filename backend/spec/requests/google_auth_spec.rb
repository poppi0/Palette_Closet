require "rails_helper"

RSpec.describe "POST /api/auth/google", type: :request do
  before do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with("GOOGLE_CLIENT_ID").and_return("test-client-id")
  end

  it "IDトークンがない場合は401を返し、ユーザーを登録しない" do
    expect do
      post "/api/auth/google", params: {}, as: :json
    end.not_to change(User, :count)

    expect(response).to have_http_status(:unauthorized)
  end

  it "初回で名前が未送信なら、ユーザーを登録せず名前入力を求める" do
    allow(Google::Auth::IDTokens).to receive(:verify_oidc)
      .with("test-token", aud: "test-client-id")
      .and_return({ "sub" => "first-time-user", "exp" => 1.hour.from_now.to_i })

    expect do
      post "/api/auth/google", params: { id_token: "test-token" }, as: :json
    end.not_to change(User, :count)

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body).to eq("registration_required" => true)
  end
end
