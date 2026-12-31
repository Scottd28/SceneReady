import ExpoModulesCore
import PDFKit

public class ScriptReaderModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ScriptReader")
    AsyncFunction("read") { (uri: String) -> [String] in
      guard let url = URL(string: uri), url.isFileURL,
            let document = PDFDocument(url: url), !document.isLocked else { return [] }
      return (0..<document.pageCount).map { document.page(at: $0)?.string ?? "" }
    }
  }
}
