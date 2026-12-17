/**
 * What a link to an account's page (/m/<name>) may carry: a message left written for the customer
 * (`?text=`) and the campaign it came from (`utm_source`, `utm_medium`…). When the customer opens
 * the conversation from it, the account keeps both: a link visit, which its API lists.
 */

/** The query parameters read from a link, and the field each one fills. */
export const UTM_PARAMS = {
  utm_source: "source",
  utm_medium: "medium",
  utm_campaign: "campaign",
  utm_term: "term",
  utm_content: "content",
} as const;
export type UtmParam = keyof typeof UTM_PARAMS;
export type UtmField = (typeof UTM_PARAMS)[UtmParam];
export type Utm = Partial<Record<UtmField, string>>;

/** Longer values are cut. */
export const MAX_UTM_LENGTH = 200;
/** The message left written in the conversation. */
export const MAX_LINK_TEXT_LENGTH = 4096;
export const LINK_VISITS_PAGE_SIZE = 50;

/** The UTMs of a link's query, trimmed and cut; undefined when it has none. */
export function utmFromQuery(query: Record<string, string | string[] | undefined>): Utm | undefined {
  const utm: Utm = {};
  for (const [param, field] of Object.entries(UTM_PARAMS) as [UtmParam, UtmField][]) {
    const raw = query[param];
    const value = (Array.isArray(raw) ? raw[0] : raw)?.trim().slice(0, MAX_UTM_LENGTH);
    if (value) utm[field] = value;
  }
  return Object.keys(utm).length ? utm : undefined;
}

/** The query that carries the text and the UTMs, with its "?", or "" when there is nothing. */
export function linkQuery({ text, utm }: { text?: string; utm?: Utm }): string {
  const params = new URLSearchParams();
  if (text?.trim()) params.set("text", text.trim());
  for (const [param, field] of Object.entries(UTM_PARAMS) as [UtmParam, UtmField][]) {
    const value = utm?.[field]?.trim();
    if (value) params.set(param, value);
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

/** Sent with `POST /conversations` by the page of the link the customer came through. */
export interface LinkVisitInput {
  /** The link's name as it was opened: "dolarhoy-co", "acme/ventas", or the account's id. */
  link?: string;
  text?: string;
  utm?: Utm;
}

/** A customer opening the conversation from the account's link. */
export interface LinkVisit {
  id: string;
  accountId: string;
  conversationId: string;
  customerId: string;
  link?: string;
  /** The message the link left written. The customer may have changed it, or not sent it. */
  text?: string;
  utm?: Utm;
  createdAt: string;
}

/** `GET /link-visits`, newest first. */
export interface ListLinkVisitsResponse {
  visits: LinkVisit[];
  /** Pass it as `before` for the next page. */
  nextCursor?: string;
}
