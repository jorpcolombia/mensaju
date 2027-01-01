"use client";

import type { Conversation } from "@messages/shared-types";
import { createContext, useContext } from "react";
import type { OwnCustomer } from "../lib/ownCustomer";

/**
 * The conversations where the person is the customer, as the inbox around them has them: the one of
 * a signed-in user (beside their accounts) or the one of someone who entered with their phone alone.
 */
export interface ReceivedInbox {
  status: OwnCustomer["status"];
  /** Chats and requests: whichever the open thread is. */
  conversations: Conversation[];
  getToken: () => Promise<string | null>;
  /** They accepted, blocked or reported an account that writes to them. */
  refresh: () => void;
}

export const ReceivedContext = createContext<ReceivedInbox>({
  status: "loading",
  conversations: [],
  getToken: async () => null,
  refresh: () => {},
});
export const useReceivedInbox = () => useContext(ReceivedContext);

/** Where a conversation in which the person is the customer opens. */
export const receivedHref = (id: string) => `/conversations/received/${id}`;

/** Where a signed-in user confirms their phone, to see what is written to it. */
export const PHONE_HREF = "/conversations/phone";
