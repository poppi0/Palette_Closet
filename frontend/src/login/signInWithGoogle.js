const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3000";

export async function signInWithGoogle(idToken, name) {
    const response = await fetch(`${apiUrl}/api/auth/google`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_token: idToken, name }),
    });

    if (!response.ok) {
        const error = new Error(`Google認証のリクエストに失敗しました (${response.status})`);
        error.status = response.status;

        if (response.status === 422) {
            const body = await response.json().catch(() => null);
            error.code = body?.code;
        }

        throw error;
    }

    return response.json();
}
