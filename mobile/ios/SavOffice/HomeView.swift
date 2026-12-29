import SwiftUI
import UniformTypeIdentifiers

/// Where the account goes from the first screen.
enum AccountPlace { case settings, savaccount }

/// The first screen: the grid of all the apps, with a search. A touch opens one, in its own app when it is on this device; the
/// pencil lets them be put in another order.
struct HomeView: View {
    let open: (SuiteApp) -> Void
    let help: () -> Void
    let signIn: (SignIn) -> Void
    let account: (AccountPlace) -> Void
    @State private var search = ""
    @FocusState private var typing: Bool
    @Environment(\.dynamicTypeSize) private var typeSize
    @State private var ordering = false
    @State private var held: String? // the app under the finger
    @State private var alone: Set<String> = [] // the ones that are on this device as apps of their own
    @State private var mine = false // the account, open
    private let order = Order.shared, who = Account.shared

    private var found: [SuiteApp] {
        let q = search.trimmingCharacters(in: .whitespaces)
        return q.isEmpty ? order.apps : order.apps.filter { [$0.name, $0.shortEn, $0.shortIt].contains { $0.localizedStandardContains(q) } }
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
                    if !ordering {
                        HStack(spacing: 0) {
                            sign("pencil", "Reorder the apps") { typing = false; search = ""; withAnimation { ordering = true } }
                            sign("questionmark.circle", "Guide", help)
                            if case .signed(let person) = who.state {
                                Button { typing = false; mine = true } label: { Face(person: person, size: 34).frame(width: 44, height: 44).contentShape(.rect) }.buttonStyle(.plain)
                                    .accessibilityLabel("Account").accessibilityValue(person?.name ?? "")
                                    .sheet(isPresented: $mine) { AccountView(person: person, settings: { account(.settings) }, savaccount: { account(.savaccount) }) }
                            }
                        }
                    }
                }
                .padding(.leading, 8)
                if ordering { how } else {
                    if who.state == .out, search.isEmpty { SignInCard(signIn: signIn).frame(maxWidth: .infinity) }
                    field
                }
                LazyVGrid(columns: [GridItem(.adaptive(minimum: typeSize.isAccessibilitySize ? 160 : 100), spacing: 8, alignment: .top)], spacing: 8) {
                    ForEach(found) { app in
                        if ordering { movable(app) } else { Button { go(app) } label: { Tile(app: app, alone: alone.contains(app.id)) }.buttonStyle(Press()) }
                    }
                }
                if found.isEmpty { ContentUnavailableView.search(text: search) }
                if !ordering, !alone.isEmpty {
                    Label { Text("Installed: it opens in its own app") } icon: { Mark() }.font(.footnote).foregroundStyle(Color("Muted")).padding(.leading, 8).accessibilityHidden(true)
                }
            }
            .padding(.horizontal, 12).padding(.top, 12).padding(.bottom, 24)
            .frame(maxWidth: 1080).frame(maxWidth: .infinity)
        }
        .safeAreaInset(edge: .bottom) {
            if ordering { // always in sight, however long the grid is
                Button { withAnimation { ordering = false } } label: { Text("Done").font(.body.weight(.semibold)).frame(maxWidth: 420, minHeight: 36) }
                    .buttonStyle(.borderedProminent).buttonBorderShape(.capsule).padding(.horizontal, 16).padding(.vertical, 8)
                    .keyboardShortcut(.cancelAction)
            }
        }
        .background(Color("HomeBackground"))
        .scrollDismissesKeyboard(.immediately)
        .onDrop(of: [.text], delegate: Move(held: $held)) // let go between two tiles
        .onAppear(perform: look)
        .onReceive(NotificationCenter.default.publisher(for: UIApplication.didBecomeActiveNotification)) { _ in look() }
        .onReceive(NotificationCenter.default.publisher(for: Session.changed)) { _ in look() }
    }

    /// An app may have been installed or removed, and the order changed elsewhere.
    private func look() {
        alone = Suite.single.filter { Place.own($0, nil).map(UIApplication.shared.canOpenURL) ?? false }
        Task { await who.pull() }
        Task { await order.pull() }
    }

    private func sign(_ symbol: String, _ label: LocalizedStringKey, _ action: @escaping () -> Void) -> some View {
        Button(action: action) { Image(systemName: symbol).font(.title2).foregroundStyle(Color("Title")).frame(width: 44, height: 44).contentShape(.rect) }.buttonStyle(.plain).accessibilityLabel(label)
    }

    private var how: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("Hold an app and drag it where you want it. The order is the same in all of SavOffice, on the web too, and it is kept with your account.").font(.footnote).foregroundStyle(Color("Muted"))
            Button { withAnimation { order.alphabetical() } } label: { Label("Alphabetical order", systemImage: "textformat.abc").font(.subheadline.weight(.medium)).frame(minHeight: 44).contentShape(.rect) }.disabled(order.ids.isEmpty)
        }
        .padding(.horizontal, 8)
    }

    private func movable(_ app: SuiteApp) -> some View {
        Tile(app: app, alone: false)
            .overlay(alignment: .topTrailing) { Image(systemName: "line.3.horizontal").font(.caption2.weight(.semibold)).foregroundStyle(Color("Muted")).padding(10) }
            .opacity(held == app.id ? 0.35 : 1)
            .contentShape(.dragPreview, .rect(cornerRadius: 20))
            .onDrag { held = app.id; return NSItemProvider(object: app.id as NSString) }
            .onDrop(of: [.text], delegate: Move(held: $held, over: app.id))
            .accessibilityAction(named: "Move before") { order.step(app.id, by: -1) }
            .accessibilityAction(named: "Move after") { order.step(app.id, by: 1) }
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

/// The tiles make room while one of them passes over.
private struct Move: DropDelegate {
    @Binding var held: String?
    var over: String?

    func dropEntered(info: DropInfo) {
        guard let held, let over, held != over else { return }
        withAnimation(.snappy(duration: 0.25)) { Order.shared.move(held, to: over) }
    }
    func validateDrop(info: DropInfo) -> Bool { held != nil }
    func dropUpdated(info: DropInfo) -> DropProposal? { DropProposal(operation: .move) }
    func performDrop(info: DropInfo) -> Bool { held = nil; return true }
}

/// On this device as an app of its own.
private struct Mark: View {
    var body: some View { Image(systemName: "checkmark.circle.fill").symbolRenderingMode(.palette).foregroundStyle(.white, Color("AccentColor")) }
}

private struct Tile: View {
    let app: SuiteApp, alone: Bool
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
        .overlay(alignment: .topTrailing) { if alone { Mark().font(.footnote).padding(8) } }
        .contentShape(.rect(cornerRadius: 20))
        .accessibilityElement(children: .ignore).accessibilityLabel("\(app.name), \(app.short)").accessibilityValue(alone ? Text("Installed") : Text(verbatim: ""))
    }
}

struct Press: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.scaleEffect(configuration.isPressed ? 0.96 : 1).opacity(configuration.isPressed ? 0.8 : 1)
            .animation(.easeOut(duration: 0.12), value: configuration.isPressed)
    }
}
