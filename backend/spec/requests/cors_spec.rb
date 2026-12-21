require "rails_helper"

RSpec.describe "お気に入り機能に関するCORS設定", type: :request do
  let(:allowed_origin) { "http://localhost:5173" }
  let(:other_origin) { "http://localhost:5174" }
  let(:palette) { create(:palette) }

  def expect_cors_allowed
    expect(response.headers["Access-Control-Allow-Origin"]).to eq(allowed_origin)
    expect(response.headers["Access-Control-Allow-Credentials"]).to eq("true")
  end

  context "許可された接続元からのリクエスト" do
    let(:headers) { { "Origin" => allowed_origin } }

    it "配色一覧のCookie付き通信を許可する" do
      get "/api/palettes",
          params: { color_id: palette.base_color.id },
          headers: headers

      expect(response).to have_http_status(:ok)
      expect_cors_allowed
    end

    it "配色詳細のCookie付き通信を許可する" do
      get "/api/palettes/#{palette.id}", headers: headers

      expect(response).to have_http_status(:ok)
      expect_cors_allowed
    end

    it "お気に入り登録の事前確認でPOSTとContent-Typeを許可する" do
      options "/api/favorite", headers: {
        "Origin" => allowed_origin,
        "Access-Control-Request-Method" => "POST",
        "Access-Control-Request-Headers" => "Content-Type"
      }

      expect(response).to have_http_status(:success)
      expect_cors_allowed

      allowed_methods = response.headers["Access-Control-Allow-Methods"]
      allowed_headers = response.headers["Access-Control-Allow-Headers"]

      expect(allowed_methods.split(",").map { |method| method.strip }).to include("POST")
      expect(allowed_headers.downcase.split(",").map { |header| header.strip }).to include("content-type")
    end

    it "お気に入り解除の事前確認でDELETEとContent-Typeを許可する" do
      options "/api/favorite", headers: {
        "Origin" => allowed_origin,
        "Access-Control-Request-Method" => "DELETE",
        "Access-Control-Request-Headers" => "Content-Type"
      }

      expect(response).to have_http_status(:success)
      expect_cors_allowed

      allowed_methods = response.headers["Access-Control-Allow-Methods"]
      allowed_headers = response.headers["Access-Control-Allow-Headers"]

      expect(allowed_methods.split(",").map { |method| method.strip }).to include("DELETE")
      expect(allowed_headers.downcase.split(",").map { |header| header.strip }).to include("content-type")
    end

    it "未ログインでお気に入り登録をした場合も401の応答にCORSヘッダーが付く" do
      post "/api/favorite",
           params: { palette_id: palette.id },
           headers: headers,
           as: :json

      expect(response).to have_http_status(:unauthorized)
      expect_cors_allowed
    end

    it "未ログインでお気に入り解除をした場合も401の応答にCORSヘッダーが付く" do
      delete "/api/favorite",
             params: { palette_id: palette.id },
             headers: headers,
             as: :json

      expect(response).to have_http_status(:unauthorized)
      expect_cors_allowed
    end
  end

  context "許可されていない接続元からのリクエスト" do
    it "配色一覧の応答にCORSの許可ヘッダーが付かない" do
      get "/api/palettes",
          params: { color_id: palette.base_color.id },
          headers: { "Origin" => other_origin }

      expect(response.headers["Access-Control-Allow-Origin"]).to be_nil
    end

    it "お気に入り登録の事前確認でCORSの許可ヘッダーが付かない" do
      options "/api/favorite", headers: {
        "Origin" => other_origin,
        "Access-Control-Request-Method" => "POST",
        "Access-Control-Request-Headers" => "Content-Type"
      }

      expect(response.headers["Access-Control-Allow-Origin"]).to be_nil
    end
  end
end
