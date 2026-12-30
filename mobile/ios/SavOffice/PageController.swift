import CommonCrypto
import UIKit
import WebKit

/// The page of an app, https://www.savoffice.eu/<app>/, with what a web page alone does not have on iOS (savoffice-ios.js).
/// The apps share the sign-in (Session), not their data.
final class PageController: UIViewController {
    let app: SuiteApp
    private weak var shell: Shell?
    private(set) var uploading = false
    private var web: WKWebView!
    private var cover: UIView?
    private var watching: NSKeyValueObservation?
    private var files: [Incoming] = [] // given to the page, or waiting for it
    private var waiting: [Incoming] = []
    private var saved: [ObjectIdentifier: URL] = [:]
    private var popup: Popup?
    private var lost: URL?
    private var light: Bool?
    private var seen: String? // the session of the page now open
    private let signing: SignIn? // the page of the sign-in, over the first screen (SignInController)
    private var starting = false // on the way to SavAccount
    /// From the way to the SavAccount app until the page it sends back is ready: the sign-in left behind would look as if nothing had happened.
    private var returning = false

    private static let bridge: String = {
        guard let url = Bundle.main.url(forResource: "savoffice-ios", withExtension: "js"), let s = try? String(contentsOf: url, encoding: .utf8) else { fatalError("savoffice-ios.js") }
        return s
    }()
    private static var downloads: URL { FileManager.default.temporaryDirectory.appendingPathComponent("downloads") }
    static func sweep() { try? FileManager.default.removeItem(at: downloads) }

    init(app: SuiteApp, shell: Shell, signing: SignIn? = nil) {
        self.app = app
        self.shell = shell
        self.signing = signing
        starting = signing == .savaccount
        super.init(nibName: nil, bundle: nil)
        let c = WKWebViewConfiguration()
        c.websiteDataStore = Session.shared.store(app.id)
        c.limitsNavigationsToAppBoundDomains = true // with WKAppBoundDomains in Info.plist: the pages work offline
        c.allowsInlineMediaPlayback = true
        c.applicationNameForUserAgent = "SavOffice/\(Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "0")"
        c.userContentController.addScriptMessageHandler(Door(self), contentWorld: .page, name: "savoffice")
        web = WKWebView(frame: .zero, configuration: c)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.isOpaque = false
        web.backgroundColor = .clear
        // no veil of the system over the top of the page: its header has its own
        if #available(iOS 26.0, *) { web.scrollView.topEdgeEffect.isHidden = true }
        #if DEBUG
        web.isInspectable = true
        #endif
        script()
    }
    required init?(coder: NSCoder) { fatalError() }

