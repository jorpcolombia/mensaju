/**
 * Light or dark, chosen in the account's options (Clerk's account window for the team, /account for customers).
 * Until someone chooses, it is light. The choice is kept in a cookie so the server writes it on <html> and the
 * page arrives in it; "system" follows the device, which only the browser knows, so THEME_SCRIPT decides it
 * before the page is painted and again whenever the device changes.
 */
export const THEME_COOKIE = "theme";

export type Theme = "light" | "dark";
export type ThemeChoice = Theme | "system";

export const isThemeChoice = (value: unknown): value is ThemeChoice =>
  value === "light" || value === "dark" || value === "system";

/** What the server can write on <html>: the theme itself, or nothing when the device decides it. */
export const serverTheme = (cookie: string | undefined): Theme | undefined =>
  cookie === "dark" ? "dark" : cookie === "system" ? undefined : "light";

const CHANGED = "theme-changed";

/** Runs first thing in <head>: sets data-theme from the cookie, light without one. */
export const THEME_SCRIPT = `(() => {
  const root = document.documentElement;
  const device = matchMedia("(prefers-color-scheme: dark)");
  const apply = () => {
    const chosen = /(?:^|; )${THEME_COOKIE}=(light|dark|system)(?:;|$)/.exec(document.cookie)?.[1] ?? "light";
    root.dataset.theme = chosen === "system" ? (device.matches ? "dark" : "light") : chosen;
  };
  apply();
  device.addEventListener("change", apply);
  addEventListener("${CHANGED}", apply);
})();`;

const YEAR = 365 * 24 * 60 * 60;

export function readThemeChoice(): ThemeChoice {
  const value = document.cookie
    .split("; ")
    .find((cookie) => cookie.startsWith(`${THEME_COOKIE}=`))
    ?.slice(THEME_COOKIE.length + 1);
  return isThemeChoice(value) ? value : "light";
}

/** Changes the theme at once, without reloading: only the colour tokens in globals.css depend on it. */
export function chooseTheme(choice: ThemeChoice) {
  document.cookie = `${THEME_COOKIE}=${choice}; path=/; max-age=${YEAR}; samesite=lax`;
  dispatchEvent(new Event(CHANGED));
}
