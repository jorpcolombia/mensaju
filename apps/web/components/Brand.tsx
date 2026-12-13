import { APP_NAME } from "@messages/shared-types";
import Link from "next/link";
import { Logo } from "./Icons";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link className="marca" href={href}>
      <Logo />
      {APP_NAME.toLowerCase()}
    </Link>
  );
}
