import { HeartIcon } from "./HeartIcon.jsx";
import styles from "./FavoriteButton.module.css";

export const FavoriteButton = ({ favorited }) => {
    return (
        <button
            type="button"
            className={styles.button}
            aria-label={favorited ? "お気に入り解除" : "お気に入り登録"}
        >
            <HeartIcon filled={favorited} />
        </button>
    );
};
