import AVFoundation
import Foundation

/**
 * Records a voice note as the web's `VoiceRecorder.tsx` does: AAC in an MP4 file (`audio/mp4`, which every phone
 * and browser plays), sampling its loudness every 80 ms for the waveform.
 */
@MainActor
final class VoiceRecorder {
    nonisolated static let mimeType = "audio/mp4"
    static let sampleMs = 80
    private static let minMs = 500
    private nonisolated static let maxLevels = 64

    private var recorder: AVAudioRecorder?
    private var samples: [Double] = []

    var elapsedMs: Int { Int((recorder?.currentTime ?? 0) * 1000) }

    /** Starts recording; throws if the microphone can't be used. */
    func start() throws {
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker])
        try session.setActive(true)
        let recorder = try AVAudioRecorder(url: OwnFiles.new("m4a"), settings: [
            AVFormatIDKey: kAudioFormatMPEG4AAC,
            AVSampleRateKey: 44_100,
            AVNumberOfChannelsKey: 1,
            AVEncoderBitRateKey: 48_000,
        ])
        recorder.isMeteringEnabled = true
        guard recorder.record() else {
            OwnFiles.delete(recorder.url)
            throw ApiError(status: 0, code: "microphone")
        }
        samples = []
        self.recorder = recorder
    }

    /** The loudness right now, 0 to 1. Called every `sampleMs` while recording, it also feeds the waveform. */
    func sample() -> Double {
        guard let recorder else { return 0 }
        recorder.updateMeters()
        let level = pow(10, Double(recorder.peakPower(forChannel: 0)) / 20)
        samples.append(level)
        return level
    }

    /** Stops and gives the recording, or nil when it was too short to keep. */
    func finish() -> (file: URL, voice: VoiceInfo)? {
        guard let recorder else { return nil }
        let durationMs = elapsedMs
        stop()
        guard durationMs >= Self.minMs, OwnFiles.size(recorder.url) > 0 else {
            OwnFiles.delete(recorder.url)
            return nil
        }
        return (recorder.url, VoiceInfo(durationMs: durationMs, waveform: Self.summarize(samples)))
    }

    func cancel() {
        guard let recorder else { return }
        stop()
        OwnFiles.delete(recorder.url)
    }

    private func stop() {
        recorder?.stop()
        recorder = nil
        // Lets go of the microphone, and the music that was playing comes back.
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    /** The loudness of the whole recording in at most 64 steps, relative to its loudest moment (`summarize`). */
    nonisolated static func summarize(_ samples: [Double]) -> [Int] {
        if samples.isEmpty { return [0] }
        let size = max(1, Double(samples.count) / Double(maxLevels))
        let levels = (0..<min(maxLevels, samples.count)).map { i in
            let from = Int(Double(i) * size)
            let to = min(max(Int(Double(i + 1) * size), from + 1), samples.count)
            return samples[from..<to].max() ?? 0
        }
        let loudest = max(0.02, levels.max() ?? 0)
        return levels.map { Int(($0 / loudest * 100).rounded()) }
    }
}
