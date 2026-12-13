import Link from "next/link";
import { Avatar } from "./Avatar";
import { BackIcon, Seal } from "./Icons";

export function ThreadHeader({
  backHref,
  title,
  subtitle,
  avatarName = title,
  avatarUrl,
  verified,
}: {
  backHref: string;
  title: string;
  subtitle?: string;
  /** Name whose initial stands in for a missing photo, when it is not the title. */
  avatarName?: string;
  avatarUrl?: string;
  verified?: boolean;
}) {
  return (
    <header className="hilo-cabeza">
      <Link className="volver" href={backHref} aria-label="Volver a los mensajes">
        <BackIcon />
      </Link>
      <Avatar name={avatarName} url={avatarUrl} />
      <div>
        <h2>
          {title} {verified && <Seal label="Verificada" />}
        </h2>
        {subtitle && <div className="muted">{subtitle}</div>}
      </div>
    </header>
  );
}