    var canGoBack: Bool { web.canGoBack }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = ground
        web.frame = view.bounds
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(web)
        if returning { waitForSignIn() } else if web.isLoading || web.url == nil { showCover(Loading(app, icon: signing == nil)) }
        // the swipe from the edge goes back in the page, and from its first screen to the grid (Shell)
        watching = web.observe(\.canGoBack, options: .initial) { w, _ in MainActor.assumeIsolated { w.allowsBackForwardNavigationGestures = w.canGoBack } }
    }

    private var ground: UIColor {
        UIColor { [background = app.background] in $0.userInterfaceStyle == .dark ? UIColor(named: "HomeBackground")!.resolvedColor(with: $0) : UIColor(hex: background) }
    }

    /// The colour of the page (its theme is chosen in the page): behind it, and with a clock that can be read on it.
    private func dress(_ c: [Double]) {
        guard c.count == 3 else { return }
        view.backgroundColor = UIColor(red: c[0] / 255, green: c[1] / 255, blue: c[2] / 255, alpha: 1)
        light = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2] < 128
        setNeedsStatusBarAppearanceUpdate()
    }

    override var preferredStatusBarStyle: UIStatusBarStyle { cover != nil && !returning ? .default : light.map { $0 ? .lightContent : .darkContent } ?? .default }

    func load(_ url: URL) {
        lost = nil
        Task {
            await Session.shared.join(app.id)
            seen = Session.shared.token
            web.load(URLRequest(url: url))
        }
    }

    /// Signed in or out in another app meanwhile: the same here.
    override func viewWillAppear(_ animated: Bool) {
        super.viewWillAppear(animated)
        if let seen, seen != Session.shared.token, !uploading {
            self.seen = Session.shared.token
            web.reload()
        }
    }

    // MARK: what the page gets

    private func script() {
        let suite = Self.json(Shell.here), content = web.configuration.userContentController
        content.removeAllUserScripts()
        content.addUserScript(WKUserScript(source: "{ const SUITE = \(suite), VAULT = \(vault);\n\(Self.bridge)\n}", injectionTime: .atDocumentStart, forMainFrameOnly: true, in: .page))
        if signing != nil { content.addUserScript(WKUserScript(source: "{\n\(SignInController.script)\n}", injectionTime: .atDocumentStart, forMainFrameOnly: true, in: .page)) }
    }

    /// Straight to SavAccount, for who asked for it; if it does not answer, the page of the sign-in has its button.
    private func startSavAccount() {
        starting = false
        Task {
            let found = try? await web.callAsyncJavaScript(SignInController.start, arguments: ["lang": Suite.italian ? "it" : "en"], contentWorld: .page) as? String
            if let u = found.flatMap(URL.init(string:)), Self.signIn(u) { web.load(URLRequest(url: u)) } else { showCover(nil) }
        }
    }

    private var vault: String { Self.json(["can": Vault.can, "id": Vault.id] as [String: Any]) }

    func tellVault() {
        script()
        web.evaluateJavaScript("window.__savofficeIos?.vault(\(vault)); 0")
    }

    func receive(_ file: Incoming) {
        waiting.append(file)
        web.evaluateJavaScript("window.__savofficeIos?.files(); 0")
    }

    private static func json(_ v: Any) -> String { String(data: (try? JSONSerialization.data(withJSONObject: v)) ?? Data("null".utf8), encoding: .utf8)! }

    // MARK: where a link goes

    static func onSite(_ u: URL) -> Bool { u.scheme == "https" && u.host?.lowercased() == Suite.host }

    /// The app a page belongs to: anything under /<app>/.
    private static func owner(_ u: URL) -> String? {
        guard onSite(u) else { return nil }
        return u.pathComponents.dropFirst().first.flatMap(Suite.app)?.id
    }

    /// The first page of an app ("/savtasks/"), not its API or a file.
    private static func start(_ u: URL) -> String? {
        guard let s = owner(u), ["/\(s)", "/\(s)/", "/\(s)/index.html", "/\(s)/index.php"].contains(u.path) else { return nil }
        return s
    }

    /// Signing in happens here: SavAccount, and the pages of the suite on the way.
    private static func signIn(_ u: URL) -> Bool {
        guard u.scheme == "https", let h = u.host?.lowercased() else { return false }
        if h == "savaccount.eu" || h.hasSuffix(".savaccount.eu") { return true }
        return onSite(u) && (u.path.hasPrefix("/signin") || u.path.hasPrefix("/identity/") || u.path == "/api" || u.path == "/api/")
    }

    /// True when the link was taken by SavOffice: another app, or a page outside.
    private func route(_ u: URL) -> Bool {
        if let other = Self.start(u), other != app.id { shell?.open(other, url: u); return true }
        if let asked = SavAccount.button(u, on: web.backForwardList.currentItem?.url) {
            let inHere = { [weak self] in self?.stay(); _ = self?.web.load(URLRequest(url: asked)) }
            if SavAccount.shared.takes(asked, from: self, app: app.id, signing: signing != nil, now: true, otherwise: inHere) { waitForSignIn() } else { inHere() }
            return true
        }
        // signing in, in the SavAccount app when it is installed; from a page of SavAccount to another one there is nothing to ask
        // (web.url may already be the address that is opening)
        if web.backForwardList.currentItem.map({ Self.onSite($0.url) }) == true, SavAccount.shared.takes(u, from: self, app: app.id, signing: signing != nil, otherwise: { [weak self] in self?.stay(); self?.web.load(URLRequest(url: u)) }) {
            waitForSignIn()
            return true
        }
        if Self.owner(u) != nil || Self.signIn(u) { return false }
        if ["https", "http", "mailto", "tel", "sms", "facetime", "maps"].contains(u.scheme?.lowercased() ?? "") { shell?.browse(u) }
        return true
    }

    /// Cancelled in the SavAccount app: the window of the sign-in says it, as when its page is cancelled in here.
    func notSignedIn() {
        stay()
        if signing != nil, !SavAccount.isPage(web.url) { load(URL(string: "\(Suite.origin)/\(app.id)/?sav=cancelled")!) }
    }

    fileprivate func follow(_ u: URL) { if !route(u) { web.load(URLRequest(url: u)) } }

    // MARK: signing in in the SavAccount app

    private func waitForSignIn() {
        returning = true
        guard isViewLoaded else { return } // viewDidLoad does it
        let c = Loading(app, icon: signing == nil, text: String(localized: "Signing in…"))
        if let light { c.overrideUserInterfaceStyle = light ? .dark : .light } // of the theme of the page
        showCover(c)
    }

    /// Back with the answer.
    func finish(_ u: URL) {
        waitForSignIn()
        load(u)
    }

    /// Back without an answer: cancelled there, or the app was only opened again. The page is still where it was.
    func stay() {
        guard returning else { return }
        returning = false
        showCover(nil)
    }

    /// The page is arriving, and asks who is signed in: the cover goes when it has everything it asked for.
    private func arriving() {
        let settled = """
            (() => {
              if (!window.signingIn) {
                const ask = window.fetch, now = window.signingIn = { asking: 0 };
                window.fetch = function () { now.asking++; return ask.apply(this, arguments).finally(() => now.asking--); };
              }
              return document.readyState === 'complete' && !window.signingIn.asking ? performance.getEntriesByType('resource').length : -1;
            })()
            """
        Task {
            var quiet = 0, seen = -1
            for _ in 0..<100 where returning && quiet < 4 {
                let n = (try? await web.evaluateJavaScript(settled)) as? Int ?? -1
                (quiet, seen) = (n >= 0 && n == seen ? quiet + 1 : 0, n)
                try? await Task.sleep(for: .milliseconds(100))
            }
            stay()
        }
    }

    // MARK: covers

    private func showCover(_ v: UIView?) {
        let old = cover
        cover = v
        if let v {
            v.frame = view.bounds
            v.autoresizingMask = [.flexibleWidth, .flexibleHeight]
            v.backgroundColor = ground
            view.addSubview(v)
            old?.removeFromSuperview()
        } else if let old {
            UIView.animate(withDuration: 0.2, animations: { old.alpha = 0 }) { _ in old.removeFromSuperview() }
        }
        setNeedsStatusBarAppearanceUpdate()
    }

    private func failed(_ error: Error) {
        let e = error as NSError
        // stopped by a new page, by a download or by a link opened elsewhere: nothing went wrong
        if (e.domain == NSURLErrorDomain && e.code == NSURLErrorCancelled) || (e.domain == "WebKitErrorDomain" && e.code == 102) {
            if web.url != nil, !returning { showCover(nil) }
            return
        }
        lost = e.userInfo[NSURLErrorFailingURLErrorKey] as? URL ?? web.url
        var c = UIContentUnavailableConfiguration.empty()
        c.image = UIImage(systemName: "wifi.slash")
        c.text = String(localized: "\(app.name) could not be opened")
        c.secondaryText = String(localized: "Check the connection and try again.")
        c.button = .borderedProminent()
        c.button.title = String(localized: "Try again")
        c.buttonProperties.primaryAction = UIAction { [weak self] _ in self?.again() }
        if Suite.alone == nil, signing == nil {
            c.secondaryButton = .plain()
            c.secondaryButton.title = String(localized: "All the apps")
            c.secondaryButtonProperties.primaryAction = UIAction { [weak self] _ in self?.shell?.home() }
        }
        returning = false
        showCover(UIContentUnavailableView(configuration: c))
    }

    private func again() {
        showCover(Loading(app, icon: signing == nil))
        load(lost ?? URL(string: "\(Suite.origin)/\(app.id)/")!)
    }
}

