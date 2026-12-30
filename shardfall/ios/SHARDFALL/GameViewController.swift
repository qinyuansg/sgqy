import AVFoundation
import UIKit
import WebKit

/// One full-screen page that draws the game, and what the page cannot do itself: haptics, progress on disk, interruptions,
/// the shape of the screen, the privacy policy.
final class GameViewController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate {
    private let store = SaveStore()
    private var web: WKWebView!
    private var active = true
    private var retries = 0
    private let light = UIImpactFeedbackGenerator(style: .light)
    private let medium = UIImpactFeedbackGenerator(style: .medium)
    private let heavy = UIImpactFeedbackGenerator(style: .heavy)

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .landscape }
    /// The thumbs live at the edges: the first swipe there belongs to the game, the second one to the system.
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }

    override func viewDidLoad() {
        super.viewDidLoad()
        let ground = UIColor(named: "Ground") ?? .black
        view.backgroundColor = ground

        let configuration = WKWebViewConfiguration()
        configuration.setURLSchemeHandler(GameFiles(store: store), forURLScheme: GameFiles.scheme)
        configuration.mediaTypesRequiringUserActionForPlayback = []
        configuration.allowsInlineMediaPlayback = true
        configuration.preferences.isTextInteractionEnabled = false
        configuration.websiteDataStore = .nonPersistent()       // progress is kept by SaveStore, nothing by the page
        configuration.userContentController.add(self, name: "game")
        #if DEBUG
        Rehearsal.prepare(configuration)
        #endif

        web = WKWebView(frame: view.bounds, configuration: configuration)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.isOpaque = false
        web.backgroundColor = ground
        web.navigationDelegate = self
        web.allowsLinkPreview = false
        web.scrollView.isScrollEnabled = false
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        #if DEBUG
        if #available(iOS 16.4, *) { web.isInspectable = true }
        #endif
        view.addSubview(web)
        #if DEBUG
        Rehearsal.watch(web)
        #endif
        web.load(URLRequest(url: GameFiles.home))

        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(soundInterrupted), name: AVAudioSession.interruptionNotification, object: nil)
        center.addObserver(self, selector: #selector(memoryIsLow), name: UIApplication.didReceiveMemoryWarningNotification, object: nil)
    }

    override func viewSafeAreaInsetsDidChange() {
        super.viewSafeAreaInsetsDidChange()
        sendInsets()
    }

    func setActive(_ on: Bool) {
        guard on != active else { return }
        active = on
        tell(on ? "show" : "hide")
    }

    // MARK: to the page

    private func tell(_ what: String, _ value: String = "null") {
        web?.evaluateJavaScript("window.__native && __native('\(what)', \(value))")
    }

    private func sendInsets() {
        let i = view.safeAreaInsets
        tell("insets", "[\(i.left), \(i.top), \(i.right), \(i.bottom)]")
    }

    @objc private func memoryIsLow() { tell("memory") }

    @objc private func soundInterrupted(_ note: Notification) {
        guard let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt, let type = AVAudioSession.InterruptionType(rawValue: raw) else { return }
        DispatchQueue.main.async { self.tell(type == .began ? "soundOff" : "soundOn") }
    }

    // MARK: from the page

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let body = message.body as? [String: Any], let what = body["do"] as? String else { return }
        switch what {
        case "save":
            if let key = body["key"] as? String, let value = body["value"] as? String { store.set(key, value) }
        case "tap":
            let tap = body["kind"] as? String == "heavy" ? heavy : body["kind"] as? String == "medium" ? medium : light
            tap.impactOccurred()
            tap.prepare()
        case "awake":
            UIApplication.shared.isIdleTimerDisabled = body["on"] as? Bool ?? false
        case "ready":
            retries = 0
            sendInsets()
            if !active { tell("hide") }
            #if DEBUG
            Rehearsal.run(on: web)
            #endif
        case "copy":
            if let text = body["text"] as? String { UIPasteboard.general.string = text }
        case "policy":
            present(PolicyViewController(language: body["lang"] as? String ?? "en"), animated: true)
        case "reload":
            web.load(URLRequest(url: GameFiles.home))
        default:
            break
        }
    }

    // MARK: the page itself

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler(action.request.url?.scheme == GameFiles.scheme ? .allow : .cancel)      // the game leads nowhere else
    }

    /// The system took the page's memory away, usually while the app was in the background: begin again with the stored progress.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        retries += 1
        guard retries < 4 else { return }
        webView.load(URLRequest(url: GameFiles.home))
    }
}

/// The privacy policy, also readable without a network.
final class PolicyViewController: UINavigationController {
    convenience init(language: String) {
        let page = UIViewController(), web = WKWebView()
        page.title = language == "zh" ? "隐私政策" : "Privacy Policy"
        page.view = web
        if let file = Bundle.main.url(forResource: "privacy", withExtension: "html", subdirectory: "www"),
           let html = try? String(contentsOf: file, encoding: .utf8) {
            web.loadHTMLString(html.replacingOccurrences(of: "<html lang=\"en\">", with: "<html lang=\"\(language)\">"), baseURL: nil)
        }
        self.init(rootViewController: page)
        page.navigationItem.rightBarButtonItem = UIBarButtonItem(systemItem: .done, primaryAction: UIAction { [weak self] _ in self?.dismiss(animated: true) })
    }

    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .landscape }
}
