export const MAX_WEBSITES = 5;

/** A web address ready to be a link, or null. "miempresa.com" is enough; only http and https are let in. */
export function websiteUrl(text: string): string | null {
  const typed = text.trim();
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(typed) && !/^[^/:]+:\d/.test(typed) ? typed : `https://${typed}`);
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) return null;
    return url.hostname.includes(".") && url.href.length <= 2048 ? url.href : null;
  } catch {
    return null;
  }
}

/** Without what everybody knows: "miempresa.com/tienda". */
export const websiteLabel = (url: string): string => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
