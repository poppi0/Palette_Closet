class SessionsController < ApplicationController
  def show
    user = User.find_by(id: session[:user_id])
    return head :unauthorized unless user

    render json: { id: user.id, name: user.name }
  end

  def destroy
    reset_session
    head :no_content
  end
end
