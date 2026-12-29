plugins {
    id("com.android.application")
}

android {
    namespace = "io.github.daegybyte.riddlegate"
    compileSdk = 36

    defaultConfig {
        applicationId = "io.github.daegybyte.riddlegate"
        minSdk = 30 // Android 11
        targetSdk = 36
        versionCode = 2
        versionName = "1.0.0"
    }

    // One game, two homes: the app ships the browser extension's own files, plus a few of its own.
    sourceSets["main"].assets.directories += listOf("src/main/web", "../../extension")
    androidResources {
        ignoreAssetsPattern = "!manifest.json:!background.js:!options.html:!options.js:!icons"
    }
}

dependencies {
    testImplementation("junit:junit:4.13.2")
}
