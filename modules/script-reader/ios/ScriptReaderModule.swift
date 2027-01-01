import ExpoModulesCore
import PDFKit
import Vision

public class ScriptReaderModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ScriptReader")
    Events("onReadProgress")
    AsyncFunction("readPages") { (uri: String, requestId: String, first: Int, last: Int, spread: Bool) throws -> [String] in
      guard let url = URL(string: uri), url.isFileURL,
            let document = PDFDocument(url: url), !document.isLocked else {
        throw NSError(domain: "ScriptReader", code: 1, userInfo: [NSLocalizedDescriptionKey: "The PDF could not be opened."])
      }
      let start = max(0, first - 1)
      let end = last == 0 ? document.pageCount : min(last, document.pageCount)
      guard start < end else { return [] }
      return try (start..<end).map { index in
        guard let page = document.page(at: index) else { return "" }
        let text = try autoreleasepool {
          let embeddedText = page.string?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
          return embeddedText.isEmpty ? try Self.recognize(page, spread: spread) : embeddedText
        }
        sendEvent("onReadProgress", [
          "requestId": requestId,
          "page": index - start + 1,
          "totalPages": end - start
        ])
        return text
      }
    }
  }

  private static func recognize(_ page: PDFPage, spread: Bool) throws -> String {
    let bounds = page.bounds(for: .mediaBox)
    let scale = min(3, 2800 / max(bounds.width, bounds.height))
    let size = CGSize(width: bounds.width * scale, height: bounds.height * scale)
    guard let image = page.thumbnail(of: size, for: .mediaBox).cgImage else {
      throw NSError(domain: "ScriptReader", code: 2, userInfo: [NSLocalizedDescriptionKey: "A PDF page could not be rendered."])
    }
    if spread {
      let half = image.width / 2
      return try [0, half].map { x in
        let rect = CGRect(x: x, y: 0, width: x == 0 ? half : image.width - half, height: image.height)
        guard let side = image.cropping(to: rect) else { throw NSError(domain: "ScriptReader", code: 3) }
        return try recognizeImage(side)
      }.joined(separator: "\n\n")
    }
    return try recognizeImage(image)
  }

  private static func recognizeImage(_ image: CGImage) throws -> String {
    func read(_ level: VNRequestTextRecognitionLevel) throws -> String {
      let request = VNRecognizeTextRequest()
      request.recognitionLevel = level
      request.usesLanguageCorrection = level == .accurate
      request.automaticallyDetectsLanguage = level == .accurate
      try VNImageRequestHandler(cgImage: image).perform([request])
      return (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n")
    }
    do { return try read(.accurate) }
    catch { return try read(.fast) }
  }
}
