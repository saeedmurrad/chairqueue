// Speaks lines with one of the Mac's own voices and saves each as a sound file.
// Run with the `swift` command (not a compiled copy: a compiled copy is not given the Siri voices).
//   swift scripts/video/speak.swift <voice id> <rate 0-1> <list.tsv>     (each line: out-file <TAB> text)
import AVFoundation
let a = CommandLine.arguments
guard let v = AVSpeechSynthesisVoice(identifier: a[1]) else { print("voice not found: \(a[1])"); exit(2) }
let synth = AVSpeechSynthesizer()
let lines = try! String(contentsOfFile: a[3], encoding: .utf8).split(separator: "\n").map { $0.split(separator: "\t", maxSplits: 1).map(String.init) }
for l in lines where l.count == 2 {
  let u = AVSpeechUtterance(string: l[1])
  u.voice = v
  u.rate = Float(a[2])!
  var file: AVAudioFile?
  var done = false
  synth.write(u) { buf in
    guard let pcm = buf as? AVAudioPCMBuffer else { return }
    if pcm.frameLength == 0 { done = true; return }
    if file == nil { file = try! AVAudioFile(forWriting: URL(fileURLWithPath: l[0]), settings: pcm.format.settings, commonFormat: pcm.format.commonFormat, interleaved: pcm.format.isInterleaved) }
    try! file!.write(from: pcm)
  }
  let t = Date()
  while !done && Date().timeIntervalSince(t) < 60 { RunLoop.main.run(until: Date().addingTimeInterval(0.05)) }
  file = nil
}
