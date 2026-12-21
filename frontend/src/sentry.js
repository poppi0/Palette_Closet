import * as Sentry from "@sentry/react";
import { sentryEventFilter } from "./sentryEventFilter.js";

const dsn = import.meta.env.VITE_SENTRY_DSN?.trim();
const isProductionHost = window.location.hostname === "palette-closet.onrender.com";

if (import.meta.env.PROD && dsn && isProductionHost) {
    Sentry.init({
        dsn,
        environment: "production",

        // 同じエラーの連続発生も記録する
        integrations: (defaults) =>
            defaults.filter((integration) => integration.name !== "Dedupe"),

        // 個人情報・通信内容の自動収集を制限
        dataCollection: {
            userInfo: false,
            cookies: false,
            httpHeaders: false,
            httpBodies: [],
            urlQueryParams: false,
            stackFrameVariables: false,
            frameContextLines: 0,
        },

        // 操作履歴の記録を無効化
        maxBreadcrumbs: 0,

        // SDKの送信統計を無効化
        sendClientReports: false,

        // 送信前に必要な情報だけを取り出す
        beforeSend: sentryEventFilter,
    });
}
