const apiUrl = import.meta.env.VITE_API_URL || "http://localhost:3000";

export async function requestFavorite(paletteId, method) {
    const response = await fetch(`${apiUrl}/api/favorite`, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ palette_id: paletteId }),
    });

    return response;
}
