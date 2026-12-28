import SafariServices
import SwiftUI
import UIKit
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        Incoming.sweep()
        PageController.sweep()
        return true
    }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private let shell = Shell()

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let w = UIWindow(windowScene: scene)
        w.rootViewController = shell
        w.tintColor = UIColor(named: "AccentColor")
        w.makeKeyAndVisible()
        window = w
        if let item = options.shortcutItem { shell.open(item.type) }
        open(options.urlContexts)
    }

    func scene(_ scene: UIScene, openURLContexts contexts: Set<UIOpenURLContext>) { open(contexts) }

    func windowScene(_ scene: UIWindowScene, performActionFor item: UIApplicationShortcutItem, completionHandler: @escaping (Bool) -> Void) { completionHandler(shell.open(item.type)) }

    private func open(_ contexts: Set<UIOpenURLContext>) {
        for url in contexts.map(\.url) {
            if url.isFileURL { shell.receive(url) } else if url.scheme == "com.saverio.savoffice", let slug = url.host { shell.open(slug) } // com.saverio.savoffice://savnotes
        }
    }
}

/// The grid of the apps and, over it, the page of the one in use. The last apps stay open, where they were left.
final class Shell: UINavigationController, UIGestureRecognizerDelegate {
    private var pages: [PageController] = [] // the last used at the end
    private static let kept = 5

    override func viewDidLoad() {
        super.viewDidLoad()
        setNavigationBarHidden(true, animated: false)
        let home = UIHostingController(rootView: HomeView(open: { [weak self] in self?.open($0.id) }, help: { [weak self] in self?.browse(URL(string: Suite.origin + "/help/")!) }))
        viewControllers = [home]
        NotificationCenter.default.addObserver(forName: Session.changed, object: nil, queue: .main) { [weak self] note in
            MainActor.assumeIsolated { self?.pages.forEach { $0.sessionChanged(in: note.object as? WKHTTPCookieStore); $0.tellVault() } }
        }
        // the bar is hidden: without a delegate the swipe from the edge would not go back
        interactivePopGestureRecognizer?.delegate = self
        // the one from anywhere on the screen would take the strokes of a drawing
        if #available(iOS 26.0, *) { interactiveContentPopGestureRecognizer?.isEnabled = false }
    }

    func gestureRecognizerShouldBegin(_ g: UIGestureRecognizer) -> Bool {
        // inside an app the swipe goes back in its pages first
        guard let page = topViewController as? PageController else { return false }
        return !page.canGoBack
    }

    /// Before the gestures of the web view, which cover the whole screen.
    func gestureRecognizer(_ g: UIGestureRecognizer, shouldBeRequiredToFailBy other: UIGestureRecognizer) -> Bool { true }

    override var childForStatusBarStyle: UIViewController? { topViewController }

    @discardableResult
    func open(_ slug: String, url: URL? = nil, file: Incoming? = nil) -> Bool {
        guard let app = Suite.app(slug) else { return false }
        let page: PageController
        if let i = pages.firstIndex(where: { $0.app.id == slug }) {
            page = pages.remove(at: i)
            if let file { page.receive(file) }
            if let url { page.load(url) }
        } else {
            page = PageController(app: app, shell: self)
            if let file { page.receive(file) }
            page.load(url ?? URL(string: "\(Suite.origin)/\(slug)/")!)
        }
        pages.append(page)
        if pages.count > Self.kept, let i = pages.firstIndex(where: { $0 !== page && !$0.uploading }) { pages.remove(at: i) }
        if topViewController !== page {
            if topViewController is PageController { setViewControllers([viewControllers[0], page], animated: false) } else { pushViewController(page, animated: true) }
        }
        remember(app)
        return true
    }

    func home() { popToRootViewController(animated: true) }

    /// The Vault changed in one app: the others know it.
    func vaultChanged() { pages.forEach { $0.tellVault() } }

    func uploadsChanged() { UIApplication.shared.isIdleTimerDisabled = pages.contains { $0.uploading } }

    /// The last apps used, when the icon of SavOffice is held.
    private func remember(_ app: SuiteApp) {
        let last = ([app.id] + (UserDefaults.standard.stringArray(forKey: "last") ?? []).filter { $0 != app.id }).prefix(4)
        UserDefaults.standard.set(Array(last), forKey: "last")
        UIApplication.shared.shortcutItems = last.compactMap(Suite.app).map {
            UIApplicationShortcutItem(type: $0.id, localizedTitle: $0.name, localizedSubtitle: $0.short, icon: UIApplicationShortcutIcon(systemImageName: "square.grid.2x2"))
        }
    }

    /// A file opened with SavOffice: in its app, or in the one the person chooses.
    func receive(_ url: URL) {
        guard let file = Incoming(copying: url), !file.apps.isEmpty else { return say(String(localized: "This file could not be opened")) }
        if file.apps.count == 1 { open(file.apps[0].id, file: file); return }
        let ask = UIAlertController(title: file.name, message: String(localized: "Open with"), preferredStyle: .alert)
        for app in file.apps { ask.addAction(UIAlertAction(title: app.name, style: .default) { [weak self] _ in self?.open(app.id, file: file) }) }
        ask.addAction(UIAlertAction(title: String(localized: "Cancel"), style: .cancel))
        top.present(ask, animated: true)
    }

    /// A page outside the apps: over SavOffice, with the browser of the system.
    func browse(_ url: URL) {
        if url.scheme == "https" || url.scheme == "http" { top.present(SFSafariViewController(url: url), animated: true) } else { UIApplication.shared.open(url) }
    }

    func say(_ message: String) {
        let a = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default))
        top.present(a, animated: true)
    }

    /// The screen in front, where a window can be shown.
    var top: UIViewController {
        var c: UIViewController = self
        while let next = c.presentedViewController, !next.isBeingDismissed { c = next }
        return c
    }
}
