class Favorite < ApplicationRecord
  belongs_to :user
  belongs_to :palette

  validates :palette_id, uniqueness: { scope: :user_id }
end
