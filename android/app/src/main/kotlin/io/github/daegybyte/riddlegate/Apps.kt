package io.github.daegybyte.riddlegate

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.Settings
import android.telecom.TelecomManager
import org.json.JSONArray
import org.json.JSONObject

/** The apps on this phone, by package name and the name people know them by. */
object Apps {
    /** Every app with a home screen icon, except the ones that must always open. */
    fun choices(context: Context): List<Pair<String, String>> {
        val packages = context.packageManager
        val launcher = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
        val never = neverGuarded(context)
        return packages.queryIntentActivities(launcher, 0)
            .map { it.activityInfo.applicationInfo }
            .distinctBy { it.packageName }
            .filter { it.packageName !in never }
            .map { it.packageName to it.loadLabel(packages).toString() }
            .sortedBy { (_, label) -> label.lowercase() }
    }

    fun label(context: Context, app: String): String = try {
        val packages = context.packageManager
        packages.getApplicationInfo(app, 0).loadLabel(packages).toString()
    } catch (_: PackageManager.NameNotFoundException) {
        app
    }

    fun asJson(apps: List<Pair<String, String>>) =
        JSONArray(apps.map { (id, label) -> JSONObject().put("id", id).put("label", label) }).toString()

    /** Nobody should have to answer riddles to make a call or turn Riddle Gate off. */
    private fun neverGuarded(context: Context) = setOfNotNull(
        context.packageName,
        context.getSystemService(TelecomManager::class.java)?.defaultDialerPackage,
        Intent(Settings.ACTION_SETTINGS).resolveActivity(context.packageManager)?.packageName,
    )
}
