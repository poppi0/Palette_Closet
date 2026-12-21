const SCREEN_NAMES = {
    "/": "トップ",
    "/login": "ログイン",
    "/register": "初回登録",
    "/palettes": "配色一覧",
};

const SAFE_ERROR_TYPES = [
    "Error",
    "TypeError",
    "ReferenceError",
    "RangeError",
    "SyntaxError",
];

function getScreenName(pathname) {
    if (/^\/palettes\/\d+$/.test(pathname)) {
        return "配色詳細";
    }

    return SCREEN_NAMES[pathname];
}

function getAppFilename(filename) {
    if (!filename) return null;

    try {
        const url = new URL(filename);

        if (url.origin !== window.location.origin) return null;
        if (!/^\/assets\/[\w.-]+\.js$/.test(url.pathname)) return null;

        return url.origin + url.pathname;
    } catch {
        return null;
    }
}

function getAppFrames(exception) {
    const frames = exception.stacktrace?.frames ?? [];

    // エラーの発生位置が自サイトのJavaScriptでなければ除外
    const errorFrame = frames.at(-1);
    if (!getAppFilename(errorFrame?.filename)) return [];

    return frames
        .map((frame) => {
            const filename = getAppFilename(frame.filename);
            if (!filename) return null;

            return {
                filename,
                lineno: frame.lineno,
                colno: frame.colno,
                in_app: true,
            };
        })
        .filter(Boolean)
        .slice(-5);
}

function getDebugImages(event, frames) {
    const images = event.debug_meta?.images ?? [];

    return images
        .map((image) => {
            if (image.type !== "sourcemap") return null;

            const filename = getAppFilename(image.code_file);
            if (!filename) return null;

            if (!frames.some((frame) => frame.filename === filename)) return null;
            if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(image.debug_id)) return null;

            return {
                type: "sourcemap",
                code_file: filename,
                debug_id: image.debug_id,
            };
        })
        .filter(Boolean);
}

export function sentryEventFilter(event) {
    const exception = event.exception?.values?.at(-1);
    if (!exception) return null;

    const frames = getAppFrames(exception);
    if (frames.length === 0) return null;

    const screenName = getScreenName(window.location.pathname);
    const debugImages = getDebugImages(event, frames);

    const errorType = SAFE_ERROR_TYPES.includes(exception.type)
        ? exception.type
        : "Error";

    return {
        event_id: event.event_id,
        timestamp: event.timestamp,
        platform: "javascript",
        environment: "production",
        level: "error",

        exception: {
            values: [{
                type: errorType,
                value: "Reactでエラーが発生しました",
                stacktrace: { frames },
            }],
        },

        tags: screenName ? { screen: screenName } : {},

        ...(debugImages.length > 0 && {
            debug_meta: { images: debugImages },
        }),
    };
}
