plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
}

// Push through Firebase only works once the Firebase project's google-services.json is here
// (it is not committed). Without it the app still builds and notifies while it is running.
val hasFirebase = file("google-services.json").exists()
if (hasFirebase) apply(plugin = libs.plugins.google.services.get().pluginId)

fun setting(name: String): String = (findProperty(name) as String?)?.trim().orEmpty()

android {
    namespace = "com.mensaju.app"
    compileSdk {
        version = release(37) { minorApiLevel = 1 }
    }

    defaultConfig {
        applicationId = "com.mensaju.app"
        minSdk = 26
        targetSdk = 37
        versionCode = 2
        versionName = "0.2.0"
        buildConfigField("boolean", "HAS_FIREBASE", hasFirebase.toString())
    }

    // A real key comes from ~/.gradle/gradle.properties (mensaju.signing.*). Without one, release
    // builds are signed with the debug key: fine to install and try, not to publish.
    val releaseSigning = setting("mensaju.signing.storeFile").takeIf { it.isNotEmpty() }?.let { path ->
        signingConfigs.create("release") {
            storeFile = file(path)
            storePassword = setting("mensaju.signing.storePassword")
            keyAlias = setting("mensaju.signing.keyAlias")
            keyPassword = setting("mensaju.signing.keyPassword")
        }
    }

    buildTypes {
        debug {
            applicationIdSuffix = ".dev"
            buildConfigField("String", "BASE_URL", "\"${setting("mensaju.debug.baseUrl")}\"")
            buildConfigField("String", "CLERK_PUBLISHABLE_KEY", "\"${setting("mensaju.debug.clerkPublishableKey")}\"")
            resValue("string", "app_name", "Mensaju Dev")
        }
        release {
            // R8 shrinks and obfuscates; proguard-rules.pro keeps what reflection needs and drops Log.d/i/v.
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            buildConfigField("String", "BASE_URL", "\"${setting("mensaju.release.baseUrl")}\"")
            buildConfigField("String", "CLERK_PUBLISHABLE_KEY", "\"${setting("mensaju.release.clerkPublishableKey")}\"")
            resValue("string", "app_name", "Mensaju")
            signingConfig = releaseSigning ?: signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        compose = true
        buildConfig = true
        resValues = true
    }

    packaging {
        resources.excludes += setOf("/META-INF/{AL2.0,LGPL2.1}", "META-INF/DEPENDENCIES", "META-INF/INDEX.LIST")
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.lifecycle.process)
    implementation(libs.androidx.navigation.compose)
    implementation(libs.androidx.exifinterface)

    implementation(platform(libs.compose.bom))
    implementation(libs.compose.ui)
    implementation(libs.compose.ui.tooling.preview)
    implementation(libs.compose.material3)
    implementation(libs.compose.material.icons)
    debugImplementation(libs.compose.ui.tooling)

    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.kotlinx.coroutines.play.services)
    implementation(libs.kotlinx.serialization.json)
    implementation(libs.okhttp)

    implementation(libs.coil.compose)
    implementation(libs.coil.network.okhttp)
    implementation(libs.coil.video)
    implementation(libs.coil.svg)
    implementation(libs.coil.gif)
    implementation(libs.media3.exoplayer)
    implementation(libs.media3.ui.compose)

    implementation(libs.ably.device)
    implementation(libs.clerk.api)
    // Scans the QR of `/account` to sign in; Google Play services shows the camera, so no permission is asked.
    implementation(libs.code.scanner)

    implementation(platform(libs.firebase.bom))
    implementation(libs.firebase.messaging)

    testImplementation(libs.junit)
    testImplementation(libs.kotlinx.coroutines.test)
}
