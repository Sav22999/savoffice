import Foundation
import LocalAuthentication
import Security

/// The Vault opened with Face ID or Touch ID. The master key stays in the keychain of this device, in an item that wants the
/// face or the finger, never leaves the device (no iCloud, no backup) and is lost when a face or a finger is added.
enum Vault {
    private static let service = "savoffice-vault", idKey = "vault-id"
    struct Answer { let status: String, data: String }

    static var can: Bool { LAContext().canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: nil) }

    /// The id of the Vault kept here, or "".
    static var id: String {
        guard let id = UserDefaults.standard.string(forKey: idKey) else { return "" }
        let quiet = LAContext()
        quiet.interactionNotAllowed = true
        let status = SecItemCopyMatching(query(id, [kSecUseAuthenticationContext: quiet, kSecReturnData: true]), nil)
        return status == errSecSuccess || status == errSecInteractionNotAllowed ? id : ""
    }

    private static func query(_ id: String?, _ more: [CFString: Any] = [:]) -> CFDictionary {
        var q: [CFString: Any] = [kSecClass: kSecClassGenericPassword, kSecAttrService: service]
        if let id { q[kSecAttrAccount] = id }
        return q.merging(more) { $1 } as CFDictionary
    }

    static func forget() {
        SecItemDelete(query(nil))
        UserDefaults.standard.removeObject(forKey: idKey)
    }

    static func keep(id: String, secret: String, title: String, cancel: String) async -> Answer {
        guard !id.isEmpty, !secret.isEmpty else { return Answer(status: "failed", data: "") }
        let (context, refused) = await ask(title, cancel)
        guard let context else { return refused }
        forget()
        guard let access = SecAccessControlCreateWithFlags(nil, kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly, .biometryCurrentSet, nil),
              SecItemAdd(query(id, [kSecValueData: Data(secret.utf8), kSecAttrAccessControl: access, kSecUseAuthenticationContext: context]), nil) == errSecSuccess
        else { return Answer(status: "failed", data: "") }
        UserDefaults.standard.set(id, forKey: idKey)
        return Answer(status: "ok", data: "")
    }

    static func open(id: String, title: String, cancel: String) async -> Answer {
        guard !id.isEmpty, self.id == id else { return Answer(status: "gone", data: "") }
        let (context, refused) = await ask(title, cancel)
        guard let context else { return refused }
        var out: CFTypeRef?
        switch SecItemCopyMatching(query(id, [kSecReturnData: true, kSecUseAuthenticationContext: context]), &out) {
        case errSecSuccess:
            guard let data = out as? Data, let secret = String(data: data, encoding: .utf8) else { return Answer(status: "failed", data: "") }
            return Answer(status: "ok", data: secret)
        case errSecItemNotFound:
            forget()
            return Answer(status: "gone", data: "")
        default:
            return Answer(status: "failed", data: "")
        }
    }

    /// The window of iOS: the context it unlocked, or why it did not.
    private static func ask(_ title: String, _ cancel: String) async -> (LAContext?, Answer) {
        let context = LAContext()
        context.localizedFallbackTitle = "" // the PIN of the Vault is asked by the page
        if !cancel.isEmpty { context.localizedCancelTitle = cancel }
        do {
            _ = try await context.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, localizedReason: title.isEmpty ? "SavOffice" : title)
            return (context, Answer(status: "ok", data: ""))
        } catch {
            let closed: [LAError.Code] = [.userCancel, .systemCancel, .appCancel, .userFallback]
            return (nil, Answer(status: closed.contains((error as? LAError)?.code ?? .invalidContext) ? "cancelled" : "failed", data: ""))
        }
    }
}
