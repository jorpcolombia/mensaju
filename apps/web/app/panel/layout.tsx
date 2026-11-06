import { SignedIn, SignedOut, SignInButton, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import type { ReactNode } from "react";
import "./panel.css";

export default function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <div className="panel">
      <SignedOut>
        <p>Sign in to manage your organizations and accounts.</p>
        <SignInButton />
      </SignedOut>
      <SignedIn>
        <div className="row">
          <Link href="/">Home</Link>
          <Link href="/panel">My panel</Link>
          <Link href="/conversations">Conversations</Link>
          <span className="spacer" />
          <UserButton />
        </div>
        {children}
      </SignedIn>
    </div>
  );
}
