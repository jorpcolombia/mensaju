/**
 * Light or dark. The choice is kept in a cookie so the server writes it on <html> and the page arrives in it;
 * without one the app follows the system, which only the browser knows, so THEME_SCRIPT decides it before the
 * page is painted and again whenever the system changes.
 */
export const THEME_COOKIE = "theme";

export type Theme = "light" | "dark";
export type ThemeChoice = Theme | "system";

export const isTheme = (value: unknown): value is Theme => value === "light" || value === "dark";

const CHANGED = "theme-changed";

/** Runs first thing in <head>: sets data-theme from the cookie, or from the system when there is none. */
export const THEME_SCRIPT = `(() => {
  const root = document.documentElement;
  const system = matchMedia("(prefers-color-scheme: dark)");
  const apply = () => {
    const chosen = /(?:^|; )${THEME_COOKIE}=(light|dark)(?:;|$)/.exec(document.cookie);
    root.dataset.theme = chosen ? chosen[1] : system.matches ? "dark" : "light";
  };
  apply();
  system.addEventListener("change", apply);
  addEventListener("${CHANGED}", apply);
})();`;

const YEAR = 365 * 24 * 60 * 60;

export function readThemeChoice(): ThemeChoice {
  const value = document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(`${THEME_COOKIE}=`))
    ?.slice(THEME_COOKIE.length + 1);
  return isTheme(value) ? value : "system";
}

/** Changes the theme at once, without reloading: only the colour tokens in globals.css depend on it. */
export function chooseTheme(choice: ThemeChoice) {
  document.cookie =
    choice === "system"
      ? `${THEME_COOKIE}=; path=/; max-age=0; samesite=lax`
      : `${THEME_COOKIE}=${choice}; path=/; max-age=${YEAR}; samesite=lax`;
  dispatchEvent(new Event(CHANGED));
}
