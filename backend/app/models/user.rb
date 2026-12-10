class User < ApplicationRecord
  has_many :favorites

  validates :google_sub, :name, presence: true
  validates :name, format: { without: /\0/ }
end
