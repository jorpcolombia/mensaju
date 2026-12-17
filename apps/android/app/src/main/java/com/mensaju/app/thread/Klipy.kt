package com.mensaju.app.thread

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import coil3.compose.AsyncImage
import com.mensaju.app.R
import com.mensaju.app.data.KlipyConfigResponse
import com.mensaju.app.data.KlipyPick
import com.mensaju.app.data.Sticker
import com.mensaju.app.data.await
import com.mensaju.app.ui.errorText
import java.io.IOException
import java.util.Locale
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody

// KLIPY's GIFs and stickers (the web's `lib/klipy.ts` and `KlipyPicker.tsx`). KLIPY's terms want the
// app itself to search KLIPY and load its files, with nothing of ours in between and in the order
// KLIPY gives them: our server only hands out the key (`GET /stickers/klipy`) and keeps the address
// of what is sent.

/** "gifs" or "stickers", as KLIPY's paths name them. */
enum class KlipyKind(val path: String) { GIFS("gifs"), STICKERS("stickers") }

@Serializable
data class KlipyFile(val url: String, val width: Int = 0, val height: Int = 0)

@Serializable
data class KlipySize(val gif: KlipyFile? = null, val webp: KlipyFile? = null, val png: KlipyFile? = null)

@Serializable
data class KlipyFiles(val hd: KlipySize? = null, val md: KlipySize? = null, val sm: KlipySize? = null, val xs: KlipySize? = null)

@Serializable
data class KlipyItem(val slug: String, val title: String? = null, val type: String = "", val file: KlipyFiles? = null)

@Serializable
data class KlipyPageData(val data: List<KlipyItem> = emptyList(), val has_next: Boolean = false)

@Serializable
data class KlipyPage(val result: Boolean = false, val data: KlipyPageData? = null)

data class KlipyResults(val items: List<KlipyItem>, val hasNext: Boolean)

object Klipy {
    private const val API = "https://api.klipy.com/api/v1"
    /** G and PG only: these are conversations with businesses. */
    private const val CONTENT_FILTER = "medium"
    private const val PER_PAGE = 24

    private val json = Json { ignoreUnknownKeys = true; coerceInputValues = true; explicitNulls = false }

    /** Sharing outlives the sheet that sent it. */
    private val background = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    /** A page of KLIPY's answer, as it gives it. */
    fun parse(body: String): KlipyResults {
        val page = json.decodeFromString<KlipyPage>(body)
        val data = page.data
        if (!page.result || data == null) throw IOException("klipy_unavailable")
        return KlipyResults(data.data, data.has_next)
    }

    /** The phone's country, as KLIPY's `locale` wants it (es-CO → co), when it has one. */
    private fun locale(): String? = Locale.getDefault().country.takeIf { Regex("^[A-Za-z]{2}$").matches(it) }?.lowercase()

    suspend fun search(http: OkHttpClient, config: KlipyConfigResponse, kind: KlipyKind, q: String, page: Int): KlipyResults {
        val key = config.appKey ?: throw IOException("klipy_unavailable")
        val url = "$API/".toHttpUrl().newBuilder()
            .addPathSegment(key)
            .addPathSegment(kind.path)
            .addPathSegment(if (q.isEmpty()) "trending" else "search")
            .addQueryParameter("page", page.toString())
            .addQueryParameter("per_page", PER_PAGE.toString())
            .addQueryParameter("customer_id", config.customerId)
            .addQueryParameter("content_filter", CONTENT_FILTER)
            .apply {
                locale()?.let { addQueryParameter("locale", it) }
                if (q.isNotEmpty()) addQueryParameter("q", q)
            }
            .build()
        return withContext(Dispatchers.IO) {
            http.newCall(Request.Builder().url(url).header("Accept", "application/json").build()).await().use { response ->
                if (!response.isSuccessful) throw IOException("klipy_unavailable")
                parse(response.body.string())
            }
        }
    }

