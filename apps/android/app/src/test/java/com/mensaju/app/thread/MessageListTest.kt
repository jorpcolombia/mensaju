package com.mensaju.app.thread

import com.mensaju.app.data.Attachment
import com.mensaju.app.data.Message
import org.junit.Assert.assertEquals
import org.junit.Assert.assertSame
import org.junit.Test

class MessageListTest {
    private fun m(id: String, at: String, text: String? = null, attachments: List<Attachment> = emptyList()) =
        Message(id = id, conversationId = "c", accountId = "a", senderType = "customer", text = text, attachments = attachments, createdAt = at)

    private fun file(key: String, url: String?) = Attachment(type = "image", s3Key = key, mimeType = "image/jpeg", sizeBytes = 1, url = url)

    @Test
    fun mergesByIdOldestFirst() {
        val current = listOf(m("2", "2026-01-02T00:00:00Z"), m("3", "2026-01-03T00:00:00Z"))
        val merged = mergeMessages(current, listOf(m("1", "2026-01-01T00:00:00Z"), m("4", "2026-01-04T00:00:00Z")))
        assertEquals(listOf("1", "2", "3", "4"), merged.map { it.id })
    }

    @Test
    fun aNewerCopyReplacesTheOldOne() {
        val merged = mergeMessages(listOf(m("1", "2026-01-01T00:00:00Z", "hola")), listOf(m("1", "2026-01-01T00:00:00Z", "editado")))
        assertEquals(listOf("editado"), merged.map { it.text })
    }

    @Test
    fun theSameMomentIsOrderedById() {
        val at = "2026-01-01T00:00:00Z"
        assertEquals(listOf("a", "b"), mergeMessages(listOf(m("b", at)), listOf(m("a", at))).map { it.id })
    }

    @Test
    fun aCopyWithoutLinksKeepsTheOnesTheListHad() {
        val current = listOf(m("1", "2026-01-01T00:00:00Z", attachments = listOf(file("k1", "https://x/k1"), file("k2", "https://x/k2"))))
        val fromRealtime = m("1", "2026-01-01T00:00:00Z", "visto", attachments = listOf(file("k1", null), file("k2", "https://new/k2")))
        val merged = mergeMessages(current, listOf(fromRealtime)).single()
        assertEquals(listOf("https://x/k1", "https://new/k2"), merged.attachments.map { it.url })
        assertEquals("visto", merged.text)
    }

    @Test
    fun nothingIncomingKeepsTheList() {
        val current = listOf(m("1", "2026-01-01T00:00:00Z"))
        assertSame(current, mergeMessages(current, emptyList()))
    }
}
