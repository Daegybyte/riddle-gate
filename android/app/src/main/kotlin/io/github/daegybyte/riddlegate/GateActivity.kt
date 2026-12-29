package io.github.daegybyte.riddlegate

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest

/** The riddle game, shown in front of a guarded app. */
class GateActivity : WebActivity() {
    private lateinit var app: String
    override val bridge = Bridge()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        startGame(intent)
    }

    /** The gate was already open. If it guards the same app, the player keeps their progress. */
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (intent.getStringExtra(APP) != app) startGame(intent)
    }

    private fun startGame(intent: Intent) {
        app = intent.getStringExtra(APP)!!
        // The extension's gate expects a web address, so each app gets one made from its package name.
        show("gate.html?$app#https%3A%2F%2F$app%2F")
    }

    /** The player won, and the game is moving on to the address it was given. */
    override fun onLeavingFor(request: WebResourceRequest) {
        if (request.url.host.equals(app, ignoreCase = true)) finishAndRemoveTask()
    }

    /** Going back must not uncover the guarded app. */
    override fun onBack() = goHome()

    private fun goHome() {
        startActivity(Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        finishAndRemoveTask()
    }

    /** What gate.html can ask the phone to do. Android calls these on a background thread. */
    inner class Bridge {
        @JavascriptInterface
        fun guardedApps() = Apps.asJson(listOf(app to Apps.label(this@GateActivity, app)))

        @JavascriptInterface
        fun grantPass(until: Double) = Store(this@GateActivity).grantPass(app, until.toLong())

        @JavascriptInterface
        fun leave() = runOnUiThread(::goHome)
    }

    companion object {
        private const val APP = "app"

        fun intent(context: Context, app: String): Intent =
            Intent(context, GateActivity::class.java).putExtra(APP, app).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }
}