    /** Tells KLIPY what was sent, which it uses to rank. Best effort: sending never waits for it. */
    fun share(http: OkHttpClient, config: KlipyConfigResponse, kind: KlipyKind, slug: String, q: String) {
        val key = config.appKey ?: return
        val url = "$API/".toHttpUrl().newBuilder()
            .addPathSegment(key).addPathSegment(kind.path).addPathSegment("share").addPathSegment(slug)
            .build()
        val body = buildJsonObject {
            put("customer_id", config.customerId)
            put("q", q)
        }.toString().toRequestBody(com.mensaju.app.data.Api.JSON)
        background.launch {
            runCatching { http.newCall(Request.Builder().url(url).post(body).build()).await().close() }
        }
    }

    /** The file shown in the picker, small. */
    fun thumb(item: KlipyItem): KlipyFile? {
        val size = item.file?.sm ?: item.file?.xs ?: item.file?.md
        return size?.webp ?: size?.gif ?: size?.png
    }

    /** What goes in the message: medium size, animated WebP (a GIF where there is none). */
    fun pick(item: KlipyItem, kind: KlipyKind): KlipyPick? {
        val size = item.file?.md ?: item.file?.sm ?: item.file?.hd
        val file = size?.webp ?: size?.gif ?: size?.png ?: return null
        return KlipyPick(
            type = if (kind == KlipyKind.GIFS) "gif" else "sticker",
            slug = item.slug,
            title = item.title?.trim()?.take(120)?.ifEmpty { null },
            url = file.url,
            width = file.width.takeIf { it > 0 },
            height = file.height.takeIf { it > 0 },
        )
    }

    /** How a pick shows in the thread while it is being sent: as the server will give it back. */
    fun asSticker(pick: KlipyPick) = Sticker(
        id = "klipy:${pick.slug}",
        url = pick.url,
        label = pick.title ?: if (pick.type == "gif") "GIF" else "Sticker",
        animated = true,
        provider = "klipy",
        gif = pick.type == "gif",
        width = pick.width,
        height = pick.height,
    )
}

/**
 * GIFs and stickers from KLIPY, in their own tab of the sticker sheet: KLIPY's terms keep its results
 * apart from other stickers and in the order it gives them, and want "Search KLIPY" in the search box.
 */
