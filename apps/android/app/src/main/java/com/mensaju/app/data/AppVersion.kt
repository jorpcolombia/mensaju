package com.mensaju.app.data

import kotlinx.serialization.Serializable

/** `GET /app-config` (`AppConfigResponse` in packages/shared-types): which builds the server still serves. */
@Serializable
data class AppConfigResponse(val android: AndroidAppConfig = AndroidAppConfig())

@Serializable
data class AndroidAppConfig(
    val minVersionCode: Int = 0,
    val latestVersionCode: Int = 0,
    val updateUrl: String? = null,
)

/** The body of `426 app_outdated`: this build is below the minimum. */
@Serializable
data class AppOutdatedBody(val minVersionCode: Int = 0, val updateUrl: String? = null)

/** Whether this build must update (a screen that blocks the app), should (a banner) or is current. */
sealed interface AppUpdate {
    data object None : AppUpdate
    data class Recommended(val url: String) : AppUpdate
    data class Required(val url: String) : AppUpdate
}

/** Where to update when the server doesn't say: the app's Play Store page. */
const val DEFAULT_UPDATE_URL = "https://play.google.com/store/apps/details?id=com.mensaju.app"

fun appUpdate(config: AndroidAppConfig, versionCode: Int): AppUpdate {
    val url = config.updateUrl?.takeIf { it.isNotBlank() } ?: DEFAULT_UPDATE_URL
    return when {
        versionCode < config.minVersionCode -> AppUpdate.Required(url)
        versionCode < config.latestVersionCode -> AppUpdate.Recommended(url)
        else -> AppUpdate.None
    }
}

suspend fun Api.appConfig(): AppConfigResponse = get("/app-config")
