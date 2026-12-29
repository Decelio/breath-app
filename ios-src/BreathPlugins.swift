// The iPhone's own parts of Breath: the same names and answers as the Java plugins, so www/app/*.js needs no second version.
// StepCounter = CMPedometer (the iPhone itself keeps seven days), BreathRoute = position with the screen off + the same file format as RouteLog.java,
// Motion, BreathCalendar, BreathSystem. Not here: background auto-detection, Health, push, voice commands, widget.
import AVFoundation
import Capacitor
import CoreLocation
import CoreMotion
import EventKit
import EventKitUI
import Photos
import SafariServices
import UIKit
import UserNotifications
import WebKit

private func dayKey(_ d: Date) -> String { let f = DateFormatter(); f.calendar = Calendar(identifier: .gregorian); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd"; return f.string(from: d) }
private func ms(_ d: Date) -> Double { (d.timeIntervalSince1970 * 1000).rounded() }
private func M(_ n: String) -> CAPPluginMethod { CAPPluginMethod(name: n, returnType: CAPPluginReturnPromise) }

class BreathViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        [StepCounterPlugin(), RoutePlugin(), MotionPlugin(), CalendarPlugin(), SystemPlugin()].forEach { bridge?.registerPluginInstance($0) }
        #if DEBUG
        // CI only: BREATH_BOOT runs before the page (an invented server, so that no test ever writes to the real one), BREATH_TEST after the start (tests/phone/ios.sh)
        if let b = ProcessInfo.processInfo.environment["BREATH_BOOT"], !b.isEmpty { webView?.configuration.userContentController.addUserScript(WKUserScript(source: b, injectionTime: .atDocumentStart, forMainFrameOnly: true))
            UNUserNotificationCenter.current().requestAuthorization(options: [.provisional, .alert, .sound]) { _, _ in } }   // quiet notifications need no window that nobody can answer
        if let s = ProcessInfo.processInfo.environment["BREATH_TEST"], !s.isEmpty {
            runTest(s, 400)
        }
        #endif
    }
    #if DEBUG
    private func runTest(_ s: String, _ left: Int) {   // waits until the app has loaded
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) { self.webView?.evaluateJavaScript("!!window.BreathDebug") { r, _ in
            if (r as? Bool) != true { if left > 0 { self.runTest(s, left - 1) } else { NSLog("BREATHTEST never loaded") }; return }
            self.webView?.evaluateJavaScript(s) { r, e in NSLog("BREATHTEST %@ %@", String(describing: r), String(describing: e)) } } }
    }
    #endif
}

@objc(StepCounterPlugin) class StepCounterPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "StepCounterPlugin", jsName = "StepCounter"
    let pluginMethods: [CAPPluginMethod] = [M("isAvailable"), M("start"), M("getDaily"), M("getSteps"), M("setWidget")]
    private let ped = CMPedometer()
    private var base = Date(), day = "", before = 0, total = 0

    @objc func isAvailable(_ call: CAPPluginCall) { call.resolve(["available": CMPedometer.isStepCountingAvailable()]) }

    @objc func start(_ call: CAPPluginCall) {
        guard CMPedometer.isStepCountingAvailable() else { call.reject("No step counter on this phone"); return }
        // the first question to the sensor shows Apple's own permission window
        ped.queryPedometerData(from: Calendar.current.startOfDay(for: Date()), to: Date()) { _, e in
            if let e = e as NSError?, e.domain == CMErrorDomain, [Int(CMErrorMotionActivityNotAuthorized.rawValue), Int(CMErrorNotAuthorized.rawValue)].contains(e.code) { call.reject("Permission denied"); return }
            DispatchQueue.main.async { self.listen(); call.resolve(["started": true]) }
        }
    }
    private func listen() {
        ped.stopUpdates(); base = Calendar.current.startOfDay(for: Date()); day = dayKey(base); before = total
        ped.startUpdates(from: base) { d, _ in
            guard let n = d?.numberOfSteps.intValue else { return }
            DispatchQueue.main.async {
                if dayKey(Date()) != self.day { self.listen(); return }   // midnight: a new day begins at zero
                self.total = self.before + n; self.notifyListeners("step", data: ["steps": self.total, "today": n, "key": self.day])
            }
        }
    }
    @objc func getSteps(_ call: CAPPluginCall) { call.resolve(["steps": total]) }
    @objc func setWidget(_ call: CAPPluginCall) { call.resolve() }

    /// Today and the six days before, from the iPhone's own memory: also steps taken while Breath was closed or not yet installed.
    @objc func getDaily(_ call: CAPPluginCall) {
        // asked at every start of the app: must not bring up Apple's permission window by itself (that happens in start(), when the person turns steps on)
        if CMPedometer.authorizationStatus() != .authorized { call.resolve(["today": 0, "key": dayKey(Date()), "days": [String: Int](), "available": CMPedometer.isStepCountingAvailable()]); return }
        let now = Date(), cal = Calendar.current, g = DispatchGroup(), lock = NSLock(); var days: [String: Int] = [:]
        for i in 0..<7 {
            guard let d = cal.date(byAdding: .day, value: -i, to: cal.startOfDay(for: now)), let e = cal.date(byAdding: .day, value: 1, to: d) else { continue }
            g.enter(); ped.queryPedometerData(from: d, to: min(e, now)) { r, _ in if let r = r { lock.lock(); days[dayKey(d)] = r.numberOfSteps.intValue; lock.unlock() }; g.leave() }
        }
        g.notify(queue: .main) { let k = dayKey(now); call.resolve(["today": days[k] ?? 0, "key": k, "days": days, "available": CMPedometer.isStepCountingAvailable(), "seen": [String: Any](), "rejected": 0, "last": ms(now), "raw": self.total, "boot": 0, "free": true]) }
    }
}

