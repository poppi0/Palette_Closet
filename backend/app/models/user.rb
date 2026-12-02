class User < ApplicationRecord
  validates :google_sub, :name, presence: true
  validates :name, format: { without: /\0/ }
end
