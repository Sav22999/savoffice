import SwiftUI
import WidgetKit

/// The widgets of each app: every target has its own flag (generate.mjs). The ones of SavOffice are of the whole suite, the
/// ones of a single app are only in that app.
@main
struct Widgets: WidgetBundle {
    #if SAVSCORES
    var body: some Widget { ScoresWidget() }
    #elseif SAVDRIVE
    var body: some Widget { DriveWidget() }
    #elseif SAVREADS
    var body: some Widget { ReadsWidget() }
    #elseif SAVPHOTOS
    var body: some Widget { PhotosWidget() }
    #elseif SAVPODCASTS
    var body: some Widget { PodcastsWidget() }
    #elseif SAVAUTHENTICATOR
    var body: some Widget { AuthenticatorWidget() }
    #else
    var body: some Widget {
        TodayWidget()
        AppsWidget()
        OneAppWidget()
    }
    #endif
}
