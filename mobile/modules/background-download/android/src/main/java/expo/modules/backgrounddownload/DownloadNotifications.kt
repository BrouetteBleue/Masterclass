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

// The notification of a download or an effect in progress, and the one left
// at its end
internal class DownloadNotifications(
  private val context: Context,
  private val isEffect: Boolean = false
) {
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

  // stage: Keys.UPLOADING, Keys.PREPARING or Keys.DOWNLOADING; progress: 0 to 1
  fun foregroundInfo(id: Int, title: String, stage: String, progress: Double = 0.0): ForegroundInfo {
    val notification = progress(title, stage, progress)
    return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      ForegroundInfo(progressId(id), notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
    } else {
      ForegroundInfo(progressId(id), notification)
    }
  }

  @SuppressLint("MissingPermission") // checked by canNotify
  fun update(id: Int, title: String, stage: String, progress: Double = 0.0) {
    if (canNotify()) {
      manager.notify(progressId(id), progress(title, stage, progress))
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
      .setContentTitle(
        when {
          isEffect && error == null -> "Effet terminé"
          isEffect -> "Échec de l'effet"
          error == null -> "Téléchargement terminé"
          else -> "Échec du téléchargement"
        }
      )
      .setContentText(if (error == null) title else "$title · $error")
      .setContentIntent(openApp())
      .setAutoCancel(true)
      .build()
    manager.notify(finishedId(id), notification)
  }

  private fun progress(title: String, stage: String, progress: Double): Notification {
    val percent = (progress * 100).toInt()
    val waiting = stage == Keys.PREPARING // the server gives no progress
    return NotificationCompat.Builder(context, CHANNEL)
      .setSmallIcon(
        if (stage == Keys.UPLOADING) android.R.drawable.stat_sys_upload
        else android.R.drawable.stat_sys_download
      )
      .setContentTitle(title)
      .setContentText(
        when {
          stage == Keys.UPLOADING -> "Envoi du son · $percent %"
          waiting && isEffect -> "Effet en cours sur le serveur…"
          waiting -> "Préparation sur le serveur…"
          else -> "Téléchargement · $percent %"
        }
      )
      .setProgress(100, percent, waiting)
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
