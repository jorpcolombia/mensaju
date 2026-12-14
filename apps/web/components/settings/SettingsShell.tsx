"use client";

import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { apiFetch } from "../../lib/api";
import { friendlyError } from "../../lib/errors";
import { useMe } from "../../lib/me";
import { useT } from "../I18n";

type Message = { text: string; error?: boolean };

/**
 * What every settings area needs: the thing being configured, calls to change it, and one
 * message for how the last change went. `fetchData` loads it; `run` performs a change and reloads.
 */
export function useSettings<T>(fetchData: (token: string | null) => Promise<T>) {
  const t = useT();
  const { getToken } = useAuth();
  const { reload: reloadMe } = useMe();
  const pathname = usePathname();
  const [data, setData] = useState<T | null>(null);
  const [message, setMessage] = useState<Message | null>(null);

  const fail = (err: unknown) => setMessage({ text: friendlyError(t, err), error: true });
  const load = async () => setData(await fetchData(await getToken()));

  useEffect(() => {
    load().catch(fail);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // A message belongs to the section where it happened.
  useEffect(() => setMessage(null), [pathname]);

  const call = async <R,>(path: string, method = "GET", body?: unknown) =>
    apiFetch<R>(path, await getToken(), { method, body: body ? JSON.stringify(body) : undefined });

  async function run(action: () => Promise<unknown>, ok?: string) {
    setMessage(null);
    try {
      await action();
      // The account menu shows names and photos too.
      await Promise.all([load(), reloadMe()]);
      if (ok) setMessage({ text: ok });
    } catch (err) {
      fail(err);
    }
  }

  return { data, message, setMessage, fail, call, run, getToken };
}

export type SettingsActions = Pick<
  ReturnType<typeof useSettings<unknown>>,
  "call" | "run" | "fail" | "setMessage" | "getToken"
>;

/** Settings page: the sections on the left, the open one on the right. */
export function SettingsShell({
  sections,
  header,
  message,
  children,
}: {
  sections: { href: string; label: string }[];
  header: ReactNode;
  message: Message | null;
  children: ReactNode;
}) {
  const t = useT();
  const pathname = usePathname();
  return (
    <main>
      {header}
      <div className="ajustes">
        <nav className="lateral" aria-label={t("Configuración")}>
          {sections.map(({ href, label }) => (
            <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </nav>
        <div>
          {message && (
            <p className={message.error ? "alert" : "ok"} role={message.error ? "alert" : "status"}>
              {message.text}
            </p>
          )}
          {children}
        </div>
      </div>
    </main>
  );
}

/** Shown until the settings load, or instead of them when they can't. */
export function SettingsPending({ message }: { message: Message | null }) {
  const t = useT();
  return message?.error ? (
    <p className="alert" role="alert">
      {message.text}
    </p>
  ) : (
    <p className="muted">{t("Cargando…")}</p>
  );
}
