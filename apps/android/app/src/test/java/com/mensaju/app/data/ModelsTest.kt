package com.mensaju.app.data

import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** The DTOs read what older and newer servers send: optional fields may be missing, unknown ones are ignored. */
class ModelsTest {
    // As Api.json.
    private val json = Json {
        ignoreUnknownKeys = true
        explicitNulls = false
        encodeDefaults = true
        coerceInputValues = true
    }

    @Test
    fun aConversationWithoutTheNewerFieldsStillParses() {
        val c = json.decodeFromString<Conversation>("""{"id":"c","accountId":"a","customerId":"u","createdAt":"2026-01-01T00:00:00Z"}""")
        assertNull(c.matchedText)
        assertNull(c.unreadFromMessageId)
        assertNull(c.externalId)
        assertEquals(emptyList<String>(), c.labelIds)
    }

    @Test
    fun aConversationReadsTheNewerFields() {
        val c = json.decodeFromString<Conversation>(
            """{"id":"c","accountId":"a","customerId":"u","createdAt":"2026-01-01T00:00:00Z","matchedText":"hola",
               "unreadFromMessageId":"m1","externalId":"X-1","labelIds":["l1","l2"],"somethingNew":true}""",
        )
        assertEquals("hola", c.matchedText)
        assertEquals("m1", c.unreadFromMessageId)
        assertEquals("X-1", c.externalId)
        assertEquals(listOf("l1", "l2"), c.labelIds)
    }

    @Test
    fun aMessageReadsWhenItWasDeliveredAndRead() {
        val m = json.decodeFromString<Message>(
            """{"id":"m","conversationId":"c","accountId":"a","senderType":"agent","status":"read",
               "deliveredAt":"2026-01-01T00:00:01Z","readAt":"2026-01-01T00:00:02Z","createdAt":"2026-01-01T00:00:00Z"}""",
        )
        assertEquals("2026-01-01T00:00:01Z", m.deliveredAt)
        assertEquals("2026-01-01T00:00:02Z", m.readAt)
        assertNull(json.decodeFromString<Message>("""{"id":"m","conversationId":"c","accountId":"a","senderType":"agent","createdAt":"x"}""").readAt)
    }
}
