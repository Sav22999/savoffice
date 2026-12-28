import QuickLook
import WebKit
#if canImport(UIKit)
import UIKit
typealias Controller = UIViewController
#else
import AppKit
import Quartz
typealias Controller = NSViewController
#endif

/// The preview of a file of SavOffice: in Files on iPhone and iPad, in the Finder (the space bar) on a Mac.
@objc(PreviewController)
final class PreviewController: Controller, QLPreviewingController {
    private var page: PreviewPage?

    #if canImport(AppKit) && !canImport(UIKit)
    override func loadView() { view = NSView(frame: NSRect(x: 0, y: 0, width: 760, height: 900)) }
    #endif

    /// The view is shown at once, with the page that opens in it: its spinner first, then the file, or why it cannot be shown.
    func preparePreviewOfFile(at url: URL) async throws {
        let page = try PreviewPage(name: url.lastPathComponent, size: view.bounds.size)
        page.files[""] = try PreviewPage.read(url)
        self.page = page
        #if canImport(UIKit)
        page.web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        page.web.isOpaque = false
        page.web.backgroundColor = .clear
        #else
        page.web.autoresizingMask = [.width, .height]
        preferredContentSize = NSSize(width: 760, height: 900)
        #endif
        page.web.frame = view.bounds
        view.addSubview(page.web)
    }
}
