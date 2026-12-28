import SwiftUI

/// The first screen: the grid of all the apps, with a search. A touch opens one.
struct HomeView: View {
    let open: (SuiteApp) -> Void
    let help: () -> Void
    @State private var search = ""
    @FocusState private var typing: Bool
    @Environment(\.dynamicTypeSize) private var typeSize

    private var found: [SuiteApp] {
        let q = search.trimmingCharacters(in: .whitespaces)
        return q.isEmpty ? Suite.apps : Suite.apps.filter { [$0.name, $0.shortEn, $0.shortIt].contains { $0.localizedStandardContains(q) } }
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                HStack(alignment: .top) {
                    VStack(alignment: .leading, spacing: 9) {
                        Image("Logo").resizable().scaledToFit().frame(height: 36).accessibilityLabel("SavOffice").accessibilityAddTraits(.isHeader)
                        Text("\(Suite.apps.count) apps, one account").font(.subheadline).foregroundStyle(Color("Muted"))
                    }
                    Spacer()
                    Button(action: help) { Image(systemName: "questionmark.circle").font(.title2).foregroundStyle(Color("Title")).frame(width: 44, height: 44).contentShape(.rect) }.buttonStyle(.plain).accessibilityLabel("Guide")
                }
                .padding(.leading, 8)
                field
                LazyVGrid(columns: [GridItem(.adaptive(minimum: typeSize.isAccessibilitySize ? 160 : 100), spacing: 8, alignment: .top)], spacing: 8) {
                    ForEach(found) { app in Button { go(app) } label: { Tile(app: app) }.buttonStyle(Press()) }
                }
                if found.isEmpty { ContentUnavailableView.search(text: search) }
            }
            .padding(.horizontal, 12).padding(.top, 12).padding(.bottom, 24)
            .frame(maxWidth: 1080).frame(maxWidth: .infinity)
        }
        .background(Color("HomeBackground"))
        .scrollDismissesKeyboard(.immediately)
    }

    /// Back here, the grid is whole again.
    private func go(_ app: SuiteApp) {
        typing = false
        search = ""
        open(app)
    }

    private var field: some View {
        HStack(spacing: 8) {
            Image(systemName: "magnifyingglass").foregroundStyle(Color("Muted")).accessibilityHidden(true)
            // return opens the first app found
            TextField("Search an app", text: $search).autocorrectionDisabled().textInputAutocapitalization(.never).submitLabel(.go).focused($typing)
                .onSubmit { if !search.isEmpty, let first = found.first { go(first) } }
            if !search.isEmpty {
                Button { search = "" } label: { Image(systemName: "xmark.circle.fill").foregroundStyle(Color("Muted")).frame(width: 32, height: 44).contentShape(.rect) }.buttonStyle(.plain).accessibilityLabel("Clear")
            }
        }
        .padding(.horizontal, 14).frame(minHeight: 46)
        .background(Color("Surface"), in: .capsule)
    }
}

private struct Tile: View {
    let app: SuiteApp
    var body: some View {
        VStack(spacing: 2) {
            Image(app.id).resizable().scaledToFit().frame(width: 56, height: 56).padding(.bottom, 6)
            // a long name gets smaller, the tile keeps the height of the others
            Text(" ").font(.footnote.weight(.medium)).frame(maxWidth: .infinity).overlay {
                Text(app.name).font(.footnote.weight(.medium)).foregroundStyle(Color("Title")).lineLimit(1).minimumScaleFactor(0.7)
            }
            Text(app.short).font(.caption2).foregroundStyle(Color("Muted")).lineLimit(2, reservesSpace: true).multilineTextAlignment(.center)
        }
        .padding(.horizontal, 4).padding(.top, 14).padding(.bottom, 6)
        .frame(maxWidth: .infinity)
        .background(Color("Surface"), in: .rect(cornerRadius: 20))
        .contentShape(.rect(cornerRadius: 20))
        .accessibilityElement(children: .ignore).accessibilityLabel("\(app.name), \(app.short)")
    }
}

private struct Press: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.scaleEffect(configuration.isPressed ? 0.96 : 1).opacity(configuration.isPressed ? 0.8 : 1)
            .animation(.easeOut(duration: 0.12), value: configuration.isPressed)
    }
}