// MARK: - what the page asks

/// The web view keeps its handler: this one does not keep the page.
private final class Door: NSObject, WKScriptMessageHandlerWithReply {
    private weak var page: PageController?
    init(_ page: PageController) { self.page = page }
    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage, replyHandler: @escaping (Any?, String?) -> Void) {
        guard let page else { return replyHandler(nil, "closed") }
        page.asked(message, replyHandler)
    }
}

extension PageController {
    fileprivate func asked(_ message: WKScriptMessage, _ reply: @escaping (Any?, String?) -> Void) {
        let from = message.frameInfo
        // only the pages of the apps, never a frame inside them
        guard from.isMainFrame, from.securityOrigin.protocol == "https", from.securityOrigin.host == Suite.host, let url = web.url, Self.owner(url) != nil,
              let body = message.body as? [String: Any], let name = body["name"] as? String else { return reply(nil, "refused") }
        let text = { (k: String) in body[k] as? String ?? "" }
        let vaultAnswer = { (a: Vault.Answer) in reply(["status": a.status, "data": a.data], nil) }
        switch name {
        case "open":
            shell?.open(text("slug"))
            reply(true, nil)
        case "home":
            shell?.home()
            reply(true, nil)
        case "signed": // done, or closed in the page
            if signing != nil { shell?.home() }
            reply(true, nil)
        case "uploads":
            uploading = body["on"] as? Bool ?? false
            shell?.uploadsChanged()
            reply(true, nil)
        case "colour":
            dress(body["rgb"] as? [Double] ?? [])
            reply(true, nil)
        case "print":
            printPage(text("title"))
            reply(true, nil)
        case "takeFiles":
            files += waiting
            reply(waiting.map(\.forPage), nil)
            waiting = []
        case "readFile":
            guard let f = files.first(where: { $0.id == text("id") }), let at = body["at"] as? Int, let size = body["size"] as? Int, size <= 8 << 20, let piece = f.piece(at: at, size: size) else { return reply(nil, "The file could not be read") }
            reply(piece, nil)
        case "vaultKeep":
            Task { let a = await Vault.keep(id: text("id"), secret: text("secret"), title: text("title"), cancel: text("cancel")); shell?.vaultChanged(); vaultAnswer(a) }
        case "vaultOpen":
            Task { let a = await Vault.open(id: text("id"), title: text("title"), cancel: text("cancel")); if a.status == "gone" { shell?.vaultChanged() }; vaultAnswer(a) }
        case "vaultForget":
            Vault.forget()
            shell?.vaultChanged()
            reply(true, nil)
        case "rc4":
            guard let list = body["list"] as? [[String]] else { return reply(nil, "refused") }
            Task {
                let out = await Task.detached { list.map { Self.rc4($0) } }.value
                if out.contains(nil) { reply(nil, "The PDF could not be read") } else { reply(out.compactMap { $0 }, nil) }
            }
        default:
            reply(nil, "unknown")
        }
    }

