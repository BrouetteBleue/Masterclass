package expo.modules.backgrounddownload

import android.content.Context
import android.net.Uri
import android.os.SystemClock
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

// A failure the user can understand, shown as is in the app
internal open class DownloadException(message: String) : Exception(message)

internal class ServerException(val status: Int) :
  DownloadException("Le serveur a répondu $status.")

// One download, the same three steps as in the app: the server prepares the
// media, the worker asks until it is ready, then receives the file. An effect
// has the same steps, but begins by sending a sound of the library to the
// server, which applies the effect to it. Android keeps the worker alive with
// its notification while the app is in the background or closed. The file is
// left in the cache, where the app takes it.
class DownloadWorker(context: Context, params: WorkerParameters) :
  CoroutineWorker(context, params) {

  private val id = inputData.getInt(Keys.ID, -1)
  private val url = inputData.getString(Keys.URL).orEmpty()
  private val apiUrl = inputData.getString(Keys.API_URL).orEmpty().trimEnd('/')
  private val title = inputData.getString(Keys.TITLE) ?: "Téléchargement"
  private val isEffect = inputData.getString(Keys.KIND) == Keys.EFFECT
  private val route = if (isEffect) "effects" else "downloads" // on the server
  private val preferences =
    context.getSharedPreferences(Keys.PREFERENCES, Context.MODE_PRIVATE)
  private val notifications = DownloadNotifications(context, isEffect)
  // same place as the downloads made by the app itself
  private val partial = File(File(context.cacheDir, "downloads"), id.toString())
  // sound taken out of a video, deleted once sent
  private val extracted = File(File(context.cacheDir, "effects"), "$id.m4a")

  override suspend fun doWork(): Result = withContext(Dispatchers.IO) {
    val stage = Stage()
    try {
      keepAlive()
      val serverId = prepare()
      stage.preparing = false
      report(Keys.DOWNLOADING, 0.0)
      receive(serverId)
      preferences.edit().remove(Keys.serverIdKey(id)).apply()
      notifications.finished(id, title, null)
      Result.success(workDataOf(Keys.URI to Uri.fromFile(partial).toString()))
    } catch (error: CancellationException) {
      partial.delete() // canceled from the app
      extracted.delete()
      throw error
    } catch (error: Exception) {
      partial.delete()
      extracted.delete()
      // a failure on the server side will fail again with the same id
      if (stage.preparing) {
        preferences.edit().remove(Keys.serverIdKey(id)).apply()
      }
      val message = (error as? DownloadException)?.message ?: NO_ANSWER
      notifications.finished(id, title, message)
      Result.failure(workDataOf(Keys.ERROR to message, Keys.PREPARING to stage.preparing))
    }
  }

  private class Stage(var preparing: Boolean = true)

  // the notification that keeps the worker alive; Android may refuse it when
  // the worker starts again while the app is in the background: it then runs
  // without, as long as Android lets it
  private suspend fun keepAlive() {
    try {
      setForeground(notifications.foregroundInfo(id, title, Keys.PREPARING))
    } catch (error: IllegalStateException) {
      // ForegroundServiceStartNotAllowedException; a cancellation goes on
      if (error is CancellationException) {
        throw error
      }
    }
  }

  private suspend fun prepare(): String {
    val known = preferences.getString(Keys.serverIdKey(id), null)
      ?: inputData.getString(Keys.SERVER_ID)
    if (known != null) {
      try {
        setProgress(workDataOf(Keys.STAGE to Keys.PREPARING))
        waitUntilPrepared(known)
        return known
      } catch (error: ServerException) {
        // 404: the server forgot this media (restarted or expired), ask again
        if (error.status != 404) {
          throw error
        }
      }
    }
    val serverId =
      if (isEffect) upload()
      else requestJson("/downloads?url=${URLEncoder.encode(url, "UTF-8")}", "POST").getString("id")
    preferences.edit().putString(Keys.serverIdKey(id), serverId).apply()
    setProgress(workDataOf(Keys.STAGE to Keys.PREPARING, Keys.SERVER_ID to serverId))
    notifications.update(id, title, Keys.PREPARING)
    waitUntilPrepared(serverId)
    return serverId
  }

  private suspend fun waitUntilPrepared(serverId: String) {
    while (true) {
      val answer = requestJson("/$route/$serverId")
      when (answer.optString("status")) {
        "ready" -> return
        "error" -> throw DownloadException(
          answer.optString("error").ifEmpty {
            if (isEffect) "Le serveur n'a pas réussi à appliquer l'effet."
            else "Le serveur n'a pas réussi à récupérer ce média."
          }
        )
      }
      delay(POLL_INTERVAL)
    }
  }

  // send the sound to the server, returns the id it gave to the effect
  private suspend fun upload(): String {
    val path = Uri.parse(inputData.getString(Keys.SOURCE).orEmpty()).path
    val source = path?.let(::File)?.takeIf { it.isFile }
      ?: throw DownloadException("Le morceau d'origine n'existe plus.")
    val file = AudioExtractor.extract(source, extracted) ?: source
    val settings = inputData.getString(Keys.SETTINGS).orEmpty()
    val connection = open("/effects?$settings", FILE_TIMEOUT)
    try {
      connection.requestMethod = "POST"
      connection.doOutput = true
      connection.setRequestProperty("Content-Type", "application/octet-stream")
      connection.setFixedLengthStreamingMode(file.length())
      report(Keys.UPLOADING, 0.0)
      val sent = Progress()
      connection.outputStream.use { output ->
        FileInputStream(file).use { input ->
          val buffer = ByteArray(64 * 1024)
          while (true) {
            currentCoroutineContext().ensureActive()
            val read = input.read(buffer)
            if (read < 0) {
              break
            }
            output.write(buffer, 0, read)
            sent.bytes += read
            reportIfChanged(Keys.UPLOADING, sent, sent.bytes.toDouble() / file.length())
          }
        }
      }
      when (val status = answer(connection)) {
        in 200..299 -> {}
        413 -> throw DownloadException("Ce fichier est trop lourd pour le serveur.")
        429 -> throw DownloadException("Trop d'effets demandés : réessaie dans une heure.")
        else -> throw ServerException(status)
      }
      return JSONObject(connection.inputStream.bufferedReader().use { it.readText() }).getString("id")
    } catch (error: IOException) {
      throw DownloadException(NO_ANSWER)
    } finally {
      connection.disconnect()
      extracted.delete()
    }
  }

  private suspend fun receive(serverId: String) {
    partial.parentFile?.mkdirs()
    val connection = open("/$route/$serverId/file", FILE_TIMEOUT)
    try {
      val status = answer(connection)
      if (status != HttpURLConnection.HTTP_OK) {
        throw ServerException(status)
      }
      val total = connection.contentLengthLong
      val sent = Progress()
      connection.inputStream.use { input ->
        FileOutputStream(partial).use { output ->
          val buffer = ByteArray(64 * 1024)
          while (true) {
            currentCoroutineContext().ensureActive()
            val read = input.read(buffer)
            if (read < 0) {
              break
            }
            output.write(buffer, 0, read)
            sent.bytes += read
            if (total > 0) {
              reportIfChanged(Keys.DOWNLOADING, sent, sent.bytes.toDouble() / total)
            }
          }
        }
      }
      if (total > 0 && sent.bytes != total) {
        throw DownloadException("Le téléchargement a été interrompu.")
      }
    } catch (error: IOException) {
      throw DownloadException(NO_ANSWER)
    } finally {
      connection.disconnect()
    }
  }

  private class Progress(var bytes: Long = 0, var value: Double = 0.0, var time: Long = 0)

  // at most every REPORT_INTERVAL, for one percent more
  private suspend fun reportIfChanged(stage: String, sent: Progress, value: Double) {
    val now = SystemClock.elapsedRealtime()
    if (value - sent.value >= 0.01 && now - sent.time >= REPORT_INTERVAL) {
      sent.value = value
      sent.time = now
      report(stage, value)
    }
  }

  private suspend fun report(stage: String, progress: Double) {
    setProgress(workDataOf(Keys.STAGE to stage, Keys.PROGRESS to progress))
    notifications.update(id, title, stage, progress)
  }

  private fun open(path: String, timeout: Int = REQUEST_TIMEOUT): HttpURLConnection {
    val connection = URL("$apiUrl$path").openConnection() as HttpURLConnection
    connection.connectTimeout = timeout
    connection.readTimeout = timeout
    return connection
  }

  private fun answer(connection: HttpURLConnection): Int =
    try {
      connection.responseCode
    } catch (error: IOException) {
      throw DownloadException(NO_ANSWER)
    }

  private fun requestJson(path: String, method: String = "GET"): JSONObject {
    val connection = open(path)
    connection.requestMethod = method
    try {
      val status = answer(connection)
      if (status !in 200..299) {
        throw ServerException(status)
      }
      return JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
    } catch (error: IOException) {
      throw DownloadException(NO_ANSWER)
    } finally {
      connection.disconnect()
    }
  }

  private companion object {
    const val NO_ANSWER = "Le serveur ne répond pas."
    const val REQUEST_TIMEOUT = 15_000
    const val FILE_TIMEOUT = 30_000
    const val POLL_INTERVAL = 2_000L
    const val REPORT_INTERVAL = 500L
  }
}
