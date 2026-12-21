class PalettesController < ApplicationController
  def index
    color_id = search_params[:color_id]
    return head :bad_request unless valid_id?(color_id)

    selected_color = Color.find_by(id: color_id)
    return head :not_found unless selected_color

    palettes = Palette.search_by_color(selected_color)
    favorite_ids = favorite_palette_ids(palettes)

    render json: palettes.map { |palette|
      palette_data(palette, favorited: favorite_ids.include?(palette.id))
    }
  end

  def show
    palette_id = show_params[:id]
    return head :bad_request unless valid_id?(palette_id)

    palette = Palette.includes(:base_color, :sub_color, :accent_color)
                     .find_by(id: palette_id)
    return head :not_found unless palette

    favorited = false

    if current_user
      favorited = current_user.favorites.exists?(palette_id: palette.id)
    end

    render json: palette_data(palette, favorited: favorited)
  end

  private

  def search_params
    params.permit(:color_id)
  end

  def show_params
    params.permit(:id)
  end

  def valid_id?(id)
    id.is_a?(String) && id.match?(/\A[1-9][0-9]*\z/)
  end

  def favorite_palette_ids(palettes)
    return Set.new unless current_user

    palette_ids = palettes.map(&:id)

    current_user.favorites
                .where(palette_id: palette_ids)
                .pluck(:palette_id)
                .to_set
  end

  def palette_data(palette, favorited:)
    {
      id: palette.id,
      base_color: palette.base_color.as_json(only: [ :name, :hex_code ]),
      base_ratio: palette.base_ratio,
      sub_color: palette.sub_color.as_json(only: [ :name, :hex_code ]),
      sub_ratio: palette.sub_ratio,
      accent_color: palette.accent_color.as_json(only: [ :name, :hex_code ]),
      accent_ratio: palette.accent_ratio,
      favorited: favorited
    }
  end
end
