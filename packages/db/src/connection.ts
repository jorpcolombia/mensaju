import mongoose, { type ConnectOptions } from "mongoose";
import { fixDnsServers } from "./dns.js";

let connectPromise: Promise<typeof mongoose> | null = null;

/** `dbName` overrides the database in the URI, so environments can share one cluster. */
export function connectDb(uri: string, dbName?: string): Promise<typeof mongoose> {
  if (!connectPromise) {
    fixDnsServers();
    // Cast: without Node typings here, the driver types mark optional TLS fields as required.
    connectPromise = mongoose.connect(uri, dbName ? ({ dbName } as ConnectOptions) : undefined);
  }
  return connectPromise;
}

/** Fails when the database does not answer. */
export async function pingDb(): Promise<void> {
  if (!mongoose.connection.db) throw new Error("Not connected to the database");
  await mongoose.connection.db.admin().ping();
}

export async function disconnectDb(): Promise<void> {
  connectPromise = null;
  await mongoose.disconnect();
}
