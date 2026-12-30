import AVFoundation
import SafariServices
import SwiftUI
import UIKit
import WebKit
import WidgetKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        Incoming.sweep()
        PageController.sweep()
        // with UIBackgroundModes: what is playing goes on with the screen off or the silent switch on
        if Bundle.main.object(forInfoDictionaryKey: "UIBackgroundModes") != nil { try? AVAudioSession.sharedInstance().setCategory(.playback) }
        return true
    }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private let shell = Shell()
    private var answered = false

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let w = UIWindow(windowScene: scene)
        w.rootViewController = shell
        w.tintColor = UIColor(named: "AccentColor")
        w.makeKeyAndVisible()
        window = w
        Session.shared.begin()
        if let item = options.shortcutItem { shell.open(item.type) }
        open(options.urlContexts)
    }

    /// What was done in the app shows in the widgets once it is left.
    func sceneDidEnterBackground(_ scene: UIScene) {
        answered = false
        WidgetCenter.shared.reloadAllTimelines()
    }

    /// Back from the SavAccount app, whose answer comes about now, if it comes.
    func sceneDidBecomeActive(_ scene: UIScene) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [self] in
            if !answered { SavAccount.shared.unanswered() }
        }
    }

    func scene(_ scene: UIScene, openURLContexts contexts: Set<UIOpenURLContext>) { open(contexts) }

    func windowScene(_ scene: UIWindowScene, performActionFor item: UIApplicationShortcutItem, completionHandler: @escaping (Bool) -> Void) { completionHandler(shell.open(item.type)) }

    private func open(_ contexts: Set<UIOpenURLContext>) {
        if let answer = SavAccount.shared.answer(contexts) {
            answered = true
            return shell.signIn(with: answer)
        }
        for url in contexts.map(\.url) {
            if url.isFileURL { shell.receive(url) } else if let place = Place.read(url) { shell.open(place.slug, url: place.page) } // com.saverio.savoffice://savnotes
        }
    }
}

/// The grid of the apps and, over it, the page of the one in use. The last apps stay open, where they were left. In an app of
/// its own (Suite.alone) there is no grid, only its page, and the other apps open where they are.
final class Shell: UINavigationController, UIGestureRecognizerDelegate {
    private var pages: [PageController] = [] // the last used at the end
    private static let kept = 5

    override func viewDidLoad() {
        super.viewDidLoad()
        setNavigationBarHidden(true, animated: false)
        let home = UIHostingController(rootView: HomeView(open: { [weak self] in self?.open($0.id) }, help: { [weak self] in self?.browse(URL(string: Suite.origin + "/help/")!) }, signIn: { [weak self] in self?.signIn($0) }, account: { [weak self] in self?.account($0) }))
        viewControllers = [home]
        if let app = Suite.alone { open(app.id) }
        NotificationCenter.default.addObserver(forName: Session.changed, object: nil, queue: .main) { [weak self] note in
            MainActor.assumeIsolated {
                self?.pages.forEach { $0.sessionChanged(in: note.object as? WKHTTPCookieStore); $0.tellVault() }
                if !Session.shared.token.isEmpty { self?.signedIn() }
                WidgetCenter.shared.reloadAllTimelines()
            }
        }
        // the bar is hidden: without a delegate the swipe from the edge would not go back
        interactivePopGestureRecognizer?.delegate = self
        // the one from anywhere on the screen would take the strokes of a drawing
        if #available(iOS 26.0, *) { interactiveContentPopGestureRecognizer?.isEnabled = false }
    }

    func gestureRecognizerShouldBegin(_ g: UIGestureRecognizer) -> Bool {
        // inside an app the swipe goes back in its pages first
        guard viewControllers.count > 1, let page = topViewController as? PageController else { return false }
        return !page.canGoBack
    }

    /// Before the gestures of the web view, which cover the whole screen.
    func gestureRecognizer(_ g: UIGestureRecognizer, shouldBeRequiredToFailBy other: UIGestureRecognizer) -> Bool { true }

    override var childForStatusBarStyle: UIViewController? { topViewController }

    @discardableResult
    func open(_ slug: String, url: URL? = nil, file: Incoming? = nil) -> Bool {
        guard let app = Suite.app(slug) else { return false }
        if let mine = Suite.alone { if mine != app { elsewhere(app, url); return true } }
        else if file == nil, let there = Place.own(slug, url), UIApplication.shared.canOpenURL(there) {
            // the app of its own, when it is on this device; a file stays here: it was given to SavOffice
            UIApplication.shared.open(there) { [weak self] done in if !done { self?.show(app, url) } }
            remember(app)
            return true
        }
        show(app, url, file)
        return true
    }

