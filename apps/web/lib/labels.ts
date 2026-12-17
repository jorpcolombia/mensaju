import type { AccountPermission, ApiTokenScope, Conversation, OrgRole } from "@messages/shared-types";
import type { T, Text } from "./i18n";

export const PERMISSION_LABELS: Record<AccountPermission, Text> = {
  "messages:read": "Leer mensajes",
  "messages:send": "Enviar mensajes",
};

export const SCOPE_LABELS: Record<ApiTokenScope, Text> = {
  ...PERMISSION_LABELS,
  "profile:write": "Editar el perfil",
};

export const ROLE_LABELS: Record<OrgRole, Text> = { admin: "Admin", member: "Miembro" };

export function permissionsText(t: T, permissions: AccountPermission[]): string {
  if (permissions.length > 1) return t("Leer y enviar mensajes");
  return t(permissions[0] ? PERMISSION_LABELS[permissions[0]] : "Sin permisos");
}

/**
 * What the team called the customer, else the name in their profile, else the phone the team wrote to,
 * else a short stable label.
 */
export function customerLabel(t: T, { customerName, customerProfileName, customerPhone, customerId }: Conversation) {
  const name = customerName ?? customerProfileName;
  const code = customerId.slice(-4).toUpperCase();
  if (name) return { title: name, avatarName: name };
  return { title: customerPhone ?? t("Cliente {0}", code), avatarName: code };
}

export const formatDate = (t: T, iso: string) =>
  new Date(iso).toLocaleDateString(t.locale, { day: "numeric", month: "short", year: "numeric" });
export const formatTime = (t: T, iso: string) =>
  new Date(iso).toLocaleTimeString(t.locale, { hour: "numeric", minute: "2-digit" });
export const formatDateTime = (t: T, iso: string) => `${formatDate(t, iso)}, ${formatTime(t, iso)}`;

/** "Hoy", "Ayer" or the full date, for separators inside a thread. */
export function formatDay(t: T, iso: string): string {
  const date = new Date(iso);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (date.toDateString() === new Date().toDateString()) return t("Hoy");
  if (date.toDateString() === yesterday.toDateString()) return t("Ayer");
  return date.toLocaleDateString(t.locale, { weekday: "long", day: "numeric", month: "long" });
}

/** "últ. vez hoy a las 10:20", as WhatsApp says when someone was last here. */
export function formatLastSeen(t: T, iso: string): string {
  const date = new Date(iso);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const time = formatTime(t, iso);
  if (date.toDateString() === new Date().toDateString()) return t("últ. vez hoy a las {0}", time);
  if (date.toDateString() === yesterday.toDateString()) return t("últ. vez ayer a las {0}", time);
  return t("últ. vez el {0}", formatDate(t, iso));
}

/** Time for today's messages, otherwise a short date; used in conversation lists. */
export function formatListTime(t: T, iso: string): string {
  const date = new Date(iso);
  if (date.toDateString() === new Date().toDateString()) return formatTime(t, iso);
  return date.toLocaleDateString(t.locale, { day: "numeric", month: "short" });
}
