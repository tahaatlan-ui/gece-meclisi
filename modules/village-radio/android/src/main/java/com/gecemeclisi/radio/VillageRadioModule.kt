package com.gecemeclisi.radio

import android.media.*
import android.speech.tts.TextToSpeech
import android.util.Base64
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.Locale
import kotlin.math.*

class VillageRadioModule : Module() {
  private val rate = 8000
  private val pcm = AudioFormat.ENCODING_PCM_16BIT
  private val mono = AudioFormat.CHANNEL_OUT_MONO
  @Volatile private var recorder: AudioRecord? = null
  private var speaker: AudioTrack? = null
  private var dawn: AudioTrack? = null
  private var heartbeat: AudioTrack? = null
  private var narrator: TextToSpeech? = null
  @Volatile private var ready = false
  private var pending = ""

  override fun definition() = ModuleDefinition {
    Name("VillageRadio")
    Events("frame")
    Function("thermal") {
      if (android.os.Build.VERSION.SDK_INT >= 29)
        appContext.reactContext?.getSystemService(android.os.PowerManager::class.java)?.currentThermalStatus ?: 0
      else 0
    }
    Function("begin") { epoch: Int -> startMic(epoch) }
    Function("end") { stopMic() }
    Function("play") { data: String -> output(data) }
    Function("quiet") { quiet() }
    Function("dawn") { crow() }
    Function("pulse") { beat() }
    Function("speak") { text: String -> speak(text) }
    OnActivityEntersBackground { stopMic(); quiet(); speak("") }
    OnDestroy {
      stopMic()
      quiet()
      narrator?.shutdown()
      narrator = null
      ready = false
    }
  }

  @Synchronized private fun stopMic() {
    val mic = recorder ?: return
    recorder = null
    runCatching { mic.stop() }
  }

  @Synchronized private fun startMic(epoch: Int): Boolean {
    stopMic()
    val input = AudioFormat.CHANNEL_IN_MONO
    val mic = runCatching {
      AudioRecord(MediaRecorder.AudioSource.VOICE_COMMUNICATION, rate, input, pcm,
        max(2560, AudioRecord.getMinBufferSize(rate,input,pcm)))
    }.getOrNull() ?: return false
    if (runCatching { mic.startRecording(); mic.recordingState }.getOrNull() != AudioRecord.RECORDSTATE_RECORDING) {
      mic.release()
      return false
    }
    recorder = mic
    Thread {
      try {
        val frame = ByteArray(320)
        var offset = 0
        val until = android.os.SystemClock.elapsedRealtime() + 20000
        while (recorder === mic && android.os.SystemClock.elapsedRealtime() < until) {
          val n = mic.read(frame,offset,frame.size-offset)
          if (n <= 0 || recorder !== mic) break
          offset += n
          if (offset == frame.size) {
            sendEvent("frame",mapOf("pcm" to Base64.encodeToString(frame,Base64.NO_WRAP),"epoch" to epoch))
            offset = 0
          }
        }
      } catch (_: RuntimeException) {
        // Activity or bridge closed.
      } finally {
        synchronized(this) { if (recorder === mic) stopMic() }
        mic.release()
      }
    }.start()
    return true
  }

  @Synchronized private fun output(data: String) {
    if (data.length != 428 || recorder != null) return
    runCatching {
      val bytes = Base64.decode(data,Base64.NO_WRAP)
      if (bytes.size != 320) return
      val out = speaker ?: AudioTrack(AudioManager.STREAM_MUSIC,rate,mono,pcm,
        max(1280, AudioTrack.getMinBufferSize(rate,mono,pcm)),AudioTrack.MODE_STREAM)
        .also { speaker=it; it.play() }
      out.write(bytes,0,bytes.size,AudioTrack.WRITE_NON_BLOCKING)
    }.onFailure { quiet() }
  }

  @Synchronized private fun quiet() {
    dawn?.release()
    dawn = null
    speaker?.release()
    speaker = null
    heartbeat?.release()
    heartbeat = null
  }

  // Four pitch envelopes form a short dawn call without a bundled recording.
  @Synchronized private fun crow() {
    if (recorder != null) return
    runCatching {
      val samples = ShortArray(rate*2)
      val start = doubleArrayOf(0.0,0.22,0.45,0.78)
      val length = doubleArrayOf(0.19,0.19,0.29,1.04)
      val pitch = doubleArrayOf(510.0,615.0,480.0,670.0)
      for (i in start.indices) {
        var phase = 0.0
        val count = (rate*length[i]).toInt()
        for (n in 0 until count) {
          val x = n.toDouble()/count
          val hz = pitch[i]*(.87+.18*sin(PI*x)-.19*x*x)+12*sin(46*x)
          phase += 2*PI*hz/rate
          val envelope = min(1.0,x*16)*min(1.0,(1-x)*7)
          samples[(start[i]*rate).toInt()+n] = (envelope*2550*(sin(phase)+.53*sin(2*phase)+.27*sin(3*phase))).toInt().toShort()
        }
      }
      dawn?.release()
      val track = AudioTrack(AudioManager.STREAM_MUSIC,rate,mono,pcm,samples.size*2,AudioTrack.MODE_STATIC)
      dawn = track
      track.write(samples,0,samples.size)
      track.play()
    }
  }

  @Synchronized private fun beat() {
    if (recorder != null) return
    runCatching {
      val samples = ShortArray(2400) { i ->
        val t = i.toDouble()/rate
        val x = if(t < 0.15) t else t-0.15
        (sin(2*PI*72*x)*exp(-30*x)*(if(t<0.15) 6100 else 3400)).toInt().toShort()
      }
      heartbeat?.release()
      val track = AudioTrack(AudioManager.STREAM_MUSIC,rate,mono,pcm,samples.size*2,AudioTrack.MODE_STATIC)
      heartbeat = track
      track.write(samples,0,samples.size)
      track.play()
    }
  }

  @Synchronized private fun speak(text: String) {
    pending = text
    if (text.isEmpty()) { narrator?.stop(); return }
    if (narrator == null) {
      val context = appContext.reactContext ?: return
      narrator = TextToSpeech(context) { result ->
        synchronized(this) {
          val engine = narrator
          ready = result == TextToSpeech.SUCCESS && engine != null &&
            engine.setLanguage(Locale.forLanguageTag("tr-TR")) >= 0
          if (ready && pending.isNotEmpty()) speak(pending)
        }
      }
    } else if (ready) narrator?.speak(text,TextToSpeech.QUEUE_FLUSH,null,"village")
  }
}