    /// RC4 of the system on [key, bytes] in base 64, for the PDFs with the oldest protections: the pages of the app have no
    /// cipher of their own (savpdfs/assets/crypt.js).
    nonisolated private static func rc4(_ pair: [String]) -> String? {
        guard pair.count == 2, let key = Data(base64Encoded: pair[0]), let data = Data(base64Encoded: pair[1]), (kCCKeySizeMinRC4...kCCKeySizeMaxRC4).contains(key.count) else { return nil }
        var out = Data(count: data.count), done = 0
        let size = data.count
        let status = out.withUnsafeMutableBytes { o in data.withUnsafeBytes { d in key.withUnsafeBytes { k in
            CCCrypt(CCOperation(kCCEncrypt), CCAlgorithm(kCCAlgorithmRC4), 0, k.baseAddress, k.count, nil, d.baseAddress, size, o.baseAddress, size, &done)
        } } }
        return status == kCCSuccess && done == size ? out.base64EncodedString() : nil
    }

    private func printPage(_ title: String) {
        let p = UIPrintInteractionController.shared, info = UIPrintInfo.printInfo()
        info.jobName = title.isEmpty ? app.name : title
        info.outputType = .general
        p.printInfo = info
        p.printFormatter = web.viewPrintFormatter()
        if traitCollection.userInterfaceIdiom == .pad { p.present(from: middle, in: view, animated: true) } else { p.present(animated: true) }
    }

