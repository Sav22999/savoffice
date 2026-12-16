// SavOffice, the app with all the others in it: its screens (see ../README.md). Only savoffice/ includes it.
plugins {
    id("com.android.library")
}

android {
    namespace = "com.saverio.savoffice.hub"
    compileSdk = 36

    defaultConfig {
        minSdk = 24
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation(project(":core"))
}
