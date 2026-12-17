import { Customer, User } from "@messages/db";
import { fullNameOf, pickDisplayName } from "./clerkUsers.js";
import { removeUser } from "./users.js";

/** The slice of a Clerk `user.*` webhook payload we use. */
export interface ClerkUserEventData {
  id: string;
  first_name?: string | null;
  last_name?: string | null;
  username?: string | null;
  image_url?: string | null;
  /** False when `image_url` is the one Clerk generates for people without a photo. */
  has_image?: boolean;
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

const imageUrlOf = (data: ClerkUserEventData) => (data.has_image && data.image_url) || undefined;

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
        {
          $setOnInsert: {
            clerkUserId: data.id,
            displayName: displayNameOf(data),
            imageUrl: imageUrlOf(data),
          },
        },
        { upsert: true },
      );
      break;
    case "user.updated": {
      const imageUrl = imageUrlOf(data);
      await User.findOneAndUpdate(
        { clerkUserId: data.id },
        {
          $set: { displayName: displayNameOf(data), ...(imageUrl ? { imageUrl } : {}) },
          ...(imageUrl ? {} : { $unset: { imageUrl: 1 } }),
          $setOnInsert: { clerkUserId: data.id },
        },
        { upsert: true },
      );
      // The customer they are, if any, shows the name they now have.
      const fullName = fullNameOf(data.first_name, data.last_name);
      await Customer.updateOne(
        { authProviders: { $elemMatch: { provider: "clerk", providerUserId: data.id } } },
        fullName ? { $set: { displayName: fullName } } : { $unset: { displayName: 1 } },
      );
      break;
    }
    case "user.deleted":
      await removeUser(data.id);
      break;
  }
}
