import ExpoModulesCore
import PDFKit
import UIKit

// Pages of PDF files drawn by PDFKit, like PdfRenderer on Android.
public class DocumentsModule: Module {
  private var openPath: String?
  private var document: PDFDocument?

  public func definition() -> ModuleDefinition {
    Name("Documents")

    AsyncFunction("pdfInfo") { (source: String) -> [String: Any] in
      let pdf = try self.open(source)
      let sizes = (0..<pdf.pageCount).map { index -> [Int] in
        let box = pdf.page(at: index)?.bounds(for: .mediaBox) ?? .zero
        return [Int(box.width), Int(box.height)]
      }
      return ["pages": pdf.pageCount, "sizes": sizes]
    }

    AsyncFunction("renderPdfPage") { (source: String, index: Int, width: Int) -> String in
      let image = try self.draw(try self.open(source), index, width)
      guard let data = image.jpegData(compressionQuality: 0.85) else {
        throw Exception(name: "PdfError", description: "Page illisible.")
      }
      return data.base64EncodedString()
    }

    AsyncFunction("pdfThumbnail") { (source: String, target: String, width: Int) -> Bool in
      let page = try self.draw(try self.open(source), 0, width)
      // top of the first page, 16:9 like the thumbnails of the library
      let crop = CGRect(
        x: 0, y: 0, width: page.size.width,
        height: min(page.size.height, page.size.width * 9 / 16))
      let image = page.cgImage?.cropping(to: crop).map { UIImage(cgImage: $0) } ?? page
      let url = URL(string: target) ?? URL(fileURLWithPath: target)
      try FileManager.default.createDirectory(
        at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
      try image.jpegData(compressionQuality: 0.8)?.write(to: url)
      return true
    }

    AsyncFunction("closePdf") {
      self.document = nil
      self.openPath = nil
    }
  }

  private func open(_ source: String) throws -> PDFDocument {
    let url = URL(string: source) ?? URL(fileURLWithPath: source)
    if let document = document, openPath == url.path {
      return document
    }
    guard let pdf = PDFDocument(url: url) else {
      throw Exception(name: "PdfError", description: "Ce PDF est illisible.")
    }
    if pdf.isLocked {
      throw Exception(name: "PdfError", description: "Ce PDF est protégé par un mot de passe.")
    }
    document = pdf
    openPath = url.path
    return pdf
  }

  private func draw(_ pdf: PDFDocument, _ index: Int, _ width: Int) throws -> UIImage {
    guard let page = pdf.page(at: index) else {
      throw Exception(name: "PdfError", description: "Page \(index) absente.")
    }
    let box = page.bounds(for: .mediaBox)
    let w = CGFloat(min(max(width, 64), 4096))
    let size = CGSize(width: w, height: max(1, w * box.height / max(box.width, 1)))
    let format = UIGraphicsImageRendererFormat()
    format.scale = 1
    return UIGraphicsImageRenderer(size: size, format: format).image { context in
      UIColor.white.setFill()
      context.fill(CGRect(origin: .zero, size: size))
      context.cgContext.translateBy(x: 0, y: size.height)
      context.cgContext.scaleBy(x: size.width / box.width, y: -size.height / box.height)
      page.draw(with: .mediaBox, to: context.cgContext)
    }
  }
}