    fileprivate var middle: CGRect { CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1) }
}

// MARK: - pages and downloads

extension PageController: WKNavigationDelegate, WKDownloadDelegate {
    func webView(_ w: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        guard let u = action.request.url else { return decisionHandler(.cancel) }
        if action.shouldPerformDownload { return decisionHandler(.download) }
        guard let frame = action.targetFrame else {
            // a new window: here, or where it belongs. An empty one waits for its address (createWebViewWith)
            if u.absoluteString.isEmpty || u.scheme == "about" { return decisionHandler(.allow) }
            if u.scheme == "blob" { return decisionHandler(.download) }
            follow(u)
            return decisionHandler(.cancel)
        }
        if !frame.isMainFrame || u.scheme == "about" { return decisionHandler(.allow) }
        if u.scheme == "blob" || u.scheme == "data" { return decisionHandler(.cancel) }
        decisionHandler(route(u) ? .cancel : .allow)
    }

    func webView(_ w: WKWebView, decidePolicyFor r: WKNavigationResponse, decisionHandler: @escaping @MainActor (WKNavigationResponsePolicy) -> Void) {
        let kept = (r.response as? HTTPURLResponse)?.value(forHTTPHeaderField: "Content-Disposition")?.lowercased().hasPrefix("attachment") ?? false
        decisionHandler(kept || !r.canShowMIMEType ? .download : .allow)
    }

    func webView(_ w: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
    func webView(_ w: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = self }

    func webView(_ w: WKWebView, didCommit navigation: WKNavigation!) {
        if cover is UIContentUnavailableView { showCover(nil) }
        if returning { arriving() }
        // where the password is asked, when it is not SavOffice
        if signing != nil { navigationItem.title = w.url.flatMap { Self.onSite($0) ? nil : $0.host } }
        if SavAccount.isPage(w.url), SavAccount.installed { w.evaluateJavaScript("document.documentElement.dataset.savaccountInstalled = ''; 0") }
    }
    func webView(_ w: WKWebView, didFinish navigation: WKNavigation!) { if starting { startSavAccount() } else if !returning { showCover(nil) } }
    /// The session changed in the page of `source`, which knows already. Another one in sight opens again now, the others
    /// when they come back (viewWillAppear).
    func sessionChanged(in source: WKHTTPCookieStore?) {
        let here = web.configuration.websiteDataStore.httpCookieStore === source
        guard seen != nil, here || (viewIfLoaded?.window != nil && !uploading) else { return }
        seen = Session.shared.token
        if !here { web.reload() }
    }
    func webView(_ w: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { failed(error) }
    func webView(_ w: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { failed(error) }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.reload() }

    func download(_ d: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename name: String, completionHandler: @escaping @MainActor (URL?) -> Void) {
        let dir = Self.downloads.appendingPathComponent(UUID().uuidString)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let url = dir.appendingPathComponent(name.isEmpty ? "file" : (name as NSString).lastPathComponent)
        saved[ObjectIdentifier(d)] = url
        completionHandler(url)
    }

    /// The file is ready: "Save to Files", or any app that takes it.
    func downloadDidFinish(_ d: WKDownload) {
        guard let url = saved.removeValue(forKey: ObjectIdentifier(d)), let shell else { return }
        let share = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        share.popoverPresentationController?.sourceView = view
        share.popoverPresentationController?.sourceRect = middle
        share.popoverPresentationController?.permittedArrowDirections = []
        share.completionWithItemsHandler = { _, _, _, _ in try? FileManager.default.removeItem(at: url.deletingLastPathComponent()) }
        shell.top.present(share, animated: true)
    }

    func download(_ d: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        saved[ObjectIdentifier(d)] = nil
        shell?.say(String(localized: "The file could not be saved"))
    }
}

// MARK: - windows and permissions

extension PageController: WKUIDelegate {
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        let p = Popup(c) { [weak self] u in
            self?.popup = nil
            self?.follow(u)
        }
        popup = p
        return p.web
    }

    func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor () -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        present(a) { completionHandler() }
    }

