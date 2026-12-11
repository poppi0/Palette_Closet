class FavoritesController < ApplicationController
  before_action :require_login

  def create
    palette = Palette.find_by(id: request.request_parameters["palette_id"])
    return head :not_found unless palette

    current_user.favorites.find_or_create_by!(palette: palette)
    head :no_content
  end

  def destroy
    palette = Palette.find_by(id: request.request_parameters["palette_id"])
    return head :not_found unless palette

    current_user.favorites.where(palette: palette).destroy_all
    head :no_content
  end

  private

  def current_user
    @current_user ||= User.find_by(id: session[:user_id])
  end

  def require_login
    head :unauthorized unless current_user
  end
end
