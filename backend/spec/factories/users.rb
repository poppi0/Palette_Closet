FactoryBot.define do
  factory :user do
    sequence(:google_sub) { |n| "google-sub-#{n}" }
    name { "そら" }
  end
end