@objc(RoutePlugin) class RoutePlugin: CAPPlugin, CAPBridgedPlugin, CLLocationManagerDelegate {
    let identifier = "RoutePlugin", jsName = "BreathRoute"
    let pluginMethods: [CAPPluginMethod] = [M("ask"), M("warm"), M("start"), M("pause"), M("resume"), M("stop"), M("lines"), M("state"), M("revive"), M("turnOn"), M("batteryPage")]
    private let lm = CLLocationManager(), sp = UserDefaults.standard
    private var asking: CAPPluginCall?, warm = false, running = false, count = 0, lastError = ""
    private let file = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("route_live.csv")

    override func load() {
        try? FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        DispatchQueue.main.async { self.lm.delegate = self; self.lm.desiredAccuracy = kCLLocationAccuracyBest; self.lm.distanceFilter = kCLDistanceFilterNone; self.lm.activityType = .fitness; self.lm.pausesLocationUpdatesAutomatically = false }
    }
    private var coarse: Bool { [.authorizedAlways, .authorizedWhenInUse].contains(lm.authorizationStatus) }
    private var fine: Bool { coarse && lm.accuracyAuthorization == .fullAccuracy }
    private var active: Bool { sp.bool(forKey: "rt.active") }
    private func perms() -> [String: Any] { ["fine": fine, "coarse": coarse, "on": true] }

    @objc func ask(_ call: CAPPluginCall) { DispatchQueue.main.async {
        if self.lm.authorizationStatus == .notDetermined { self.asking = call; self.lm.requestWhenInUseAuthorization() }
        else if self.coarse && !self.fine { self.lm.requestTemporaryFullAccuracyAuthorization(withPurposeKey: "Route") { _ in call.resolve(self.perms()) } }
        else { call.resolve(self.perms()) } } }
    func locationManagerDidChangeAuthorization(_ m: CLLocationManager) { if m.authorizationStatus != .notDetermined, let c = asking { asking = nil; c.resolve(perms()) } }

    private func json(_ l: CLLocation, _ src: String, _ line: Int) -> [String: Any] {
        var o: [String: Any] = ["t": ms(l.timestamp), "la": l.coordinate.latitude, "lo": l.coordinate.longitude, "acc": l.horizontalAccuracy >= 0 ? l.horizontalAccuracy : 99, "v": l.speed, "src": src, "line": line]
        if l.verticalAccuracy > 0 { o["alt"] = l.altitude }; return o
    }
    private func write(_ s: String) {
        if !FileManager.default.fileExists(atPath: file.path) { FileManager.default.createFile(atPath: file.path, contents: nil, attributes: [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication]) }
        if let h = try? FileHandle(forWritingTo: file) { h.seekToEndOfFile(); h.write((s + "\n").data(using: .utf8)!); try? h.close(); count += 1 }
    }
    private func read() -> [String] {
        guard let t = try? String(contentsOf: file, encoding: .utf8) else { return [] }
        var a = t.components(separatedBy: "\n"); if a.last == "" { a.removeLast() }
        return a.map { l in let c = l.components(separatedBy: ","); return (c[0] == "F" && c.count == 7) || (c.count >= 2 && (c[0] == "P" || c[0] == "R")) ? l : "" }
    }
    private func begin() { lm.allowsBackgroundLocationUpdates = true; lm.showsBackgroundLocationIndicator = true; lm.startUpdatingLocation(); running = true }

