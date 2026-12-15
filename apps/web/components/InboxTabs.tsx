"use client";

import { useT } from "./I18n";

export type InboxTab = "chats" | "requests";

/**
 * Chats, or the message requests: what accounts wrote first and the person has not accepted. Hidden
 * while there are none.
 */
export function InboxTabs({
  tab,
  requestCount,
  onTab,
}: {
  tab: InboxTab;
  requestCount: number;
  onTab: (tab: InboxTab) => void;
}) {
  const t = useT();
  if (!requestCount && tab === "chats") return null;
  return (
    <div className="pestanas" role="tablist" aria-label={t("Conversaciones")}>
      <button type="button" role="tab" aria-selected={tab === "chats"} onClick={() => onTab("chats")}>
        {t("Chats")}
      </button>
      <button type="button" role="tab" aria-selected={tab === "requests"} onClick={() => onTab("requests")}>
        {t("Solicitudes")}
        {requestCount > 0 && <span className="cuenta">{requestCount}</span>}
      </button>
    </div>
  );
}
