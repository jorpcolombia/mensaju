/** The site's public address, as WEB_BASE_URL says (the API builds its links with the same variable). */
export const siteUrl = () => new URL(process.env.WEB_BASE_URL || "http://localhost:3000");
