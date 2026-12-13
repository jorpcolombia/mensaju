"use client";

import type { MyAccount } from "@messages/shared-types";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useClerkPhoto, useMe } from "../lib/me";
import { setScope, useScope, type Scope } from "../lib/scope";
import { Avatar } from "./Avatar";
import { ChevronIcon, GearIcon } from "./Icons";

/** Menu to move between organizations and accounts, with the settings of each one beside it. */
export function AccountSwitcher() {
  const router = useRouter();
  const { me } = useMe();
  useClerkPhoto();
  const scope = useScope(me);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!me) return null;

  const organization = scope?.type === "organization" && me.memberships.find((m) => m.organization.id === scope.id)?.organization;
  const account = scope?.type === "account" && me.accounts.find((a) => a.id === scope.id);
  const current = organization || account || null;
  const personal = me.accounts.filter((a) => a.ownerType === "individual");
  const empty = me.memberships.length === 0 && me.accounts.length === 0;

  function choose(next: Scope) {
    setScope(next);
    setOpen(false);
    router.push("/conversations");
  }

  const option = (next: Scope, name: string, detail: string, avatarUrl?: string) => (
    <button
      type="button"
      className="selector-opcion"
      aria-current={next?.id === scope?.id ? "true" : undefined}
      onClick={() => choose(next)}
    >
      {next && <Avatar name={name} url={avatarUrl} />}
      <span>
        <strong className="recorta">{name}</strong>
        <span className="recorta muted">{detail}</span>
      </span>
    </button>
  );
  /** `subject` says whether it is the organization or the account: they often share the name. */
  const settings = (href: string, subject: string) => (
    <Link className="selector-ajustes" href={href} aria-label={`Configuración de ${subject}`} onClick={() => setOpen(false)}>
      <GearIcon />
    </Link>
  );
  const accountRow = (a: MyAccount, detail: string) => (
    <li key={a.id}>
      {option({ type: "account", id: a.id }, a.name, detail, a.avatarUrl)}
      {a.canManage && settings(`/panel/accounts/${a.id}`, `la cuenta ${a.name}`)}
    </li>
  );

  return (
    <div className="selector" ref={root}>
      <button
        type="button"
        ref={button}
        className="selector-boton"
        aria-expanded={open}
        aria-label={`Cambiar de cuenta. Ahora: ${current?.name ?? "Todas las cuentas"}`}
        onClick={() => setOpen(!open)}
      >
        {current && <Avatar name={current.name} url={current.avatarUrl} />}
        <span className="recorta">{current?.name ?? "Todas las cuentas"}</span>
        <ChevronIcon />
      </button>
      {open && (
        <div className="selector-menu">
          {empty ? (
            <p className="muted">Aún no tienes organizaciones ni cuentas.</p>
          ) : (
            <ul>
              <li>{option(null, "Todas las cuentas", "Los mensajes de todas juntas")}</li>
            </ul>
          )}
          {me.memberships.map(({ organization: o }) => (
            <ul key={o.id} aria-label={o.name}>
              <li>
                {option({ type: "organization", id: o.id }, o.name, "Organización", o.avatarUrl)}
                {settings(`/panel/organizations/${o.id}`, `la organización ${o.name}`)}
              </li>
              {me.accounts.filter((a) => a.organizationId === o.id).map((a) => accountRow(a, `Cuenta de ${o.name}`))}
            </ul>
          ))}
          {personal.length > 0 && <ul>{personal.map((a) => accountRow(a, "Cuenta personal"))}</ul>}
          <Link className="btn small" href="/panel" onClick={() => setOpen(false)}>
            Crear o ver organizaciones
          </Link>
        </div>
      )}
    </div>
  );
}
