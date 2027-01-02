import XCTest

/// Plays the installed app with real touches: in Xcode with Product > Test (Command-U), or with check.sh.
/// The test build says what is on the screen and where a finger would go next (probe.js). Nothing is called inside the game:
/// whatever happens in the tests is what a finger can do. The tours E play all ten rides, in real time and with sound.
final class PlayTests: XCTestCase {
    private let app = XCUIApplication()

    private struct Look {
        let all: [String: Any]
        func at(_ path: String) -> Any? { path.split(separator: ".").reduce(all as Any?) { ($0 as? [String: Any])?[String($1)] } }
        func number(_ path: String) -> Double { (at(path) as? NSNumber)?.doubleValue ?? 0 }
        func text(_ path: String) -> String { at(path) as? String ?? "" }
        func yes(_ path: String) -> Bool { (at(path) as? NSNumber)?.boolValue ?? false }
        func list(_ path: String) -> [Double] { (at(path) as? [NSNumber])?.map(\.doubleValue) ?? [] }
        var mode: String { text("mode") }
        var still: Bool { !yes("busy") }
        var riding: Bool { at("ride.state") != nil && still }
        var next: CGPoint? { let p = list("ride.next"); return p.count == 2 ? CGPoint(x: p[0], y: p[1]) : nil }
        func words(_ path: String) -> [String] { at(path) as? [String] ?? [] }
        var errors: [String] { words("errors") }
        struct Button { let name: String, key: String, frame: CGRect }
        var buttons: [Button] {
            (all["buttons"] as? [[String: Any]] ?? []).map { b in
                let n = { (k: String) in (b[k] as? NSNumber)?.doubleValue ?? 0 }
                return Button(name: b["t"] as? String ?? "", key: b["a"] as? String ?? "", frame: CGRect(x: n("x") - n("w") / 2, y: n("y") - n("h") / 2, width: n("w"), height: n("h")))
            }
        }
        func button(_ name: String) -> Button? { buttons.first { $0.key == name } ?? buttons.first { $0.name.hasPrefix(name) } }
        func line(_ path: String) -> String {
            guard let value = at(path), let data = try? JSONSerialization.data(withJSONObject: value, options: [.sortedKeys, .fragmentsAllowed]) else { return "-" }
            return String(decoding: data, as: UTF8.self)
        }
        var short: String { "mode \(mode) busy \(line("busy")) at \(line("at")) panel '\(text("panel"))' ride \(line("ride")) sound \(line("sound")) saved \(line("saved")) sent \(line("sent")) buttons [\(buttons.map { $0.key.isEmpty ? $0.name : $0.key }.joined(separator: " "))] errors \(errors) events \(line("events")) before \(line("before"))" }
    }

    override func setUp() {
        continueAfterFailure = false
        XCUIDevice.shared.orientation = .portrait
    }

    override func tearDown() {
        guard app.state == .runningForeground else { return }
        let end = look()
        note("end: speed \(end.line("speed")), fingers \(end.line("fingers")), sent \(end.line("sent")), first picture after \(end.line("ready")) s, errors \(end.errors), events \(end.line("events")), before this page \(end.line("before"))")
        XCTAssertEqual(end.errors, [], "the page reported errors")
    }

    // MARK: tools

    private func note(_ text: String) { print("NOTE \(name.split(separator: " ").last.map { String($0.dropLast()) } ?? ""): \(text)") }

    private static let paper = FileManager.default.temporaryDirectory.appendingPathComponent("probe.json").path
    private var byLabel = false
    private var taken = Date.distantPast

    private func start(_ arguments: [String]) {
        try? FileManager.default.removeItem(atPath: Self.paper)
        app.launchEnvironment["PROBE_FILE"] = Self.paper
        app.launchArguments = ["-probe"] + arguments
        app.launch()
        #if targetEnvironment(simulator)
        let end = Date().addingTimeInterval(120)
        while !FileManager.default.fileExists(atPath: Self.paper), Date() < end { usleep(100_000) }
        #endif
        byLabel = !FileManager.default.fileExists(atPath: Self.paper)               // a real phone keeps apps apart; there the label is read
        if byLabel { note("the app is read from its label") }
    }

