import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";

const root = document.getElementById("root");

if (!root) {
  throw new Error("Root element not found");
}

if (root.hasAttribute("data-ssr-fallback")) {
  root.replaceChildren();
  root.removeAttribute("data-ssr-fallback");
}
delete document.documentElement.dataset.jsBoot;

createRoot(root).render(<App />);
