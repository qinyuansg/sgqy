import Foundation
import UniformTypeIdentifiers
import WebKit

/// Hands the page its files from the app bundle (folder `www`) under `shardfall://app/`, and `saved.js` with the stored progress.
/// Nothing is ever asked from a network.
final class GameFiles: NSObject, WKURLSchemeHandler {
    static let scheme = "shardfall"
    static let home = URL(string: "shardfall://app/index.html")!

    private let store: SaveStore
    private let root = Bundle.main.resourceURL!.appendingPathComponent("www", isDirectory: true).standardizedFileURL
    private let queue = DispatchQueue(label: "files", qos: .userInitiated, attributes: .concurrent)
    private var open = Set<ObjectIdentifier>()                  // tasks the page still waits for; main thread only

    init(store: SaveStore) { self.store = store }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { task.didFailWithError(URLError(.badURL)); return }
        let id = ObjectIdentifier(task), root = self.root
        open.insert(id)
        if url.path == "/saved.js" { answer(task, id, url, Data(store.script.utf8), "text/javascript"); return }
        queue.async {
            let file = root.appendingPathComponent(url.path).standardizedFileURL
            let data = file.path.hasPrefix(root.path + "/") ? try? Data(contentsOf: file, options: .mappedIfSafe) : nil
            DispatchQueue.main.async { self.answer(task, id, url, data, Self.type(of: file)) }
        }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) { open.remove(ObjectIdentifier(task)) }

    private func answer(_ task: WKURLSchemeTask, _ id: ObjectIdentifier, _ url: URL, _ data: Data?, _ type: String) {
        guard open.remove(id) != nil else { return }            // the page has given it up: answering now would be an error
        let body = data ?? Data()
        let head = ["Content-Type": type, "Content-Length": String(body.count), "Cache-Control": "no-store"]
        guard let response = HTTPURLResponse(url: url, statusCode: data == nil ? 404 : 200, httpVersion: "HTTP/1.1", headerFields: head) else {
            task.didFailWithError(URLError(.cannotParseResponse)); return
        }
        task.didReceive(response)
        task.didReceive(body)
        task.didFinish()
    }

    private static func type(of file: URL) -> String {
        switch file.pathExtension {
        case "html": return "text/html; charset=utf-8"
        case "js": return "text/javascript; charset=utf-8"
        case "bin": return "application/octet-stream"
        default: return UTType(filenameExtension: file.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        }
    }
}
