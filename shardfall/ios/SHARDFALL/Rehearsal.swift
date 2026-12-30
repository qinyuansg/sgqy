#if DEBUG
import UIKit
import WebKit

/// Test builds only; nothing of this is in the app for the store. Launch arguments:
///   -rehearse court|foundry|hollow|sunken|run|storm|eclipse|menu|lost|early|whole   plays by itself (rehearsal.js); its state goes to the log every three seconds
///   -probe              what is on the screen, readable for SHARDFALLUITests (probe.js)
///   -picture <name>     sets a scene and stores it as Documents/picture.jpg in the size of the screen (pictures.js)
///   -fresh              begins without the stored progress       -save <json>   begins with this progress
enum Rehearsal {
    private static let list = ProcessInfo.processInfo.arguments
    static let fresh = list.contains("-fresh")
    static let save = value("-save")
    private static let probing = list.contains("-probe")
    private static let label = UILabel()
    private static var timer: Timer?

    private static func value(_ name: String) -> String? {
        guard let i = list.firstIndex(of: name), i + 1 < list.count else { return nil }
        return list[i + 1]
    }

    private static func script(_ name: String) -> String? {
        Bundle.main.url(forResource: name, withExtension: "js", subdirectory: "www").flatMap { try? String(contentsOf: $0, encoding: .utf8) }
    }

    /// The graphics memory goes away while the game sets itself up, and is back a second later. A cold simulator does that by itself now and then.
    private static let early = """
    (function () {
      var P = WebGLRenderingContext.prototype, link = P.linkProgram, n = 0;
      P.linkProgram = function (p) {
        link.call(this, p);
        if (++n !== 3) return;
        var x = this.getExtension('WEBGL_lose_context');
        window.__early = true; x.loseContext(); setTimeout(function () { x.restoreContext(); }, 1000);
      };
    })();
    """

    /// Before the page is loaded: the probe has to be there first.
    static func prepare(_ configuration: WKWebViewConfiguration) {
        if value("-rehearse") == "early" {
            configuration.userContentController.addUserScript(WKUserScript(source: early, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        guard probing, let probe = script("probe") else { return }
        configuration.userContentController.addUserScript(WKUserScript(source: probe, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    /// The answers of the probe, as the name of a label that nobody sees and no finger touches.
    static func watch(_ web: WKWebView) {
        guard probing, let view = web.superview else { return }
        label.frame = CGRect(x: 0, y: 0, width: 4, height: 4)
        label.textColor = .clear
        label.text = "probe"
        label.isAccessibilityElement = true
        label.accessibilityIdentifier = "probe"
        view.addSubview(label)
        ask(web)
    }

    private static func ask(_ web: WKWebView) {
        web.evaluateJavaScript("window.__probe ? __probe() : ''") { answer, _ in
            if let text = answer as? String, !text.isEmpty { label.accessibilityLabel = text }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) { ask(web) }
        }
    }

    /// The game is up.
    static func run(on web: WKWebView) {
        if let place = value("-rehearse"), let play = script("rehearsal") {
            web.evaluateJavaScript(play + "\n__rehearse('\(place)'); 0")
            timer?.invalidate()                                  // the page may have been started again
            timer = Timer.scheduledTimer(withTimeInterval: 3, repeats: true) { _ in
                web.evaluateJavaScript("window.__state ? __state() : 'no page'") { answer, error in
                    log((answer as? String) ?? String(describing: error))
                }
            }
        }
        if let name = value("-picture"), let stage = script("pictures") {
            web.evaluateJavaScript(stage + "\n__picture('\(name)'); 0")
            waitForPicture(web)
        }
    }

    private static func log(_ text: String) {
        print("SHARDFALL", text)
        fflush(stdout)
    }

    private static func waitForPicture(_ web: WKWebView) {
        web.evaluateJavaScript("window.__shown || ''") { answer, _ in
            guard let shown = answer as? String, !shown.isEmpty else {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { waitForPicture(web) }
                return
            }
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { store(web, shown) }
        }
    }

    /// The window as the screen shows it, without the camera island that a simulator paints over it.
    private static func store(_ web: WKWebView, _ shown: String) {
        guard let window = web.window else { return }
        let format = UIGraphicsImageRendererFormat()
        format.scale = window.traitCollection.displayScale
        format.opaque = true
        format.preferredRange = .standard
        let image = UIGraphicsImageRenderer(bounds: window.bounds, format: format).image { _ in
            window.drawHierarchy(in: window.bounds, afterScreenUpdates: false)
        }
        let file = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("picture.jpg")
        do {
            try image.jpegData(compressionQuality: 0.92)?.write(to: file)
            let size = image.cgImage.map { "\($0.width)x\($0.height)" } ?? "?"
            log("PICTURE \(shown) \(size) light \(light(of: image))")
        } catch { log("PICTURE FAILED \(error)") }
    }

    /// Darkest and brightest of 16 x 8 fields, 0 to 255: an empty picture has one value only.
    private static func light(of image: UIImage) -> String {
        var bytes = [UInt8](repeating: 0, count: 16 * 8)
        guard let context = CGContext(data: &bytes, width: 16, height: 8, bitsPerComponent: 8, bytesPerRow: 16, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue),
              let picture = image.cgImage else { return "?" }
        context.interpolationQuality = .medium
        context.draw(picture, in: CGRect(x: 0, y: 0, width: 16, height: 8))
        return "\(bytes.min() ?? 0)-\(bytes.max() ?? 0)"
    }
}
#endif
