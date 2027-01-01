import Foundation

/** Something that happens, told to whoever listens on the main actor, in order. */
@MainActor
final class Signal<Value> {
    private var listeners: [UUID: (Value) -> Void] = [:]

    /** Listens until the closure it returns is called. */
    func listen(_ listener: @escaping (Value) -> Void) -> () -> Void {
        let id = UUID()
        listeners[id] = listener
        return { [weak self] in self?.listeners[id] = nil }
    }

    func send(_ value: Value) { for listener in Array(listeners.values) { listener(value) } }
}
