require "rails_helper"
require_relative "../support/sign_in_helper"

RSpec.describe "お気に入りの登録と解除", type: :request do
  include SignInHelper

  let(:headers) { { "Origin" => "http://localhost:5173" } }
  let(:palette) { create(:palette) }
  let(:alice) { create(:user) }
  let(:bob) { create(:user) }

  it "ログインしていないと登録できない" do
    post "/api/favorite", params: { palette_id: palette.id }, headers: headers, as: :json

    expect(response).to have_http_status(:unauthorized)
  end

  it "ログインしていれば登録できる" do
    sign_in(alice)

    post "/api/favorite", params: { palette_id: palette.id }, headers: headers, as: :json

    expect(response).to have_http_status(:no_content)
    expect(alice.favorites.count).to eq(1)
  end

  it "Aさんが解除しても、Bさんの登録とAさんの別のパレットは残る" do
    other_palette = create(:palette, :ratios_55_30_15,
                           base_color: palette.base_color,
                           sub_color: palette.sub_color,
                           accent_color: palette.accent_color)
    create(:favorite, user: alice, palette: palette)
    create(:favorite, user: alice, palette: other_palette)
    create(:favorite, user: bob, palette: palette)
    sign_in(alice)

    delete "/api/favorite", params: { palette_id: palette.id }, headers: headers, as: :json

    expect(response).to have_http_status(:no_content)
    expect(alice.favorites.pluck(:palette_id)).to eq([ other_palette.id ])
    expect(bob.favorites.count).to eq(1)
  end
end
