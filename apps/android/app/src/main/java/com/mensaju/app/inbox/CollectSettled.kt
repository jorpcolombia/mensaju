package com.mensaju.app.inbox

import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.collectLatest

/** How long the notifications channels must stop attaching before the list is asked for again. */
const val REATTACH_QUIET_MS = 500L

/**
 * Runs [action] once per burst of signals, [quietMs] after the last one. A signal that arrives while
 * [action] is suspended starts it over, so a burst never runs it to the end twice.
 */
suspend fun Flow<Unit>.collectSettled(quietMs: Long, action: suspend () -> Unit) = collectLatest {
    delay(quietMs)
    action()
}
