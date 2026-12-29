package io.github.daegybyte.riddlegate

/** One moment an app came to the front. */
data class Opened(val app: String, val time: Long)

/**
 * Decides when the gate should open. No Android code here, so it is easy to test.
 *
 * It also catches a pass that runs out while the guarded app is still open, because it is
 * asked again and again, not only when an app opens.
 */
class Guard(private val retryAfterMs: Long = 2_000) {
    private var current: Opened? = null
    private var lastGate: Opened? = null

    /** Android can report the same moment twice, or late. Only the newest one matters. */
    fun saw(opened: Opened) {
        if (opened.time >= (current?.time ?: 0)) current = opened
    }

    /** The app that needs a gate right now, or null. */
    fun appToGate(guarded: Set<String>, passes: Map<String, Long>, now: Long): String? {
        val app = current?.app ?: return null
        if (app !in guarded || (passes[app] ?: 0) > now) return null
        // The gate takes a moment to appear, so don't open it again straight away.
        val last = lastGate
        if (last != null && last.app == app && now - last.time in 0 until retryAfterMs) return null
        lastGate = Opened(app, now)
        return app
    }
}
