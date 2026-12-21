import * as Sentry from "@sentry/react";

const dsn = import.meta.env.VITE_SENTRY_DSN?.trim();
const isProductionHost = window.location.hostname === "palette-closet.onrender.com";

if (import.meta.env.PROD && dsn && isProductionHost) {
    Sentry.init({
        dsn,
        environment: "production",

        // 利用者のIPアドレスの自動取得を無効化
        dataCollection: {
            userInfo: false,
        },

        // 送信情報の制限が完成するまで外部送信を停止
        enabled: false,
    });
}
