package expo.modules.webdata

import android.webkit.CookieManager
import android.webkit.WebStorage
import android.webkit.WebView
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// What the sites left in the browser of the app: cookies (the sessions),
// their storage and the cache. Every WebView of the app shares them.
class WebDataModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("WebData")

    // signs out of every site
    AsyncFunction("clearAll") { promise: Promise ->
      val context = appContext.reactContext
      val cookies = CookieManager.getInstance()
      cookies.removeAllCookies {
        cookies.flush()
        WebStorage.getInstance().deleteAllData()
        context?.let { WebView(it).apply { clearCache(true); destroy() } }
        promise.resolve(null)
      }
    }.runOnQueue(Queues.MAIN)
  }
}
