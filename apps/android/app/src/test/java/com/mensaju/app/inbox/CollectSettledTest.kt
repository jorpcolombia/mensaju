package com.mensaju.app.inbox

import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Test

/** In virtual time (`runTest`), so a slow machine does not change what it sees. */
class CollectSettledTest {
    private val quiet = 100L

    @Test
    fun channelsAttachingTogetherRunItOnceAndALaterOneAgain() = runTest {
        val signals = MutableSharedFlow<Unit>(extraBufferCapacity = 16)
        var runs = 0
        val job = launch { signals.collectSettled(quiet) { runs++ } }
        // A signal with nobody collecting yet is lost.
        signals.subscriptionCount.first { it > 0 }

        repeat(5) { signals.emit(Unit) }
        assertEquals(0, runs)
        delay(quiet * 5)
        assertEquals(1, runs)

        signals.emit(Unit)
        delay(quiet * 5)
        assertEquals(2, runs)
        job.cancel()
    }

    @Test
    fun aSignalWhileItWaitsForALoadDoesNotAddAnotherRun() = runTest {
        val signals = MutableSharedFlow<Unit>(extraBufferCapacity = 16)
        val loaded = CompletableDeferred<Unit>()
        var started = 0
        var finished = 0
        val job = launch {
            signals.collectSettled(quiet) {
                started++
                loaded.await()
                finished++
            }
        }
        // A signal with nobody collecting yet is lost.
        signals.subscriptionCount.first { it > 0 }

        signals.emit(Unit)
        delay(quiet * 5)
        signals.emit(Unit)
        delay(quiet * 5)
        assertEquals(2, started)
        assertEquals(0, finished)

        loaded.complete(Unit)
        delay(quiet * 5)
        assertEquals(1, finished)
        job.cancel()
    }
}
