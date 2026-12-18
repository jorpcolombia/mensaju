package com.mensaju.app.auth

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** The QR of `/account` (services/api/src/lib/qrLogin.ts): `<site>/qr#<43 base64url characters>`. */
class QrSecretTest {
    private val secret = "a".repeat(40) + "-_9"

    @Test
    fun readsOurCode() {
        assertEquals(secret, qrSecret("https://mensaju.com/qr#$secret"))
        assertEquals(secret, qrSecret("http://10.0.2.2:3000/qr#$secret"))
    }

    @Test
    fun refusesAnythingElse() {
        assertNull(qrSecret(null))
        assertNull(qrSecret("https://mensaju.com/qr#corto"))
        assertNull(qrSecret("https://mensaju.com/otra#$secret"))
        assertNull(qrSecret("https://mensaju.com/qr?x=1#$secret"))
        assertNull(qrSecret("WIFI:S:casa;T:WPA;P:clave;;"))
    }
}