    func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor (Bool) -> Void) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: String(localized: "Cancel"), style: .cancel) { _ in completionHandler(false) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        present(a) { completionHandler(false) }
    }

    func webView(_ w: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor (String?) -> Void) {
        let a = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
        a.addTextField { $0.text = defaultText }
        a.addAction(UIAlertAction(title: String(localized: "Cancel"), style: .cancel) { _ in completionHandler(nil) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(a.textFields?.first?.text ?? "") })
        present(a) { completionHandler(nil) }
    }

    /// A page behind the grid cannot ask: it gets the answer "no" (WebKit wants one always).
    private func present(_ a: UIAlertController, otherwise: () -> Void) {
        guard let shell, view.window != nil else { return otherwise() }
        shell.top.present(a, animated: true)
    }

    /// The camera and the microphone, only for the apps that use them; then iOS asks the person.
    func webView(_ w: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping @MainActor (WKPermissionDecision) -> Void) {
        let camera = Suite.camera.contains(app.id), mic = Suite.microphone.contains(app.id)
        let may = type == .camera ? camera : type == .microphone ? mic : camera && mic
        decisionHandler(may && frame.isMainFrame && origin.host == Suite.host ? .grant : .deny)
    }
}

/// A window opened empty by a page (window.open()): never seen, it only gives the address it goes to.
private final class Popup: NSObject, WKNavigationDelegate {
    let web: WKWebView
    private let go: (URL) -> Void
    init(_ c: WKWebViewConfiguration, go: @escaping (URL) -> Void) {
        web = WKWebView(frame: .zero, configuration: c)
        self.go = go
        super.init()
        web.navigationDelegate = self
    }
    func webView(_ w: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        guard let u = action.request.url, u.scheme != "about" else { return decisionHandler(.allow) }
        decisionHandler(.cancel)
        go(u)
    }
}

/// While an app opens: its icon.
private final class Loading: UIView {
    init(_ app: SuiteApp, icon shown: Bool, text: String? = nil) {
        super.init(frame: .zero)
        let icon = UIImageView(image: UIImage(named: app.id)), wheel = UIActivityIndicatorView(style: .medium)
        wheel.startAnimating()
        icon.isHidden = !shown
        let s = UIStackView(arrangedSubviews: [icon, wheel])
        if let text {
            let l = UILabel()
            l.text = text
            l.font = .preferredFont(forTextStyle: .body)
            l.adjustsFontForContentSizeCategory = true
            l.textColor = .secondaryLabel
            s.addArrangedSubview(l)
        }
        s.axis = .vertical
        s.alignment = .center
        s.spacing = 24
        s.translatesAutoresizingMaskIntoConstraints = false
        addSubview(s)
        NSLayoutConstraint.activate([icon.widthAnchor.constraint(equalToConstant: 88), icon.heightAnchor.constraint(equalToConstant: 88), s.centerXAnchor.constraint(equalTo: centerXAnchor), s.centerYAnchor.constraint(equalTo: centerYAnchor)])
        isAccessibilityElement = true
        accessibilityLabel = text ?? app.name
    }
    required init?(coder: NSCoder) { fatalError() }
}

extension UIColor {
    convenience init(hex: UInt32) { self.init(red: CGFloat(hex >> 16 & 255) / 255, green: CGFloat(hex >> 8 & 255) / 255, blue: CGFloat(hex & 255) / 255, alpha: 1) }
}
