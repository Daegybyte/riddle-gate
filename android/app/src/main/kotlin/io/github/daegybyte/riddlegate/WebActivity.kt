package io.github.daegybyte.riddlegate

import android.annotation.SuppressLint
import android.app.Activity
import android.os.Build
import android.os.Bundle
import android.view.WindowInsets
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.window.OnBackInvokedDispatcher
import java.io.IOException

/**
 * Shows the game's web pages, which ship inside the app. They are the same files the browser
 * extension uses, so there is one game to maintain. Nothing is ever loaded from the internet.
 */
abstract class WebActivity : Activity() {
    protected lateinit var web: WebView

    /** The object the pages can call, as `app`. */
    protected abstract val bridge: Any

    /** The page tried to go to a host outside the app. */
    protected abstract fun onLeavingFor(request: WebResourceRequest)

    protected abstract fun onBack()

    // The only pages with scripts are our own, and lint can't see that each bridge is annotated.
    @SuppressLint("SetJavaScriptEnabled", "JavascriptInterface")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        web.setBackgroundColor(getColor(R.color.night))
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.allowFileAccess = false
        web.settings.allowContentAccess = false
        web.addJavascriptInterface(bridge, "app")
        web.webViewClient = Pages()

        // Keep clear of the status bar, the navigation bar and the keyboard.
        val frame = FrameLayout(this)
        frame.addView(web)
        frame.setOnApplyWindowInsetsListener { view, insets ->
            val covered = insets.getInsets(
                WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime(),
            )
            view.setPadding(covered.left, covered.top, covered.right, covered.bottom)
            WindowInsets.CONSUMED
        }
        window.setDecorFitsSystemWindows(false)
        setContentView(frame)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, ::onBack)
        }
    }

    // Android 11 and 12 call this instead.
    @SuppressLint("GestureBackNavigation")
    @Deprecated("Replaced by onBackInvokedDispatcher from Android 13")
    override fun onBackPressed() = onBack()

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }

    protected fun show(page: String) = web.loadUrl("https://$HOST/$page")

    private inner class Pages : WebViewClient() {
        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            if (request.url.host == HOST) return false
            onLeavingFor(request)
            return true
        }

        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
            if (request.url.host != HOST) return null // Only Claude's API, if the player chose it.
            val path = request.url.path!!.trimStart('/')
            return try {
                WebResourceResponse(typeOf(path), "utf-8", read(path).inputStream())
            } catch (_: IOException) {
                WebResourceResponse("text/plain", "utf-8", 404, "Not found", emptyMap(), "".byteInputStream())
            }
        }
    }

    private fun read(path: String): ByteArray {
        val file = assets.open(path).use { it.readBytes() }
        if (path != "gate.html") return file
        // The extension's gate page, plus the scripts that stand in for the browser.
        return String(file).replace("<head>", "<head>$ANDROID_SCRIPTS").toByteArray()
    }

    private fun typeOf(path: String) = when (path.substringAfterLast('.')) {
        "html" -> "text/html"
        "js" -> "text/javascript"
        "css" -> "text/css"
        else -> "application/octet-stream"
    }

    private companion object {
        // Google reserves this address for pages that live inside apps.
        const val HOST = "appassets.androidplatform.net"
        const val ANDROID_SCRIPTS =
            """<script src="platform.js"></script><script type="module" src="gate-android.js"></script>"""
    }
}
