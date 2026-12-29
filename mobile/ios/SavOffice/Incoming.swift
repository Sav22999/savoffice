import Foundation
import UniformTypeIdentifiers

/// A file opened with SavOffice ("Open in", the Files app): a copy of its own, read by the page a piece at a time.
struct Incoming {
    let id = UUID().uuidString
    let url: URL, name: String, type: String, size: Int, modified: Date

    private static var folder: URL { FileManager.default.temporaryDirectory.appendingPathComponent("incoming") }

    /// At the start: what was left by the last time.
    static func sweep() { try? FileManager.default.removeItem(at: folder) }

    init?(copying source: URL) {
        let scoped = source.startAccessingSecurityScopedResource()
        defer { if scoped { source.stopAccessingSecurityScopedResource() } }
        name = source.lastPathComponent
        let dir = Self.folder.appendingPathComponent(id)
        url = dir.appendingPathComponent(name)
        let files = FileManager.default
        do {
            try files.createDirectory(at: dir, withIntermediateDirectories: true)
            try files.copyItem(at: source, to: url)
            let about = try url.resourceValues(forKeys: [.fileSizeKey, .contentModificationDateKey, .isDirectoryKey])
            guard about.isDirectory != true else { return nil }
            size = about.fileSize ?? 0
            modified = about.contentModificationDate ?? Date()
        } catch { return nil }
        type = UTType(filenameExtension: url.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        // the system leaves its copy in Documents/Inbox
        if source.path.contains("/Documents/Inbox/") { try? files.removeItem(at: source) }
    }

    /// The apps that open it: only its own for a file of the suite (.savtas: SavTasks).
    var apps: [SuiteApp] {
        if let mine = Suite.alone { return [mine] }
        let ext = url.pathExtension.lowercased(), apps = (Suite.opens[ext] ?? []).compactMap(Suite.app)
        if let first = apps.first, ext.hasPrefix("sav"), first.id.hasPrefix(ext) { return [first] }
        return apps
    }
    var forPage: [String: Any] { ["id": id, "name": name, "type": type, "size": size, "mtime": Int(modified.timeIntervalSince1970 * 1000)] }

    func piece(at offset: Int, size: Int) -> String? {
        guard offset >= 0, size > 0, let h = try? FileHandle(forReadingFrom: url) else { return nil }
        defer { try? h.close() }
        do {
            try h.seek(toOffset: UInt64(offset))
            return (try h.read(upToCount: size) ?? Data()).base64EncodedString()
        } catch { return nil }
    }
}
