import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import { App } from "./top/App.jsx";
import { LoginPage } from "./login/LoginPage.jsx";
import { PalettesPage } from "./palettes/PalettesPage.jsx";
import { PaletteShowPage } from "./palette-show/PaletteShowPage.jsx";

createRoot(document.getElementById("root")).render(
    <BrowserRouter>
        <Routes>
            <Route path="/" element={<App />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/palettes" element={<PalettesPage />} />
            <Route path="/palettes/:id" element={<PaletteShowPage />} />
        </Routes>
    </BrowserRouter>
);
