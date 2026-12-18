import { useEffect, useState } from "react";
import { Link, useMatch, useNavigate } from "react-router";
import styles from "./Header.module.css";

const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3000";

export const Header = () => {
    const [isLoggedIn, setIsLoggedIn] = useState(null);
    const navigate = useNavigate();
    const isLoginPage = useMatch("/login") !== null;
    const isRegisterPage = useMatch("/register") !== null;
    const showCancel = isLoginPage || isRegisterPage;

    useEffect(() => {
        let ignore = false;

        async function checkSession() {
            try {
                const response = await fetch(`${apiUrl}/api/session`, {
                    credentials: "include",
                });

                if (ignore) return;

                if (response.status === 200) {
                    setIsLoggedIn(true);
                } else if (response.status === 401) {
                    setIsLoggedIn(false);
                }
            } catch {
                // 通信に失敗した場合は、ログイン状態を未確認のままにする
            }
        }

        checkSession();

        return () => {
            ignore = true;
        };
    }, []);

    async function handleClick() {
        if (!isLoggedIn) {
            navigate("/login");
            return;
        }

        try {
            const response = await fetch(`${apiUrl}/api/session`, {
                method: "DELETE",
                credentials: "include",
            });

            if (response.status === 204) {
                setIsLoggedIn(false);
                window.location.reload();
            }
        } catch {
            // 通信に失敗した場合は、ボタンの表示を維持する
        }
    }

    return (
        <header className={styles.header}>
            <Link to="/" className={styles.logo}>Palette Closet</Link>
            {showCancel && (
                <button type="button" onClick={() => navigate(-1)}>
                    キャンセル
                </button>
            )}
            {!showCancel && isLoggedIn !== null && (
                <button type="button" onClick={handleClick}>
                    {isLoggedIn ? "ログアウト" : "ログイン"}
                </button>
            )}
        </header>
    );
};