    private func look() -> Look {
        let words = byLabel ? app.staticTexts["probe"].label : (try? String(contentsOfFile: Self.paper, encoding: .utf8)) ?? ""
        return Look(all: (try? JSONSerialization.jsonObject(with: Data(words.utf8))) as? [String: Any] ?? [:])
    }

    @discardableResult
    private func until(_ what: String, _ seconds: Double = 30, _ test: (Look) -> Bool) -> Look {
        let end = Date().addingTimeInterval(seconds)
        var now = look()
        while !test(now) {
            if Date() > end { keep("failed"); XCTFail("waited \(Int(seconds)) s for: \(what). \(now.short)"); return now }
            usleep(120_000)
            now = look()
        }
        return now
    }

    private func spot(_ x: Double, _ y: Double) -> XCUICoordinate { app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: x, dy: y)) }

    /// A finger on a button: a tap, a long press, or a press that slides. On a busy Mac a touch sometimes gets lost before it reaches the page; then the finger comes
    /// again. A finger that did reach the page has to count the first time.
    private func tap(_ name: String, _ seconds: Double = 30, hold: Double = 0, slide: Double = 0) {
        var fingers = -1.0
        for turn in 1...3 {
            let now = until("button \(name)", seconds) { ($0.still && $0.button(name) != nil) || (turn > 1 && $0.number("fingers.down") != fingers) }
            guard let b = now.button(name), turn == 1 || now.number("fingers.down") == fingers else { return }
            fingers = now.number("fingers.down")
            let place = spot(b.frame.midX, b.frame.midY)
            if slide != 0 { place.press(forDuration: hold, thenDragTo: spot(b.frame.midX + slide, b.frame.midY + slide / 2)) } else if hold > 0 { place.press(forDuration: hold) } else { place.tap() }
            let end = Date().addingTimeInterval(8)
            while Date() < end { if look().number("fingers.down") != fingers { return }; usleep(100_000) }
            note("the finger on \(name) did not reach the page, try \(turn)")
        }
    }

    private func keep(_ name: String) {
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }

    /// Every button lies inside the safe area, away from the camera island and the line at the bottom.
    private func fits(_ s: Look, _ place: String) {
        let size = s.list("size"), safe = s.list("safe")                     // top, right, bottom, left
        guard size.count == 3, safe.count == 4 else { return XCTFail("no size on \(place)") }
        for b in s.buttons where b.frame.minX < safe[3] - 1 || b.frame.maxX > size[0] - safe[1] + 1 || b.frame.minY < safe[0] - 1 || b.frame.maxY > size[1] - safe[2] + 1 {
            XCTFail("\(place): button \(b.key) \(b.name) \(b.frame) lies outside the safe area \(safe) of \(size)")
        }
        note("\(place): \(s.buttons.count) buttons inside the safe area \(safe) of \(size)")
    }

    private func hear(_ what: String, _ seconds: Double = 30) {
        let from = Date()
        let now = until("a voice: \(what)", seconds) { $0.text("sound.state") == "running" && $0.number("sound.voice") > 0.03 && $0.number("sound.loud") > 0.01 }
        note("\(what): a voice is heard after \(Int(Date().timeIntervalSince(from))) s, \(now.line("sound"))")
    }

    /// The very first words of every visit, with the name of the little painter. They are easily lost, because sound begins a moment after the touch.
    private func greeted(_ what: String) {
        hear(what)
        let heard = look().words("sound.heard")
        note("\(what), sentences so far: \(heard.joined(separator: " "))")
        XCTAssertEqual(heard.first, "hey", "the greeting was not heard")
    }

    /// How many colours the screen really shows, on a coarse grid. Buttons alone make a few dozen, the game more than a hundred.
    private func colours() -> Int {
        guard let image = XCUIScreen.main.screenshot().image.cgImage else { return 0 }
        let w = 24, h = 48
        var dots = [UInt8](repeating: 0, count: w * h * 4)
        dots.withUnsafeMutableBytes { bytes in
            let sheet = CGContext(data: bytes.baseAddress, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
            sheet?.interpolationQuality = .none
            sheet?.draw(image, in: CGRect(x: 0, y: 0, width: w, height: h))
        }
        var kinds = Set<Int>()
        for i in stride(from: 0, to: dots.count, by: 4) {
            let red = Int(dots[i]) / 16
            let green = Int(dots[i + 1]) / 16
            let blue = Int(dots[i + 2]) / 16
            kinds.insert(red * 256 + green * 16 + blue)
        }
        return kinds.count
    }

    /// The big green button. When the system takes the graphics away in that very moment the park comes back, and a child taps once more.
    private func go() {
        tap("play")
        let now = until("the ride", 150) { $0.riding || ($0.mode == "hub" && $0.still && $0.number("lost") > 0 && !$0.yes("dark") && $0.button("play") != nil) }
        guard !now.riding else { return }
        note("the graphics went away at the start of the ride: \(now.line("events"))")
        tap("play")
        until("the ride after one more tap", 150) { $0.riding }
    }

    /// A simulator that has just been made needs minutes for its first picture.
    private static let cold = 240.0
    private static let day: String = { let c = Calendar.current.dateComponents([.year, .month, .day], from: Date()); return "\(c.year!)-\(c.month!)-\(c.day!)" }()
    private static func veteran(_ stars: String) -> String {
        #"{"v":1,"story":true,"sound":true,"all":true,"taught":{"lane":1},"moods":[["\#(day)","happy"]],"rest":0,"players":[{"id":"p1","face":"zebra","name":"","stars":{\#(stars)},"score":0,"best":{},"love":0},{"id":"p2","face":"teapot","name":"妈妈","stars":{},"score":0,"best":{},"love":0}],"cur":"p1"}"#
    }

    private func park(_ arguments: [String]) -> Look {
        start(arguments)
        until("the title", Self.cold) { $0.mode == "title" && $0.still && $0.button("start") != nil }
        tap("start")
        return until("the park", 60) { $0.mode == "hub" && $0.still }
    }

    private var silent = 0, loudest = 0.0          // of the ride that is played: looks at a silence of more than 4 s, and the loudest word

    /// Plays the ride that is on the screen to its end, as a careful child would: where the game asks for a finger, a finger goes. Taps and swipes take turns.
    private func play(_ seconds: Double, pictures: String) -> Look {
        let end = Date().addingTimeInterval(seconds)
        var last = "", turn = 0, now = look(), road = false
        silent = 0
        loudest = 0
        while now.mode != "res" {
            if Date() > end { keep("failed"); XCTFail("the ride did not end in \(Int(seconds)) s. \(now.short)"); return now }
            loudest = max(loudest, now.number("sound.voice"))
            if now.number("sound.quiet") > 4 { silent += 1 }
            if !road, now.text("ride.state") == "ride", now.number("ride.stars") > 5 { road = true; keep("\(pictures)-road") }
            let state = now.text("ride.state")
            if state != last, !state.isEmpty { last = state; note("\(pictures): \(state) at \(now.line("ride.t")) s, \(now.line("ride.stars")) stars, \(now.line("ride.hits")) bumps"); usleep(700_000); keep("\(pictures)-\(state)"); now = look() }
            if let p = now.next {
                turn += 1
                let lane = now.number("ride.lane"), to = (p.x / max(1, now.list("size").first ?? 1) - 0.17) / 0.33
                if state == "ride", turn % 2 == 0, abs(to - lane) < 1.5 { spot(p.x - (to - lane) * 90, p.y).press(forDuration: 0, thenDragTo: spot(p.x + (to - lane) * 20, p.y), withVelocity: .fast, thenHoldForDuration: 0) } else { spot(p.x, p.y).tap() }
            }
            usleep(150_000)
            now = look()
        }
        return until("the result", 30) { $0.mode == "res" && $0.still }
    }

    // MARK: a child's first visit

    func testA_FirstVisit() {
        start(["-fresh"])
        let title = until("the title", Self.cold) { $0.mode == "title" && $0.still && $0.button("start") != nil }
        XCTAssertTrue(title.yes("saved.first"), "there was progress before the first day")
        sleep(1)
        keep("01-title")
        fits(look(), "title")
        tap("start")
        until("the story", 30) { $0.mode == "tale" }
        hear("the story")
        var seen = Set<String>(), from = Date()
        while true {
            let now = look()
            if now.mode == "hub", now.still { break }
            let words = now.text("caption")
            if !words.isEmpty, seen.insert(words).inserted { note("story \(Int(Date().timeIntervalSince(from))) s: \(words)"); usleep(500_000); keep("02-story-\(seen.count)") }
            if Date().timeIntervalSince(from) > 90 { keep("failed"); XCTFail("the story did not end. \(now.short)"); return }
            usleep(150_000)
        }
        let said = look().words("said"), heard = look().words("sound.heard")
        note("the story had \(said.count) sentences: \(said.joined(separator: " / "))")
        XCTAssertEqual(said.count, 7, "sentences of the story are missing")
        note("heard by then: \(heard.joined(separator: " "))")
        XCTAssertEqual(["hey", "s1", "s2", "s2m", "s3m", "s3", "s4"].filter { !heard.contains($0) }, [], "sentences of the story were not heard")
        let hub = until("the park") { $0.button("play") != nil }
        sleep(2)
        keep("03-park")
        fits(hub, "park")
        go()
        from = Date()
        let end = play(300, pictures: "04-first")
        note("first ride with real fingers: \(Int(Date().timeIntervalSince(from))) s")
        sleep(9)
        keep("05-result")
        fits(look(), "result")
        XCTAssertGreaterThan(end.number("saved.stars.sun"), 0, "no star for the first ride")
        XCTAssertGreaterThan(end.number("sent.buzz soft"), 0, "no star was felt")
        XCTAssertGreaterThan(end.number("sent.keep"), 0, "the progress was not handed to the app")
        tap("onward")
        until("the park again", 30) { $0.mode == "hub" && $0.still }

        app.terminate()
        start([])
        let again = until("the title after a new start", Self.cold) { $0.mode == "title" && $0.still && $0.button("start") != nil }
        XCTAssertFalse(again.yes("saved.first"), "the progress is gone")
        XCTAssertEqual(again.number("saved.stars.sun"), end.number("saved.stars.sun"), "the stars are gone")
        tap("start")
        let back = until("the park without the story", 30) { ($0.mode == "hub" && $0.still) || $0.mode == "tale" }
        XCTAssertEqual(back.mode, "hub", "the story came a second time")
        note("closed and opened again: the progress is there, \(back.line("saved"))")
        greeted("coming back")
    }

    // MARK: pause, home, turning the phone, edges

    func testB_PauseHomeAndTurning() {
        _ = park(["-save", Self.veteran(#""sun":2,"zebra":1"#)])
        sleep(1)
        keep("park")
        go()
        var now = until("the road", 60) { s in if let p = s.next { spot(p.x, p.y).tap() }; return s.text("ride.state") == "ride" && s.number("ride.stars") > 0 }

        for (way, name) in [(UIDeviceOrientation.landscapeLeft, "left"), (.landscapeRight, "right"), (.portrait, "up")] {
            XCUIDevice.shared.orientation = way
            now = until("the picture turned to \(name)", 20) { let z = $0.list("size"); return z.count == 3 && (way == .portrait) == (z[1] > z[0]) }
            sleep(1)
            now = look()
            keep("turned-\(name)")
            if now.riding { fits(now, "turned \(name)") }
            XCTAssertEqual(now.list("view"), [0, 0, 0, 1, now.list("size")[1]], "the page slipped while turning")
        }
        if now.riding, !now.yes("ride.paused") { tap("pause") }
        now = until("the pause page", 20) { $0.yes("ride.paused") && $0.button("resume") != nil }
        keep("pause")
        fits(now, "pause")
        let t = now.number("sound.t")
        sleep(3)
        now = look()
        XCTAssertLessThan(now.number("sound.t") - t, 0.5, "the sound went on behind the pause page")
        tap("resume")
        until("the ride goes on") { !$0.yes("ride.paused") && $0.text("sound.state") == "running" }

        let before = look()
        XCUIDevice.shared.press(.home)
        sleep(7)
        note("seven seconds after the home button the app is \(app.state == .runningForeground ? "in front" : "behind")")
        app.activate()
        now = until("the pause page after coming back", 40) { $0.yes("ride.paused") && $0.button("resume") != nil && $0.number("sent.front") > before.number("sent.front") }
        keep("back-from-home")
        XCTAssertGreaterThan(now.number("sent.behind"), before.number("sent.behind"), "the page was not told that the app left the screen")
        goOn("after coming back")

        let size = look().list("size")                                       // a hand that slips over the lower edge stays in the game
        spot(size[0] * 0.5, size[1] - 2).press(forDuration: 0.01, thenDragTo: spot(size[0] * 0.5, size[1] * 0.35), withVelocity: .fast, thenHoldForDuration: 0)
        sleep(2)
        note("after one swipe from the lower edge the app is \(app.state == .runningForeground ? "still in front" : "gone")")
        XCTAssertEqual(app.state, .runningForeground, "one swipe from the edge left the game")
        if !look().yes("ride.paused") { tap("pause") }
        tap("quit")
        until("the park", 30) { $0.mode == "hub" && $0.still }
    }

    // MARK: the page for parents, and typing a name

    func testC_ParentsAndName() {
        start(["-save", Self.veteran(#""sun":2"#)])
        let title = until("the title", Self.cold) { $0.mode == "title" && $0.still && $0.button("start") != nil }
        guard let gear = title.button("parents") else { return XCTFail("no gear. \(title.short)") }
        spot(gear.frame.midX, gear.frame.midY).tap()
        sleep(1)
        XCTAssertEqual(look().text("panel"), "", "a short tap opened the page for parents")
        var page = look()
        for seconds in [2.4, 4, 6] {                                            // a busy Mac sometimes hands on a long press as a short one; then the finger comes again and stays longer
            spot(gear.frame.midX, gear.frame.midY).press(forDuration: seconds)
            let end = Date().addingTimeInterval(8)
            repeat { usleep(120_000); page = look() } while page.text("panel").isEmpty && Date() < end
            let seen = page.number("fingers.long") / 1000
            let opened = !page.text("panel").isEmpty
            note("a press of \(seconds) s on the gear: the page saw \(seen) s, the page for parents opened: \(opened)")
            if opened || seen >= 1.6 { break }
        }
        XCTAssertFalse(page.text("panel").isEmpty, "the page for parents stayed closed. \(page.short)")
        keep("parents")
        let size = page.list("size")
        var field: Look.Button?
        for _ in 0..<40 {
            field = look().buttons.first { $0.key == "p1" && $0.name == "名字" && $0.frame.maxY < size[1] * 0.9 }
            if field != nil { break }
            spot(size[0] * 0.5, size[1] * 0.75).press(forDuration: 0.02, thenDragTo: spot(size[0] * 0.5, size[1] * 0.3), withVelocity: .default, thenHoldForDuration: 0.1)
        }
        guard let field else { keep("failed"); return XCTFail("no field for the name. \(look().short)") }
        spot(field.frame.midX, field.frame.midY).tap()
        XCTAssertTrue(app.keyboards.firstMatch.waitForExistence(timeout: 20), "no keyboard")
        sleep(1)
        for letter in ["M", "i", "a"] { let key = app.keyboards.keys[letter].exists ? app.keyboards.keys[letter] : app.keyboards.keys[letter.lowercased()]; if key.exists { key.tap() } }
        keep("name-typed")
        note("with the keyboard: view \(look().line("view")), size \(look().line("size"))")
        for name in ["return", "Return", "done", "Done", "完成", "换行"] where app.keyboards.buttons[name].exists { app.keyboards.buttons[name].tap(); break }
        if app.keyboards.firstMatch.exists { for name in ["Done", "完成", "done"] where app.toolbars.buttons[name].exists { app.toolbars.buttons[name].tap(); break } }
        sleep(2)
        let after = look()
        keep("name-done")
        note("the name is '\(after.text("saved.name"))', keyboard \(app.keyboards.firstMatch.exists ? "still there" : "gone"), view \(after.line("view"))")
        XCTAssertFalse(after.text("saved.name").isEmpty, "the name was not taken")
        XCTAssertEqual(after.list("view"), [0, 0, 0, 1, after.list("size")[1]], "the page stayed shifted after the keyboard")
        tap("close")
        until("the title") { $0.text("panel").isEmpty }
        keep("title-with-name")
        app.terminate()
        start([])
        let again = until("the title after a new start", Self.cold) { $0.mode == "title" && $0.still && $0.button("start") != nil }
        XCTAssertEqual(again.text("saved.name"), after.text("saved.name"), "the name is gone")
    }

    // MARK: a new friend, drawn with a finger

    func testD_DrawAFriend() {
        _ = park(["-save", Self.veteran(#""sun":2,"zebra":1"#)])
        tap("studio")
        until("the studio", 20) { $0.number("at") == $0.number("studio") && $0.button("draw") != nil }
        sleep(1)
        keep("studio")
        tap("draw")
        let paper = until("the paper", 15) { !$0.text("panel").isEmpty || $0.button("bin") != nil }
        let size = paper.list("size"), x = size[0] * 0.5, y = size[1] * 0.34, r = min(size[0], size[1]) * 0.2
        for (a, b) in [((-1.0, -1.0), (1.0, -1.0)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1)), ((-0.4, -0.3), (-0.3, -0.2)), ((0.4, -0.3), (0.5, -0.2)), ((-0.5, 0.5), (0.5, 0.5))] {
            spot(x + a.0 * r, y + a.1 * r).press(forDuration: 0.02, thenDragTo: spot(x + b.0 * r, y + b.1 * r), withVelocity: .default, thenHoldForDuration: 0)
        }
        keep("drawing")
        tap("ok")
        until("the new friend stands up", 30) { $0.mode == "scene" && $0.still }
        sleep(4)
        keep("new-friend")
        XCTAssertEqual(look().number("saved.pals"), 1, "the drawing was not kept")
        app.terminate()
        start([])
        let again = until("the title after a new start", Self.cold) { $0.mode == "title" && $0.still && $0.button("start") != nil }
        XCTAssertEqual(again.number("saved.pals"), 1, "the drawing is gone")
    }

    // MARK: a phone with little memory

    /// check.sh ends the process of the page when it reads the note below, as the system does when memory is short. By hand in Xcode this test is left out.
    func testF_PageTakenAway() throws {
        try XCTSkipUnless(ProcessInfo.processInfo.environment["KILLER"] != nil, "only with check.sh")
        _ = park(["-save", Self.veteran(#""sun":2,"zebra":1"#)])
        go()
        let ride = look()
        note("TAKE THE PAGE AWAY")
        let again = until("the title after the page was taken away", 180) { $0.mode == "title" && $0.still && $0.button("start") != nil }
        keep("came-back")
        XCTAssertEqual(again.number("saved.stars.sun"), ride.number("saved.stars.sun"), "the stars are gone")
        tap("start")
        until("the park", 60) { $0.mode == "hub" && $0.still }
        hear("after the page was taken away")
    }

    /// A small child presses long, and the finger slides while it presses. A browser does not call that a click; here every button has to count it, and once only.
    func testH_SmallHands() {
        let three = Self.veteran(#""sun":3,"zebra":3,"cloud":3"#)
        start(["-save", three])
        until("the title", Self.cold) { $0.mode == "title" && $0.still && $0.button("start") != nil }
        sleep(1)
        note("before the first touch: \(look().line("sound"))")
        press("start", 2.2) { $0.mode == "hub" && $0.still }
        greeted("after one long press")
        sleep(1)
        let here = look().number("at")
        press("prev", 1.6) { $0.number("at") == here - 1 }
        press("nextst", 0.2, slide: 16) { $0.number("at") == here }
        press("prev", 0.05) { $0.number("at") == here - 1 }
        sleep(1)
        XCTAssertEqual(look().number("at"), here - 1, "one press was more than one step")
        press("play", 1.2, slide: 14) { $0.riding }
        press("pause", 1.5) { $0.yes("ride.paused") }
        press("resume", 0.3, slide: -14) { $0.riding && !$0.yes("ride.paused") }
        app.terminate()

        // A browser is stricter than the app: a long press lets sound begin there sometimes, and sometimes not. If not, the page shows a short tap and
        // waits for it. What it must never do is begin without its voice.
        start(["-strict", "-save", three])
        until("the title, as strict as a browser", Self.cold) { $0.mode == "title" && $0.still && $0.button("start") != nil }
        sleep(1)
        tap("start", hold: 2.2)
        let asks = until("an answer to a long press", 20) { $0.yes("hand") || $0.mode != "title" }
        note("as strict as a browser, after one long press: \(asks.mode), the hand points: \(asks.yes("hand")), \(asks.line("sound"))")
        keep("as-strict-as-a-browser")
        if asks.mode == "title" { tap("start") }
        until("the park, as strict as a browser", 60) { $0.mode == "hub" && $0.still }
        greeted(asks.mode == "title" ? "after the short tap that the hand showed" : "after a long press that the browser took for a tap")
    }

    private func press(_ name: String, _ hold: Double, slide: Double = 0, _ done: (Look) -> Bool) {
        let clicks = until("button \(name)") { $0.still && $0.button(name) != nil }.number("fingers.click")
        tap(name, hold: hold, slide: slide)
        let now = until("what \(name) does, pressed for \(hold) s\(slide == 0 ? "" : " and slid \(Int(slide)) points")", 90, done)
        let seen = now.number("fingers.long") / 1000
        let sent = Int(now.number("fingers.click") - clicks)
        note("\(name), pressed for \(hold) s, the page saw \(seen) s, slid \(Int(slide)) points: it counted; the browser sent \(sent) clicks")
    }

    /// check.sh ends the process that draws, as the system does when memory is short or while another app is in front. The picture has to come back
    /// by itself, in the same page, and a ride has to wait for it.
    func testG_GraphicsTakenAway() throws {
        try XCTSkipUnless(ProcessInfo.processInfo.environment["KILLER"] != nil, "only with check.sh")
        start(["-save", Self.veteran(#""sun":2,"zebra":1"#)])
        until("the title", Self.cold) { $0.mode == "title" && $0.still && $0.button("start") != nil }
        sleep(4)
        take("on the title page") { $0.mode == "title" && $0.button("start") != nil }
        tap("start")
        until("the park", 60) { $0.mode == "hub" && $0.still }
        sleep(2)
        take("in the park") { $0.mode == "hub" && $0.still }
        go()
        until("the road", 90) { s in if let p = s.next { spot(p.x, p.y).tap() }; return s.text("ride.state") == "ride" && s.number("ride.stars") > 0 }
        take("in a ride") { $0.yes("ride.paused") && $0.button("resume") != nil }
        goOn("after that")
        if take("behind another app", home: true, { $0.yes("ride.paused") && $0.button("resume") != nil }) {
            goOn("after coming back with new graphics")
            tap("pause")
            tap("quit")
        } else {
            tap("start")
            hear("after the page began again")
        }
        until("the park after the ride", 60) { $0.mode == "hub" && $0.still }

        tap("studio")
        tap("draw")
        let paper = until("the paper", 15) { $0.button("bin") != nil }.list("size")
        let x = paper[0] * 0.5, y = paper[1] * 0.34, r = min(paper[0], paper[1]) * 0.2
        spot(x - r, y).press(forDuration: 0.02, thenDragTo: spot(x + r, y), withVelocity: .default, thenHoldForDuration: 0)
        spot(x, y - r).press(forDuration: 0.02, thenDragTo: spot(x, y + r), withVelocity: .default, thenHoldForDuration: 0)
        sleep(1)
        take("over a half-finished drawing") { $0.button("bin") != nil }
        tap("close")
        tap("makeup")
        until("the monkey waits for paint", 60) { $0.mode == "scene" && $0.still && $0.button("leave") != nil }
        sleep(2)
        spot(paper[0] * 0.4, paper[1] * 0.4).press(forDuration: 0.02, thenDragTo: spot(paper[0] * 0.6, paper[1] * 0.4), withVelocity: .default, thenHoldForDuration: 0)
        sleep(1)
        take("while the monkey is being painted") { $0.mode == "scene" && $0.still }
        tap("leave")
        until("the park with a painted monkey", 60) { $0.mode == "hub" && $0.still }
    }

    /// Behind another app the system may end the whole page instead. Then the app begins it again on the title page, and the answer is false.
    @discardableResult
    private func take(_ place: String, home: Bool = false, _ ready: (Look) -> Bool) -> Bool {
        while Date().timeIntervalSince(taken) < 35 { usleep(500_000) }         // never three times in half a minute: no phone does that
        let before = look(), full = colours(), lost = before.number("lost"), page = before.line("before")
        if home { XCUIDevice.shared.press(.home); sleep(3) }
        note("TAKE THE GRAPHICS AWAY, \(place)")
        if home { sleep(8); app.activate() }
        until("the graphics go away \(place)", 240) { $0.number("lost") > lost || $0.line("before") != page }      // a busy Mac does it late; the game is only asked from here on
        taken = Date()
        let from = taken
        let now = until("the graphics are back \(place)", 90) {
            home && $0.line("before") != page && $0.mode == "title" && $0.still && $0.button("start") != nil
                || $0.number("lost") > lost && $0.number("back") >= $0.number("lost") && !$0.yes("dark") && ready($0)
        }
        if now.mode == "title", before.mode != "title" {
            note("\(place): the system ended the whole page, and the app began it again after \(Int(Date().timeIntervalSince(from))) s; before: \(now.line("before"))")
            keep("began-again-\(place.replacingOccurrences(of: " ", with: "-"))")
            XCTAssertEqual(now.line("saved.stars"), before.line("saved.stars"), "progress is missing")
            return false
        }
        sleep(1)
        let n = colours()
        keep("graphics-back-\(place.replacingOccurrences(of: " ", with: "-"))")
        note("\(place): graphics taken away, back after \(Int(Date().timeIntervalSince(from))) s, \(n) colours on the screen, \(full) before; \(now.line("events"))")
        XCTAssertGreaterThan(n, 65, "no picture \(place)")
        let small = until("the small pictures \(place)", 20) { $0.number("small.times") > before.number("small.times") }
        note("\(place): \(before.line("small.n")) small pictures before, \(small.line("small.gone")) empty when the graphics came back, \(small.line("small.left")) of \(small.line("small.n")) empty a moment later")
        XCTAssertEqual(small.number("small.left"), 0, "small pictures are missing \(place)")
        return true
    }

    /// A break is over: both clocks run again, and words are heard, either the rest of the interrupted sentence or what there is to do now.
    private func goOn(_ what: String) {
        let was = look(), from = Date()
        tap("resume")
        until("the ride goes on \(what)", 60) { !$0.yes("ride.paused") && $0.text("sound.state") == "running" }
        let now = until("words \(what)", 60) { $0.number("sound.voice") > 0.03 || $0.line("sound.heard") != was.line("sound.heard") }
        note("\(what): words after \(Int(Date().timeIntervalSince(from))) s, \(now.line("sound"))")
        until("the clocks run \(what)", 30) { $0.number("ride.t") > was.number("ride.t") + 1 && $0.number("sound.t") > was.number("sound.t") + 1 }
    }

    // MARK: all ten rides, in real time

    /// Ride after ride, as a child plays them: the arrows to its park, the green button, a finger wherever the game asks for one, the result, the green arrow.
    private func tour(_ rides: [Int]) {
        _ = park(["-save", Self.veteran(#""sun":2,"zebra":1"#)])
        var quiet = 0
        for i in rides {
            for _ in 1...12 {
                sleep(1)                                                        // the parks glide for a moment
                let at = Int(until("a park", 60) { $0.mode == "hub" && $0.still }.number("at"))
                if at == i { break }
                tap(at < i ? "nextst" : "prev")
                until("the park beside it", 20) { Int($0.number("at")) != at }
            }
            XCTAssertEqual(Int(look().number("at")), i, "the arrows do not lead to this park")
            let before = look().number("fingers.down"), from = Date()
            go()
            let id = look().text("ride.id"), end = play(300, pictures: id)
            sleep(3)
            keep("\(id)-result")
            note("ride \(i), \(id): \(Int(Date().timeIntervalSince(from))) s, \(Int(end.number("fingers.down") - before)) touches, loudest voice \(loudest), speed \(end.line("speed")), stars \(end.line("saved.stars")), errors \(end.errors)")
            XCTAssertGreaterThan(loudest, 0.05, "nobody spoke")
            XCTAssertGreaterThan(end.number("saved.stars.\(id)"), 0, "no star for this ride")
            quiet += silent
            tap("onward")
            until("the parks again", 60) { $0.mode == "hub" && $0.still }
            sleep(2)
        }
        note("tour \(rides.map(String.init).joined(separator: ",")) done, moments of silence longer than 4 s: \(quiet)")
    }

    func testE_TourOne() { tour([0, 1, 2, 3, 4]) }
    func testE_TourTwo() { tour([5, 6, 7, 8, 9]) }
}
