/** Theme constants shared by the server-rendered layout and the client store. */

export type Theme = "light" | "dark";

export const THEME_KEY = "alesa:theme";
export const THEME_COLOR: Record<Theme, string> = { light: "#ffffff", dark: "#000000" };

/**
 * Inlined in <head> so the theme is set before first paint:
 * the stored choice first, otherwise the system setting.
 */
export const THEME_BOOT_SCRIPT = `(function(){var t;try{t=localStorage.getItem(${JSON.stringify(
  THEME_KEY,
)})}catch(e){}if(t!=="light"&&t!=="dark"){t=window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.dataset.theme=t})()`;
