import { redirect } from "next/navigation";

/** The review queue is the admin home; the top bar switches to personal accounts. */
export default function AdminHomePage() {
  redirect("/admin/organizations");
}
