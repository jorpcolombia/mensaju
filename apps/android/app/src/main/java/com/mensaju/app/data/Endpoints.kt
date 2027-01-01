package com.mensaju.app.data

import kotlinx.serialization.Serializable

// The routes of services/api the app uses, in one place. Paths are relative to /api.

@Serializable private data class Empty(val ok: Boolean? = null)
@Serializable private data class ChannelPhone(val channel: String, val phone: String, val captchaToken: String? = null)
@Serializable private data class PhoneCode(val phone: String, val code: String)
@Serializable private data class LoginId(val whatsappLoginId: String)
/** `{}`: some routes refuse any field they don't know. */
@Serializable private class NoFields
@Serializable private data class QrScan(val secret: String, val device: String)
@Serializable private data class QrSecret(val secret: String)
@Serializable private data class Id(val id: String)
@Serializable private data class AccountIdBody(val accountId: String)
@Serializable private data class Ids(val conversationIds: List<String>)
@Serializable private data class Kind(val kind: String)
@Serializable private data class TextBody(val text: String)
@Serializable private data class Emoji(val emoji: String?)
@Serializable private data class OptionIds(val optionIds: List<String>)
@Serializable private data class Device(val platform: String, val token: String)
@Serializable private data class TokenBody(val token: String)
@Serializable private data class Preferences(
    val pinned: Boolean? = null,
    val archived: Boolean? = null,
    val muted: Boolean? = null,
    val unread: Boolean? = null,
)
@Serializable private data class CustomerNameBody(val customerName: String?)

// ---- Signing in ----

suspend fun Api.authMethods(): AuthMethods = get("/auth/methods")

suspend fun Api.requestCode(channel: String, phone: String, captchaToken: String?) {
    post<ChannelPhone, Empty>("/auth/otp/request", ChannelPhone(channel, phone, captchaToken))
}

suspend fun Api.verifyCode(phone: String, code: String): CustomerSession =
    post("/auth/otp/verify", PhoneCode(phone, code))

suspend fun Api.startWhatsAppLogin(): WhatsAppLogin = post("/auth/whatsapp/start", Empty())

suspend fun Api.whatsAppLoginReady(id: String): Boolean = post<Id, ReadyResponse>("/auth/whatsapp/status", Id(id)).ready

suspend fun Api.finishWhatsAppLogin(id: String): CustomerSession = post("/auth/otp/verify", LoginId(id))

/** The customer session of whoever is signed in to Clerk; `409 phone_required` until they have a phone. */
suspend fun Api.clerkCustomerSession(): CustomerSession = post("/auth/clerk", NoFields())

/** The same, proving the phone they don't have yet with `code` (sent by `requestCode`): it becomes theirs. */
suspend fun Api.clerkCustomerSession(phone: String, code: String): CustomerSession =
    post("/auth/clerk", PhoneCode(phone, code))

/** The app scanned the QR the web shows in `/account` (`secret` is what follows `#` in it). */
suspend fun Api.scanQrLogin(secret: String, device: String) {
    post<QrScan, Empty>("/auth/qr/scan", QrScan(secret, device))
}

suspend fun Api.qrLoginStatus(secret: String): QrLoginStatus = post("/auth/qr/status", QrSecret(secret))

suspend fun Api.me(): MeResponse = get("/users/me")

// ---- The customer's own phone ----

suspend fun Api.customerPhone(): String? = get<CustomerPhone>("/customers/me/phone").phone

/** Replaces their phone with `phone`, once `code` (sent by `requestCode`) proves it. */
suspend fun Api.changeCustomerPhone(phone: String, code: String): String? =
    post<PhoneCode, CustomerPhone>("/customers/me/phone", PhoneCode(phone, code)).phone

/** Deletes the customer and their conversations, as `/account` on the web; their sessions stop working at once. */
suspend fun Api.deleteCustomerData() = call("DELETE", "/customers/me")

// ---- Conversations ----

suspend fun Api.conversations(
    before: String? = null,
    accountId: String? = null,
    q: String? = null,
    archived: Boolean = false,
    requests: Boolean = false,
): ConversationsPage = get(
    "/conversations",
    mapOf(
        "before" to before,
        "accountId" to accountId,
        "q" to q,
        "archived" to if (archived) "true" else null,
        "requests" to if (requests) "true" else null,
    ),
)

