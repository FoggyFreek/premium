import { createRoot } from "react-dom/client";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-400-italic.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/space-grotesk/latin-500.css";
import "@fontsource/space-grotesk/latin-700.css";
import "@fontsource/special-elite/latin-400.css";
import "@fontsource/im-fell-english-sc/latin-400.css";
import "./prevention.css";
import "./style.css";
import "./underwriting.css";
import "./campaign.css";
import "./reinsurance.css";
import "./timeline.css";
import "./annual.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(<App />);
