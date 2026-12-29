#if SAVOFFICE
import JavaScriptCore
import SwiftUI
import WidgetKit

/// SavOffice: the day. Everything SavCalendar brings together: events, tasks, polls, invitations, birthdays, assignments.
struct Item: Decodable, Identifiable {
    let id: String, title: String, color: String, allDay: Bool, done: Bool, start: Double, end: Double, day: String, slug: String, route: String
    var starts: Date { Date(timeIntervalSince1970: start / 1000) }
    var ends: Date { Date(timeIntervalSince1970: end / 1000) }
}

struct Agenda { var today: String, items: [Item], zone: TimeZone }

struct TodayProvider: TimelineProvider {
    static let days = 7

    static func load() async -> Shown<Agenda> {
        await .of {
            let from = Date.now.addingTimeInterval(-3 * 86400), to = Date.now.addingTimeInterval(Double(days + 3) * 86400)
            let start = try await Site.text("savcalendar", "cal.init", ["tz": TimeZone.current.identifier])
            let events = try await Site.text("savcalendar", "cal.events", ["from": from.formatted(.iso8601), "to": to.formatted(.iso8601)])
            guard let js = JSContext(), let file = Bundle.main.url(forResource: "calendar", withExtension: "js"), let code = try? String(contentsOf: file, encoding: .utf8) else { throw Site.Trouble.failed }
            js.evaluateScript(code)
            guard let out = js.objectForKeyedSubscript("agenda")?.call(withArguments: [start, events, days, TimeZone.current.identifier, Suite.italian ? "it" : "en"])?.toString(), let data = out.data(using: .utf8) else { throw Site.Trouble.failed }
            struct Answer: Decodable { let tz: String, today: String, items: [Item] }
            let a = try JSONDecoder().decode(Answer.self, from: data)
            return Agenda(today: a.today, items: a.items, zone: TimeZone(identifier: a.tz) ?? .current)
        }
    }

    static var sample: Agenda {
        let day = Calendar.current.startOfDay(for: .now), key = Date.ISO8601FormatStyle(timeZone: .current).year().month().day().format(.now)
        let at = { (h: Double, n: Double, title: String.LocalizationValue, color: String) in Item(id: "\(h)", title: String(localized: title), color: color, allDay: false, done: false, start: (day.timeIntervalSince1970 + h * 3600) * 1000, end: (day.timeIntervalSince1970 + (h + n) * 3600) * 1000, day: key, slug: "savcalendar", route: "") }
        return Agenda(today: key, items: [at(9.5, 1, "Team meeting", "#4743d0"), at(13, 1, "Lunch with Anna", "#c93a2f"), at(17, 0.5, "Pay the electricity bill", "#0b7d47"), at(19, 1.5, "Swimming", "#0a6fb0")], zone: .current)
    }

    func placeholder(in context: Context) -> Moment<Agenda> { Moment(date: Calendar.current.startOfDay(for: .now), shown: .ready(Self.sample)) }
    func getSnapshot(in context: Context, completion: @escaping (Moment<Agenda>) -> Void) {
        Task {
            let s = await Self.load()
            if context.isPreview { if case .ready(let a) = s, !a.items.isEmpty { return completion(Moment(date: .now, shown: s)) }; return completion(placeholder(in: context)) }
            completion(Moment(date: .now, shown: s))
        }
    }
    /// What is over goes away by itself, and the widget asks again every half hour.
    func getTimeline(in context: Context, completion: @escaping (Timeline<Moment<Agenda>>) -> Void) {
        Task {
            let s = await Self.load(), limit = Date.now.addingTimeInterval(3 * 3600)
            var at = [Date.now]
            if case .ready(let a) = s { at += Set(a.items.filter { !$0.allDay }.map(\.ends).filter { $0 > .now && $0 < limit }).sorted() }
            completion(Timeline(entries: at.map { Moment(date: $0, shown: s) }, policy: later(s)))
        }
    }
}

struct TodayView: View {
    let entry: Moment<Agenda>
    private let app = Suite.app("savcalendar")!
    @Environment(\.widgetFamily) private var family

    /// What is not over, today first.
    private func left(_ a: Agenda) -> [Item] { a.items.filter { ($0.allDay ? $0.day >= a.today : $0.ends > entry.date) && !$0.done } }
    private func today(_ a: Agenda) -> [Item] { left(a).filter { $0.day <= a.today } }

    var body: some View {
        Group {
            switch entry.shown {
            case .ready(let a): content(a).privacySensitive()
            case .signedOut: Note(symbol: "person.crop.circle", text: "Sign in to SavOffice")
            case .failed: Note(symbol: "wifi.slash", text: "No connection")
            }
        }
        .widgetURL(Place.link(app.id))
        .containerBackground(for: .widget) { Ground(app: nil) }
    }

