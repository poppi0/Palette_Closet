import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { Header } from "../shared/Header.jsx";
import styles from "./RegisterPage.module.css";

function getRegistrationErrorMessage(error) {
    if (error.code === "name_required") {
        return "名前を入力してください";
    }
    if (error.code === "invalid_name") {
        return "名前に使えない文字が含まれています";
    }
    return "登録できませんでした。もう一度お試しください";
}

export const RegisterPage = ({ onRegister }) => {
    const navigate = useNavigate();
    const location = useLocation();
    const returnTo = location.state?.returnTo;
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");

    function handleSubmit(event) {
        event.preventDefault();

        const form = event.currentTarget;
        const name = new FormData(form).get("name");
        registerName(name, form);
    }

    async function registerName(name, form) {
        if (isSubmitting) return;

        setIsSubmitting(true);
        setErrorMessage("");

        try {
            const user = await onRegister(name);
            if (!user?.id) {
                throw new Error("登録を完了できませんでした");
            }

            if (form.isConnected) {
                navigate(returnTo ?? "/", {
                    replace: Boolean(returnTo),
                });
            }
        } catch (error) {
            if (!form.isConnected) return;

            setErrorMessage(getRegistrationErrorMessage(error));
            setIsSubmitting(false);
        }
    }

    return (
        <>
            <Header />
            <main className={styles.page}>
                <div className={styles.card}>
                    <h1>初回登録</h1>
                    <p>アプリで使用する名前を入力してください。</p>
                    <form className={styles.form} onSubmit={handleSubmit}>
                        <label className={styles.field}>
                            名前
                            <input type="text" name="name" />
                        </label>
                        <button type="submit" className={styles.submit} disabled={isSubmitting}>
                            登録
                        </button>
                        {errorMessage && <p role="alert">{errorMessage}</p>}
                    </form>
                </div>
            </main>
        </>
    );
};
