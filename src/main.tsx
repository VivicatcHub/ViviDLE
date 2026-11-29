import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import { App } from "@/App";
import { DatasetIndexProvider } from "@/data/DatasetProvider";
// Side-effecting: sets up i18next before the first render, so nothing paints
// in the wrong language.
import "@/i18n";
import "@/index.css";

const container = document.getElementById("root");
if (!container) throw new Error("#root is missing from index.html");

createRoot(container).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <DatasetIndexProvider>
        <App />
      </DatasetIndexProvider>
    </BrowserRouter>
  </StrictMode>,
);