suspend fun Api.conversation(id: String): Conversation = get<ConversationResponse>("/conversations/$id").conversation

suspend fun Api.startConversation(accountId: String): Conversation =
    post<AccountIdBody, ConversationResponse>("/conversations", AccountIdBody(accountId)).conversation

suspend fun Api.setPreferences(
    id: String,
    pinned: Boolean? = null,
    archived: Boolean? = null,
    muted: Boolean? = null,
    unread: Boolean? = null,
) {
    put<Preferences, Empty>("/conversations/$id/preferences", Preferences(pinned, archived, muted, unread))
}

suspend fun Api.renameCustomer(id: String, name: String?) {
    patch<CustomerNameBody, Empty>("/conversations/$id", CustomerNameBody(name))
}

suspend fun Api.acceptRequest(id: String): Conversation =
    post<Empty, ConversationResponse>("/conversations/$id/accept", Empty()).conversation

suspend fun Api.block(id: String) = call("POST", "/conversations/$id/block")

suspend fun Api.unblock(id: String) = call("DELETE", "/conversations/$id/block")

suspend fun Api.markRead(id: String) = call("POST", "/conversations/$id/read")

suspend fun Api.markDelivered(ids: List<String>) {
    if (ids.isNotEmpty()) post<Ids, Empty>("/conversations/delivered", Ids(ids))
}

suspend fun Api.typing(id: String, kind: String = "text") {
    post<Kind, Empty>("/conversations/$id/typing", Kind(kind))
}

suspend fun Api.directory(): List<DirectoryEntry> = get<DirectoryResponse>("/accounts/directory").accounts

// ---- Messages ----

suspend fun Api.messages(conversationId: String, before: String? = null): MessagesPage =
    get("/conversations/$conversationId/messages", mapOf("before" to before, "limit" to "50"))

suspend fun Api.send(request: SendMessageRequest): Message =
    post<SendMessageRequest, MessageResponse>("/messages", request).message

suspend fun Api.edit(id: String, text: String): Message =
    patch<TextBody, MessageResponse>("/messages/$id", TextBody(text)).message

suspend fun Api.deleteForEveryone(id: String) = call("DELETE", "/messages/$id")

suspend fun Api.react(id: String, emoji: String?): Map<String, String> =
    put<Emoji, ReactionsResponse>("/messages/$id/reaction", Emoji(emoji)).reactions

suspend fun Api.vote(id: String, optionIds: List<String>): MessagePoll =
    post<OptionIds, PollResponse>("/messages/$id/vote", OptionIds(optionIds)).poll

suspend fun Api.openViewOnce(id: String): OpenViewOnceResponse = post("/messages/$id/open", Empty())

suspend fun Api.presign(request: PresignRequest): PresignResponse = post("/attachments/presign", request)

suspend fun Api.attachmentUrl(conversationId: String, s3Key: String): String =
    get<AttachmentUrl>("/attachments/url", mapOf("conversationId" to conversationId, "s3Key" to s3Key)).url

@Serializable data class AttachmentUrl(val url: String)

suspend fun Api.stickers(conversationId: String): StickersResponse =
    get("/stickers", mapOf("conversationId" to conversationId))

/** The KLIPY key and `customer_id`: the app then searches KLIPY itself (`thread/Klipy.kt`). */
suspend fun Api.klipyConfig(): KlipyConfigResponse = get("/stickers/klipy")

// ---- Devices and realtime ----

suspend fun Api.registerDevice(token: String) {
    post<Device, Empty>("/devices/register", Device("android", token))
}

suspend fun Api.unregisterDevice(token: String) {
    post<TokenBody, Empty>("/devices/unregister", TokenBody(token))
}

/** The Ably token request for one conversation, or (null) for the notification channels only. */
suspend fun Api.ablyTokenRequest(conversationId: String?): String =
    // Written by hand: `null` must travel (it means "no conversation"), and this Json leaves nulls out.
    send("POST", "/ably/token", emptyMap(), if (conversationId == null) """{"conversationId":null}""" else """{"conversationId":"$conversationId"}""")
