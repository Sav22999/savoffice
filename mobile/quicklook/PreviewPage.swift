import OSLog
import WebKit
#if canImport(UIKit)
import UIKit
#else
import AppKit
#endif

/// The page that draws the files of SavOffice (page.js), in a web view of its own: the page and the modules of the apps come
/// from the folder `quicklook` of the app (build.mjs), the file from where the system keeps it. Nothing else can be asked
/// for: no network, no other file.
@MainActor
final class PreviewPage: NSObject, WKNavigationDelegate {
    struct Said { let id: String, ok: Bool, height: CGFloat }
    static let log = Logger(subsystem: "com.saverio.savoffice", category: "quicklook")
    private static let scheme = "savoffice-preview"
    private static let italian = Locale.preferredLanguages.first?.hasPrefix("it") == true

    let web: WKWebView
    /// The files the page may ask for: "" is that of a preview.
    var files: [String: Data] = [:]
    /// What the page says when it has drawn; nil when it is gone.
    var said: ((Said?) -> Void)?
    private(set) var ready = false
    private var whenReady: [CheckedContinuation<Bool, Never>] = []
    private let root: URL, same: [String: String]

    /// The folder in the app that holds the extension: SavOffice.app/quicklook, or Contents/Resources/quicklook on a Mac (which
    /// an extension may read only when the app is in /Applications: elsewhere there is no preview, and the icon stays).
    private static var folder: URL? {
        let app = Bundle.main.bundleURL.deletingLastPathComponent().deletingLastPathComponent()
        return [app.appendingPathComponent("quicklook"), app.appendingPathComponent("Resources/quicklook")]
            .first { (try? Data(contentsOf: $0.appendingPathComponent("same.json"))) != nil }
    }
    static func read(_ file: URL) throws -> Data {
        let mine = file.startAccessingSecurityScopedResource()
        defer { if mine { file.stopAccessingSecurityScopedResource() } }
        return try Data(contentsOf: file)
    }

    /// A preview of the file `name` (its bytes in files[""]), or without a name the page of the small pictures.
    init(name: String?, size: CGSize) throws {
        guard let folder = Self.folder else { throw CocoaError(.fileNoSuchFile) }
        root = folder
        same = (try? JSONDecoder().decode([String: String].self, from: Data(contentsOf: folder.appendingPathComponent("same.json")))) ?? [:]
        let conf = WKWebViewConfiguration(), asked = Asked(), says = Says()
        conf.websiteDataStore = .nonPersistent()
        // the page is drawn before it is in a window (and never is, for a small picture): it is not put to sleep
        if #available(iOS 17.0, macOS 14.0, *) { conf.preferences.inactiveSchedulingPolicy = .none }
        conf.preferences.isFraudulentWebsiteWarningEnabled = false // no site is ever opened: nothing to look up
        conf.setURLSchemeHandler(asked, forURLScheme: Self.scheme)
        conf.userContentController.add(says, name: "drawn")
        web = WKWebView(frame: CGRect(origin: .zero, size: size), configuration: conf)
        super.init()
        asked.page = self
        says.page = self
        web.navigationDelegate = self
        var page = URLComponents()
        page.scheme = Self.scheme
        page.host = "app"
        page.path = name == nil ? "/quicklook/thumb.html" : "/quicklook/page.html"
        page.queryItems = [URLQueryItem(name: "lang", value: Self.italian ? "it" : "en"), name.map { URLQueryItem(name: "name", value: $0) } ?? URLQueryItem(name: "thumb", value: "1")]
        web.load(URLRequest(url: page.url!))
    }

    /// Waits for the page of the small pictures; false when it could not be opened.
    func open() async -> Bool {
        if ready { return true }
        DispatchQueue.main.asyncAfter(deadline: .now() + 60) { [weak self] in if let self, !self.ready { self.gone("too slow") } }
        return await withCheckedContinuation { whenReady.append($0) }
    }

    private func gone(_ why: String) {
        Self.log.error("the page is gone: \(why, privacy: .public)")
        ready = false
        whenReady.forEach { $0.resume(returning: false) }
        whenReady = []
        said?(nil)
    }

    // MARK: what the page asks for, and says

    fileprivate func answer(_ task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        let path = String(url.path.dropFirst())
        if path == "quicklook/file" {
            let id = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first { $0.name == "id" }?.value ?? ""
            return answer(task, url, files[id] ?? Data(), "application/octet-stream", files[id] == nil ? 404 : 200)
        }
        let file = root.appendingPathComponent(same[path] ?? path)
        guard url.host == "app", !path.split(separator: "/").contains(".."), let body = try? Data(contentsOf: file) else {
            Self.log.notice("not in the app: \(path, privacy: .public)")
            if path.hasSuffix(".html") { DispatchQueue.main.async { [weak self] in self?.gone("its page is missing") } }
            return answer(task, url, Data(), "text/plain", 404)
        }
        let types = ["html": "text/html", "js": "text/javascript", "mjs": "text/javascript", "css": "text/css", "svg": "image/svg+xml", "json": "application/json", "woff2": "font/woff2", "ttf": "font/ttf", "png": "image/png"]
        answer(task, url, body, types[file.pathExtension] ?? "application/octet-stream", 200)
    }
    private func answer(_ task: WKURLSchemeTask, _ url: URL, _ body: Data, _ type: String, _ status: Int) {
        task.didReceive(HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": type, "Content-Length": String(body.count)])!)
        task.didReceive(body)
        task.didFinish()
    }

    fileprivate func heard(_ body: Any) {
        guard let m = body as? [String: Any] else { return }
        if let why = m["why"] as? String { Self.log.error("not drawn: \(why, privacy: .public)") }
        if m["ready"] != nil {
            ready = true
            whenReady.forEach { $0.resume(returning: true) }
            whenReady = []
        } else {
            if files[""] != nil { Self.log.info("preview drawn: \(m["ok"] as? Bool ?? false), \(m["height"] as? Int ?? 0) points high") }
            said?(Said(id: m["id"] as? String ?? "", ok: m["ok"] as? Bool ?? false, height: m["height"] as? CGFloat ?? 0))
        }
    }

    // MARK: the page goes nowhere else

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = action.request.url, url.scheme == Self.scheme else { return .cancel }
        return url.path == "/quicklook/page.html" || url.path == "/quicklook/thumb.html" ? .allow : .cancel
    }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { gone(error.localizedDescription) }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { gone(error.localizedDescription) }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { gone("stopped by the system") }
}

// The web view keeps its handlers: these do not keep the page.
@MainActor private final class Asked: NSObject, WKURLSchemeHandler {
    weak var page: PreviewPage?
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        if let page { page.answer(task) } else { task.didFailWithError(URLError(.cancelled)) }
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {} // answered at once: never waiting
}
@MainActor private final class Says: NSObject, WKScriptMessageHandler {
    weak var page: PreviewPage?
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) { page?.heard(message.body) }
}
