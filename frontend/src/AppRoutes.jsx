import { useState } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router";
import { App } from "./top/App.jsx";
import { LoginPage } from "./login/LoginPage.jsx";
import { RegisterPage } from "./login/RegisterPage.jsx";
import { signInWithGoogle } from "./login/signInWithGoogle.js";
import { PalettesPage } from "./palettes/PalettesPage.jsx";
import { PaletteShowPage } from "./palette-show/PaletteShowPage.jsx";
import { FavoriteProvider } from "./shared/favorite/FavoriteProvider.jsx";

export const AppRoutes = () => {
    const location = useLocation();
    const [idToken, setIdToken] = useState(null);

    function handleRegister(name) {
        return signInWithGoogle(idToken, name);
    }

    return (
        <Routes>
            <Route path="/" element={<App />} />
            <Route path="/login" element={<LoginPage onRegistrationRequired={setIdToken} />} />
            <Route
                path="/register"
                element={
                    idToken ? (
                        <RegisterPage onRegister={handleRegister} />
                    ) : (
                        <Navigate
                            to="/login"
                            replace
                            state={location.state}
                        />
                    )
                }
            />
            <Route
                element={
                    <FavoriteProvider>
                        <Outlet />
                    </FavoriteProvider>
                }
            >
                <Route path="/palettes" element={<PalettesPage />} />
                <Route path="/palettes/:id" element={<PaletteShowPage />} />
            </Route>
        </Routes>
    );
};
