package expo.modules.backgrounddownload

import android.media.AudioFormat
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.sqrt

// The loudness of a sound along its duration, to draw its waveform: `points`
// levels from 0 to 1 (the loudest). Decoding the whole sound took more than a
// minute for a long video: each level is measured on a short window in the
// middle of its slice, reached by a seek.
internal object Waveform {
  class Result(val durationUs: Long, val levels: DoubleArray)

  private const val WINDOW_US = 300_000L
  private const val WAIT_US = 2_000L // only when the decoder had nothing to do
  private const val SEEK_TOLERANCE_US = 500_000L

  fun read(source: File, points: Int): Result? {
    val extractor = MediaExtractor()
    try {
      extractor.setDataSource(source.path)
      val track = (0 until extractor.trackCount).firstOrNull {
        extractor.getTrackFormat(it).getString(MediaFormat.KEY_MIME).orEmpty().startsWith("audio/")
      } ?: return null
      val durationUs = AudioExtractor.durationOf(extractor, track)
      if (durationUs <= 0) {
        return null
      }
      extractor.selectTrack(track)
      val format = extractor.getTrackFormat(track)
      val codec = MediaCodec.createDecoderByType(format.getString(MediaFormat.KEY_MIME)!!)
      codec.configure(format, null, null, 0)
      codec.start()
      try {
        val reader = WindowReader(extractor, codec)
        val levels = DoubleArray(points) { index ->
          val centerUs = ((index + 0.5) / points * durationUs).toLong()
          reader.level(maxOf(0, centerUs - WINDOW_US / 2))
        }
        val loudest = levels.maxOrNull()?.takeIf { it > 0 } ?: 1.0
        return Result(durationUs, DoubleArray(points) { levels[it] / loudest })
      } finally {
        codec.stop()
        codec.release()
      }
    } catch (error: Exception) {
      return null
    } finally {
      extractor.release()
    }
  }

  private class WindowReader(val extractor: MediaExtractor, val codec: MediaCodec) {
    // Android cannot seek in a fragmented MP4: the windows, in order, are then
    // reached by skipping samples
    var canSeek = true
    var isFloat = false
    val info = MediaCodec.BufferInfo()

    // RMS of the sound from `startUs` for WINDOW_US
    fun level(startUs: Long): Double {
      reach(startUs)
      codec.flush()
      val endUs = startUs + WINDOW_US
      var sum = 0.0
      var count = 0
      var inputDone = false
      var buffers = 0
      while (true) {
        var isFed = false
        if (!inputDone) {
          val index = codec.dequeueInputBuffer(0)
          if (index >= 0) {
            isFed = true
            val buffer = codec.getInputBuffer(index)!!
            val size = extractor.readSampleData(buffer, 0)
            if (size < 0 || extractor.sampleTime > endUs) {
              codec.queueInputBuffer(index, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
              inputDone = true
            } else {
              codec.queueInputBuffer(index, 0, size, extractor.sampleTime, 0)
              extractor.advance()
            }
          }
        }
        val output = codec.dequeueOutputBuffer(info, if (isFed) 0 else WAIT_US)
        if (output == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
          val outputFormat = codec.outputFormat
          isFloat = outputFormat.containsKey(MediaFormat.KEY_PCM_ENCODING) &&
            outputFormat.getInteger(MediaFormat.KEY_PCM_ENCODING) == AudioFormat.ENCODING_PCM_FLOAT
        } else if (output >= 0) {
          // the first buffer after a seek can be the decoder warming up
          if (info.size > 0 && buffers++ > 0) {
            val samples = samplesOf(codec.getOutputBuffer(output)!!, info, isFloat)
            samples.forEach { sum += it * it }
            count += samples.size
          }
          codec.releaseOutputBuffer(output, false)
          if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) {
            break
          }
        }
      }
      return if (count > 0) sqrt(sum / count) else 0.0
    }

    private fun reach(startUs: Long) {
      if (canSeek) {
        extractor.seekTo(startUs, MediaExtractor.SEEK_TO_PREVIOUS_SYNC)
        if (startUs > SEEK_TOLERANCE_US && extractor.sampleTime in 0 until startUs - SEEK_TOLERANCE_US) {
          canSeek = false
        }
      }
      while (extractor.sampleTime in 0 until startUs && extractor.advance()) {
        // skipped, unread
      }
    }
  }

  private fun samplesOf(buffer: ByteBuffer, info: MediaCodec.BufferInfo, isFloat: Boolean): FloatArray {
    val bytes = buffer.duplicate().order(ByteOrder.nativeOrder())
    bytes.position(info.offset)
    bytes.limit(info.offset + info.size)
    return if (isFloat) {
      val floats = bytes.asFloatBuffer()
      FloatArray(floats.remaining()) { floats.get(it) }
    } else {
      val shorts = bytes.asShortBuffer()
      FloatArray(shorts.remaining()) { shorts.get(it) / 32768f }
    }
  }
}
