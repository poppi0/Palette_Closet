module PaletteHelper
  def create_favorite_test_palettes(selected_color)
    red = create(:color)
    blue = create(:color, :blue, tone: red.tone)

    first_palette = create(
      :palette,
      base_color: selected_color,
      sub_color: red,
      accent_color: blue
    )

    second_palette = create(
      :palette,
      base_color: red,
      sub_color: selected_color,
      accent_color: blue
    )

    third_palette = create(
      :palette,
      base_color: red,
      sub_color: blue,
      accent_color: selected_color
    )

    [ first_palette, second_palette, third_palette ]
  end
end
