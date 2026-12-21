package expo.modules.backgrounddownload

// Names shared by the module and the worker
internal object Keys {
  const val TAG = "masterclass-download"
  private const val ID_TAG = "download-id-"

  // input of a download
  const val ID = "id"
  const val URL = "url"
  const val API_URL = "apiUrl"
  const val TITLE = "title"
  const val SERVER_ID = "serverId"

  // input of an effect: a sound of the library sent to the server
  const val KIND = "kind"
  const val EFFECT = "effect"
  const val SOURCE = "source" // file:// uri of the sound or the video
  const val SETTINGS = "settings" // query string of the effect: speed=0.85&...

  // stages, in their order (PREPARING is also a key of the result)
  const val UPLOADING = "uploading"
  const val DOWNLOADING = "downloading"

  // progress and result
  const val STAGE = "stage"
  const val PROGRESS = "progress"
  const val URI = "uri"
  const val ERROR = "error"
  const val PREPARING = "preparing"

  // id the server gave to a media, kept to take the download up after the
  // worker was stopped (the server keeps a prepared file for an hour)
  const val PREFERENCES = "background-download"

  fun workName(id: Int) = "download-$id"
  fun idTag(id: Int) = "$ID_TAG$id"
  fun serverIdKey(id: Int) = "server-$id"

  fun idOf(tags: Set<String>): Int? =
    tags.firstOrNull { it.startsWith(ID_TAG) }?.removePrefix(ID_TAG)?.toIntOrNull()
}
