import ExpoModulesCore
import WebKit

// What the sites left in the browser of the app: cookies (the sessions),
// their storage and the cache. Every WebView of the app shares them.
public class WebDataModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WebData")

    // signs out of every site
    AsyncFunction("clearAll") { (promise: Promise) in
      HTTPCookieStorage.shared.removeCookies(since: Date.distantPast)
      WKWebsiteDataStore.default().removeData(
        ofTypes: WKWebsiteDataStore.allWebsiteDataTypes(),
        modifiedSince: Date.distantPast
      ) {
        promise.resolve(nil)
      }
    }.runOnQueue(.main)
  }
}