    @objc func warm(_ call: CAPPluginCall) { DispatchQueue.main.async {
        let on = call.getBool("on") ?? true; self.warm = on
        if !on { if !self.running { self.lm.stopUpdatingLocation() }; call.resolve(); return }
        self.lm.startUpdatingLocation(); var o: [String: Any] = ["ok": self.coarse]; if let l = self.lm.location { o["last"] = self.json(l, "last", 0) }; call.resolve(o) } }
    @objc func start(_ call: CAPPluginCall) { DispatchQueue.main.async {
        guard self.coarse else { call.reject("permission"); return }
        let t = call.getDouble("start") ?? ms(Date()); try? FileManager.default.removeItem(at: self.file); self.count = 0
        self.sp.set(true, forKey: "rt.active"); self.sp.set(call.getString("kind") ?? "walk", forKey: "rt.kind"); self.sp.set(t, forKey: "rt.start"); self.sp.set(false, forKey: "rt.paused")
        self.write("R,\(Int(t))"); self.warm = false; self.begin(); call.resolve() } }
    private func mark(_ p: Bool, _ call: CAPPluginCall) { DispatchQueue.main.async { if self.active { self.sp.set(p, forKey: "rt.paused"); self.write((p ? "P," : "R,") + "\(Int(ms(Date())))") }; call.resolve() } }
    @objc func pause(_ call: CAPPluginCall) { mark(true, call) }
    @objc func resume(_ call: CAPPluginCall) { mark(false, call) }
    @objc func stop(_ call: CAPPluginCall) { DispatchQueue.main.async {
        self.sp.set(false, forKey: "rt.active"); self.running = false; self.lm.allowsBackgroundLocationUpdates = false; if !self.warm { self.lm.stopUpdatingLocation() }
        try? FileManager.default.removeItem(at: self.file); self.count = 0; call.resolve() } }
    @objc func lines(_ call: CAPPluginCall) { DispatchQueue.main.async { call.resolve(["lines": Array(self.read().dropFirst(call.getInt("from") ?? 0))]) } }
    @objc func state(_ call: CAPPluginCall) { DispatchQueue.main.async {
        var o = self.perms(); o["active"] = self.active; o["running"] = self.running; o["kind"] = self.sp.string(forKey: "rt.kind") ?? "walk"; o["start"] = self.sp.double(forKey: "rt.start"); o["paused"] = self.sp.bool(forKey: "rt.paused")
        o["bg"] = true; o["play"] = true; o["battery"] = true; o["saver"] = ProcessInfo.processInfo.isLowPowerModeEnabled; o["error"] = self.lastError; o["ios"] = UIDevice.current.systemVersion; o["phone"] = UIDevice.current.model
        if let l = self.lm.location { o["lastAcc"] = l.horizontalAccuracy; o["lastAge"] = Int(-l.timestamp.timeIntervalSinceNow) }
        call.resolve(o) } }
    @objc func revive(_ call: CAPPluginCall) { DispatchQueue.main.async { if self.active && !self.running && self.coarse { self.count = self.read().count; self.begin() }; call.resolve() } }
    @objc func turnOn(_ call: CAPPluginCall) { settings(); call.resolve() }
    @objc func batteryPage(_ call: CAPPluginCall) { settings(); call.resolve() }
    private func settings() { DispatchQueue.main.async { if let u = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(u) } } }

    func locationManager(_ m: CLLocationManager, didUpdateLocations L: [CLLocation]) {
        for l in L where l.horizontalAccuracy >= 0 && -l.timestamp.timeIntervalSinceNow < 60 {
            guard running else { notifyListeners("fix", data: json(l, "gps", 0)); continue }
            if l.timestamp.timeIntervalSince1970 * 1000 < sp.double(forKey: "rt.start") { continue }
            write(String(format: "F,%lld,%.6f,%.6f,%.1f,%.2f,%.1f", Int64(ms(l.timestamp)), l.coordinate.latitude, l.coordinate.longitude, l.horizontalAccuracy, l.speed, l.verticalAccuracy > 0 ? l.altitude : -9999))
            notifyListeners("fix", data: json(l, "gps", count))
        }
    }
    func locationManager(_ m: CLLocationManager, didFailWithError e: Error) { lastError = "\((e as NSError).code)" }
}

