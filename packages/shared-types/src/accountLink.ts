export const LINK_NAME_MIN = 3;
export const LINK_NAME_MAX = 30;

/** Small letters, numbers and hyphens inside. Never what could be an account's id, which also opens its link. */
export function isLinkName(name: string): boolean {
  return (
    name.length >= LINK_NAME_MIN &&
    name.length <= LINK_NAME_MAX &&
    /^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) &&
    !/^[0-9a-f]{24}$/.test(name)
  );
}

/** Turns any text into what a link accepts: "Clínica Norte" gives "clinica-norte". */
export function toLinkName(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, LINK_NAME_MAX)
    .replace(/^-|-$/g, "");
}

/** Where anyone can start a conversation with the account. Its id works too, and never changes. */
export function accountLinkPath(account: { id: string; linkName?: string }): string {
  return `/m/${account.linkName ?? account.id}`;
}
