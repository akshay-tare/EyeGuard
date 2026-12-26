import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { BreakOverlay } from "./BreakOverlay";

const isOverlay = window.location.hash.includes("break-overlay");

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    {isOverlay ? <BreakOverlay /> : <App />}
  </React.StrictMode>,
);