@objc(MotionPlugin) class MotionPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "MotionPlugin", jsName = "Motion"
    let pluginMethods: [CAPPluginMethod] = [M("start"), M("stop"), M("read")]
    private let mm = CMMotionManager(); private var mag: [Double] = [], turn = 0.0
    @objc func start(_ call: CAPPluginCall) {
        guard mm.isAccelerometerAvailable else { call.resolve(["started": false]); return }
        mag = []; turn = 0; mm.accelerometerUpdateInterval = 0.2; mm.gyroUpdateInterval = 0.2
        mm.startAccelerometerUpdates(to: .main) { d, _ in guard let a = d?.acceleration else { return }; self.mag.append(9.81 * (a.x * a.x + a.y * a.y + a.z * a.z).squareRoot()); if self.mag.count > 25 { self.mag.removeFirst() } }
        if mm.isGyroAvailable { mm.startGyroUpdates(to: .main) { d, _ in guard let r = d?.rotationRate else { return }; self.turn = self.turn * 0.8 + 0.2 * (r.x * r.x + r.y * r.y + r.z * r.z).squareRoot() } }
        call.resolve(["started": true, "gyro": mm.isGyroAvailable])
    }
    @objc func stop(_ call: CAPPluginCall) { mm.stopAccelerometerUpdates(); mm.stopGyroUpdates(); call.resolve() }
    @objc func read(_ call: CAPPluginCall) { DispatchQueue.main.async {
        let n = Double(self.mag.count); if n < 8 { call.resolve(["ready": false]); return }
        let mean = self.mag.reduce(0, +) / n, sd = (self.mag.reduce(0) { $0 + ($1 - mean) * ($1 - mean) } / n).squareRoot()
        call.resolve(["ready": true, "sd": sd, "still": sd < 0.18, "motion": min(1, sd / 3), "turning": self.turn]) } }
}

@objc(CalendarPlugin) class CalendarPlugin: CAPPlugin, CAPBridgedPlugin, EKEventEditViewDelegate {
    let identifier = "CalendarPlugin", jsName = "BreathCalendar"
    let pluginMethods: [CAPPluginMethod] = [M("add")]
    private let store = EKEventStore()
    @objc func add(_ call: CAPPluginCall) {
        guard let b = call.getDouble("begin") else { call.reject("begin missing"); return }
        let show = { DispatchQueue.main.async {
            let e = EKEvent(eventStore: self.store); e.startDate = Date(timeIntervalSince1970: b / 1000); e.endDate = Date(timeIntervalSince1970: (call.getDouble("end") ?? b + 3_600_000) / 1000)
            e.title = call.getString("title") ?? "Breath"; e.notes = call.getString("description"); e.location = call.getString("location"); e.isAllDay = call.getBool("allDay") ?? false
            let v = EKEventEditViewController(); v.eventStore = self.store; v.event = e; v.editViewDelegate = self; self.bridge?.viewController?.present(v, animated: true); call.resolve() } }
        if #available(iOS 17.0, *) { show() } else { store.requestAccess(to: .event) { ok, _ in if ok { show() } else { call.reject("no_calendar") } } }
    }
    func eventEditViewController(_ c: EKEventEditViewController, didCompleteWith a: EKEventEditViewAction) { c.dismiss(animated: true) }
}

