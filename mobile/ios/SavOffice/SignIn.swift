import SwiftUI
import UIKit

/// How the person asked to sign in, from the first screen.
enum SignIn { case savaccount, email, new }

/// Signing in without going through an app: the sign-in of SavDrive (the same of SavOffice for the computer), which is the one of
/// the whole suite, in a window over the grid. It shows SavOffice, and closes by itself when it is done: the session goes to
/// every app (Session).
final class SignInController: UINavigationController {
    static let slug = "savdrive"
    /// The app that lends its page and its store, with the name and the ground of SavOffice.
    private static let host = SuiteApp(id: slug, name: "SavOffice", shortEn: "", shortIt: "", color: 0x6A3FE0, background: 0xF6F4F9)

    init(_ how: SignIn, shell: Shell, at url: URL? = nil) {
        let page = PageController(app: Self.host, shell: shell, signing: how)
        super.init(rootViewController: page)
        page.navigationItem.leftBarButtonItem = UIBarButtonItem(systemItem: .cancel, primaryAction: UIAction { [weak self] _ in self?.dismiss(animated: true) })
        let bar = UINavigationBarAppearance()
        bar.configureWithTransparentBackground()
        navigationBar.standardAppearance = bar
        navigationBar.scrollEdgeAppearance = bar
        navigationBar.tintColor = UIColor(named: "AccentColor")
        page.edgesForExtendedLayout = [] // the page starts under the bar, which says whose page it is (PageController)
        view.backgroundColor = UIColor(named: "HomeBackground")
        modalPresentationStyle = .formSheet
        preferredContentSize = CGSize(width: 560, height: 780)
        if let url { page.finish(url) } else { page.load(URL(string: "\(Suite.origin)/\(Self.slug)/#/\(how == .new ? "signup" : "signin")")!) }
    }
    required init?(coder: NSCoder) { fatalError() }

    /// Added to the page: the logo and the colours of SavOffice, no way into SavDrive (its bar is the one of the window), and back to the sign-in when SavAccount
    /// was cancelled.
    static let script = """
    if (/^\\/\(slug)\\/(index\\.\\w+)?$/.test(location.pathname)) {
      const here = () => /^#\\/(signin|signup)/.test(location.hash);
      if (!here()) history.replaceState(history.state, '', location.pathname + location.search + '#/signin');
      addEventListener('hashchange', (e) => {
        if (here()) return;
        if (/^#\\/(welcome)?$/.test(location.hash)) webkit.messageHandlers.savoffice.postMessage({ name: 'signed' }).catch(() => {});
      }, true);
      const style = document.createElement('style');
      style.textContent = `:root .authp>.ltop{display:none!important} body:not(:has(.authp,dialog,sav-dialog)){visibility:hidden}
        :root .authp .aw::before,:root .authp .amain:has(>.acard)::before{background-image:url(/icons/favicon.svg)!important}
        .sav-theme-light,.sav-theme-auto,:root:not(.sav-theme-dark){--sav-color-primary:#6a3fe0!important;--sav-color-on-primary:#fff!important;--sav-color-bg:#f6f4f9!important;--sav-color-surface-2:#ebe7f5!important}
        .sav-theme-dark{--sav-color-primary:#b9a2ff!important;--sav-color-on-primary:#1d1038!important;--sav-color-bg:#14161b!important}
        @media (prefers-color-scheme:dark){:root:not(.sav-theme-light){--sav-color-primary:#b9a2ff!important;--sav-color-on-primary:#1d1038!important;--sav-color-bg:#14161b!important;--sav-color-surface-2:#292433!important}}`;
      document.documentElement.append(style);
    }
    """

    /// The address of SavAccount for this sign-in, asked as the button of the page does (../../../identity/identity.js).
    static let start = """
    const r = await fetch('api/index.php?r=auth.sav.start', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-Lang': lang }, body: '{"mode":"login"}' });
    return (await r.json()).url || '';
    """
}

