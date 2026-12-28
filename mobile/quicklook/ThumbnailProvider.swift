import QuickLookThumbnailing
import WebKit

/// The small picture of a file of SavOffice: its first page, in Files, in the Finder and on the desktop.
@objc(ThumbnailProvider)
final class ThumbnailProvider: QLThumbnailProvider {
    override func provideThumbnail(for request: QLFileThumbnailRequest, _ handler: @escaping (QLThumbnailReply?, Error?) -> Void) {
        let url = request.fileURL, most = request.maximumSize, least = request.minimumSize
        Task { @MainActor in
            do {
                let (picture, shape) = try await Painter.shared.draw(url)
                // as large as it may be, in the shape of the page
                let k = min(most.width / shape.width, most.height / shape.height)
                let size = CGSize(width: max(least.width, (shape.width * k).rounded(.down)), height: max(least.height, (shape.height * k).rounded(.down)))
                let reply = QLThumbnailReply(contextSize: size) { (context: CGContext) -> Bool in
                    let box = context.boundingBoxOfClipPath
                    context.setFillColor(CGColor(gray: 1, alpha: 1))
                    context.fill(box)
                    context.interpolationQuality = .high
                    context.draw(picture, in: box)
                    return true
                }
                handler(reply, nil)
            } catch { // the icon of the format instead
                PreviewPage.log.error("no thumbnail for \(url.pathExtension, privacy: .public): \(error, privacy: .public)")
                handler(nil, error)
            }
        }
    }
}

/// Draws the files one at a time, all in the same page: a folder asks for all of its files at once, and to open the page is
/// what takes long (the system gives an extension of this kind little of the processor).
@MainActor
private final class Painter {
    static let shared = Painter()
    /// The width the page is laid out at: that of the cards of SavDrive; and the tallest it may be, a sheet of A4.
    private static let width: CGFloat = 400, tallest: CGFloat = 1.42
    private var page: PreviewPage?, drawn = 0, busy = false, waiting: [CheckedContinuation<Void, Never>] = []

    func draw(_ url: URL) async throws -> (CGImage, CGSize) {
        let asked = Date()
        if busy { await withCheckedContinuation { waiting.append($0) } }
        busy = true
        defer { if waiting.isEmpty { busy = false } else { waiting.removeFirst().resume() } }

        let mine = Date()
        let data = try PreviewPage.read(url)
        if drawn >= 60 { page = nil } // a new page now and then: what the old one kept goes with it
        if page == nil {
            page = try PreviewPage(name: nil, size: CGSize(width: Self.width, height: Self.width * Self.tallest))
            drawn = 0
        }
        guard let page, await page.open() else {
            self.page = nil
            throw CocoaError(.featureUnsupported)
        }
        drawn += 1
        let opened = Date()
        let id = UUID().uuidString, name = url.lastPathComponent
        page.files = [id: data]
        let said: PreviewPage.Said? = await withCheckedContinuation { done in
            var once: CheckedContinuation<PreviewPage.Said?, Never>? = done
            let answer = { (s: PreviewPage.Said?) in
                once?.resume(returning: s)
                once = nil
            }
            page.said = { s in if s == nil || s?.id == id { answer(s) } }
            // awaited: WebKit puts a page nobody sees to sleep as soon as nothing is asked of it
            page.web.callAsyncJavaScript("await drawThumb(name, id)", arguments: ["name": name, "id": id], in: nil, in: .page)
            DispatchQueue.main.asyncAfter(deadline: .now() + 12) { answer(nil) }
        }
        page.files = [:]
        guard let said else {
            self.page = nil // it did not answer: the next file gets a new one
            throw CocoaError(.featureUnsupported)
        }
        guard said.ok else { throw CocoaError(.fileReadCorruptFile) }
        let shape = CGSize(width: Self.width, height: min(max(said.height, Self.width * 0.5), Self.width * Self.tallest))
        let conf = WKSnapshotConfiguration()
        conf.rect = CGRect(origin: .zero, size: shape)
        let shot = try await page.web.takeSnapshot(configuration: conf)
        #if canImport(UIKit)
        let picture = shot.cgImage
        #else
        let picture = shot.cgImage(forProposedRect: nil, context: nil, hints: nil)
        #endif
        guard let picture else { throw CocoaError(.fileReadCorruptFile) }
        PreviewPage.log.info("\(url.pathExtension, privacy: .public): waited \(mine.timeIntervalSince(asked), format: .fixed(precision: 2)), page \(opened.timeIntervalSince(mine), format: .fixed(precision: 2)), drawn \(-opened.timeIntervalSinceNow, format: .fixed(precision: 2))")
        return (picture, shape)
    }
}
