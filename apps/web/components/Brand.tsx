import { APP_NAME } from "@messages/shared-types";
import Link from "next/link";
import { Wordmark } from "./Icons";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link className="marca" href={href} aria-label={APP_NAME}>
      <Wordmark />
    </Link>
  );
}