    /// The page of an app, here.
    private func show(_ app: SuiteApp, _ url: URL?, _ file: Incoming? = nil, returning: Bool = false) {
        let slug = app.id, page: PageController
        if let i = pages.firstIndex(where: { $0.app.id == slug }) {
            page = pages.remove(at: i)
            if let file { page.receive(file) }
            if let url { returning ? page.finish(url) : page.load(url) }
        } else {
            page = PageController(app: app, shell: self)
            if let file { page.receive(file) }
            let first = url ?? URL(string: "\(Suite.origin)/\(slug)/")!
            returning ? page.finish(first) : page.load(first)
        }
        pages.append(page)
        if pages.count > Self.kept, let i = pages.firstIndex(where: { $0 !== page && !$0.uploading }) { pages.remove(at: i) }
        if topViewController !== page {
            if Suite.alone != nil { setViewControllers([page], animated: false) }
            else if topViewController is PageController { setViewControllers([viewControllers[0], page], animated: false) } else { pushViewController(page, animated: true) }
        }
        remember(app)
    }

    /// Signing in from the grid.
    private func signIn(_ how: SignIn) { top.present(SignInController(how, shell: self), animated: true) }

    /// The SavAccount app answered.
    func signIn(with answer: SavAccount.Answer) {
        if let page = answer.page { page.finish(answer.url) }
        else if answer.signing { top.present(SignInController(.email, shell: self, at: answer.url), animated: true) }
        else if let app = Suite.app(answer.app) { show(app, answer.url, returning: true) }
    }

    /// Done in the window over the grid: it goes, and the page of SavDrive that was open here, which shared its store, starts anew.
    private func signedIn() {
        guard let window = presentedViewController as? SignInController else { return }
        pages.removeAll { $0.app.id == SignInController.slug }
        window.dismiss(animated: true)
    }

    /// The pages of the account: its settings in SavOffice, or SavAccount.
    private func account(_ place: AccountPlace) {
        switch place {
        case .settings: show(Suite.app("savdrive")!, URL(string: Suite.origin + "/savdrive/#/settings/account")!)
        case .savaccount: browse(URL(string: "https://www.savaccount.eu/account")!)
        }
    }

    /// The grid. An app of its own has none: SavOffice, if it is on this device, or the site.
    func home() {
        if let window = presentedViewController as? SignInController { window.dismiss(animated: true); return }
        guard Suite.alone != nil else { popToRootViewController(animated: true); return }
        UIApplication.shared.open(URL(string: "com.saverio.savoffice:")!) { [weak self] done in if !done { self?.browse(URL(string: Suite.origin + "/")!) } }
    }

    /// Another app of the suite, from an app of its own: its own app or SavOffice if they are on this device, or the browser.
    private func elsewhere(_ app: SuiteApp, _ page: URL?) {
        if let there = Shell.installed(app.id) { UIApplication.shared.open(there) } else { browse(page ?? URL(string: "\(Suite.origin)/\(app.id)/")!) }
    }

    private static func installed(_ slug: String) -> URL? {
        let own = Suite.single.contains(slug) ? URL(string: "com.saverio.\(slug)://\(slug)") : nil
        return [own, URL(string: "com.saverio.savoffice://\(slug)")].compactMap { $0 }.first { UIApplication.shared.canOpenURL($0) }
    }

    /// The apps that open as apps here, for the SavOffice button of the pages: all of them in SavOffice.
    static var here: [String] { Suite.alone.map { mine in Suite.apps.map(\.id).filter { $0 == mine.id || installed($0) != nil } } ?? Suite.apps.map(\.id) }

    /// The Vault changed in one app: the others know it.
    func vaultChanged() { pages.forEach { $0.tellVault() } }

    func uploadsChanged() { UIApplication.shared.isIdleTimerDisabled = pages.contains { $0.uploading } }

    /// The last apps used, when the icon of SavOffice is held.
    private func remember(_ app: SuiteApp) {
        guard Suite.alone == nil else { return }
        let last = ([app.id] + (UserDefaults.standard.stringArray(forKey: "last") ?? []).filter { $0 != app.id }).prefix(16)
        UserDefaults.standard.set(Array(last), forKey: "last")
        if Keep.write({ $0.last = Array(last) }) { WidgetCenter.shared.reloadAllTimelines() }
        UIApplication.shared.shortcutItems = last.prefix(4).compactMap(Suite.app).map {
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
