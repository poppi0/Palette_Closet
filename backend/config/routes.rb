Rails.application.routes.draw do
  get "/api", to: "connection#show"
  get "/api/colors", to: "colors#index"
  get "/api/palettes", to: "palettes#index"
  get "/api/palettes/:id", to: "palettes#show"
  resource :favorite, only: %i[create destroy], path: "/api/favorite"
  post "/api/auth/google", to: "google_auth#create"
  get "/api/session", to: "sessions#show"
  delete "/api/session", to: "sessions#destroy"
end
