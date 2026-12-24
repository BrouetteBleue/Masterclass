package expo.modules.backgrounddownload

import android.content.Context
import android.net.Uri
import androidx.work.Constraints
import androidx.work.Data
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkInfo
import androidx.work.WorkManager
import androidx.work.workDataOf
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import java.io.File
import java.util.UUID

// What the app sees of the downloads run by WorkManager: it starts and cancels
// them, asks where one is at, and is told of their progress and of their end
class BackgroundDownloadModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  private val workManager: WorkManager
    get() = WorkManager.getInstance(context)

  private val observer = Observer()

  private class Observer(
    var job: Job? = null,
    val ended: MutableSet<UUID> = mutableSetOf(), // already told to the app
    val progress: MutableMap<UUID, Data> = mutableMapOf()
  )

  override fun definition() = ModuleDefinition {
    Name("BackgroundDownload")

    Events("onProgress", "onEnd")

    OnCreate {
      observer.job = appContext.backgroundCoroutineScope.launch {
        workManager.getWorkInfosByTagFlow(Keys.TAG).collect { infos ->
          infos.forEach(::tell)
        }
      }
    }

    OnDestroy {
      observer.job?.cancel()
    }

    // nothing happens if this download already runs
    AsyncFunction("start") { id: Int, url: String, apiUrl: String, title: String, serverId: String? ->
      enqueue(
        id,
        workDataOf(
          Keys.ID to id,
          Keys.URL to url,
          Keys.API_URL to apiUrl,
          Keys.TITLE to title,
          Keys.SERVER_ID to serverId
        )
      )
    }

    // an effect on a sound of the library; same ids, cancel and getState as
    // the downloads
    AsyncFunction("startEffect") { id: Int, source: String, settings: String, apiUrl: String, title: String, serverId: String? ->
      enqueue(
        id,
        workDataOf(
          Keys.ID to id,
          Keys.KIND to Keys.EFFECT,
          Keys.SOURCE to source,
          Keys.SETTINGS to settings,
          Keys.API_URL to apiUrl,
          Keys.TITLE to title,
          Keys.SERVER_ID to serverId
        )
      )
    }

    // a few seconds of a sound or a video, cut without re-encoding, for the
    // preview of an effect: decoding the whole file would take too much memory.
    // The app deletes the excerpt once read; the ones left behind (app closed
    // meanwhile) are deleted later: not at once, another listening may be
    // reading its own. null when the sound is neither AAC nor MP3.
    AsyncFunction("makeExcerpt") { source: String, start: Double, length: Double ->
      val path = Uri.parse(source).path ?: return@AsyncFunction null
      val directory = File(context.cacheDir, "previews")
      val old = System.currentTimeMillis() - 10 * 60 * 1000
      directory.listFiles()?.filter { it.lastModified() < old }?.forEach { it.delete() }
      AudioExtractor.excerpt(
        File(path),
        directory,
        (start * 1_000_000).toLong(),
        (length * 1_000_000).toLong()
      )?.let { Uri.fromFile(it).toString() }
    }

    // the duration of a sound or a video, and its loudness along it, for the
    // waveform of the cut; null without a sound Android can decode
    AsyncFunction("readWaveform") { source: String, points: Int ->
      val path = Uri.parse(source).path ?: return@AsyncFunction null
      Waveform.read(File(path), points.coerceIn(10, 2000))?.let {
        mapOf("duration" to it.durationUs / 1_000_000.0, "levels" to it.levels.toList())
      }
    }

    AsyncFunction("cancel") { id: Int ->
      workManager.cancelUniqueWork(Keys.workName(id))
      context.getSharedPreferences(Keys.PREFERENCES, Context.MODE_PRIVATE)
        .edit().remove(Keys.serverIdKey(id)).apply()
      Unit
    }

    // where a download is at: running, done, failed, canceled or unknown
    AsyncFunction("getState") { id: Int ->
      val info = workManager.getWorkInfosForUniqueWork(Keys.workName(id)).get().lastOrNull()
      if (info == null) mapOf("state" to "unknown") else describe(info)
    }
  }

  private fun enqueue(id: Int, input: Data) {
    val request = OneTimeWorkRequestBuilder<DownloadWorker>()
      .setInputData(input)
      .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
      .addTag(Keys.TAG)
      .addTag(Keys.idTag(id))
      .build()
    workManager.enqueueUniqueWork(Keys.workName(id), ExistingWorkPolicy.KEEP, request)
  }

  private fun tell(info: WorkInfo) {
    val id = Keys.idOf(info.tags) ?: return
    if (info.state.isFinished) {
      if (observer.ended.add(info.id)) {
        observer.progress.remove(info.id)
        sendEvent("onEnd", describe(info) + ("id" to id))
      }
      return
    }
    val data = info.progress
    if (info.state != WorkInfo.State.RUNNING || data.keyValueMap.isEmpty() ||
      observer.progress[info.id] == data
    ) {
      return
    }
    observer.progress[info.id] = data
    sendEvent(
      "onProgress",
      mapOf(
        "id" to id,
        "stage" to data.getString(Keys.STAGE),
        "progress" to data.getDouble(Keys.PROGRESS, 0.0),
        "serverId" to data.getString(Keys.SERVER_ID)
      )
    )
  }

  private fun describe(info: WorkInfo): Map<String, Any?> =
    when (info.state) {
      WorkInfo.State.SUCCEEDED -> mapOf(
        "state" to "done",
        "uri" to info.outputData.getString(Keys.URI)
      )
      WorkInfo.State.FAILED -> mapOf(
        "state" to "failed",
        "error" to info.outputData.getString(Keys.ERROR),
        "preparing" to info.outputData.getBoolean(Keys.PREPARING, false)
      )
      WorkInfo.State.CANCELLED -> mapOf("state" to "canceled")
      else -> mapOf("state" to "running")
    }
}
