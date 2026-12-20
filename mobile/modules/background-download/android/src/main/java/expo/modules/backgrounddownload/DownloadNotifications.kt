package expo.modules.backgrounddownload

import android.Manifest
import android.annotation.SuppressLint
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.work.ForegroundInfo

// The notification of a download in progress, and the one left at its end
internal class DownloadNotifications(private val context: Context) {
  private val manager = NotificationManagerCompat.from(context)

  init {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(
        CHANNEL,
        "Téléchargements",
        NotificationManager.IMPORTANCE_LOW
      )
      channel.description = "Progression des médias téléchargés"
      manager.createNotificationChannel(channel)
    }
  }

  // progress: null while the server prepares the media, then 0 to 1
  fun foregroundInfo(id: Int, title: String, progress: Double?): ForegroundInfo {
    val notification = progress(title, progress)
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      ForegroundInfo(progressId(id), notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
    } else {
      ForegroundInfo(progressId(id), notification)
    }
  }

  @SuppressLint("MissingPermission") // checked by canNotify
  fun update(id: Int, title: String, progress: Double?) {
    if (canNotify()) {
      manager.notify(progressId(id), progress(title, progress))
    }
  }

  // another id than the progress: that one goes away with the worker
  @SuppressLint("MissingPermission")
  fun finished(id: Int, title: String, error: String?) {
    if (!canNotify()) {
      return
    }
    val notification = NotificationCompat.Builder(context, CHANNEL)
      .setSmallIcon(
        if (error == null) android.R.drawable.stat_sys_download_done
        else android.R.drawable.stat_notify_error
      )
      .setContentTitle(if (error == null) "Téléchargement terminé" else "Échec du téléchargement")
      .setContentText(if (error == null) title else "$title · $error")
      .setContentIntent(openApp())
      .setAutoCancel(true)
      .build()
    manager.notify(finishedId(id), notification)
  }

  private fun progress(title: String, progress: Double?): Notification {
    val percent = ((progress ?: 0.0) * 100).toInt()
    return NotificationCompat.Builder(context, CHANNEL)
      .setSmallIcon(android.R.drawable.stat_sys_download)
      .setContentTitle(title)
      .setContentText(
        if (progress == null) "Préparation sur le serveur…" else "Téléchargement · $percent %"
      )
      .setProgress(100, percent, progress == null)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setContentIntent(openApp())
      .build()
  }

  private fun openApp(): PendingIntent? {
    val intent = context.packageManager.getLaunchIntentForPackage(context.packageName)
      ?: return null
    return PendingIntent.getActivity(
      context,
      0,
      intent,
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
    )
  }

  private fun canNotify(): Boolean {
    val allowed = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
      ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) ==
      PackageManager.PERMISSION_GRANTED
    return allowed && manager.areNotificationsEnabled()
  }

  private companion object {
    const val CHANNEL = "downloads"
    fun progressId(id: Int) = 1_000_000 + id
    fun finishedId(id: Int) = 2_000_000 + id
  }
}
