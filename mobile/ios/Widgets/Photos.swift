#if SAVPHOTOS
import SwiftUI
import WidgetKit

/// SavPhotos: the memories of the day, one after the other; without any, the last photos.
struct Memory {
    var title = "", line = "", route = ""
    var picture: UIImage?
}

private struct Answer: Decodable {
    struct Person: Decodable { let id: String, name: String?, me: Bool? }
    struct Photo: Decodable { let id: String, v: String? }
    struct One: Decodable {
        let kind: String
        let from: String?, to: String?, years: Int?, place: String?, cc: String?, day: String?, age: Int?
        let person: Person?, people: [Person]?, span: [Int]?, covers: [Photo]?
    }
    let memories: [One]
}
private struct Last: Decodable { struct Item: Decodable { let id: String, v: String?, t: String? }; let items: [Item] }

struct PhotosProvider: TimelineProvider {
    private static let whole = Date.ISO8601FormatStyle(timeZone: .current).year().month().day()
    private static func date(_ s: String?) -> Date? { s.flatMap { try? whole.parse(String($0.prefix(10))) } }
    private static func long(_ s: String?) -> String { date(s)?.formatted(.dateTime.day().month(.wide).year()) ?? "" }
    private static func month(_ s: String?) -> String { date(s)?.formatted(.dateTime.month(.wide).year()) ?? "" }

    static func load(_ n: Int, side: CGFloat) async -> Shown<[Memory]> {
        await .of {
            var out: [Memory] = []
            for m in try await Site.get(Answer.self, "savdrive", "photos.memories", ["today": whole.format(.now)]).memories where out.count < n {
                guard let first = m.covers?.first, var x = words(m) else { continue }
                x.picture = await picture(first.id, first.v, side)
                if x.picture != nil { out.append(x) }
            }
            if out.isEmpty {
                for p in try await Site.get(Last.self, "savdrive", "photos.list", ["limit": "\(n)"]).items.prefix(n) {
                    if let i = await picture(p.id, p.v, side) { out.append(Memory(title: long(p.t), picture: i)) }
                }
            }
            return out
        }
    }

    private static func picture(_ id: String, _ v: String?, _ side: CGFloat) async -> UIImage? {
        var c = URLComponents()
        c.queryItems = [.init(name: "r", value: "photos.thumb"), .init(name: "id", value: id), .init(name: "v", value: v ?? "")]
        return await Site.picture("savdrive", "api/?" + (c.percentEncodedQuery ?? ""), side: side)
    }

    /// The title of a memory, the line under it and where it opens: as savphotos/assets/memories.js.
    private static func words(_ m: Answer.One) -> Memory? {
        let who = { (p: Answer.Person) in p.me == true ? String(localized: "You") : p.name ?? "" }
        let span = m.span.map { $0.first == $0.last ? "\($0.first ?? 0)" : "\($0.first ?? 0) – \($0.last ?? 0)" } ?? ""
        let path = { (s: String) in s.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? "" }
        switch m.kind {
        case "day": return Memory(title: m.years == 1 ? String(localized: "One year ago") : String(localized: "\(m.years ?? 0) years ago"), line: long(m.from), route: "memory/\(m.from ?? "")/\(m.to ?? "")")
        case "trip":
            let a = month(m.from), b = month(m.to)
            return Memory(title: m.place ?? "", line: a == b ? a : "\(a) – \(b)", route: "memory/\(m.from ?? "")/\(m.to ?? "")/\(m.cc ?? "XX")/\(path(m.place ?? ""))")
        case "person": return m.person.map { Memory(title: $0.me == true ? String(localized: "You over the years") : String(localized: "\($0.name ?? "") over the years"), line: span, route: "person/\($0.id)") }
        case "group": return m.people.map { Memory(title: $0.map(who).filter { !$0.isEmpty }.formatted(.list(type: .and)), line: span, route: "together/" + $0.map(\.id).joined(separator: ",")) }
        case "birthday": return m.person.map { Memory(title: String(localized: "Birthday of \(who($0))"), line: date(m.day)?.formatted(.dateTime.day().month(.wide)) ?? "", route: "person/\($0.id)") }
        default: return nil
        }
    }

    private static func side(_ f: WidgetFamily) -> CGFloat { f == .systemSmall ? 400 : 800 }
    func placeholder(in context: Context) -> Moment<[Memory]> { Moment(date: .now, shown: .ready([Memory(title: String(localized: "\(3) years ago"), line: Self.long(Self.whole.format(.now)))])) }
    func getSnapshot(in context: Context, completion: @escaping (Moment<[Memory]>) -> Void) {
        Task {
            let s = await Self.load(1, side: Self.side(context.family))
            if context.isPreview { if case .ready(let v) = s, !v.isEmpty { return completion(Moment(date: .now, shown: s)) }; return completion(placeholder(in: context)) }
            completion(Moment(date: .now, shown: s))
        }
    }
    /// A photo for each part of the day, then the memories of the next one.
    func getTimeline(in context: Context, completion: @escaping (Timeline<Moment<[Memory]>>) -> Void) {
        Task {
            Site.tidy()
            let s = await Self.load(6, side: Self.side(context.family))
            guard case .ready(let all) = s, !all.isEmpty else { return completion(Timeline(entries: [Moment(date: .now, shown: s)], policy: later(s, minutes: 120))) }
            let night = Calendar.current.startOfDay(for: .now.addingTimeInterval(86400)), step = 2 * 3600.0
            var entries: [Moment<[Memory]>] = []
            for (i, m) in all.enumerated() where i == 0 || Date.now.addingTimeInterval(step * Double(i)) < night { entries.append(Moment(date: .now.addingTimeInterval(step * Double(i)), shown: .ready([m]))) }
            completion(Timeline(entries: entries, policy: .after(min(night.addingTimeInterval(300), .now.addingTimeInterval(step * Double(entries.count))))))
        }
    }
}

struct PhotosView: View {
    let entry: Moment<[Memory]>
    @Environment(\.widgetFamily) private var family
    var body: some View {
        Frame(app: Suite.app("savphotos")!, shown: entry.shown, empty: ("Your photos will be here", "photo.on.rectangle"), isEmpty: \.isEmpty, place: { $0[0].route }, behind: { $0[0].picture }) { list in
            VStack(alignment: .leading, spacing: 1) {
                Spacer(minLength: 0)
                Text(list[0].title).font(family == .systemSmall ? .subheadline.weight(.semibold) : .title3.weight(.semibold)).lineLimit(2).minimumScaleFactor(0.8)
                if !list[0].line.isEmpty { Text(list[0].line).font(.caption).opacity(0.9).lineLimit(1).minimumScaleFactor(0.8) }
            }
            .foregroundStyle(list[0].picture == nil ? Color("Title") : .white).frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityElement(children: .combine)
        }
    }
}

struct PhotosWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "photos", provider: PhotosProvider()) { PhotosView(entry: $0) }
            .configurationDisplayName("Memories").description("Your photos of this day, trips and people, a few times a day.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .systemExtraLarge])
    }
}
#endif
