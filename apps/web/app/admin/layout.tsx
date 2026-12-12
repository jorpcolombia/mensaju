import type { ReactNode } from "react";
import "../panel/panel.css";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <div className="panel">{children}</div>;
}
