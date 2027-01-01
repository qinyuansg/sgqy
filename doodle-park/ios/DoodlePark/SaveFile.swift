import Foundation

/// The child's progress, as the text that js/save.js writes: one small file in the app's own folder.
/// It is part of the phone's backup, nobody else can read it, and it goes when the app is deleted.
final class SaveFile {
    private let file: URL
    private var text: String?
    private let queue = DispatchQueue(label: "save", qos: .userInitiated)

    init() {
        let folder = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        file = folder.appendingPathComponent("progress.json")
        text = try? String(contentsOf: file, encoding: .utf8)
        #if DEBUG
        if Probe.fresh { text = nil }
        if let given = Probe.save { text = given }
        #endif
    }

    func keep(_ new: String) {
        guard new != text else { return }
        text = new
        let file = self.file
        queue.async { try? Data(new.utf8).write(to: file, options: .atomic) }
    }

    /// `saved.js`: what the page reads before the game starts.
    var script: String {
        #if DEBUG
        return progress + Probe.script
        #else
        return progress
        #endif
    }

    private var progress: String {
        guard let text, let quoted = try? JSONSerialization.data(withJSONObject: text, options: .fragmentsAllowed) else { return "window.saved = null;" }
        return "window.saved = \(String(decoding: quoted, as: UTF8.self));"
    }
}
