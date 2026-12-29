import Foundation

/// A place inside an app, as the widgets open it: com.saverio.<app>://<app of the suite>/<what follows # in its page>.
/// com.saverio.savoffice://savreads/a/12 is https://www.savoffice.eu/savreads/#/a/12
enum Place {
    /// The scheme of this app and of its widgets.
    static let scheme = Bundle.main.object(forInfoDictionaryKey: "SavOfficeScheme") as? String ?? "com.saverio.savoffice"

    static func link(_ slug: String, _ route: String = "") -> URL { URL(string: "\(scheme)://\(slug)/\(route)") ?? URL(string: "\(scheme)://\(slug)")! }

    /// Any app can open a link like these: only the pages that show something are followed, never one that does something
    /// (an invitation accepted, a password set again).
    private static let shown: Set<String> = ["a", "day", "e", "f", "favourites", "feeds", "i", "memory", "person", "queue", "recent", "s", "starred", "t", "together"]

    static func read(_ url: URL) -> (slug: String, page: URL?)? {
        guard url.scheme?.lowercased() == scheme, let slug = url.host, Suite.app(slug) != nil else { return nil }
        let route = (URLComponents(url: url, resolvingAgainstBaseURL: false)?.percentEncodedPath ?? "").drop { $0 == "/" }
        guard let first = route.split(separator: "/").first, shown.contains(String(first)), route.count < 300, !route.contains("..") else { return (slug, nil) }
        return (slug, URL(string: "\(Suite.origin)/\(slug)/#/\(route)"))
    }

    /// The same place in the app `slug` has of its own: nil for a page that app would not follow (read, above).
    static func own(_ slug: String, _ page: URL?) -> URL? {
        guard Suite.single.contains(slug) else { return nil }
        let start = "com.saverio.\(slug)://\(slug)/"
        guard let page, let c = URLComponents(url: page, resolvingAgainstBaseURL: false) else { return URL(string: start) }
        guard c.path == "/\(slug)/" || c.path == "/\(slug)", c.query == nil else { return nil }
        let route = (c.percentEncodedFragment ?? "").drop { $0 == "/" }
        if route.isEmpty { return URL(string: start) }
        guard let first = route.split(separator: "/").first, shown.contains(String(first)) else { return nil }
        return URL(string: start + route)
    }
}
