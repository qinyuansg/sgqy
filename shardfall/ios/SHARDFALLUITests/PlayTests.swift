import XCTest

/// Plays the installed app with real touches, in Xcode with Product > Test (Command-U) on any iPhone simulator, or on an iPhone.
/// The game draws its own buttons, so the test asks the probe of the test build (probe.js) where they are and what a touch has done.
/// Nothing is called inside the game: whatever happens here is what a finger can do.
final class PlayTests: XCTestCase {
    private let app = XCUIApplication()

    private struct State {
        let all: [String: Any]
        /// "match.phase"
        func at(_ path: String) -> Any? {
            path.split(separator: ".").reduce(all as Any?) { ($0 as? [String: Any])?[String($1)] }
        }
        func number(_ path: String) -> Double { (at(path) as? NSNumber)?.doubleValue ?? 0 }
        func text(_ path: String) -> String { at(path) as? String ?? "" }
        func list(_ path: String) -> [Double] { (at(path) as? [NSNumber])?.map(\.doubleValue) ?? [] }
        func names(_ path: String) -> [String] { at(path) as? [String] ?? [] }
        var buttons: [(name: String, x: Double, y: Double)] {
            (all["buttons"] as? [[String: Any]] ?? []).map { ($0["t"] as? String ?? "", ($0["x"] as? NSNumber)?.doubleValue ?? 0, ($0["y"] as? NSNumber)?.doubleValue ?? 0) }
        }
        /// The last one of that name: the big button at the end of a page. On a sheet that lies over the duel, words from below come before the name.
        func button(_ name: String) -> (name: String, x: Double, y: Double)? { buttons.last { $0.name == name } ?? buttons.last { $0.name.hasSuffix(" " + name) } }
        /// In one line, for the notes.
        func line(_ path: String) -> String {
            guard let value = at(path), let data = try? JSONSerialization.data(withJSONObject: value, options: [.sortedKeys, .fragmentsAllowed]) else { return "-" }
            return String(decoding: data, as: UTF8.self)
        }
        var short: String {
            "state \(text("state")) phase \(text("match.phase")) paused \(line("match.paused")) hp \(number("match.hp")) did \(line("did")) sound \(names("sound")) loud \(number("loud")) went \(line("went")) buttons [\(buttons.map(\.name).joined(separator: "|").prefix(300))] errors \(names("errors"))"
        }
    }

    override func setUp() {
        continueAfterFailure = false
        XCUIDevice.shared.orientation = .landscapeLeft
    }

    override func tearDown() {
        guard app.state == .runningForeground else { return }
        let end = look()
        XCTAssertEqual(end.names("errors"), [], "the page reported errors")
        XCTAssertEqual(end.number("broken"), 0, "a picture of the game broke off")
        XCTAssertEqual(end.names("foreign"), [], "the game asked for an address outside the app")
        note("asked \(end.line("asked")), fingers \(end.line("touches")), page ready after \(end.number("ready")) s")
    }

    // MARK: tools

    private func note(_ text: String) { print("NOTE \(name.split(separator: " ").last.map { String($0.dropLast()) } ?? ""): \(text)") }

    private func start(_ arguments: [String]) {
        app.launchArguments = ["-probe"] + arguments
        app.launch()
    }

    private func look() -> State {
        let words = app.staticTexts["probe"].label
        return State(all: (try? JSONSerialization.jsonObject(with: Data(words.utf8))) as? [String: Any] ?? [:])
    }

    @discardableResult
    private func until(_ what: String, _ seconds: Double = 30, _ test: (State) -> Bool) -> State {
        let end = Date().addingTimeInterval(seconds)
        var now = look()
        while !test(now) {
            if Date() > end { keep("failed"); XCTFail("waited \(Int(seconds)) s for: \(what). \(now.short)"); return now }
            usleep(150_000)
            now = look()
        }
        return now
    }

    /// It has to be really heard, and the seconds are noted: a cold simulator on a busy Mac takes its time.
    private func hear(_ what: String) {
        let from = Date()
        until("the sound", 40) { $0.names("sound").contains("running") && $0.number("loud") > 0.002 }
        note("\(what): heard after \(Int(Date().timeIntervalSince(from))) s")
    }

