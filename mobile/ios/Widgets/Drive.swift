#if SAVDRIVE
import AppIntents
import SwiftUI
import WidgetKit

/// SavDrive: the last files, or your favourites.
enum DrivePlace: String, AppEnum {
    case recent, starred
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Files"
    static let caseDisplayRepresentations: [DrivePlace: DisplayRepresentation] = [.recent: "Recent", .starred: "Favourites"]
}

struct DriveIntent: WidgetConfigurationIntent {
    static let title: LocalizedStringResource = "Files"
    @Parameter(title: "Show", default: .recent) var place: DrivePlace
}

struct DriveFile: Identifiable, Decodable {
    let id: String, name: String, kind: String
    var mime: String?, app: String?, updated: String?, opened: String?
    var picture: UIImage?
    private enum CodingKeys: String, CodingKey { case id, name, kind, mime, app, updated, opened }

    var when: Date? { [instant(updated), instant(opened)].compactMap { $0 }.max() }
    /// Its name; the kind of a file of the suite is already in its icon.
    var label: String { app.flatMap(Suite.app) == nil ? name : (name as NSString).deletingPathExtension }
    var symbol: String {
        if kind == "folder" { return "folder.fill" }
        let m = mime ?? ""
        if m.hasPrefix("image/") { return "photo" }
        if m.hasPrefix("video/") { return "film" }
        if m.hasPrefix("audio/") { return "waveform" }
        if m.contains("pdf") { return "doc.richtext" }
        if m.contains("zip") || m.contains("compressed") { return "doc.zipper" }
        if m.contains("sheet") || m.contains("excel") || m.contains("csv") { return "tablecells" }
        if m.contains("presentation") || m.contains("powerpoint") { return "rectangle.on.rectangle" }
        return "doc.text"
    }
}

struct DriveEntry: TimelineEntry { let date: Date; let place: DrivePlace; let shown: Shown<[DriveFile]> }

struct DriveProvider: AppIntentTimelineProvider {
    private struct Answer: Decodable { let items: [DriveFile] }
    static let sample = [("Budget 2027.savspr", "savspreadsheets", ""), ("Trip to Lisbon.savdoc", "savdocuments", ""), ("Contract.pdf", nil, "application/pdf"), ("Garden.jpg", nil, "image/jpeg")].map { DriveFile(id: "", name: $0.0, kind: "file", mime: $0.2, app: $0.1) }

    private func load(_ c: DriveIntent, _ family: WidgetFamily) async -> DriveEntry {
        let n = family == .systemSmall ? 1 : family == .systemMedium ? 4 : 6
        let s = await Shown.of {
            var list = Array(try await Site.get(Answer.self, "savdrive", "drive.list", ["in": c.place.rawValue]).items.prefix(n))
            for i in list.indices where list[i].kind == "file" && ["image/", "video/"].contains(where: (list[i].mime ?? "").hasPrefix) {
                // the date is there for what is kept: a file that changes has another picture
                var q = URLComponents()
                q.queryItems = [.init(name: "r", value: "file.thumb"), .init(name: "id", value: list[i].id), .init(name: "of", value: list[i].updated)]
                list[i].picture = await Site.picture("savdrive", "api/?" + (q.percentEncodedQuery ?? ""), side: n == 1 ? 400 : 220)
            }
            return list
        }
        return DriveEntry(date: .now, place: c.place, shown: s)
    }
    func placeholder(in context: Context) -> DriveEntry { DriveEntry(date: .now, place: .recent, shown: .ready(Self.sample)) }
    func snapshot(for c: DriveIntent, in context: Context) async -> DriveEntry {
        let e = await load(c, context.family)
        if context.isPreview { if case .ready(let v) = e.shown, !v.isEmpty { return e }; return placeholder(in: context) }
        return e
    }
    func timeline(for c: DriveIntent, in context: Context) async -> Timeline<DriveEntry> {
        Site.tidy()
        let e = await load(c, context.family)
        return Timeline(entries: [e], policy: later(e.shown))
    }
}

struct DriveView: View {
    let entry: DriveEntry
    private let app = Suite.app("savdrive")!
    @Environment(\.widgetFamily) private var family
    private var place: String { entry.place.rawValue }

    var body: some View {
        let one = family == .systemSmall
        Frame(app: app, shown: entry.shown, title: one && hasPicture ? nil : entry.place == .recent ? "Recent files" : "Favourite files", empty: (entry.place == .recent ? "Your last files will be here" : "No favourites yet", entry.place == .recent ? "clock" : "star"), isEmpty: \.isEmpty,
              place: { one && !$0[0].id.isEmpty ? route($0[0]) : place }, behind: { one ? $0[0].picture : nil }) { list in
            switch family {
            case .systemSmall: small(list[0])
            case .systemMedium:
                HStack(alignment: .top, spacing: 12) {
                    ForEach(0..<4, id: \.self) { i in
                        if i < list.count { Link(destination: Place.link("savdrive", route(list[i]))) { tile(list[i]) } } else { Color.clear }
                    }
                }
            default:
                VStack(alignment: .leading, spacing: 10) {
                    ForEach(Array(list.prefix(6).enumerated()), id: \.offset) { _, f in Link(destination: Place.link("savdrive", route(f))) { Row(title: f.label, line: ago(f), cut: .middle) { cover(f, 42) } } }
                }
            }
        }
    }

    private var hasPicture: Bool { if case .ready(let l) = entry.shown { l.first?.picture != nil } else { false } }
    private func route(_ f: DriveFile) -> String { f.kind == "folder" ? "f/\(f.id)" : "\(place)/\(f.id)" }
    private func ago(_ f: DriveFile) -> String { f.when.map { $0.formatted(.relative(presentation: .named)) } ?? "" }

    /// What a file looks like: its picture, the app that made it, or the symbol of its kind.
    private func cover(_ f: DriveFile, _ side: CGFloat) -> some View { Cover(image: f.picture, symbol: f.symbol, tint: app.tint, side: side, own: f.app.flatMap(Suite.app)) }

    private func small(_ f: DriveFile) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            if hasPicture { Spacer(minLength: 0) } else { cover(f, 48); Spacer(minLength: 0) }
            Text(f.label).font(.footnote.weight(.semibold)).lineLimit(2).truncationMode(.middle)
            Text(ago(f)).font(.caption2).opacity(0.85).lineLimit(1)
        }
        .foregroundStyle(hasPicture ? .white : Color("Title")).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading).accessibilityElement(children: .combine)
    }

    private func tile(_ f: DriveFile) -> some View {
        VStack(alignment: .leading, spacing: 5) {
            cover(f, 66)
            Text(f.label).font(.caption2.weight(.medium)).foregroundStyle(Color("Title")).lineLimit(2).truncationMode(.middle)
        }
        .frame(maxWidth: .infinity, alignment: .leading).accessibilityElement(children: .combine)
    }
}

struct DriveWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "drive", intent: DriveIntent.self, provider: DriveProvider()) { DriveView(entry: $0) }
            .configurationDisplayName("Files").description("Your last files, or your favourites.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}
#endif
