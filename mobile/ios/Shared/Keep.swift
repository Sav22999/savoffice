import Foundation
import Security

/// What the app leaves for its widgets: the session, to ask the site for what they show, and the last apps used. It is in
/// the keychain of this device, in a group that only the app and its widgets share, and it goes away at sign-out.
struct Kept: Codable, Equatable {
    var token = "", last: [String] = []
    #if DEBUG
    var origin: String? // a test server instead of the site, only in builds for development
    #endif
}

enum Keep {
    /// $(AppIdentifierPrefix)<app>.shared, written in every Info.plist by generate.mjs.
    private static let group = Bundle.main.object(forInfoDictionaryKey: "SavOfficeGroup") as? String ?? ""
    private static var item: [CFString: Any] { [kSecClass: kSecClassGenericPassword, kSecAttrService: "savoffice-widgets", kSecAttrAccount: "kept", kSecAttrAccessGroup: group, kSecUseDataProtectionKeychain: true] }

    static var now: Kept {
        var out: CFTypeRef?
        guard SecItemCopyMatching(item.merging([kSecReturnData: true]) { $1 } as CFDictionary, &out) == errSecSuccess, let data = out as? Data else { return Kept() }
        return (try? JSONDecoder().decode(Kept.self, from: data)) ?? Kept()
    }

    /// True when something changed.
    @discardableResult
    static func write(_ change: (inout Kept) -> Void) -> Bool {
        let old = now
        var next = old
        change(&next)
        guard next != old, let data = try? JSONEncoder().encode(next) else { return false }
        // read by the widgets also while the screen is locked, never in a backup or on another device
        let value: [CFString: Any] = [kSecValueData: data, kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly]
        if SecItemUpdate(item as CFDictionary, value as CFDictionary) == errSecItemNotFound { return SecItemAdd(item.merging(value) { $1 } as CFDictionary, nil) == errSecSuccess }
        return true
    }
}
