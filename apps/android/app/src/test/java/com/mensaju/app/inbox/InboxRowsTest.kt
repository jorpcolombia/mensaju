package com.mensaju.app.inbox

import com.mensaju.app.data.ApiException
import com.mensaju.app.data.Conversation
import com.mensaju.app.data.Customer
import com.mensaju.app.data.CustomerSession
import com.mensaju.app.data.OwnCustomer
import com.mensaju.app.data.ownCustomerFrom
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import org.junit.Assert.assertEquals
import org.junit.Test

class InboxRowsTest {
    private fun c(id: String, at: String, pinned: Boolean = false) =
        Conversation(id = id, accountId = "a", customerId = "c", lastMessageAt = at, pinned = pinned, createdAt = "2026-01-01T00:00:00Z")

    @Test
    fun mergesBothSidesByDateWithThePinnedFirst() {
        val rows = combineInboxes(
            InboxPart(listOf(c("t1", "2026-03-03"), c("t2", "2026-03-01")), more = false),
            InboxPart(listOf(c("o1", "2026-01-01", pinned = true), c("o2", "2026-03-02")), more = false),
        )
        assertEquals(listOf("customer:o1", "agent:t1", "customer:o2", "agent:t2"), rows.map { it.key })
    }

    @Test
    fun holdsBackRowsOlderThanTheOtherSidesNextPage() {
        val rows = combineInboxes(
            InboxPart(listOf(c("t1", "2026-03-05"), c("t2", "2026-03-04")), more = true),
            InboxPart(listOf(c("o1", "2026-03-06"), c("o2", "2026-03-01")), more = false),
        )
        assertEquals(listOf("customer:o1", "agent:t1", "agent:t2"), rows.map { it.key })
    }

    @Test
    fun theSameConversationCanBeOnBothSides() {
        val rows = combineInboxes(InboxPart(listOf(c("x", "2026-03-02")), false), InboxPart(listOf(c("x", "2026-03-02")), false))
        assertEquals(setOf("agent:x", "customer:x"), rows.map { it.key }.toSet())
    }

    @Test
    fun readsTheExchangeOfTheClerkSession() {
        assertEquals(
            OwnCustomer.Ready("jwt", "cus"),
            ownCustomerFrom(Result.success(CustomerSession("jwt", Customer("cus")))),
        )
        val waiting = buildJsonObject { put("waiting", JsonPrimitive(true)) }
        assertEquals(OwnCustomer.NeedsPhone(true), ownCustomerFrom(Result.failure(ApiException(409, "phone_required", waiting))))
        assertEquals(OwnCustomer.NeedsPhone(false), ownCustomerFrom(Result.failure(ApiException(409, "phone_required"))))
        assertEquals(OwnCustomer.Failed, ownCustomerFrom(Result.failure(ApiException(500, "internal"))))
    }
}
