import AVFoundation
import PhotosUI
import SwiftUI

/** Where a message is written: the text, its files, the reply or edit it is, or a voice note being recorded. */
struct Composer: View {
    @Bindable var model: ThreadModel
    @State private var picking = false
    @State private var picked: [PhotosPickerItem] = []
    @State private var choosingFile = false
    @State private var camera: Camera?
    @FocusState private var focused: Bool

    private enum Camera: Int, Identifiable {
        case photo, video
        var id: Int { rawValue }
    }

    var body: some View {
        VStack(spacing: 0) {
            if let reply = model.replyTo {
                banner(L("replying_to"), messagePreview(reply, language: appLanguage)) { model.replyTo = nil }
            }
            if let editing = model.editing { banner(L("editing"), editing.text ?? "") { model.cancelEdit() } }
            if !model.staged.isEmpty || model.adding > 0 { tray }
            if model.recording { recording } else { bar }
        }
        .background(Color.fondo.ignoresSafeArea(edges: .bottom))
        .photosPicker(isPresented: $picking, selection: $picked, maxSelectionCount: ThreadModel.maxFiles, matching: .any(of: [.images, .videos]))
        .onChange(of: picked) {
            for item in picked { model.addMedia { try await item.loadTransferable(type: PickedMedia.self) } }
            picked = []
        }
        .fileImporter(isPresented: $choosingFile, allowedContentTypes: documentPickerTypes, allowsMultipleSelection: true) { result in
            if case let .success(files) = result { files.forEach(model.addDocument) }
        }
        .fullScreenCover(item: $camera) { kind in
            CameraPicker(video: kind == .video) { media in
                camera = nil
                if let media { model.addMedia { media } }
            }
            .ignoresSafeArea()
        }
        .onChange(of: model.editing?.id) { if model.editing != nil { focused = true } }
        .onChange(of: model.replyTo?.id) { if model.replyTo != nil { focused = true } }
    }

    private var bar: some View {
        HStack(alignment: .bottom, spacing: 8) {
            Menu {
                Button(L("gallery"), systemImage: "photo.on.rectangle") { picking = true }
                Button(L("take_photo"), systemImage: "camera") { open(.photo) }
                Button(L("record_video"), systemImage: "video") { open(.video) }
                Button(L("document"), systemImage: "doc") { choosingFile = true }
            } label: { Image(systemName: "paperclip").font(.title3).frame(width: 40, height: 42) }
                .disabled(model.editing != nil)
                .accessibilityLabel(L("attach"))
            TextField(L(model.staged.isEmpty ? "write_message" : "add_caption"), text: $model.draft, axis: .vertical)
                .lineLimit(1...6).focused($focused)
                .padding(.horizontal, 14).padding(.vertical, 10)
                .background(Color.niebla, in: RoundedRectangle(cornerRadius: 21))
                .onChange(of: model.draft) { model.draftChanged() }
                .accessibilityIdentifier("composer")
            // With nothing written, the button records a voice note, as on the web and WhatsApp.
            if model.canSend || model.editing != nil || model.adding > 0 {
                round("arrow.up", "send") { model.send() }.disabled(!model.canSend)
            } else {
                round("mic.fill", "record_voice") { startRecording() }
            }
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 8)
    }

    private func round(_ icon: String, _ key: String, _ action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Image(systemName: icon).font(.headline).foregroundStyle(Color.tintaFija).frame(width: 42, height: 42).background(Color.mango, in: Circle())
        }
        .accessibilityLabel(L(key))
    }

    private func open(_ kind: Camera) {
        Task {
            guard CameraPicker.available, await AVCaptureDevice.requestAccess(for: .video) else {
                model.error = L("no_camera")
                return
            }
            if kind == .video { _ = await AVAudioApplication.requestRecordPermission() }
            camera = kind
        }
    }

    private func startRecording() {
        Task {
            if await AVAudioApplication.requestRecordPermission() { model.startRecording() } else { model.error = L("microphone_denied") }
        }
    }

    private var recording: some View {
        HStack(spacing: 12) {
            Button { model.cancelRecording() } label: { Image(systemName: "trash").font(.title3).foregroundStyle(Color.rojo).frame(width: 42, height: 42) }
                .accessibilityLabel(L("discard_voice"))
            Text(formatDuration(Double(model.recordingMs))).monospacedDigit()
            Waveform(levels: model.levels, progress: 1).frame(height: 28)
            round("arrow.up", "send_voice") { model.finishRecording() }
        }
        .padding(.horizontal, 10)
        .padding(.vertical, 8)
    }

    private var tray: some View {
        VStack(alignment: .leading, spacing: 4) {
            ScrollView(.horizontal) {
                HStack(spacing: 8) {
                    ForEach(model.staged) { media in
                        StagedThumbnail(media: media).frame(width: 80, height: 80)
                            .overlay(alignment: .topTrailing) {
                                Button { model.unstage(media) } label: {
                                    Image(systemName: "xmark.circle.fill").font(.title3).symbolRenderingMode(.palette).foregroundStyle(.white, .black.opacity(0.6))
                                }
                                .padding(3).accessibilityLabel(L("remove"))
                            }
                    }
                    if model.adding > 0 { ProgressView().frame(width: 80, height: 80) }
                }
            }
            if model.canViewOnce { Toggle(L("view_once_toggle"), isOn: $model.viewOnce).font(.footnote) }
        }
        .padding(10)
    }

    private func banner(_ title: String, _ text: String, _ close: @escaping () -> Void) -> some View {
        HStack {
            VStack(alignment: .leading) {
                Text(title).font(.caption.bold()).foregroundStyle(Color.acento)
                Text(text).font(.caption).lineLimit(1)
            }
            Spacer()
            Button(action: close) { Image(systemName: "xmark").frame(width: 36, height: 36) }.accessibilityLabel(L("cancel"))
        }
        .padding(.horizontal, 14).padding(.vertical, 4).background(Color.niebla)
    }
}
