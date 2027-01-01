package expo.modules.scriptreader

import android.graphics.Bitmap
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.TextRecognizer
import com.google.mlkit.vision.text.latin.TextRecognizerOptions

class ScriptReaderModule : Module() {
  private var engine: TextToSpeech? = null
  private var pending: Promise? = null
  private fun stopCue() {
    pending?.resolve(false)
    pending = null
    engine?.stop()
    engine?.shutdown()
    engine = null
  }

  override fun definition() = ModuleDefinition {
    Name("ScriptReader")
    Events("onReadProgress")
    OnDestroy { stopCue() }
    AsyncFunction("stopCue") { stopCue() }.runOnQueue(Queues.MAIN)
    AsyncFunction("playCue") { text: String, speed: Double, result: Promise ->
      stopCue()
      pending = result
      val context = requireNotNull(appContext.reactContext)
      val main = android.os.Handler(android.os.Looper.getMainLooper())
      fun finish(ok: Boolean) {
        main.post {
          if (pending === result) {
            pending = null
            result.resolve(ok)
            stopCue()
          }
        }
      }
      engine = TextToSpeech(context) { status ->
        main.post {
          if (pending !== result) return@post
          val tts = engine
          val voice = tts?.voices?.firstOrNull {
            it.locale.language == "en" && !it.isNetworkConnectionRequired &&
              !it.features.contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)
          }
          if (status != TextToSpeech.SUCCESS || tts == null || voice == null ||
              tts.setVoice(voice) != TextToSpeech.SUCCESS || tts.voice != voice) {
            finish(false)
            return@post
          }
          tts.setSpeechRate(speed.toFloat())
          tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(id: String?) {}
            override fun onDone(id: String?) = finish(true)
            override fun onError(id: String?) = finish(false)
          })
          if (tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "cue") == TextToSpeech.ERROR) finish(false)
        }
      }
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("readPages") { uri: String, requestId: String, first: Int, last: Int, spread: Boolean ->
      val resolver = requireNotNull(appContext.reactContext).contentResolver
      requireNotNull(resolver.openFileDescriptor(Uri.parse(uri), "r")).use { fd ->
        PdfRenderer(fd).use { pdf ->
          val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
          try {
            val start = (first - 1).coerceAtLeast(0)
            val end = if (last == 0) pdf.pageCount else minOf(last, pdf.pageCount)
            (start until end).map { index ->
              pdf.openPage(index).use { page ->
                val embeddedText = if (Build.VERSION.SDK_INT >= 35) {
                  page.textContents.joinToString("\n") { it.text }.trim()
                } else {
                  ""
                }
                val text = if (embeddedText.isNotEmpty()) embeddedText else recognize(page, recognizer, spread)
                sendEvent("onReadProgress", mapOf(
                  "requestId" to requestId,
                  "page" to index - start + 1,
                  "totalPages" to end - start
                ))
                text
              }
            }
          } finally {
            recognizer.close()
          }
        }
      }
    }
  }

  private fun recognize(page: PdfRenderer.Page, recognizer: TextRecognizer, spread: Boolean): String {
    val scale = minOf(3f, 2800f / maxOf(page.width, page.height).toFloat())
    val bitmap = Bitmap.createBitmap(
      (page.width * scale).toInt().coerceAtLeast(1),
      (page.height * scale).toInt().coerceAtLeast(1),
      Bitmap.Config.ARGB_8888
    )
    return try {
      page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
      fun readImage(image: Bitmap) = Tasks.await(recognizer.process(InputImage.fromBitmap(image, 0))).text
      if (!spread || bitmap.width < 2) readImage(bitmap) else {
        val half = bitmap.width / 2
        listOf(0, half).joinToString("\n\n") { x ->
          val side = Bitmap.createBitmap(bitmap, x, 0, if (x == 0) half else bitmap.width - half, bitmap.height)
          try { readImage(side) } finally { side.recycle() }
        }
      }
    } finally {
      bitmap.recycle()
    }
  }
}