/// On the first screen, while nobody is signed in.
struct SignInCard: View {
    let signIn: (SignIn) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 3) {
                Text("One account for all the apps").font(.headline).foregroundStyle(Color("Title")).accessibilityAddTraits(.isHeader)
                Text("Sign in once: it works in every app of SavOffice.").font(.subheadline).foregroundStyle(Color("Muted"))
            }
            Button { signIn(.savaccount) } label: {
                HStack(spacing: 10) {
                    Image("SavAccount").resizable().scaledToFit().frame(width: 22, height: 22).accessibilityHidden(true)
                    Text("Continue with SavAccount").font(.body.weight(.semibold)).multilineTextAlignment(.center)
                }
                .foregroundStyle(.white).padding(.horizontal, 12).padding(.vertical, 8).frame(maxWidth: .infinity, minHeight: 50)
                .background(Color(red: 0.07, green: 0.11, blue: 0.2), in: .rect(cornerRadius: 14))
            }
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 8) { other("Sign in with email", .email); other("Create an account", .new) }
                VStack(spacing: 8) { other("Sign in with email", .email); other("Create an account", .new) }
            }
        }
        .buttonStyle(Press())
        .padding(16)
        .frame(maxWidth: 560, alignment: .leading)
        .background(Color("Surface"), in: .rect(cornerRadius: 20))
    }

    private func other(_ label: LocalizedStringKey, _ how: SignIn) -> some View {
        Button { signIn(how) } label: {
            Text(label).font(.subheadline.weight(.medium)).foregroundStyle(Color("AccentColor")).fixedSize(horizontal: true, vertical: false)
                .padding(.horizontal, 6).frame(maxWidth: .infinity, minHeight: 46)
                .background(Color("AccentColor").opacity(0.12), in: .rect(cornerRadius: 14))
        }
    }
}

/// The picture of the account, or its initials.
struct Face: View {
    let person: Account.Person?, size: CGFloat

    var body: some View {
        ZStack {
            Circle().fill(Color("AccentColor").opacity(0.16))
            if let p = person, !p.initials.isEmpty { Text(p.initials).font(.system(size: size * 0.4, weight: .semibold, design: .rounded)).foregroundStyle(Color("AccentColor")) }
            else { Image(systemName: "person.fill").font(.system(size: size * 0.45)).foregroundStyle(Color("AccentColor")) }
            if let url = person?.face { AsyncImage(url: url) { $0.resizable().scaledToFill() } placeholder: { Color.clear } }
        }
        .frame(width: size, height: size).clipShape(.circle)
    }
}

/// The account, from its picture on the first screen.
struct AccountView: View {
    let person: Account.Person?
    let settings: () -> Void, savaccount: () -> Void
    @State private var asking = false
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            List {
                Section {
                    VStack(spacing: 6) {
                        Face(person: person, size: 72).accessibilityHidden(true)
                        if let person {
                            Text(person.name).font(.title3.weight(.semibold)).multilineTextAlignment(.center)
                            Text(person.email).font(.subheadline).foregroundStyle(.secondary).textSelection(.enabled)
                        }
                        Text("The same account in every app of SavOffice").font(.footnote).foregroundStyle(.secondary).multilineTextAlignment(.center)
                    }
                    .frame(maxWidth: .infinity)
                    .listRowBackground(Color.clear)
                }
                Section {
                    row("Account settings", "gearshape", settings)
                    if person?.savLinked == true { row("SavAccount", "person.badge.key", savaccount) }
                }
                Section {
                    Button("Sign out", role: .destructive) { asking = true }.frame(maxWidth: .infinity)
                        .confirmationDialog("Sign out of SavOffice?", isPresented: $asking, titleVisibility: .visible) {
                            Button("Sign out", role: .destructive) { dismiss(); Task { await Account.shared.signOut() } }
                        } message: { Text("You will be signed out of every app in SavOffice on this device.") }
                }
            }
            .navigationTitle("Account").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } } }
        }
        .presentationDetents([.medium, .large])
    }

    private func row(_ label: LocalizedStringKey, _ symbol: String, _ action: @escaping () -> Void) -> some View {
        Button { dismiss(); action() } label: { Label(label, systemImage: symbol).foregroundStyle(Color("Title")).frame(maxWidth: .infinity, alignment: .leading).contentShape(.rect) }
    }
}
