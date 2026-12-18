package com.mensaju.app.thread

import com.mensaju.app.data.ApiException
import com.mensaju.app.data.Attachment
import com.mensaju.app.data.Message
import java.util.Collections
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class OutboxTest {
    private val key = OutboxKey("c1")

    private fun pending(id: String) = Pending(clientId = id, text = id, media = emptyList(), replyTo = null, viewOnce = false)

    private fun message(item: Pending) =
        Message(id = "m-${item.clientId}", conversationId = "c1", accountId = "a", senderType = "customer", clientId = item.clientId, createdAt = "2026-01-01T00:00:00Z")

    /** Runs [block] with an outbox whose workers stop when it ends. */
    private fun withOutbox(sender: OutboxSender, block: suspend CoroutineScope.(Outbox) -> Unit) = runBlocking {
        val scope = CoroutineScope(coroutineContext + Job())
        val outbox = Outbox(scope, sender) { (it as? ApiException)?.code ?: "error" }
        try {
            withTimeout(5_000) { block(outbox) }
        } finally {
            outbox.clear()
            scope.coroutineContext[Job]?.cancel()
        }
    }

    @Test
    fun sendsOneAtATimeInTheOrderWritten() {
        val order = Collections.synchronizedList(mutableListOf<String>())
        val firstMayFinish = CompletableDeferred<Unit>()
        val sender = OutboxSender { _, item, _ ->
            order.add("start ${item.clientId}")
            if (item.clientId == "a") firstMayFinish.await()
            order.add("end ${item.clientId}")
            message(item)
        }
        withOutbox(sender) { outbox ->
            outbox.enqueue(key, pending("a"))
            outbox.enqueue(key, pending("b"))
            outbox.enqueue(key, pending("c"))
            outbox.pending(key).first { it.size == 3 }
            // "b" waits for "a", even while "a" is stuck.
            kotlinx.coroutines.yield()
            assertEquals(listOf("start a"), order.toList())
            firstMayFinish.complete(Unit)
            outbox.pending(key).first { it.isEmpty() }
        }
        assertEquals(listOf("start a", "end a", "start b", "end b", "start c", "end c"), order.toList())
    }

    @Test
    fun aFailureStaysWithItsTextAndTheNextOnesStillGo() {
        val sender = OutboxSender { _, item, _ ->
            if (item.clientId == "a") throw ApiException(429, "rate_limit_exceeded")
            message(item)
        }
        withOutbox(sender) { outbox ->
            outbox.enqueue(key, pending("a"))
            outbox.enqueue(key, pending("b"))
            val left = outbox.pending(key).first { list -> list.size == 1 && list[0].failed }
            assertEquals("a", left[0].clientId)
            assertEquals("rate_limit_exceeded", left[0].error)
        }
    }

    @Test
    fun aRetryKeepsTheClientIdAndWhatWasUploaded() {
        val seen = Collections.synchronizedList(mutableListOf<Pending>())
        val attachment = Attachment(type = "image", s3Key = "k1", mimeType = "image/jpeg", sizeBytes = 10)
        var attempts = 0
        val sender = OutboxSender { _, item, update ->
            seen.add(item)
            attempts++
            if (attempts == 1) {
                update { it.copy(uploaded = listOf(attachment)) }
                throw java.io.IOException("offline")
            }
            message(item)
        }
        withOutbox(sender) { outbox ->
            val sent = CompletableDeferred<Outbox.Sent>()
            val listener = launch(kotlinx.coroutines.Dispatchers.Unconfined) { sent.complete(outbox.sent.first()) }
            outbox.enqueue(key, pending("a"))
            outbox.pending(key).first { it.singleOrNull()?.failed == true }
            outbox.retry(key, "a")
            assertFalse(outbox.current(key).single().failed)
            assertEquals("a", sent.await().message.clientId)
            listener.join()
            outbox.pending(key).first { it.isEmpty() }
        }
        assertEquals(listOf("a", "a"), seen.map { it.clientId })
        assertEquals(listOf(attachment), seen[1].uploaded)
    }

    @Test
    fun retryingOneThatDidNotFailDoesNothing() {
        val gate = CompletableDeferred<Unit>()
        var calls = 0
        val sender = OutboxSender { _, item, _ ->
            calls++
            gate.await()
            message(item)
        }
        withOutbox(sender) { outbox ->
            outbox.enqueue(key, pending("a"))
            kotlinx.coroutines.yield()
            outbox.retry(key, "a")
            gate.complete(Unit)
            outbox.pending(key).first { it.isEmpty() }
        }
        assertEquals(1, calls)
    }

    @Test
    fun conversationsAreKeptApartAndRemovedOnesAreNotSent() {
        val gate = CompletableDeferred<Unit>()
        val sentIds = Collections.synchronizedList(mutableListOf<String>())
        val sender = OutboxSender { _, item, _ ->
            if (item.clientId == "a") gate.await()
            sentIds.add(item.clientId)
            message(item)
        }
        val other = OutboxKey("c1", own = true)
        withOutbox(sender) { outbox ->
            outbox.enqueue(key, pending("a"))
            outbox.enqueue(key, pending("b"))
            outbox.enqueue(other, pending("x"))
            outbox.pending(other).first { it.isEmpty() }
            assertTrue(outbox.current(key).map { it.clientId } == listOf("a", "b"))
            outbox.remove(key, "b")
            gate.complete(Unit)
            outbox.pending(key).first { it.isEmpty() }
        }
        assertEquals(listOf("x", "a"), sentIds.toList())
    }
}
