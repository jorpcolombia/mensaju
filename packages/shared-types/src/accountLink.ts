export const LINK_NAME_MIN = 3;
export const LINK_NAME_MAX = 30;
/** What an unverified organization's accounts get: they can't choose, so nobody passes for another. */
export const RANDOM_LINK_NAME_LENGTH = 12;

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

/**
 * An account of a verified organization is linked as "<organization>/<channel>"; any other
 * account by one name. Splits the first kind: "acme/soporte" gives { organization: "acme", channel: "soporte" }.
 */
export function splitLinkName(linkName: string): { organization?: string; channel: string } {
  const slash = linkName.indexOf("/");
  return slash < 0
    ? { channel: linkName }
    : { organization: linkName.slice(0, slash), channel: linkName.slice(slash + 1) };
}

/** GET /accounts/:id/link-name?wanted=: what the link form suggests while the name is typed. */
export interface LinkNameCheckResponse {
  /** What was asked about, in small letters; absent without `wanted`. */
  wanted?: string;
  /** Whether it is valid and no other account has it, now or before. */
  available?: boolean;
  /** What goes before the name: "<organization>/" for an organization account, else "". */
  prefix: string;
  /** A free name: the wanted one made valid, or else the account's name, with -2, -3… if taken. */
  suggestion: string;
}

/** Where anyone can start a conversation with the account. Its id works too, and never changes. */
export function accountLinkPath(account: { id: string; linkName?: string }): string {
  return `/m/${account.linkName ?? account.id}`;
}
