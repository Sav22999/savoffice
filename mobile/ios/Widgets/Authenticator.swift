#if SAVAUTHENTICATOR
import SwiftUI
import WidgetKit

/// SavAuthenticator: a short way to the codes. The codes themselves are never here: they are in the Vault, which opens
/// only in the app with the PIN or the face, and a widget can be seen by whoever has the phone in hand.
struct Now: TimelineEntry { let date: Date }

struct NowProvider: TimelineProvider {
    func placeholder(in context: Context) -> Now { Now(date: .now) }
    func getSnapshot(in context: Context, completion: @escaping (Now) -> Void) { completion(Now(date: .now)) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Now>) -> Void) { completion(Timeline(entries: [Now(date: .now)], policy: .never)) }
}

struct AuthenticatorView: View {
    private let app = Suite.app("savauthenticator")!
    @Environment(\.widgetFamily) private var family

    var body: some View {
        Group {
            switch family {
            case .accessoryCircular: ZStack { AccessoryWidgetBackground(); Image(systemName: "lock.shield").font(.title2).widgetAccentable() }.accessibilityLabel("Codes")
            case .systemMedium:
                VStack(alignment: .leading, spacing: 12) {
                    Title(app: app, text: "Verification codes")
                    HStack(spacing: 10) {
                        Link(destination: Place.link(app.id)) { door("key.viewfinder", "All the codes") }
                        Link(destination: Place.link(app.id, "favourites")) { door("star", "Favourites") }
                    }
                }
            default:
                VStack(alignment: .leading, spacing: 4) {
                    app.icon.frame(width: 44, height: 44)
                    Spacer(minLength: 0)
                    Text("Verification codes").font(.subheadline.weight(.semibold)).foregroundStyle(Color("Title")).lineLimit(2).minimumScaleFactor(0.8)
                    Text("Touch to unlock").font(.caption2).foregroundStyle(Color("Muted"))
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .widgetURL(Place.link(app.id))
        .containerBackground(for: .widget) { Ground(app: app) }
    }

    private func door(_ symbol: String, _ text: LocalizedStringKey) -> some View {
        VStack(spacing: 6) {
            Image(systemName: symbol).font(.title2).foregroundStyle(app.tint).widgetAccentable()
            Text(text).font(.caption.weight(.medium)).foregroundStyle(Color("Title")).lineLimit(1).minimumScaleFactor(0.8)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity).background(app.tint.opacity(0.12), in: .rect(cornerRadius: 14))
        .accessibilityElement(children: .combine)
    }
}

struct AuthenticatorWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "authenticator", provider: NowProvider()) { _ in AuthenticatorView() }
            .configurationDisplayName("Verification codes").description("Straight to your codes. They stay in the Vault: the widget never shows them.")
            .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular])
    }
}
#endif
