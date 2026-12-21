# Be sure to restart your server when you modify this file.

# Avoid CORS issues when API is called from the frontend app.
# Handle Cross-Origin Resource Sharing (CORS) in order to accept cross-origin Ajax requests.

# Read more: https://github.com/cyu/rack-cors

Rails.application.config.middleware.insert_before 0, Rack::Cors do
    allow do
        origins "http://localhost:5173", "https://palette-closet.onrender.com"
        resource "/api", headers: :any, methods: [ :get ]
        resource "/api/colors", headers: :any, methods: [ :get ]
    end

    # Reactから、ログイン・配色一覧・配色詳細・お気に入りのAPIにCookie付きでアクセスできるようにする
    allow do
        origins Rails.env.production? ? "https://palette-closet.onrender.com" : "http://localhost:5173"
        resource "/api/auth/google", headers: [ "Content-Type" ], methods: [ :post ], credentials: true
        resource "/api/session", methods: [ :get, :delete ], credentials: true
        resource "/api/palettes", methods: [ :get ], credentials: true
        resource "/api/palettes/*", methods: [ :get ], credentials: true
        resource "/api/favorite", headers: [ "Content-Type" ], methods: [ :post, :delete ], credentials: true
    end
end
