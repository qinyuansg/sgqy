import Foundation

/// The player's progress: a small file in the app's own folder. It is part of the device backup and goes when the app is deleted.
final class SaveStore {
    private let file: URL
    private var values: [String: String]
    private let queue = DispatchQueue(label: "save")

    init() {
        let folder = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        file = folder.appendingPathComponent("progress.json")
        values = (try? JSONDecoder().decode([String: String].self, from: Data(contentsOf: file))) ?? [:]
        #if DEBUG
        if Rehearsal.fresh { values = [:] }
        if let text = Rehearsal.save { values["shardfall_save_v1"] = text }
        #endif
    }

    /// What the page reads before the game starts.
    var script: String {
        let json = (try? JSONEncoder().encode(values)).flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
        return "window.__saved = \(json);"
    }

    func set(_ key: String, _ value: String) {
        guard values[key] != value else { return }
        values[key] = value
        let now = values, file = self.file
        queue.async {
            guard let data = try? JSONEncoder().encode(now) else { return }
            try? data.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        }
    }
}
