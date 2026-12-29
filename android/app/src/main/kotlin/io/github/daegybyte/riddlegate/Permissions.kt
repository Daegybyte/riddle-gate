package io.github.daegybyte.riddlegate

import android.app.AppOpsManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Process
import android.provider.Settings

/** The two permissions the gate can't work without. Android only grants them in its own settings. */
object Permissions {
    fun canSeeOpenApp(context: Context): Boolean {
        val ops = context.getSystemService(AppOpsManager::class.java)
        val mode = ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), context.packageName)
        return mode == AppOpsManager.MODE_ALLOWED
    }

    fun canOpenGate(context: Context) = Settings.canDrawOverlays(context)

    fun allGranted(context: Context) = canSeeOpenApp(context) && canOpenGate(context)

    fun usageSettings(context: Context) = settingsPage(Settings.ACTION_USAGE_ACCESS_SETTINGS, context)
    fun overlaySettings(context: Context) = settingsPage(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, context)

    private fun settingsPage(action: String, context: Context) =
        Intent(action, Uri.parse("package:${context.packageName}"))
}
