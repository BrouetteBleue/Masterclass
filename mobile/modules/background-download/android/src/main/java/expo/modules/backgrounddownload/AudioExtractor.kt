package expo.modules.backgrounddownload

import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMuxer
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import java.io.File
import java.nio.ByteBuffer

// The sound of a video, copied without re-encoding into an .m4a: a few MB to
// send to the server instead of the whole video. null when there is nothing
// to gain (no video in the file) or nothing to copy (a sound other than AAC,
// the only one an .m4a holds on every Android version): the file is then sent
// as it is.
internal object AudioExtractor {
  suspend fun extract(source: File, output: File): File? {
    val extractor = MediaExtractor()
    try {
      extractor.setDataSource(source.path)
      val mimes = (0 until extractor.trackCount).map {
        extractor.getTrackFormat(it).getString(MediaFormat.KEY_MIME).orEmpty()
      }
      val track = mimes.indexOf(MediaFormat.MIMETYPE_AUDIO_AAC)
      if (mimes.none { it.startsWith("video/") } || track < 0) {
        return null
      }
      copyTrack(extractor, track, output)
      return output
    } catch (error: CancellationException) {
      output.delete()
      throw error
    } catch (error: Exception) {
      output.delete()
      return null
    } finally {
      extractor.release()
    }
  }

  private suspend fun copyTrack(extractor: MediaExtractor, track: Int, output: File) {
    val format = extractor.getTrackFormat(track)
    extractor.selectTrack(track)
    output.parentFile?.mkdirs()
    val muxer = MediaMuxer(output.path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
    try {
      val muxerTrack = muxer.addTrack(format)
      muxer.start()
      val maxSample =
        if (format.containsKey(MediaFormat.KEY_MAX_INPUT_SIZE)) format.getInteger(MediaFormat.KEY_MAX_INPUT_SIZE)
        else 0
      val buffer = ByteBuffer.allocate(maxOf(maxSample, 256 * 1024))
      val info = MediaCodec.BufferInfo()
      while (true) {
        currentCoroutineContext().ensureActive()
        val size = extractor.readSampleData(buffer, 0)
        if (size < 0) {
          break
        }
        val isSync = extractor.sampleFlags and MediaExtractor.SAMPLE_FLAG_SYNC != 0
        info.set(0, size, extractor.sampleTime, if (isSync) MediaCodec.BUFFER_FLAG_KEY_FRAME else 0)
        muxer.writeSampleData(muxerTrack, buffer, info)
        extractor.advance()
      }
      muxer.stop()
    } finally {
      muxer.release()
    }
  }
}
