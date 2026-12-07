const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3000";

export async function signInWithGoogle(idToken) {
    const response = await fetch(`${apiUrl}/api/auth/google`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id_token: idToken }),
    });

    if (!response.ok) {
        throw new Error(`ログインに失敗しました (${response.status})`);
    }

    return response.json();
}
