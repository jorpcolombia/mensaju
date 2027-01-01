package com.mensaju.app.auth

import android.annotation.SuppressLint
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import com.mensaju.app.R

/**
 * Cloudflare Turnstile, which `POST /auth/otp/request` asks for before a code goes out (each one costs
 * a message). The widget only works on the site's own address, so the page is loaded as if it were
 * the site's: its key lists that host.
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun TurnstileDialog(siteKey: String, siteUrl: String, onResult: (String?) -> Unit) {
    AlertDialog(
        onDismissRequest = { onResult(null) },
        title = { Text(stringResource(R.string.captcha_title)) },
        text = {
            AndroidView(
                modifier = Modifier.fillMaxWidth().height(90.dp),
                factory = { context ->
                    WebView(context).apply {
                        settings.javaScriptEnabled = true
                        settings.domStorageEnabled = true
                        // The page only loads Cloudflare's widget: no link in it may take the dialog elsewhere.
                        webViewClient = object : WebViewClient() {
                            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
                                request.isForMainFrame && request.url.host != CHALLENGE_HOST
                        }
                        addJavascriptInterface(
                            object {
                                @JavascriptInterface
                                fun done(token: String) = post { onResult(token) }

                                @JavascriptInterface
                                fun failed() = post { onResult(null) }
                            },
                            "Mensaju",
                        )
                        loadDataWithBaseURL("$siteUrl/", page(siteKey), "text/html", "utf-8", null)
                    }
                },
            )
        },
        confirmButton = {},
        dismissButton = { TextButton(onClick = { onResult(null) }) { Text(stringResource(R.string.cancel)) } },
    )
}

/** Where Turnstile's widget and its challenge come from. */
private const val CHALLENGE_HOST = "challenges.cloudflare.com"

private fun page(siteKey: String) = """
<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
<style>body{margin:0;display:flex;justify-content:center}</style></head>
<body><div class="cf-turnstile" data-sitekey="$siteKey" data-callback="ok" data-error-callback="bad"></div>
<script>function ok(t){Mensaju.done(t)} function bad(){Mensaju.failed()}</script></body></html>
""".trimIndent()
