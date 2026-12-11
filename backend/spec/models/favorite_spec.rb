require "rails_helper"

RSpec.describe Favorite, type: :model do
  let(:palette) { create(:palette) }
  let(:alice) { create(:user, name: "Aさん") }
  let(:bob) { create(:user, name: "Bさん") }

  it "同じ人が同じパレットをもう一度登録しようとすると無効になる" do
    create(:favorite, user: alice, palette: palette)

    duplicate = build(:favorite, user: alice, palette: palette)
    expect(duplicate).not_to be_valid
    expect(duplicate.errors[:palette_id]).to be_present
  end

  it "別の人なら同じパレットを登録できる" do
    create(:favorite, user: alice, palette: palette)

    expect { create(:favorite, user: bob, palette: palette) }
      .to change(Favorite, :count).by(1)
  end

  it "同じ人でも別のパレットなら登録できる" do
    create(:favorite, user: alice, palette: palette)
    other_palette = create(:palette, :ratios_55_30_15,
                           base_color: palette.base_color,
                           sub_color: palette.sub_color,
                           accent_color: palette.accent_color)

    expect { create(:favorite, user: alice, palette: other_palette) }
      .to change(Favorite, :count).by(1)
  end

  it "バリデーションを飛ばして重複を保存しても、DBの一意インデックスが止める" do
    create(:favorite, user: alice, palette: palette)

    duplicate = build(:favorite, user: alice, palette: palette)
    expect { duplicate.save!(validate: false) }
      .to raise_error(ActiveRecord::RecordNotUnique)
  end

  it "ユーザーを削除すると、その人のお気に入りだけが消える" do
    create(:favorite, user: alice, palette: palette)
    create(:favorite, user: bob, palette: palette)

    expect { alice.delete }.to change(Favorite, :count).by(-1)
    expect(bob.favorites.count).to eq(1)
  end

  it "パレットを削除すると、そのパレットのお気に入りが消える" do
    create(:favorite, user: alice, palette: palette)
    create(:favorite, user: bob, palette: palette)

    expect { palette.delete }.to change(Favorite, :count).by(-2)
  end
end
