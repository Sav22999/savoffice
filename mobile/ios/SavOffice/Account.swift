import Foundation
import Observation

/// Who is signed in, for the first screen. The account is one for all the apps and SavSchedules keeps it: this asks it with
/// the session the pages have (Session), and signs out of every app at once.
@MainActor @Observable
final class Account {
    static let shared = Account()

    struct Person: Codable, Equatable {
        var name: String, email: String, picture: String?, savLinked: Bool?
        /// Only an address of SavAccount itself.
        var face: URL? { picture.flatMap { $0.hasPrefix("https://www.savaccount.eu/picture/") ? URL(string: $0) : nil } }
        var initials: String { name.split(separator: " ").prefix(2).compactMap { $0.first.map(String.init) }.joined().uppercased() }
    }
    enum State: Equatable { case unknown, out, signed(Person?) } // the person is not known yet, without a network

    private(set) var state = State.unknown
    @ObservationIgnored private var kept: Person? = UserDefaults.standard.data(forKey: key).flatMap { try? JSONDecoder().decode(Person.self, from: $0) } // the last one seen here
    private static let key = "account"

    private struct Me: Decodable { var user: Person?, csrf: String? }
    private struct Nothing: Codable {}

    func pull() async {
        await Session.shared.known()
        guard !Site.session.isEmpty else { return set(.out) }
        if case .signed = state {} else { state = .signed(kept) }
        guard let me: Me = try? await Site.ask("auth.me") else { return }
        set(me.user.map { .signed($0) } ?? .out) // a session that ended on its own is one to sign in again
    }

    /// From the site too, when there is a network; from this device always.
    func signOut() async {
        set(.out)
        if let me: Me = try? await Site.ask("auth.me"), let csrf = me.csrf { let _: Nothing? = try? await Site.ask("auth.logout", Nothing(), csrf: csrf) }
        await Session.shared.signOut()
    }

    private func set(_ new: State) {
        if state != new { state = new }
        if case .signed(let p?) = new { kept = p } else { kept = nil }
        if let kept, let data = try? JSONEncoder().encode(kept) { UserDefaults.standard.set(data, forKey: Self.key) } else { UserDefaults.standard.removeObject(forKey: Self.key) }
    }
}

/// The API of the accounts of the suite (../../../savschedules/api/), asked by the app itself with the session of its pages.
@MainActor
enum Site {
    /// The session of the pages, and not its copy for the widgets: that one is in the keychain, which can refuse it.
    static var session: String {
        #if DEBUG
        if Keep.now.origin != nil { return Keep.now.token }
        #endif
        return Session.shared.token
    }

    static func ask<Answer: Decodable>(_ call: String) async throws -> Answer { try await ask(call, String?.none) }

    static func ask<Answer: Decodable>(_ call: String, _ body: (some Encodable)?, csrf: String = "") async throws -> Answer {
        await Session.shared.known()
        let token = session
        guard !token.isEmpty else { throw URLError(.userAuthenticationRequired) }
        var origin = Suite.origin
        #if DEBUG
        origin = Keep.now.origin ?? origin
        #endif
        var r = URLRequest(url: URL(string: "\(origin)/savschedules/api/?r=\(call)")!, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 15)
        r.httpShouldHandleCookies = false // the session is written by hand, as in the widgets
        r.setValue("savoffice_auth=\(token)", forHTTPHeaderField: "Cookie")
        if let body {
            r.httpMethod = "POST"
            r.setValue("application/json", forHTTPHeaderField: "Content-Type")
            r.setValue(csrf, forHTTPHeaderField: "X-CSRF-Token")
            r.httpBody = try JSONEncoder().encode(body)
        }
        let (data, answer) = try await URLSession.shared.data(for: r)
        guard (answer as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        return try JSONDecoder().decode(Answer.self, from: data)
    }
}
