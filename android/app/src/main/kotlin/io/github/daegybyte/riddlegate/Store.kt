package io.github.daegybyte.riddlegate

import android.content.Context

/** What the watcher needs to know: which apps are guarded, and which have been won for now. */
class Store(context: Context) {
    private val prefs = context.getSharedPreferences("gate", Context.MODE_PRIVATE)

    var guarded: Set<String>
        get() = prefs.getStringSet("guarded", emptySet())!!.toSet()
        set(apps) = prefs.edit().putStringSet("guarded", apps).apply()

    /** App name to the time its pass ends. */
    val passes: Map<String, Long>
        get() = guarded.associateWith { prefs.getLong("pass:$it", 0) }

    fun grantPass(app: String, until: Long) = prefs.edit().putLong("pass:$app", until).apply()
}
