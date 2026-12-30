import io
import os
import time

# Prevent OpenMP thread contention between PyTorch (Kokoro) and CTranslate2 (Whisper)
os.environ.setdefault("OMP_NUM_THREADS", "4")
os.environ.setdefault("MKL_NUM_THREADS", "4")

import numpy as np
import soundfile as sf
import pymupdf
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, HTMLResponse
from faster_whisper import WhisperModel
from kokoro import KModel, KPipeline

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# 1. Load English Whisper model with explicit cpu_threads=4 so it doesn't stall behind PyTorch
stt_model = WhisperModel("base.en", device="cpu", compute_type="int8", cpu_threads=4)

# 2. Load Kokoro on CPU
shared_kmodel = KModel().to("cpu").eval()
pipelines = {
    "a": KPipeline(lang_code="a", model=shared_kmodel, device="cpu"),
    "b": KPipeline(lang_code="b", model=shared_kmodel, device="cpu"),
}

# Preload voices and warm up both TTS and STT so first user click is fast
for voice_id in ["am_adam", "af_bella", "bm_george", "bf_emma"]:
    lang = voice_id[0]
    pipelines[lang].load_voice(voice_id)

for _ in pipelines["b"]("Ready.", voice="bm_george"):
    pass

list(stt_model.transcribe(np.zeros(16000, dtype=np.float32), language="en", beam_size=2)[0])

# In-memory cache so repeated rehearsal lines play in 0ms
tts_cache: dict[tuple[str, str], bytes] = {}
MAX_PDF_BYTES = 25 * 1024 * 1024  # 25 MB cap to keep RAM usage safe


@app.post("/extract-pdf")
async def extract_pdf(file: UploadFile = File(...)):
    pdf_bytes = await file.read()
    if len(pdf_bytes) > MAX_PDF_BYTES:
        raise HTTPException(status_code=413, detail="PDF exceeds 25 MB limit.")

    doc = pymupdf.open(stream=pdf_bytes, filetype="pdf")
    full_text = "\n".join(page.get_text("text") for page in doc).strip()
    total_pages = len(doc)
    doc.close()

    return {
        "filename": file.filename,
        "total_pages": total_pages,
        "text": full_text,
        "is_scanned": len(full_text) == 0,
    }


@app.get("/tts")
def text_to_speech(
    text: str = "To be, or not to be, that is the question.",
    voice: str = "bm_george",
):
    cache_key = (text.strip(), voice)
    if cache_key in tts_cache:
        return StreamingResponse(io.BytesIO(tts_cache[cache_key]), media_type="audio/wav")

    start_t = time.time()
    lang = voice[0] if voice[0] in pipelines else "a"
    audio_chunks = []
    for _, _, audio in pipelines[lang](text, voice=voice):
        if audio is not None:
            arr = audio.detach().cpu().numpy() if hasattr(audio, "detach") else np.asarray(audio)
            audio_chunks.append(arr)

    full_audio = np.concatenate(audio_chunks)
    buf = io.BytesIO()
    sf.write(buf, full_audio, 24000, format="WAV")
    wav_bytes = buf.getvalue()
    tts_cache[cache_key] = wav_bytes

    print(f"TTS ({voice}) generated {len(full_audio)/24000:.1f}s in {time.time() - start_t:.2f}s")
    return StreamingResponse(io.BytesIO(wav_bytes), media_type="audio/wav")


@app.get("/tts-stream")
def text_to_speech_stream(
    text: str = "To be, or not to be, that is the question.",
    voice: str = "bm_george",
):
    lang = voice[0] if voice[0] in pipelines else "a"

    def pcm_generator():
        start_t = time.time()
        first = True
        for _, _, audio in pipelines[lang](text, voice=voice):
            if audio is not None:
                arr = audio.detach().cpu().numpy() if hasattr(audio, "detach") else np.asarray(audio)
                pcm16 = (np.clip(arr, -1.0, 1.0) * 32767).astype(np.int16)
                if first:
                    print(f"TTS stream ({voice}) first audio in {time.time() - start_t:.2f}s")
                    first = False
                yield pcm16.tobytes()

    return StreamingResponse(pcm_generator(), media_type="application/octet-stream")


