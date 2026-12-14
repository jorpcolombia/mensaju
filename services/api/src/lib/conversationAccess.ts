import type { Request } from "express";
import { Types } from "mongoose";
import { Account, Conversation } from "@messages/db";
import type { AccountPermission } from "@messages/shared-types";
import { getUserAccountAccess, listUserAccounts } from "./accessControl.js";
import { HttpError } from "./httpError.js";

/** Whether the requester (user or API token) holds `permission` on the account. */
export async function staffHasPermission(
  req: Request,
  account: Parameters<typeof getUserAccountAccess>[1] & { _id: Parameters<typeof getUserAccountAccess>[2] },
  permission: AccountPermission,
): Promise<boolean> {
  if (req.apiToken) {
    return (
      String(req.apiToken.accountId) === String(account._id) &&
      req.apiToken.scopes.includes(permission)
    );
  }
  if (req.user) {
    const access = await getUserAccountAccess(req.user._id, account, account._id);
    return Boolean(access?.permissions.includes(permission));
  }
  return false;
}

/** Ids of the accounts on which the requester (user or API token) holds `permission`. */
export async function staffAccountIds(
  req: Request,
  permission: AccountPermission,
): Promise<string[]> {
  if (req.apiToken) {
    return req.apiToken.scopes.includes(permission) ? [String(req.apiToken.accountId)] : [];
  }
  if (req.user) {
    return (await listUserAccounts(req.user._id))
      .filter(({ access }) => access.permissions.includes(permission))
      .map(({ account }) => String(account._id));
  }
  return [];
}

/**
 * Loads a conversation and verifies the requester is a party to it: the customer, or staff
 * (user / API token) holding `permission` on the conversation's account. `permission` is
 * ignored for customers.
 */
export async function loadAuthorizedConversation(
  req: Request,
  conversationId: string,
  permission: AccountPermission,
) {
  const conversation = Types.ObjectId.isValid(conversationId)
    ? await Conversation.findById(conversationId)
    : null;
  if (!conversation) return { conversation: null, forbidden: false } as const;

  if (req.user || req.apiToken) {
    const account = await Account.findById(conversation.accountId);
    if (!account || !(await staffHasPermission(req, account, permission))) {
      return { conversation: null, forbidden: true } as const;
    }
  } else if (req.customerId) {
    if (String(conversation.customerId) !== req.customerId) {
      return { conversation: null, forbidden: true } as const;
    }
  } else {
    return { conversation: null, forbidden: true } as const;
  }

  return { conversation, forbidden: false } as const;
}

/** The same, or an error the API can answer with. */
export async function requireConversation(req: Request, conversationId: string, permission: AccountPermission) {
  const { conversation, forbidden } = await loadAuthorizedConversation(req, conversationId, permission);
  if (forbidden) throw new HttpError(403, "forbidden");
  if (!conversation) throw new HttpError(404, "not_found");
  return conversation;
}
