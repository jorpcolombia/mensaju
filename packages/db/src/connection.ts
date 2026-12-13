import mongoose, { type ConnectOptions } from "mongoose";

let connectPromise: Promise<typeof mongoose> | null = null;

/** `dbName` overrides the database in the URI, so environments can share one cluster. */
export function connectDb(uri: string, dbName?: string): Promise<typeof mongoose> {
  if (!connectPromise) {
    // Cast: without Node typings here, the driver types mark optional TLS fields as required.
    connectPromise = mongoose.connect(uri, dbName ? ({ dbName } as ConnectOptions) : undefined);
  }
  return connectPromise;
}
