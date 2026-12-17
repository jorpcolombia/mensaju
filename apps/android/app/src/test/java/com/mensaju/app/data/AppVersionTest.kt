package com.mensaju.app.data

import org.junit.Assert.assertEquals
import org.junit.Test

class AppVersionTest {
    private val url = "https://example.test/app"

    @Test
    fun belowTheMinimumMustUpdate() {
        assertEquals(AppUpdate.Required(url), appUpdate(AndroidAppConfig(minVersionCode = 3, latestVersionCode = 5, updateUrl = url), 2))
    }

    @Test
    fun belowTheLatestIsAskedTo() {
        assertEquals(AppUpdate.Recommended(url), appUpdate(AndroidAppConfig(minVersionCode = 3, latestVersionCode = 5, updateUrl = url), 3))
    }

    @Test
    fun currentBuildsAndAnUnsetConfigAreLeftAlone() {
        assertEquals(AppUpdate.None, appUpdate(AndroidAppConfig(minVersionCode = 3, latestVersionCode = 5, updateUrl = url), 5))
        assertEquals(AppUpdate.None, appUpdate(AndroidAppConfig(), 1))
    }

    @Test
    fun withoutAnUrlGoesToThePlayStore() {
        assertEquals(AppUpdate.Required(DEFAULT_UPDATE_URL), appUpdate(AndroidAppConfig(minVersionCode = 2, updateUrl = ""), 1))
    }
}
