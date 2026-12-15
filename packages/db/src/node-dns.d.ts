// The part of Node's typings that dns.ts uses (this package does not depend on @types/node).
declare module "node:dns" {
  const dns: { getServers(): string[]; setServers(servers: readonly string[]): void };
  export default dns;
}
