#if SAVPODCASTS
import SwiftUI
import WidgetKit

/// SavPodcasts: the episode left halfway, what is in the queue, then the new ones.
struct Episode: Decodable {
    struct Show: Decodable { let title: String }
    let id: Int, title: String
    var dur: Int?, pos: Int?, done: Bool?, image: String?, podcast: Show?
    var picture: UIImage?
    private enum CodingKeys: String, CodingKey { case id, title, dur, pos, done, image, podcast }

    var begun: Bool { (pos ?? 0) > 0 && done != true }
    var progress: Double { Double(pos ?? 0) / Double(max(1, dur ?? 1)) }
    /// What is left of it.
    var time: String {
        guard let dur, dur > 0 else { return "" }
        let m = minutes(Int((Double(dur - (begun ? pos ?? 0 : 0)) / 60).rounded()))
        return begun ? String(localized: "\(m) left") : m
    }
}

struct PodcastsProvider: TimelineProvider {
    private struct Home: Decodable {
        let latest: [Episode], begun: [Episode]
        private enum CodingKeys: String, CodingKey { case latest, begun = "continue" }
    }
    private struct Queue: Decodable { let queue: [Episode] }
    static let sample = [Episode(id: 0, title: "The sound of old lighthouses", dur: 2460, pos: 900, podcast: .init(title: "Coastlines")), Episode(id: 0, title: "Why we hum", dur: 1800, podcast: .init(title: "Small Science")), Episode(id: 0, title: "A city without cars", dur: 3100, podcast: .init(title: "Tomorrow’s Streets")), Episode(id: 0, title: "Bread, again", dur: 1500, podcast: .init(title: "The Slow Kitchen"))]

    static func load(_ family: WidgetFamily) async -> Shown<[Episode]> {
        let n = family == .systemLarge ? 6 : family == .systemMedium ? 2 : 1
        return await .of {
            let home = try await Site.get(Home.self, "savpodcasts", "pod.home"), queue = (try? await Site.get(Queue.self, "savpodcasts", "pod.queue").queue) ?? []
            var seen = Set<Int>()
            var list = Array((home.begun.prefix(1) + queue + home.begun.dropFirst() + home.latest.filter { $0.done != true }).filter { seen.insert($0.id).inserted }.prefix(n))
            if family != .accessoryRectangular { for i in list.indices { list[i].picture = await Site.picture("savpodcasts", list[i].image, side: family == .systemSmall ? 260 : 180) } }
            return list
        }
    }
    func placeholder(in context: Context) -> Moment<[Episode]> { Moment(date: .now, shown: .ready(Array(Self.sample.prefix(context.family == .systemLarge ? 4 : 2)))) }
    func getSnapshot(in context: Context, completion: @escaping (Moment<[Episode]>) -> Void) {
        Task {
            let s = await Self.load(context.family)
            if context.isPreview { if case .ready(let v) = s, !v.isEmpty { return completion(Moment(date: .now, shown: s)) }; return completion(placeholder(in: context)) }
            completion(Moment(date: .now, shown: s))
        }
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Moment<[Episode]>>) -> Void) {
        Task {
            Site.tidy()
            let s = await Self.load(context.family)
            completion(Timeline(entries: [Moment(date: .now, shown: s)], policy: later(s)))
        }
    }
}

struct PodcastsView: View {
    let entry: Moment<[Episode]>
    private let app = Suite.app("savpodcasts")!
    @Environment(\.widgetFamily) private var family

    var body: some View {
        Frame(app: app, shown: entry.shown, title: family == .systemSmall ? nil : "To listen to", empty: ("Follow a podcast to find its episodes here", "headphones"), isEmpty: \.isEmpty,
              place: { [.systemMedium, .systemLarge].contains(family) || $0[0].id == 0 ? "" : "e/\($0[0].id)" }) { list in
            switch family {
            case .accessoryRectangular:
                VStack(alignment: .leading, spacing: 2) {
                    Text(list[0].title).font(.headline).lineLimit(1)
                    Text(line(list[0])).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                    if list[0].begun { ProgressView(value: min(1, list[0].progress)) }
                }.frame(maxWidth: .infinity, alignment: .leading)
            case .systemSmall: small(list[0])
            default: VStack(alignment: .leading, spacing: 10) { ForEach(Array(list.enumerated()), id: \.offset) { _, e in Link(destination: Place.link("savpodcasts", "e/\(e.id)")) { row(e) } } }
            }
        }
    }

    private func line(_ e: Episode) -> String { [e.podcast?.title ?? "", e.time].filter { !$0.isEmpty }.joined(separator: " · ") }

    private func small(_ e: Episode) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack(alignment: .top) {
                Cover(image: e.picture, symbol: "headphones", tint: app.tint, side: 62)
                Spacer(minLength: 0)
                app.icon.frame(width: 20, height: 20)
            }
            Spacer(minLength: 2)
            Text(e.title).font(.caption.weight(.semibold)).foregroundStyle(Color("Title")).lineLimit(2).minimumScaleFactor(0.85)
            Text(e.time.isEmpty ? e.podcast?.title ?? "" : e.time).font(.caption2).foregroundStyle(Color("Muted")).lineLimit(1)
            if e.begun { Bar(value: e.progress, tint: app.tint).padding(.top, 2) }
        }
        .accessibilityElement(children: .combine)
    }

    private func row(_ e: Episode) -> some View {
        Row(title: e.title, line: line(e), progress: e.begun ? e.progress : nil, tint: app.tint) { Cover(image: e.picture, symbol: "headphones", tint: app.tint, side: 42) }
    }
}

struct PodcastsWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "podcasts", provider: PodcastsProvider()) { PodcastsView(entry: $0) }
            .configurationDisplayName("To listen to").description("The episode you left halfway, your queue and the new ones.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular])
    }
}
#endif
