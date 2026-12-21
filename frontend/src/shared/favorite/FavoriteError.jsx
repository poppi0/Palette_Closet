import styles from "./FavoriteError.module.css";

export const FavoriteError = ({ message }) => {
    if (!message) {
        return null;
    }

    return (
        <p className={styles.error} role="alert">
            {message}
        </p>
    );
};
