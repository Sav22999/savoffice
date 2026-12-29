import CryptoKit
import SwiftUI
import UIKit
import WidgetKit

/// What the widgets ask the site, signed in as the app is, and what they keep of it for when there is no network.
enum Site {
    enum Trouble: Error { case signedOut, failed }

    private static let session: URLSession = {
        let c = URLSessionConfiguration.ephemeral
        c.timeoutIntervalForRequest = 12
        c.timeoutIntervalForResource = 25
        c.httpShouldSetCookies = false // the session is written by hand below, from the keychain
        c.httpCookieAcceptPolicy = .never
        return URLSession(configuration: c)
    }()

    private static func ask(_ slug: String, _ address: String, _ kept: Kept) async throws -> Data {
        var origin = Suite.origin
        #if DEBUG
        origin = kept.origin ?? origin
        #endif
        guard let base = URL(string: "\(origin)/\(slug)/"), let url = URL(string: address, relativeTo: base), url.host == base.host, url.scheme == base.scheme else { throw Trouble.failed }
        var r = URLRequest(url: url)
        r.setValue("savoffice_auth=\(kept.token)", forHTTPHeaderField: "Cookie")
        let (data, answer) = try await session.data(for: r)
        switch (answer as? HTTPURLResponse)?.statusCode {
        case 200: return data
        case 401: throw Trouble.signedOut
        default: throw Trouble.failed
        }
    }

    /// An answer of the API of an app; without a network, the last one that could be read.
    static func get<T: Decodable>(_ type: T.Type, _ slug: String, _ call: String, _ query: [String: String] = [:]) async throws -> T {
        try await read(slug, call, query) { try JSONDecoder().decode(T.self, from: $0) }
    }

    /// The same, as it is written.
    static func text(_ slug: String, _ call: String, _ query: [String: String] = [:]) async throws -> String {
        try await read(slug, call, query) {
            guard let o = try JSONSerialization.jsonObject(with: $0) as? [String: Any], o["ok"] as? Bool == true, let s = String(data: $0, encoding: .utf8) else { throw Trouble.failed }
            return s
        }
    }

    private static func read<T>(_ slug: String, _ call: String, _ query: [String: String], _ make: (Data) throws -> T) async throws -> T {
        let kept = Keep.now
        guard !kept.token.isEmpty else { sweep(); throw Trouble.signedOut }
        var c = URLComponents()
        c.queryItems = [URLQueryItem(name: "r", value: call)] + query.sorted { $0.key < $1.key }.map { URLQueryItem(name: $0.key, value: $0.value) }
        let address = "api/?" + (c.percentEncodedQuery ?? "").replacingOccurrences(of: "+", with: "%2B")
        // what changes at every question (a day) is not in the name: the last answer is the one to show
        let file = folder(kept).appendingPathComponent(name("\(slug) \(call) \(query["in"] ?? "") \(query["view"] ?? "")") + ".json")
        do {
            let data = try await ask(slug, address, kept), value = try make(data)
            try? data.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            return value
        } catch Trouble.signedOut {
            sweep()
            throw Trouble.signedOut
        } catch {
            guard let data = try? Data(contentsOf: file), let value = try? make(data) else { throw Trouble.failed }
            return value
        }
    }

    /// A picture, no bigger than a widget needs (the system refuses a widget with too many pixels).
    static func picture(_ slug: String, _ address: String?, side: CGFloat) async -> UIImage? {
        guard let address, !address.isEmpty else { return nil }
        let kept = Keep.now
        guard !kept.token.isEmpty else { return nil }
        let file = folder(kept).appendingPathComponent(name(slug + address) + ".img")
        var data = try? Data(contentsOf: file)
        if data == nil {
            data = try? await ask(slug, address, kept)
            try? data?.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        }
        return data.flatMap { small($0, side: side) }
    }

    static func small(_ data: Data, side: CGFloat) -> UIImage? {
        guard let source = CGImageSourceCreateWithData(data as CFData, nil) else { return nil }
        let how: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true, kCGImageSourceThumbnailMaxPixelSize: side]
        return CGImageSourceCreateThumbnailAtIndex(source, 0, how as CFDictionary).map { UIImage(cgImage: $0) }
    }

    // MARK: what is kept

    private static func name(_ s: String) -> String { SHA256.hash(data: Data(s.utf8)).prefix(12).map { String(format: "%02x", $0) }.joined() }
    private static var root: URL { FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("site") }

    /// One folder for each session: nothing of an account is shown to the next one. The pictures of long ago go.
    private static func folder(_ kept: Kept) -> URL {
        let mine = root.appendingPathComponent(name(kept.token)), files = FileManager.default
        if !files.fileExists(atPath: mine.path) {
            sweep()
            try? files.createDirectory(at: mine, withIntermediateDirectories: true)
        }
        return mine
    }

    static func tidy() {
        let files = FileManager.default, old = Date.now.addingTimeInterval(-14 * 86400)
        guard let all = files.enumerator(at: root, includingPropertiesForKeys: [.contentModificationDateKey]) else { return }
        for case let f as URL in all where f.pathExtension == "img" {
            if let d = try? f.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate, d < old { try? files.removeItem(at: f) }
        }
    }

    private static func sweep() { try? FileManager.default.removeItem(at: root) }
}

/// What a widget shows at a moment.
enum Shown<Value> {
    case ready(Value), signedOut, failed

    static func of(_ work: () async throws -> Value) async -> Shown {
        do { return .ready(try await work()) } catch Site.Trouble.signedOut { return .signedOut } catch { return .failed }
    }
}

struct Moment<Value>: TimelineEntry {
    let date: Date
    var shown: Shown<Value>
}

/// The dates of the API: "2026-12-29T10:00:00Z".
func instant(_ s: String?) -> Date? { s.flatMap { try? Date($0, strategy: .iso8601) } }

/// After a while the widget asks again; sooner when something went wrong.
func later<V>(_ shown: Shown<V>, minutes: Double = 30) -> TimelineReloadPolicy {
    if case .failed = shown { return .after(.now.addingTimeInterval(10 * 60)) }
    return .after(.now.addingTimeInterval(minutes * 60))
}
