import { useState } from "react";
import { FavoriteContext } from "./FavoriteContext.js";

export const FavoriteProvider = ({ children }) => {
    const [favoriteStates, setFavoriteStates] = useState({});



    // 対象の配色のお気に入り状態を更新する
    const updateFavorite = (paletteId, favorited) => {
        setFavoriteStates((prevStates) => ({
            ...prevStates,
            [paletteId]: favorited,
        }));
    };



    // 対象の配色のお気に入り状態を取得する
    const getFavorited = (palette) => {
        return favoriteStates[palette.id] ?? palette.favorited;
    };



    // お気に入り状態の取得・更新処理を共有する
    return (
        <FavoriteContext value={{ getFavorited, updateFavorite }}>
            {children}
        </FavoriteContext>
    );
};
