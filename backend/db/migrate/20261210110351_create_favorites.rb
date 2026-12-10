class CreateFavorites < ActiveRecord::Migration[8.1]
  def change
    create_table :favorites do |t|
      t.references :user, null: false, index: false,
                   foreign_key: { on_delete: :cascade }
      t.references :palette, type: :integer, null: false,
                   foreign_key: { on_delete: :cascade }

      t.timestamps
    end

    add_index :favorites, [ :user_id, :palette_id ], unique: true
  end
end
