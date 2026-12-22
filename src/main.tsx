import { createRoot } from "react-dom/client";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-400-italic.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/space-grotesk/latin-500.css";
import "@fontsource/space-grotesk/latin-700.css";
import "@fontsource/special-elite/latin-400.css";
import "@fontsource/im-fell-english-sc/latin-400.css";
import "./app/styles/index.css";
import { App } from "./app/App";
import { initializeLanguage } from "./components/LanguageSelect";
import { preloadTerrain } from "./features/map/atlas";

void preloadTerrain();
initializeLanguage();
createRoot(document.getElementById("root")!).render(<App />);
