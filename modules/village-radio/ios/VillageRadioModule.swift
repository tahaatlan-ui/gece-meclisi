import ExpoModulesCore
import AVFoundation
import AudioToolbox

public final class VillageRadioModule: Module {
  private let session = AVAudioSession.sharedInstance()
  private let speech = AVSpeechSynthesizer()
  private let wire = AVAudioFormat(commonFormat: .pcmFormatInt16, sampleRate: 8000, channels: 1, interleaved: false)!
  private let output = AVAudioFormat(standardFormatWithSampleRate: 8000, channels: 1)!
  private var mic: AVAudioEngine?
  private var speaker: AVAudioEngine?
  private var player: AVAudioPlayerNode?
  private var pending = 0

  public func definition() -> ModuleDefinition {
    Name("VillageRadio")
    Events("frame")
    Function("thermal") { () -> Int in
      switch ProcessInfo.processInfo.thermalState {
      case .critical: return 4
      case .serious: return 3
      case .fair: return 2
      default: return 0
      }
    }
    AsyncFunction("permission") { (promise: Promise) in
      self.session.requestRecordPermission { ok in promise.resolve(ok) }
    }
    Function("begin") { (epoch: Int) -> Bool in
      self.sync { self.record(epoch) }
    }
    Function("end") { self.sync { self.stopMic() } }
    Function("play") { (pcm: String) in DispatchQueue.main.async { self.play(pcm) } }
    Function("quiet") { self.sync { self.silence() } }
    Function("pulse") { AudioServicesPlaySystemSound(1104) }
    Function("dawn") { AudioServicesPlaySystemSound(1003) }
    Function("speak") { (text: String) in
      DispatchQueue.main.async {
        self.speech.stopSpeaking(at: .immediate)
        if !text.isEmpty {
          let line = AVSpeechUtterance(string: text)
          line.voice = AVSpeechSynthesisVoice(language: "tr-TR")
          self.speech.speak(line)
        }
      }
    }
    OnAppEntersBackground { self.sync { self.stopMic(); self.silence() } }
    OnDestroy { self.sync { self.stopMic(); self.silence() } }
  }

  private func sync<T>(_ block: () -> T) -> T {
    if Thread.isMainThread { return block() }
    return DispatchQueue.main.sync(execute: block)
  }
  private func stopMic() {
    mic?.inputNode.removeTap(onBus: 0)
    mic?.stop()
    mic = nil
    if session.category == .playAndRecord {
      try? session.setCategory(.playback, mode: .default, options: [.mixWithOthers])
    }
  }
  private func silence() {
    player?.stop()
    speaker?.stop()
    player = nil
    speaker = nil
    pending = 0
  }
  private func record(_ epoch: Int) -> Bool {
    guard session.recordPermission == .granted else { return false }
    stopMic()
    silence()
    do {
      try session.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker, .allowBluetooth, .mixWithOthers])
      try session.setActive(true)
      let engine = AVAudioEngine()
      let node = engine.inputNode
      let format = node.outputFormat(forBus: 0)
      guard format.sampleRate > 0, format.channelCount > 0,
            let converter = AVAudioConverter(from: format, to: wire) else { stopMic(); return false }
      var bytes = Data()
      node.installTap(onBus: 0, bufferSize: AVAudioFrameCount(format.sampleRate / 50), format: format) { [weak self] input, _ in
        guard let self, let buffer = AVAudioPCMBuffer(pcmFormat: self.wire, frameCapacity: 4096) else { return }
        var consumed = false
        var error: NSError?
        _ = converter.convert(to: buffer, error: &error) { _, status in
          if consumed { status.pointee = .noDataNow; return nil }
          consumed = true
          status.pointee = .haveData
          return input
        }
        guard error == nil, let samples = buffer.int16ChannelData else { return }
        bytes.append(Data(bytes: samples[0], count: Int(buffer.frameLength)*2))
        while bytes.count >= 320 {
          let packet = bytes.prefix(320).base64EncodedString()
          bytes.removeFirst(320)
          self.sendEvent("frame", ["epoch": epoch, "pcm": packet])
        }
      }
      mic = engine
      try engine.start()
      return true
    } catch { stopMic(); return false }
  }
  private func play(_ pcm: String) {
    guard mic == nil, pending < 8, let data = Data(base64Encoded: pcm), data.count == 320,
          let buffer = AVAudioPCMBuffer(pcmFormat: output, frameCapacity: 160),
          let samples = buffer.floatChannelData else { return }
    buffer.frameLength = 160
    for i in 0..<160 {
      samples[0][i] = Float(Int16(bitPattern: UInt16(data[i*2]) | (UInt16(data[i*2+1]) << 8))) / 32768
    }
    if speaker?.isRunning != true {
      silence()
      let engine = AVAudioEngine()
      let node = AVAudioPlayerNode()
      engine.attach(node)
      engine.connect(node, to: engine.mainMixerNode, format: output)
      do { try session.setActive(true); try engine.start() } catch { return }
      speaker = engine
      player = node
      node.play()
    }
    guard let node = player else { return }
    pending += 1
    node.scheduleBuffer(buffer, completionCallbackType: .dataPlayedBack) { [weak self, weak node] _ in
      DispatchQueue.main.async {
        guard let self, let node, self.player === node else { return }
        self.pending -= 1
      }
    }
  }
}
