package com.mensaju.app.data

import java.io.File
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Test

/**
 * `Preview.kt` is a port of `packages/shared-types/src/preview.ts`. Both are tested against the same
 * cases, `packages/shared-types/fixtures/preview.json` (the API's side is `messagePreview.test.ts`).
 */
class PreviewTest {
    private val json = Json { ignoreUnknownKeys = true }

    // Unit tests run in the module's folder, apps/android/app.
    private val fixture = File("../../../packages/shared-types/fixtures/preview.json")

    // What every message from the API carries and the fixture leaves out.
    private val envelope = mapOf(
        "id" to "m1", "conversationId" to "c1", "accountId" to "a1",
        "senderType" to "customer", "createdAt" to "2026-01-01T00:00:00.000Z",
    ).mapValues { JsonPrimitive(it.value) }

    @Test
    fun matchesTheSharedFixture() {
        val cases = json.parseToJsonElement(fixture.readText()) as JsonArray
        for (case in cases) {
            val message = json.decodeFromJsonElement(
                Message.serializer(),
                JsonObject(envelope + case.jsonObject.getValue("message").jsonObject),
            )
            val expected = case.jsonObject.getValue("expected").jsonObject.mapValues { it.value.jsonPrimitive.content }
            for ((language, line) in expected) {
                assertEquals("messagePreview $language of $message", line, messagePreview(message, language))
                assertEquals("translatePreview $language of $line", line, translatePreview(expected.getValue("es"), language))
            }
        }
    }
}
