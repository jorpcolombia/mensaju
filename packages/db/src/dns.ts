import dns from "node:dns";

const FALLBACK_SERVERS = ["1.1.1.1", "8.8.8.8"];

// This package has no Node typings; this is all it needs of them.
const { process, console } = globalThis as unknown as {
  process: { platform: string; env: Record<string, string | undefined> };
  console: { warn(message: string): void };
};
const { platform, env } = process;

/**
 * On Windows, Node's own resolver (the one `mongodb+srv://` needs for its SRV lookup) sometimes finds
 * no DNS server, for example with some VPNs on, and falls back to 127.0.0.1, where nothing answers.
 * The system's resolver keeps working, so only the SRV lookup fails. In that case use `DNS_SERVERS`
 * (comma-separated) or public resolvers. Anywhere else nothing changes.
 */
export function fixDnsServers(): void {
  const configured = env.DNS_SERVERS?.split(",").map((s) => s.trim()).filter(Boolean);
  if (configured?.length) {
    dns.setServers(configured);
    return;
  }
  const current = dns.getServers();
  if (platform === "win32" && current.length === 1 && current[0] === "127.0.0.1") {
    dns.setServers(FALLBACK_SERVERS);
    console.warn(`Node found no DNS server; using ${FALLBACK_SERVERS.join(", ")} (set DNS_SERVERS to choose).`);
  }
}