@Composable
fun KlipyPicker(vm: ThreadViewModel, onPicked: () -> Unit) {
    val context = LocalContext.current
    val http = vm.http
    val keyboard = LocalSoftwareKeyboardController.current
    var config by remember { mutableStateOf<KlipyConfigResponse?>(null) }
    var kind by remember { mutableStateOf(KlipyKind.GIFS) }
    var q by remember { mutableStateOf("") }
    var query by remember { mutableStateOf("") }
    val items = remember { mutableStateListOf<KlipyItem>() }
    var page by remember { mutableIntStateOf(1) }
    var hasNext by remember { mutableStateOf(false) }
    var loading by remember { mutableStateOf(false) }
    var problem by remember { mutableStateOf<String?>(null) }
    var attempt by remember { mutableIntStateOf(0) }
    val grid = rememberLazyGridState()
    val failed = stringResource(R.string.klipy_failed)

    fun restart() {
        items.clear()
        page = 1
        hasNext = false
    }

    LaunchedEffect(attempt) {
        if (config != null) return@LaunchedEffect
        runCatching { vm.klipyConfig() }
            .onSuccess { config = it }
            .onFailure { problem = errorText(context, it) }
    }

    // Searching waits until the person stops typing.
    LaunchedEffect(q) {
        delay(350)
        if (q.trim() != query) {
            query = q.trim()
            restart()
        }
    }

    LaunchedEffect(config, kind, query, page, attempt) {
        val current = config ?: return@LaunchedEffect
        if (current.appKey == null) return@LaunchedEffect
        if (page == 1) grid.scrollToItem(0)
        loading = true
        problem = null
        try {
            val found = Klipy.search(http, current, kind, query, page)
            // Only what KLIPY sends as content: ads are off for this app.
            val content = found.items.filter { it.type != "ad" }
            if (page == 1) items.clear()
            items.addAll(content.filter { item -> items.none { it.slug == item.slug } })
            hasNext = found.hasNext
        } catch (e: IOException) {
            problem = failed
        } finally {
            loading = false
        }
    }

    // More as the end of the list comes near.
    val nearEnd by remember {
        derivedStateOf {
            val last = grid.layoutInfo.visibleItemsInfo.lastOrNull()?.index ?: 0
            last >= grid.layoutInfo.totalItemsCount - 6
        }
    }
    LaunchedEffect(nearEnd, hasNext, loading) {
        if (nearEnd && hasNext && !loading && items.isNotEmpty()) page += 1
    }

    if (config != null && config?.appKey == null) {
        Text(stringResource(R.string.klipy_unavailable), Modifier.padding(24.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
        return
    }

    Column(Modifier.fillMaxWidth()) {
        Row(Modifier.padding(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(
                selected = kind == KlipyKind.GIFS,
                onClick = { if (kind != KlipyKind.GIFS) { kind = KlipyKind.GIFS; restart() } },
                label = { Text(stringResource(R.string.gifs)) },
            )
            FilterChip(
                selected = kind == KlipyKind.STICKERS,
                onClick = { if (kind != KlipyKind.STICKERS) { kind = KlipyKind.STICKERS; restart() } },
                label = { Text(stringResource(R.string.stickers)) },
            )
        }
        val searchLabel = stringResource(R.string.klipy_search)
        OutlinedTextField(
            value = q,
            onValueChange = { q = it.take(100) },
            singleLine = true,
            // KLIPY asks for these exact words in its search box.
            placeholder = { Text("Search KLIPY") },
            leadingIcon = { Icon(Icons.Default.Search, null) },
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
            keyboardActions = KeyboardActions(onSearch = { keyboard?.hide() }),
            modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 6.dp).semantics { contentDescription = searchLabel },
        )
        val gifs = kind == KlipyKind.GIFS
        LazyVerticalGrid(
            columns = if (gifs) GridCells.Adaptive(110.dp) else GridCells.Adaptive(76.dp),
            state = grid,
            modifier = Modifier.fillMaxWidth().heightIn(max = 420.dp).padding(horizontal = 8.dp),
        ) {
            problem?.let { text ->
                item(span = { GridItemSpan(maxLineSpan) }) {
                    Column(Modifier.padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(text, color = MaterialTheme.colorScheme.error)
                        TextButton(onClick = { problem = null; attempt += 1 }) { Text(stringResource(R.string.retry)) }
                    }
                }
            }
            if (problem == null && !loading && config != null && items.isEmpty()) {
                item(span = { GridItemSpan(maxLineSpan) }) {
                    Text(stringResource(R.string.klipy_empty), Modifier.padding(16.dp), color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            items(items, key = { it.slug }) { item ->
                val thumb = Klipy.thumb(item)
                val pick = Klipy.pick(item, kind)
                if (thumb != null && pick != null) {
                    val label = if (gifs) stringResource(R.string.send_gif, item.title.orEmpty()) else stringResource(R.string.send_sticker, item.title.orEmpty())
                    val ratio = if (gifs && thumb.width > 0 && thumb.height > 0) thumb.width.toFloat() / thumb.height else 1f
                    AsyncImage(
                        model = thumb.url,
                        contentDescription = label,
                        modifier = (if (gifs) Modifier.fillMaxWidth().aspectRatio(ratio.coerceIn(0.5f, 2.5f)) else Modifier.size(76.dp))
                            .padding(3.dp)
                            .clip(RoundedCornerShape(6.dp))
                            .clickable {
                                config?.let { Klipy.share(http, it, kind, item.slug, query) }
                                vm.sendKlipy(pick)
                                onPicked()
                            },
                    )
                }
            }
            if (loading || config == null && problem == null) {
                item(span = { GridItemSpan(maxLineSpan) }) {
                    Box(Modifier.fillMaxWidth().padding(16.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator() }
                }
            }
            item(span = { GridItemSpan(maxLineSpan) }) {
                Text(
                    "Powered by KLIPY",
                    Modifier.fillMaxWidth().padding(8.dp),
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = androidx.compose.ui.text.style.TextAlign.Center,
                )
            }
        }
    }
}
