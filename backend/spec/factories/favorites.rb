FactoryBot.define do
  # shortcut: パレットは毎回同じ色で作るので、同じテストで2件以上作るときは作成済みのパレットを渡す。
  factory :favorite do
    user
    palette
  end
end
