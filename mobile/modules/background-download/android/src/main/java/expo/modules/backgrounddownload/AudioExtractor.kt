package expo.modules.backgrounddownload

import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMuxer
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import java.io.File
import java.io.FileOutputStream
import java.nio.ByteBuffer

// The sound of a file, copied without re-encoding: AAC into an .m4a, MP3
// frames into an .mp3 (a stream of frames is a valid mp3). Used to send only
// the sound of a video to the server, and to cut the excerpt the effect
// preview plays.
internal object AudioExtractor {
  // The sound of a video, a few MB to send instead of the whole video. null
  // when there is nothing to gain (no video in the file) or nothing to copy
  // (a sound other than AAC): the file is then sent as it is.
  suspend fun extract(source: File, output: File): File? {
    val job = currentCoroutineContext()[Job]
    return try {
      copy(source, output, onlyFromVideo = true, start = { 0 }, lengthUs = Long.MAX_VALUE - 1) {
        job?.ensureActive()
      }
    } catch (error: CancellationException) {
      output.delete()
      throw error
    }
  }

  // `lengthUs` of sound from `startUs` (less at the end of the file), into
  // `directory`; with a negative `startUs`, from a third into the file, where
  // the music usually is (the whole file when shorter). null when the sound
  // is neither AAC nor MP3.
  fun excerpt(source: File, directory: File, startUs: Long, lengthUs: Long): File? {
    directory.mkdirs()
    val m4a = File(directory, "excerpt-${System.nanoTime()}.m4a")
    val start = { durationUs: Long ->
      if (startUs >= 0) minOf(startUs, durationUs)
      else minOf(durationUs / 3, durationUs - lengthUs).coerceAtLeast(0)
    }
    return copy(source, m4a, onlyFromVideo = false, start = start, lengthUs = lengthUs) {}
  }

  private fun copy(
    source: File,
    output: File,
    onlyFromVideo: Boolean,
    start: (durationUs: Long) -> Long,
    lengthUs: Long,
    checkActive: () -> Unit
  ): File? {
    val extractor = MediaExtractor()
    try {
      extractor.setDataSource(source.path)
      val mimes = (0 until extractor.trackCount).map {
        extractor.getTrackFormat(it).getString(MediaFormat.KEY_MIME).orEmpty()
      }
      if (onlyFromVideo && mimes.none { it.startsWith("video/") }) {
        return null
      }
      val aac = mimes.indexOf(MediaFormat.MIMETYPE_AUDIO_AAC)
      val mp3 = mimes.indexOf(MediaFormat.MIMETYPE_AUDIO_MPEG)
      val track = if (aac >= 0) aac else mp3
      val startUs = if (track >= 0) start(durationOf(extractor, track)) else 0
      return when {
        aac >= 0 -> {
          extractor.selectTrack(aac)
          seek(extractor, startUs)
          muxAac(extractor, extractor.getTrackFormat(aac), output, startUs + lengthUs, checkActive)
          output
        }
        mp3 >= 0 && !onlyFromVideo -> {
          extractor.selectTrack(mp3)
          seek(extractor, startUs)
          val file = File(output.path.removeSuffix(".m4a") + ".mp3")
          writeFrames(extractor, file, startUs + lengthUs, checkActive)
          file
        }
        else -> null
      }
    } catch (error: CancellationException) {
      throw error
    } catch (error: Exception) {
      output.delete()
      File(output.path.removeSuffix(".m4a") + ".mp3").delete()
      return null
    } finally {
      extractor.release()
    }
  }

  private const val SEEK_TOLERANCE_US = 500_000L

  // a fragmented MP4 (as some sites give) does not say its duration: the time
  // of its last sample then. The extractor is left at the start, no track
  // selected.
  fun durationOf(extractor: MediaExtractor, track: Int): Long {
    val format = extractor.getTrackFormat(track)
    if (format.containsKey(MediaFormat.KEY_DURATION) && format.getLong(MediaFormat.KEY_DURATION) > 0) {
      return format.getLong(MediaFormat.KEY_DURATION)
    }
    extractor.selectTrack(track)
    try {
      extractor.seekTo(Long.MAX_VALUE / 2, MediaExtractor.SEEK_TO_PREVIOUS_SYNC)
      var last = extractor.sampleTime
      while (extractor.advance()) {
        last = maxOf(last, extractor.sampleTime)
      }
      return last.coerceAtLeast(0)
    } finally {
      extractor.unselectTrack(track)
      extractor.seekTo(0, MediaExtractor.SEEK_TO_PREVIOUS_SYNC)
    }
  }

  // Android cannot seek in a fragmented MP4 and stays at the start: the
  // samples before `startUs` are then skipped one by one (unread)
  private fun seek(extractor: MediaExtractor, startUs: Long) {
    if (startUs > 0) {
      extractor.seekTo(startUs, MediaExtractor.SEEK_TO_PREVIOUS_SYNC)
      while (extractor.sampleTime in 0 until startUs - SEEK_TOLERANCE_US && extractor.advance()) {
        // skipped
      }
    }
  }

  private fun buffer(format: MediaFormat): ByteBuffer {
    val maxSample =
      if (format.containsKey(MediaFormat.KEY_MAX_INPUT_SIZE)) format.getInteger(MediaFormat.KEY_MAX_INPUT_SIZE)
      else 0
    return ByteBuffer.allocate(maxOf(maxSample, 256 * 1024))
  }

  // the samples, their times starting at 0: an excerpt does not begin with
  // the silence of the part left out
  private fun muxAac(
    extractor: MediaExtractor,
    format: MediaFormat,
    output: File,
    endUs: Long,
    checkActive: () -> Unit
  ) {
    output.parentFile?.mkdirs()
    val muxer = MediaMuxer(output.path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
    try {
      val track = muxer.addTrack(format)
      muxer.start()
      val buffer = buffer(format)
      val info = MediaCodec.BufferInfo()
      val firstUs = extractor.sampleTime.coerceAtLeast(0)
      while (true) {
        checkActive()
        val size = extractor.readSampleData(buffer, 0)
        if (size < 0 || extractor.sampleTime > endUs) {
          break
        }
        val isSync = extractor.sampleFlags and MediaExtractor.SAMPLE_FLAG_SYNC != 0
        info.set(0, size, extractor.sampleTime - firstUs, if (isSync) MediaCodec.BUFFER_FLAG_KEY_FRAME else 0)
        muxer.writeSampleData(track, buffer, info)
        extractor.advance()
      }
      muxer.stop()
    } finally {
      muxer.release()
    }
  }

  private fun writeFrames(
    extractor: MediaExtractor,
    output: File,
    endUs: Long,
    checkActive: () -> Unit
  ) {
    val buffer = buffer(extractor.getTrackFormat(extractor.sampleTrackIndex))
    val bytes = ByteArray(buffer.capacity())
    FileOutputStream(output).use { stream ->
      while (true) {
        checkActive()
        val size = extractor.readSampleData(buffer, 0)
        if (size < 0 || extractor.sampleTime > endUs) {
          break
        }
        buffer.get(bytes, 0, size)
        buffer.clear()
        stream.write(bytes, 0, size)
        extractor.advance()
      }
    }
  }
}
