package io.github.daegybyte.riddlegate

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class GuardTest {
    private val guard = Guard(retryAfterMs = 2_000)
    private val guarded = setOf("video")

    private fun gate(now: Long, pass: Long = 0) = guard.appToGate(guarded, mapOf("video" to pass), now)

    @Test fun `opens for a guarded app only`() {
        assertNull(gate(now = 5))
        guard.saw(Opened("notes", 10))
        assertNull(gate(now = 11))
        guard.saw(Opened("video", 20))
        assertEquals("video", gate(now = 21))
    }

    @Test fun `a pass keeps the gate away until it runs out, even if the app stays open`() {
        guard.saw(Opened("video", 10))
        assertNull(gate(now = 99, pass = 100))
        assertEquals("video", gate(now = 100, pass = 100))
    }

    @Test fun `does not open again while the gate is still appearing`() {
        guard.saw(Opened("video", 10))
        assertEquals("video", gate(now = 1_000))
        assertNull(gate(now = 1_500))
        assertEquals("video", gate(now = 3_000))
    }

    @Test fun `once the gate is in front, there is nothing to do`() {
        guard.saw(Opened("video", 10))
        gate(now = 11)
        guard.saw(Opened("riddlegate", 12))
        assertNull(gate(now = 9_000))
    }

    @Test fun `old news does not replace new news`() {
        guard.saw(Opened("notes", 50))
        guard.saw(Opened("video", 20))
        assertNull(gate(now = 60))
    }
}
