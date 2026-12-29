package io.github.daegybyte.riddlegate

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.PowerManager

/**
 * Checks twice a second which app is in front, and opens the gate if it is guarded.
 * Android has no "tell me when an app opens" signal, short of an accessibility service that
 * could read the whole screen. This only learns app names, and it rests while the screen is off.
 */
class WatchService : Service() {
    private val guard = Guard()
    private lateinit var store: Store
    private lateinit var usage: UsageStatsManager
    private lateinit var thread: HandlerThread
    private lateinit var handler: Handler
    private var readUntil = 0L

    private val check = object : Runnable {
        override fun run() {
            if (!shouldRun(this@WatchService)) return stopSelf()
            readEvents()
            guard.appToGate(store.guarded, store.passes, System.currentTimeMillis())?.let(::openGate)
            handler.postDelayed(this, CHECK_EVERY_MS)
        }
    }

    private val screen = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            handler.removeCallbacks(check)
            if (intent.action == Intent.ACTION_SCREEN_ON) handler.post(check)
        }
    }

    override fun onCreate() {
        store = Store(this)
        usage = getSystemService(UsageStatsManager::class.java)
        thread = HandlerThread("watch").apply { start() }
        handler = Handler(thread.looper)
        // An app may already be open when the watch starts, so look back a little.
        readUntil = System.currentTimeMillis() - LOOK_BACK_MS
        registerReceiver(screen, IntentFilter(Intent.ACTION_SCREEN_ON).apply { addAction(Intent.ACTION_SCREEN_OFF) })
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(1, notification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } else {
            startForeground(1, notification())
        }
        handler.removeCallbacks(check)
        if (getSystemService(PowerManager::class.java).isInteractive) handler.post(check)
        return START_STICKY
    }

    override fun onDestroy() {
        unregisterReceiver(screen)
        thread.quitSafely()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun readEvents() {
        val now = System.currentTimeMillis()
        // Events can arrive late, so each look overlaps the one before.
        val events = usage.queryEvents(readUntil - OVERLAP_MS, now)
        val event = UsageEvents.Event()
        while (events.getNextEvent(event)) {
            if (event.eventType == UsageEvents.Event.ACTIVITY_RESUMED) guard.saw(Opened(event.packageName, event.timeStamp))
        }
        readUntil = now
    }

    private fun openGate(app: String) = startActivity(GateActivity.intent(this, app))

    private fun notification(): Notification {
        val channel = NotificationChannel("watch", "Guarding your apps", NotificationManager.IMPORTANCE_LOW)
        getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        val settings = PendingIntent.getActivity(
            this, 0, Intent(this, SettingsActivity::class.java), PendingIntent.FLAG_IMMUTABLE,
        )
        return Notification.Builder(this, "watch")
            .setSmallIcon(R.drawable.ic_gate)
            .setContentTitle("Old Bracken is on guard")
            .setContentText("Tap to choose which apps he guards.")
            .setContentIntent(settings)
            .setOngoing(true)
            .build()
    }

    companion object {
        private const val CHECK_EVERY_MS = 500L
        private const val OVERLAP_MS = 5_000L
        private const val LOOK_BACK_MS = 60 * 60_000L

        private fun shouldRun(context: Context) =
            Permissions.allGranted(context) && Store(context).guarded.isNotEmpty()

        /** Starts the watch if there is anything to guard. It stops itself when there isn't. */
        fun startIfNeeded(context: Context) {
            if (shouldRun(context)) context.startForegroundService(Intent(context, WatchService::class.java))
        }
    }
}
