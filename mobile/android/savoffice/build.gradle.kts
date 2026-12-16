// Written by mobile/android/generate.mjs: do not edit by hand.
plugins {
    id("com.android.application") version "8.11.1" apply false
    id("com.android.library") version "8.11.1" apply false
}

// -PbuildRoot=<folder>: everything is built there, outside the checkout (it reaches the web server, and the files Gradle
// keeps for a release build hold the passwords of the key); build.sh always gives it. The common code is built inside
// this app's build folder: two apps never write the same files.
val buildRoot = providers.gradleProperty("buildRoot").orNull
if (buildRoot != null) {
    allprojects { layout.buildDirectory.set(file("$buildRoot/${rootProject.name}/${project.name}")) }
} else {
    project(":core") { layout.buildDirectory.set(rootProject.layout.buildDirectory.dir("core")) }
    project(":hub") { layout.buildDirectory.set(rootProject.layout.buildDirectory.dir("hub")) }
}
