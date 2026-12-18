package com.mensaju.app.data

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject

// Mirrors packages/shared-types/src (models.ts, api.ts), written by hand. Only the fields the app
// uses are here; unknown ones are ignored when decoding (see Api.json), so the API can grow freely.

@Serializable
data class Attachment(
    val type: String,
    val s3Key: String,
    val mimeType: String,
    val sizeBytes: Long,
    val durationMs: Long? = null,
    val width: Int? = null,
    val height: Int? = null,
    val fileName: String? = null,
    val waveform: List<Int>? = null,
    val url: String? = null,
)

@Serializable
data class Sticker(
    val id: String,
    val url: String,
    val label: String,
    val animated: Boolean = false,
    /** "klipy" when picked from KLIPY's catalog: `url` is a full address of theirs. */
    val provider: String? = null,
    /** A KLIPY GIF rather than a sticker: shown larger, on its own size. */
    val gif: Boolean = false,
    val width: Int? = null,
    val height: Int? = null,
)

@Serializable
data class StickerPack(val id: String, val name: String, val stickers: List<Sticker> = emptyList())

/** `GET /stickers/klipy`: the key the app searches KLIPY with (null: no GIFs) and the person's `customer_id` there. */
@Serializable
data class KlipyConfigResponse(val appKey: String? = null, val customerId: String = "")

/** A GIF or sticker picked from KLIPY, sent as `klipy` in `POST /messages` (shared-types `KlipyPick`). */
@Serializable
data class KlipyPick(
    /** "gif" or "sticker". */
    val type: String,
    val slug: String,
    val title: String? = null,
    /** One of the item's addresses on static.klipy.com, as KLIPY gave it. */
    val url: String,
    val width: Int? = null,
    val height: Int? = null,
)

/** `GET /stickers?conversationId=…`: what can be sent in that conversation. */
@Serializable
data class StickersResponse(val packs: List<StickerPack> = emptyList(), val favorites: List<Sticker> = emptyList())

@Serializable
data class MessageReply(val messageId: String, val senderType: String, val preview: String)

@Serializable
data class LinkPreview(
    val url: String,
    val title: String? = null,
    val description: String? = null,
    val siteName: String? = null,
    val thumbnail: String? = null,
)

@Serializable
data class MessageLocation(
    val latitude: Double,
    val longitude: Double,
    val name: String? = null,
    val address: String? = null,
)

@Serializable
data class MessageContact(val name: String, val phones: List<String> = emptyList(), val emails: List<String> = emptyList())

@Serializable
data class InteractiveOption(val id: String, val title: String, val description: String? = null)

@Serializable
data class MessageInteractive(val type: String, val options: List<InteractiveOption>, val button: String? = null)

@Serializable
data class InteractiveReply(val messageId: String, val optionId: String)

@Serializable
data class PollOption(val id: String, val text: String)

@Serializable
data class MessagePoll(
    val question: String,
    val options: List<PollOption>,
    val multiple: Boolean = false,
    val votes: Map<String, List<String>> = emptyMap(),
)

@Serializable
data class ViewOnce(val type: String, val viewedAt: String? = null)

@Serializable
data class Message(
    val id: String,
    val conversationId: String,
    val accountId: String,
    val senderType: String,
    val senderId: String = "",
    val text: String? = null,
    val attachments: List<Attachment> = emptyList(),
    val sticker: Sticker? = null,
    val replyTo: MessageReply? = null,
    val linkPreview: LinkPreview? = null,
    val location: MessageLocation? = null,
    val contact: MessageContact? = null,
    val reactions: Map<String, String> = emptyMap(),
    val clientId: String? = null,
    val status: String = "sent",
    val deliveredAt: String? = null,
    val readAt: String? = null,
    val expiresAt: String? = null,
    val viewOnce: ViewOnce? = null,
    val interactive: MessageInteractive? = null,
    val interactiveReply: InteractiveReply? = null,
    val poll: MessagePoll? = null,
    val forwarded: Boolean = false,
    val automated: Boolean = false,
    val editedAt: String? = null,
    val deletedAt: String? = null,
    val createdAt: String,
)

@Serializable
data class LastMessage(val senderType: String, val status: String)

@Serializable
data class Conversation(
    val id: String,
    val accountId: String,
    val accountName: String? = null,
    val accountAvatarUrl: String? = null,
    val customerId: String,
    val customerName: String? = null,
    /** The name the customer gave in their profile (staff only). */
    val customerProfileName: String? = null,
    /** The phone the team wrote to in this thread, if it did (staff only). */
    val customerPhone: String? = null,
    /** The account's own identifier for this contact (a customer code…), unique in the account (staff only). */
    val externalId: String? = null,
    val lastMessageAt: String? = null,
    val lastMessagePreview: String? = null,
    /** In search results, the latest message that contains the search: shown instead of the preview. */
    val matchedText: String? = null,
    val lastMessage: LastMessage? = null,
    val pinned: Boolean = false,
    val archived: Boolean = false,
    val muted: Boolean = false,
    val markedUnread: Boolean = false,
    /** Marked unread from this message on (the web shows its unread divider there). */
    val unreadFromMessageId: String? = null,
    /** The account's labels on it (staff only). */
    val labelIds: List<String> = emptyList(),
    val customerLastSeenAt: String? = null,
    val disappearAfterMs: Long? = null,
    val unreadCount: Int = 0,
    val requestPending: Boolean = false,
    val blocked: Boolean = false,
    val createdAt: String,
)

