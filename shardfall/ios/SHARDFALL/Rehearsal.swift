#if DEBUG
import Foundation
import WebKit

/// Test builds only: `-rehearse court|foundry|hollow` as a launch argument starts a practice duel in that court by itself, so that a
/// simulator without hands can show it. `-rehearse menu` stays in the lobby. Every few seconds the state of the game goes to the log.
enum Rehearsal {
    static func run(on web: WKWebView) {
        let list = ProcessInfo.processInfo.arguments
        guard let i = list.firstIndex(of: "-rehearse"), i + 1 < list.count else { return }
        web.evaluateJavaScript("window.__rehearse && __rehearse('\(list[i + 1])')")
        Timer.scheduledTimer(withTimeInterval: 3, repeats: true) { _ in
            web.evaluateJavaScript("window.__state ? __state() : 'no page'") { answer, error in
                print("SHARDFALL", (answer as? String) ?? String(describing: error))
                fflush(stdout)
            }
        }
    }
}
#endif
