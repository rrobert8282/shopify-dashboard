export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "shopify-dashboard-theme";

/** Runs before the first paint, so the saved theme never flashes. */
export const THEME_SCRIPT = `
  (() => {
    let theme = "light";
    try {
      const saved = localStorage.getItem("${THEME_STORAGE_KEY}");
      const system = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
      theme = saved === "light" || saved === "dark" ? saved : system;
    } catch {}

    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  })();
`;
