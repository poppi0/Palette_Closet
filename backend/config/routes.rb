Rails.application.routes.draw do
  # 接続確認
  get "/api", to: "connection#show"

  # 色
  get "/api/colors", to: "colors#index"

  # パレット
  get "/api/palettes", to: "palettes#index"
  get "/api/palettes/:id", to: "palettes#show"

  # お気に入り
  resource :favorite, only: %i[create destroy], path: "/api/favorite"

  # ログイン・ログアウト
  post "/api/auth/google", to: "google_auth#create"
  get "/api/session", to: "sessions#show"
  delete "/api/session", to: "sessions#destroy"
end
