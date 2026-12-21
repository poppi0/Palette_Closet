import { useContext, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import { requestFavorite } from "./favoriteApi.js";
import { useFavoriteError } from "./useFavoriteError.js";
import { FavoriteContext } from "./FavoriteContext.js";
export const useFavorite = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const {
        getFavorited,
        updateFavorite,
        pendingIds,
        startRequest,
        finishRequest,
    } = useContext(FavoriteContext);
    const { errorMessage, showError } = useFavoriteError();
    const isRedirecting = useRef(false);
    const isActive = useRef(true);



    // 操作した画面が表示中かどうかを管理する
    useEffect(() => {
        isActive.current = true;
        return () => {
            isActive.current = false;
        };
    }, []);



    // ログイン画面へ移動する
    const redirectToLogin = () => {
        if (isRedirecting.current) {
            return;
        }
        isRedirecting.current = true;
        navigate("/login", {
            replace: true,
            state: {
                returnTo: location.pathname + location.search,
            },
        });
    };



    // 通信結果に応じて処理を切り替える
    const handleResponse = (response, paletteId, method) => {
        if (!isActive.current && !response.ok) {
            return;
        }
        if (response.status === 401) {
            redirectToLogin();
            return;
        }
        if (!response.ok) {
            showError(response.status, method);
            return;
        }
        updateFavorite(paletteId, method === "POST");
    };



    // お気に入りの登録・解除
    const toggleFavorite = async (palette) => {
        if (!startRequest(palette.id)) {
            return;
        }
        const method = getFavorited(palette) ? "DELETE" : "POST";
        try {
            const response = await requestFavorite(palette.id, method);
            handleResponse(response, palette.id, method);
        } catch {
            if (isActive.current) {
                showError(null, method);
            }
        } finally {
            finishRequest(palette.id);
        }
    };
    return {
        getFavorited,
        toggleFavorite,
        pendingIds,
        errorMessage,
    };
};
