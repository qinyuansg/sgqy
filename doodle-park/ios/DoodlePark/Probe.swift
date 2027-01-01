#if DEBUG
import UIKit
import WebKit

/// Test builds only; nothing of this is in the app for TestFlight. Arguments at the start of the app:
///   -probe           what is on the screen and what the game is doing, readable for DoodleParkUITests (probe.js)
///   -play 0,1,2      plays these rides by itself, one after another, with the auto-player of the other tests (test/bot.js)
///   -fresh           begins without the stored progress          -save <json>   begins with this progress
///   -strict          sound has to wait for a touch, as in a browser
enum Probe {
    private static let list = ProcessInfo.processInfo.arguments
    private static let on = list.contains("-probe")
    static let fresh = list.contains("-fresh")
    static let save = value("-save")
    static let home = on ? URL(string: "doodle://app/index.html#test")! : GameFiles.home
    private static let label = UILabel()
    private static let paper = ProcessInfo.processInfo.environment["PROBE_FILE"]      // in a simulator the tests read a file, which costs them nothing; a label on the screen has to be looked up every time
    private static let begin = Date()
    private static var diary: [String] = []                     // what happened to the page so far: begun, graphics lost, process ended

    static func note(_ text: String) { if diary.count < 40 { diary.append(String(format: "%.1f s ", Date().timeIntervalSince(begin)) + text) } }

    /// For the next page, at the end of `saved.js`.
    static var script: String {
        guard on, let list = try? JSONSerialization.data(withJSONObject: diary) else { return "" }
        return "window.before = \(String(decoding: list, as: UTF8.self));"
    }

    private static func value(_ name: String) -> String? {
        guard let i = list.firstIndex(of: name), i + 1 < list.count else { return nil }
        return list[i + 1]
    }

    /// It has to be in the page before anything else.
    static func prepare(_ configuration: WKWebViewConfiguration) {
        guard on else { return }
        if list.contains("-strict") { configuration.mediaTypesRequiringUserActionForPlayback = .all }
        let text = ["probe", "bot"].compactMap { Bundle.main.url(forResource: $0, withExtension: "js", subdirectory: "www") }.compactMap { try? String(contentsOf: $0, encoding: .utf8) }.joined(separator: "\n")
        configuration.userContentController.addUserScript(WKUserScript(source: text + "\nwindow.rides = [\(value("-play") ?? "")]; window.strict = \(list.contains("-strict"));", injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    /// The answer of the page becomes the name of a label that nobody sees and no finger touches.
    static func watch(_ web: WKWebView) {
        guard on, let view = web.superview else { return }
        web.accessibilityElementsHidden = true                  // the tests ask the label only, so the system need not read the whole page again and again
        label.frame = CGRect(x: 0, y: 0, width: 4, height: 4)
        label.textColor = .clear
        label.text = "probe"
        label.isAccessibilityElement = true
        label.accessibilityIdentifier = "probe"
        view.addSubview(label)
        ask(web)
    }

    private static func ask(_ web: WKWebView) {
        web.evaluateJavaScript("window.look ? look() : ''") { answer, _ in
            if let text = answer as? String, !text.isEmpty {
                label.accessibilityLabel = text
                if let paper { try? text.write(toFile: paper, atomically: true, encoding: .utf8) }
            }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.12) { ask(web) }
        }
    }
}
#endif
