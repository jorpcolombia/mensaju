import { User } from "@messages/db";
import { pickDisplayName } from "./clerkUsers.js";
import { removeUser } from "./users.js";

/** The slice of a Clerk `user.*` webhook payload we use. */
export interface ClerkUserEventData {
  id: string;
  first_name?: string | null;
  last_name?: string | null;
  username?: string | null;
  email_addresses?: { email_address: string }[];
}

function displayNameOf(data: ClerkUserEventData): string {
  return pickDisplayName({
    firstName: data.first_name,
    lastName: data.last_name,
    username: data.username,
    email: data.email_addresses?.[0]?.email_address,
    fallback: data.id,
  });
}

/** Applies a verified Clerk webhook event to our own records. Unknown event types are ignored. */
export async function handleClerkEvent(event: {
  type: string;
  data: ClerkUserEventData;
}): Promise<void> {
  const { data } = event;
  switch (event.type) {
    case "user.created":
      await User.findOneAndUpdate(
        { clerkUserId: data.id },
        { $setOnInsert: { clerkUserId: data.id, displayName: displayNameOf(data) } },
        { upsert: true },
      );
      break;
    case "user.updated":
      await User.findOneAndUpdate(
        { clerkUserId: data.id },
        { $set: { displayName: displayNameOf(data) }, $setOnInsert: { clerkUserId: data.id } },
        { upsert: true },
      );
      break;
    case "user.deleted":
      await removeUser(data.id);
      break;
  }
}
