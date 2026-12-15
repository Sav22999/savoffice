// Written by mobile/android/generate.mjs: do not edit by hand.
pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "SavPresentations"
include(":app")
// what the apps of SavOffice have in common (../core)
include(":core")
project(":core").projectDir = file("../core")
