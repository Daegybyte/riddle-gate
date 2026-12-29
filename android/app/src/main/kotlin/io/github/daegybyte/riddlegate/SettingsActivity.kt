package io.github.daegybyte.riddlegate

import android.Manifest
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import org.json.JSONArray
import org.json.JSONObject

/** The app's home page: permissions, which apps to guard, and who writes the riddles. */
class SettingsActivity : WebActivity() {
    override val bridge = Bridge()
    private var askedForNotifications = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        show("settings.html")
    }

    override fun onResume() {
        super.onResume()
        // The player may have just come back from granting a permission.
        WatchService.startIfNeeded(this)
        if (Permissions.allGranted(this)) askForNotifications()
    }

    /** The gate works without this. It only lets Android show that Old Bracken is on guard. */
    private fun askForNotifications() {
        if (askedForNotifications || Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return
        askedForNotifications = true
        requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 0)
    }

    /** Links, such as the one to the Claude Console, open in the browser. */
    override fun onLeavingFor(request: WebResourceRequest) {
        if (request.hasGesture() && request.url.scheme == "https") startActivity(Intent(Intent.ACTION_VIEW, request.url))
    }

    /** Back returns from the practice round to settings, and leaves the app from there. */
    override fun onBack() = if (web.canGoBack()) web.goBack() else finish()

    /** What settings.html and the practice round can ask the phone to do. */
    inner class Bridge {
        private val context get() = this@SettingsActivity

        @JavascriptInterface
        fun apps() = Apps.asJson(Apps.choices(context))

        @JavascriptInterface
        fun guardedApps() = Apps.asJson(Store(context).guarded.map { it to Apps.label(context, it) })

        @JavascriptInterface
        fun setGuarded(apps: String) {
            val list = JSONArray(apps)
            Store(context).guarded = (0 until list.length()).map(list::getString).toSet()
            runOnUiThread { WatchService.startIfNeeded(context) }
        }

        @JavascriptInterface
        fun permissions() = JSONObject()
            .put("usage", Permissions.canSeeOpenApp(context))
            .put("overlay", Permissions.canOpenGate(context))
            .toString()

        @JavascriptInterface
        fun askForUsage() = runOnUiThread { startActivity(Permissions.usageSettings(context)) }

        @JavascriptInterface
        fun askForOverlay() = runOnUiThread { startActivity(Permissions.overlaySettings(context)) }
    }
}
