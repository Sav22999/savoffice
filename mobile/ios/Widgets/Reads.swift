#if SAVREADS
import AppIntents
import SwiftUI
import WidgetKit

/// SavReads: what is waiting to be read.
enum ReadsPlace: String, AppEnum {
    case unread, starred
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Articles"
    static let caseDisplayRepresentations: [ReadsPlace: DisplayRepresentation] = [.unread: "To read", .starred: "Favourites"]
}

struct ReadsIntent: WidgetConfigurationIntent {
    static let title: LocalizedStringResource = "Articles"
    @Parameter(title: "Show", default: .unread) var place: ReadsPlace
}

struct Article: Decodable {
    let id: Int, title: String
    var site: String?, image: String?, words: Int?, progress: Double?
    var picture: UIImage?
    private enum CodingKeys: String, CodingKey { case id, title, site, image, words, progress }

    /// "La Stampa · 6 min": what is left to read, at 230 words a minute as in SavReads.
    var line: String {
        let left = Double(words ?? 0) * (1 - min(1, progress ?? 0)) / 230
        return [site ?? "", left > 0 ? minutes(Int(left.rounded(.up))) : ""].filter { !$0.isEmpty }.joined(separator: " · ")
    }
}

struct ReadsEntry: TimelineEntry { let date: Date; let place: ReadsPlace; let shown: Shown<[Article]> }

struct ReadsProvider: AppIntentTimelineProvider {
    private struct Answer: Decodable { let articles: [Article] }
    static let sample = [Article(id: 0, title: "The quiet return of the night train", site: "Slow Travel", words: 1400, progress: 0.4), Article(id: 0, title: "How bees find their way home", site: "Field Notes", words: 900), Article(id: 0, title: "A short history of the pencil", site: "Paper", words: 2100)]

    private func load(_ c: ReadsIntent, _ family: WidgetFamily) async -> ReadsEntry {
        let n = family == .systemLarge ? 6 : family == .systemMedium ? 2 : 1
        let s = await Shown.of {
            var list = Array(try await Site.get(Answer.self, "savreads", "rd.list", ["view": c.place.rawValue]).articles.prefix(n))
            if family != .accessoryRectangular && family != .accessoryInline { for i in list.indices { list[i].picture = await Site.picture("savreads", list[i].image, side: family == .systemSmall ? 400 : 160) } }
            return list
        }
        return ReadsEntry(date: .now, place: c.place, shown: s)
    }
    func placeholder(in context: Context) -> ReadsEntry { ReadsEntry(date: .now, place: .unread, shown: .ready(Self.sample)) }
    func snapshot(for c: ReadsIntent, in context: Context) async -> ReadsEntry {
        let e = await load(c, context.family)
        if context.isPreview { if case .ready(let v) = e.shown, !v.isEmpty { return e }; return placeholder(in: context) }
        return e
    }
    func timeline(for c: ReadsIntent, in context: Context) async -> Timeline<ReadsEntry> {
        Site.tidy()
        let e = await load(c, context.family)
        return Timeline(entries: [e], policy: later(e.shown))
    }
}

struct ReadsView: View {
    let entry: ReadsEntry
    private let app = Suite.app("savreads")!
    @Environment(\.widgetFamily) private var family

    var body: some View {
        Frame(app: app, shown: entry.shown, title: family == .systemSmall && hasPicture ? nil : entry.place == .unread ? "To read" : "Favourites", empty: (entry.place == .unread ? "Nothing left to read" : "No favourites yet", entry.place == .unread ? "checkmark.circle" : "star"), isEmpty: \.isEmpty,
              place: { [.systemMedium, .systemLarge].contains(family) || $0[0].id == 0 ? (entry.place == .starred ? "starred" : "") : "a/\($0[0].id)" }, behind: { family == .systemSmall ? $0[0].picture : nil }) { list in
            switch family {
            case .accessoryInline: Label(list[0].title, systemImage: "book")
            case .accessoryRectangular:
                VStack(alignment: .leading, spacing: 1) {
                    Text(list[0].title).font(.headline).lineLimit(2)
                    Text(list[0].line).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                }.frame(maxWidth: .infinity, alignment: .leading)
            case .systemSmall: small(list[0])
            default:
                VStack(alignment: .leading, spacing: 10) {
                    ForEach(Array(list.enumerated()), id: \.offset) { _, a in Link(destination: Place.link("savreads", "a/\(a.id)")) { row(a) } }
                }
            }
        }
    }

    private var hasPicture: Bool { if case .ready(let l) = entry.shown { l.first?.picture != nil } else { false } }

    @ViewBuilder private func small(_ a: Article) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            if hasPicture { Spacer(minLength: 0) }
            Text(a.title).font(.subheadline.weight(.semibold)).lineLimit(hasPicture ? 3 : 4).minimumScaleFactor(0.85)
            Text(a.line).font(.caption2).opacity(0.85).lineLimit(1).minimumScaleFactor(0.75)
            if !hasPicture { Spacer(minLength: 0) }
            if let p = a.progress, p > 0.01 { Bar(value: p, tint: hasPicture ? .white : app.tint).padding(.top, 3) }
        }
        .foregroundStyle(hasPicture ? .white : Color("Title")).frame(maxWidth: .infinity, alignment: .leading)
    }

    private func begun(_ a: Article) -> Double? { a.progress.flatMap { $0 > 0.01 ? $0 : nil } }
    private func row(_ a: Article) -> some View {
        Row(title: a.title, line: a.line, lines: family == .systemLarge || begun(a) != nil ? 1 : 2, progress: begun(a), tint: app.tint) { Cover(image: a.picture, symbol: "doc.plaintext", tint: app.tint, side: 42) }
    }
}

struct ReadsWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "reads", intent: ReadsIntent.self, provider: ReadsProvider()) { ReadsView(entry: $0) }
            .configurationDisplayName("To read").description("The articles you saved for later.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular, .accessoryInline])
    }
}
#endif
