require "rails_helper"

RSpec.describe "ログイン状態とログアウト", type: :request do
  let(:frontend_headers) { { "Origin" => "http://localhost:5173" } }
  let(:other_headers) { { "Origin" => "https://example.org" } }

  before do
    allow(ENV).to receive(:[]).and_call_original
    allow(ENV).to receive(:[]).with("GOOGLE_CLIENT_ID").and_return("test-client-id")
    allow(Google::Auth::IDTokens).to receive(:verify_oidc)
      .with("test-token", aud: "test-client-id")
      .and_return({ "sub" => "session-user", "exp" => 1.hour.from_now.to_i })
  end

  def sign_in(headers)
    post "/api/auth/google",
         params: { id_token: "test-token", name: "そら" },
         headers: headers, as: :json
  end

  it "未ログイン時はユーザーを検索せずに401を返す" do
    user_queries = []

    record_sql = lambda do |event|
      sql = event.payload[:sql]
      user_queries << sql if sql.include?('FROM "users"')
    end

    ActiveSupport::Notifications.subscribed(record_sql, "sql.active_record") do
      get "/api/session"
    end

    expect(response).to have_http_status(:unauthorized)
    expect(user_queries).to be_empty
  end

  it "ログインした人を次のリクエストでも取得でき、ログアウト後は401になる" do
    sign_in(frontend_headers)
    expect(response).to have_http_status(:ok)
    user = User.find_by!(google_sub: "session-user")

    get "/api/session"
    expect(response).to have_http_status(:ok)
    expect(response.parsed_body).to eq("id" => user.id, "name" => "そら")

    delete "/api/session", headers: frontend_headers
    expect(response).to have_http_status(:no_content)

    get "/api/session"
    expect(response).to have_http_status(:unauthorized)
  end

  it "別サイトからログインを要求しても、ユーザーは登録されず未ログインのまま" do
    expect { sign_in(other_headers) }.not_to change(User, :count)
    expect(response).to have_http_status(:forbidden)

    get "/api/session"
    expect(response).to have_http_status(:unauthorized)
  end

  it "別サイトからログアウトを要求しても、ログイン中の人は変わらない" do
    sign_in(frontend_headers)
    expect(response).to have_http_status(:ok)
    signed_in_user = response.parsed_body

    delete "/api/session", headers: other_headers
    expect(response).to have_http_status(:forbidden)

    get "/api/session"
    expect(response).to have_http_status(:ok)
    expect(response.parsed_body).to eq(signed_in_user)
  end
end
