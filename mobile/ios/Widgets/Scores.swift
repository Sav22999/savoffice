#if SAVSCORES
import SwiftUI
import WidgetKit

/// SavScores: the scores one is working on, each with its first bars.
struct Score: Identifiable {
    let id: String, title: String, composer: String
    var page: UIImage?
}

private struct Answer: Decodable {
    struct Card: Decodable { let id: String, title: String, composer: String?, thumb: String?, trashed: String?, opened: String?, updated: String? }
    let scores: [Card]
}

struct ScoresProvider: TimelineProvider {
    static func load(_ n: Int) async -> Shown<[Score]> {
        await .of {
            let r = try await Site.get(Answer.self, "savscores", "sc.init")
            let last = r.scores.filter { $0.trashed == nil }.sorted { max($0.opened ?? "", $0.updated ?? "") > max($1.opened ?? "", $1.updated ?? "") }
            return last.prefix(n).map { c in
                // the first page comes with the answer, as a data: address
                let page = c.thumb.flatMap { $0.firstIndex(of: ",").map { i in String(c.thumb![c.thumb!.index(after: i)...]) } }.flatMap { Data(base64Encoded: $0) }
                return Score(id: c.id, title: c.title, composer: c.composer ?? "", page: page.flatMap { Site.small($0, side: 420) })
            }
        }
    }
    static let sample = [Score(id: "", title: "Minuet in G", composer: "Petzold"), Score(id: "", title: "Ode to Joy", composer: "Beethoven"), Score(id: "", title: "Greensleeves", composer: "Trad."), Score(id: "", title: "Für Elise", composer: "Beethoven")]

    func placeholder(in context: Context) -> Moment<[Score]> { Moment(date: .now, shown: .ready(Self.sample)) }
    func getSnapshot(in context: Context, completion: @escaping (Moment<[Score]>) -> Void) {
        Task {
            let s = await Self.load(6)
            if context.isPreview, case .ready(let v) = s, !v.isEmpty { return completion(Moment(date: .now, shown: s)) }
            completion(Moment(date: .now, shown: context.isPreview ? .ready(Self.sample) : s))
        }
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Moment<[Score]>>) -> Void) {
        Task { let s = await Self.load(6); completion(Timeline(entries: [Moment(date: .now, shown: s)], policy: later(s, minutes: 60))) }
    }
}

private struct Sheet: View {
    let score: Score
    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            Color.white.overlay(alignment: .top) {
                if let page = score.page {
                    // as wide as its place, from the top: no bar is cut at the sides
                    GeometryReader { g in Picture(image: Image(uiImage: page)).frame(width: g.size.width, height: g.size.width * page.size.height / max(1, page.size.width)) }
                } else { Image(systemName: "music.note.list").font(.title2).foregroundStyle(Suite.app("savscores")!.tint).frame(maxHeight: .infinity) }
            }
            .clipShape(.rect(cornerRadius: 8)).overlay { RoundedRectangle(cornerRadius: 8).strokeBorder(.black.opacity(0.08)) }
            VStack(alignment: .leading, spacing: 0) {
                Text(score.title).font(.caption.weight(.semibold)).foregroundStyle(Color("Title")).lineLimit(1)
                if !score.composer.isEmpty { Text(score.composer).font(.caption2).foregroundStyle(Color("Muted")).lineLimit(1) }
            }
        }
        .accessibilityElement(children: .ignore).accessibilityLabel(score.composer.isEmpty ? score.title : "\(score.title), \(score.composer)")
    }
}

struct ScoresView: View {
    let entry: Moment<[Score]>
    @Environment(\.widgetFamily) private var family
    var body: some View {
        Frame(app: Suite.app("savscores")!, shown: entry.shown, title: "Recent scores", empty: ("Your scores will be here", "music.note.list"), isEmpty: \.isEmpty, place: { family == .systemSmall && !$0[0].id.isEmpty ? "s/\($0[0].id)" : "" }) { list in
            switch family {
            case .systemSmall: Sheet(score: list[0])
            case .systemMedium: row(Array(list.prefix(3)), of: 3)
            default: VStack(spacing: 12) { row(Array(list.prefix(3)), of: 3); row(Array(list.dropFirst(3).prefix(3)), of: 3) }
            }
        }
    }
    private func row(_ list: [Score], of n: Int) -> some View {
        HStack(spacing: 12) {
            ForEach(0..<n, id: \.self) { i in
                if i < list.count { Link(destination: Place.link("savscores", "s/\(list[i].id)")) { Sheet(score: list[i]) } } else { Color.clear }
            }
        }
    }
}

struct ScoresWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "scores", provider: ScoresProvider()) { ScoresView(entry: $0) }
            .configurationDisplayName("Recent scores").description("The scores you are working on, one touch away.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}
#endif
