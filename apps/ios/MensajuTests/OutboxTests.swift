import XCTest
@testable import Mensaju

@MainActor
final class OutboxTests: XCTestCase {
    private let key = OutboxKey(conversationId: "c")

    private func until(_ condition: () -> Bool) async throws {
        for _ in 0..<200 where !condition() { try await Task.sleep(for: .milliseconds(10)) }
        XCTAssertTrue(condition())
    }

    func testSendsInOrderOneAtATime() async throws {
        var started: [String] = []
        var running = 0
        let outbox = Outbox(sender: { _, item, _ in
            running += 1
            XCTAssertEqual(running, 1)
            started.append(item.text!)
            try await Task.sleep(for: .milliseconds(20))
            running -= 1
            return try makeMessage(item.text!)
        }, describe: { _ in "" })
        var sent: [String] = []
        let stop = outbox.sent.listen { sent.append($0.message.id) }
        defer { stop() }
        for text in ["1", "2", "3"] { outbox.enqueue(key, Pending(text: text)) }
        XCTAssertEqual(outbox.pending(key).count, 3)
        try await until { outbox.pending(key).isEmpty }
        XCTAssertEqual(started, ["1", "2", "3"])
        XCTAssertEqual(sent, ["1", "2", "3"])
    }

    /** A retry keeps the `clientId` and the files already up, so nothing is stored or uploaded twice. */
    func testRetryKeepsWhatItHad() async throws {
        var attempts: [Pending] = []
        let file = Attachment(type: "image", s3Key: "k", mimeType: "image/jpeg", sizeBytes: 1)
        let outbox = Outbox(sender: { _, item, update in
            attempts.append(item)
            if attempts.count == 1 {
                update { $0.uploaded = [file] }
                throw ApiError(status: 500, code: "x")
            }
            return try makeMessage("m")
        }, describe: { _ in "falló" })
        outbox.enqueue(key, Pending(text: "Hola"))
        try await until { outbox.pending(key).first?.failed == true }
        XCTAssertEqual(outbox.pending(key)[0].error, "falló")
        outbox.retry(key, outbox.pending(key)[0].clientId)
        try await until { outbox.pending(key).isEmpty }
        XCTAssertEqual(attempts[1].clientId, attempts[0].clientId)
        XCTAssertEqual(attempts[1].uploaded, [file])
    }

    func testSigningOutDropsWhatWasPending() async throws {
        var calls = 0
        let outbox = Outbox(sender: { _, _, _ in
            calls += 1
            try await Task.sleep(for: .milliseconds(50))
            return try makeMessage("m")
        }, describe: { _ in "" })
        outbox.enqueue(key, Pending(text: "1"))
        outbox.enqueue(key, Pending(text: "2"))
        try await until { calls == 1 }
        outbox.clear()
        XCTAssertTrue(outbox.pending(key).isEmpty)
        try await Task.sleep(for: .milliseconds(150))
        XCTAssertEqual(calls, 1)
    }
}
