package com.mensaju.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.SystemUpdate
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.mensaju.app.R
import com.mensaju.app.ui.theme.Mango
import com.mensaju.app.ui.theme.MangoSuave
import com.mensaju.app.ui.theme.Tinta

/** This build is below the server's minimum (`426 app_outdated`): nothing else works until it is updated. */
@Composable
fun UpdateRequiredScreen(url: String) {
    val uriHandler = LocalUriHandler.current
    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Column(
            Modifier.safeDrawingPadding().padding(32.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Icon(Icons.Default.SystemUpdate, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.padding(bottom = 16.dp))
            Text(
                stringResource(R.string.update_required_title),
                style = MaterialTheme.typography.headlineSmall,
                fontWeight = FontWeight.Bold,
                textAlign = TextAlign.Center,
            )
            Spacer(Modifier.height(12.dp))
            Text(
                stringResource(R.string.update_required_text),
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center,
            )
            Spacer(Modifier.height(24.dp))
            Button(
                onClick = { runCatching { uriHandler.openUri(url) } },
                colors = ButtonDefaults.buttonColors(containerColor = Mango, contentColor = Tinta),
                modifier = Modifier.fillMaxWidth(),
            ) { Text(stringResource(R.string.update_app)) }
        }
    }
}

/** A newer build is out (below the server's `latestVersionCode`): this one still works. */
@Composable
fun UpdateBanner(url: String, onDismiss: () -> Unit) {
    val uriHandler = LocalUriHandler.current
    Row(
        Modifier.fillMaxWidth().background(MangoSuave).padding(start = 16.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(stringResource(R.string.update_available), color = Tinta, modifier = Modifier.weight(1f))
        TextButton(onClick = { runCatching { uriHandler.openUri(url) } }) {
            Text(stringResource(R.string.update_app), color = Tinta, fontWeight = FontWeight.Bold)
        }
        IconButton(onClick = onDismiss) { Icon(Icons.Default.Close, stringResource(R.string.close), tint = Tinta) }
    }
}