@objc(SystemPlugin) class SystemPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "SystemPlugin", jsName = "BreathSystem"
    let pluginMethods: [CAPPluginMethod] = [M("bars"), M("micState"), M("requestMic"), M("setMoveReminder"), M("setHealthAlarms"), M("snoozeReminder"), M("clearChat"), M("shareTo"), M("copyImage"), M("saveImage"), M("openWeb"), M("openSettings")]
    @objc func bars(_ call: CAPPluginCall) {
        let dark = call.getBool("dark") ?? false; DispatchQueue.main.async { self.bridge?.statusBarStyle = dark ? .lightContent : .darkContent }; call.resolve()
    }
    private func mic() -> String { switch AVAudioSession.sharedInstance().recordPermission { case .granted: return "granted"; case .denied: return "denied"; default: return "prompt" } }
    @objc func micState(_ call: CAPPluginCall) { call.resolve(["mic": mic()]) }
    @objc func requestMic(_ call: CAPPluginCall) { AVAudioSession.sharedInstance().requestRecordPermission { _ in call.resolve(["mic": self.mic()]) } }
    @objc func setMoveReminder(_ call: CAPPluginCall) { call.resolve() }
    @objc func clearChat(_ call: CAPPluginCall) { call.resolve() }
    @objc func shareTo(_ call: CAPPluginCall) { call.reject("no_app") }

    /// Water and the daily walk, every day at their time. Items with "min" look at yesterday's steps first, which only Android can do while the app is closed: left out.
    @objc func setHealthAlarms(_ call: CAPPluginCall) {
        let items = (call.getArray("items") ?? []).compactMap { $0 as? [String: Any] }, c = UNUserNotificationCenter.current()
        c.getPendingNotificationRequests { L in
            c.removePendingNotificationRequests(withIdentifiers: L.map { $0.identifier }.filter { $0.hasPrefix("health-") || $0 == "101" || (Int($0).map { (210...217).contains($0) } ?? false) })
            for i in items where i["min"] == nil {
                guard let id = i["id"] as? Int, let h = i["hour"] as? Int, let m = i["minute"] as? Int else { continue }
                let n = UNMutableNotificationContent(); n.title = i["title"] as? String ?? "Breath"; n.body = i["body"] as? String ?? ""; n.sound = .default
                c.add(UNNotificationRequest(identifier: "\(id)", content: n, trigger: UNCalendarNotificationTrigger(dateMatching: DateComponents(hour: h, minute: m), repeats: true)))
            }
            call.resolve()
        }
    }
    /// "Ring again in ..." from the page of a tapped reminder: one more, once. The number is 1000 + the id, so the daily one stays.
    @objc func snoozeReminder(_ call: CAPPluginCall) {
        guard let id = call.getInt("id"), let mins = call.getInt("mins"), mins > 0 else { call.resolve(); return }
        let n = UNMutableNotificationContent(); n.title = call.getString("title") ?? "Breath"; n.body = call.getString("body") ?? ""; n.sound = .default
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: "\(1000 + id)", content: n, trigger: UNTimeIntervalNotificationTrigger(timeInterval: Double(mins) * 60, repeats: false)))
        call.resolve()
    }
    /// Only a picture or a film (1.0.42) inside Breath's own cache folder.
    private func cached(_ call: CAPPluginCall) -> URL? {
        guard let u = URL(string: call.getString("uri") ?? ""), u.isFileURL, let dir = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first, u.resolvingSymlinksInPath().path.hasPrefix(dir.resolvingSymlinksInPath().path + "/") else { return nil }
        return FileManager.default.fileExists(atPath: u.path) ? u : nil
    }
    private func picture(_ call: CAPPluginCall) -> UIImage? { cached(call).flatMap { UIImage(contentsOfFile: $0.path) } }
    @objc func copyImage(_ call: CAPPluginCall) { guard let p = picture(call) else { call.reject("copy_failed"); return }; UIPasteboard.general.image = p; call.resolve() }
    @objc func saveImage(_ call: CAPPluginCall) {
        let film = (call.getString("mime") ?? "").hasPrefix("video/"), p = film ? nil : picture(call), v = film ? cached(call) : nil
        guard p != nil || v != nil else { call.reject("save_failed"); return }
        PHPhotoLibrary.requestAuthorization(for: .addOnly) { s in
            guard s == .authorized || s == .limited else { call.reject("save_failed"); return }
            PHPhotoLibrary.shared().performChanges({ if let v = v { PHAssetChangeRequest.creationRequestForAssetFromVideo(atFileURL: v) } else if let p = p { PHAssetChangeRequest.creationRequestForAsset(from: p) } }) { ok, _ in ok ? call.resolve() : call.reject("save_failed") }
        }
    }
    @objc func openWeb(_ call: CAPPluginCall) {
        guard let u = URL(string: call.getString("url") ?? ""), u.scheme == "https", ["decelio.com", "www.decelio.com"].contains(u.host ?? "") else { call.reject("other_site"); return }
        DispatchQueue.main.async { self.bridge?.viewController?.present(SFSafariViewController(url: u), animated: true); call.resolve() }
    }
    @objc func openSettings(_ call: CAPPluginCall) { DispatchQueue.main.async { if let u = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(u) }; call.resolve() } }
}
