import { useRef, useState } from "react";
import { FavoriteContext } from "./FavoriteContext.js";

export const FavoriteProvider = ({ children }) => {
    const [favoriteStates, setFavoriteStates] = useState({});
    const [pendingIds, setPendingIds] = useState([]);
    const pendingRequests = useRef(new Set());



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



    // 同じ配色への二重送信を防ぎ、通信中の配色IDを追加する
    const startRequest = (paletteId) => {
        if (pendingRequests.current.has(paletteId)) {
            return false;
        }
        pendingRequests.current.add(paletteId);
        setPendingIds([...pendingRequests.current]);
        return true;
    };



    // 通信中の配色IDを削除する
    const finishRequest = (paletteId) => {
        pendingRequests.current.delete(paletteId);
        setPendingIds([...pendingRequests.current]);
    };



    // お気に入り状態と通信中の配色IDを共有する
    return (
        <FavoriteContext
            value={{
                getFavorited,
                updateFavorite,
                pendingIds,
                startRequest,
                finishRequest,
            }}
        >
            {children}
        </FavoriteContext>
    );
};
