class SessionsController < ApplicationController
  def show
    return head :unauthorized unless current_user

    render json: { id: current_user.id, name: current_user.name }
  end

  def destroy
    reset_session
    head :no_content
  end
end
