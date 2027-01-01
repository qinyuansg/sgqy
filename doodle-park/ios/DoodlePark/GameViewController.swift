import AVFoundation
import UIKit
import WebKit

/// One page that fills the screen and draws the game, and what the page cannot do by itself: keep the progress in a file, tick under the finger,
/// be heard with the side switch on silent, and go quiet when a call comes in. The other half of this conversation is ios/phone.js.
final class GameViewController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate {
    private let save = SaveFile()
    private var web: WKWebView!
    private var inFront = true                                  // nothing lies over the game
    private var lost = false                                    // the system took the page away while nobody was looking
    private var restarts = 0
    private var drowsy: DispatchWorkItem?
    private let soft = UIImpactFeedbackGenerator(style: .soft)
    private let bump = UIImpactFeedbackGenerator(style: .medium)
    private let yes = UINotificationFeedbackGenerator()

    override var prefersStatusBarHidden: Bool { true }
    /// Small hands slip over the edge all the time: the first swipe there belongs to the game, only a second one leaves it.
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }

    override func viewDidLoad() {
        super.viewDidLoad()
        let ground = UIColor(named: "Ground") ?? .systemTeal
        view.backgroundColor = ground
        try? AVAudioSession.sharedInstance().setCategory(.playback)

        let configuration = WKWebViewConfiguration()
        configuration.setURLSchemeHandler(GameFiles(save: save), forURLScheme: GameFiles.scheme)
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.allowsInlineMediaPlayback = true
        configuration.websiteDataStore = .nonPersistent()       // the progress is in SaveFile, the page itself stores nothing
        configuration.userContentController.add(self, name: "phone")
        #if DEBUG
        Probe.prepare(configuration)
        #endif

        web = WKWebView(frame: view.bounds, configuration: configuration)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.isOpaque = false                                    // no white flash between the launch screen and the first picture
        web.backgroundColor = ground
        web.underPageBackgroundColor = ground
        web.navigationDelegate = self
        web.allowsLinkPreview = false
        web.scrollView.isScrollEnabled = false
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        view.addSubview(web)
        #if DEBUG
        web.isInspectable = true
        Probe.watch(web)
        #endif
        begin()
    }

    private func begin() {
        lost = false
        #if DEBUG
        web.load(URLRequest(url: Probe.home))
        #else
        web.load(URLRequest(url: GameFiles.home))
        #endif
    }

    /// Something else is in front of the game, or the game is in front again.
    func front(_ yes: Bool) {
        guard yes != inFront else { return }
        inFront = yes
        if yes && lost { begin() } else { tell() }
    }

    private func tell() { web.evaluateJavaScript("window.phone && phone.front(\(inFront))") }

    // MARK: what the page asks for

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let body = message.body as? [String: Any], let what = body["do"] as? String else { return }
        switch what {
        case "keep":
            if let text = body["text"] as? String { save.keep(text) }
        case "buzz":
            switch body["how"] as? String {
            case "yes": yes.notificationOccurred(.success)
            case "bump": bump.impactOccurred()
            default: soft.impactOccurred(intensity: 0.7); soft.prepare()
            }
        case "awake":
            stayAwake()
        #if DEBUG
        case "note":
            Probe.note(body["text"] as? String ?? "")
        #endif
        case "ready":
            restarts = 0
            if !inFront { tell() }
        default:
            break
        }
    }

    /// The screen does not go dark in the middle of a story. Three minutes after the last touch the phone may sleep as always.
    private func stayAwake() {
        UIApplication.shared.isIdleTimerDisabled = true
        drowsy?.cancel()
        let later = DispatchWorkItem { UIApplication.shared.isIdleTimerDisabled = false }
        drowsy = later
        DispatchQueue.main.asyncAfter(deadline: .now() + 180, execute: later)
    }

    // MARK: the page itself

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.request.url?.scheme == GameFiles.scheme ? .allow : .cancel)      // the game leads nowhere else
    }

    /// Phones with little memory take the page away, mostly in the background. It begins again with the stored progress.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        #if DEBUG
        Probe.note("the process of the page ended")
        #endif
        restarts += 1
        if inFront && restarts < 4 { begin() } else { lost = true }      // several times in a row: the next try is when somebody comes back to the app
    }
}
