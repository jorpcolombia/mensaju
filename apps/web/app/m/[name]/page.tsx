import type { Metadata } from "next";
import { AccountLinkPage, accountLinkMetadata } from "../../../components/AccountLinkPage";

type Props = {
  params: Promise<{ name: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** /m/<name>: an individual account, an unverified organization's (random), or any by its id. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return accountLinkMetadata(decodeURIComponent((await params).name));
}

export default async function Page({ params, searchParams }: Props) {
  return (
    <AccountLinkPage
      name={decodeURIComponent((await params).name)}
      query={await searchParams}
    />
  );
}
