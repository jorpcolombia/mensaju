import { AdminSearch } from "../../../components/admin/AdminSearch";

type Props = { searchParams: Promise<{ q?: string | string[] }> };

export default async function AdminSearchPage({ searchParams }: Props) {
  const { q } = await searchParams;
  return <AdminSearch initial={typeof q === "string" ? q : ""} />;
}
