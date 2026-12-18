package com.mensaju.app.data

import com.mensaju.app.BuildConfig
import java.io.IOException
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import okhttp3.Call
import okhttp3.Callback
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import kotlin.coroutines.resumeWithException

/**
 * An answer of the API that wasn't 2xx: `code` is its error code (`lib/errors.ts` in the web turns them into
 * text), `details` what some errors add (`waiting` of `409 phone_required`).
 */
class ApiException(val status: Int, val code: String, val details: JsonObject? = null) : IOException("API $status $code")

/**
 * The REST API of services/api, under `/api`. Every call carries the session of whoever uses the app:
 * a customer's JWT, or a fresh Clerk session token for a member of a team.
 */
class Api(
    private val sessions: SessionStore,
    private val staffToken: suspend () -> String?,
    private val onUnauthorized: () -> Unit,
    /** The server no longer serves this build (`426 app_outdated`); the argument is where to update. */
    private val onOutdated: (String?) -> Unit = {},
    /**
     * Calls with this token instead of the session's: the customer token of a member of a team, for what
     * organizations write to them (`AppContainer.ownApi`). No token, no `Authorization`.
     */
    private val fixedToken: (suspend () -> String?)? = null,
) {
    val baseUrl: String = BuildConfig.BASE_URL.trimEnd('/')

    val json = Json {
        ignoreUnknownKeys = true
        explicitNulls = false
        encodeDefaults = true
        coerceInputValues = true
    }

    val http: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .writeTimeout(5, TimeUnit.MINUTES)
        .build()

    /** The language of the phone among those the app is written in; the API remembers it from the `lang` cookie. */
    val language: String
        get() = com.mensaju.app.ui.appLanguage()

    /** A link the API returns relative to the site (stickers), made absolute. */
    fun absolute(url: String): String = if (url.startsWith("/")) "$baseUrl$url" else url

    suspend fun authorization(): String? = if (fixedToken != null) fixedToken.invoke() else when (val session = sessions.session.value) {
        is Session.Customer -> session.token
        Session.Staff -> staffToken()
        // Signing in: Clerk may already have a session (LoginViewModel asks who they are before choosing).
        Session.SignedOut -> staffToken()
    }

    suspend inline fun <reified T> get(path: String, query: Map<String, String?> = emptyMap()): T =
        decode(send("GET", path, query, null))

    suspend inline fun <reified B, reified T> post(path: String, body: B): T =
        decode(send("POST", path, emptyMap(), json.encodeToString(body)))

    suspend inline fun <reified B, reified T> put(path: String, body: B): T =
        decode(send("PUT", path, emptyMap(), json.encodeToString(body)))

    suspend inline fun <reified B, reified T> patch(path: String, body: B): T =
        decode(send("PATCH", path, emptyMap(), json.encodeToString(body)))

    /** For calls whose answer doesn't matter (204, `{ ok: true }`). */
    suspend fun call(method: String, path: String, body: String? = null) {
        send(method, path, emptyMap(), body ?: if (method == "GET" || method == "DELETE") null else "{}")
    }

    inline fun <reified T> decode(text: String): T = json.decodeFromString(text)

    suspend fun send(method: String, path: String, query: Map<String, String?>, body: String?): String {
        val url = "$baseUrl/api$path".toHttpUrl().newBuilder().apply {
            query.forEach { (key, value) -> if (value != null) addQueryParameter(key, value) }
        }.build()
        val auth = authorization()
        val request = Request.Builder()
            .url(url)
            .method(method, body?.toRequestBody(JSON))
            .header("Accept", "application/json")
            .header("Cookie", "lang=$language")
            // Which build is calling: installed apps lag behind the server, and this is how it can tell.
            .header("User-Agent", USER_AGENT)
            .apply { auth?.let { header("Authorization", "Bearer $it") } }
            .build()
        return withContext(Dispatchers.IO) {
            http.newCall(request).await().use { response ->
                val text = response.body.string()
                if (!response.isSuccessful) {
                    val error = runCatching { json.decodeFromString<ApiErrorBody>(text) }.getOrNull()
                    val code = error?.error ?: "http_${response.code}"
                    // Only for the token still in use: an answer to an older one (already replaced, or signed out) changes nothing.
                    if (response.code == 401 && (fixedToken != null || (auth != null && (sessions.session.value as? Session.Customer)?.token == auth))) onUnauthorized()
                    if (response.code == 426 && code == "app_outdated") {
                        onOutdated(runCatching { json.decodeFromString<AppOutdatedBody>(text).updateUrl }.getOrNull())
                    }
                    throw ApiException(response.code, code, error?.details)
                }
                text.ifEmpty { "{}" }
            }
        }
    }

    /** Puts a file where a presigned link says. */
    suspend fun upload(url: String, body: RequestBody) = withContext(Dispatchers.IO) {
        val request = Request.Builder().url(url).put(body).build()
        http.newCall(request).await().use { response ->
            if (!response.isSuccessful) throw ApiException(response.code, "upload_failed")
        }
    }

    companion object {
        val JSON = "application/json; charset=utf-8".toMediaType()
        val USER_AGENT = "Mensaju-Android/${BuildConfig.VERSION_NAME} (${BuildConfig.VERSION_CODE})"
    }
}

suspend fun Call.await(): Response = suspendCancellableCoroutine { continuation ->
    enqueue(object : Callback {
        override fun onResponse(call: Call, response: Response) = continuation.resume(response) { _, _, _ -> response.close() }
        override fun onFailure(call: Call, e: IOException) = continuation.resumeWithException(e)
    })
    continuation.invokeOnCancellation { runCatching { cancel() } }
}
