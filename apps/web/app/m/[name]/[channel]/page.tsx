import type { Metadata } from "next";
import { AccountLinkPage, accountLinkMetadata } from "../../../../components/AccountLinkPage";

type Props = {
  params: Promise<{ name: string; channel: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/** /m/<organization>/<channel>: an account of a verified organization. */
async function nameOf(params: Props["params"]) {
  const { name, channel } = await params;
  return `${decodeURIComponent(name)}/${decodeURIComponent(channel)}`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return accountLinkMetadata(await nameOf(params));
}

export default async function Page({ params, searchParams }: Props) {
  return <AccountLinkPage name={await nameOf(params)} query={await searchParams} />;
}
