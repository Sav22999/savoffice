import SwiftUI
import WidgetKit

extension Color {
    init(rgb: UInt32) { self.init(red: Double(rgb >> 16 & 255) / 255, green: Double(rgb >> 8 & 255) / 255, blue: Double(rgb & 255) / 255) }
    /// "#c93a2f", as the site writes the colours.
    init(css: String?) { self.init(rgb: UInt32((css ?? "").drop { $0 == "#" }, radix: 16) ?? 0x8A8F98) }
}

extension SuiteApp {
    /// The colour of the app; on the dark ground, light enough to be read.
    var tint: Color {
        let c = color
        return Color(uiColor: UIColor { t in
            let part = { (shift: UInt32) in CGFloat(c >> shift & 255) / 255 }, light: CGFloat = t.userInterfaceStyle == .dark ? 0.42 : 0
            return UIColor(red: part(16) + (1 - part(16)) * light, green: part(8) + (1 - part(8)) * light, blue: part(0) + (1 - part(0)) * light, alpha: 1)
        })
    }
    var icon: some View { Picture(image: Image(id)).scaledToFit().accessibilityHidden(true) }
}

/// A picture that keeps its colours when the person tints the widgets.
struct Picture: View {
    let image: Image
    var body: some View {
        if #available(iOS 18.0, *) { image.resizable().widgetAccentedRenderingMode(.fullColor) } else { image.resizable() }
    }
}

/// The ground of the widgets: the colour of the app, very light, or the dark of the suite.
struct Ground: View {
    let app: SuiteApp?
    @Environment(\.colorScheme) private var scheme
    var body: some View { scheme == .dark ? Color("Surface") : app.map { Color(rgb: $0.background) } ?? Color("HomeBackground") }
}

/// The name of the widget with the icon of its app.
struct Title: View {
    let app: SuiteApp, text: LocalizedStringKey
    var body: some View {
        HStack(spacing: 6) {
            app.icon.frame(width: 18, height: 18)
            Text(text).font(.footnote.weight(.semibold)).foregroundStyle(Color("Title")).lineLimit(1).minimumScaleFactor(0.8)
            Spacer(minLength: 0)
        }
        .accessibilityElement(children: .combine).accessibilityAddTraits(.isHeader)
    }
}

/// In the place of the content: nothing there yet, not signed in, no answer.
struct Note: View {
    let symbol: String, text: LocalizedStringKey
    @Environment(\.widgetFamily) private var family
    var body: some View {
        if family == .accessoryRectangular { Label(text, systemImage: symbol).font(.caption).frame(maxWidth: .infinity, alignment: .leading) }
        else if family == .accessoryInline { Label(text, systemImage: symbol) }
        else if family == .accessoryCircular { ZStack { AccessoryWidgetBackground(); Image(systemName: symbol) } }
        else {
            VStack(spacing: 6) {
                Image(systemName: symbol).font(.title3).foregroundStyle(Color("Muted"))
                Text(text).font(.caption).foregroundStyle(Color("Muted")).multilineTextAlignment(.center).minimumScaleFactor(0.8)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }
}

/// A widget of an app: its content when there is some, or why not. A touch outside a row opens `place`.
struct Frame<Value, Content: View>: View {
    let app: SuiteApp, shown: Shown<Value>
    var title: LocalizedStringKey?
    var empty: (LocalizedStringKey, String)
    let isEmpty: (Value) -> Bool
    var place: (Value) -> String = { _ in "" }
    /// A picture in the place of the ground, for what is written on it.
    var behind: (Value) -> UIImage? = { _ in nil }
    @ViewBuilder let content: (Value) -> Content

    var body: some View {
        Group {
            switch shown {
            case .ready(let v) where !isEmpty(v): titled { content(v).privacySensitive() }.widgetURL(Place.link(app.id, place(v)))
            case .ready: titled { Note(symbol: empty.1, text: empty.0) }.widgetURL(Place.link(app.id))
            case .signedOut: titled { Note(symbol: "person.crop.circle", text: "Sign in to \(app.name)") }.widgetURL(Place.link(app.id))
            case .failed: titled { Note(symbol: "wifi.slash", text: "No connection") }.widgetURL(Place.link(app.id))
            }
        }
        .containerBackground(for: .widget) {
            if case .ready(let v) = shown, !isEmpty(v), let picture = behind(v) { Photo(image: picture).privacySensitive() } else { Ground(app: app) }
        }
    }

    @Environment(\.widgetFamily) private var family
    @ViewBuilder private func titled(@ViewBuilder _ v: () -> some View) -> some View {
        if let title, [.systemSmall, .systemMedium, .systemLarge, .systemExtraLarge].contains(family) {
            VStack(alignment: .leading, spacing: 10) {
                Title(app: app, text: title)
                v().frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            }
        } else { v() }
    }
}

/// How far a reading or an episode is.
struct Bar: View {
    let value: Double, tint: Color
    var body: some View {
        GeometryReader { g in
            ZStack(alignment: .leading) {
                Capsule().fill(Color("Muted").opacity(0.25))
                Capsule().fill(tint).frame(width: max(4, g.size.width * min(1, max(0, value)))).widgetAccentable()
            }
        }
        .frame(height: 4).accessibilityHidden(true)
    }
}

/// A small square picture, or the symbol of what it stands for.
struct Cover: View {
    let image: UIImage?, symbol: String, tint: Color, side: CGFloat
    /// The app of the suite it was made with: its icon in the place of the symbol.
    var own: SuiteApp?
    var body: some View {
        Group {
            if let image { Picture(image: Image(uiImage: image)).scaledToFill() }
            else if let own { ZStack { own.tint.opacity(0.12); own.icon.padding(side * 0.17) } }
            else { ZStack { tint.opacity(0.16); Image(systemName: symbol).font(.system(size: side * 0.42)).foregroundStyle(tint) } }
        }
        .frame(width: side, height: side).clipShape(.rect(cornerRadius: side * 0.2)).accessibilityHidden(true)
    }
}

/// A line of a list, the same in every app: the picture, the title, what there is to know, how far it is.
struct Row<Lead: View>: View {
    let title: String, line: String
    var lines = 1, progress: Double?, tint = Color("Muted"), cut = Text.TruncationMode.tail
    @ViewBuilder let lead: Lead
    var body: some View {
        HStack(spacing: 10) {
            lead
            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.subheadline.weight(.medium)).foregroundStyle(Color("Title")).lineLimit(lines).minimumScaleFactor(0.9).truncationMode(cut)
                if !line.isEmpty { Text(line).font(.caption2).foregroundStyle(Color("Muted")).lineLimit(1) }
                if let progress { Bar(value: progress, tint: tint) }
            }
            Spacer(minLength: 0)
        }
        .accessibilityElement(children: .combine)
    }
}

/// "12 min", "1 h 5 min"
func minutes(_ n: Int) -> String { Duration.seconds(max(1, n) * 60).formatted(.units(allowed: [.hours, .minutes], width: .abbreviated)) }

/// A picture as large as the widget, darker at the bottom, where the words are.
struct Photo: View {
    let image: UIImage
    var body: some View {
        Color.clear.overlay { Picture(image: Image(uiImage: image)).scaledToFill() }.clipped()
            .overlay { LinearGradient(stops: [.init(color: .clear, location: 0.3), .init(color: .black.opacity(0.75), location: 1)], startPoint: .top, endPoint: .bottom) }
    }
}
