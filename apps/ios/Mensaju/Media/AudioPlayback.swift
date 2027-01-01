import AVFoundation
import Foundation
import Observation

/** The audio playing in a conversation: one at a time. */
@MainActor @Observable
final class AudioPlayback {
    private(set) var playing: String?
    private(set) var progress = 0.0
    /** An audio this phone can't play (a WebM one, from some browsers): the browser may. */
    private(set) var unplayable: Set<String> = []
    @ObservationIgnored private var player: AVPlayer?
    @ObservationIgnored private var loop: Task<Void, Never>?

    func toggle(_ id: String, url: URL) {
        if playing == id { return stop() }
        stop()
        try? AVAudioSession.sharedInstance().setCategory(.playback)
        try? AVAudioSession.sharedInstance().setActive(true)
        let item = AVPlayerItem(url: url)
        let player = AVPlayer(playerItem: item)
        self.player = player
        playing = id
        player.play()
        loop = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(for: .milliseconds(100))
                guard let self, !Task.isCancelled else { return }
                if item.status == .failed {
                    self.unplayable.insert(id)
                    return self.stop()
                }
                let duration = item.duration.seconds
                guard duration.isFinite, duration > 0 else { continue }
                self.progress = min(1, item.currentTime().seconds / duration)
                if item.currentTime() >= item.duration { return self.stop() }
            }
        }
    }

    func stop() {
        guard player != nil else { return }
        loop?.cancel()
        player?.pause()
        player = nil
        playing = nil
        progress = 0
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }
}
