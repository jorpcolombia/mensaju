import type { AccountPermission, Conversation, OrgRole } from "@messages/shared-types";

const LOCALE = "es-CO";

export const PERMISSION_LABELS: Record<AccountPermission, string> = {
  "messages:read": "Leer mensajes",
  "messages:send": "Enviar mensajes",
};

export const ROLE_LABELS: Record<OrgRole, string> = { admin: "Admin", member: "Miembro" };

export function permissionsText(permissions: AccountPermission[]): string {
  if (permissions.length > 1) return "Leer y enviar mensajes";
  return permissions[0] ? PERMISSION_LABELS[permissions[0]] : "Sin permisos";
}

/** The API does not tell staff who the customer is; until they name them, a thread gets a short stable label. */
export function customerLabel({ customerName, customerId }: Conversation) {
  const code = customerId.slice(-4).toUpperCase();
  return customerName
    ? { title: customerName, avatarName: customerName }
    : { title: `Cliente ${code}`, avatarName: code };
}

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(LOCALE, { day: "numeric", month: "short", year: "numeric" });
export const formatDateTime = (iso: string) =>
  `${formatDate(iso)}, ${formatTime(iso)}`;
export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString(LOCALE, { hour: "numeric", minute: "2-digit" });

/** "Hoy", "Ayer" or the full date, for separators inside a thread. */
export function formatDay(iso: string): string {
  const date = new Date(iso);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (date.toDateString() === new Date().toDateString()) return "Hoy";
  if (date.toDateString() === yesterday.toDateString()) return "Ayer";
  return date.toLocaleDateString(LOCALE, { weekday: "long", day: "numeric", month: "long" });
}

/** Time for today's messages, otherwise a short date; used in conversation lists. */
export function formatListTime(iso: string): string {
  const date = new Date(iso);
  if (date.toDateString() === new Date().toDateString()) return formatTime(iso);
  return date.toLocaleDateString(LOCALE, { day: "numeric", month: "short" });
}
