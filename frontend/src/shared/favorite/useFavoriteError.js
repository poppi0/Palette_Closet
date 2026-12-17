import { useEffect, useRef, useState } from "react";

export const useFavoriteError = () => {
    const [errorMessage, setErrorMessage] = useState("");
    const timerRef = useRef(null);

    const showError = (message) => {
        clearTimeout(timerRef.current);

        setErrorMessage(message);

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