    private func spot(_ x: Double, _ y: Double) -> XCUICoordinate {
        app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: x, dy: y))
    }

    private func tap(_ name: String, _ seconds: Double = 30) {
        let now = until("button \(name)", seconds) { $0.button(name) != nil }
        if let b = now.button(name) { spot(b.x, b.y).tap() }
    }

    private func keep(_ name: String) {
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }

    private func isLive(_ s: State) -> Bool { s.text("match.phase") == "live" && (s.at("match.paused") as? Bool) == false && s.number("match.hp") > 0 }

    /// The rival fights back, so a round may end in the middle of a check: then it is made again in the next one.
    private func act(_ what: String, _ done: (State) -> Bool, _ touch: (State) -> Void) {
        for _ in 1...4 {
            let before = until("a live round", 60, isLive)
            touch(before)
            let end = Date().addingTimeInterval(3)
            while Date() < end { let now = look(); if done(now) { note("\(what): ok, \(now.line("did"))"); return }; usleep(120_000) }
        }
        keep("failed")
        XCTFail("\(what) did nothing. \(look().short)")
    }

    private func press(_ key: String, _ s: State, _ seconds: Double = 0.08) {
        let at = s.list("at.\(key)")
        guard at.count == 3 else { XCTFail("no control \(key)"); return }
        spot(at[0], at[1]).press(forDuration: seconds)
    }

    private func drag(_ x: Double, _ y: Double, _ dx: Double, _ dy: Double, hold: Double) {
        spot(x, y).press(forDuration: 0.05, thenDragTo: spot(x + dx, y + dy), withVelocity: .default, thenHoldForDuration: hold)
    }

    /// A simulator that has just been made needs minutes for its first picture.
    private static let cold = 240.0
    private static let veteran = #"{"name":"Tester","settings":{"lang":"en"},"tutorial":2,"matches":5,"story":{"done":0,"seen":1}}"#

    /// From the first picture through whatever the lobby has to say into a duel.
    private func duel() -> State {
        let end = Date().addingTimeInterval(Self.cold + 60)
        while Date() < end {
            let now = look()
            if ["load", "match"].contains(now.text("state")) { break }
            if let b = ["Skip", "Take today\u{2019}s gift", "Collect", "Duel"].lazy.compactMap({ now.button($0) }).first { spot(b.x, b.y).tap() }
            usleep(900_000)
        }
        return until("the first round", 150, isLive)
    }

    // MARK: tests

    /// A new player: first start, story, lobby, first duel, every control, pause, giving up, results; then the app is closed and opened again.
    func testFirstDuelWithEveryControl() {
        let begin = Date()
        start(["-fresh"])
        let page = until("the first page", Self.cold) { $0.button("Skip") != nil }
        note("first page \(Int(Date().timeIntervalSince(begin))) s after the test began, the page itself needed \(page.number("ready")) s")
        keep("1-letter")
        tap("Skip")
        let lobby = until("the lobby") { $0.button("Crossing") != nil }
        keep("2-lobby")
        let size = lobby.list("size"), inset = lobby.list("inset")
        note("screen \(size), safe area \(inset)")
        XCTAssertGreaterThan(size[0], size[1], "the game lies on its side")
        for b in lobby.buttons {
            XCTAssertTrue(b.x > inset[0] && b.x < size[0] - inset[2] && b.y > 0 && b.y < size[1] - inset[3], "button \(b.name) lies outside the safe area")
        }
        tap("Duel")
        let first = until("the first round", 150, isLive)
        note("first round after \(Int(Date().timeIntervalSince(begin))) s, court \(first.text("match.court"))")
        keep("3-duel")
        for key in ["fire", "jump", "reload", "ads", "crouch", "util", "pause", "slot0", "slot1", "slot2"] {
            let c = first.list("at.\(key)")
            XCTAssertTrue(c[0] > inset[0] && c[0] < size[0] - inset[2] && c[1] > 0 && c[1] < size[1], "control \(key) lies outside the safe area")
        }

        act("walking", { $0.number("did.walked") > 1 }) { s in let c = s.list("at.stick"); drag(c[0], c[1], 0, -60, hold: 1) }
        act("turning", { $0.number("did.turned") > 0.15 }) { _ in drag(size[0] * 0.6, size[1] * 0.3, 90, 0, hold: 0.1) }
        act("shooting", { $0.number("did.shots") > 0 }) { press("fire", $0, 0.5) }
        act("jumping", { $0.number("did.jumps") > 0 }) { press("jump", $0) }
        act("sliding", { $0.number("did.slides") > 0 }) { press("crouch", $0) }
        act("aiming", { $0.number("did.aims") > 0 }) { press("ads", $0) }
        act("reloading", { $0.number("did.reloads") > 0 }) { s in press("fire", s, 0.4); press("reload", s) }
        act("changing the weapon", { ($0.at("did.slots") as? [Int] ?? []).contains(1) }) { press("slot1", $0) }
        until("a live round", 60, isLive)
        app.pinch(withScale: 2.5, velocity: 2)
        let two = look()
        note("two fingers: \(two.number("touches.most")) at once, pictures with a step and a turn together: \(two.number("did.both"))")
        XCTAssertGreaterThanOrEqual(two.number("touches.most"), 2, "the page felt only one finger")

        press("pause", until("a live round", 60, isLive))
        until("the pause sheet") { $0.at("match.paused") as? Bool == true && $0.button("Back to the duel") != nil }
        keep("4-pause")
        tap("Back to the duel")
        until("the duel goes on") { $0.at("match.paused") as? Bool == false }
        press("pause", until("a live round", 60, isLive))
        tap("Leave the duel")
        tap("Tap again: leaving counts as a loss")
        let after = until("the results", 60) { $0.text("state") == "menu" && $0.number("saved.matches") == 1 }
        sleep(2)
        keep("5-results")
        note("after giving up: \(after.line("saved"))")

        app.terminate()
        start([])
        let again = until("the lobby after a new start", Self.cold) { $0.text("state") == "menu" && !$0.buttons.isEmpty }
        XCTAssertEqual(again.number("saved.matches"), 1, "the progress is gone")
        XCTAssertNil(again.button("Skip"), "the letter came a second time")
        note("closed and opened again: the progress is there, \(again.line("saved"))")
    }

    /// The phone is turned, the app goes to the background and comes back, thumbs slip over the edge.
    func testTurningHomeAndEdges() {
        start(["-save", Self.veteran])
        let live = duel(), size = live.list("size")
        for way in [UIDeviceOrientation.landscapeRight, .portrait, .landscapeLeft] {
            XCUIDevice.shared.orientation = way
            sleep(2)
            let now = look()
            note("turned to \(way.rawValue): size \(now.list("size")), safe area \(now.list("inset")), phase \(now.text("match.phase"))")
            XCTAssertEqual(now.list("size"), size, "the picture did not keep its shape")
            XCTAssertEqual(now.text("state"), "match")
            keep("turned-\(way.rawValue)")
        }
        act("shooting after turning", { $0.number("did.shots") > 0 }) { press("fire", $0, 0.5) }

        let before = until("a live round", 60, isLive)
        XCUIDevice.shared.press(.home)
        sleep(8)
        keep("home")
        note("eight seconds after the home button the system calls the app \(app.state == .runningForeground ? "in front" : "in the background")")
        app.activate()
        let back = until("the pause sheet after coming back", 30) { $0.at("match.paused") as? Bool == true && $0.button("Back to the duel") != nil && $0.number("went.show") > 0 }
        note("the page was told: \(back.line("went"))")
        XCTAssertGreaterThan(back.number("went.hide"), before.number("went.hide"), "the page was not told that the app left the screen")
        XCTAssertEqual(back.text("state"), "match", "the duel is gone")
        keep("back-from-home")
        tap("Back to the duel")
        until("the duel goes on") { $0.at("match.paused") as? Bool == false && $0.number("frames") > before.number("frames") }
        hear("sound after coming back")
        act("shooting after coming back", { $0.number("did.shots") > 0 }) { press("fire", $0, 0.5) }

        // the first swipe from the lower edge belongs to the game; it must not lead out of the duel
        until("a live round", 60, isLive)
        spot(size[0] * 0.5, size[1] - 2).press(forDuration: 0.01, thenDragTo: spot(size[0] * 0.5, size[1] * 0.35), withVelocity: .fast, thenHoldForDuration: 0)
        sleep(2)
        note("after one swipe from the lower edge the app is \(app.state == .runningForeground ? "still in front" : "gone")")
        XCTAssertEqual(app.state, .runningForeground, "one swipe from the edge left the game")
    }

    /// A Chinese phone gets the Chinese game; the privacy policy opens and closes; the game goes on behind it.
    func testChineseAndPrivacyPolicy() {
        start(["-fresh", "-AppleLanguages", "(zh-Hans)", "-AppleLocale", "zh_CN"])
        tap("跳过", Self.cold)
        let lobby = until("the lobby") { $0.button("决斗") != nil || $0.button("对决") != nil }
        keep("lobby-zh")
        guard let gear = lobby.buttons.filter({ $0.name.isEmpty }).min(by: { $0.x < $1.x }) else { return XCTFail("no gear") }
        spot(gear.x, gear.y).tap()
        tap("隐私")
        let bar = app.navigationBars["隐私政策"]
        XCTAssertTrue(bar.waitForExistence(timeout: 10), "the policy did not open")
        sleep(2)
        keep("policy-zh")
        bar.buttons.firstMatch.tap()
        XCTAssertTrue(bar.waitForNonExistence(timeout: 10), "the policy did not close")
        let one = look()
        until("the game goes on") { $0.number("frames") > one.number("frames") + 10 }
        note("Chinese lobby, the privacy policy opened and closed, the game goes on")
        hear("sound after a first start")
    }
}
