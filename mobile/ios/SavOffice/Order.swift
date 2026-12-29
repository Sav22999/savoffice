import Foundation
import Observation

/// The order of the apps in the grid: alphabetical, or the one chosen here, in the grid of the site or in SavOffice for the
/// computer. Signed in it is the one of the account (suite.order of SavSchedules, ../../../assets/savoffice/savoffice.js); it is
/// kept on this device too, to draw it at once and for whoever has no account.
@MainActor @Observable
final class Order {
    static let shared = Order()

    private(set) var ids = clean(UserDefaults.standard.stringArray(forKey: key))
    @ObservationIgnored private var csrf = ""
    @ObservationIgnored private var sending: Task<Void, Never>?
    private static let key = "order"

    /// An app that is not in the list (a new one) comes after the others.
    var apps: [SuiteApp] { (ids + Suite.apps.map(\.id).filter { !ids.contains($0) }).compactMap(Suite.app) }

    func move(_ id: String, to target: String) {
        var all = apps.map(\.id)
        guard id != target, let from = all.firstIndex(of: id), let to = all.firstIndex(of: target) else { return }
        all.insert(all.remove(at: from), at: to)
        set(all)
    }

    /// One place before or after, for who cannot drag.
    func step(_ id: String, by n: Int) {
        let all = apps.map(\.id)
        guard let i = all.firstIndex(of: id), all.indices.contains(i + n) else { return }
        move(id, to: all[i + n])
    }

    func alphabetical() { set([]) }

    private func set(_ list: [String]) {
        ids = list == Suite.apps.map(\.id) ? [] : list
        keep()
        sending?.cancel()
        sending = Task {
            try? await Task.sleep(for: .milliseconds(700))
            guard !Task.isCancelled else { return }
            if !csrf.isEmpty { let _: Answer? = try? await Site.ask("suite.order.set", ["order": ids], csrf: csrf) }
            if !Task.isCancelled { sending = nil }
        }
    }

    private func keep() { if ids.isEmpty { UserDefaults.standard.removeObject(forKey: Self.key) } else { UserDefaults.standard.set(ids, forKey: Self.key) } }

    /// The order of the account, each time the grid comes back: it may have been changed elsewhere.
    func pull() async {
        guard sending == nil else { return }
        let d: Answer? = try? await Site.ask("suite.order")
        guard let d else { csrf = ""; return }
        guard sending == nil else { return }
        csrf = d.csrf ?? ""
        guard let theirs = d.order.map(Self.clean), theirs != ids else { return }
        ids = theirs
        keep()
    }

    private struct Answer: Decodable { var order: [String]?, csrf: String? }

    private static func clean(_ list: [String]?) -> [String] {
        var seen = Set<String>()
        return (list ?? []).filter { Suite.app($0) != nil && seen.insert($0).inserted }
    }
}
