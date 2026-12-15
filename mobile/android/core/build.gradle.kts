// SavOffice for Android — what the 20 apps have in common (see ../README.md). A library: every app includes it from its
// own settings.gradle.kts (project(":core").projectDir = file("../core")) and overrides its savoffice_* resources.
plugins {
    id("com.android.library")
}

android {
    namespace = "com.saverio.savoffice"
    compileSdk = 36

    defaultConfig {
        minSdk = 24
        consumerProguardFiles("consumer-rules.pro")
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    // the script given to every page before its own (window.launchQueue, the SavOffice button, saving files): only the
    // pages of savoffice.eu get it (WebViewCompat.addDocumentStartJavaScript)
    implementation("androidx.webkit:webkit:1.14.0")
}
