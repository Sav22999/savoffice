import CryptoKit
import Foundation
import WebKit
import WidgetKit

/// One sign-in for all the apps. Each app has a store of its own for its data, because WebKit gives an app three service
/// workers at most for each store, and every app of the suite has one (without it, it does not open offline). So the cookies
/// of the suite, with the session among them, are copied here from the store where they change to the others.
/// What everybody has is kept in the default store.
@MainActor
final class Session: NSObject, WKHTTPCookieStoreObserver {
    static let shared = Session()
    static let changed = Notification.Name("savoffice-session")
    private static let sites = ["savoffice.eu", "savaccount.eu"], cookie = "savoffice_auth"

    private typealias Jar = [String: HTTPCookie]
    private let common = WKWebsiteDataStore.default().httpCookieStore
    private var stores: [String: WKWebsiteDataStore] = [:]
    private var joined: [ObjectIdentifier: (store: WKHTTPCookieStore, last: Jar)] = [:]
    private var all: Jar?
    /// One thing at a time: a store half written must not look like a store where cookies were deleted.
    private var queue: Task<Void, Never>?

    /// The store of an app, always the same one.
    func store(_ slug: String) -> WKWebsiteDataStore {
        if let s = stores[slug] { return s }
        let s = WKWebsiteDataStore(forIdentifier: Self.id(slug))
        stores[slug] = s
        return s
    }

    private static func id(_ slug: String) -> UUID {
        let b = Array(SHA256.hash(data: Data("savoffice-store-\(slug)".utf8)))
        return UUID(uuid: (b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7], b[8], b[9], b[10], b[11], b[12], b[13], b[14], b[15]))
    }

    /// The session everybody has: another one, or none, and the pages open again.
    private(set) var token = "" { didSet { tell() } }

    /// The widgets have the same session (Shared/Keep.swift), and none after a sign-out.
    private func tell() {
        #if DEBUG
        // SAVOFFICE_TEST="http://localhost:8080 <session>": the widgets show the account of a test server
        if let test = ProcessInfo.processInfo.environment["SAVOFFICE_TEST"]?.split(separator: " ").map(String.init), test.count == 2 {
            if Keep.write({ $0.origin = test[0]; $0.token = test[1] }) { WidgetCenter.shared.reloadAllTimelines() }
            return
        }
        #endif
        let mine = token
        if Keep.write({ $0 = Kept(token: mine, last: $0.last) }) { WidgetCenter.shared.reloadAllTimelines() }
    }

    /// At the start: the widgets know who is signed in before any app is opened.
    func begin() { Task { await known() } }

    /// Once it is known who is signed in.
    func known() async { await turn { [self] in _ = await everything() } }

    /// Before the first page of an app: its store gets the cookies of the suite, and from then on it is listened to.
    func join(_ slug: String) async {
        let cookies = store(slug).httpCookieStore
        await turn { [self] in
            guard joined[ObjectIdentifier(cookies)] == nil else { return }
            let want = await everything()
            await write(want, over: await read(cookies), in: cookies)
            joined[ObjectIdentifier(cookies)] = (cookies, await read(cookies))
            cookies.add(self)
        }
    }

    nonisolated func cookiesDidChange(in cookieStore: WKHTTPCookieStore) {
        Task { @MainActor in await turn { [self] in await copy(from: cookieStore) } }
    }

    /// What changed in a store since the last time, in all the others.
    private func copy(from source: WKHTTPCookieStore) async {
        guard let last = joined[ObjectIdentifier(source)]?.last else { return }
        let now = await read(source), before = await everything()
        joined[ObjectIdentifier(source)]?.last = now
        var next = before
        for (key, c) in now where !Self.same(last[key], c) { next[key] = c }
        for key in last.keys where now[key] == nil { next[key] = nil }
        guard next.count != before.count || next.contains(where: { !Self.same(before[$0.key], $0.value) }) else { return }
        all = next
        await write(next, over: before, in: common)
        for (id, other) in joined where id != ObjectIdentifier(source) {
            await write(next, over: other.last, in: other.store)
            joined[id]?.last = await read(other.store)
        }
        let old = token
        token = Self.token(next)
        guard token != old else { return }
        if token.isEmpty { // signed out: the face opens the Vault no more, and nothing of the account stays for when there is no network
            Vault.forget()
            await forget(except: source)
        }
        NotificationCenter.default.post(name: Self.changed, object: source)
    }

    /// Signed out from the first screen: what a page that signs out does (copy), in every store.
    func signOut() async {
        await turn { [self] in
            let before = await everything(), next = before.filter { $0.value.name != Self.cookie }
            guard next.count != before.count else { return }
            all = next
            await write(next, over: before, in: common)
            for (id, other) in joined {
                await write(next, over: other.last, in: other.store)
                joined[id]?.last = await read(other.store)
            }
            token = ""
            Vault.forget()
            await forget(except: nil)
            NotificationCenter.default.post(name: Self.changed, object: nil)
        }
    }

    /// The service worker deletes what was kept of the account at sign-out (assets/savoffice/offline-sw.js), but only in its own
    /// store: in the others it goes from here, with the workers, which come back at the next visit.
    private func forget(except source: WKHTTPCookieStore?) async {
        let there = Set(await WKWebsiteDataStore.allDataStoreIdentifiers)
        let old = Suite.apps.filter { there.contains(Self.id($0.id)) }.map { store($0.id) }.filter { $0.httpCookieStore !== source }
        await withTaskGroup(of: Void.self) { group in
            for s in old {
                group.addTask { @MainActor in
                    await s.removeData(ofTypes: [WKWebsiteDataTypeFetchCache, WKWebsiteDataTypeServiceWorkerRegistrations], modifiedSince: .distantPast)
                }
            }
        }
    }

    private func everything() async -> Jar {
        if let all { return all }
        let jar = await read(common)
        all = jar
        token = Self.token(jar)
        return jar
    }

    private func turn(_ work: @escaping @MainActor () async -> Void) async {
        let before = queue
        let mine = Task { @MainActor in
            await before?.value
            await work()
        }
        queue = mine
        await mine.value
    }

    private func read(_ store: WKHTTPCookieStore) async -> Jar {
        var jar: Jar = [:]
        for c in await store.allCookies() where Self.sites.contains(where: { c.domain == $0 || c.domain.hasSuffix("." + $0) }) { jar["\(c.name)|\(c.domain)|\(c.path)"] = c }
        return jar
    }

    private func write(_ want: Jar, over have: Jar, in store: WKHTTPCookieStore) async {
        for (key, c) in have where want[key] == nil { await store.deleteCookie(c) }
        for (key, c) in want where !Self.same(have[key], c) { await store.setCookie(c) }
    }

    private static func same(_ a: HTTPCookie?, _ b: HTTPCookie) -> Bool { a?.value == b.value && a?.expiresDate == b.expiresDate }
    private static func token(_ jar: Jar) -> String { jar.values.first { $0.name == cookie && !$0.value.isEmpty }?.value ?? "" }
}
