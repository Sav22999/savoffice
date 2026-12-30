import UIKit

/// "Continue with SavAccount" through the SavAccount app, when it is installed: one is signed in there once, for all the
/// apps. Without it nothing changes, and its page opens in here. The other half, with the reasons of every check, is in the
/// repository of SavAccount (native/README.md).
@MainActor final class SavAccount {
    static let shared = SavAccount()
    private static let app = "com.saverio.savaccount"

    /// Where the answer goes: the page that asked, or, if iOS closed this app meanwhile, a new one with the same cookies.
    struct Answer { let url: URL, app: String, signing: Bool, page: PageController? }

    private weak var page: PageController?
    /// The request without an answer yet, kept also if iOS closes the app meanwhile: only its own answer is taken, once, within ten minutes.
    private var asked: [String: String]? {
        get { UserDefaults.standard.dictionary(forKey: "savaccount") as? [String: String] }
        set { UserDefaults.standard.set(newValue, forKey: "savaccount") }
    }
    /// The app gave no answer: until then who tries again finds the page in here, as without the app.
    private var inside = Date.distantPast

    /// It is on this device: its page, when it is open in here, shows the button that opens the app (assets/auth.js there).
    static var installed: Bool {
        #if targetEnvironment(macCatalyst)
        false
        #else
        UIApplication.shared.canOpenURL(URL(string: "\(app)://authorize")!)
        #endif
    }
    static func isPage(_ u: URL?) -> Bool { u?.scheme == "https" && u?.host?.lowercased() == "www.savaccount.eu" }

    /// The request behind that button ("/open-app" and the same query), or nil when `u` is something else.
    static func button(_ u: URL, on page: URL?) -> URL? {
        guard isPage(page), isPage(u), u.path == "/open-app", var c = URLComponents(url: u, resolvingAgainstBaseURL: true) else { return nil }
        c.path = "/authorize"
        return c.url
    }

    /// True when the page of SavAccount was opened in its app and not in here; `otherwise` is called if in the end it could not be.
    /// `now`: the person asked for the app, also right after a time without an answer.
    func takes(_ u: URL, from page: PageController, app: String, signing: Bool, now: Bool = false, otherwise: @escaping () -> Void) -> Bool {
        #if targetEnvironment(macCatalyst)
        return false
        #else
        guard Self.isPage(u), u.path == "/authorize", let c = URLComponents(url: u, resolvingAgainstBaseURL: true), let query = c.percentEncodedQuery,
              let redirect = Self.value("redirect_uri", c), let back = URL(string: redirect), PageController.onSite(back), let state = Self.value("state", c), !state.isEmpty, let me = Bundle.main.bundleIdentifier,
              let ask = URL(string: "\(Self.app)://authorize?\(query)&back=\(me)"), UIApplication.shared.canOpenURL(ask) else { return false }
        if asked != nil, !old { (asked, inside) = (nil, .now + 120) }
        if Date.now < inside, !now { return false }
        asked = ["redirect": redirect, "state": state, "at": String(Date.now.timeIntervalSince1970), "app": app, "signing": signing ? "1" : "0"]
        self.page = page
        UIApplication.shared.open(ask) { [weak self] done in
            guard !done, let self else { return }
            (asked, inside) = (nil, .now + 120)
            otherwise()
        }
        return true
        #endif
    }

    /// What the SavAccount app sent back, or nil when there is nothing to do.
    func answer(_ contexts: Set<UIOpenURLContext>) -> Answer? {
        // the sender is the one that iOS names: anybody can open an address of this app, and only the apps of one developer have a name
        guard let c = contexts.first(where: { $0.url.host == "savaccount" && $0.url.scheme == Bundle.main.bundleIdentifier?.lowercased() }), c.options.sourceApplication == Self.app,
              let asked, !old, let parts = URLComponents(url: c.url, resolvingAgainstBaseURL: false) else { return nil }
        self.asked = nil
        guard let text = Self.value("url", parts) else { // cancelled there
            inside = .now + 120
            page?.notSignedIn()
            return nil
        }
        guard let u = URL(string: text), PageController.onSite(u), let redirect = asked["redirect"], text.hasPrefix(redirect + (redirect.contains("?") ? "&" : "?")),
              let a = URLComponents(url: u, resolvingAgainstBaseURL: true), Self.value("state", a) == asked["state"], let app = asked["app"] else { return nil }
        return Answer(url: u, app: app, signing: asked["signing"] == "1", page: page)
    }

    /// Opened again without an answer: the page is still where it was.
    func unanswered() { page?.stay() }

    private var old: Bool { abs(Date.now.timeIntervalSince1970 - (Double(asked?["at"] ?? "") ?? 0)) > 600 }

    private static func value(_ name: String, _ c: URLComponents) -> String? {
        let found = c.queryItems?.filter { $0.name == name } ?? []
        return found.count == 1 ? found[0].value : nil
    }
}