    @ViewBuilder private func content(_ a: Agenda) -> some View {
        let now = today(a)
        switch family {
        case .accessoryInline:
            if let i = now.first { Label(i.allDay ? i.title : "\(clock(i.starts, a)) \(i.title)", systemImage: "calendar") } else { Label("Nothing left today", systemImage: "calendar") }
        case .accessoryRectangular:
            if let i = now.first ?? left(a).first {
                VStack(alignment: .leading, spacing: 1) {
                    Text(when(i, a)).font(.caption).foregroundStyle(.secondary)
                    Text(i.title).font(.headline).lineLimit(2)
                }.frame(maxWidth: .infinity, alignment: .leading)
            } else { Note(symbol: "calendar", text: "Nothing left today") }
        case .systemSmall:
            VStack(alignment: .leading, spacing: 8) {
                date(a)
                if now.isEmpty { free } else { ForEach(now.prefix(2)) { row($0, a) }; Spacer(minLength: 0) }
            }
        case .systemMedium:
            HStack(alignment: .top, spacing: 14) {
                VStack(alignment: .leading) {
                    date(a)
                    Spacer(minLength: 0)
                    if now.count > 3 { Text("\(now.count - 3) more").font(.caption2).foregroundStyle(Color("Muted")) }
                }.frame(width: 84, alignment: .leading)
                if now.isEmpty { free } else { VStack(alignment: .leading, spacing: 8) { ForEach(now.prefix(3)) { link($0, a) }; Spacer(minLength: 0) } }
            }
        default: week(a)
        }
    }

    /// The large one: the day, then the next ones while there is room.
    private func week(_ a: Agenda) -> some View {
        let now = today(a), rest = left(a).filter { $0.day > a.today }
        let first = Array(now.prefix(5)), room = max(0, 7 - max(1, first.count))
        var days: [(String, [Item])] = [], used = 0
        for i in rest where used < room {
            if days.last?.0 == i.day { days[days.count - 1].1.append(i); used += 1 } else if used + 2 <= room + 1 { days.append((i.day, [i])); used += 2 }
        }
        return VStack(alignment: .leading, spacing: 8) {
            date(a)
            if first.isEmpty { Text("Nothing left today").font(.subheadline).foregroundStyle(Color("Muted")) }
            ForEach(first) { link($0, a) }
            ForEach(days, id: \.0) { day, items in
                Text(name(day, a)).font(.caption.weight(.semibold)).foregroundStyle(Color("Muted")).padding(.top, 4)
                ForEach(items) { link($0, a) }
            }
            Spacer(minLength: 0)
        }
    }

    private var free: some View { Text("Nothing left today").font(.subheadline).foregroundStyle(Color("Muted")).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading) }

    private func date(_ a: Agenda) -> some View {
        var style = Date.FormatStyle(timeZone: a.zone)
        style = style.weekday(.wide)
        return VStack(alignment: .leading, spacing: -2) {
            Text(entry.date, format: style).font(.caption.weight(.semibold)).foregroundStyle(app.tint).textCase(.uppercase).lineLimit(1).minimumScaleFactor(0.7).widgetAccentable()
            Text(entry.date, format: Date.FormatStyle(timeZone: a.zone).day()).font(.system(size: 30, weight: .regular)).foregroundStyle(Color("Title"))
        }
        .accessibilityElement(children: .combine)
    }

    private func link(_ i: Item, _ a: Agenda) -> some View { Link(destination: Place.link(i.slug, i.route)) { row(i, a) } }

    private func row(_ i: Item, _ a: Agenda) -> some View {
        HStack(alignment: .top, spacing: 7) {
            Capsule().fill(Color(css: i.color)).frame(width: 3.5, height: 28).widgetAccentable()
            VStack(alignment: .leading, spacing: 0) {
                Text(i.title).font(family == .systemSmall ? .caption.weight(.medium) : .subheadline.weight(.medium)).foregroundStyle(Color("Title")).lineLimit(1)
                Text(under(i, a)).font(.caption2).foregroundStyle(Color("Muted")).lineLimit(1)
            }
            Spacer(minLength: 0)
        }
        .accessibilityElement(children: .combine)
    }

    /// The hours; what has none says which app it comes from.
    private func under(_ i: Item, _ a: Agenda) -> String { i.allDay ? (i.slug == "savcalendar" ? String(localized: "All day") : Suite.app(i.slug)?.name ?? "") : hours(i, a) }
    private func clock(_ d: Date, _ a: Agenda) -> String { d.formatted(Date.FormatStyle(date: .omitted, time: .shortened, timeZone: a.zone)) }
    private func hours(_ i: Item, _ a: Agenda) -> String { i.end > i.start && i.slug == "savcalendar" ? "\(clock(i.starts, a)) – \(clock(i.ends, a))" : clock(i.starts, a) }
    private func when(_ i: Item, _ a: Agenda) -> String { (i.day > a.today ? name(i.day, a) + " · " : "") + under(i, a) }
    private func name(_ day: String, _ a: Agenda) -> String {
        guard let d = try? Date(day, strategy: Date.ISO8601FormatStyle(timeZone: .gmt).year().month().day()) else { return day }
        return d.formatted(Date.FormatStyle(timeZone: .gmt).weekday(.wide).day().month(.wide))
    }
}

struct TodayWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "today", provider: TodayProvider()) { TodayView(entry: $0) }
            .configurationDisplayName("Today").description("Events, tasks, polls and birthdays of your day, together.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular, .accessoryInline])
    }
}
#endif
