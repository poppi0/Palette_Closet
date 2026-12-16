import { HeartIcon } from "./HeartIcon.jsx";
import styles from "./FavoriteButton.module.css";

export const FavoriteButton = () => {
    return (
        <button
            type="button"
            className={styles.button}
            aria-label="お気に入り登録"
        >
            <HeartIcon />
        </button>
    );
};