@app.post("/stt")
async def transcribe_uploaded_audio(file: UploadFile = File(...)):
    audio_bytes = await file.read()
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Empty audio upload.")

    try:
        audio_data, sample_rate = sf.read(io.BytesIO(audio_bytes), dtype="float32")
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not read WAV audio: {exc}")

    if audio_data.ndim > 1:
        audio_data = audio_data.mean(axis=1)

    if sample_rate != 16000:
        target_len = int(len(audio_data) * 16000 / sample_rate)
        audio_16k = np.interp(
            np.linspace(0, len(audio_data), target_len, endpoint=False),
            np.arange(len(audio_data)),
            audio_data,
        ).astype(np.float32)
    else:
        audio_16k = audio_data

    start_t = time.time()
    segments, _ = stt_model.transcribe(
        audio_16k,
        language="en",
        beam_size=2,
        vad_filter=False,
        condition_on_previous_text=False,
    )
    transcript = " ".join(seg.text.strip() for seg in segments)
    elapsed = time.time() - start_t
    print(f"Transcript ({elapsed:.2f}s): {transcript}\n")

    return {"transcript": transcript, "elapsed": round(elapsed, 2)}


@app.get("/demo", response_class=HTMLResponse)
def visual_demo():
    return """
    <!DOCTYPE html>
    <html>
    <head>
      <title>SceneReady POC</title>
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <style>
        body {
          font-family: -apple-system, BlinkMacSystemFont, sans-serif;
          max-width: 540px;
          margin: 48px auto;
          padding: 0 20px;
          color: #111;
          line-height: 1.5;
        }
        h1 { font-size: 22px; margin-bottom: 24px; }
        section {
          border-top: 1px solid #e5e5e5;
          padding: 20px 0;
        }
        h2 { font-size: 15px; margin: 0 0 12px; color: #333; }
        .row { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
        select, input[type="text"] {
          width: 100%;
          box-sizing: border-box;
          padding: 8px 10px;
          border: 1px solid #ccc;
          border-radius: 6px;
          font-size: 14px;
          margin-bottom: 10px;
        }
        button {
          background: #111;
          color: #fff;
          border: none;
          padding: 8px 14px;
          border-radius: 6px;
          font-size: 14px;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }
        button.secondary { background: #e5e5e5; color: #111; }
        button.playing { background: #16a34a; color: #fff; }
        button.recording { background: #d93025; color: #fff; }
        button:disabled { opacity: 0.65; cursor: default; }
        .dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #fff;
          display: inline-block;
          animation: pulse 1s infinite;
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
        .meta { font-size: 13px; color: #666; margin-top: 8px; }
        pre {
          background: #f7f7f7;
          padding: 12px;
          border-radius: 6px;
          font-size: 13px;
          white-space: pre-wrap;
          max-height: 220px;
          overflow-y: auto;
          margin: 10px 0 0;
        }
      </style>
    </head>
    <body>
      <h1>SceneReady POC</h1>

      <section>
        <h2>1. PDF Script</h2>
        <div class="row">
          <input type="file" id="pdfFile" accept="application/pdf" style="margin-bottom:0;" />
          <button onclick="uploadPdf()">Extract</button>
        </div>
        <div id="pdfMeta" class="meta"></div>
        <pre id="pdfOut" style="display:none;"></pre>
      </section>

      <section>
        <h2>2. Kokoro TTS</h2>
        <select id="voiceSelect">
          <option value="bm_george">George (British Male)</option>
          <option value="bf_emma">Emma (British Female)</option>
          <option value="am_adam">Adam (American Male)</option>
          <option value="af_bella">Bella (American Female)</option>
        </select>
        <input type="text" id="ttsInput" value="To be, or not to be, that is the question." />
        <div class="row">
          <button id="ttsBtn" onclick="playTts()">▶ Play</button>
          <button id="stopBtn" class="secondary" onclick="stopTts()" disabled>■ Stop</button>
        </div>
        <div id="ttsStatus" class="meta"></div>
      </section>

      <section>
        <h2>3. Whisper STT</h2>
        <button id="sttBtn" onclick="recordStt()">● Record 5s</button>
        <div id="sttMeta" class="meta"></div>
        <pre id="sttOut" style="display:none;"></pre>
      </section>

      <script>
        let currentAudioCtx = null;
        let activeSources = 0;
        let streamFinished = false;

        function setTtsState(state) {
          const playBtn = document.getElementById('ttsBtn');
          const stopBtn = document.getElementById('stopBtn');

          if (state === 'loading') {
            playBtn.disabled = true;
            playBtn.classList.remove('playing');
            playBtn.innerHTML = 'Loading...';
            stopBtn.disabled = false;
          } else if (state === 'playing') {
            playBtn.disabled = true;
            playBtn.classList.add('playing');
            playBtn.innerHTML = '<span class="dot"></span> Playing';
            stopBtn.disabled = false;
          } else {
            playBtn.disabled = false;
            playBtn.classList.remove('playing');
            playBtn.innerHTML = '▶ Play';
            stopBtn.disabled = true;
          }
        }

        async function uploadPdf() {
          const file = document.getElementById('pdfFile').files[0];
          if (!file) return;
          const meta = document.getElementById('pdfMeta');
          const out = document.getElementById('pdfOut');
          meta.innerText = "Extracting...";
          out.style.display = "none";

          const fd = new FormData();
          fd.append("file", file);
          const res = await fetch('/extract-pdf', { method: 'POST', body: fd });
          const data = await res.json();

          if (!res.ok) {
            meta.innerText = data.detail || "Upload failed.";
            return;
          }

          meta.innerText = data.is_scanned
            ? `${data.total_pages} pages — no selectable text found (scanned PDF).`
            : `${data.total_pages} pages (${data.text.length.toLocaleString()} chars)`;
          out.innerText = data.text || "(Empty)";
          out.style.display = "block";
        }

        async function stopTts() {
          if (currentAudioCtx) {
            await currentAudioCtx.close();
            currentAudioCtx = null;
          }
          activeSources = 0;
          streamFinished = true;
          setTtsState('idle');
          document.getElementById('ttsStatus').innerText = "Stopped.";
        }

        async function playTts() {
          const status = document.getElementById('ttsStatus');
          const text = document.getElementById('ttsInput').value;
          const voice = document.getElementById('voiceSelect').value;

          if (currentAudioCtx) {
            await currentAudioCtx.close();
          }

          activeSources = 0;
          streamFinished = false;
          setTtsState('loading');
          status.innerText = "Starting...";
          const t0 = performance.now();

          const ctx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 24000 });
          currentAudioCtx = ctx;
          let nextStartTime = ctx.currentTime;
          let firstChunkPlayed = false;
          let leftover = new Uint8Array(0);

          try {
            const res = await fetch('/tts-stream?text=' + encodeURIComponent(text) + '&voice=' + voice);
            const reader = res.body.getReader();

            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              if (!currentAudioCtx || currentAudioCtx !== ctx) return;

              const combined = new Uint8Array(leftover.length + value.length);
              combined.set(leftover);
              combined.set(value, leftover.length);
              const usableBytes = combined.length - (combined.length % 2);
              leftover = combined.slice(usableBytes);
              if (usableBytes === 0) continue;

              const int16 = new Int16Array(combined.buffer, 0, usableBytes / 2);
              const float32 = new Float32Array(int16.length);
              for (let i = 0; i < int16.length; i++) float32[i] = int16[i] / 32768.0;

              const buffer = ctx.createBuffer(1, float32.length, 24000);
              buffer.getChannelData(0).set(float32);

              const source = ctx.createBufferSource();
              source.buffer = buffer;
              source.connect(ctx.destination);

              activeSources++;
              source.onended = () => {
                activeSources--;
                if (streamFinished && activeSources <= 0 && currentAudioCtx === ctx) {
                  setTtsState('idle');
                }
              };

              const startAt = Math.max(ctx.currentTime, nextStartTime);
              source.start(startAt);
              nextStartTime = startAt + buffer.duration;

              if (!firstChunkPlayed) {
                firstChunkPlayed = true;
                setTtsState('playing');
                status.innerText = `Started in ${((performance.now() - t0) / 1000).toFixed(2)}s`;
              }
            }

            streamFinished = true;
            status.innerText += ` · Generated in ${((performance.now() - t0) / 1000).toFixed(2)}s`;
            if (activeSources <= 0) {
              setTtsState('idle');
            }
          } catch (err) {
            setTtsState('idle');
            status.innerText = "Error: " + err.message;
          }
        }

        function encodeWav(samples, sampleRate) {
          const buffer = new ArrayBuffer(44 + samples.length * 2);
          const view = new DataView(buffer);
          const writeStr = (offset, str) => {
            for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
          };
          writeStr(0, 'RIFF');
          view.setUint32(4, 36 + samples.length * 2, true);
          writeStr(8, 'WAVE');
          writeStr(12, 'fmt ');
          view.setUint32(16, 16, true);
          view.setUint16(20, 1, true);
          view.setUint16(22, 1, true);
          view.setUint32(24, sampleRate, true);
          view.setUint32(28, sampleRate * 2, true);
          view.setUint16(32, 2, true);
          view.setUint16(34, 16, true);
          writeStr(36, 'data');
          view.setUint32(40, samples.length * 2, true);
          let offset = 44;
          for (let i = 0; i < samples.length; i++, offset += 2) {
            const s = Math.max(-1, Math.min(1, samples[i]));
            view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
          }
          return new Blob([view], { type: 'audio/wav' });
        }

        async function recordStt() {
          const btn = document.getElementById('sttBtn');
          const out = document.getElementById('sttOut');
          const meta = document.getElementById('sttMeta');

          let stream;
          try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          } catch (err) {
            out.style.display = "block";
            out.innerText = "Microphone access denied. Allow mic permission in your browser.";
            return;
          }

          // Capture directly at 16kHz so Whisper needs zero resampling and upload is 3x smaller
          const audioCtx = new (window.AudioContext || window.webkitAudioContext)({ sampleRate: 16000 });
          const source = audioCtx.createMediaStreamSource(stream);
          const processor = audioCtx.createScriptProcessor(4096, 1, 1);
          const pcmChunks = [];

          processor.onaudioprocess = (e) => {
            pcmChunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
          };

          source.connect(processor);
          processor.connect(audioCtx.destination);

          btn.disabled = true;
          btn.classList.add('recording');
          meta.innerText = "";
          out.style.display = "block";
          out.innerText = "Speak now...";

          let remaining = 5;
          btn.innerHTML = `<span class="dot"></span> Recording (${remaining}s)...`;
          const timer = setInterval(() => {
            remaining--;
            if (remaining > 0) {
              btn.innerHTML = `<span class="dot"></span> Recording (${remaining}s)...`;
            }
          }, 1000);

          setTimeout(async () => {
            clearInterval(timer);
            processor.disconnect();
            source.disconnect();
            stream.getTracks().forEach((t) => t.stop());
            const sampleRate = audioCtx.sampleRate;
            await audioCtx.close();

            btn.classList.remove('recording');
            btn.innerText = "Transcribing...";
            out.innerText = "Stopped recording. Transcribing...";

            try {
              const totalLen = pcmChunks.reduce((acc, c) => acc + c.length, 0);
              const merged = new Float32Array(totalLen);
              let pos = 0;
              for (const c of pcmChunks) {
                merged.set(c, pos);
                pos += c.length;
              }

              const wavBlob = encodeWav(merged, sampleRate);
              const fd = new FormData();
              fd.append("file", wavBlob, "recording.wav");

              const res = await fetch('/stt', { method: 'POST', body: fd });
              const data = await res.json();
              if (!res.ok) {
                out.innerText = data.detail || "Transcription failed.";
              } else {
                out.innerText = data.transcript || "(No speech detected)";
                if (data.elapsed !== undefined) {
                  meta.innerText = `Transcribed in ${data.elapsed}s`;
                }
              }
            } catch (err) {
              out.innerText = "Error: " + err.message;
            } finally {
              btn.innerText = "● Record 5s";
              btn.disabled = false;
            }
          }, 5000);
        }
      </script>
    </body>
    </html>
    """