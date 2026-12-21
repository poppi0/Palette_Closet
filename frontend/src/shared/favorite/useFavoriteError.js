import { useEffect, useRef, useState } from "react";

function getErrorMessage(status, method) {
    if (status === 404) {
        return "対象の配色が見つかりませんでした。";
    }

    if (method === "POST") {
        return "お気に入りに登録できませんでした。時間をおいて再度お試しください。";
    }

    return "お気に入りを解除できませんでした。時間をおいて再度お試しください。";
}

export const useFavoriteError = () => {
    const [errorMessage, setErrorMessage] = useState("");
    const timerRef = useRef(null);

    const showError = (status, method) => {
        clearTimeout(timerRef.current);

        setErrorMessage(getErrorMessage(status, method));

        timerRef.current = setTimeout(() => {
            setErrorMessage("");
        }, 3000);
    };

    useEffect(() => {
        return () => {
            clearTimeout(timerRef.current);
        };
    }, []);

    return { errorMessage, showError };
};
