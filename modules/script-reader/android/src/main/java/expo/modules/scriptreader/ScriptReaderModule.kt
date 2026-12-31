package expo.modules.scriptreader

import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ScriptReaderModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ScriptReader")
    AsyncFunction("read") { uri: String ->
      if (Build.VERSION.SDK_INT < 35) return@AsyncFunction emptyList<String>()
      val resolver = requireNotNull(appContext.reactContext).contentResolver
      requireNotNull(resolver.openFileDescriptor(Uri.parse(uri), "r")).use { fd ->
        PdfRenderer(fd).use { pdf ->
          (0 until pdf.pageCount).map { index ->
            pdf.openPage(index).use { page ->
              page.textContents.joinToString("\n") { it.text }
            }
          }
        }
      }
    }
  }
}
