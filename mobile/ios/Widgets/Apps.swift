#if SAVOFFICE
import AppIntents
import SwiftUI
import WidgetKit

/// SavOffice: the apps one uses, to open them from the Home Screen. Chosen by the person, or the last ones used.
struct AppChoice: AppEntity {
    let id: String
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "App"
    static let defaultQuery = AppChoices()
    var displayRepresentation: DisplayRepresentation {
        let a = Suite.app(id)
        return DisplayRepresentation(title: "\(a?.name ?? id)", subtitle: "\(a?.short ?? "")", image: .init(named: id))
    }
}

struct AppChoices: EntityQuery, EnumerableEntityQuery {
    func allEntities() async throws -> [AppChoice] { Suite.apps.map { AppChoice(id: $0.id) } }
    func entities(for ids: [String]) async throws -> [AppChoice] { ids.filter { Suite.app($0) != nil }.map { AppChoice(id: $0) } }
    func suggestedEntities() async throws -> [AppChoice] { try await allEntities() }
}

struct AppsIntent: WidgetConfigurationIntent {
    static let title: LocalizedStringResource = "Your apps"
    @Parameter(title: "Apps", description: "Without a choice, the last ones you used.", size: [.systemMedium: 8, .systemLarge: 16]) var apps: [AppChoice]?
}

struct OneAppIntent: WidgetConfigurationIntent {
    static let title: LocalizedStringResource = "One app"
    @Parameter(title: "App") var app: AppChoice?
}

struct AppsEntry: TimelineEntry { let date: Date; let apps: [SuiteApp] }

/// The last apps used, then the ones most people begin with.
private func usual(_ n: Int) -> [SuiteApp] {
    var seen = Set<String>()
    return Array((Keep.now.last + ["savdrive", "savdocuments", "savcalendar", "savtasks", "savnotes", "savphotos", "savmail", "savspreadsheets"] + Suite.apps.map(\.id)).filter { seen.insert($0).inserted }.compactMap(Suite.app).prefix(n))
}

struct AppsProvider: AppIntentTimelineProvider {
    private func entry(_ c: AppsIntent, _ family: WidgetFamily) -> AppsEntry {
        let mine = (c.apps ?? []).compactMap { Suite.app($0.id) }
        return AppsEntry(date: .now, apps: mine.isEmpty ? usual(family == .systemLarge ? 16 : 8) : mine)
    }
    func placeholder(in context: Context) -> AppsEntry { entry(AppsIntent(), context.family) }
    func snapshot(for c: AppsIntent, in context: Context) async -> AppsEntry { entry(c, context.family) }
    func timeline(for c: AppsIntent, in context: Context) async -> Timeline<AppsEntry> { Timeline(entries: [entry(c, context.family)], policy: .never) }
}

struct OneAppProvider: AppIntentTimelineProvider {
    private func entry(_ c: OneAppIntent) -> AppsEntry { AppsEntry(date: .now, apps: c.app.flatMap { Suite.app($0.id) }.map { [$0] } ?? usual(1)) }
    func placeholder(in context: Context) -> AppsEntry { entry(OneAppIntent()) }
    func snapshot(for c: OneAppIntent, in context: Context) async -> AppsEntry { entry(c) }
    func timeline(for c: OneAppIntent, in context: Context) async -> Timeline<AppsEntry> { Timeline(entries: [entry(c)], policy: .never) }
}

struct AppsView: View {
    let entry: AppsEntry
    @Environment(\.widgetFamily) private var family
    var body: some View {
        let rows = family == .systemLarge ? 4 : 2
        VStack(spacing: family == .systemLarge ? 12 : 8) {
            ForEach(0..<rows, id: \.self) { r in
                HStack(spacing: 6) {
                    ForEach(0..<4, id: \.self) { c in
                        if r * 4 + c < entry.apps.count { let a = entry.apps[r * 4 + c]; Link(destination: Place.link(a.id)) { tile(a) } } else { Color.clear }
                    }
                }
            }
        }
        .containerBackground(for: .widget) { Ground(app: nil) }
    }
    private func tile(_ a: SuiteApp) -> some View {
        VStack(spacing: 4) {
            a.icon.frame(maxHeight: 44)
            Text(a.name).font(.system(size: 10, weight: .medium)).foregroundStyle(Color("Title")).lineLimit(1).minimumScaleFactor(0.65)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity).accessibilityElement(children: .ignore).accessibilityLabel(a.name).accessibilityAddTraits(.isButton)
    }
}

struct OneAppView: View {
    let entry: AppsEntry
    @Environment(\.widgetFamily) private var family
    var body: some View {
        let a = entry.apps[0]
        Group {
            if family == .accessoryCircular { ZStack { AccessoryWidgetBackground(); a.icon.padding(10) } }
            else {
                VStack(alignment: .leading, spacing: 2) {
                    a.icon.frame(width: 56, height: 56)
                    Spacer(minLength: 0)
                    Text(a.name).font(.subheadline.weight(.semibold)).foregroundStyle(Color("Title")).lineLimit(1).minimumScaleFactor(0.7)
                    Text(a.short).font(.caption).foregroundStyle(Color("Muted")).lineLimit(1).minimumScaleFactor(0.8)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .accessibilityElement(children: .ignore).accessibilityLabel(a.name)
        .widgetURL(Place.link(a.id))
        .containerBackground(for: .widget) { Ground(app: a) }
    }
}

struct AppsWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "apps", intent: AppsIntent.self, provider: AppsProvider()) { AppsView(entry: $0) }
            .configurationDisplayName("Your apps").description("The apps you choose, or the last ones you used.")
            .supportedFamilies([.systemMedium, .systemLarge])
    }
}

struct OneAppWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "app", intent: OneAppIntent.self, provider: OneAppProvider()) { OneAppView(entry: $0) }
            .configurationDisplayName("One app").description("One app of SavOffice, always at hand.")
            .supportedFamilies([.systemSmall, .accessoryCircular])
    }
}
#endif