@Serializable
data class User(val id: String, val displayName: String, val imageUrl: String? = null)

@Serializable
data class MyAccount(
    val id: String,
    val name: String,
    val ownerType: String,
    val organizationId: String? = null,
    val avatarUrl: String? = null,
    val approvalStatus: String = "pending",
    val permissions: List<String> = emptyList(),
) {
    val canRead get() = "messages:read" in permissions
    val canSend get() = "messages:send" in permissions
}

@Serializable
data class Organization(val id: String, val name: String)

@Serializable
data class Membership(val organization: Organization, val role: String)

@Serializable
data class MeResponse(
    val user: User,
    val memberships: List<Membership> = emptyList(),
    val accounts: List<MyAccount> = emptyList(),
    val isAdmin: Boolean = false,
)

@Serializable
data class Customer(val id: String, val displayName: String? = null)

@Serializable
data class DirectoryEntry(val id: String, val name: String, val description: String? = null, val avatarUrl: String? = null)

// ---- Requests and responses ----

@Serializable
data class ConversationsPage(
    val conversations: List<Conversation>,
    val nextCursor: String? = null,
    val archivedCount: Int? = null,
    val requestCount: Int? = null,
)

@Serializable
data class ConversationResponse(val conversation: Conversation)

@Serializable
data class MessagesPage(val messages: List<Message>, val nextCursor: String? = null)

@Serializable
data class MessageResponse(val message: Message)

@Serializable
data class DirectoryResponse(val accounts: List<DirectoryEntry>)

@Serializable
data class CustomerRef(val type: String, val value: String, val name: String? = null)

@Serializable
data class SendMessageRequest(
    val conversationId: String? = null,
    val accountId: String? = null,
    val customer: CustomerRef? = null,
    val text: String? = null,
    val attachments: List<Attachment>? = null,
    val viewOnce: Boolean? = null,
    val replyToId: String? = null,
    val interactiveReply: InteractiveReply? = null,
    /** Sent alone, without text or attachments, like `location` and `contact`. */
    val stickerId: String? = null,
    val klipy: KlipyPick? = null,
    val location: MessageLocation? = null,
    val contact: MessageContact? = null,
    val clientId: String,
)

@Serializable
data class PresignRequest(
    val mimeType: String,
    val sizeBytes: Long,
    val type: String,
    val conversationId: String,
    /** Documents only: the API checks the type against the name's extension. */
    val fileName: String? = null,
)

@Serializable
data class PresignResponse(val uploadUrl: String, val s3Key: String)

@Serializable
data class AuthMethods(
    val otpChannels: List<String> = emptyList(),
    val whatsappLogin: Boolean = false,
    val captchaSiteKey: String? = null,
)

@Serializable
data class WhatsAppLogin(val id: String, val code: String, val url: String, val expiresAt: String)

@Serializable
data class ReadyResponse(val ready: Boolean)

/**
 * `signInTicket`: a Clerk sign-in token for the same person, so whoever enters with their phone is
 * signed in to Clerk too (LoginViewModel); older servers don't send it.
 */
@Serializable
data class CustomerSession(val token: String, val customer: Customer, val signInTicket: String? = null)

/** `POST /auth/qr/status`: `waiting`, `scanned`, `approved` (with the ticket, once) or `rejected`. */
@Serializable
data class QrLoginStatus(val state: String, val signInTicket: String? = null)

@Serializable
data class CustomerPhone(val phone: String? = null)

@Serializable
data class OpenViewOnceResponse(val url: String, val type: String, val mimeType: String)

@Serializable
data class PollResponse(val poll: MessagePoll)

@Serializable
data class ReactionsResponse(val reactions: Map<String, String> = emptyMap())

/** `conversation.created` / `conversation.updated` on a notifications channel. */
@Serializable
data class ConversationChangedEvent(
    val conversationId: String,
    val accountId: String,
    val messageId: String? = null,
    val senderType: String? = null,
    val lastMessageAt: String? = null,
    val lastMessagePreview: String? = null,
)

@Serializable
data class ConversationIdEvent(val conversationId: String, val status: String? = null, val kind: String? = null)

/** What an API error answers: `{ "error": "code" }`, sometimes with more. */
@Serializable
data class ApiErrorBody(val error: String? = null, val details: JsonObject? = null)
