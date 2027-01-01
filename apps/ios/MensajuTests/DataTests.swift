import XCTest
@testable import Mensaju

final class DataTests: XCTestCase {
    /** The cases packages/shared-types/src/preview.ts and the Android app are tested against. */
    func testPreviewFixture() throws {
        let url = try XCTUnwrap(Bundle(for: Self.self).url(forResource: "preview", withExtension: "json"))
        let cases = try XCTUnwrap(JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [[String: Any]])
        XCTAssertGreaterThan(cases.count, 15)
        for item in cases {
            var fields = try XCTUnwrap(item["message"] as? [String: Any])
            let expected = try XCTUnwrap(item["expected"] as? [String: String])
            for (key, value) in ["id": "m", "conversationId": "c", "accountId": "a", "senderType": "agent", "createdAt": "2026-01-01T00:00:00.000Z"] { fields[key] = value }
            let message = try JSONDecoder().decode(Message.self, from: JSONSerialization.data(withJSONObject: fields))
            for (language, text) in expected { XCTAssertEqual(messagePreview(message, language: language), text) }
            // What someone wrote stays as it is; the rest is translated from the stored Spanish.
            if message.text == nil || message.deletedAt != nil {
                for (language, text) in expected { XCTAssertEqual(translatePreview(expected["es"]!, language: language), text) }
            }
        }
    }

    func testMissingAndOddFieldsTakeTheirDefaults() throws {
        let message = try makeMessage("m", extra: #","attachments":null,"reactions":7,"somethingNew":{"a":1}"#)
        XCTAssertEqual(message.attachments, [])
        XCTAssertEqual(message.reactions, [:])
        XCTAssertFalse(message.forwarded)
        XCTAssertNil(message.status)
    }

    func testRequestsLeaveOutWhatIsNotSet() throws {
        let request = SendMessageRequest(conversationId: "c", text: "Hola", clientId: "1")
        let fields = try XCTUnwrap(JSONSerialization.jsonObject(with: JSONEncoder().encode(request)) as? [String: Any])
        XCTAssertEqual(Set(fields.keys), ["conversationId", "text", "clientId"])
        // But a nil in a dictionary travels as null: the API tells "none" from "not said".
        XCTAssertEqual(String(decoding: try JSONEncoder().encode(["emoji": nil] as [String: String?]), as: UTF8.self), #"{"emoji":null}"#)
    }

    func testAppUpdate() throws {
        let config: AppConfigResponse = try decode(#"{"ios":{"minBuild":3,"latestBuild":5,"updateUrl":"https://example.test/app"}}"#)
        let ios = try XCTUnwrap(config.ios)
        let url = URL(string: "https://example.test/app")!
        XCTAssertEqual(appUpdate(ios, build: 2), .required(url))
        XCTAssertEqual(appUpdate(ios, build: 3), .recommended(url))
        XCTAssertEqual(appUpdate(ios, build: 5), .none)
        // A server from before iOS says nothing about it.
        XCTAssertNil(try decode(#"{"android":{"minVersionCode":1}}"#, as: AppConfigResponse.self).ios)
    }

    func testMergingMessages() throws {
        let file = #","attachments":[{"type":"image","s3Key":"k","mimeType":"image/jpeg","sizeBytes":1%@}]"#
        let old = [try makeMessage("b", at: "2026-01-02T00:00:00.000Z", extra: file.replacingOccurrences(of: "%@", with: #","url":"https://x.test/1""#))]
        let merged = mergeMessages(old, [
            try makeMessage("b", at: "2026-01-02T00:00:00.000Z", extra: file.replacingOccurrences(of: "%@", with: "")),
            try makeMessage("a", at: "2026-01-01T00:00:00.000Z"),
        ])
        XCTAssertEqual(merged.map(\.id), ["a", "b"])
        XCTAssertEqual(merged[1].attachments[0].url, "https://x.test/1")
    }

    func testCombiningInboxes() throws {
        let team = [try makeConversation("t1", at: "2026-01-05"), try makeConversation("t2", at: "2026-01-03")]
        let own = [
            try makeConversation("p", at: "2025-01-01", pinned: true), try makeConversation("o1", at: "2026-01-04"), try makeConversation("o2", at: "2026-01-02"),
        ]
        func ids(_ more: Bool) -> [String] {
            combineInboxes(team: InboxPart(list: team, more: more), own: InboxPart(list: own, more: false)).map(\.conversation.id)
        }
        XCTAssertEqual(ids(false), ["p", "t1", "o1", "t2", "o2"])
        // While the team's list has more pages, what is older than its last row waits.
        XCTAssertEqual(ids(true), ["p", "t1", "o1", "t2"])
    }

    func testQrSecret() {
        let secret = String(repeating: "aB3_-", count: 9).prefix(43)
        XCTAssertEqual(qrSecret(" https://mensaju.com/qr#\(secret)\n"), String(secret))
        XCTAssertNil(qrSecret("https://mensaju.com/qr#short"))
        XCTAssertNil(qrSecret("https://mensaju.com/other#\(secret)"))
    }

    func testFiles() {
        XCTAssertEqual(documentMimeType("Informe.final.PDF"), "application/pdf")
        XCTAssertNil(documentMimeType("virus.exe"))
        XCTAssertEqual(VoiceRecorder.summarize([]), [0])
        XCTAssertEqual(VoiceRecorder.summarize([0.25, 0.5]), [50, 100])
        XCTAssertEqual(VoiceRecorder.summarize(Array(repeating: 0.5, count: 1000)).count, 64)
    }

    /** A photo goes out as JPEG, at most 2048 px long. */
    func testPreparingAPhoto() async throws {
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        let data = UIGraphicsImageRenderer(size: CGSize(width: 3000, height: 1500), format: format).pngData { $0.fill(CGRect(x: 0, y: 0, width: 3000, height: 1500)) }
        let file = OwnFiles.new("png")
        try data.write(to: file)
        defer { OwnFiles.delete(file) }
        let prepared = try await MediaPreparer.prepare(StagedMedia(file: file, type: "image"), voice: nil)
        defer { OwnFiles.delete(prepared.file) }
        XCTAssertEqual(prepared.mimeType, "image/jpeg")
        XCTAssertEqual([prepared.width, prepared.height], [2048, 1024])
        XCTAssertEqual(Array(try Data(contentsOf: prepared.file).prefix(2)), [0xFF, 0xD8])
    }
}
