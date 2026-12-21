import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { Header } from "../shared/Header.jsx";
import { signInWithGoogle } from "./signInWithGoogle.js";
import styles from "./LoginPage.module.css";

function initializeGoogleLogin(onCredential, onReady) {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
    if (!clientId) return;

    function initialize() {
        window.google.accounts.id.initialize({
            client_id: clientId,
            callback: onCredential,
        });
        onReady();
    }

    if (window.google?.accounts?.id) {
        initialize();
        return;
    }

    const script = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    script?.addEventListener("load", initialize, { once: true });
    return () => script?.removeEventListener("load", initialize);
}

export const LoginPage = ({ onRegistrationRequired }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const returnTo = location.state?.returnTo;
    const buttonContainer = useRef(null);
    const [buttonReady, setButtonReady] = useState(false);
    const [loginFailed, setLoginFailed] = useState(false);

    useEffect(() => {
        let active = true;

        async function handleGoogleLogin(response) {
            if (!active) return;
            setLoginFailed(false);

            try {
                const user = await signInWithGoogle(response.credential);
                if (!active) return;

                if (user.registration_required) {
                    onRegistrationRequired(response.credential);
                    navigate("/register", {
                        replace: Boolean(returnTo),
                        state: returnTo ? { returnTo } : null,
                    });
                } else if (user.id) {
                    navigate(returnTo ?? "/", {
                        replace: Boolean(returnTo),
                    });
                }
            } catch {
                if (active) setLoginFailed(true);
            }
        }

        const container = buttonContainer.current;
        function showGoogleButton() {
            window.google.accounts.id.renderButton(container, {
                type: "standard",
                text: "signin_with",
                locale: "ja",
            });
            setButtonReady(true);
        }

        const stopWaiting = initializeGoogleLogin(handleGoogleLogin, showGoogleButton);
        return () => {
            active = false;
            stopWaiting?.();
            container.replaceChildren();
        };
    }, [navigate, onRegistrationRequired, returnTo]);

    return (
        <>
            <Header />
            <main className={styles.page}>
                <div className={styles.card}>
                    <h1>ログイン</h1>
                    <p>
                        Googleアカウントでログインしてください。
                        <br />
                        初めてご利用の方は、ログイン後に自動で初回登録画面に進みます。
                    </p>
                    <div ref={buttonContainer} />
                    {!buttonReady && <button type="button" disabled>Googleでログイン</button>}
                    {loginFailed && <p role="alert">ログインに失敗しました</p>}
                </div>
            </main>
        </>
    );
};
