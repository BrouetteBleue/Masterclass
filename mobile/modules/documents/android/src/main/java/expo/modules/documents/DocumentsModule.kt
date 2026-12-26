package expo.modules.documents

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.util.Base64
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream

class PdfException(message: String) : CodedException(message)

// Pages of PDF files drawn by Android (PdfRenderer): the viewer asks for the
// pages one by one as they scroll into view.
class DocumentsModule : Module() {
  private val lock = Any()

  // the PDF being read stays open: every page of it is asked in a row
  private var openPath: String? = null
  private var descriptor: ParcelFileDescriptor? = null
  private var renderer: PdfRenderer? = null

  override fun definition() = ModuleDefinition {
    Name("Documents")

    // size of every page, in points
    AsyncFunction("pdfInfo") { source: String ->
      synchronized(lock) {
        val pdf = open(source)
        val sizes = (0 until pdf.pageCount).map { index ->
          pdf.openPage(index).use { listOf(it.width, it.height) }
        }
        mapOf("pages" to pdf.pageCount, "sizes" to sizes)
      }
    }

    // one page as a JPEG in base64, `width` pixels wide
    AsyncFunction("renderPdfPage") { source: String, index: Int, width: Int ->
      synchronized(lock) {
        val bitmap = draw(open(source), index, width)
        val bytes = ByteArrayOutputStream()
        bitmap.compress(Bitmap.CompressFormat.JPEG, 85, bytes)
        bitmap.recycle()
        Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP)
      }
    }

    // top of the first page, 16:9 like the thumbnails of the library, saved
    // as a JPEG at `target`
    AsyncFunction("pdfThumbnail") { source: String, target: String, width: Int ->
      synchronized(lock) {
        val page = draw(open(source), 0, width)
        val height = minOf(page.height, page.width * 9 / 16)
        val bitmap = Bitmap.createBitmap(page, 0, 0, page.width, height)
        val file = File(Uri.parse(target).path ?: target)
        file.parentFile?.mkdirs()
        FileOutputStream(file).use { bitmap.compress(Bitmap.CompressFormat.JPEG, 80, it) }
        if (bitmap !== page) {
          bitmap.recycle()
        }
        page.recycle()
        true
      }
    }

    // the viewer is closed, or the file changed (edited in another app)
    AsyncFunction("closePdf") {
      synchronized(lock) { close() }
    }

    OnDestroy {
      synchronized(lock) { close() }
    }
  }

  private fun open(source: String): PdfRenderer {
    val path = Uri.parse(source).path ?: source
    val current = renderer
    if (current != null && path == openPath) {
      return current
    }
    close()
    val file = File(path)
    if (!file.exists()) {
      throw PdfException("Ce fichier n'existe plus.")
    }
    val fd = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
    val pdf = try {
      PdfRenderer(fd)
    } catch (error: SecurityException) {
      fd.close()
      throw PdfException("Ce PDF est protégé par un mot de passe.")
    } catch (error: Exception) {
      fd.close()
      throw PdfException("Ce PDF est illisible.")
    }
    descriptor = fd
    renderer = pdf
    openPath = path
    return pdf
  }

  private fun close() {
    renderer?.close()
    descriptor?.close()
    renderer = null
    descriptor = null
    openPath = null
  }

  private fun draw(pdf: PdfRenderer, index: Int, width: Int): Bitmap {
    if (index < 0 || index >= pdf.pageCount) {
      throw PdfException("Page $index absente.")
    }
    return pdf.openPage(index).use { page ->
      val w = width.coerceIn(64, 4096)
      val h = (w.toLong() * page.height / page.width).toInt().coerceIn(1, 8192)
      val bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
      bitmap.eraseColor(Color.WHITE) // PDF pages are transparent
      page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
      bitmap
    }
  }
}
