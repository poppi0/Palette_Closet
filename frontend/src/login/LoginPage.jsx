import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Header } from "../shared/Header.jsx";
import { signInWithGoogle } from "./signInWithGoogle.js";

function initializeGoogleLogin(onCredential) {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId) return;

    function initialize() {
        window.google.accounts.id.initialize({
            client_id: clientId,
            callback: onCredential,
        });
    }

    if (window.google?.accounts?.id) {
        initialize();
        return;
    }

    const script = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    script?.addEventListener("load", initialize, { once: true });
    return () => script?.removeEventListener("load", initialize);
}

export const LoginPage = () => {
    const navigate = useNavigate();
    const [loginFailed, setLoginFailed] = useState(false);

    useEffect(() => {
        let active = true;

        async function handleGoogleLogin(response) {
            if (!active) return;
            setLoginFailed(false);

            try {
                const user = await signInWithGoogle(response.credential);
                if (active && user.id) navigate("/");
            } catch {
                if (active) setLoginFailed(true);
            }
        }

        const stopWaiting = initializeGoogleLogin(handleGoogleLogin);
        return () => {
            active = false;
            stopWaiting?.();
        };
    }, [navigate]);

    return (
        <>
            <Header />
            <main>
                <h1>ログイン</h1>
                <button type="button" disabled>Googleでログイン</button>
                {loginFailed && <p role="alert">ログインに失敗しました</p>}
            </main>
        </>
    );
};
