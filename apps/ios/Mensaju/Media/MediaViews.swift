import AVFoundation
import AVKit
import ImageIO
import SwiftUI

/** A photo or video to see on the whole screen. */
struct OpenedMedia: Identifiable {
    let id = UUID()
    var type: String
    var url: URL
}

struct MediaViewer: View {
    let media: OpenedMedia
    @Environment(\.dismiss) private var dismiss
    @State private var player: AVPlayer?

    var body: some View {
        ZStack(alignment: .topTrailing) {
            Color.black.ignoresSafeArea()
            if media.type == "image" {
                ZoomableImage(url: media.url)
            } else if let player {
                VideoPlayer(player: player)
            }
            Button { dismiss() } label: {
                Image(systemName: "xmark").font(.headline).foregroundStyle(.white).frame(width: 44, height: 44).background(.black.opacity(0.5), in: Circle())
            }
            .accessibilityLabel(L("close"))
            .padding()
        }
        .onAppear {
            guard media.type != "image" else { return }
            try? AVAudioSession.sharedInstance().setCategory(.playback)
            player = AVPlayer(url: media.url)
            player?.play()
        }
        .onDisappear { player?.pause() }
    }
}

private struct ZoomableImage: View {
    let url: URL
    @State private var scale = 1.0
    @State private var offset = CGSize.zero
    @GestureState private var pinch = 1.0
    @GestureState private var drag = CGSize.zero

    var body: some View {
        AsyncImage(url: url) { phase in
            switch phase {
            case let .success(image): image.resizable().scaledToFit()
            case .failure: Text(L("error_network")).foregroundStyle(.white).padding(32)
            default: ProgressView().tint(.white)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .scaleEffect(scale * pinch)
        .offset(x: offset.width + drag.width, y: offset.height + drag.height)
        .contentShape(Rectangle())
        .gesture(
            MagnifyGesture()
                .updating($pinch) { value, state, _ in state = value.magnification }
                .onEnded { value in
                    scale = min(5, max(1, scale * value.magnification))
                    if scale == 1 { offset = .zero }
                }
                .simultaneously(with: DragGesture()
                    .updating($drag) { value, state, _ in if scale > 1 { state = value.translation } }
                    .onEnded { value in
                        guard scale > 1 else { return }
                        offset.width += value.translation.width
                        offset.height += value.translation.height
                    })
        )
        .onTapGesture(count: 2) {
            withAnimation {
                scale = scale > 1 ? 1 : 2.5
                offset = .zero
            }
        }
    }
}

/** A frame of a video, on the phone or behind a link, or a photo of the phone made small. */
struct Thumbnail: View {
    let url: URL
    let video: Bool
    @State private var image: UIImage?

    var body: some View {
        Color.petroleo
            .overlay { if let image { Image(uiImage: image).resizable().scaledToFill() } }
            .clipped()
            .task(id: url) { image = await Self.load(url, video: video) }
    }

    private static func load(_ url: URL, video: Bool) async -> UIImage? {
        if video {
            let generator = AVAssetImageGenerator(asset: AVURLAsset(url: url))
            generator.appliesPreferredTrackTransform = true
            generator.maximumSize = CGSize(width: 800, height: 800)
            return try? await UIImage(cgImage: generator.image(at: CMTime(seconds: 0.5, preferredTimescale: 600)).image)
        }
        return await Task.detached {
            CGImageSourceCreateWithURL(url as CFURL, nil).flatMap { MediaPreparer.thumbnail($0, side: 400) }.map { UIImage(cgImage: $0) }
        }.value
    }
}

/** A sticker or GIF with its movement (`AsyncImage` only shows the first frame). */
struct AnimatedImage: UIViewRepresentable {
    let url: URL

    @MainActor final class Coordinator {
        var url: URL?
        var task: Task<Void, Never>?
        var stopped = false
    }

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> UIImageView {
        let view = UIImageView()
        view.contentMode = .scaleAspectFit
        view.clipsToBounds = true
        // The size is the one SwiftUI gives, not the image's.
        for axis in [NSLayoutConstraint.Axis.horizontal, .vertical] {
            view.setContentHuggingPriority(.defaultLow, for: axis)
            view.setContentCompressionResistancePriority(.defaultLow, for: axis)
        }
        return view
    }

    func updateUIView(_ view: UIImageView, context: Context) {
        let coordinator = context.coordinator
        guard coordinator.url != url else { return }
        coordinator.url = url
        coordinator.task?.cancel()
        coordinator.task = Task { [weak view, url] in
            guard let (data, _) = try? await URLSession.shared.data(from: url), !Task.isCancelled else { return }
            view?.image = UIImage(data: data)
            guard let source = CGImageSourceCreateWithData(data as CFData, nil), CGImageSourceGetCount(source) > 1,
                  !UIAccessibility.isReduceMotionEnabled else { return }
            CGAnimateImageDataWithBlock(data as CFData, nil) { [weak view, weak coordinator] _, frame, stop in
                MainActor.assumeIsolated {
                    guard let view, let coordinator, !coordinator.stopped, coordinator.url == url else {
                        stop.pointee = true
                        return
                    }
                    view.image = UIImage(cgImage: frame)
                }
            }
        }
    }

    static func dismantleUIView(_ view: UIImageView, coordinator: Coordinator) {
        coordinator.stopped = true
        coordinator.task?.cancel()
    }
}

/** The system's camera, for a photo or a video. */
struct CameraPicker: UIViewControllerRepresentable {
    let video: Bool
    let onDone: (PickedMedia?) -> Void

    static var available: Bool { UIImagePickerController.isSourceTypeAvailable(.camera) }

    func makeCoordinator() -> Coordinator { Coordinator(onDone) }

    func makeUIViewController(context: Context) -> UIImagePickerController {
        let picker = UIImagePickerController()
        picker.sourceType = .camera
        picker.mediaTypes = [video ? "public.movie" : "public.image"]
        picker.cameraCaptureMode = video ? .video : .photo
        picker.videoQuality = .typeHigh
        picker.delegate = context.coordinator
        return picker
    }

    func updateUIViewController(_ picker: UIImagePickerController, context: Context) {}

    final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        private let onDone: (PickedMedia?) -> Void

        init(_ onDone: @escaping (PickedMedia?) -> Void) { self.onDone = onDone }

        func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
            if let movie = info[.mediaURL] as? URL, let copy = try? OwnFiles.copy(movie) {
                return onDone(PickedMedia(file: copy, type: "video"))
            }
            if let image = info[.originalImage] as? UIImage, let data = image.jpegData(compressionQuality: 0.9) {
                let file = OwnFiles.new("jpg")
                if (try? data.write(to: file)) != nil { return onDone(PickedMedia(file: file, type: "image")) }
            }
            onDone(nil)
        }

        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) { onDone(nil) }
    }
}
